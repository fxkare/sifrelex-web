// sifrelex — iPhone (PWA) sürümü.
//
// Kasa çekirdeği masaüstündeki Rust kodunun kendisidir; WebAssembly'ye
// derlenmiştir (sifrelex_web.js). Bu dosya yalnız arayüzü ve saklamayı yapar:
// şifreli kasa dosyası (kasa.sfx baytları) IndexedDB'de durur, çözülmüş
// kayıtlar yalnız WebAssembly belleğinde, kilit açıkken bulunur. Ağa yalnız
// Ayarlar'da eşitleme sunucusu yazılmışsa, o sunucuya şifreli kasa dosyası
// gider (bkz. eşitleme).
import init, * as sx from './sifrelex_web.js';

const ILETISIM = 'fxkare@gmail.com';
const VARSAYILAN = {
  kilit_dk: 2,
  pano_sn: 30,
  karistir: true,
  uretec: { uzunluk: 20, buyuk: true, kucuk: true, rakam: true, simge: true, benzer: true },
  kelime: { sayi: 5, ayrac: '-', buyuk: true, rakam: true, turkce: false },
  uretec_kip: 'karakter',
  /** Eşitleme sunucusunun adresi (boşsa eşitleme kapalı) ve kasayı sunucuda
   *  ilk kez açarken istenen davet kodu */
  esitleme_adres: '',
  esitleme_davet: '',
  /** Ayarlar › Yazı ve renkler: kalınlık (400/600/700), yazı boyutu (px) ve
   *  bölümlerin renkleri ('#rrggbb'; null = temanın rengi ya da otomatik) */
  gorunus: { kalinlik: 700, boyut: 17, zemin: null, yazi: null, kart: null, kart_yazi: null, cubuk: null, cubuk_yazi: null },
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
  klasorler: [],
  /** Başlıkların masaüstünde seçilen simge ve renkleri: { anahtar: { icon, color } } */
  stiller: {},
  /** Kasa sağlığı raporu: { score, checked, issues: [{code, title, advice, count}], items: { id: [{code, detail}] } } */
  saglik: null,
  /** Liste süzgeci: { t: 'hepsi' | 'favori' | 'tur' (k) | 'klasor' (ad, anahtar) | 'klasorsuz' | 'cop' } */
  suzgec: { t: 'hepsi' },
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
  birlestir: 'M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9',
  zar: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
  yuz: 'M7 3H5a2 2 0 0 0-2 2v2M17 3h2a2 2 0 0 1 2 2v2M7 21H5a2 2 0 0 1-2-2v-2M17 21h2a2 2 0 0 0 2-2v-2M9 9v1M15 9v1M12 9v4h-1M9 16s1 1 3 1 3-1 3-1',
  bilgi: 'M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M12 16v-4M12 8h.01',
  anahtar: 'M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4',
  sil: 'M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM18 9l-6 6M12 9l6 6',
  uyari: 'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01',
  yenile: 'M1 4v6h6M3.51 15a9 9 0 1 0 2.13-9.36L1 10',
  bulut: 'M18 10h-1.26A8 8 0 1 0 9 20h9a5 5 0 0 0 0-10z',
  kuresel: 'M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z',
  not: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8',
  kart: 'M3 4h18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM1 10h22M5 15h4',
  kimlik: 'M3 4h18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM6 10a2 2 0 1 0 4 0a2 2 0 1 0-4 0M5 16s1-2 3-2 3 2 3 2M14 9h5M14 13h5',
  klasor: 'M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z',
  yildiz: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
  eksi: 'M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M8 12h8',
  saat: 'M2 12a10 10 0 1 0 20 0a10 10 0 1 0-20 0M12 6v6l4 2',
  ek: 'M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48',
  nabiz: 'M22 12h-4l-3 9L9 3l-3 9H2',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3zM6.5 6.5h.01M17.5 6.5h.01M6.5 17.5h.01',
  zincir: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  harf: 'M4 7V4h16v3M9 20h6M12 4v16',
};

/** Çizgi simge; `dolu` ise içi de boyanır (dolu yıldız) */
function ikon(ad, dolu) {
  const NS = 'http://www.w3.org/2000/svg';
  const s = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', fill: dolu ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) s.setAttribute(k, v);
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', IKON[ad]);
  s.append(p);
  return s;
}

/* Açılış ekranlarının arka planı: İslam geometrik sanatının sekiz kollu
 * yıldız örgüsü, çizgi (şerit) olarak. Sekizgen ve karelerden oluşan 4.8.8
 * döşemesine Hankin'in "birbirine değen çokgenler" yöntemi uygulanır: her
 * kenarın ortasından iç tarafa, kenarla 67,5° açı yapan iki ışın çıkar ve
 * komşu kenarın ışınıyla buluşur. Sekizgenlerde sekiz, karelerde dört kollu
 * yıldızlar doğar; çizgiler kenar ortalarından komşu çokgene kırılmadan
 * geçer. Desenin simetri grubu p4m'dir (duvar kâğıdı gruplarından *442):
 * dörtlü dönme, dört yönde yansıma ve kaydırma. Elhamra'da ve Selçuklu
 * yapılarında bu ailenin pek çok örneği vardır. */
const DESENLI_EKRANLAR = new Set(['karsilama', 'yeni', 'kilit', 'pin']);
const DESEN_ARALIK = 132; // iki sekizgen merkezi arası (CSS pikseli)
const DESEN_ACI = (67.5 * Math.PI) / 180;
let desen = null;

/** Merkezi (cx, cy), kenar ortasına uzaklığı a olan düzgün n-genin yıldızı.
 *  a0: ilk kenar ortasının açısı. Kapalı yol: kenar ortası, iç köşe, ... */
function desenYildizi(cx, cy, n, a, a0) {
  const tp = Math.tan(Math.PI / n);
  const t = (a * tp) / (Math.cos(DESEN_ACI) + tp * Math.sin(DESEN_ACI));
  const r = Math.hypot(a - t * Math.sin(DESEN_ACI), t * Math.cos(DESEN_ACI));
  const y = (x) => x.toFixed(1);
  let d = '';
  for (let k = 0; k < n; k++) {
    const am = a0 + (k * 2 * Math.PI) / n;
    const ai = am + Math.PI / n;
    d += `${k ? 'L' : 'M'}${y(cx + a * Math.cos(am))} ${y(cy + a * Math.sin(am))}L${y(cx + r * Math.cos(ai))} ${y(cy + r * Math.sin(ai))}`;
  }
  return d + 'Z';
}

/** Deseni pencere boyutunda (yeniden) çizer. Bir sekiz kollu yıldız
 *  ekranın ortasına, varsa uygulama simgesinin tam arkasına gelir. */
function desenCiz() {
  const NS = 'http://www.w3.org/2000/svg';
  if (!desen) {
    desen = document.createElementNS(NS, 'svg');
    desen.id = 'desen';
    desen.setAttribute('aria-hidden', 'true');
    document.body.prepend(desen);
  }
  const g = innerWidth;
  const y = Math.max(innerHeight, screen.height || 0);
  const L = DESEN_ARALIK;
  const a8 = L / 2;
  const a4 = L / (1 + Math.SQRT2) / 2;
  const logo = ana.querySelector('.kilit .logo')?.getBoundingClientRect();
  const cx = g / 2;
  const cy = logo?.height ? logo.top + logo.height / 2 : L * 0.9;
  let d = '';
  for (let j = Math.floor(-cy / L) - 1; j * L + cy < y + L; j++) {
    for (let i = Math.floor(-cx / L) - 1; i * L + cx < g + L; i++) {
      const x0 = cx + i * L;
      const y0 = cy + j * L;
      d += desenYildizi(x0, y0, 8, a8, 0);
      d += desenYildizi(x0 + L / 2, y0 + L / 2, 4, a4, Math.PI / 4);
    }
  }
  const yol = (sinif) => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('class', sinif);
    p.setAttribute('d', d);
    return p;
  };
  desen.replaceChildren(yol('desen-dis'), yol('desen-ic'));
}

let desenBekliyor = false;
addEventListener('resize', () => {
  if (!desen || desenBekliyor) return;
  desenBekliyor = true;
  requestAnimationFrame(() => {
    desenBekliyor = false;
    desenCiz();
  });
});

function goster(ad, ...dugumler) {
  clearInterval(S.sayac);
  S.sayac = null;
  if (S.tusDinleyici) removeEventListener('keydown', S.tusDinleyici);
  S.tusDinleyici = null;
  S.gorunum = ad;
  ana.replaceChildren(...dugumler.flat().filter(Boolean));
  scrollTo(0, 0);
  const desenli = DESENLI_EKRANLAR.has(ad);
  if (desenli) desenCiz();
  document.body.classList.toggle('desenli', desenli);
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

/** Onay penceresi; `hayir: null` tek düğmeli bilgi penceresi yapar.
 *  `girdi: { deger, yer }` verilirse metin kutusu çıkar ve onaylanınca
 *  yazılan metin döner (vazgeçilirse false). */
function sor(baslik, metin, { evet = 'Tamam', hayir = 'Vazgeç', tehlike = false, girdi = null } = {}) {
  const d = document.getElementById('soru');
  const e = document.getElementById('soru-evet');
  const y = document.getElementById('soru-hayir');
  const g = document.getElementById('soru-girdi');
  document.getElementById('soru-baslik').textContent = baslik;
  const m = document.getElementById('soru-metin');
  m.textContent = metin;
  m.hidden = !metin;
  g.hidden = !girdi;
  g.value = girdi?.deger || '';
  g.placeholder = girdi?.yer || '';
  g.inputMode = girdi?.kip || 'text';
  g.autocapitalize = girdi?.kip ? 'off' : 'sentences';
  g.setAttribute('aria-label', girdi?.etiket || 'Ad');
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
    e.onclick = () => bitir(girdi ? g.value : true);
    y.onclick = () => bitir(false);
    g.onkeydown = (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        bitir(g.value);
      }
    };
    d.oncancel = (ev) => {
      ev.preventDefault();
      bitir(false);
    };
    d.showModal();
    if (girdi) {
      g.focus();
      g.select();
    }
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

/** Etiket rozeti ("İş", "Benim evim"): aynı etiket her yerde, bilgisayarda da
 *  aynı renkte (renk etiketten türer, sx.label_color). Etiket yoksa null. */
function etiketRozeti(etiket, renk) {
  const t = (etiket || '').trim();
  if (!t) return null;
  return h('span', { class: `etiket-rozet renk-${renk ?? sx.label_color(t)}`, text: t, title: `Etiket: ${t}` });
}

/** Liste satırının başlığı: başlık ve yanında etiket rozeti */
function baslikSatiri(baslik, etiket, renk, ...ekler) {
  const rozet = etiketRozeti(etiket, renk);
  return h('div', { class: 'deger tek' + (rozet ? ' etiketli' : '') }, rozet ? h('span', { class: 'baslik-metin', text: baslik }) : baslik, rozet, ...ekler);
}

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

/** Kasadaki değişikliği şifreleyip bu cihaza yazar. Eşitleme açıksa
 *  değişiklik kısa süre sonra sunucuya da gönderilir. */
async function kalici({ esitlemeden = false } = {}) {
  const b = S.kasa.to_bytes();
  const durum = { ...S.durum, kirli: true, degisti: Date.now() };
  await yaz({ kasa: b, durum });
  S.bayt = b;
  S.durum = durum;
  if (!esitlemeden) esitlemeyiPlanla(1500);
}

const ayarKaydet = () => yaz({ ayarlar: S.ayar });

// ----------------------------------------------------------------- eşitleme
//
// Ayarlar'da eşitleme sunucusu yazılıysa kasa, bilgisayardaki sifrelex'le o
// sunucu üzerinden kendiliğinden eşitlenir (masaüstündeki `sync::run` ile
// aynı yol): sunucudaki kopya indirilip bu kasayla birleştirilir; sunucuda
// olmayan değişiklik varsa birleşik kasa yüklenir. Sunucu yalnız şifreli
// dosyayı görür. Sunucudaki adres ve erişim anahtarı kasa anahtarından ve
// sunucu adresinden türetilir; aynı kasanın her kopyasında aynıdır. Kasa
// anahtarı yenilenince (bilgisayarda ana parola değişince) kasa sunucuda yeni
// kimliğe taşınır, eski kimlik kapanır (410).

const ES = {
  /** 'kapali' | 'bekliyor' | 'calisiyor' | 'tamam' | 'hata' */
  hal: 'kapali',
  hata: '',
  sonTamam: 0,
  surum: 0,
  /** Turun ait olduğu kasa ve sunucu; değişince aşağıdakiler sıfırlanır */
  kasa: null,
  adres: '',
  /** Sunucudaki son görülen sürüm ve o sürümün içerik özeti */
  bilinen: null,
  esit: null,
  calisiyor: false,
  yeniden: false,
  zaman: null,
  hatalar: 0,
  sonTur: 0,
  /** Son hata, sunucudaki kopyanın açılamamasından */
  okunamadi: false,
  /** Kullanıcı sunucudaki kopyayı buradakiyle değiştirmeyi onayladı */
  degistir: false,
};
const ESITLEME_DENEME = 5;
const ESITLEME_SINIR = 40 * 1024 * 1024;
/** Değişiklik yokken sunucuya bu aralıkla bakılır; hata sürerken seyrekleşir */
const ESITLEME_ARALIK = 60000;
const ESITLEME_EN_SEYREK = 300000;

const esitlemeAcik = () => !!S.ayar.esitleme_adres;

/** Sayfanın güvenlik kuralının (CSP connect-src) izin verdiği sunucular.
 *  Erişim anahtarı yalnız bunlara gidebilir; adres kutusu da buna göre
 *  denetlenir. Başka bir sunucu için sifrelex-web yeniden derlenmelidir. */
function izinliSunucular() {
  const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || '';
  const m = /(?:^|;)\s*connect-src([^;]*)/.exec(csp);
  return m ? m[1].trim().split(/\s+/).filter((k) => /^https?:\/\//.test(k)) : [];
}

/** Adresin kökeni izinli sunuculardan biri mi (`https://*.ornek` de olur)? */
function izinliAdres(adres) {
  let u;
  try {
    u = new URL(adres);
  } catch {
    return false;
  }
  return izinliSunucular().some((k) => {
    const [sema, ev] = k.split('://');
    if (u.protocol !== `${sema}:`) return false;
    const ad = ev.replace(/\/+$/, '');
    return ad.startsWith('*.') ? u.host.endsWith(ad.slice(1)) : u.host === ad;
  });
}

/** `ms` sonra eşitler (planlanmış olanı erteler) */
function esitlemeyiPlanla(ms = 0) {
  clearTimeout(ES.zaman);
  if (S.kasa && esitlemeAcik()) ES.zaman = setTimeout(esitle, ms);
}

async function esitle() {
  clearTimeout(ES.zaman);
  const kasa = S.kasa;
  if (!kasa || !esitlemeAcik()) return;
  if (ES.calisiyor) {
    ES.yeniden = true;
    return;
  }
  if (ES.kasa !== kasa || ES.adres !== S.ayar.esitleme_adres) Object.assign(ES, { kasa, adres: S.ayar.esitleme_adres, bilinen: null, esit: null, hatalar: 0 });
  ES.calisiyor = true;
  ES.yeniden = false;
  const degistir = ES.degistir;
  ES.degistir = false;
  esitlemeDurumu('calisiyor');
  let sonuc = null;
  let hata = null;
  try {
    sonuc = await esitlemeTuru(kasa, degistir);
  } catch (e) {
    hata = e;
  }
  ES.calisiyor = false;
  ES.sonTur = Date.now();
  // Bu arada kilitlendiyse yarım kalan tur önemsiz
  if (S.kasa !== kasa) return;
  if (hata) {
    ES.hatalar++;
    ES.okunamadi = sx.is_unreadable_remote(hata.message);
    esitlemeDurumu('hata', hata.message);
  } else {
    ES.hatalar = 0;
    ES.okunamadi = false;
    ES.sonTamam = Date.now();
    ES.surum = sonuc.surum;
    // Kasa sunucuda yeni kimlikte var: taşıma bilgisi artık gerekmez
    if (kasa.sync_moved()) await kalici({ esitlemeden: true });
    if (sonuc.acildi && S.ayar.esitleme_davet) {
      S.ayar.esitleme_davet = '';
      await ayarKaydet();
      bildir('Kasa sunucuda açıldı; davet kodu artık gerekmediği için ayarlardan silindi.');
      if (S.gorunum === 'ayarlar') ayarlar();
    }
    // Bu telefondaki kasa sunucudakiyle aynı: aktarılmamış değişiklik yok
    if (S.durum.kirli && kasa.sync_digest() === ES.esit) {
      S.durum = { ...S.durum, kirli: false };
      await yaz({ durum: S.durum });
    }
    esitlemeDurumu('tamam');
    if (degistir) bildir('Sunucudaki kopya bu telefondakiyle değiştirildi.');
    else if (sonuc.ozetler.length) bildir(`Eşitlendi: ${sonuc.ozetler.join(' ')}`);
  }
  if (ES.yeniden) esitlemeyiPlanla(0);
}

/** Bir eşitleme turu; masaüstündeki `sync::run` ile aynı adımlar. `degistir`
 *  verilirse sunucudaki kopya birleştirilmeden buradakiyle değiştirilir
 *  (yalnız sunucudaki kopya açılamadığında, kullanıcı onaylayınca). */
async function esitlemeTuru(kasa, degistir = false) {
  const k = JSON.parse(kasa.sync_keys(ES.adres));
  const adres = `${ES.adres}/v/${k.id}`;
  const yetki = `Bearer ${k.token}`;
  const ozetler = [];
  const kilitliyse = () => {
    if (S.kasa !== kasa) throw new Error('Kasa kilitlendi.');
  };
  const birlestir = async (b) => {
    const m = JSON.parse(kasa.merge_remote(b));
    if (m.changed) {
      await kalici({ esitlemeden: true });
      kilitliyse();
      esitlemedenSonraCiz();
    }
    if (!m.empty) ozetler.push(m.summary);
    return m;
  };
  for (let i = 0; i < ESITLEME_DENEME; i++) {
    const basliklar = { Authorization: yetki };
    if (ES.bilinen != null) basliklar['If-None-Match'] = `"${ES.bilinen}"`;
    const r = await sunucuIstegi(adres, { headers: basliklar });
    kilitliyse();
    if (r.status === 304) {
      if (ES.esit === kasa.sync_digest()) return { surum: ES.bilinen, ozetler };
    } else if (r.status === 404) {
      ES.bilinen = ES.esit = null;
      // Kasa taşınacağı eski kimlikte varsa oradaki son değişiklikler alınır
      const o = await sunucuIstegi(`${ES.adres}/v/${k.onceki_id}`, { headers: { Authorization: `Bearer ${k.onceki_token}` } });
      kilitliyse();
      if (o.status === 200 && !degistir) {
        const b = await sinirliOku(o);
        kilitliyse();
        await birlestir(b);
      }
    } else if (r.status === 410) {
      throw new Error(ESITLEME_KAPALI);
    } else if (r.status === 200) {
      const surum = etagSurumu(r);
      if (surum == null || !(r.headers.get('Content-Type') || '').startsWith('application/octet-stream')) {
        throw new Error('Bu adres bir sifrelex eşitleme sunucusu değil; Ayarlar’daki sunucu adresini denetleyin.');
      }
      if (degistir) {
        ES.bilinen = surum;
        ES.esit = null;
      } else {
        const b = await sinirliOku(r);
        kilitliyse();
        const m = await birlestir(b);
        ES.bilinen = surum;
        ES.esit = m.theirs;
        if (kasa.sync_digest() === m.theirs) return { surum, ozetler };
      }
    } else {
      throw await sunucuHatasi(r);
    }
    const b = kasa.to_bytes();
    const ozet = kasa.sync_digest();
    if (b.length > ESITLEME_SINIR) throw new Error('Kasa dosyası eşitleme sunucusu için fazla büyük (en çok 40 MB).');
    const yb = { Authorization: yetki, 'Content-Type': 'application/octet-stream' };
    let y;
    if (ES.bilinen != null) {
      y = await sunucuIstegi(adres, { method: 'PUT', headers: { ...yb, 'If-Match': `"${ES.bilinen}"` }, body: b });
    } else {
      // Kasa sunucuda yok: önce eski kimlikten taşımayı dene, olmazsa davet
      y = await sunucuIstegi(adres, { method: 'PUT', headers: { ...yb, 'If-None-Match': '*', 'X-Tasi': k.kanit }, body: b });
      kilitliyse();
      if (y.status === 404 || y.status === 410) {
        const davet = (S.ayar.esitleme_davet || '').trim();
        if (!davet) throw new Error('Kasa sunucuda henüz yok. İlk eşitleme için Ayarlar › Eşitleme’ye sunucunun davet kodunu yazın.');
        y = await sunucuIstegi(adres, { method: 'PUT', headers: { ...yb, 'If-None-Match': '*', 'X-Davet': davet }, body: b });
      }
    }
    kilitliyse();
    const acildi = y.status === 201;
    if (y.status === 200 || acildi) {
      const surum = etagSurumu(y);
      if (surum == null) throw new Error('Sunucu yeni sürümü bildirmedi.');
      ES.bilinen = surum;
      ES.esit = ozet;
      return { surum, ozetler, acildi };
    }
    // 412: başka bir cihaz araya girdi; indirip yeniden birleştir
    if (y.status !== 412) throw await sunucuHatasi(y);
  }
  throw new Error('Kasa başka bir cihazda sürekli değişiyor; eşitleme biraz sonra yeniden denenecek.');
}

const ESITLEME_KAPALI = 'Bu kasanın sunucudaki kopyası kapatıldı: kasa anahtarı başka bir cihazda yenilendi (ana parola değişti). Kasayı o cihazdan bu telefona yeniden aktarın.';

/** Yanıt gövdesini en çok ESITLEME_SINIR bayta kadar okur */
async function sinirliOku(r) {
  const fazla = () => new Error('Sunucudaki kasa dosyası fazla büyük (en çok 40 MB).');
  if (Number(r.headers.get('Content-Length') || 0) > ESITLEME_SINIR) {
    r.body?.cancel();
    throw fazla();
  }
  if (!r.body) return new Uint8Array(await r.arrayBuffer());
  const okuyucu = r.body.getReader();
  const parcalar = [];
  let toplam = 0;
  for (;;) {
    const { done, value } = await okuyucu.read();
    if (done) break;
    toplam += value.byteLength;
    if (toplam > ESITLEME_SINIR) {
      okuyucu.cancel();
      throw fazla();
    }
    parcalar.push(value);
  }
  const b = new Uint8Array(toplam);
  let i = 0;
  for (const p of parcalar) {
    b.set(p, i);
    i += p.byteLength;
  }
  return b;
}

async function sunucuIstegi(adres, secenek) {
  try {
    return await fetch(adres, { ...secenek, cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(60000) });
  } catch {
    throw new Error(navigator.onLine === false ? 'İnternet bağlantısı yok; bağlanınca yeniden denenecek.' : 'Sunucuya ulaşılamadı. İnternet bağlantısını ve sunucu adresini denetleyin.');
  }
}

/** ETag başlığındaki sürüm: "5" → 5 */
function etagSurumu(r) {
  const m = /^(?:W\/)?"?(\d+)"?$/.exec((r.headers.get('ETag') || '').trim());
  return m ? Number(m[1]) : null;
}

/** Sunucunun reddettiği isteğin Türkçe açıklaması */
async function sunucuHatasi(r) {
  let soz = '';
  try {
    soz = String((await r.json()).hata || '');
  } catch {
    /* JSON değil */
  }
  if (r.status === 401) return new Error('Sunucu bu kasanın erişim anahtarını kabul etmedi.');
  if (r.status === 410) return new Error(ESITLEME_KAPALI);
  if (soz) return new Error(`Sunucu: ${soz}`);
  if (r.status === 413) return new Error('Kasa dosyası sunucu için fazla büyük.');
  if (r.status === 429) return new Error('Sunucuya çok sık istek gönderildi; biraz sonra yeniden denenecek.');
  return new Error(`Sunucu isteği reddetti (HTTP ${r.status}). Sunucu adresini denetleyin.`);
}

/** Eşitleme kasaya başka cihazdan değişiklik getirdi: liste ve açık kayıt
 *  yenilenir. Yazı yazılan ekrana ve düzenlenen kayda dokunulmaz; düzenlenen
 *  kayıt kaydedilince daha yeni olduğu için o geçerli olur. */
function esitlemedenSonraCiz() {
  const onceki = S.liste.find((r) => r.id === S.ayrintiKaydi)?.modified;
  listeyiYenile();
  if (document.activeElement?.matches?.('input, textarea, select')) return;
  const y = scrollY;
  if (S.gorunum === 'liste') liste();
  else if (S.gorunum === 'ayrinti' && S.liste.find((r) => r.id === S.ayrintiKaydi)?.modified !== onceki) ayrinti(S.ayrintiKaydi);
  else return;
  scrollTo(0, y);
}

const goreliZaman = (ms) => {
  const sn = Math.max(0, (Date.now() - ms) / 1000);
  if (sn < 60) return 'az önce';
  if (sn < 3600) return `${Math.floor(sn / 60)} dakika önce`;
  if (sn < 86400) return `${Math.floor(sn / 3600)} saat önce`;
  return tarih(ms);
};

function esitlemeYazisi() {
  if (!esitlemeAcik()) return 'Kapalı: sunucu adresi yok.';
  switch (ES.hal) {
    case 'calisiyor':
      return 'Eşitleniyor…';
    case 'tamam':
      return `Eşitlendi, ${goreliZaman(ES.sonTamam)} (sunucudaki sürüm ${ES.surum}).`;
    case 'hata':
      return `Eşitlenemedi: ${ES.hata}`;
    default:
      return 'Kilit açılınca eşitlenecek.';
  }
}

/** Durumu değiştirip ekrandaki eşitleme yazılarını ve şeridini yeniler */
function esitlemeDurumu(hal, hata = '') {
  if (hal) {
    ES.hal = hal;
    ES.hata = hata;
  }
  for (const e of document.querySelectorAll('.esitleme-durum')) e.textContent = esitlemeYazisi();
  // Şerit yalnız içeriği değişince yeniden çizilir: düğmesine dokunulurken
  // öğe değişirse dokunuş boşa gider
  const anahtar = JSON.stringify([esitlemeAcik(), ES.hal, ES.hata, ES.okunamadi, !!S.durum.kirli]);
  for (const yer of document.querySelectorAll('.esitleme-yeri')) {
    if (yer.dataset.anahtar === anahtar) continue;
    yer.dataset.anahtar = anahtar;
    yer.replaceChildren(...seritIcerigi());
  }
}

// Görünürken dakikada bir (hata sürerken seyrekleşerek) eşitler; "az önce"
// gibi yazılar da tazelenir
setInterval(() => {
  if (!S.kasa || !esitlemeAcik() || document.hidden) return;
  const bekle = ES.hatalar ? Math.min(ESITLEME_ARALIK * 2 ** (ES.hatalar - 1), ESITLEME_EN_SEYREK) : ESITLEME_ARALIK;
  if (!ES.calisiyor && Date.now() - ES.sonTur >= bekle) esitle();
  else esitlemeDurumu();
}, 5000);
addEventListener('online', () => esitlemeyiPlanla(1000));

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
    esitlemeyiPlanla(300);
  }
});
addEventListener('pagehide', gizle);
addEventListener('pageshow', () => {
  zamanAsimi();
  document.body.classList.remove('gizli');
});

function kasayiKapat() {
  clearTimeout(ES.zaman);
  ES.kasa = null;
  if (S.kasa) {
    S.kasa.free();
    S.kasa = null;
  }
  S.liste = [];
  S.klasorler = [];
  S.stiller = {};
  S.saglik = null;
  S.suzgec = { t: 'hepsi' };
  S.sorgu = '';
}

function kilitle(neden) {
  soruyuKapat?.(false);
  paletiKapat?.();
  kasayiKapat();
  if (S.bayt) kilitEkrani(neden);
  else karsilama();
}

// ----------------------------------------------------------------- dosyalar

function dosyaSec(accept) {
  return new Promise((tamam) => {
    const g = h('input', { type: 'file', hidden: true, accept });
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
      'Bu telefonda yapılıp bilgisayara aktarılmamış değişiklikler var. Başka bir kasa dosyası açarsanız bunlar kaybolur.\n\nİki taraftaki değişiklikleri korumak için bunun yerine kasayı açıp Ayarlar › Bilgisayardaki kopyayla birleştir’i kullanın.',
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

/** Bilgisayardaki kasa.sfx'i (aynı kasanın kopyası) bu telefondaki kasayla birleştirir */
async function birlestir() {
  if (!S.kasa) return;
  const f = await dosyaSec();
  if (!f) return;
  if (f.size > 64 * 1024 * 1024) {
    bilgiVer('Birleştirilemedi', 'Dosya bir kasa için fazla büyük.');
    return;
  }
  const b = new Uint8Array(await f.arrayBuffer());
  const onceki = new Set(cakisanlar().map((g) => g.key));
  const s = await degistir((k) => JSON.parse(k.merge(b)), 'Birleştirilemedi');
  if (!s) return;
  const r = s.sonuc;
  const yeniCakisma = cakisanlar().filter((g) => !onceki.has(g.key)).length;
  if (S.gorunum === 'ayarlar') ayarlar();
  bilgiVer(
    r.empty ? 'Kayıtlar zaten aynı' : 'Kasalar birleştirildi',
    r.summary +
      (yeniCakisma ? `\n\n${yeniCakisma} hesapta aynı site ve kullanıcı adı için farklı parolalı kayıtlar var. Kayıtlar › “Çakışan hesaplar”da geçerli parolayı seçin.` : '') +
      (r.empty && !r.kept ? '' : '\n\nTelefondaki değişiklikleri bilgisayara da almak için Ayarlar › Dışa aktar’a dokunun; bilgisayarda ≡ menüsündeki “Başka bir kopyayla birleştir…” ile açın.'),
  );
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
  esitlemeyiPlanla(0);
}

/** Başlık sırası: Türkçe alfabe, büyük-küçük harf ve aksan farkı gözetmeden.
 *  Karşılaştırıcı bir kez kurulur; `localeCompare` her karşılaştırmada yenisini kurardı. */
const BASLIK_SIRASI = new Intl.Collator('tr', { sensitivity: 'base' });

function listeyiYenile() {
  S.liste = JSON.parse(S.kasa.list()).sort((a, b) => BASLIK_SIRASI.compare(a.title, b.title));
  for (const r of S.liste) r.klasorAnahtari = r.folder.trim() ? sx.fold(r.folder.trim()) : '';
  S.klasorler = JSON.parse(S.kasa.folders());
  S.stiller = JSON.parse(S.kasa.styles());
  S.saglik = JSON.parse(S.kasa.health());
  // Seçili klasör silindiyse ya da adı değiştiyse tüm kayıtlara dönülür
  if (S.suzgec.t === 'klasor' && !S.klasorler.some((k) => sx.fold(k) === S.suzgec.anahtar)) S.suzgec = { t: 'hepsi' };
}

function kayit(id) {
  const j = S.kasa?.entry(id);
  return j ? JSON.parse(j) : null;
}

/** Kaydın kasa sağlığı bulguları: [{ code, detail }] */
const sorunlar = (id) => S.saglik?.items[id] || [];
const sorunTuru = (code) => S.saglik?.issues.find((i) => i.code === code);
const SORUN_KISA = { conflict: 'Çakışma', reused: 'Aynı parola', weak: 'Zayıf', insecure: 'http://', expired: 'Süresi dolmuş', old: 'Eski' };
/** Çakışan hesaplar: [{ key, site, username, label, local, ids, passwords, detail, hints }] */
const cakisanlar = () => S.saglik?.conflicts || [];
const cakismasi = (id) => cakisanlar().find((g) => g.ids.includes(id));
/** Birden çok hesapta kullanılan parolalar: [{ ids, accounts, detail }]; parola yazılmaz */
const ortakParolalar = () => S.saglik?.reused || [];
const ortakGrubu = (id) => ortakParolalar().find((g) => g.ids.includes(id));
/** Gruptaki kayıtların listedeki özetleri (başlık sırasıyla) */
const grupSatirlari = (g) => g.ids.map((id) => S.liste.find((r) => r.id === id)).filter(Boolean);
/** Benzersiz başlıklar: "Banka, Forum, Posta" */
const grupAdlari = (satirlar, haric) => {
  const adlar = [];
  for (const r of satirlar) {
    if (r.id === haric) continue;
    const t = (r.title || '').trim() || '(başlıksız)';
    const ad = r.label ? `${t} (${r.label})` : t;
    if (!adlar.some((a) => sx.fold(a) === sx.fold(ad))) adlar.push(ad);
  }
  return adlar;
};
/** Sağlık görünümünde sıralama: en önemli sorun önce */
const sorunSirasi = (id) => Math.min(...sorunlar(id).map((b) => S.saglik.issues.findIndex((i) => i.code === b.code)));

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
      h('p', { class: 'bilgi', text: 'Parolalarınız bu telefonda, şifreli olarak durur. Hesap yok, sunucu gerekmez.' }),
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

/** Listenin üstündeki uyarı: eşitleme açıksa eşitleme hatası, kapalıysa
 *  dışa aktarılmamış değişiklik */
function kirliSerit() {
  return h('div', { class: 'esitleme-yeri' }, ...seritIcerigi());
}

function seritIcerigi() {
  if (esitlemeAcik()) {
    if (ES.hal !== 'hata') return [];
    const dugme = ES.okunamadi
      ? h('button', { type: 'button', text: 'Sunucudakini değiştir', onclick: sunucudakiniDegistir })
      : h('button', { type: 'button', text: 'Yeniden dene', onclick: esitle });
    return [h('div', { class: 'serit' }, ikon('bulut'), h('div', { class: 'govde', text: `Eşitlenemedi: ${ES.hata}` }), dugme)];
  }
  if (!S.durum.kirli) return [];
  return [
    h(
      'div',
      { class: 'serit' },
      ikon('uyari'),
      h('div', { class: 'govde', text: 'Telefondaki değişiklikler henüz bilgisayara aktarılmadı.' }),
      h('button', { type: 'button', text: 'Dışa aktar', onclick: disaAktar }),
    ),
  ];
}

/** Sunucudaki açılamayan kopyayı (onay alıp) bu telefondakiyle değiştirir */
async function sunucudakiniDegistir() {
  const evet = await sor(
    'Sunucudaki kopya değiştirilsin mi?',
    'Sunucudaki kopya açılamıyor: bozulmuş ya da bu kasaya ait değil. Yerine bu telefondaki kasa yüklenecek; sunucudaki kopyada olup burada olmayan bir değişiklik varsa kaybolur (sunucu eski sürümleri bir süre saklar). Bilgisayardaki sifrelex sunucudakini açabiliyorsa önce orada eşitlemeyi deneyin.',
    { evet: 'Değiştir', tehlike: true },
  );
  if (!evet) return;
  ES.degistir = true;
  esitle();
}

const TURLER = {
  login: { ad: 'Giriş', cogul: 'Girişler', ikon: 'kuresel', aciklama: 'Kullanıcı adı, parola ve web adresi' },
  note: { ad: 'Güvenli not', cogul: 'Güvenli notlar', ikon: 'not', aciklama: 'Şifreli saklanan serbest metin' },
  card: { ad: 'Kart', cogul: 'Kartlar', ikon: 'kart', aciklama: 'Banka ya da kredi kartı' },
  identity: { ad: 'Kimlik', cogul: 'Kimlikler', ikon: 'kimlik', aciklama: 'Ad soyad, T.C. kimlik no, adres…' },
};

const klasorSuzgeci = (ad) => ({ t: 'klasor', ad, anahtar: sx.fold(ad.trim()) });

/** Türlerin varsayılan renkleri (masaüstündeki sol paneldeki gibi) */
const TUR_RENK = { login: '#3c78e1', note: '#cd961e', card: '#37a055', identity: '#915fd7' };
/** Tür başlıklarının simge anahtarları (vault::Kind::style_key) */
const TUR_ANAHTAR = { login: 'tur:giris', note: 'tur:not', card: 'tur:kart', identity: 'tur:kimlik' };

/** Tür ve klasör çiplerinin rengi: masaüstünde seçilen ya da varsayılan.
 *  { sinif } (etiket paleti) ya da { renk } döner; diğer çiplerde null.
 *  Renk style özniteliğiyle değil CSSOM ile verilir: CSP satır içi stile izin vermez. */
function cipRengi(f) {
  const anahtar = f.t === 'tur' ? TUR_ANAHTAR[f.k] : f.t === 'klasor' ? 'klasor:' + f.anahtar : f.t === 'klasorsuz' ? 'klasorsuz' : null;
  if (!anahtar) return null;
  const secilen = S.stiller?.[anahtar]?.color || '';
  if (/^#[0-9a-f]{6}$/i.test(secilen)) return { renk: secilen };
  if (f.t === 'tur') return { renk: TUR_RENK[f.k] };
  if (f.t === 'klasor') return { sinif: `renk-${sx.label_color(f.ad)}` };
  return { renk: '#7d828c' };
}
const ayniSuzgec = (a, b) => a.t === b.t && a.k === b.k && a.ad === b.ad;

/** Satır (liste özeti) süzgece uyuyor mu? Çöp kutusu yalnız silinenleri, diğerleri yalnız yerindekileri gösterir. */
function suzgecUyar(r, f = S.suzgec) {
  if (f.t === 'cop') return r.deleted > 0;
  if (r.deleted > 0) return false;
  switch (f.t) {
    case 'favori':
      return r.favorite;
    case 'tur':
      return r.kind === f.k;
    case 'klasor':
      return r.klasorAnahtari === f.anahtar;
    case 'klasorsuz':
      return !r.klasorAnahtari;
    case 'saglik':
      return sorunlar(r.id).length > 0;
    case 'cakisma':
      return !!cakismasi(r.id);
    case 'ortak':
      return !!ortakGrubu(r.id);
    default:
      return true;
  }
}

function suzgecAdi(f = S.suzgec) {
  if (f.t === 'tur') return TURLER[f.k].cogul;
  if (f.t === 'klasor') return f.ad;
  return { favori: 'Favoriler', klasorsuz: 'Klasörsüz', cop: 'Çöp kutusu', saglik: 'Kasa sağlığı', cakisma: 'Çakışan hesaplar', ortak: 'Çakışan parolalar' }[f.t] || 'Kayıtlar';
}

/** Kasada değişiklik yapar, bu cihaza yazar ve listeyi yeniler. Başarısızsa
 *  hatayı gösterip `null`, başarılıysa `{ sonuc }` döndürür. */
async function degistir(is, hataBasligi = 'Kaydedilemedi') {
  if (!S.kasa) return null;
  try {
    const sonuc = is(S.kasa);
    await kalici();
    listeyiYenile();
    return { sonuc };
  } catch (x) {
    bilgiVer(hataBasligi, x.message);
    return null;
  }
}

function kayitSimgesi(r, buyuk) {
  const tur = r.kind || 'login';
  if (tur === 'login') return avatar(r.title, buyuk);
  return h('div', { class: `avatar tur-${tur}` + (buyuk ? ' buyuk' : ''), 'aria-hidden': 'true' }, ikon(TURLER[tur].ikon));
}

function turSimgesi(tur) {
  return h('div', { class: `avatar tur-${tur}`, 'aria-hidden': 'true' }, ikon(TURLER[tur].ikon));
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
  const cipler = suzgecCubugu();
  const yerinde = S.liste.filter((r) => !r.deleted).length;
  const copte = S.liste.length - yerinde;
  goster(
    'liste',
    cubuk({
      sol: cubukDugme(ikon('kilit'), () => kilitle(), { etiket: 'Kilitle' }),
      sag: [
        cubukDugme(ikon('ayar'), ayarlar, { etiket: 'Ayarlar' }),
        cubukDugme(ikon('zar'), uretici, { etiket: 'Parola üretici' }),
        cubukDugme(ikon('arti'), yeniKayit, { etiket: 'Yeni kayıt' }),
      ],
    }),
    h('h1', { class: 'buyuk', text: suzgecAdi() }),
    guncellemeSeridi(),
    kirliSerit(),
    h('div', { class: 'arama' }, h('label', {}, ikon('ara'), arama), cipler),
    suzgecAraclari(copte),
    kap,
    h('p', { class: 'alt-yazi', text: `${yerinde} kayıt` + (copte ? ` · çöp kutusunda ${copte}` : '') }),
  );
  ciz();
  cipler.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}

/** Aramanın altındaki yatay süzgeç çipleri */
function suzgecCubugu() {
  const cip = (f, yazi, ik) => {
    const renk = cipRengi(f);
    const dugme = h(
      'button',
      {
        type: 'button',
        class: renk ? `cip renkli ${renk.sinif || ''}`.trim() : 'cip',
        'aria-pressed': String(ayniSuzgec(f, S.suzgec)),
        onclick: () => {
          S.suzgec = f;
          liste();
        },
      },
      ik ? ikon(ik, f.t === 'favori') : null,
      yazi,
    );
    if (renk?.renk) dugme.style.setProperty('--etiket', renk.renk);
    return dugme;
  };
  const copte = S.liste.some((r) => r.deleted);
  const sorunlu = Object.keys(S.saglik?.items || {}).length;
  return h(
    'div',
    { class: 'cipler', role: 'toolbar', 'aria-label': 'Süzgeç' },
    cip({ t: 'hepsi' }, 'Tümü'),
    cip({ t: 'favori' }, 'Favoriler', 'yildiz'),
    cip({ t: 'saglik' }, ['Sağlık', sorunlu ? h('span', { class: 'rozet', text: String(sorunlu) }) : null], 'nabiz'),
    cakisanlar().length || S.suzgec.t === 'cakisma' ? cip({ t: 'cakisma' }, ['Çakışan hesaplar', cakisanlar().length ? h('span', { class: 'rozet', text: String(cakisanlar().length) }) : null], 'birlestir') : null,
    ortakParolalar().length || S.suzgec.t === 'ortak' ? cip({ t: 'ortak' }, ['Çakışan parolalar', ortakParolalar().length ? h('span', { class: 'rozet', text: String(ortakParolalar().length) }) : null], 'zincir') : null,
    Object.entries(TURLER).map(([k, t]) => cip({ t: 'tur', k }, t.cogul, t.ikon)),
    S.klasorler.map((ad) => cip(klasorSuzgeci(ad), ad, 'klasor')),
    S.klasorler.length ? cip({ t: 'klasorsuz' }, 'Klasörsüz', 'klasor') : null,
    copte || S.suzgec.t === 'cop' ? cip({ t: 'cop' }, 'Çöp kutusu', 'cop') : null,
    h(
      'button',
      {
        type: 'button',
        class: 'cip ekle',
        onclick: async () => {
          const ad = await klasorEkle();
          if (ad != null) {
            S.suzgec = klasorSuzgeci(ad);
            liste();
          }
        },
      },
      ikon('arti'),
      'Klasör',
    ),
  );
}

/** Klasör ya da çöp kutusu açıkken başlığın altındaki işlemler */
function suzgecAraclari(copte) {
  const f = S.suzgec;
  const dugme = (ik, yazi, tik, tehlike) => h('button', { type: 'button', class: 'metin-dugme' + (tehlike ? ' tehlike' : ''), onclick: tik }, ikon(ik), yazi);
  if (f.t === 'klasor') {
    return h('div', { class: 'araclar' }, dugme('kalem', 'Yeniden adlandır', () => klasoruAdlandir(f.ad)), dugme('cop', 'Klasörü sil', () => klasoruSil(f.ad), true));
  }
  if (f.t === 'saglik') return saglikOzeti();
  if (f.t === 'cakisma') {
    return h('p', { class: 'grup-not ust', text: 'Aynı site ve kullanıcı adı için birden çok kayıt. Hesaba dokunun: aynı hesapsa geçerli parolayı seçip birleştirin; farklı hesap ya da cihazsa (evdeki ve okuldaki modem gibi) her birine bir etiket verin.' });
  }
  if (f.t === 'ortak') {
    return h('p', { class: 'grup-not ust', text: 'Aynı parolayı kullanan hesaplar; her satır bir parola. Satıra dokunun: o parolayı paylaşan bütün hesapları görür, her birine ayrı parola verirsiniz.' });
  }
  if (f.t === 'cop') {
    return [
      h('p', { class: 'grup-not ust', text: 'Çöp kutusundaki kayıtlar aramada ve kopyalamada kullanılmaz. Geri yüklemek için kayda dokunun.' }),
      copte ? h('div', { class: 'araclar' }, dugme('cop', 'Çöp kutusunu boşalt', copuBosalt, true)) : null,
    ];
  }
  return null;
}

/** Sağlık görünümünün üstündeki puan ve sorun özeti */
function saglikOzeti() {
  const r = S.saglik;
  if (!r) return null;
  const renk = r.score >= 90 ? 'iyi' : r.score >= 60 ? 'orta' : 'kotu';
  const sorunlu = r.issues.filter((i) => i.count);
  return [
    h(
      'div',
      { class: 'grup saglik-ozet' },
      h('div', { class: 'satir' }, h('div', { class: `puan ${renk}`, text: String(r.score) }), h('div', { class: 'govde' }, h('div', { class: 'deger', text: '/ 100 sağlık puanı' }), h('div', { class: 'alt', text: `${r.checked} kayıt denetlendi` }))),
      sorunlu.length
        ? sorunlu.map((i) =>
            h(
              'div',
              { class: 'satir sorun' },
              ikon('uyari'),
              h(
                'div',
                { class: 'govde' },
                h('div', { class: 'deger', text: i.code === 'conflict' ? `${i.title}: ${r.conflicts.length} hesapta ${i.count} kayıt` : `${i.title}: ${i.count}` }),
                h('div', { class: 'aciklama', text: i.advice }),
                i.code === 'conflict'
                  ? h(
                      'button',
                      {
                        type: 'button',
                        class: 'metin-dugme satir-ici',
                        onclick: () => {
                          S.suzgec = { t: 'cakisma' };
                          liste();
                        },
                      },
                      ikon('birlestir'),
                      'Çakışmaları gider',
                    )
                  : i.code === 'reused' && r.reused?.length
                    ? h(
                        'button',
                        {
                          type: 'button',
                          class: 'metin-dugme satir-ici',
                          onclick: () => {
                            S.suzgec = { t: 'ortak' };
                            liste();
                          },
                        },
                        ikon('zincir'),
                        `Aynı parolayı kullananlar (${r.reused.length} parola)`,
                      )
                    : null,
              ),
            ),
          )
        : h('div', { class: 'satir' }, h('div', { class: 'govde iyi', text: 'Sorun bulunmadı.' })),
    ),
    h('p', { class: 'grup-not', text: 'Denetim bu telefonda yapılır; parolalar hiçbir yere gönderilmez. Düzeltmek için kayda dokunun.' }),
  ];
}

async function klasorEkle() {
  const ad = await sor('Yeni klasör', 'Kayıtlarınızı gruplamak için bir ad verin.', { evet: 'Ekle', girdi: { yer: 'ör. Banka' } });
  if (!ad) return null;
  const r = await degistir((k) => k.add_folder(ad), 'Klasör eklenemedi');
  if (!r) return null;
  bildir(`“${r.sonuc}” klasörü eklendi.`);
  return r.sonuc;
}

async function klasoruAdlandir(ad) {
  const yeni = await sor('Klasörü yeniden adlandır', `“${ad}” klasörünün yeni adı:`, { evet: 'Kaydet', girdi: { deger: ad } });
  if (!yeni) return;
  const r = await degistir((k) => k.rename_folder(ad, yeni), 'Yeniden adlandırılamadı');
  if (!r) return;
  S.suzgec = klasorSuzgeci(r.sonuc);
  liste();
  bildir('Klasör yeniden adlandırıldı.');
}

async function klasoruSil(ad) {
  if (!(await sor(`“${ad}” klasörü silinsin mi?`, 'İçindeki kayıtlar silinmez, klasörsüz kalır.', { evet: 'Sil', tehlike: true }))) return;
  const r = await degistir((k) => k.delete_folder(ad));
  if (!r) return;
  S.suzgec = { t: 'hepsi' };
  liste();
  bildir(r.sonuc ? `Klasör silindi; ${r.sonuc} kayıt klasörsüz kaldı.` : 'Klasör silindi.');
}

async function copuBosalt() {
  const n = S.liste.filter((r) => r.deleted).length;
  if (!(await sor('Çöp kutusu boşaltılsın mı?', `${n} kayıt kalıcı olarak silinecek. Bu işlem geri alınamaz.`, { evet: 'Boşalt', tehlike: true }))) return;
  const r = await degistir((k) => k.empty_trash());
  if (!r) return;
  liste();
  bildir('Çöp kutusu boşaltıldı.');
}

function bosYazisi() {
  const f = S.suzgec;
  if (f.t === 'cop') return 'Çöp kutusu boş.';
  if (f.t === 'saglik') return S.saglik?.checked ? 'Düzeltilecek bir şey yok.' : 'Denetlenecek parola ya da kart yok.';
  if (f.t === 'cakisma') return 'Çakışan hesap kalmadı.';
  if (f.t === 'ortak') return 'Her hesabın parolası farklı.';
  if (f.t === 'favori') return 'Favori kayıt yok. Bir kaydı açıp yıldıza dokunarak favorilere ekleyin.';
  if (f.t === 'klasor') return 'Bu klasörde kayıt yok. Kaydı düzenlerken klasör seçerek taşıyabilirsiniz.';
  if (f.t === 'klasorsuz') return 'Klasörsüz kayıt yok.';
  if (f.t === 'tur') return `Henüz ${TURLER[f.k].ad.toLocaleLowerCase('tr')} kaydı yok.`;
  return 'Bütün kayıtlar çöp kutusunda.';
}

function listeIcerigi() {
  if (!S.liste.length) {
    return h(
      'div',
      { class: 'bos' },
      h('p', { text: 'Henüz kayıt yok.' }),
      h('button', { type: 'button', class: 'dugme ikincil', onclick: yeniKayit }, ikon('arti'), 'İlk kaydı ekle'),
    );
  }
  const kelimeler = sx.fold(S.sorgu).split(/\s+/).filter(Boolean);
  const bulunan = (r) => kelimeler.every((k) => r.key.includes(k));
  if (S.suzgec.t === 'cakisma') {
    const gruplar = cakisanlar().filter((g) => kelimeler.every((k) => sx.fold(`${g.site} ${g.username}`).includes(k)));
    if (gruplar.length) return h('div', { class: 'grup' }, gruplar.map(cakismaSatiri));
    return h('p', { class: 'bos', text: kelimeler.length ? `“${S.sorgu.trim()}” için çakışan hesap yok.` : bosYazisi() });
  }
  if (S.suzgec.t === 'ortak') {
    const gruplar = ortakParolalar().filter((g) => !kelimeler.length || grupSatirlari(g).some(bulunan));
    if (gruplar.length) return h('div', { class: 'grup' }, gruplar.map(ortakSatiri));
    return h('p', { class: 'bos', text: kelimeler.length ? `“${S.sorgu.trim()}” için aynı parolayı kullanan hesap yok.` : bosYazisi() });
  }
  const satirlar = S.liste.filter((r) => suzgecUyar(r) && bulunan(r));
  if (S.suzgec.t === 'saglik') satirlar.sort((a, b) => sorunSirasi(a.id) - sorunSirasi(b.id));
  if (satirlar.length) return h('div', { class: 'grup' }, satirlar.map(listeSatiri));
  if (!kelimeler.length) return h('p', { class: 'bos', text: bosYazisi() });
  const baskaYerde = S.suzgec.t !== 'hepsi' && S.liste.some((r) => !r.deleted && bulunan(r));
  return h(
    'div',
    { class: 'bos' },
    h('p', { text: `“${S.sorgu.trim()}” için ${S.suzgec.t === 'hepsi' ? '' : 'bu görünümde '}sonuç yok.` }),
    baskaYerde
      ? h(
          'button',
          {
            type: 'button',
            class: 'dugme ikincil',
            onclick: () => {
              S.suzgec = { t: 'hepsi' };
              liste();
            },
          },
          ikon('ara'),
          'Tüm kayıtlarda ara',
        )
      : null,
  );
}

function listeSatiri(r) {
  const ac = () => ayrinti(r.id);
  const kopyaIkonu = (etiket, tik) =>
    h(
      'button',
      {
        type: 'button',
        class: 'ikon-dugme',
        'aria-label': `${r.title}: ${etiket}`,
        title: etiket,
        onclick: (e) => {
          e.stopPropagation();
          tik();
        },
      },
      ikon('kopyala'),
    );
  let sag = h('span', { class: 'ok' }, ikon('ileri'));
  if (!r.deleted && r.kind === 'login') sag = kopyaIkonu('Parolayı kopyala', () => parolayiKopyala(r.id));
  else if (!r.deleted && r.kind === 'card') sag = kopyaIkonu('Kart numarasını kopyala', () => kartNoKopyala(r.id));
  const kodDugmesi = !r.deleted && r.totp ? kopyaIkonu('Doğrulama kodunu kopyala', () => kodKopyala(r.id)) : null;
  kodDugmesi?.replaceChildren(ikon('saat'));
  const yildiz = r.favorite ? ikon('yildiz', true) : null;
  yildiz?.classList.add('yildiz');
  const bulgular = sorunlar(r.id);
  const saglikta = S.suzgec.t === 'saglik';
  const uyari = bulgular.length && !saglikta ? ikon('uyari') : null;
  uyari?.classList.add('uyari-ikon');
  // Başlık kendiliğinden konmuşsa (ör. "Visa •••• 1234") alt satırda yinelenmez
  const altYazi = saglikta && bulgular.length ? bulgular.map((b) => SORUN_KISA[b.code] || b.code).join(' · ') : [r.sub, r.host].find((x) => x && x !== r.title) || TURLER[r.kind]?.ad || ' ';
  return h(
    'div',
    { class: 'satir avatarli dokun', role: 'button', tabindex: '0', onclick: ac, onkeydown: (e) => e.key === 'Enter' && ac() },
    kayitSimgesi(r),
    h('div', { class: 'govde' }, baslikSatiri(r.title, r.label, r.label_color, yildiz, uyari), h('div', { class: 'alt' + (saglikta ? ' uyari-yazi' : ''), text: altYazi })),
    kodDugmesi,
    sag,
  );
}

/** Çakışan hesaplar görünümünde bir hesap */
function cakismaSatiri(g) {
  const ac = () => cakisma(g.key);
  return h(
    'div',
    { class: 'satir avatarli dokun', role: 'button', tabindex: '0', onclick: ac, onkeydown: (e) => e.key === 'Enter' && ac() },
    avatar(g.site),
    h('div', { class: 'govde' }, baslikSatiri(g.site, g.label), h('div', { class: 'alt', text: g.username || '(kullanıcı adı yok)' }), h('div', { class: 'alt uyari-yazi', text: g.detail })),
    h('span', { class: 'ok' }, ikon('ileri')),
  );
}

/** Çakışan parolalar görünümünde bir parola: onu kullanan hesapların adları */
function ortakSatiri(g) {
  const satirlar = grupSatirlari(g);
  const ac = () => ortakParola(g.ids[0]);
  const kullanicilar = [...new Set(satirlar.map((r) => (r.sub || '').trim()).filter(Boolean))];
  const alt = kullanicilar.length > 1 ? `${kullanicilar[0]} +${kullanicilar.length - 1}` : kullanicilar[0] || ' ';
  return h(
    'div',
    { class: 'satir avatarli dokun', role: 'button', tabindex: '0', onclick: ac, onkeydown: (e) => e.key === 'Enter' && ac() },
    h('div', { class: 'avatar tur-ortak', 'aria-hidden': 'true' }, ikon('zincir')),
    h('div', { class: 'govde' }, h('div', { class: 'deger tek', text: grupAdlari(satirlar).join(', ') }), h('div', { class: 'alt', text: alt }), h('div', { class: 'alt uyari-yazi', text: g.detail })),
    h('span', { class: 'ok' }, ikon('ileri')),
  );
}

/** Bir parolayı paylaşan hesaplar alt alta. `id`: gruptaki herhangi bir
 *  kayıt. Parolası değişen hesap gruptan çıkar; tek hesap kalınca grup biter. */
function ortakParola(id) {
  S.suzgec = { t: 'ortak' };
  const g = ortakGrubu(id);
  const kayitlar = g ? g.ids.map(kayit).filter(Boolean) : [];
  if (!g || kayitlar.length < 2) return liste();
  const hostlari = (e) => [...new Set((e.uris || []).map(webAdresi).filter(Boolean).map((u) => new URL(u).hostname))];
  const hesap = (e, i) => {
    const site = (e.uris || []).map(webAdresi).find(Boolean);
    const degisim = e.history?.length ? `parolası ${tarih(e.history[0].changed * 1000)} tarihinde değişti` : `${tarih((e.created || e.modified) * 1000)} tarihinde eklendi`;
    const kullanim = e.last_used ? `son kullanım ${tarih(e.last_used * 1000)}` : 'hiç doldurulmadı';
    const cakisan = cakismasi(e.id);
    return [
      h('div', { class: 'grup-baslik', text: `${i + 1}. kayıt` }),
      h(
        'div',
        { class: 'grup' },
        h(
          'div',
          { class: 'satir avatarli' },
          avatar(e.title || '?'),
          h(
            'div',
            { class: 'govde' },
            baslikSatiri(e.title || '(başlıksız)', e.label),
            h('div', { class: 'alt', text: [e.username, hostlari(e).join(', '), e.folder].filter(Boolean).join(' · ') || ' ' }),
            h('div', { class: 'aciklama', text: `${degisim} · ${kullanim}` }),
          ),
        ),
        cakisan
          ? h(
              'div',
              { class: 'satir uyari-satir' },
              ikon('uyari'),
              h('div', { class: 'govde', text: 'Bu hesabın başka kaydı da var.' }),
              h('button', { type: 'button', class: 'metin-dugme', onclick: () => cakisma(cakisan.key) }, ikon('birlestir'), 'Çakışmayı gider'),
            )
          : null,
        h(
          'div',
          { class: 'satir araclar-satir' },
          h('button', { type: 'button', class: 'metin-dugme', onclick: () => duzenle(e.id) }, ikon('zar'), 'Parolasını değiştir'),
          site ? h('a', { class: 'metin-dugme', href: site, target: '_blank', rel: 'noopener noreferrer' }, ikon('dis'), 'Sitede aç') : null,
          h('button', { type: 'button', class: 'metin-dugme', onclick: () => ayrinti(e.id) }, ikon('kalem'), 'Kaydı aç'),
        ),
      ),
    ];
  };
  goster(
    'ortak',
    cubuk({ sol: geriDugme(suzgecAdi(), liste) }),
    h('div', { class: 'kayit-bas' }, h('div', { class: 'avatar tur-ortak buyuk', 'aria-hidden': 'true' }, ikon('zincir')), h('h1', { text: `Aynı parolayı kullanan ${g.accounts} hesap` }), h('div', { class: 'kayit-alt', text: g.detail })),
    h('div', { class: 'serit saglik-serit' }, ikon('uyari'), h('div', { class: 'govde', text: sorunTuru('reused')?.advice || '' })),
    kayitlar.length > g.accounts ? h('p', { class: 'grup-not', text: `${kayitlar.length} kayıt var; bazıları aynı hesabın kopyası (aynı site ve kullanıcı adı) ve bir hesap sayılır.` }) : null,
    h('div', { class: 'grup-baslik', text: 'Ortak parola' }),
    h('div', { class: 'grup' }, gizliSatir('Parola', kayitlar[0].password, 'Parola')),
    kayitlar.map(hesap).flat(),
    h('h2', { class: 'adim-baslik', text: 'Nasıl giderilir?' }),
    h(
      'div',
      { class: 'kutu adimlar' },
      h('p', { text: '1. Önce önemli hesaplardan başlayın: e-posta ve banka. E-posta hesabınız ele geçirilirse öbür sitelerin parolası da onunla sıfırlanabilir.' }),
      h('p', { text: '2. “Parolasını değiştir” kaydı düzenlemeye açar; zar düğmesiyle yeni bir parola üretip kopyalayın.' }),
      h('p', { text: '3. “Sitede aç” ile siteye eski parolayla girin, hesap ayarlarından parolayı yenisiyle değiştirin; site kabul edince kaydı kaydedin.' }),
    ),
    h('p', { class: 'grup-not', text: 'Eski parola kaydın parola geçmişinde saklanır. Parolası değişen hesap bu listeden çıkar; tek hesap kalınca uyarı biter.' }),
  );
}

/** Çakışan hesabın çözüm ekranı: kayıtlar yan yana. Aynı hesapsa kullanıcı
 *  geçerli parolayı seçer, isterse yeni parola üretir ve kayıtları
 *  birleştirir; farklı hesap ya da cihazsa (evdeki ve okuldaki modem gibi)
 *  her birine bir etiket verir. Gereksiz kayıtlar tek tek ya da hepsi
 *  birden çöp kutusuna taşınabilir. */
function cakisma(key) {
  const g = cakisanlar().find((x) => x.key === key);
  const kayitlar = g ? g.ids.map(kayit).filter(Boolean) : [];
  if (!g || kayitlar.length < 2) {
    S.suzgec = { t: 'cakisma' };
    return liste();
  }
  const farkli = g.passwords > 1;
  // Varsayılan: büyük olasılıkla geçerli olan (en son kullanılan, sonra parolası en son değişen)
  let kalan = kayitlar[0].id;
  let yeni = '';
  // Yerel ağ cihazlarında (192.168.1.1) kayıtlar çoğu zaman farklı cihazlardır
  let ayri = !!g.local;
  const etiketler = new Map(kayitlar.map((e, i) => [e.id, g.hints?.[i] || '']));
  const oneriler = h('datalist', { id: 'cakisma-etiketleri' }, JSON.parse(S.kasa.labels()).map((l) => h('option', { value: l })));

  const hostlari = (e) => [...new Set((e.uris || []).map(webAdresi).filter(Boolean).map((u) => new URL(u).hostname))];
  const kayitBilgisi = (e) => {
    const hostlar = hostlari(e);
    const degisim = e.history?.length ? `parolası ${tarih(e.history[0].changed * 1000)} tarihinde değişti` : `${tarih((e.created || e.modified) * 1000)} tarihinde eklendi`;
    const kullanim = e.last_used ? `son kullanım ${tarih(e.last_used * 1000)}` : 'hiç doldurulmadı';
    return [h('div', { class: 'deger', text: e.title }), h('div', { class: 'alt', text: [hostlar.join(', '), e.folder].filter(Boolean).join(' · ') || ' ' }), h('div', { class: 'aciklama', text: `${degisim} · ${kullanim}` })];
  };
  const araclar = (e, i) => {
    const site = (e.uris || []).map(webAdresi).find(Boolean);
    return h(
      'div',
      { class: 'satir araclar-satir' },
      site ? h('a', { class: 'metin-dugme', href: site, target: '_blank', rel: 'noopener noreferrer' }, ikon('dis'), 'Sitede aç') : null,
      h('button', { type: 'button', class: 'metin-dugme', onclick: () => ayrinti(e.id) }, ikon('kalem'), 'Kaydı aç'),
      h('button', { type: 'button', class: 'metin-dugme tehlike sag', 'aria-label': `${i + 1}. kaydı sil`, onclick: () => tekSil(e, i) }, ikon('cop'), 'Sil'),
    );
  };

  // Silme: kayıtlar çöp kutusuna gider. Hesap hâlâ çakışıyorsa ekran kalır;
  // tek kayıt kaldıysa sıradaki hesaba, o da yoksa kalan kayda geçilir.
  const sildiktenSonra = (silinen) => {
    const kalanlar = cakisanlar();
    if (kalanlar.some((x) => x.key === key)) return cakisma(key);
    if (kalanlar.length) return cakisma(kalanlar[0].key);
    // Kalan kayıt çöp kutusunda değil: masaüstündeki gibi «Tümü»ne dönülür
    if (S.suzgec.t === 'cakisma' || S.suzgec.t === 'cop') S.suzgec = { t: 'hepsi' };
    const kalan = kayitlar.find((x) => !silinen.includes(x.id));
    return kalan ? ayrinti(kalan.id) : liste();
  };
  const tekSil = async (e, i) => {
    const ayirt = [`${i + 1}. kayıt`, e.label, e.username, ...hostlari(e)].filter(Boolean).join(' · ');
    if (!(await sor('Çöp kutusuna taşınsın mı?', `“${e.title}” (${ayirt}) çöp kutusuna taşınacak. Oradan geri yükleyebilirsiniz.`, { evet: 'Taşı', tehlike: true }))) return;
    if (!(await degistir((k) => k.trash(e.id), 'Silinemedi'))) return;
    bildir(`“${e.title}” çöp kutusuna taşındı.`);
    sildiktenSonra([e.id]);
  };
  const hepsiniSil = async () => {
    const n = kayitlar.length;
    if (!(await sor(`${n} kayıt çöp kutusuna taşınsın mı?`, `“${g.site} · ${g.username || 'kullanıcı adı yok'}” için kayıtların hepsi çöp kutusuna taşınacak. Oradan geri yükleyebilirsiniz.`, { evet: 'Hepsini taşı', tehlike: true }))) return;
    // Tek kayıtta: kasa bir kez yazılır
    const r = await degistir((k) => kayitlar.filter((e) => k.trash(e.id)).length, 'Silinemedi');
    if (!r) return;
    bildir(`${r.sonuc} kayıt çöp kutusuna taşındı.`);
    sildiktenSonra(kayitlar.map((e) => e.id));
  };
  const parolaSatiri = (e, i) => {
    const ayni = farkli ? kayitlar.slice(0, i).findIndex((x) => x.password === e.password) : -1;
    return gizliSatir(ayni >= 0 ? `Parola (${ayni + 1}. kayıtla aynı)` : 'Parola', e.password, 'Parola');
  };

  const secenek = (e, i) => {
    const radyo = h('input', { type: 'radio', name: 'gecerli', value: e.id, checked: e.id === kalan, 'aria-label': `${i + 1}. kayıt: ${e.title}` });
    radyo.addEventListener('change', () => {
      if (radyo.checked) kalan = e.id;
    });
    return [
      h('div', { class: 'grup-baslik', text: `${i + 1}. kayıt` }),
      h('div', { class: 'grup' }, h('label', { class: 'satir secenek' }, radyo, h('div', { class: 'govde' }, kayitBilgisi(e))), parolaSatiri(e, i), araclar(e, i)),
    ];
  };

  // Etiketle ayırma
  const etiketUyari = h('p', { class: 'hata-yazi grup-not', 'aria-live': 'polite' });
  const etiketDenetle = () => {
    const ok = sx.labels_distinct(JSON.stringify([...etiketler.values()].map((l) => l.trim())));
    etiketUyari.textContent = ok ? '' : 'İki kayda aynı etiket verilirse (ya da ikisi boş kalırsa) yine çakışırlar.';
    return ok;
  };
  const etiketKarti = (e, i) => {
    const girdi = h('input', {
      type: 'text',
      value: etiketler.get(e.id),
      autocomplete: 'off',
      autocapitalize: 'sentences',
      maxlength: '40',
      list: 'cakisma-etiketleri',
      placeholder: g.local ? 'Ör. Benim evim, Okuldaki modem' : 'Ör. Kişisel, İş',
      'aria-label': `${i + 1}. kaydın etiketi`,
    });
    girdi.addEventListener('input', () => {
      etiketler.set(e.id, girdi.value);
      etiketDenetle();
    });
    return [h('div', { class: 'grup-baslik', text: `${i + 1}. kayıt` }), h('div', { class: 'grup' }, h('div', { class: 'satir' }, h('div', { class: 'govde' }, kayitBilgisi(e))), parolaSatiri(e, i), alan('Etiket', girdi), araclar(e, i))];
  };
  const etiketleriKaydet = async () => {
    if (!etiketDenetle()) return bildir('Etiketler birbirinden farklı olmalı.');
    const ciftler = [...etiketler.entries()].map(([id, l]) => [id, l.trim()]);
    const r = await degistir((k) => k.set_labels(JSON.stringify(ciftler)), 'Etiketler kaydedilemedi');
    if (!r) return;
    const kalanlar = cakisanlar();
    bildir(`${r.sonuc} kaydın etiketi kaydedildi; ${g.site} kayıtları artık ayrı.` + (kalanlar.length ? ` ${kalanlar.length} hesap kaldı.` : ' Çakışan hesap kalmadı.'));
    if (kalanlar.length) return cakisma(kalanlar[0].key);
    if (S.suzgec.t === 'cakisma') S.suzgec = { t: 'hepsi' };
    liste();
  };

  // Parolayı yenileme: anahtar açılınca üretici görünür
  const uretilen = h('div', { class: 'uretilen parola-deger', 'aria-live': 'polite' });
  const uretecYeri = h('div');
  const u = uretecBileseni((v) => {
    yeni = v;
    uretilen.textContent = v;
  });
  const birlestirYazi = h('span', { text: 'Birleştir ve kaydet' });
  const yenile = anahtarDugmesi(false, (gr) => {
    if (gr.checked) {
      uretecYeri.replaceChildren(
        h('div', { class: 'grup' }, uretilen),
        h('div', { class: 'dugmeler' }, h('button', { type: 'button', class: 'dugme ikincil', onclick: () => yeni && kopyala(yeni, 'Yeni parola') }, ikon('kopyala'), 'Yeni parolayı kopyala')),
        h('div', { class: 'grup' }, u.kok),
        h(
          'div',
          { class: 'kutu adimlar' },
          h('p', { text: '1. “Sitede aç” ile siteye geçerli parolayla girin ve hesap ayarlarında parola değiştirme sayfasını açın.' }),
          h('p', { text: '2. Eski parola kutusuna seçtiğiniz parolayı, yeni parola kutusuna bunu yapıştırın.' }),
          h('p', { text: '3. Site değişikliği kabul edince aşağıdaki düğmeye dokunun. Site parolayı beğenmezse yeniden üretin.' }),
        ),
      );
      u.uret();
      birlestirYazi.textContent = 'Yeni parolayla birleştir ve kaydet';
    } else {
      uretecYeri.replaceChildren();
      yeni = '';
      birlestirYazi.textContent = 'Birleştir ve kaydet';
    }
  });

  const birlestir = async () => {
    const parola = yenile.girdi.checked ? yeni : '';
    if (yenile.girdi.checked && !parola) return bildir('Önce yeni parola üretin.');
    const baslik = kayitlar.find((e) => e.id === kalan)?.title || '';
    const r = await degistir((k) => k.resolve_conflict(key, kalan, parola || undefined), 'Birleştirilemedi');
    if (!r) return;
    const kalanlar = cakisanlar();
    bildir(`“${baslik}” birleştirildi; ${r.sonuc} kayıt çöp kutusuna taşındı.` + (parola ? ' Yeni parola kaydedildi.' : '') + (kalanlar.length ? ` ${kalanlar.length} hesap kaldı.` : ' Çakışan hesap kalmadı.'));
    if (kalanlar.length) return cakisma(kalanlar[0].key);
    if (S.suzgec.t === 'cakisma') S.suzgec = { t: 'hepsi' };
    ayrinti(kalan);
  };

  const birlestirBolumu = () => [
    h('h2', { class: 'adim-baslik', text: farkli ? '1. Hangi parola geçerli?' : '1. Hangi kayıt kalsın?' }),
    farkli ? h('p', { class: 'grup-not ust', text: 'Emin değilseniz sitede bu parolalarla sırayla girmeyi deneyin; giriş yapabildiğiniz parola geçerlidir.' }) : null,
    h('div', { role: 'radiogroup', 'aria-label': 'Kalacak kayıt' }, kayitlar.map(secenek)),
    h('h2', { class: 'adim-baslik', text: '2. Parolayı yenileyin (önerilir)' }),
    h('p', { class: 'grup-not ust', text: 'Parolanın eski bir kopyası başka bir yerde (eski tarayıcı, dışa aktarım dosyası) kalmış olabilir. Yenilemek eski parolaları geçersiz kılar.' }),
    h('div', { class: 'grup' }, h('label', { class: 'satir' }, h('div', { class: 'govde', text: 'Yeni parola üret ve bu hesapta onu kullan' }), yenile.kok)),
    uretecYeri,
    h('h2', { class: 'adim-baslik', text: '3. Birleştirin' }),
    h('div', { class: 'dugmeler' }, h('button', { type: 'button', class: 'dugme', onclick: birlestir }, ikon('birlestir'), birlestirYazi)),
    h(
      'p',
      { class: 'grup-not', text: `Seçtiğiniz kayıt kalır; öbür ${kayitlar.length - 1} kayıt çöp kutusuna gider, oradan geri yüklenebilir. Öbür parolalar kalan kaydın parola geçmişinde saklanır; adresler, doğrulama anahtarı, notlar, özel alanlar ve ekler de bu kayda geçer.` },
    ),
  ];
  const etiketBolumu = () => [
    h('h2', { class: 'adim-baslik', text: 'Her kayda bir etiket verin' }),
    h('p', {
      class: 'grup-not ust',
      text: g.local
        ? 'Parolayı göstererek ya da o cihazın ağındayken “Sitede aç” ile girmeyi deneyerek hangisinin hangi cihaz olduğunu anlayabilirsiniz.'
        : 'Etiket listede başlığın yanında görünür; aynı etiket her yerde aynı renktedir.',
    }),
    oneriler,
    kayitlar.map(etiketKarti),
    etiketUyari,
    h('div', { class: 'dugmeler' }, h('button', { type: 'button', class: 'dugme', onclick: etiketleriKaydet }, 'Etiketleri kaydet')),
    h('p', { class: 'grup-not', text: 'Hiçbir kayıt silinmez, parolalar değişmez; yalnız etiketler kaydedilir. Etiket listede başlığın yanında, bilgisayardaki sifrelex’te de görünür.' }),
  ];
  const govde = h('div');
  const ciz = () => {
    govde.replaceChildren(...(ayri ? etiketBolumu() : birlestirBolumu()).flat(Infinity).filter(Boolean));
    if (ayri) etiketDenetle();
  };
  const kip = (deger, yazi) => {
    const r = h('input', { type: 'radio', name: 'kip', checked: ayri === deger, 'aria-label': yazi });
    r.addEventListener('change', () => {
      if (r.checked) {
        ayri = deger;
        ciz();
      }
    });
    return h('label', { class: 'satir secenek' }, r, h('div', { class: 'govde', text: yazi }));
  };

  goster(
    'cakisma',
    cubuk({ sol: geriDugme(suzgecAdi(), liste) }),
    h('div', { class: 'kayit-bas' }, avatar(g.site, true), h('h1', { text: g.site }), etiketRozeti(g.label), h('div', { class: 'kayit-alt', text: g.username || '(kullanıcı adı yok)' })),
    h(
      'div',
      { class: 'serit saglik-serit' },
      ikon('uyari'),
      h(
        'div',
        { class: 'govde' },
        farkli
          ? `Bu hesap için ${kayitlar.length} kayıt var ve ${g.passwords} farklı parola taşıyorlar. Otomatik doldurma hangisinin geçerli olduğunu bilemez.`
          : `Bu hesap için ${kayitlar.length} kayıt var; parolaları aynı. Tek kayıtta birleştirmek listeyi sadeleştirir.`,
      ),
    ),
    h('div', { class: 'araclar sag-yasli' }, h('button', { type: 'button', class: 'metin-dugme tehlike', onclick: hepsiniSil }, ikon('cop'), `Tümünü sil (${kayitlar.length} kayıt)`)),
    h('h2', { class: 'adim-baslik', text: g.local ? 'Bunlar aynı cihaz mı?' : 'Bunlar aynı hesap mı?' }),
    g.local ? h('p', { class: 'grup-not ust', text: `${g.site} yerel ağdaki bir cihazın adresi: her evde, işte, okulda başka bir cihaza (ör. modeme) çıkar; kullanıcı adı da çoğu zaman aynıdır.` }) : null,
    h(
      'div',
      { class: 'grup', role: 'radiogroup', 'aria-label': 'Kayıtlar' },
      kip(false, g.local ? 'Aynı cihaz: parolası değişmiş, birleştireceğim' : 'Aynı hesap: biri eski parolayı taşıyor, birleştireceğim'),
      kip(true, g.local ? 'Farklı cihazlar: her birine hangi cihaz olduğunu yazan bir etiket vereceğim' : 'Farklı hesaplar: her birine ayırt edici bir etiket vereceğim'),
    ),
    govde,
  );
  ciz();
}

function parolayiKopyala(id) {
  const e = kayit(id);
  if (!e?.password) return bildir('Bu kayıtta parola yok.');
  kopyala(e.password, 'Parola');
}

function kodKopyala(id) {
  const j = S.kasa?.totp_now(id);
  const r = j ? JSON.parse(j) : null;
  if (!r?.code) return bildir(r?.error || 'Bu kayıtta doğrulama anahtarı yok.');
  kopyala(r.code, `Doğrulama kodu (${r.left} sn geçerli)`);
}

function kartNoKopyala(id) {
  const n = kayit(id)?.card?.number;
  if (!n) return bildir('Bu kartta numara yok.');
  kopyala(n, 'Kart numarası');
}

/** Yeni kayıt: önce tür seçilir (tür süzgeci açıksa o tür) */
function yeniKayit() {
  if (S.suzgec.t === 'tur') return duzenle(null, S.suzgec.k);
  goster(
    'tur-sec',
    cubuk({ sol: cubukDugme('Vazgeç', liste), orta: 'Yeni kayıt' }),
    h('div', { class: 'grup-baslik', text: 'Kayıt türü' }),
    h(
      'div',
      { class: 'grup' },
      Object.entries(TURLER).map(([k, t]) =>
        h(
          'button',
          { type: 'button', class: 'satir avatarli', onclick: () => duzenle(null, k) },
          turSimgesi(k),
          h('div', { class: 'govde' }, h('div', { class: 'deger', text: t.ad }), h('div', { class: 'alt', text: t.aciklama })),
          h('span', { class: 'ok' }, ikon('ileri')),
        ),
      ),
    ),
    h('p', { class: 'grup-not', text: 'Tür sonradan değiştirilemez. Değerleri kayıt ayrıntısında dokunarak kopyalarsınız.' }),
  );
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

/** Dokununca kopyalanan, açık değerli satır */
function acikSatir(etiket, deger, ne, { coklu } = {}) {
  return h(
    'div',
    { class: 'satir dokun', onclick: () => kopyala(deger, ne) },
    h('div', { class: 'govde' }, etiket ? h('div', { class: 'etiket', text: etiket }) : null, h('div', { class: 'deger' + (coklu ? ' notlar' : ''), text: deger })),
    kopyaDugmesi(deger, ne),
  );
}

/** Değeri gizli (noktalı) satır; göz düğmesiyle gösterilir */
function gizliSatir(etiket, deger, ne, { yazi = true } = {}) {
  let acik = false;
  const d = h('div', { class: 'deger' + (yazi ? ' parola-deger' : '') });
  const goz = h('button', { type: 'button', class: 'ikon-dugme' });
  const ciz = () => {
    d.textContent = acik ? deger : '•'.repeat(Math.min(14, Math.max(8, [...deger].length)));
    d.classList.toggle('gizli-parola', !acik);
    goz.replaceChildren(ikon(acik ? 'gozKapali' : 'goz'));
    goz.setAttribute('aria-label', acik ? `${ne} gizle` : `${ne} göster`);
  };
  goz.onclick = (ev) => {
    ev.stopPropagation();
    acik = !acik;
    ciz();
  };
  ciz();
  return h('div', { class: 'satir dokun', onclick: () => kopyala(deger, ne) }, h('div', { class: 'govde' }, h('div', { class: 'etiket', text: etiket }), d), goz, kopyaDugmesi(deger, ne));
}

/** Her saniye yenilenen doğrulama kodu satırı. `ciz`, ekran çizildikten
 *  sonra S.sayac ile düzenli çağrılır (ekran değişince goster durdurur). */
function kodSatiri(id) {
  const kod = h('div', { class: 'deger kod' });
  const dolgu = h('div', { class: 'kod-dolgu' });
  const sure = h('div', { class: 'kod-sure' });
  let son = null;
  const kopyalaKod = () => {
    ciz();
    if (son?.code) kopyala(son.code, `Doğrulama kodu (${son.left} sn geçerli)`);
  };
  const satir = h(
    'div',
    { class: 'satir dokun kod-satiri', onclick: kopyalaKod },
    h('div', { class: 'govde' }, h('div', { class: 'etiket', text: 'Doğrulama kodu' }), kod, h('div', { class: 'kod-cubuk' }, dolgu)),
    sure,
    h(
      'button',
      {
        type: 'button',
        class: 'ikon-dugme',
        'aria-label': 'Doğrulama kodunu kopyala',
        onclick: (ev) => {
          ev.stopPropagation();
          kopyalaKod();
        },
      },
      ikon('kopyala'),
    ),
  );
  const ciz = () => {
    const j = S.kasa?.totp_now(id);
    if (!j) return;
    son = JSON.parse(j);
    if (son.error) {
      kod.textContent = son.error;
      kod.classList.add('hata-yazi');
      sure.textContent = '';
      return;
    }
    kod.textContent = son.grouped;
    sure.textContent = `${son.left} sn`;
    dolgu.style.width = `${(100 * son.left) / son.period}%`;
    satir.classList.toggle('bitiyor', son.left <= 5);
  };
  ciz();
  return { satir, ciz };
}

// ------------------------------------------------------------- dosya ekleri

const MIME = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
  gif: 'image/gif',
  webp: 'image/webp',
  txt: 'text/plain',
  csv: 'text/csv',
  json: 'application/json',
  zip: 'application/zip',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
const mimeTuru = (ad) => MIME[ad.split('.').pop().toLowerCase()] || 'application/octet-stream';

/** Ayrıntısı açık kaydın kimliği (ek eklenince/silinince yeniden çizmek için) */
let ayrintiKimligi = null;
const ayrintiAcik = (id) => S.gorunum === 'ayrinti' && ayrintiKimligi === id;

function ekSatiri(id, a) {
  return h(
    'div',
    { class: 'satir dokun', onclick: () => ekiPaylas(a) },
    ikon('ek'),
    h('div', { class: 'govde' }, h('div', { class: 'deger tek', text: a.name }), h('div', { class: 'alt', text: `${sx.size_text(a.size)} · ${tarih(a.added * 1000)}` })),
    h(
      'button',
      {
        type: 'button',
        class: 'ikon-dugme',
        'aria-label': `${a.name}: paylaş ya da kaydet`,
        onclick: (ev) => {
          ev.stopPropagation();
          ekiPaylas(a);
        },
      },
      ikon('paylas'),
    ),
    h(
      'button',
      {
        type: 'button',
        class: 'ikon-dugme tehlike-ikon',
        'aria-label': `${a.name}: sil`,
        onclick: (ev) => {
          ev.stopPropagation();
          ekiSil(id, a);
        },
      },
      ikon('eksi'),
    ),
  );
}

/** Eki paylaşma sayfasıyla açar (Dosyalar'a kaydet, Önizleme …). Dokunuşun
 *  içinde, beklemeden çağrılmalı: iOS paylaşmayı yalnız dokunuşa izin verir. */
function ekiPaylas(a) {
  const veri = S.kasa?.attachment(a.id);
  if (!veri) return bildir('Ekin içeriği bulunamadı.');
  const dosya = new File([veri], a.name, { type: mimeTuru(a.name) });
  veri.fill(0);
  if (navigator.canShare?.({ files: [dosya] })) {
    navigator.share({ files: [dosya] }).catch((x) => {
      if (x.name !== 'AbortError') bilgiVer('Paylaşılamadı', x.message);
    });
    return;
  }
  const u = URL.createObjectURL(dosya);
  const bag = h('a', { href: u, download: a.name, hidden: true });
  document.body.append(bag);
  bag.click();
  bag.remove();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
}

async function ekEkle(id) {
  const f = await dosyaSec();
  if (!f || !S.kasa) return;
  const sinir = JSON.parse(S.kasa.attachment_limits());
  // Büyük dosya belleğe okunmadan geri çevrilir
  if (f.size > sinir.max) return bilgiVer('Dosya çok büyük', `“${f.name}” ${sx.size_text(f.size)}. Bir ek en çok ${sx.size_text(sinir.max)} olabilir.`);
  let veri;
  try {
    veri = new Uint8Array(await f.arrayBuffer());
  } catch (x) {
    return bilgiVer('Dosya okunamadı', x.message);
  }
  const r = await degistir((k) => k.add_attachment(id, f.name, veri), 'Dosya eklenemedi');
  veri.fill(0);
  if (!r) return;
  if (ayrintiAcik(id)) ayrinti(id);
  bildir('Dosya eklendi.');
}

async function ekiSil(id, a) {
  if (!(await sor('Ek silinsin mi?', `“${a.name}” kasadan silinecek. Bu işlem geri alınamaz.`, { evet: 'Sil', tehlike: true }))) return;
  if (!(await degistir((k) => k.remove_attachment(id, a.id)))) return;
  if (ayrintiAcik(id)) ayrinti(id);
  bildir('Ek silindi.');
}

function adresSatiri(u) {
  const url = webAdresi(u);
  return h(
    'div',
    { class: 'satir' },
    h('div', { class: 'govde' }, h('div', { class: 'etiket', text: 'Web adresi' }), h('div', { class: 'deger', text: u })),
    url ? h('a', { class: 'ikon-dugme', href: url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': 'Sitede aç' }, ikon('dis')) : null,
    kopyaDugmesi(u, 'Adres'),
  );
}

function ayrinti(id) {
  const e = kayit(id);
  if (!e) return liste();
  S.ayrintiKaydi = id;
  const tur = e.kind || 'login';
  const copte = e.deleted > 0;
  const gruplar = [];
  const grup = (baslik, satirlar) => {
    const s = satirlar.filter(Boolean);
    if (s.length) gruplar.push(h('div', { class: 'grup-baslik', text: baslik }), h('div', { class: 'grup' }, s));
  };

  const kodu = tur === 'login' && e.totp && !copte ? kodSatiri(e.id) : null;
  if (tur === 'login') {
    grup('Giriş', [e.username && acikSatir('Kullanıcı adı', e.username, 'Kullanıcı adı'), e.password && gizliSatir('Parola', e.password, 'Parola'), kodu?.satir]);
    grup('Web', e.uris.map(adresSatiri));
  } else if (tur === 'card') {
    const c = e.card || {};
    const marka = c.number ? sx.card_brand(c.number) : null;
    grup('Kart', [
      c.holder && acikSatir('Kart sahibi', c.holder, 'Kart sahibi'),
      c.number && gizliSatir(marka ? `Kart numarası · ${marka}` : 'Kart numarası', c.number, 'Kart numarası'),
      c.expiry && acikSatir('Son kullanma', c.expiry, 'Son kullanma tarihi'),
      c.cvv && gizliSatir('Güvenlik kodu', c.cvv, 'Güvenlik kodu'),
    ]);
  } else if (tur === 'identity') {
    const d = e.identity || {};
    grup('Kimlik', [
      d.full_name && acikSatir('Ad soyad', d.full_name, 'Ad soyad'),
      d.national_id && gizliSatir('T.C. kimlik no', d.national_id, 'Kimlik numarası'),
      d.birth_date && acikSatir('Doğum tarihi', d.birth_date, 'Doğum tarihi'),
      d.phone && acikSatir('Telefon', d.phone, 'Telefon'),
      d.email && acikSatir('E-posta', d.email, 'E-posta'),
      d.address && acikSatir('Adres', d.address, 'Adres', { coklu: true }),
    ]);
  }
  if (e.notes) grup(tur === 'note' ? 'Not' : 'Notlar', [acikSatir(null, e.notes, 'Not', { coklu: true })]);
  grup(
    'Özel alanlar',
    (e.fields || []).filter((f) => f.value).map((f) => (f.hidden ? gizliSatir(f.name || 'Alan', f.value, f.name || 'Alan değeri', { yazi: false }) : acikSatir(f.name || 'Alan', f.value, f.name || 'Alan değeri'))),
  );
  if (!copte) {
    gruplar.push(
      h('div', { class: 'grup-baslik', text: 'Dosya ekleri' }),
      h(
        'div',
        { class: 'grup' },
        (e.attachments || []).map((a) => ekSatiri(e.id, a)),
        h('button', { type: 'button', class: 'satir vurgulu', onclick: () => ekEkle(e.id) }, ikon('arti'), h('div', { class: 'govde', text: 'Dosya ekle' })),
      ),
    );
  }
  grup(
    'Parola geçmişi',
    (e.history || []).map((p) => gizliSatir(`${tarih(p.changed * 1000)} tarihine kadar`, p.password, 'Eski parola')),
  );

  const favori = async () => {
    const r = await degistir((k) => k.set_favorite(e.id, !e.favorite));
    if (!r) return;
    bildir(e.favorite ? 'Favorilerden çıkarıldı.' : 'Favorilere eklendi.');
    ayrinti(e.id);
  };
  const copeAt = async () => {
    if (!(await sor('Çöp kutusuna taşınsın mı?', `“${e.title}” çöp kutusuna taşınacak. Oradan geri yükleyebilirsiniz.`, { evet: 'Taşı', tehlike: true }))) return;
    if (!(await degistir((k) => k.trash(e.id)))) return;
    liste();
    bildir('Çöp kutusuna taşındı.');
  };
  const geriYukle = async () => {
    if (!(await degistir((k) => k.restore(e.id)))) return;
    ayrinti(e.id);
    bildir('Geri yüklendi.');
  };
  const kaliciSil = async () => {
    if (!(await sor('Kalıcı olarak silinsin mi?', `“${e.title}” kasadan tamamen silinecek. Bu işlem geri alınamaz.`, { evet: 'Sil', tehlike: true }))) return;
    if (!(await degistir((k) => k.remove(e.id)))) return;
    liste();
    bildir('Kalıcı olarak silindi.');
  };

  const yildiz = h(
    'button',
    { type: 'button', class: 'ikon-dugme yildiz-dugme', 'aria-pressed': String(!!e.favorite), 'aria-label': e.favorite ? 'Favorilerden çıkar' : 'Favorilere ekle', onclick: favori },
    ikon('yildiz', e.favorite),
  );
  const alt = [TURLER[tur].ad, e.folder].filter(Boolean).join(' · ');
  const bulgular = copte ? [] : sorunlar(e.id);
  goster(
    'ayrinti',
    cubuk({ sol: geriDugme(suzgecAdi(), liste), sag: copte ? null : [yildiz, cubukDugme('Düzenle', () => duzenle(e.id))] }),
    copte ? h('div', { class: 'serit' }, ikon('cop'), h('div', { class: 'govde', text: 'Bu kayıt çöp kutusunda. Düzenlemek ya da kopyalamak için geri yükleyin.' })) : null,
    h('div', { class: 'kayit-bas' }, kayitSimgesi({ kind: tur, title: e.title }, true), h('h1', { text: e.title }), etiketRozeti(e.label), h('div', { class: 'kayit-alt', text: alt })),
    bulgular.length
      ? h(
          'div',
          { class: 'serit saglik-serit' },
          ikon('uyari'),
          h(
            'div',
            { class: 'govde' },
            bulgular.map((b) => {
              const t = sorunTuru(b.code);
              const grup = b.code === 'conflict' ? cakismasi(e.id) : null;
              const ortak = b.code === 'reused' ? ortakGrubu(e.id) : null;
              const digerleri = ortak ? grupAdlari(grupSatirlari(ortak), e.id) : [];
              return h(
                'div',
                { class: 'bulgu' },
                h('strong', { text: t?.title || b.code }),
                ` · ${b.detail}`,
                t ? h('div', { class: 'aciklama', text: t.advice }) : null,
                grup ? h('button', { type: 'button', onclick: () => cakisma(grup.key) }, 'Çakışmayı gider') : null,
                digerleri.length ? h('div', { class: 'aciklama' }, h('strong', { text: 'Aynı parolayı kullananlar: ' }), digerleri.join(', ')) : null,
                ortak ? h('button', { type: 'button', onclick: () => ortakParola(e.id) }, 'Aynı parolayı kullananları göster') : null,
              );
            }),
          ),
        )
      : null,
    copte ? null : gruplar,
    h('p', { class: 'grup-not', text: `Son değişiklik: ${tarih(e.modified * 1000)}` }),
    tur === 'login' && (e.window || e.sequence) ? h('p', { class: 'grup-not', text: 'Bu kaydın bilgisayardaki otomatik doldurma ayarları (hedef pencere, yazma dizisi) telefonda düzenlense de korunur.' }) : null,
    h('div', { class: 'grup-baslik', text: ' ' }),
    copte
      ? h(
          'div',
          { class: 'grup' },
          h('button', { type: 'button', class: 'satir vurgulu', onclick: geriYukle }, ikon('yenile'), h('div', { class: 'govde', text: 'Geri yükle' })),
          h('button', { type: 'button', class: 'satir tehlikeli', text: 'Kalıcı olarak sil', onclick: kaliciSil }),
        )
      : h('div', { class: 'grup' }, h('button', { type: 'button', class: 'satir tehlikeli', text: 'Çöp kutusuna taşı', onclick: copeAt })),
  );
  ayrintiKimligi = e.id;
  if (kodu) S.sayac = setInterval(kodu.ciz, 500);
}

// ---------------------------------------------------------------- düzenle

function alan(etiket, ...girdi) {
  return h('label', { class: 'alan' }, h('span', { text: etiket }), girdi);
}

const SADE = { autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' };

/** Parola gibi gizli girdinin göz düğmesi */
function gozDugmesi(girdi, ne) {
  const goz = h('button', { type: 'button', class: 'ikon-dugme' });
  const ciz = () => {
    const acik = girdi.type === 'text';
    goz.replaceChildren(ikon(acik ? 'gozKapali' : 'goz'));
    goz.setAttribute('aria-label', acik ? `${ne} gizle` : `${ne} göster`);
  };
  goz.onclick = () => {
    girdi.type = girdi.type === 'text' ? 'password' : 'text';
    ciz();
  };
  ciz();
  return { goz, ciz };
}

function gizliAlan(etiket, deger, ne, ozellik = {}) {
  const g = h('input', { type: deger ? 'password' : 'text', value: deger || '', ...SADE, class: 'parola-deger', ...ozellik });
  const { goz, ciz } = gozDugmesi(g, ne);
  return { girdi: g, ciz, kok: h('div', { class: 'alan' }, h('span', { text: etiket }), h('div', { class: 'yan' }, g, goz)) };
}

/** Klasör seçimi; sondaki seçenek yeni klasör açar */
function klasorSecimi(deger) {
  const s = h('select', { 'aria-label': 'Klasör' });
  const doldur = (secili) => {
    s.replaceChildren(
      h('option', { value: '', text: 'Klasörsüz' }),
      ...S.klasorler.map((k) => h('option', { value: k, text: k })),
      // Ayrı değer: seçim araçları değere göre seçse de "Klasörsüz"le karışmasın
      h('option', { value: '__yeni_klasor__', 'data-yeni': '1', text: '+ Yeni klasör…' }),
    );
    // Kayıttaki yazılış listedekinden farklıysa (büyük/küçük harf) listedeki seçilir
    const anahtar = sx.fold(secili.trim());
    const bulunan = anahtar ? S.klasorler.find((k) => sx.fold(k) === anahtar) : null;
    s.selectedIndex = bulunan ? S.klasorler.indexOf(bulunan) + 1 : 0;
  };
  doldur(deger || '');
  let onceki = s.selectedIndex;
  s.addEventListener('change', async () => {
    if (!s.selectedOptions[0]?.dataset.yeni) {
      onceki = s.selectedIndex;
      return;
    }
    s.selectedIndex = onceki;
    const yeni = await klasorEkle();
    if (yeni != null && s.isConnected) {
      doldur(yeni);
      onceki = s.selectedIndex;
    }
  });
  return s;
}

/** Özel alan düzenleyici: ad, değer, gizli, kaldır */
function ozelAlanlar(ilk) {
  const kap = h('div', { class: 'ozel-liste' });
  const satirlar = [];
  const ekle = (f) => {
    const ad = h('input', { type: 'text', value: f.name || '', ...SADE, autocapitalize: 'sentences', placeholder: 'Alan adı (ör. Müşteri no)', 'aria-label': 'Alan adı' });
    const deger = h('input', { type: f.hidden ? 'password' : 'text', value: f.value || '', ...SADE, placeholder: 'Değer', 'aria-label': 'Alan değeri' });
    const s = { ad, deger, gizli: !!f.hidden };
    const gizli = h('button', { type: 'button', class: 'cip', 'aria-pressed': String(s.gizli), text: 'Gizli' });
    gizli.onclick = () => {
      s.gizli = !s.gizli;
      gizli.setAttribute('aria-pressed', String(s.gizli));
      deger.type = s.gizli ? 'password' : 'text';
    };
    const kok = h('div', { class: 'alan ozel' });
    const kaldir = h('button', { type: 'button', class: 'ikon-dugme tehlike-ikon', 'aria-label': 'Alanı kaldır' }, ikon('eksi'));
    kaldir.onclick = () => {
      kok.remove();
      satirlar.splice(satirlar.indexOf(s), 1);
    };
    kok.append(h('div', { class: 'yan' }, ad, gizli, kaldir), h('div', { class: 'yan' }, deger));
    satirlar.push(s);
    kap.append(kok);
    return s;
  };
  ilk.forEach(ekle);
  const ekleDugmesi = h('button', { type: 'button', class: 'satir vurgulu', onclick: () => ekle({}).ad.focus() }, ikon('arti'), h('div', { class: 'govde', text: 'Alan ekle' }));
  return {
    kok: h('div', { class: 'grup' }, kap, ekleDugmesi),
    deger: () => satirlar.map((s) => ({ name: s.ad.value, value: s.deger.value, hidden: s.gizli })),
  };
}

function yeniTaslak(tur) {
  const f = S.suzgec;
  return {
    id: '',
    kind: tur,
    title: '',
    username: '',
    password: '',
    uris: [],
    notes: '',
    folder: f.t === 'klasor' ? f.ad : '',
    label: '',
    favorite: f.t === 'favori',
    fields: [],
    card: tur === 'card' ? {} : null,
    identity: tur === 'identity' ? {} : null,
    totp: '',
  };
}

function duzenle(id, yeniTur = 'login') {
  const e = id ? kayit(id) : yeniTaslak(yeniTur);
  if (!e) return liste();
  if (e.deleted) return ayrinti(id);
  const tur = e.kind || 'login';
  const ornek = { login: 'Ör. e-Devlet, Banka', note: 'Ör. Wi-Fi şifreleri', card: 'Ör. Maaş kartı', identity: 'Ör. Kimlik bilgilerim' }[tur];
  const baslik = h('input', { type: 'text', value: e.title, autocomplete: 'off', autocapitalize: 'words', placeholder: ornek });
  const klasor = klasorSecimi(e.folder);
  const etiket = h('input', { type: 'text', value: e.label || '', autocomplete: 'off', autocapitalize: 'sentences', maxlength: '40', list: 'etiket-onerileri', placeholder: 'Ör. Kişisel, İş, Benim evim' });
  const etiketler = h('datalist', { id: 'etiket-onerileri' }, JSON.parse(S.kasa.labels()).map((l) => h('option', { value: l })));
  const etiketNot = h('div', { class: 'alan-not' });
  // Aynı sitede başka kayıt varsa ya da adres yerel bir cihazınsa (her evde
  // başka modem) etiket önerilir; giriş kaydında adresler değişince yenilenir
  let etiketIpucu = () => (etiketNot.textContent = 'Aynı siteye ya da cihaza ait kayıtları listede bir bakışta ayırır.');
  etiket.addEventListener('input', () => etiketIpucu());
  const favori = anahtarDugmesi(e.favorite, () => {});
  const notlar = h('textarea', { value: e.notes, rows: tur === 'note' ? '10' : '3', autocomplete: 'off', placeholder: tur === 'note' ? 'Notunuz… Kasada şifreli saklanır.' : 'İsteğe bağlı' });
  const ozel = ozelAlanlar(e.fields || []);
  const bolumler = [];
  let turDegerleri = () => ({});

  if (tur === 'login') {
    const kullanici = h('input', { type: 'text', value: e.username, ...SADE, placeholder: 'Kullanıcı adı ya da e-posta' });
    const parola = h('input', { type: e.password ? 'password' : 'text', value: e.password, ...SADE, class: 'parola-deger', placeholder: 'Parola' });
    const adresler = h('textarea', { value: e.uris.join('\n'), ...SADE, inputmode: 'url', rows: '2', placeholder: 'ornek.com.tr (her satıra bir adres)' });
    const guc = gucGostergesi();
    guc.guncelle(e.password);
    const goz = gozDugmesi(parola, 'Parolayı');
    parola.addEventListener('input', () => guc.guncelle(parola.value));
    const uretec = uretecBileseni((v) => {
      parola.value = v;
      parola.type = 'text';
      goz.ciz();
      guc.guncelle(v);
    }, { gucGoster: false });
    uretec.kok.hidden = true;
    const zar = h('button', { type: 'button', class: 'ikon-dugme', 'aria-label': 'Parola üret', 'aria-expanded': 'false' }, ikon('zar'));
    zar.onclick = () => {
      uretec.kok.hidden = !uretec.kok.hidden;
      zar.setAttribute('aria-expanded', String(!uretec.kok.hidden));
      if (!uretec.kok.hidden && (!parola.value || parola.value === e.password)) uretec.uret();
    };
    const kod = gizliAlan('Doğrulama anahtarı', e.totp, 'Doğrulama anahtarını', { placeholder: 'Anahtar ya da otpauth:// bağlantısı' });
    const kodNot = h('div', { class: 'alan-not' });
    const kodDenetle = () => {
      const v = kod.girdi.value.trim();
      kodNot.classList.remove('hata-yazi');
      if (!v) return (kodNot.textContent = 'Site iki adımlı doğrulama istiyorsa QR düğmesiyle kodun fotoğrafını ya da ekran görüntüsünü seçin.');
      const r = JSON.parse(sx.totp_check(v));
      if (!r.ok) {
        kodNot.textContent = r.error;
        kodNot.classList.add('hata-yazi');
      } else kodNot.textContent = 'Anahtar geçerli' + (r.issuer || r.account ? `: ${[r.issuer, r.account].filter(Boolean).join(' · ')}` : '.');
    };
    kod.girdi.addEventListener('input', kodDenetle);
    kodDenetle();
    const qr = h('button', { type: 'button', class: 'ikon-dugme', 'aria-label': 'QR kodunu fotoğraftan oku' }, ikon('qr'));
    qr.onclick = async () => {
      const f = await dosyaSec('image/*');
      if (!f || !qr.isConnected) return;
      qr.disabled = true;
      try {
        const bag = await qrOku(f);
        if (!qr.isConnected) return;
        kod.girdi.value = bag;
        kod.girdi.type = 'password';
        kod.ciz();
        kodDenetle();
        const r = JSON.parse(sx.totp_check(bag));
        if (!baslik.value.trim() && r.issuer) baslik.value = r.issuer;
        if (!kullanici.value.trim() && r.account) kullanici.value = r.account;
        bildir('QR kodu okundu. Kaydetmeyi unutmayın.');
      } catch (x) {
        bilgiVer('QR kodu okunamadı', x.message);
      } finally {
        qr.disabled = false;
      }
    };
    kod.kok.querySelector('.yan').append(qr);
    kod.kok.append(kodNot);
    bolumler.push(
      h('div', { class: 'grup-baslik', text: 'Giriş' }),
      h(
        'div',
        { class: 'grup' },
        alan('Kullanıcı adı', kullanici),
        h('div', { class: 'alan' }, h('span', { text: 'Parola' }), h('div', { class: 'yan' }, parola, goz.goz, zar), guc.kok),
        uretec.kok,
        kod.kok,
      ),
      h('div', { class: 'grup-baslik', text: 'Web' }),
      h('div', { class: 'grup' }, alan('Web adresleri', adresler)),
    );
    turDegerleri = () => ({ username: kullanici.value, password: parola.value, uris: adresler.value.split('\n'), totp: kod.girdi.value });
    const genel = etiketIpucu;
    etiketIpucu = () => {
      const ilkAdres = adresler.value.split('\n').map((x) => x.trim()).find(Boolean) || '';
      if (etiket.value.trim() || !ilkAdres) return genel();
      if (sx.is_local_address(ilkAdres)) {
        etiketNot.textContent = 'Bu adres yerel ağdaki bir cihazın (ör. modemin) adresi; her evde, işte, okulda başka bir cihaza çıkar. Etikete hangisi olduğunu yazın: Benim evim, Ahmet’in evi, Okuldaki modem…';
        return;
      }
      const n = S.kasa.same_site_count(ilkAdres, e.id || '');
      if (n > 0) etiketNot.textContent = `Bu sitede ${n} kayıt daha var. Etiket verirseniz (ör. Kişisel, İş) listede bir bakışta ayırt edilir.`;
      else genel();
    };
    adresler.addEventListener('input', () => etiketIpucu());
  } else if (tur === 'card') {
    const c = e.card || {};
    const sahip = h('input', { type: 'text', value: c.holder || '', ...SADE, autocapitalize: 'characters', placeholder: 'Kartın üzerindeki ad' });
    const no = gizliAlan('Kart numarası', c.number, 'Kart numarasını', { inputmode: 'numeric', placeholder: '0000 0000 0000 0000' });
    const marka = h('div', { class: 'marka' });
    const markaCiz = () => (marka.textContent = sx.card_brand(no.girdi.value) || '');
    no.girdi.addEventListener('input', markaCiz);
    markaCiz();
    no.kok.append(marka);
    const skt = h('input', { type: 'text', value: c.expiry || '', ...SADE, inputmode: 'numeric', placeholder: 'AA/YY' });
    const cvv = gizliAlan('Güvenlik kodu (CVV)', c.cvv, 'Güvenlik kodunu', { inputmode: 'numeric', placeholder: '000' });
    bolumler.push(h('div', { class: 'grup-baslik', text: 'Kart' }), h('div', { class: 'grup' }, alan('Kart sahibi', sahip), no.kok, alan('Son kullanma', skt), cvv.kok));
    turDegerleri = () => ({ card: { holder: sahip.value.trim(), number: no.girdi.value.trim(), expiry: skt.value.trim(), cvv: cvv.girdi.value.trim() } });
  } else if (tur === 'identity') {
    const d = e.identity || {};
    const ad = h('input', { type: 'text', value: d.full_name || '', autocomplete: 'off', autocapitalize: 'words' });
    const tc = gizliAlan('T.C. kimlik no', d.national_id, 'Kimlik numarasını', { inputmode: 'numeric', placeholder: '11 hane' });
    const dogum = h('input', { type: 'text', value: d.birth_date || '', ...SADE, inputmode: 'numeric', placeholder: 'GG.AA.YYYY' });
    const tel = h('input', { type: 'tel', value: d.phone || '', ...SADE });
    const eposta = h('input', { type: 'email', value: d.email || '', ...SADE });
    const adres = h('textarea', { value: d.address || '', rows: '2', autocomplete: 'off' });
    bolumler.push(
      h('div', { class: 'grup-baslik', text: 'Kimlik' }),
      h('div', { class: 'grup' }, alan('Ad soyad', ad), tc.kok, alan('Doğum tarihi', dogum), alan('Telefon', tel), alan('E-posta', eposta), alan('Adres', adres)),
    );
    turDegerleri = () => ({
      identity: { full_name: ad.value.trim(), national_id: tc.girdi.value.trim(), birth_date: dogum.value.trim(), phone: tel.value.trim(), email: eposta.value.trim(), address: adres.value },
    });
  }

  const degerler = () => ({
    id: e.id,
    kind: tur,
    title: baslik.value,
    label: etiket.value,
    folder: klasor.value,
    favorite: favori.girdi.checked,
    notes: notlar.value,
    fields: ozel.deger(),
    ...turDegerleri(),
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
    cubuk({ sol: vazgecDugmesi, orta: id ? 'Düzenle' : `Yeni ${TURLER[tur].ad.toLocaleLowerCase('tr')}`, sag: kaydetDugmesi }),
    hata,
    h('div', { class: 'grup' }, alan('Başlık', baslik), alan('Etiket', etiket, etiketler, etiketNot), alan('Klasör', klasor), h('label', { class: 'alan yatay' }, h('span', { text: 'Favori' }), favori.kok)),
    bolumler,
    h('div', { class: 'grup-baslik', text: tur === 'note' ? 'Not' : 'Notlar' }),
    h('div', { class: 'grup' }, alan(tur === 'note' ? 'Not' : 'Notlar', notlar)),
    h('div', { class: 'grup-baslik', text: 'Özel alanlar' }),
    ozel.kok,
    h('p', { class: 'grup-not', text: 'Müşteri numarası, güvenlik sorusu gibi ek bilgiler. “Gizli” işaretli değerler parola gibi noktalı gösterilir.' }),
  );
  etiketIpucu();
  if (!id) baslik.focus();
}

/** Resim dosyasını çizilebilir hâle getirir: { kaynak, gen, yuk, kapat } */
async function resimAc(dosya) {
  if (self.createImageBitmap) {
    try {
      const b = await createImageBitmap(dosya);
      return { kaynak: b, gen: b.width, yuk: b.height, kapat: () => b.close() };
    } catch {
      // Eski Safari: <img> ile denenir
    }
  }
  const url = URL.createObjectURL(dosya);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('Resim açılamadı. Fotoğraf ya da ekran görüntüsü seçin.');
  }
  return { kaynak: img, gen: img.naturalWidth, yuk: img.naturalHeight, kapat: () => URL.revokeObjectURL(url) };
}

/** Fotoğraftaki doğrulama QR kodunu okur ve otpauth:// bağlantısını
 *  döndürür. Resim yalnız bellekte işlenir; saklanmaz, gönderilmez. */
async function qrOku(dosya) {
  const r = await resimAc(dosya);
  try {
    let hata = 'QR kodu bulunamadı.';
    let onceki = 0;
    // Büyük fotoğraf küçültülür; ilk boyutta bulunamazsa daha küçüğü denenir
    for (const enCok of [1600, 800]) {
      const k = Math.min(1, enCok / Math.max(r.gen, r.yuk));
      const w = Math.max(1, Math.round(r.gen * k));
      const y = Math.max(1, Math.round(r.yuk * k));
      if (w === onceki) continue;
      onceki = w;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = y;
      const cx = c.getContext('2d', { willReadFrequently: true });
      cx.fillStyle = '#fff';
      cx.fillRect(0, 0, w, y);
      cx.drawImage(r.kaynak, 0, 0, w, y);
      const d = cx.getImageData(0, 0, w, y).data;
      c.width = c.height = 0;
      const gri = new Uint8Array(w * y);
      for (let i = 0, j = 0; j < gri.length; i += 4, j++) gri[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      await cerceve();
      try {
        return sx.qr_find_totp(w, y, gri);
      } catch (err) {
        hata = err.message;
      }
    }
    throw new Error(hata);
  } finally {
    r.kapat();
  }
}

// ---------------------------------------------------------------- üretici

const AYRACLAR = [
  ['-', 'Tire (-)'],
  ['.', 'Nokta (.)'],
  ['_', 'Alt çizgi (_)'],
  [' ', 'Boşluk'],
  ['', 'Ayraçsız'],
];

/** Parola üretici seçenekleri. Seçenek değişince yeni parola üretilip
 *  `sonuc`a verilir; seçenekler ayarlara kaydedilir. `gucGoster: false`
 *  güç göstergesini gizler (düzenlemede parola alanının kendi göstergesi var). */
function uretecBileseni(sonuc, { gucGoster = true } = {}) {
  const a = S.ayar;
  const u = a.uretec;
  const k = a.kelime;
  const kok = h('div', { class: 'uretec' });
  const gucYazi = h('span');
  const guc = h('div', { class: 'guc', 'data-seviye': '0' }, h('div', { class: 'cubuklar' }, h('i'), h('i'), h('i'), h('i')), gucYazi);

  const uret = () => {
    const kelime = a.uretec_kip === 'kelime';
    const v = kelime ? sx.generate_passphrase(k.sayi, k.ayrac, k.buyuk, k.rakam, k.turkce) : sx.generate_password(u.uzunluk, u.buyuk, u.kucuk, u.rakam, u.simge, u.benzer);
    const g = JSON.parse(kelime ? sx.passphrase_info(k.sayi, k.ayrac, k.buyuk, k.rakam, k.turkce) : sx.password_info(u.uzunluk, u.buyuk, u.kucuk, u.rakam, u.simge, u.benzer));
    guc.dataset.seviye = String(Math.max(1, g.level));
    gucYazi.textContent = `${g.label} · yaklaşık ${g.bits} bit`;
    sonuc(v);
  };
  const degisti = () => {
    uret();
    ayarKaydet();
  };
  const cip = (nesne, ad, yazi, kosul) => {
    const c = h('button', { type: 'button', class: 'cip', text: yazi, 'aria-pressed': String(nesne[ad]) });
    c.onclick = () => {
      if (kosul && !kosul()) return;
      nesne[ad] = !nesne[ad];
      c.setAttribute('aria-pressed', String(nesne[ad]));
      degisti();
    };
    return c;
  };
  const kaydirici = (nesne, ad, en, cok, etiket) => {
    const yazi = h('span', { text: String(nesne[ad]) });
    const r = h('input', { type: 'range', min: String(en), max: String(cok), value: String(nesne[ad]), 'aria-label': etiket });
    r.addEventListener('input', () => {
      nesne[ad] = Number(r.value);
      yazi.textContent = r.value;
      uret();
    });
    r.addEventListener('change', ayarKaydet);
    return h('div', { class: 'uzunluk' }, h('span', { text: etiket }), r, yazi);
  };
  const ciz = () => {
    const kelime = a.uretec_kip === 'kelime';
    const kip = (ad, yazi) =>
      h('button', {
        type: 'button',
        class: 'cip',
        text: yazi,
        'aria-pressed': String(a.uretec_kip === ad),
        onclick: () => {
          if (a.uretec_kip === ad) return;
          a.uretec_kip = ad;
          ciz();
          degisti();
        },
      });
    const secenekler = kelime
      ? [
          kaydirici(k, 'sayi', 3, 10, 'Kelime'),
          h(
            'div',
            { class: 'secenekler' },
            (() => {
              const s = h('select', { class: 'secim cip', 'aria-label': 'Ayraç' }, AYRACLAR.map(([v, y]) => h('option', { value: v, text: y, selected: v === k.ayrac })));
              s.addEventListener('change', () => {
                k.ayrac = s.value;
                degisti();
              });
              return s;
            })(),
            cip(k, 'buyuk', 'Büyük harfle başlat'),
            cip(k, 'rakam', 'Rakam ekle'),
            cip(k, 'turkce', 'Türkçe harfler'),
          ),
          h('p', { class: 'uretec-not', text: 'Akılda kalan Türkçe kelimeler. Türkçe harf (ç, ğ, ı, ö, ş, ü) kabul etmeyen sitelerde “Türkçe harfler”i kapalı tutun.' }),
        ]
      : [
          kaydirici(u, 'uzunluk', 8, 64, 'Uzunluk'),
          h(
            'div',
            { class: 'secenekler' },
            ...[
              ['buyuk', 'A–Z'],
              ['kucuk', 'a–z'],
              ['rakam', '0–9'],
              ['simge', '!@#'],
            ].map(([ad, yazi]) =>
              cip(u, ad, yazi, () => {
                const acik = ['buyuk', 'kucuk', 'rakam', 'simge'].filter((x) => u[x]);
                if (u[ad] && acik.length === 1) {
                  bildir('En az bir karakter grubu seçili olmalı.');
                  return false;
                }
                return true;
              }),
            ),
            cip(u, 'benzer', 'Benzerleri çıkar'),
          ),
        ];
    kok.replaceChildren(
      h('div', { class: 'secenekler kip' }, kip('karakter', 'Karakter'), kip('kelime', 'Kelime')),
      ...secenekler,
      gucGoster ? guc : null,
      h('div', { class: 'dugmeler' }, h('button', { type: 'button', class: 'dugme ikincil', onclick: uret }, ikon('zar'), 'Yeniden üret')),
    );
  };
  ciz();
  return { kok, uret };
}

/** Bağımsız parola üretici ekranı */
function uretici() {
  const deger = h('div', { class: 'uretilen parola-deger', 'aria-live': 'polite' });
  let son = '';
  const u = uretecBileseni((v) => {
    son = v;
    deger.textContent = v;
  });
  goster(
    'uretici',
    cubuk({ sol: geriDugme(suzgecAdi(), liste), orta: 'Parola üretici' }),
    h('div', { class: 'grup' }, deger),
    h('div', { class: 'dugmeler' }, h('button', { type: 'button', class: 'dugme', onclick: () => son && kopyala(son, 'Parola') }, ikon('kopyala'), 'Kopyala')),
    h('div', { class: 'grup-baslik', text: 'Seçenekler' }),
    h('div', { class: 'grup' }, u.kok),
    h('p', { class: 'grup-not', text: 'Üretilen parola kaydedilmez. Bir kayda koymak için kaydı düzenlerken parola alanının yanındaki üret düğmesini kullanın.' }),
  );
  u.uret();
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

  const bilgiler = [`${S.durum.ad || 'kasa.sfx'} · ${S.liste.filter((r) => !r.deleted).length} kayıt · ${katmanYazisi(ihtiyac)}`];
  if (S.durum.alindi) bilgiler.push(`Telefona alındı: ${tarih(S.durum.alindi)}`);
  if (S.durum.aktarildi) bilgiler.push(`Son dışa aktarma: ${tarih(S.durum.aktarildi)}`);
  if (S.durum.kirli) bilgiler.push('Dışa aktarılmamış değişiklikler var.');

  const satir = (sol, sag, ozellik = {}) => h('div', { class: 'satir', ...ozellik }, h('div', { class: 'govde' }, sol), sag);
  const dugmeSatiri = (ik, yazi, tik, sinif = 'vurgulu') =>
    h('button', { type: 'button', class: `satir ${sinif}`, onclick: tik }, ik ? ikon(ik) : null, h('div', { class: 'govde', text: yazi }));
  const degerSatiri = (baslik, deger, tik) =>
    h('button', { type: 'button', class: 'satir', onclick: tik }, h('div', { class: 'govde' }, h('div', { class: 'deger', text: baslik }), h('div', { class: 'alt', text: deger })), h('span', { class: 'ok' }, ikon('ileri')));
  const yerindeCiz = () => {
    const y = scrollY;
    ayarlar();
    scrollTo(0, y);
  };
  const adresDegistir = async () => {
    const izinli = izinliSunucular();
    const yeni = await sor('Eşitleme sunucusu', 'Kurduğunuz eşitleme sunucusunun adresi; bilgisayardaki sifrelex’te Ayarlar › Eşitleme’ye yazılanla aynı. Boş bırakılırsa eşitleme kapanır.', {
      evet: 'Kaydet',
      girdi: { deger: S.ayar.esitleme_adres, yer: izinli[0] || 'https://…', kip: 'url', etiket: 'Sunucu adresi' },
    });
    if (yeni === false) return;
    let adres;
    try {
      adres = sx.sync_url(yeni);
    } catch (e) {
      bilgiVer('Adres kullanılamıyor', e.message);
      return;
    }
    if (adres && !izinliAdres(adres)) {
      bilgiVer('Adres kullanılamıyor', `Bu sürüm güvenlik için yalnız şu sunucuya bağlanır: ${izinli.join(', ') || 'yok'}. Başka bir sunucu kurduysanız sifrelex-web’i o adresle yeniden derleyin.`);
      return;
    }
    S.ayar.esitleme_adres = adres;
    await ayarKaydet();
    if (!adres) esitlemeDurumu('kapali');
    yerindeCiz();
    esitlemeyiPlanla(0);
  };
  const davetDegistir = async () => {
    const yeni = await sor('Davet kodu', 'Sunucuyu kurarken belirlediğiniz davet kodu. Yalnız kasa sunucuda ilk kez açılırken gerekir; açılınca buradan kendiliğinden silinir. Kasa sunucuda zaten varsa boş bırakın.', {
      evet: 'Kaydet',
      girdi: { deger: S.ayar.esitleme_davet, yer: 'davet kodu', kip: 'text', etiket: 'Davet kodu' },
    });
    if (yeni === false) return;
    if (!/^[\x20-\x7e]*$/.test(yeni)) {
      bilgiVer('Davet kodu kullanılamıyor', 'Davet kodunda Türkçe harf ve özel işaret olmamalı.');
      return;
    }
    S.ayar.esitleme_davet = yeni.trim();
    await ayarKaydet();
    yerindeCiz();
    if (ES.hal === 'hata') esitlemeyiPlanla(0);
  };
  const simdiEsitle = () => {
    if (!esitlemeAcik()) bilgiVer('Eşitleme kapalı', 'Önce eşitleme sunucusunun adresini yazın.');
    else esitle();
  };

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
    h('div', { class: 'grup-baslik', text: 'Görünüm' }),
    h('div', { class: 'grup' }, dugmeSatiri('harf', 'Yazı ve renkler', gorunusEkrani)),
    h('div', { class: 'grup-baslik', text: 'Eşitleme (bilgisayar ve telefon)' }),
    h(
      'div',
      { class: 'grup' },
      degerSatiri('Sunucu adresi', S.ayar.esitleme_adres || 'Yok (eşitleme kapalı)', adresDegistir),
      degerSatiri('Davet kodu', S.ayar.esitleme_davet ? 'Yazılı' : 'Yok', davetDegistir),
      dugmeSatiri('yenile', 'Şimdi eşitle', simdiEsitle),
    ),
    h('p', { class: 'grup-not esitleme-durum', text: esitlemeYazisi() }),
    h('p', { class: 'grup-not', text: 'Kasa, kurduğunuz eşitleme sunucusu üzerinden bilgisayardaki sifrelex’le kendiliğinden eşitlenir: kilit açılınca, her değişiklikten sonra ve uygulama açıkken dakikada bir. Sunucu kasayı açamaz; yalnız şifreli dosyayı saklar. Bilgisayarda ana parola kasa anahtarıyla birlikte değiştirilirse bu telefondaki kopya artık eşitlenmez: yeni kasa.sfx’i “Başka kasa dosyası aç” ile açın.' }),
    h('div', { class: 'grup-baslik', text: 'Kasa dosyası' }),
    h(
      'div',
      { class: 'grup' },
      dugmeSatiri('birlestir', 'Bilgisayardaki kopyayla birleştir', birlestir),
      dugmeSatiri('paylas', 'Dışa aktar (bilgisayara)', disaAktar),
      dugmeSatiri('ice', 'Başka kasa dosyası aç', iceAktar),
    ),
    h('p', { class: 'grup-not', text: 'Birleştirme iki taraftaki değişiklikleri korur; “Başka kasa dosyası aç” ise telefondaki kasanın yerine koyar.' }),
    h('p', { class: 'grup-not' }, bilgiler.map((b, i) => [i ? h('br') : null, b])),
    h('div', { class: 'grup-baslik', text: ' ' }),
    h('div', { class: 'grup' }, dugmeSatiri(null, 'Kasayı bu telefondan sil', sil, 'tehlikeli')),
    h('div', { class: 'grup-baslik', text: 'Yardım' }),
    h('div', { class: 'grup' }, dugmeSatiri('bilgi', 'Yardım ve kurulum', () => yardim(ayarlar))),
    hakkinda(),
  );
}

// ------------------------------------------------------- yazı ve renkler

/** Temanın renkleri (style.css'tekilerle aynı) */
const TEMA = {
  acik: { zemin: '#f2f2f7', kart: '#ffffff', yazi: '#000000', soluk: '#6c6c70', cizgi: 'rgba(60, 60, 67, 0.18)', vurgu: '#1d4ed8', vurguAcik: 'rgba(29, 78, 216, 0.12)', tehlike: '#d70015', giris: '#e9e9ee' },
  koyu: { zemin: '#000000', kart: '#1c1c1e', yazi: '#ffffff', soluk: '#98989f', cizgi: 'rgba(84, 84, 88, 0.55)', vurgu: '#5b8cff', vurguAcik: 'rgba(91, 140, 255, 0.18)', tehlike: '#ff453a', giris: '#2c2c2e' },
};
const koyuTema = matchMedia('(prefers-color-scheme: dark)');
koyuTema.addEventListener('change', () => gorunusUygula());

const RENK_ALANLARI = [
  ['cubuk', 'Üst çubuk zemini'],
  ['cubuk_yazi', 'Üst çubuk yazısı'],
  ['zemin', 'Sayfa zemini'],
  ['yazi', 'Sayfa yazısı'],
  ['kart', 'Kart zemini'],
  ['kart_yazi', 'Kart yazısı'],
];

/** Hazır renk takımları (sayfa, kart ve üst çubuk zemini): açıklar,
 *  renkliler, koyular. Yazı renkleri zemine göre otomatik seçilir. */
const HAZIR_RENKLER = [
  ['Tema', {}],
  ['Açık', { zemin: '#f2f2f7', kart: '#ffffff', cubuk: '#f2f2f7' }],
  ['Krem', { zemin: '#f4efe1', kart: '#fffaf0', cubuk: '#f4efe1' }],
  ['Şeftali', { zemin: '#ffedd5', kart: '#fff7ed', cubuk: '#ffedd5' }],
  ['Pembe', { zemin: '#fce7f3', kart: '#fdf2f8', cubuk: '#fce7f3' }],
  ['Lavanta', { zemin: '#ede9fe', kart: '#f5f3ff', cubuk: '#ede9fe' }],
  ['Buz mavisi', { zemin: '#e0f2fe', kart: '#f0f9ff', cubuk: '#e0f2fe' }],
  ['Nane', { zemin: '#dcfce7', kart: '#f0fdf4', cubuk: '#dcfce7' }],
  ['Kurşun', { zemin: '#94a3b8', kart: '#f1f5f9', cubuk: '#64748b' }],
  ['Deniz yeşili', { zemin: '#0d9488', kart: '#f0fdfa', cubuk: '#0f766e' }],
  ['Mavi', { zemin: '#2563eb', kart: '#eff6ff', cubuk: '#1d4ed8' }],
  ['Menekşe', { zemin: '#7c3aed', kart: '#f5f3ff', cubuk: '#6d28d9' }],
  ['Lacivert', { zemin: '#1e3a8a', kart: '#1e40af', cubuk: '#172554' }],
  ['Gece laciverti', { zemin: '#0e1628', kart: '#18233a', cubuk: '#0e1628' }],
  ['Arduvaz', { zemin: '#334155', kart: '#475569', cubuk: '#1e293b' }],
  ['Antrasit', { zemin: '#262626', kart: '#404040', cubuk: '#171717' }],
  ['Siyah', { zemin: '#000000', kart: '#1c1c1e', cubuk: '#000000' }],
  ['Bordo', { zemin: '#7f1d1d', kart: '#991b1b', cubuk: '#450a0a' }],
  ['Patlıcan', { zemin: '#4c1d95', kart: '#5b21b6', cubuk: '#2e1065' }],
  ['Orman yeşili', { zemin: '#14532d', kart: '#166534', cubuk: '#052e16' }],
];

/** Paletin sütunları (renk tonu) ve satırları (açıktan koyuya); masaüstündekiyle aynı */
const PALET_TONLARI = ['Gri', 'Kırmızı', 'Turuncu', 'Sarı', 'Yeşil', 'Turkuaz', 'Gök mavisi', 'Mavi', 'Lacivert', 'Mor', 'Pembe'];
const PALET_ACIKLIK = ['çok açık', 'açık', 'orta açık', 'orta', 'koyu', 'çok koyu'];
const PALET = [
  ['#f8fafc', '#fef2f2', '#fff7ed', '#fffbeb', '#f0fdf4', '#f0fdfa', '#f0f9ff', '#eff6ff', '#eef2ff', '#faf5ff', '#fdf2f8'],
  ['#e2e8f0', '#fecaca', '#fed7aa', '#fde68a', '#bbf7d0', '#99f6e4', '#bae6fd', '#bfdbfe', '#c7d2fe', '#e9d5ff', '#fbcfe8'],
  ['#94a3b8', '#f87171', '#fb923c', '#fbbf24', '#4ade80', '#2dd4bf', '#38bdf8', '#60a5fa', '#818cf8', '#c084fc', '#f472b6'],
  ['#475569', '#dc2626', '#ea580c', '#d97706', '#16a34a', '#0d9488', '#0284c7', '#2563eb', '#4f46e5', '#9333ea', '#db2777'],
  ['#1e293b', '#991b1b', '#9a3412', '#92400e', '#166534', '#115e59', '#075985', '#1e40af', '#3730a3', '#6b21a8', '#9d174d'],
  ['#020617', '#450a0a', '#431407', '#451a03', '#052e16', '#042f2e', '#082f49', '#172554', '#1e1b4b', '#3b0764', '#500724'],
];
/** Beyazdan siyaha gri tonlar */
const PALET_GRILER = ['#ffffff', '#f5f5f5', '#e5e5e5', '#d4d4d4', '#a3a3a3', '#737373', '#525252', '#404040', '#262626', '#171717', '#000000'];

/** Öğeye stil özellikleri atar. Sayfanın güvenlik kuralı (CSP) satır içi
 *  `style` niteliğini engeller; özellikler bu yüzden doğrudan atanır. */
function stil(e, ozellikler) {
  for (const [k, v] of Object.entries(ozellikler)) e.style.setProperty(k, v);
  return e;
}

/** '#rrggbb' ya da 'rrggbb'; başka biçimde null */
function renkKodu(s) {
  const x = '#' + s.trim().replace(/^#/, '').toLowerCase();
  return /^#[0-9a-f]{6}$/.test(x) ? x : null;
}

const RENK_DEGISKENLERI = [
  '--zemin', '--kart', '--yazi', '--soluk', '--cizgi', '--vurgu', '--vurgu-acik', '--tehlike', '--giris',
  '--k-yazi', '--k-soluk', '--k-cizgi', '--k-vurgu', '--k-vurgu-acik', '--k-tehlike', '--k-giris',
  '--c-zemin', '--c-yazi', '--c-soluk', '--c-vurgu',
];

const hexRgb = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
const rgbHex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** Göreli parlaklık (WCAG 2.x) */
function parlaklik(x) {
  const k = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = hexRgb(x);
  return 0.2126 * k(r) + 0.7152 * k(g) + 0.0722 * k(b);
}

/** Karşıtlık oranı (1–21); normal yazı için en az 4,5 önerilir */
function karsitlik(a, b) {
  const [x, y] = [parlaklik(a), parlaklik(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const koyuMu = (x) => parlaklik(x) < 0.179;

/** Zemine göre okunaklı yazı rengi (masaüstündekiyle aynı kural) */
function otomatikYazi(z) {
  const [yumusak, saf] = koyuMu(z) ? ['#ecf0f6', '#ffffff'] : ['#161a22', '#000000'];
  if (karsitlik(yumusak, z) >= 4.5) return yumusak;
  return [saf, '#ffffff', '#000000'].reduce((a, b) => (karsitlik(b, z) > karsitlik(a, z) ? b : a));
}

const karistir = (a, b, t) => {
  const [x, y] = [hexRgb(a), hexRgb(b)];
  return rgbHex(x.map((v, i) => v + (y[i] - v) * t));
};
const saydam = (x, a) => `rgba(${hexRgb(x).join(', ')}, ${a})`;

/** Bir bölümün renkleri. Zemin seçilmişse temel tema zemine göre (koyu ya
 *  da açık) seçilir; vurgu ve uyarı rengi zeminde okunmuyorsa yazı rengi
 *  kullanılır. Hiçbiri seçilmemişse üstteki bölümün (`ust`) renkleri. */
function bolumRenkleri(zemin, yazi, ust) {
  if (!zemin && !yazi) return ust;
  const z = zemin || ust.zemin;
  const temel = zemin ? (koyuMu(z) ? TEMA.koyu : TEMA.acik) : ust;
  const y = yazi || (zemin ? otomatikYazi(z) : ust.yazi);
  const okunur = (r) => (karsitlik(r, z) >= 3 ? r : y);
  const vurgu = okunur(temel.vurgu);
  return {
    zemin: z,
    kart: ust.kart,
    yazi: y,
    soluk: karistir(y, z, 0.38),
    cizgi: zemin ? saydam(y, 0.2) : ust.cizgi,
    vurgu,
    vurguAcik: zemin ? saydam(vurgu, koyuMu(z) ? 0.18 : 0.12) : ust.vurguAcik,
    tehlike: okunur(temel.tehlike),
    giris: zemin ? karistir(z, y, 0.1) : ust.giris,
  };
}

/** Kalınlığı, yazı boyutunu ve renkleri sayfaya uygular; bölümlerin renklerini döndürür */
function gorunusUygula() {
  const g = S.ayar.gorunus;
  const st = document.documentElement.style;
  st.setProperty('--kalinlik', String(g.kalinlik));
  st.setProperty('--kalinlik-orta', String(Math.max(600, g.kalinlik)));
  st.setProperty('--olcek', String(g.boyut / 17));
  const tema = koyuTema.matches ? TEMA.koyu : TEMA.acik;
  const sayfa = bolumRenkleri(g.zemin, g.yazi, tema);
  const kart = bolumRenkleri(g.kart, g.kart_yazi, { ...tema, zemin: tema.kart });
  const cubuk = bolumRenkleri(g.cubuk, g.cubuk_yazi, sayfa);
  const r = { sayfa, kart, cubuk };
  if (!RENK_ALANLARI.some(([k]) => g[k])) {
    for (const d of RENK_DEGISKENLERI) st.removeProperty(d);
    return r;
  }
  const ata = (on, p) => {
    for (const [ad, d] of [['yazi', 'yazi'], ['soluk', 'soluk'], ['cizgi', 'cizgi'], ['vurgu', 'vurgu'], ['vurguAcik', 'vurgu-acik'], ['tehlike', 'tehlike'], ['giris', 'giris']]) st.setProperty(`--${on}${d}`, p[ad]);
  };
  ata('', sayfa);
  st.setProperty('--zemin', sayfa.zemin);
  st.setProperty('--kart', kart.zemin);
  ata('k-', kart);
  st.setProperty('--c-zemin', cubuk.zemin);
  for (const d of ['yazi', 'soluk', 'vurgu']) st.setProperty(`--c-${d}`, cubuk[d]);
  return r;
}

/** Açık palet sayfasını kapatır (kilitlenirken) */
let paletiKapat = null;

/** Palet: 11 renk tonunun açıktan koyuya 6 kademesi, gri tonlar, serbest
 *  renk (telefonun renk seçicisi) ve renk kodu. Alttan açılan bir sayfadır;
 *  seçilen renk arkadaki sayfaya hemen uygulanır. `deger`: '#rrggbb' ya da
 *  null (varsayılan renk, adı `sifirAd`); `gercek()`: o an görünen renk;
 *  `degisti(renk, kalici)`: kalici değilse (sürüklerken) kaydedilmez. */
function paletAc({ baslik, deger, sifirAd, gercek, degisti }) {
  paletiKapat?.();
  let secili = deger;
  let kaydedilmedi = false;
  const hucreler = [];
  const hucre = (renk, ad) => {
    const b = stil(h('button', { type: 'button', class: 'palet-hucre', title: `${ad} · ${renk}`, 'aria-label': `${ad}, ${renk}`, onclick: () => sec(renk, true) }), { background: renk, '--halka': otomatikYazi(renk) });
    b.dataset.renk = renk;
    hucreler.push(b);
    return b;
  };
  const griAdi = (j) => (j === 0 ? 'Beyaz' : j === PALET_GRILER.length - 1 ? 'Siyah' : `Gri ${j}`);
  const serbest = h('input', { type: 'color', 'aria-label': 'Serbest renk' });
  const kod = h('input', { type: 'text', class: 'palet-kod', maxlength: '7', placeholder: '#rrggbb', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', 'aria-label': 'Renk kodu' });
  const sifir = h('button', { type: 'button', class: 'palet-sifir', onclick: () => sec(null, true) }, ikon('yenile'), sifirAd);
  const isaretle = () => {
    for (const b of hucreler) b.setAttribute('aria-pressed', String(b.dataset.renk === secili));
    sifir.setAttribute('aria-pressed', String(secili == null));
    serbest.value = secili || gercek();
    if (document.activeElement !== kod) {
      kod.value = secili || '';
      kod.classList.remove('hatali');
    }
  };
  const sec = (renk, kalici) => {
    secili = renk;
    kaydedilmedi = !kalici;
    degisti(renk, kalici);
    isaretle();
  };
  serbest.addEventListener('input', () => sec(serbest.value, false));
  serbest.addEventListener('change', () => sec(serbest.value, true));
  kod.addEventListener('input', () => {
    const v = renkKodu(kod.value);
    kod.classList.toggle('hatali', !v && kod.value.trim() !== '');
    if (v) sec(v, false);
  });
  kod.addEventListener('change', () => {
    const v = renkKodu(kod.value);
    if (v) sec(v, true);
  });
  kod.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      kod.blur();
    }
  });
  const d = h(
    'dialog',
    { class: 'palet', 'aria-label': baslik },
    h('div', { class: 'palet-ust' }, h('h2', { text: baslik }), h('button', { type: 'button', class: 'metin-dugme kalin', text: 'Tamam', onclick: () => kapat() })),
    sifir,
    h('div', { class: 'palet-baslik', text: 'Palet' }),
    h('div', { class: 'palet-izgara' }, PALET.map((satir, i) => satir.map((x, j) => hucre(x, `${PALET_TONLARI[j]}, ${PALET_ACIKLIK[i]}`)))),
    h('div', { class: 'palet-izgara griler' }, PALET_GRILER.map((x, j) => hucre(x, griAdi(j)))),
    h('div', { class: 'palet-baslik', text: 'Serbest renk ya da renk kodu' }),
    h('div', { class: 'palet-alt' }, h('label', { class: 'palet-serbest' }, serbest, h('span', { text: 'Renk seçici' })), kod),
  );
  const kapat = () => {
    if (!d.open) return;
    if (kaydedilmedi) degisti(secili, true);
    paletiKapat = null;
    d.close();
    d.remove();
  };
  d.addEventListener('cancel', (e) => {
    e.preventDefault();
    kapat();
  });
  // Sayfanın dışına (karartılmış alana) dokununca kapanır
  d.addEventListener('click', (e) => {
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) kapat();
  });
  document.body.append(d);
  paletiKapat = kapat;
  isaretle();
  d.showModal();
}

/** Ayarlar › Yazı ve renkler. Değişiklikler sayfaya hemen yansır ve kaydedilir. */
function gorunusEkrani() {
  const g = S.ayar.gorunus;
  const kaydet = () => ayarKaydet().catch((e) => bildir(`Kaydedilemedi: ${e.message}`));
  const carklar = {};
  const sifirlar = {};
  let gercek = {};
  const not = h('p', { class: 'grup-not' });
  const hazirIndeks = () => HAZIR_RENKLER.findIndex(([, r]) => RENK_ALANLARI.every(([k]) => (r[k] || null) === (g[k] || null)));
  const hazir = h('div', { class: 'grup hazir-izgara', role: 'group', 'aria-label': 'Hazır renkler' });
  /** Hazır takımın küçük önizlemesi: üst çubuk, sayfa ve bir kart */
  const hazirKutu = ([ad, r], secili) => {
    const tema = koyuTema.matches ? TEMA.koyu : TEMA.acik;
    const z = r.zemin || tema.zemin;
    const k = r.kart || tema.kart;
    return h(
      'button',
      {
        type: 'button',
        class: 'hazir',
        'aria-pressed': String(secili),
        onclick: () => {
          for (const [a] of RENK_ALANLARI) g[a] = r[a] || null;
          yenile();
          kaydet();
        },
      },
      stil(h('span', { class: 'hazir-onizleme' }, stil(h('span', { class: 'hazir-cubuk' }), { background: r.cubuk || z }), stil(h('span', { class: 'hazir-kart' }, stil(h('span'), { background: otomatikYazi(k) })), { background: k })), { background: z }),
      h('span', { class: 'hazir-ad', text: ad }),
    );
  };
  const yenile = () => {
    const r = gorunusUygula();
    gercek = { cubuk: r.cubuk.zemin, cubuk_yazi: r.cubuk.yazi, zemin: r.sayfa.zemin, yazi: r.sayfa.yazi, kart: r.kart.zemin, kart_yazi: r.kart.yazi };
    for (const [k] of RENK_ALANLARI) {
      carklar[k].style.background = g[k] || gercek[k];
      sifirlar[k].hidden = !g[k];
    }
    const i = hazirIndeks();
    hazir.replaceChildren(...HAZIR_RENKLER.map((t, j) => hazirKutu(t, j === i)));
    const oranlar = [['Üst çubuk', r.cubuk], ['Sayfa', r.sayfa], ['Kartlar', r.kart]].map(([ad, p]) => [ad, karsitlik(p.yazi, p.zemin)]);
    const zor = oranlar.filter(([, o]) => o < 4.5);
    not.classList.toggle('zor-okunur', zor.length > 0);
    not.textContent =
      'Karşıtlık: ' + oranlar.map(([ad, o]) => `${ad} ${o.toFixed(1).replace('.', ',')}:1`).join(' · ') + '. ' +
      (zor.length
        ? `${zor.map(([ad]) => ad).join(', ')}: yazı zeminde zor okunur (en az 4,5:1 önerilir). Yazı rengini “Otomatik”e döndürün ya da başka bir renk seçin.`
        : 'Yazı rengi seçilmezse zemine göre okunaklı bir renk kullanılır.');
  };
  const renkSatiri = ([k, ad]) => {
    const yaziMi = k.endsWith('yazi');
    const cark = h('span', { class: 'cark-ic' });
    const palet = h(
      'button',
      {
        type: 'button',
        class: 'palet-dugme',
        'aria-label': `${ad}: paletten seç`,
        onclick: () =>
          paletAc({
            baslik: ad,
            deger: g[k],
            sifirAd: yaziMi ? 'Otomatik (zemine göre)' : 'Temanın rengi',
            gercek: () => gercek[k],
            degisti: (renk, kalici) => {
              g[k] = renk;
              yenile();
              if (kalici) kaydet();
            },
          }),
      },
      h('span', { class: 'cark' }, cark),
      'Seç',
    );
    const sifirla = h('button', {
      type: 'button',
      class: 'metin-dugme',
      text: yaziMi ? 'Otomatik' : 'Tema',
      'aria-label': `${ad}: ${yaziMi ? 'otomatik renk' : 'temanın rengi'}`,
      onclick: () => {
        g[k] = null;
        yenile();
        kaydet();
      },
    });
    carklar[k] = cark;
    sifirlar[k] = sifirla;
    return h('div', { class: 'satir' }, h('div', { class: 'govde', text: ad }), h('span', { class: 'renk-sec' }, sifirla, palet));
  };
  const satir = (sol, sag) => h('div', { class: 'satir' }, h('div', { class: 'govde' }, sol), sag);
  const varsayilan = async () => {
    if (!(await sor('Görünüm varsayılana dönsün mü?', 'Yazı kalınlığı, yazı boyutu ve bütün renkler ilk hâline döner.', { evet: 'Varsayılana dön' }))) return;
    S.ayar.gorunus = structuredClone(VARSAYILAN.gorunus);
    gorunusUygula();
    await kaydet();
    gorunusEkrani();
  };
  goster(
    'gorunus',
    cubuk({ sol: geriDugme('Ayarlar', ayarlar), orta: 'Yazı ve renkler' }),
    h('div', { class: 'grup-baslik', text: 'Yazı' }),
    h(
      'div',
      { class: 'grup' },
      satir('Kalınlık', secim(g.kalinlik, [[400, 'Normal'], [600, 'Yarı kalın'], [700, 'Kalın']], (v) => {
        g.kalinlik = v;
        gorunusUygula();
        kaydet();
      }, 'Yazı kalınlığı')),
      satir('Boyut', secim(g.boyut, [[15, 'Küçük'], [17, 'Normal'], [19, 'Büyük'], [21, 'Daha büyük'], [23, 'En büyük']], (v) => {
        g.boyut = v;
        gorunusUygula();
        kaydet();
      }, 'Yazı boyutu')),
    ),
    h('p', { class: 'grup-not', text: 'Bütün ekranlara uygulanır.' }),
    h('div', { class: 'grup-baslik', text: 'Hazır renkler' }),
    hazir,
    h('p', { class: 'grup-not', text: 'Seçili takım çerçeveyle gösterilir; hiçbiri çerçeveli değilse aşağıda kendi renklerinizi seçmişsinizdir.' }),
    h('div', { class: 'grup-baslik', text: 'Bölümlerin renkleri' }),
    h('div', { class: 'grup' }, RENK_ALANLARI.map(renkSatiri)),
    not,
    h('div', { class: 'grup-baslik', text: ' ' }),
    h('div', { class: 'grup' }, h('button', { type: 'button', class: 'satir vurgulu', onclick: varsayilan }, h('div', { class: 'govde', text: 'Görünümü varsayılana döndür' }))),
  );
  yenile();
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

      b('Bilgisayar ile telefonu eşitleme'),
      p('Kasa iki tarafta da değiştiyse dosyayı üzerine yazmak yerine birleştirin; iki taraftaki değişiklikler de korunur.'),
      ol(
        h('span', {}, 'Bilgisayardan telefona: ', k('kasa.sfx'), ' dosyasını iCloud Drive ya da OneDrive klasörüne kopyalayın. Telefonda kasayı açıp Ayarlar › Bilgisayardaki kopyayla birleştir’e dokunun ve dosyayı seçin.'),
        'Telefondan bilgisayara: Ayarlar › Dışa aktar ile dosyayı iCloud Drive’a kaydedin. Bilgisayardaki sifrelex’te ≡ menüsünden “Başka bir kopyayla birleştir…”i seçip bu dosyayı açın.',
      ),
      p('Kendiliğinden eşitleme: bir eşitleme sunucusu kurduysanız adresini bilgisayarda ve telefonda Ayarlar › Eşitleme’ye yazın. Kasa bundan sonra iki tarafta da kendiliğinden eşitlenir; dosya taşımaya gerek kalmaz. Kasayı sunucuya ilk kez yükleyen cihazda sunucunun davet kodu da istenir; kasa sunucuda açılınca davet kodu ayarlardan silinir.'),
      p('Bilgisayarda ana parola kasa anahtarıyla birlikte değiştirilirse kasa sunucuda yeni anahtara taşınır; bu telefondaki eski kopya eşitlenmez. Yeni kasa.sfx’i telefona aktarıp Ayarlar › Başka kasa dosyası aç ile açın. Sunucudaki kopya bozulursa eşitleme şeridindeki “Sunucudakini değiştir” onu bu telefondaki kasayla değiştirir.'),
      p('Her kayıtta en son yapılan değişiklik geçerli olur. Aynı kayıt iki tarafta da değiştiyse eski sürümdeki farklı parola kaydın parola geçmişine eklenir. Kalıcı olarak silinen kayıt öbür taraftan geri gelmez. Yalnız aynı kasanın kopyaları birleşir: dosya bu kasanın anahtarıyla açılır, ayrıca parola sorulmaz. Telefonda aktarılmamış değişiklik varsa listenin üstünde uyarı çıkar.'),

      b('Kayıt türleri, klasörler ve çöp kutusu'),
      ul(
        'Yeni kayıt eklerken türünü seçin: giriş (kullanıcı adı ve parola), güvenli not, kart ya da kimlik. Tür sonradan değişmez.',
        'Kayıtları klasörlere ayırın ve sık kullandıklarınızı yıldızla favorilere ekleyin. Aramanın altındaki çiplerle süzün.',
        'Aynı siteye ya da cihaza ait kayıtlara kısa bir etiket verin: iki Gmail hesabına “Kişisel” ve “İş”, 192.168.1.1 adresli modemlere “Benim evim”, “Okuldaki modem” gibi. Etiket listede başlığın yanında renkli bir rozet olarak görünür; aynı etiket her yerde aynı renktedir ve arama etiketi de bulur.',
        'Her kayda “Özel alanlar” ekleyebilirsiniz (müşteri no, güvenlik sorusu …); “Gizli” işaretlenenler noktalı görünür.',
        'Silinen kayıt önce çöp kutusuna gider; oradan geri yüklenir ya da kalıcı olarak silinir.',
        'Parola değiştirildiğinde eskisi kaydın “Parola geçmişi”nde saklanır (son 5).',
      ),
      p('Bu özellikler kasa dosyasına yazılır. Kasayı hem bilgisayarda hem telefonda kullanıyorsanız iki tarafta da sifrelex’in güncel sürümünü kullanın: eski sürüm yeni alanları tanımaz.'),

      b('Parola üretici'),
      p('Listedeki üret düğmesiyle açılır. “Karakter” rastgele harf, rakam ve simgeden; “Kelime” akılda kalan Türkçe kelimelerden (ör. Deniz-Kalem4-Bulut-Pusula-Ceviz) parola üretir.'),

      b('Doğrulama kodları (iki adımlı doğrulama)'),
      p('sifrelex, Google Authenticator gibi 30 saniyede bir değişen 6 haneli kodları üretebilir.'),
      ol(
        'Sitenin güvenlik ayarlarında iki adımlı doğrulamayı açın ve “kimlik doğrulama uygulaması”nı seçin. Site bir QR kodu gösterir.',
        'Kaydı düzenleyin, “Doğrulama anahtarı” satırındaki QR düğmesine dokunun ve QR kodunun fotoğrafını çekin ya da ekran görüntüsünü seçin. QR okunamazsa sitenin verdiği anahtarı (harf ve rakamlar) yapıştırın.',
        'Kaydedin ve sitedeki kurulumu kayıtta görünen kodla tamamlayın.',
      ),
      p('Kodu kopyalamak için kayıttaki koda ya da listedeki saat düğmesine dokunun. Fotoğraf yalnız QR kodunu okumak için kullanılır; saklanmaz, hiçbir yere gönderilmez. Ekran görüntüsünü sonra Fotoğraflar’dan silin.'),
      p('Kodlar telefonun saatine göre üretilir; saat yanlışsa kod tutmaz. Kurtarma kodlarını da güvenli bir notta saklayın. Doğrulama anahtarı ile parolayı aynı kasada tutmak kolaylık sağlar ama iki adımı tek kasaya bağlar: en önemli hesaplarda ayrı bir doğrulama uygulaması daha güvenlidir.'),

      b('Dosya ekleri'),
      p('Kaydı açıp “Dosya ekle”ye dokunun ve Dosyalar’dan ya da Fotoğraflar’dan seçin (pasaport taraması, sözleşme, kurtarma kodları …). Ek kasada şifreli durur ve bilgisayardaki sifrelex’te de görünür. Bir ek en çok 5 MB, kasadaki eklerin toplamı en çok 25 MB olabilir.'),
      p('Eke dokununca paylaşma sayfası açılır. “Dosyalar’a Kaydet” ile çıkardığınız kopya şifresizdir; işiniz bitince silin.'),

      b('Yazı ve renkler'),
      p('Ayarlar › Yazı ve renkler’de yazının kalınlığını ve boyutunu, üst çubuğun, sayfanın ve kartların zemin ve yazı renklerini seçersiniz. “Hazır renkler”deki takımlardan birine dokunmak üç zemini birden değiştirir; açık, renkli ve koyu takımlar var.'),
      p('Bir bölümün rengini tek tek değiştirmek için yanındaki renk çarklı “Seç” düğmesine dokunun. Açılan palette 11 renk tonunun açıktan koyuya altı kademesi ve gri tonlar bulunur; “Renk seçici” ile istediğiniz rengi seçebilir ya da #1d4ed8 gibi bir renk kodu yazabilirsiniz. Yazı rengi seçilmezse zemine göre okunaklı bir renk kullanılır; karşıtlık düşükse ekranın altında kırmızı bir uyarı çıkar.'),

      b('Kasa sağlığı'),
      p('Aramanın altındaki “Sağlık” çipi zayıf, birden çok kayıtta kullanılan ve bir yılı aşkın süredir değişmeyen parolaları, http:// ile başlayan şifresiz adresleri ve süresi dolmuş kartları listeler. Kaydı açınca sorunun ne olduğu ve ne yapılacağı yazar. Denetim telefonda yapılır; parolalar hiçbir yere gönderilmez.'),
      p('Aynı site ve kullanıcı adı için birden çok kayıt varsa “Çakışan hesaplar” çipinde toplanır. Aynı hesapsa geçerli parolayı seçip birleştirin; farklı hesap ya da cihazsa (evdeki ve okuldaki modem gibi) “Farklı” seçeneğiyle her birine bir etiket verin: hiçbir kayıt silinmez. Gereksiz kayıtları her kaydın altındaki “Sil” ile tek tek, “Tümünü sil” ile hepsini birden çöp kutusuna taşıyabilirsiniz.'),
      p('Aynı parola birden çok hesapta kullanılıyorsa “Çakışan parolalar” çipinde toplanır. Her satır bir parolayı temsil eder ve onu kullanan hesapların adlarını gösterir; parolanın kendisi listede yazmaz. Satıra dokunun: o parolayı paylaşan hesaplar alt alta görünür. “Parolasını değiştir” ile kayda yeni parola üretin, “Sitede aç” ile sitede de değiştirip kaydedin. Parolası değişen hesap listeden çıkar.'),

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
    S.ayar.kelime = { ...VARSAYILAN.kelime, ...(ayar?.kelime || {}) };
    S.ayar.gorunus = { ...VARSAYILAN.gorunus, ...(ayar?.gorunus || {}) };
    gorunusUygula();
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
