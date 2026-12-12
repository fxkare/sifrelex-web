// sifrelex — iPhone (PWA) sürümü.
//
// Kasa çekirdeği masaüstündeki Rust kodunun kendisidir; WebAssembly'ye
// derlenmiştir (sifrelex_web.js). Bu dosya yalnız arayüzü ve saklamayı yapar:
// şifreli kasa dosyası (kasa.sfx baytları) IndexedDB'de durur, çözülmüş
// kayıtlar yalnız WebAssembly belleğinde, kilit açıkken bulunur. Ağa hiçbir
// şey gönderilmez.
import init, * as sx from './sifrelex_web.js';

const ILETISIM = 'fxkare@gmail.com';
const VARSAYILAN = {
  kilit_dk: 2,
  pano_sn: 30,
  karistir: true,
  uretec: { uzunluk: 20, buyuk: true, kucuk: true, rakam: true, simge: true, benzer: true },
};
const FACE_ID_ADI = 'Face ID';

const ana = document.getElementById('ana');

/** Uygulama durumu */
const S = {
  kasa: null, // sx.Kasa, yalnız kilit açıkken
  bayt: null, // şifreli kasa dosyası (Uint8Array)
  durum: {}, // { ad, alindi, degisti, aktarildi, kirli }
  faceid: null, // { kimlik, tuz, sarili }
  deneme: '', // PIN deneme sayacı (JSON)
  ayar: structuredClone(VARSAYILAN),
  liste: [],
  sorgu: '',
  gorunum: '',
  sonHareket: Date.now(),
  sayac: null,
  tusDinleyici: null,
  pano: { bekliyor: false, son: 0, zaman: null },
  guncelleme: null,
};

// ---------------------------------------------------------------- yardımcılar

/** Öğe oluşturur. Kullanıcı verisi yalnız textContent ile girer. */
function h(etiket, ozellik, ...cocuklar) {
  const e = document.createElement(etiket);
  for (const [k, v] of Object.entries(ozellik || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k === 'value') e.value = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (typeof v !== 'string' && k in e) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of cocuklar.flat(3)) if (c != null && c !== false) e.append(c instanceof Node ? c : String(c));
  return e;
}

const IKON = {
  geri: 'M15 18l-6-6 6-6',
  ileri: 'M9 18l6-6-6-6',
  arti: 'M12 5v14M5 12h14',
  ayar: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  kilit: 'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM7 11V7a5 5 0 0 1 10 0v4',
  ara: 'M3 11a8 8 0 1 0 16 0a8 8 0 1 0-16 0M21 21l-4.35-4.35',
  kopyala: 'M11 9h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  goz: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  gozKapali: 'M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24M1 1l22 22',
  dis: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3',
  kalem: 'M12 20h9M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z',
  cop: 'M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2',
  paylas: 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13',
  ice: 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M8 11l4 4 4-4M12 15V3',
  zar: 'M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15',
  yuz: 'M7 3H5a2 2 0 0 0-2 2v2M17 3h2a2 2 0 0 1 2 2v2M7 21H5a2 2 0 0 1-2-2v-2M17 21h2a2 2 0 0 0 2-2v-2M9 9v1M15 9v1M12 9v4h-1M9 16s1 1 3 1 3-1 3-1',
  bilgi: 'M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M12 16v-4M12 8h.01',
  anahtar: 'M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4',
  sil: 'M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM18 9l-6 6M12 9l6 6',
  uyari: 'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01',
  yenile: 'M1 4v6h6M3.51 15a9 9 0 1 0 2.13-9.36L1 10',
};

function ikon(ad) {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', IKON[ad]);
  s.append(p);
  return s;
}

function goster(ad, ...dugumler) {
  clearInterval(S.sayac);
  S.sayac = null;
  if (S.tusDinleyici) removeEventListener('keydown', S.tusDinleyici);
  S.tusDinleyici = null;
  S.gorunum = ad;
  ana.replaceChildren(...dugumler.flat().filter(Boolean));
  scrollTo(0, 0);
}

function cubuk({ sol, orta, sag } = {}) {
  return h('header', { class: 'cubuk' }, h('div', { class: 'sol' }, sol), h('div', { class: 'orta' }, orta || ''), h('div', { class: 'sag' }, sag));
}

function cubukDugme(icerik, tik, { kalin, etiket, geri, kapali } = {}) {
  return h('button', { type: 'button', class: 'cubuk-dugme' + (kalin ? ' kalin' : '') + (geri ? ' geri' : ''), 'aria-label': etiket, disabled: !!kapali, onclick: tik }, icerik);
}

const geriDugme = (yazi, tik) => cubukDugme([ikon('geri'), yazi], tik, { geri: true });

let bildirimZamani;
function bildir(metin) {
  const b = document.getElementById('bildirim');
  b.textContent = metin;
  b.classList.add('goster');
  clearTimeout(bildirimZamani);
  bildirimZamani = setTimeout(() => b.classList.remove('goster'), 2200);
}

/** Açık onay penceresini "Vazgeç" sayarak kapatır (kilitlenirken) */
let soruyuKapat = null;

/** Onay penceresi; `hayir: null` tek düğmeli bilgi penceresi yapar */
function sor(baslik, metin, { evet = 'Tamam', hayir = 'Vazgeç', tehlike = false } = {}) {
  const d = document.getElementById('soru');
  const e = document.getElementById('soru-evet');
  const y = document.getElementById('soru-hayir');
  document.getElementById('soru-baslik').textContent = baslik;
  document.getElementById('soru-metin').textContent = metin;
  e.textContent = evet;
  e.className = 'dugme' + (tehlike ? ' tehlike' : '');
  y.textContent = hayir || '';
  y.hidden = hayir === null;
  d.querySelector('.soru-dugmeler').style.gridTemplateColumns = hayir === null ? '1fr' : '1fr 1fr';
  soruyuKapat?.(false);
  return new Promise((sonuc) => {
    const bitir = (v) => {
      e.onclick = y.onclick = d.oncancel = null;
      soruyuKapat = null;
      d.close();
      sonuc(v);
    };
    soruyuKapat = bitir;
    e.onclick = () => bitir(true);
    y.onclick = () => bitir(false);
    d.oncancel = (ev) => {
      ev.preventDefault();
      bitir(false);
    };
    d.showModal();
  });
}

const bilgiVer = (baslik, metin) => sor(baslik, metin, { hayir: null });

/** Ağır işten (Argon2) önce yazının ekrana çizilmesini bekler */
const cerceve = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

async function mesgul(dugme, yazi, is) {
  const eski = [...dugme.childNodes];
  dugme.disabled = true;
  dugme.replaceChildren(yazi);
  ana.classList.add('mesgul');
  await cerceve();
  try {
    return await is();
  } finally {
    ana.classList.remove('mesgul');
    if (dugme.isConnected) {
      dugme.disabled = false;
      dugme.replaceChildren(...eski);
    }
  }
}

function avatar(baslik, buyuk) {
  const harf = ([...baslik.trim()][0] || '?').toLocaleUpperCase('tr');
  let x = 0;
  for (const c of baslik) x = (x * 31 + c.codePointAt(0)) >>> 0;
  const a = h('div', { class: 'avatar' + (buyuk ? ' buyuk' : ''), 'aria-hidden': 'true', text: harf });
  a.style.setProperty('--h', String(x % 360));
  return a;
}

const tarih = (ms) => new Date(ms).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' });

function rastgele(n) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

/** Kayıttaki adresi açılabilir http(s) bağlantısına çevirir */
function webAdresi(u) {
  let s = u.trim();
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = 'https://' + s;
  try {
    const x = new URL(s);
    return (x.protocol === 'https:' || x.protocol === 'http:') && x.hostname.includes('.') ? x.href : null;
  } catch {
    return null;
  }
}

function iosMu() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

const anaEkranda = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

// ------------------------------------------------------------------ saklama

let veritabaniSozu;
function veritabani() {
  veritabaniSozu ??= new Promise((tamam, hata) => {
    const r = indexedDB.open('sifrelex', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('veri');
    r.onsuccess = () => tamam(r.result);
    r.onerror = () => hata(r.error);
  });
  return veritabaniSozu;
}

async function oku(anahtar) {
  const d = await veritabani();
  return new Promise((tamam, hata) => {
    const r = d.transaction('veri').objectStore('veri').get(anahtar);
    r.onsuccess = () => tamam(r.result);
    r.onerror = () => hata(r.error);
  });
}

/** Değerleri tek işlemde yazar; `undefined` olan anahtar silinir */
async function yaz(ciftler) {
  const d = await veritabani();
  return new Promise((tamam, hata) => {
    const t = d.transaction('veri', 'readwrite');
    const s = t.objectStore('veri');
    for (const [k, v] of Object.entries(ciftler)) {
      if (v === undefined) s.delete(k);
      else s.put(v, k);
    }
    t.oncomplete = () => tamam();
    t.onerror = t.onabort = () => hata(t.error || new Error('Kaydedilemedi.'));
  });
}

/** Kasadaki değişikliği şifreleyip bu cihaza yazar */
async function kalici() {
  const b = S.kasa.to_bytes();
  const durum = { ...S.durum, kirli: true, degisti: Date.now() };
  await yaz({ kasa: b, durum });
  S.bayt = b;
  S.durum = durum;
}

const ayarKaydet = () => yaz({ ayarlar: S.ayar });

// --------------------------------------------------------------------- pano

async function kopyala(metin, ne) {
  try {
    await navigator.clipboard.writeText(metin);
  } catch {
    if (!eskiYoldanKopyala(metin)) {
      bildir('Kopyalanamadı.');
      return;
    }
  }
  const sn = S.ayar.pano_sn;
  if (sn > 0) {
    S.pano.bekliyor = true;
    S.pano.son = Date.now() + sn * 1000;
    clearTimeout(S.pano.zaman);
    S.pano.zaman = setTimeout(panoyuTemizle, sn * 1000);
    bildir(`${ne} kopyalandı · ${sn} sn sonra silinir`);
  } else {
    bildir(`${ne} kopyalandı`);
  }
}

function eskiYoldanKopyala(metin) {
  const t = h('textarea', { readonly: true, 'aria-hidden': 'true' });
  t.value = metin;
  t.style.position = 'fixed';
  t.style.opacity = '0';
  document.body.append(t);
  t.select();
  t.setSelectionRange(0, metin.length);
  let tamam = false;
  try {
    tamam = document.execCommand('copy');
  } catch {
    /* desteklenmiyor */
  }
  t.remove();
  return tamam;
}

/** iOS, arka plandaki sayfanın panoya yazmasına izin vermez; başaramazsa
 *  bir sonraki dokunuşta yeniden denenir. */
async function panoyuTemizle() {
  if (!S.pano.bekliyor || Date.now() < S.pano.son) return;
  try {
    await navigator.clipboard.writeText('');
    S.pano.bekliyor = false;
    clearTimeout(S.pano.zaman);
  } catch {
    /* sonraki dokunuşta */
  }
}

// ---------------------------------------------------------- otomatik kilit

for (const olay of ['pointerdown', 'keydown']) {
  addEventListener(
    olay,
    () => {
      S.sonHareket = Date.now();
      if (S.pano.bekliyor) panoyuTemizle();
    },
    { capture: true, passive: true },
  );
}

function zamanAsimi() {
  if (S.kasa && Date.now() - S.sonHareket >= S.ayar.kilit_dk * 60000) kilitle('Hareketsiz kaldığı için kilitlendi.');
}
setInterval(zamanAsimi, 5000);

function gizle() {
  document.body.classList.add('gizli');
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) gizle();
  else {
    zamanAsimi();
    document.body.classList.remove('gizli');
  }
});
addEventListener('pagehide', gizle);
addEventListener('pageshow', () => {
  zamanAsimi();
  document.body.classList.remove('gizli');
});

function kasayiKapat() {
  if (S.kasa) {
    S.kasa.free();
    S.kasa = null;
  }
  S.liste = [];
  S.sorgu = '';
}

function kilitle(neden) {
  soruyuKapat?.(false);
  kasayiKapat();
  if (S.bayt) kilitEkrani(neden);
  else karsilama();
}

// ----------------------------------------------------------------- dosyalar

function dosyaSec() {
  return new Promise((tamam) => {
    const g = h('input', { type: 'file', hidden: true });
    const bitir = (f) => {
      g.remove();
      tamam(f);
    };
    g.addEventListener('change', () => bitir(g.files[0] || null));
    g.addEventListener('cancel', () => bitir(null));
    document.body.append(g);
    g.click();
  });
}

async function iceAktar() {
  if (S.bayt && S.durum.kirli) {
    const devam = await sor(
      'Telefondaki değişiklikler silinecek',
      'Bu telefonda yapılıp bilgisayara aktarılmamış değişiklikler var. Başka bir kasa dosyası açarsanız bunlar kaybolur. Önce Ayarlar › Dışa aktar ile kaydedebilirsiniz.',
      { evet: 'Yine de aç', tehlike: true },
    );
    if (!devam) return;
  }
  const f = await dosyaSec();
  if (!f) return;
  if (f.size > 64 * 1024 * 1024) {
    bilgiVer('Dosya açılamadı', 'Dosya bir kasa için fazla büyük.');
    return;
  }
  const b = new Uint8Array(await f.arrayBuffer());
  try {
    sx.needs(b);
  } catch (e) {
    bilgiVer('Bu dosya açılamadı', `${f.name}: ${e.message}`);
    return;
  }
  kasayiKapat();
  const durum = { ad: f.name, alindi: Date.now(), kirli: false };
  await yaz({ kasa: b, durum });
  S.bayt = b;
  S.durum = durum;
  bildir('Kasa dosyası bu telefona alındı.');
  kilitEkrani();
}

async function disaAktar() {
  const dosya = new File([S.bayt], 'kasa.sfx', { type: 'application/octet-stream' });
  try {
    if (navigator.canShare?.({ files: [dosya] })) {
      await navigator.share({ files: [dosya] });
    } else {
      const u = URL.createObjectURL(dosya);
      const a = h('a', { href: u, download: 'kasa.sfx', hidden: true });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 30000);
    }
  } catch (e) {
    if (e.name !== 'AbortError') bilgiVer('Dışa aktarılamadı', e.message);
    return;
  }
  S.durum = { ...S.durum, kirli: false, aktarildi: Date.now() };
  await yaz({ durum: S.durum });
  bildir('Kasa dosyası dışa aktarıldı.');
  if (S.gorunum === 'liste') liste();
  else if (S.gorunum === 'ayarlar') ayarlar();
}

// --------------------------------------------------------------- Face ID

/** Face ID ile açma bu cihazda neden kullanılamıyor? Kullanılabiliyorsa null. */
async function faceIdEngeli() {
  if (!window.isSecureContext || !window.PublicKeyCredential) return 'Bu tarayıcı geçiş anahtarlarını desteklemiyor (sayfa HTTPS ile açılmalı).';
  try {
    if (!(await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())) return 'Bu cihazda Face ID ya da Touch ID kullanılamıyor.';
  } catch {
    return 'Bu cihazda Face ID ya da Touch ID kullanılamıyor.';
  }
  try {
    const y = await PublicKeyCredential.getClientCapabilities?.();
    if (y && y['extension:prf'] === false) return 'Bu cihaz, geçiş anahtarıyla şifreleme (PRF) desteklemiyor. iOS 18 ya da üstü gerekir.';
  } catch {
    /* bilinmiyor: kurulumda denenir */
  }
  return null;
}

const PRF_YOK = 'Bu cihaz, geçiş anahtarıyla şifreleme (PRF) desteklemiyor. iOS 18 ya da üstü gerekir.';

/** Geçiş anahtarından (passkey) kasa anahtarını saran 32 baytlık gizli değeri alır */
async function prfAl(kimlik, tuz) {
  const a = await navigator.credentials.get({
    publicKey: {
      challenge: rastgele(32),
      allowCredentials: [{ type: 'public-key', id: kimlik }],
      userVerification: 'required',
      timeout: 60000,
      extensions: { prf: { eval: { first: tuz } } },
    },
  });
  const r = a.getClientExtensionResults().prf?.results?.first;
  if (!r) throw new Error(PRF_YOK);
  return new Uint8Array(r);
}

async function faceIdKur() {
  const tuz = rastgele(32);
  // Bundan önce await yok: tarayıcı geçiş anahtarını yalnız dokunuşun hemen ardından oluşturur
  const kimlikBilgisi = await navigator.credentials.create({
    publicKey: {
      rp: { name: 'sifrelex' },
      user: { id: rastgele(16), name: 'sifrelex', displayName: 'sifrelex kasası' },
      challenge: rastgele(32),
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
      attestation: 'none',
      timeout: 60000,
      extensions: { prf: { eval: { first: tuz } } },
    },
  });
  const sonuc = kimlikBilgisi.getClientExtensionResults().prf;
  if (!sonuc?.enabled) throw new Error(PRF_YOK);
  const kimlik = new Uint8Array(kimlikBilgisi.rawId);
  let prf = sonuc.results?.first ? new Uint8Array(sonuc.results.first) : null;
  if (!prf) {
    // Bazı sürümler gizli değeri yalnız girişte verir: bir kez daha onay
    const devam = await sor(`${FACE_ID_ADI}'yi doğrulayın`, `Kurulumu bitirmek için ${FACE_ID_ADI}'yi bir kez daha onaylayın.`, { evet: 'Doğrula' });
    if (!devam) throw Object.assign(new Error('İptal edildi.'), { name: 'AbortError' });
    prf = await prfAl(kimlik, tuz);
  }
  try {
    const sarili = S.kasa.wrap_face_id(prf);
    const kayit = { kimlik, tuz, sarili };
    await yaz({ faceid: kayit });
    S.faceid = kayit;
  } finally {
    prf.fill(0);
  }
}

async function faceIdIleAc(hataYeri) {
  try {
    const prf = await prfAl(S.faceid.kimlik, S.faceid.tuz);
    let kasa;
    try {
      kasa = sx.Kasa.open_face_id(S.bayt, S.faceid.sarili, prf);
    } catch (e) {
      // Kayıt bu kasa dosyasını açamıyor (çoğunlukla başka bir kasa içe aktarılmıştır):
      // işe yaramaz düğmeyi bırakmak yerine kaydı silip ana parolaya yönlendir
      S.faceid = null;
      await yaz({ faceid: undefined });
      kilitEkrani();
      bilgiVer(`${FACE_ID_ADI} kapatıldı`, `${e.message} Kilidi açtıktan sonra ${FACE_ID_ADI}'yi Ayarlar'dan yeniden açabilirsiniz.`);
      return;
    } finally {
      prf.fill(0);
    }
    acildi(kasa);
  } catch (e) {
    hataYeri.textContent = e.name === 'NotAllowedError' || e.name === 'AbortError' ? `${FACE_ID_ADI} onaylanmadı.` : e.message;
  }
}

// ---------------------------------------------------------------- deneme

/** PIN'li kasada bekleme süresi (sn); yoksa 0 */
function bekleme() {
  const d = sx.Deneme.load(S.deneme || '');
  try {
    if (d.tick()) {
      S.deneme = d.to_json();
      yaz({ deneme: S.deneme });
    }
    return d.wait();
  } finally {
    d.free();
  }
}

/** Kilidi açmayı dener; hata iletisi ya da null döndürür */
async function ac(parola, pin, usbMetni) {
  const pinli = !!pin;
  const d = pinli ? sx.Deneme.load(S.deneme || '') : null;
  try {
    if (d) {
      d.tick();
      const w = d.wait();
      if (w) return { ileti: `Çok fazla yanlış deneme. ${sx.duration_text(w)} sonra yeniden deneyin.`, kapali: true };
    }
    try {
      const kasa = sx.Kasa.open(S.bayt, parola, pin || null, usbMetni || null);
      if (d) {
        d.success();
        S.deneme = d.to_json();
        await yaz({ deneme: S.deneme });
      }
      acildi(kasa);
      return null;
    } catch (e) {
      let ileti = e.message;
      let kapali = false;
      if (d && sx.is_wrong_secret(ileti)) {
        const w = d.fail();
        S.deneme = d.to_json();
        await yaz({ deneme: S.deneme });
        if (w) {
          ileti += ` Çok fazla yanlış deneme: ${sx.duration_text(w)} bekleyin.`;
          kapali = true;
        } else {
          ileti += ` Kalan deneme hakkı: ${d.left()}.`;
        }
      }
      return { ileti, kapali };
    }
  } finally {
    d?.free();
  }
}

function acildi(kasa) {
  kasayiKapat();
  S.kasa = kasa;
  S.sonHareket = Date.now();
  listeyiYenile();
  liste();
}

function listeyiYenile() {
  S.liste = JSON.parse(S.kasa.list()).sort((a, b) => a.title.localeCompare(b.title, 'tr', { sensitivity: 'base' }));
}

function kayit(id) {
  const j = S.kasa?.entry(id);
  return j ? JSON.parse(j) : null;
}

// ----------------------------------------------------------------- ekranlar

/** Yeni sürüm şeridinin yeri; güncelleme ekran çizildikten sonra gelirse doldurulur */
function guncellemeSeridi() {
  const yer = h('div', { class: 'guncelleme-yeri' });
  if (S.guncelleme) yer.append(guncellemeIcerigi());
  return yer;
}

function guncellemeyiGoster() {
  for (const yer of document.querySelectorAll('.guncelleme-yeri')) if (!yer.firstChild) yer.append(guncellemeIcerigi());
}

function guncellemeIcerigi() {
  return h(
    'div',
    { class: 'serit' },
    ikon('yenile'),
    h('div', { class: 'govde', text: 'sifrelex’in yeni sürümü hazır.' }),
    h('button', {
      type: 'button',
      text: 'Yenile',
      onclick: () => {
        S.guncelliyor = true;
        S.guncelleme.postMessage('guncelle');
      },
    }),
  );
}

function karsilama() {
  const uyari =
    iosMu() && !anaEkranda()
      ? h(
          'div',
          { class: 'kutu uyari' },
          h('p', {}, h('b', { text: 'Önce ana ekrana ekleyin. ' }), 'Safari’de Paylaş düğmesine, sonra “Ana Ekrana Ekle”ye dokunun ve sifrelex’i ana ekrandaki simgeden açın.'),
          h('p', { text: 'Ana ekrandaki uygulama Safari’den ayrı bir depo kullanır: burada aldığınız kasa orada görünmez.' }),
        )
      : null;
  goster(
    'karsilama',
    h(
      'div',
      { class: 'kilit' },
      h('img', { class: 'logo', src: 'simge-180.png', alt: '' }),
      h('h1', { text: 'sifrelex' }),
      h('p', { class: 'bilgi', text: 'Parolalarınız bu telefonda, şifreli olarak durur. Sunucu yok, hesap yok.' }),
      h(
        'div',
        { class: 'form' },
        guncellemeSeridi(),
        uyari,
        h('button', { type: 'button', class: 'dugme', onclick: iceAktar }, ikon('ice'), 'Kasa dosyasını aç'),
        h('p', { class: 'ileti', text: 'Bilgisayardaki kasa.sfx dosyasını iCloud Drive, OneDrive ya da e-postayla telefona aktarıp Dosyalar’dan seçin.' }),
        h('button', { type: 'button', class: 'dugme ikincil', onclick: yeniKasa }, ikon('arti'), 'Yeni kasa oluştur'),
        h('div', { class: 'baglantilar' }, h('button', { type: 'button', class: 'metin-dugme', text: 'Yardım ve kurulum', onclick: () => yardim(karsilama) })),
      ),
    ),
  );
}

function parolaGirisi(yer, ozellik = {}) {
  return h('input', {
    class: 'tek-giris',
    type: 'password',
    placeholder: yer,
    autocomplete: 'off',
    autocapitalize: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'go',
    'aria-label': yer,
    ...ozellik,
  });
}

function gucGostergesi() {
  const yazi = h('span');
  const kok = h('div', { class: 'guc', 'data-seviye': '0' }, h('div', { class: 'cubuklar' }, h('i'), h('i'), h('i'), h('i')), yazi);
  return {
    kok,
    guncelle(p) {
      const g = JSON.parse(sx.strength(p));
      kok.dataset.seviye = p ? String(Math.max(1, g.level)) : '0';
      yazi.textContent = p ? `${g.label} · ${g.bits} bit` : '';
    },
  };
}

function yeniKasa() {
  const p1 = parolaGirisi('Ana parola', { enterkeyhint: 'next' });
  const p2 = parolaGirisi('Ana parolayı yineleyin');
  const guc = gucGostergesi();
  const hata = h('p', { class: 'hata' });
  p1.addEventListener('input', () => guc.guncelle(p1.value));
  const dugme = h('button', { type: 'button', class: 'dugme', text: 'Kasayı oluştur' });
  const olustur = () =>
    mesgul(dugme, 'Oluşturuluyor…', async () => {
      hata.textContent = '';
      if ([...p1.value].length < 8) return void (hata.textContent = 'Ana parola en az 8 karakter olmalı (uzun bir cümle en iyisidir).');
      if (p1.value !== p2.value) return void (hata.textContent = 'Parolalar aynı değil.');
      try {
        const kasa = sx.Kasa.create(p1.value);
        const b = kasa.to_bytes();
        const durum = { ad: 'kasa.sfx', alindi: Date.now(), kirli: true, degisti: Date.now() };
        await yaz({ kasa: b, durum });
        S.bayt = b;
        S.durum = durum;
        p1.value = p2.value = '';
        acildi(kasa);
        bildir('Kasa oluşturuldu.');
      } catch (e) {
        hata.textContent = e.message;
      }
    });
  dugme.onclick = olustur;
  p1.addEventListener('keydown', (e) => e.key === 'Enter' && p2.focus());
  p2.addEventListener('keydown', (e) => e.key === 'Enter' && olustur());
  goster(
    'yeni',
    cubuk({ sol: geriDugme('Geri', karsilama), orta: 'Yeni kasa' }),
    h(
      'div',
      { class: 'kilit' },
      h(
        'div',
        { class: 'form' },
        p1,
        guc.kok,
        p2,
        hata,
        dugme,
        h('div', { class: 'kutu' }, h('p', { text: 'Ana parolanızı unutursanız kasa açılamaz; kimse kurtaramaz. Uzun, size özel bir cümle seçin ve bir yere not edin.' }), h('p', { text: 'PIN ve USB anahtarı gibi ek katmanları bilgisayardaki sifrelex’ten ekleyebilirsiniz.' })),
      ),
    ),
  );
  p1.focus();
}

function katmanYazisi(ihtiyac) {
  const k = ['Ana parola'];
  if (ihtiyac & 1) k.push('PIN');
  if (ihtiyac & 2) k.push('USB anahtarı');
  return k.join(' + ');
}

function kilitEkrani(ileti) {
  let ihtiyac = 0;
  try {
    ihtiyac = sx.needs(S.bayt);
  } catch {
    /* bozuk dosya: açarken hata verir */
  }
  const pinli = (ihtiyac & 1) !== 0;
  const usbli = (ihtiyac & 2) !== 0;
  let usbMetni = null;

  const hata = h('p', { class: 'hata', text: ileti || '' });
  const parola = parolaGirisi('Ana parola');
  const dugme = h('button', { type: 'button', class: 'dugme', text: pinli ? 'Devam' : 'Kilidi aç' });

  const usbDurum = h('div', { class: 'alt', text: 'Dosya seçilmedi (anahtar.sfxk)' });
  const usbSatiri = usbli
    ? h(
        'div',
        { class: 'grup' },
        h(
          'button',
          {
            type: 'button',
            class: 'satir',
            onclick: async () => {
              const f = await dosyaSec();
              if (!f) return;
              try {
                if (f.size > 4096) throw new Error('Bu dosya bir sifrelex USB anahtarı değil.');
                const metin = await f.text();
                const iz = sx.usb_key_id(metin);
                usbMetni = metin;
                usbDurum.textContent = `${f.name} · parmak izi ${iz}`;
                hata.textContent = '';
              } catch (e) {
                usbMetni = null;
                usbDurum.textContent = 'Dosya seçilmedi (anahtar.sfxk)';
                hata.textContent = e.message;
              }
            },
          },
          h('span', { class: 'ikon-dugme' }, ikon('anahtar')),
          h('div', { class: 'govde' }, h('div', { class: 'deger', text: 'USB anahtarı' }), usbDurum),
          h('span', { class: 'ok' }, ikon('ileri')),
        ),
      )
    : null;

  const gonder = async () => {
    hata.textContent = '';
    if (!parola.value) return void (hata.textContent = 'Ana parolayı yazın.');
    if (usbli && !usbMetni) return void (hata.textContent = 'USB anahtar dosyasını seçin.');
    if (pinli) {
      const p = parola.value;
      parola.value = '';
      return pinAdimi(p, usbMetni);
    }
    await mesgul(dugme, 'Açılıyor…', async () => {
      const r = await ac(parola.value, null, usbMetni);
      if (r) {
        hata.textContent = r.ileti;
        parola.select();
      }
    });
  };
  dugme.onclick = gonder;
  parola.addEventListener('keydown', (e) => e.key === 'Enter' && gonder());

  const faceHata = h('p', { class: 'hata' });
  const face = S.faceid
    ? [
        h('button', { type: 'button', class: 'dugme', onclick: () => faceIdIleAc(faceHata) }, ikon('yuz'), `${FACE_ID_ADI} ile aç`),
        faceHata,
        h('p', { class: 'ileti', text: 'ya da ana parolayla' }),
      ]
    : null;

  goster(
    'kilit',
    h(
      'div',
      { class: 'kilit' },
      h('img', { class: 'logo', src: 'simge-180.png', alt: '' }),
      h('h1', { text: 'Kasa kilitli' }),
      h('p', { class: 'bilgi', text: `${S.durum.ad || 'kasa.sfx'} · ${katmanYazisi(ihtiyac)}` }),
      h('div', { class: 'form' }, guncellemeSeridi(), face, parola, usbSatiri, hata, dugme),
      h(
        'div',
        { class: 'baglantilar' },
        h('button', { type: 'button', class: 'metin-dugme', text: 'Başka kasa dosyası aç', onclick: iceAktar }),
        h('button', { type: 'button', class: 'metin-dugme', text: 'Yardım', onclick: () => yardim(() => kilitEkrani()) }),
      ),
    ),
  );

  // PIN'li kasada çok fazla yanlış denemeden sonra bekleme
  if (pinli) {
    const sure = () => {
      const w = bekleme();
      parola.disabled = dugme.disabled = w > 0;
      if (w > 0) hata.textContent = `Çok fazla yanlış deneme. Yeniden denemek için bekleyin: ${sx.duration_text(w)}`;
      else if (S.sayac && hata.textContent.startsWith('Çok fazla')) hata.textContent = '';
      return w;
    };
    if (sure() > 0) S.sayac = setInterval(sure, 1000);
  }
  if (!S.faceid && !parola.disabled) parola.focus();
}

function pinAdimi(parola, usbMetni) {
  let pin = '';
  let mesgulMu = false;
  const noktalar = h('div', { class: 'noktalar', role: 'img', 'aria-label': 'PIN: 0 / 4' }, h('i'), h('i'), h('i'), h('i'));
  const ileti = h('p', { class: 'ileti', text: 'PIN’inizi girin' });
  const hata = h('p', { class: 'hata' });
  const dizilim = sx.keypad(S.ayar.karistir);
  const ciz = () => {
    noktalar.querySelectorAll('i').forEach((n, i) => n.classList.toggle('dolu', i < pin.length));
    noktalar.setAttribute('aria-label', `PIN: ${pin.length} / 4`);
  };
  const tuslar = [];
  const etkin = (v) => tuslar.forEach((t) => (t.disabled = !v));

  const gonder = async () => {
    mesgulMu = true;
    etkin(false);
    ileti.textContent = 'Açılıyor…';
    hata.textContent = '';
    await cerceve();
    const r = await ac(parola, pin, usbMetni);
    mesgulMu = false;
    if (!r) {
      parola = '';
      return;
    }
    pin = '';
    ciz();
    if (r.kapali) {
      parola = '';
      kilitEkrani(r.ileti);
      return;
    }
    noktalar.classList.remove('sars');
    void noktalar.offsetWidth;
    noktalar.classList.add('sars');
    ileti.textContent = 'PIN’inizi girin';
    hata.textContent = r.ileti;
    etkin(true);
  };
  const bas = (r) => {
    if (mesgulMu || pin.length >= 4) return;
    pin += r;
    ciz();
    if (pin.length === 4) gonder();
  };
  const sil = () => {
    if (mesgulMu) return;
    pin = pin.slice(0, -1);
    ciz();
  };
  const vazgec = () => {
    parola = '';
    kilitEkrani();
  };
  const rakam = (d) => {
    const t = h('button', { type: 'button', class: 'tus', text: String(d), onclick: () => bas(String(d)) });
    tuslar.push(t);
    return t;
  };
  const izgara = h('div', { class: 'tuslar' });
  for (let i = 0; i < 9; i++) izgara.append(rakam(dizilim[i]));
  izgara.append(h('button', { type: 'button', class: 'tus duz', text: 'Vazgeç', onclick: vazgec }), rakam(dizilim[9]));
  const silTusu = h('button', { type: 'button', class: 'tus duz', 'aria-label': 'Sil', onclick: sil }, ikon('sil'));
  tuslar.push(silTusu);
  izgara.append(silTusu);

  goster(
    'pin',
    h('div', { class: 'kilit' }, h('img', { class: 'logo', src: 'simge-180.png', alt: '' }), h('h1', { text: 'PIN' }), ileti, noktalar, hata, izgara),
  );
  S.tusDinleyici = (e) => {
    if (/^[0-9]$/.test(e.key)) bas(e.key);
    else if (e.key === 'Backspace') sil();
    else if (e.key === 'Escape') vazgec();
  };
  addEventListener('keydown', S.tusDinleyici);
}

// ------------------------------------------------------------------- liste

function kirliSerit() {
  if (!S.durum.kirli) return null;
  return h(
    'div',
    { class: 'serit' },
    ikon('uyari'),
    h('div', { class: 'govde', text: 'Telefondaki değişiklikler henüz bilgisayara aktarılmadı.' }),
    h('button', { type: 'button', text: 'Dışa aktar', onclick: disaAktar }),
  );
}

function liste() {
  const arama = h('input', {
    type: 'search',
    placeholder: 'Ara',
    value: S.sorgu,
    autocomplete: 'off',
    autocapitalize: 'off',
    autocorrect: 'off',
    spellcheck: 'false',
    enterkeyhint: 'search',
    'aria-label': 'Kayıtlarda ara',
  });
  const kap = h('div');
  const ciz = () => kap.replaceChildren(listeIcerigi());
  arama.addEventListener('input', () => {
    S.sorgu = arama.value;
    ciz();
  });
  goster(
    'liste',
    cubuk({
      sol: cubukDugme(ikon('kilit'), () => kilitle(), { etiket: 'Kilitle' }),
      sag: [cubukDugme(ikon('ayar'), ayarlar, { etiket: 'Ayarlar' }), cubukDugme(ikon('arti'), () => duzenle(null), { etiket: 'Yeni kayıt' })],
    }),
    h('h1', { class: 'buyuk', text: 'Kayıtlar' }),
    guncellemeSeridi(),
    kirliSerit(),
    h('div', { class: 'arama' }, h('label', {}, ikon('ara'), arama)),
    kap,
    h('p', { class: 'alt-yazi', text: `${S.liste.length} kayıt` }),
  );
  ciz();
}

function listeIcerigi() {
  if (!S.liste.length) {
    return h(
      'div',
      { class: 'bos' },
      h('p', { text: 'Henüz kayıt yok.' }),
      h('button', { type: 'button', class: 'dugme ikincil', onclick: () => duzenle(null) }, ikon('arti'), 'İlk kaydı ekle'),
    );
  }
  const kelimeler = sx.fold(S.sorgu).split(/\s+/).filter(Boolean);
  const satirlar = S.liste.filter((r) => kelimeler.every((k) => r.key.includes(k)));
  if (!satirlar.length) return h('p', { class: 'bos', text: `“${S.sorgu.trim()}” için sonuç yok.` });
  return h('div', { class: 'grup' }, satirlar.map(listeSatiri));
}

function listeSatiri(r) {
  const ac = () => ayrinti(r.id);
  return h(
    'div',
    { class: 'satir avatarli dokun', role: 'button', tabindex: '0', onclick: ac, onkeydown: (e) => e.key === 'Enter' && ac() },
    avatar(r.title),
    h('div', { class: 'govde' }, h('div', { class: 'deger tek', text: r.title }), h('div', { class: 'alt', text: r.username || r.host || ' ' })),
    h(
      'button',
      {
        type: 'button',
        class: 'ikon-dugme',
        'aria-label': `${r.title} parolasını kopyala`,
        title: 'Parolayı kopyala',
        onclick: (e) => {
          e.stopPropagation();
          parolayiKopyala(r.id);
        },
      },
      ikon('kopyala'),
    ),
  );
}

function parolayiKopyala(id) {
  const e = kayit(id);
  if (!e?.password) return bildir('Bu kayıtta parola yok.');
  kopyala(e.password, 'Parola');
}

// ----------------------------------------------------------------- ayrıntı

const kopyaDugmesi = (metin, ne) =>
  h(
    'button',
    {
      type: 'button',
      class: 'ikon-dugme',
      'aria-label': `${ne} kopyala`,
      onclick: (ev) => {
        ev.stopPropagation();
        kopyala(metin, ne);
      },
    },
    ikon('kopyala'),
  );

function ayrinti(id) {
  const e = kayit(id);
  if (!e) return liste();
  let acik = false;
  const parolaDegeri = h('div', { class: 'deger parola-deger' });
  const goz = h('button', { type: 'button', class: 'ikon-dugme' });
  const parolaCiz = () => {
    parolaDegeri.textContent = acik ? e.password : '•'.repeat(Math.min(14, Math.max(8, [...e.password].length)));
    parolaDegeri.classList.toggle('gizli-parola', !acik);
    goz.replaceChildren(ikon(acik ? 'gozKapali' : 'goz'));
    goz.setAttribute('aria-label', acik ? 'Parolayı gizle' : 'Parolayı göster');
  };
  goz.onclick = (ev) => {
    ev.stopPropagation();
    acik = !acik;
    parolaCiz();
  };
  parolaCiz();

  const giris = [];
  if (e.username) {
    giris.push(
      h(
        'div',
        { class: 'satir dokun', onclick: () => kopyala(e.username, 'Kullanıcı adı') },
        h('div', { class: 'govde' }, h('div', { class: 'etiket', text: 'Kullanıcı adı' }), h('div', { class: 'deger', text: e.username })),
        kopyaDugmesi(e.username, 'Kullanıcı adı'),
      ),
    );
  }
  if (e.password) {
    giris.push(
      h(
        'div',
        { class: 'satir dokun', onclick: () => kopyala(e.password, 'Parola') },
        h('div', { class: 'govde' }, h('div', { class: 'etiket', text: 'Parola' }), parolaDegeri),
        goz,
        kopyaDugmesi(e.password, 'Parola'),
      ),
    );
  }

  const adresler = e.uris.map((u) => {
    const url = webAdresi(u);
    return h(
      'div',
      { class: 'satir' },
      h('div', { class: 'govde' }, h('div', { class: 'etiket', text: 'Web adresi' }), h('div', { class: 'deger', text: u })),
      url ? h('a', { class: 'ikon-dugme', href: url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Sitede aç' }, ikon('dis')) : null,
      kopyaDugmesi(u, 'Adres'),
    );
  });

  const sil = async () => {
    if (!(await sor('Kayıt silinsin mi?', `“${e.title}” bu telefondaki kasadan silinecek.`, { evet: 'Sil', tehlike: true })) || !S.kasa) return;
    S.kasa.remove(e.id);
    try {
      await kalici();
    } catch (x) {
      bilgiVer('Kaydedilemedi', x.message);
    }
    listeyiYenile();
    liste();
    bildir('Kayıt silindi.');
  };

  goster(
    'ayrinti',
    cubuk({ sol: geriDugme('Kayıtlar', liste), sag: cubukDugme('Düzenle', () => duzenle(e.id), { kalin: false }) }),
    h('div', { class: 'kayit-bas' }, avatar(e.title, true), h('h1', { text: e.title })),
    giris.length ? [h('div', { class: 'grup-baslik', text: 'Giriş' }), h('div', { class: 'grup' }, giris)] : null,
    adresler.length ? [h('div', { class: 'grup-baslik', text: 'Web' }), h('div', { class: 'grup' }, adresler)] : null,
    e.notes
      ? [
          h('div', { class: 'grup-baslik', text: 'Notlar' }),
          h('div', { class: 'grup' }, h('div', { class: 'satir' }, h('div', { class: 'govde' }, h('div', { class: 'deger notlar', text: e.notes })), kopyaDugmesi(e.notes, 'Not'))),
        ]
      : null,
    h('p', { class: 'grup-not', text: `Son değişiklik: ${tarih(e.modified * 1000)}` }),
    e.window || e.sequence ? h('p', { class: 'grup-not', text: 'Bu kaydın bilgisayardaki otomatik doldurma ayarları (hedef pencere, yazma dizisi) telefonda düzenlense de korunur.' }) : null,
    h('div', { class: 'grup-baslik', text: ' ' }),
    h('div', { class: 'grup' }, h('button', { type: 'button', class: 'satir tehlikeli', text: 'Kaydı sil', onclick: sil })),
  );
}

// ---------------------------------------------------------------- düzenle

function alan(etiket, girdi) {
  return h('label', { class: 'alan' }, h('span', { text: etiket }), girdi);
}

function duzenle(id) {
  const e = id ? kayit(id) : { id: '', title: '', username: '', password: '', uris: [], notes: '' };
  if (!e) return liste();
  const sade = { autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' };
  const baslik = h('input', { type: 'text', value: e.title, autocomplete: 'off', autocapitalize: 'words', placeholder: 'Ör. e-Devlet, Banka' });
  const kullanici = h('input', { type: 'text', value: e.username, ...sade, placeholder: 'Kullanıcı adı ya da e-posta' });
  const parola = h('input', { type: e.password ? 'password' : 'text', value: e.password, ...sade, class: 'parola-deger', placeholder: 'Parola' });
  const adresler = h('textarea', { value: e.uris.join('\n'), ...sade, inputmode: 'url', rows: '2', placeholder: 'ornek.com.tr (her satıra bir adres)' });
  const notlar = h('textarea', { value: e.notes, rows: '3', autocomplete: 'off', placeholder: 'İsteğe bağlı' });

  const guc = gucGostergesi();
  guc.guncelle(e.password);
  const goz = h('button', { type: 'button', class: 'ikon-dugme' });
  const gozCiz = () => {
    const acik = parola.type === 'text';
    goz.replaceChildren(ikon(acik ? 'gozKapali' : 'goz'));
    goz.setAttribute('aria-label', acik ? 'Parolayı gizle' : 'Parolayı göster');
  };
  goz.onclick = () => {
    parola.type = parola.type === 'text' ? 'password' : 'text';
    gozCiz();
  };
  gozCiz();
  parola.addEventListener('input', () => guc.guncelle(parola.value));

  // Parola üreteci
  const u = S.ayar.uretec;
  const uretec = h('div', { class: 'uretec', hidden: true });
  const uzunlukYazi = h('span', { text: String(u.uzunluk) });
  const uret = () => {
    parola.value = sx.generate_password(u.uzunluk, u.buyuk, u.kucuk, u.rakam, u.simge, u.benzer);
    parola.type = 'text';
    gozCiz();
    guc.guncelle(parola.value);
  };
  const kaydirici = h('input', { type: 'range', min: '8', max: '64', value: String(u.uzunluk), 'aria-label': 'Uzunluk' });
  kaydirici.addEventListener('input', () => {
    u.uzunluk = Number(kaydirici.value);
    uzunlukYazi.textContent = kaydirici.value;
    uret();
  });
  kaydirici.addEventListener('change', ayarKaydet);
  const secenek = (ad, yazi) => {
    const c = h('button', { type: 'button', class: 'cip', text: yazi, 'aria-pressed': String(u[ad]) });
    c.onclick = () => {
      const acik = ['buyuk', 'kucuk', 'rakam', 'simge'].filter((k) => u[k]);
      if (u[ad] && ad !== 'benzer' && acik.length === 1) return bildir('En az bir karakter grubu seçili olmalı.');
      u[ad] = !u[ad];
      c.setAttribute('aria-pressed', String(u[ad]));
      uret();
      ayarKaydet();
    };
    return c;
  };
  uretec.append(
    h('div', { class: 'uzunluk' }, h('span', { text: 'Uzunluk' }), kaydirici, uzunlukYazi),
    h('div', { class: 'secenekler' }, secenek('buyuk', 'A–Z'), secenek('kucuk', 'a–z'), secenek('rakam', '0–9'), secenek('simge', '!@#'), secenek('benzer', 'Benzerleri çıkar')),
    h('div', { class: 'dugmeler' }, h('button', { type: 'button', class: 'dugme ikincil', onclick: uret }, ikon('zar'), 'Yeniden üret')),
  );
  const zar = h('button', { type: 'button', class: 'ikon-dugme', 'aria-label': 'Parola üret', 'aria-expanded': 'false' }, ikon('zar'));
  zar.onclick = () => {
    uretec.hidden = !uretec.hidden;
    zar.setAttribute('aria-expanded', String(!uretec.hidden));
    if (!uretec.hidden && (!parola.value || parola.value === e.password)) uret();
  };

  const degerler = () => ({
    id: e.id,
    title: baslik.value,
    username: kullanici.value,
    password: parola.value,
    uris: adresler.value.split('\n'),
    notes: notlar.value,
  });
  const ilk = JSON.stringify(degerler());
  const hata = h('p', { class: 'hata' });

  // Kaydederken iki düğme de kapanır: kayıt yazılırken "Vazgeç"e dokunmak
  // kaydedilmiş kaydı "kaydedilmedi" diye sormasın.
  const vazgecDugmesi = cubukDugme('Vazgeç', () => vazgec());
  const kaydetDugmesi = cubukDugme('Kaydet', () => kaydet(), { kalin: true });
  const kaydet = async () => {
    hata.textContent = '';
    vazgecDugmesi.disabled = kaydetDugmesi.disabled = true;
    try {
      const yeniId = S.kasa.save_entry(JSON.stringify(degerler()));
      await kalici();
      listeyiYenile();
      ayrinti(yeniId);
      bildir('Kaydedildi.');
    } catch (x) {
      vazgecDugmesi.disabled = kaydetDugmesi.disabled = false;
      hata.textContent = x.message;
      scrollTo(0, 0);
    }
  };
  const vazgec = async () => {
    if (JSON.stringify(degerler()) !== ilk) {
      const at = await sor('Değişiklikler kaydedilmedi', 'Vazgeçerseniz yaptığınız değişiklikler kaybolur.', { evet: 'Değişiklikleri at', hayir: 'Düzenlemeye dön', tehlike: true });
      // Bu arada kilitlendiyse ya da başka ekrana geçildiyse dokunma
      if (!at || !vazgecDugmesi.isConnected) return;
    }
    if (id) ayrinti(id);
    else liste();
  };

  goster(
    'duzenle',
    cubuk({ sol: vazgecDugmesi, orta: id ? 'Düzenle' : 'Yeni kayıt', sag: kaydetDugmesi }),
    hata,
    h('div', { class: 'grup' }, alan('Başlık', baslik)),
    h('div', { class: 'grup-baslik', text: 'Giriş' }),
    h(
      'div',
      { class: 'grup' },
      alan('Kullanıcı adı', kullanici),
      h('div', { class: 'alan' }, h('span', { text: 'Parola' }), h('div', { class: 'yan' }, parola, goz, zar), guc.kok),
      uretec,
    ),
    h('div', { class: 'grup-baslik', text: 'Web' }),
    h('div', { class: 'grup' }, alan('Web adresleri', adresler)),
    h('div', { class: 'grup-baslik', text: 'Notlar' }),
    h('div', { class: 'grup' }, alan('Notlar', notlar)),
  );
  if (!id) baslik.focus();
}

// ----------------------------------------------------------------- ayarlar

function anahtarDugmesi(acik, degisti, { kapali } = {}) {
  const g = h('input', { type: 'checkbox', role: 'switch', checked: !!acik, disabled: !!kapali });
  g.addEventListener('change', () => degisti(g));
  return { kok: h('span', { class: 'anahtar' }, g, h('i')), girdi: g };
}

function secim(deger, secenekler, degisti, etiket) {
  const s = h('select', { class: 'secim', 'aria-label': etiket }, secenekler.map(([v, y]) => h('option', { value: String(v), text: y, selected: v === deger })));
  s.addEventListener('change', () => degisti(Number(s.value)));
  return s;
}

function ayarlar() {
  const ihtiyac = sx.needs(S.bayt);
  const faceNot = h('p', { class: 'grup-not' });
  const faceAnahtar = anahtarDugmesi(!!S.faceid, async (g) => {
    if (g.checked) {
      g.checked = false;
      try {
        await faceIdKur();
        g.checked = true;
        bildir(`${FACE_ID_ADI} ile açma etkin.`);
      } catch (e) {
        if (e.name === 'NotAllowedError' || e.name === 'AbortError') bildir(`${FACE_ID_ADI} kurulumu iptal edildi.`);
        else bilgiVer(`${FACE_ID_ADI} kurulamadı`, e.message);
      }
    } else {
      const kapat = await sor(`${FACE_ID_ADI} ile açma kapatılsın mı?`, 'Kasa bundan sonra yalnız ana parolayla açılır. Oluşturulan geçiş anahtarını iPhone Ayarlar › Parolalar’dan da silebilirsiniz.', { evet: 'Kapat' });
      if (!kapat) {
        g.checked = true;
        return;
      }
      S.faceid = null;
      await yaz({ faceid: undefined });
      bildir(`${FACE_ID_ADI} ile açma kapatıldı.`);
    }
  });
  const katman = ihtiyac ? ' PIN ve USB anahtarı da bu yolda istenmez; bu katmanlar yalnız ana parolayla açarken geçerlidir.' : '';
  faceNot.textContent = `Kasa anahtarı, ${FACE_ID_ADI}’ye bağlı bir geçiş anahtarıyla (passkey) şifrelenip yalnız bu telefonda saklanır; kasa dosyasına bir şey eklenmez.${katman} iOS 18 ya da üstü gerekir.`;
  if (!S.faceid) {
    faceIdEngeli().then((engel) => {
      if (engel && faceAnahtar.girdi.isConnected) {
        faceAnahtar.girdi.disabled = true;
        faceNot.textContent = engel;
      }
    });
  }

  const sil = async () => {
    const tamam = await sor(
      'Kasa bu telefondan silinsin mi?',
      (S.durum.kirli ? 'DİKKAT: Telefonda yapılıp dışa aktarılmamış değişiklikler var; bunlar kaybolacak.\n\n' : '') + 'Bilgisayardaki kasa.sfx etkilenmez. Telefona yeniden aktarmak için dosyayı yeniden açmanız gerekir.',
      { evet: 'Sil', tehlike: true },
    );
    if (!tamam) return;
    kasayiKapat();
    await yaz({ kasa: undefined, durum: undefined, faceid: undefined, deneme: undefined });
    S.bayt = null;
    S.durum = {};
    S.faceid = null;
    S.deneme = '';
    bildir('Kasa bu telefondan silindi.');
    karsilama();
  };

  const bilgiler = [`${S.durum.ad || 'kasa.sfx'} · ${S.liste.length} kayıt · ${katmanYazisi(ihtiyac)}`];
  if (S.durum.alindi) bilgiler.push(`Telefona alındı: ${tarih(S.durum.alindi)}`);
  if (S.durum.aktarildi) bilgiler.push(`Son dışa aktarma: ${tarih(S.durum.aktarildi)}`);
  if (S.durum.kirli) bilgiler.push('Dışa aktarılmamış değişiklikler var.');

  const satir = (sol, sag, ozellik = {}) => h('div', { class: 'satir', ...ozellik }, h('div', { class: 'govde' }, sol), sag);
  const dugmeSatiri = (ik, yazi, tik, sinif = 'vurgulu') =>
    h('button', { type: 'button', class: `satir ${sinif}`, onclick: tik }, ik ? ikon(ik) : null, h('div', { class: 'govde', text: yazi }));

  goster(
    'ayarlar',
    cubuk({ sol: geriDugme('Kayıtlar', liste), orta: 'Ayarlar' }),
    h('div', { class: 'grup-baslik', text: FACE_ID_ADI }),
    h('div', { class: 'grup' }, satir(`${FACE_ID_ADI} ile aç`, faceAnahtar.kok)),
    faceNot,
    h('div', { class: 'grup-baslik', text: 'Güvenlik' }),
    h(
      'div',
      { class: 'grup' },
      satir(
        'Otomatik kilit',
        secim(S.ayar.kilit_dk, [[1, '1 dk'], [2, '2 dk'], [5, '5 dk'], [15, '15 dk']], (v) => {
          S.ayar.kilit_dk = v;
          ayarKaydet();
        }, 'Otomatik kilit'),
      ),
      satir(
        'Kopyalananı panodan sil',
        secim(S.ayar.pano_sn, [[0, 'Kapalı'], [15, '15 sn'], [30, '30 sn'], [60, '1 dk'], [120, '2 dk']], (v) => {
          S.ayar.pano_sn = v;
          ayarKaydet();
        }, 'Panoyu temizleme süresi'),
      ),
      satir(
        'PIN tuşlarını karıştır',
        anahtarDugmesi(S.ayar.karistir, (g) => {
          S.ayar.karistir = g.checked;
          ayarKaydet();
        }).kok,
      ),
    ),
    h('p', { class: 'grup-not', text: 'Kasa, bu süre boyunca dokunulmazsa ya da uygulama bu süre arka planda kalırsa kilitlenir. iOS panoyu uygulama arka plandayken temizletmez; süre dolduysa sifrelex’e döndüğünüzde temizlenir.' }),
    h('div', { class: 'grup-baslik', text: 'Kasa dosyası' }),
    h('div', { class: 'grup' }, dugmeSatiri('paylas', 'Dışa aktar (bilgisayara)', disaAktar), dugmeSatiri('ice', 'Başka kasa dosyası aç', iceAktar)),
    h('p', { class: 'grup-not' }, bilgiler.map((b, i) => [i ? h('br') : null, b])),
    h('div', { class: 'grup-baslik', text: ' ' }),
    h('div', { class: 'grup' }, dugmeSatiri(null, 'Kasayı bu telefondan sil', sil, 'tehlikeli')),
    h('div', { class: 'grup-baslik', text: 'Yardım' }),
    h('div', { class: 'grup' }, dugmeSatiri('bilgi', 'Yardım ve kurulum', () => yardim(ayarlar))),
    hakkinda(),
  );
}

function hakkinda() {
  return h(
    'p',
    { class: 'alt-yazi' },
    `sifrelex ${sx.version()} · iPhone sürümü`,
    h('br'),
    'Claude yardımıyla oluşturulmuştur.',
    h('br'),
    'İletişim ve hatalar: ',
    h('a', { href: `mailto:${ILETISIM}`, text: ILETISIM }),
  );
}

// ------------------------------------------------------------------- yardım

function yardim(donus) {
  const b = (t) => h('h2', { text: t });
  const p = (...c) => h('p', {}, ...c);
  const k = (t) => h('code', { text: t });
  const ol = (...m) => h('ol', {}, m.map((x) => h('li', {}, x)));
  const ul = (...m) => h('ul', {}, m.map((x) => h('li', {}, x)));
  goster(
    'yardim',
    cubuk({ sol: geriDugme('Geri', donus), orta: 'Yardım' }),
    h(
      'div',
      { class: 'yardim' },
      b('iPhone’a kurulum'),
      ol(
        'sifrelex adresini Safari’de açın.',
        'Paylaş düğmesine, sonra “Ana Ekrana Ekle”ye dokunun.',
        'sifrelex’i ana ekrandaki simgeden açın. Bundan sonra internet olmadan da çalışır.',
      ),
      p('Ana ekrandaki uygulama Safari’den ayrı bir depo kullanır. Kasayı uygulamanın içinden aktarın.'),

      b('Kasayı bilgisayardan telefona aktarma'),
      ol(
        h('span', {}, 'Bilgisayarda sifrelex’i kapatın. Kasa dosyası: ', k('%APPDATA%\\sifrelex\\kasa.sfx')),
        'Dosyayı iCloud Drive ya da OneDrive klasörüne kopyalayın (ya da kendinize e-postayla gönderin).',
        'Telefonda “Kasa dosyasını aç”a dokunun ve dosyayı Dosyalar’dan seçin.',
      ),
      p('Dosya şifrelidir: ana parolanız (ve varsa PIN ile USB anahtarınız) olmadan açılamaz.'),

      b('Telefondaki değişiklikleri bilgisayara aktarma'),
      ol(
        'Ayarlar › Dışa aktar’a dokunun ve “Dosyalar’a Kaydet” ile iCloud Drive’a kaydedin.',
        h('span', {}, 'Bilgisayarda sifrelex kapalıyken bu dosyayı ', k('%APPDATA%\\sifrelex\\kasa.sfx'), ' dosyasının üzerine kopyalayın.'),
      ),
      p('İki tarafta aynı anda değişiklik yapmayın: en son kopyalanan dosya diğerinin üzerine yazar. Telefonda aktarılmamış değişiklik varsa listenin üstünde uyarı çıkar.'),

      b('Neden otomatik doldurma yok?'),
      p('iOS, başka uygulamalardaki ve Safari’deki parola alanlarını yalnız App Store’dan kurulan uygulamaların doldurmasına izin verir; web uygulamaları bunu yapamaz.'),
      p('Bunun yerine listede kaydın yanındaki kopyala düğmesine dokunun, diğer uygulamada parola alanına basılı tutup “Yapıştır”ı seçin.'),

      b(`${FACE_ID_ADI} ile açma`),
      p(
        `Ayarlar’dan açılır. Kasa anahtarı, ${FACE_ID_ADI}’ye (ya da Touch ID’ye) bağlı bir geçiş anahtarının (passkey) ürettiği gizli değerle şifrelenir ve yalnız bu telefonda saklanır. iOS 18 ya da üstü gerekir.`,
      ),
      p(`${FACE_ID_ADI} ile açarken PIN ve USB anahtarı istenmez; bu katmanlar yalnız ana parolayla açarken geçerlidir. Ana parolanızı unutmayın: ${FACE_ID_ADI} kaydı silinirse kasa yalnız onunla açılır.`),

      b('PIN ve USB anahtarı'),
      ul(
        'Bilgisayarda açtığınız katmanlar telefonda da istenir.',
        'PIN tuş takımıyla girilir. Her 2 yanlış denemede bekleme süresi başlar ve uzar (30 sn, 2 dk, 10 dk, 30 dk).',
        h('span', {}, 'USB anahtarı için ', k('anahtar.sfxk'), ' dosyasını Dosyalar’dan seçin. USB-C bellek iPhone’a doğrudan takılabilir.'),
        'PIN, USB anahtarı ve ana parola yalnız bilgisayardaki sifrelex’te değiştirilir.',
      ),

      b('Güvenlik notları'),
      ul(
        'Kasa, ayarlanan süre dokunulmazsa ya da uygulama arka planda kalırsa kilitlenir. Uygulama değiştiricide içerik gizlenir.',
        'Kopyalanan parola ayarlanan süre sonunda panodan silinir. iOS buna yalnız sifrelex öndeyken izin verir. Evrensel Pano açıksa kopyalanan, aynı Apple hesabındaki Mac’inize de geçebilir.',
        'Kasa yalnız bu telefonda durur; hiçbir sunucuya gönderilmez. Telefonu kaybetmeye karşı düzenli olarak dışa aktarın.',
      ),
      hakkinda(),
    ),
  );
}

// -------------------------------------------------------------- başlangıç

async function hizmetciyiKaydet() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  try {
    const kayit = await navigator.serviceWorker.register('sw.js');
    const bekleyen = () => {
      if (kayit.waiting && navigator.serviceWorker.controller) {
        S.guncelleme = kayit.waiting;
        guncellemeyiGoster();
      }
    };
    bekleyen();
    kayit.addEventListener('updatefound', () => {
      const w = kayit.installing;
      w?.addEventListener('statechange', () => w.state === 'installed' && bekleyen());
    });
    navigator.serviceWorker.addEventListener('controllerchange', () => S.guncelliyor && location.reload());
  } catch {
    /* çevrimdışı önbellek olmadan da çalışır */
  }
}

async function basla() {
  try {
    await init();
  } catch (e) {
    ana.replaceChildren(h('p', { class: 'uyari', text: `sifrelex yüklenemedi: ${e.message}` }));
    return;
  }
  try {
    const [bayt, durum, faceid, deneme, ayar] = await Promise.all([oku('kasa'), oku('durum'), oku('faceid'), oku('deneme'), oku('ayarlar')]);
    S.bayt = bayt || null;
    S.durum = durum || {};
    S.faceid = faceid || null;
    S.deneme = deneme || '';
    S.ayar = { ...structuredClone(VARSAYILAN), ...(ayar || {}) };
    S.ayar.uretec = { ...VARSAYILAN.uretec, ...(ayar?.uretec || {}) };
  } catch (e) {
    ana.replaceChildren(h('p', { class: 'uyari', text: `Bu tarayıcıda yerel depo kullanılamıyor (özel sekme olabilir): ${e.message}` }));
    return;
  }
  navigator.storage?.persist?.().catch(() => {});
  hizmetciyiKaydet();
  if (S.bayt) kilitEkrani();
  else karsilama();
}

basla();
