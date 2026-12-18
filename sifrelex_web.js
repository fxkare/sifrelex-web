/**
 * PIN'li kasada yanlış deneme sayacı (masaüstüyle aynı kurallar). Durum
 * JSON olarak tarayıcıda saklanır; sayfayı yenilemek sayacı sıfırlamaz.
 */
export class Deneme {
    static __wrap(ptr) {
        const obj = Object.create(Deneme.prototype);
        obj.__wbg_ptr = ptr;
        DenemeFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        DenemeFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_deneme_free(ptr, 0);
    }
    /**
     * Yanlış deneme; giriş kapandıysa bekleme saniyesi, kapanmadıysa 0
     * @returns {number}
     */
    fail() {
        const ret = wasm.deneme_fail(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @returns {number}
     */
    left() {
        const ret = wasm.deneme_left(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * @param {string} json
     * @returns {Deneme}
     */
    static load(json) {
        const ptr0 = passStringToWasm0(json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.deneme_load(ptr0, len0);
        return Deneme.__wrap(ret);
    }
    success() {
        wasm.deneme_success(this.__wbg_ptr);
    }
    /**
     * Bekleme bittiyse ya da saat geri alındıysa durumu günceller;
     * değiştiyse true (kaydedilmeli)
     * @returns {boolean}
     */
    tick() {
        const ret = wasm.deneme_tick(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {string}
     */
    to_json() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.deneme_to_json(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Giriş kapalıysa kalan saniye, açıksa 0
     * @returns {number}
     */
    wait() {
        const ret = wasm.deneme_wait(this.__wbg_ptr);
        return ret >>> 0;
    }
}
if (Symbol.dispose) Deneme.prototype[Symbol.dispose] = Deneme.prototype.free;

/**
 * Kilidi açık kasa
 */
export class Kasa {
    static __wrap(ptr) {
        const obj = Object.create(Kasa.prototype);
        obj.__wbg_ptr = ptr;
        KasaFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }
    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        KasaFinalization.unregister(this);
        return ptr;
    }
    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_kasa_free(ptr, 0);
    }
    /**
     * Kayda dosya ekler, ekin kimliğini döndürür. Kasayı bu cihaza yazmak
     * arayüzün işi (`to_bytes`).
     * @param {string} entry_id
     * @param {string} name
     * @param {Uint8Array | number[]} data
     * @returns {string}
     */
    add_attachment(entry_id, name, data) {
        let deferred5_0;
        let deferred5_1;
        try {
            let ptr0, len0, ptr1, len1, ptr2, len2;
            try {
                ptr0 = passStringToWasm0(entry_id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
                len1 = WASM_VECTOR_LEN;
                ptr2 = passArray8ToWasm0(data, wasm.__wbindgen_malloc);
                len2 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
                if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
                if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
                throw e;
            }
            const ret = wasm.kasa_add_attachment(this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2);
            var ptr4 = ret[0];
            var len4 = ret[1];
            if (ret[3]) {
                ptr4 = 0; len4 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred5_0 = ptr4;
            deferred5_1 = len4;
            return getStringFromWasm0(ptr4, len4);
        } finally {
            wasm.__wbindgen_free(deferred5_0, deferred5_1, 1);
        }
    }
    /**
     * Yeni klasör; kasadaki yazılışını döndürür
     * @param {string} name
     * @returns {string}
     */
    add_folder(name) {
        let deferred3_0;
        let deferred3_1;
        try {
            const ptr0 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.kasa_add_folder(this.__wbg_ptr, ptr0, len0);
            var ptr2 = ret[0];
            var len2 = ret[1];
            if (ret[3]) {
                ptr2 = 0; len2 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred3_0 = ptr2;
            deferred3_1 = len2;
            return getStringFromWasm0(ptr2, len2);
        } finally {
            wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
        }
    }
    /**
     * Ekin içeriği
     * @param {string} id
     * @returns {Uint8Array | undefined}
     */
    attachment(id) {
        const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.kasa_attachment(this.__wbg_ptr, ptr0, len0);
        let v2;
        if (ret[0] !== 0) {
            v2 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v2;
    }
    /**
     * Eklerin kullandığı yer ve sınırlar: JSON `{used, max, total_max}`
     * @returns {string}
     */
    attachment_limits() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.kasa_attachment_limits(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {number}
     */
    count() {
        const ret = wasm.kasa_count(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Yeni, boş kasa (masaüstüyle aynı Argon2id ayarı)
     * @param {string} password
     * @returns {Kasa}
     */
    static create(password) {
        const ptr0 = passStringToWasm0(password, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.kasa_create(ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Kasa.__wrap(ret[0]);
    }
    /**
     * Klasörü siler; kayıtlar klasörsüz kalır. Klasörsüz kalan kayıt sayısı.
     * @param {string} name
     * @returns {number}
     */
    delete_folder(name) {
        const ptr0 = passStringToWasm0(name, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.kasa_delete_folder(this.__wbg_ptr, ptr0, len0);
        return ret >>> 0;
    }
    /**
     * Çöp kutusunu boşaltır; silinen kayıt sayısı
     * @returns {number}
     */
    empty_trash() {
        const ret = wasm.kasa_empty_trash(this.__wbg_ptr);
        return ret >>> 0;
    }
    /**
     * Tek kaydın bütün alanları (JSON); yoksa `undefined`
     * @param {string} id
     * @returns {string | undefined}
     */
    entry(id) {
        const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.kasa_entry(this.__wbg_ptr, ptr0, len0);
        let v2;
        if (ret[0] !== 0) {
            v2 = getStringFromWasm0(ret[0], ret[1]);
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v2;
    }
    /**
     * Klasör adları (JSON dizi, alfabetik)
     * @returns {string}
     */
    folders() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.kasa_folders(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * @returns {boolean}
     */
    has_pin() {
        const ret = wasm.kasa_has_pin(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {boolean}
     */
    has_usb_key() {
        const ret = wasm.kasa_has_usb_key(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * Kasa sağlığı raporu (JSON): `{score, checked, issues: [{code, title,
     * advice, count}], items: {kimlik: [{code, detail}]}, conflicts: [{key,
     * site, username, label, local, ids, passwords, detail, hints}], reused:
     * [{ids, accounts, detail}]}`.
     * `hints`: etiket sorulurken kayıtlara önerilecek adlar (ids sırasında).
     * `reused`: aynı parolayı kullanan hesaplar; parolanın kendisi yazılmaz.
     * @returns {string}
     */
    health() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.kasa_health(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Kullanılan etiketler (JSON dizi, alfabetik)
     * @returns {string}
     */
    labels() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.kasa_labels(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Liste görünümü için kayıtlar (JSON dizi, çöp kutusundakiler dahil);
     * sır içermez
     * @returns {string}
     */
    list() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.kasa_list(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Şifreli kasa dosyasının baytları (kasa.sfx biçiminde)
     * Aynı kasanın başka bir kopyasını (bilgisayardaki kasa.sfx) bu kasayla
     * birleştirir. JSON: { added, updated, removed, kept, folders_added,
     * folders_removed, empty, summary }. Kasa yazılmaz; çağıran kaydeder.
     * @param {Uint8Array | number[]} bytes
     * @returns {string}
     */
    merge(bytes) {
        let deferred3_0;
        let deferred3_1;
        try {
            const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.kasa_merge(this.__wbg_ptr, ptr0, len0);
            var ptr2 = ret[0];
            var len2 = ret[1];
            if (ret[3]) {
                ptr2 = 0; len2 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred3_0 = ptr2;
            deferred3_1 = len2;
            return getStringFromWasm0(ptr2, len2);
        } finally {
            wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
        }
    }
    /**
     * Eşitleme sunucusundan gelen kopyayı bu kasayla birleştirir. JSON:
     * `merge` ile aynı alanlar, ayrıca `theirs` (gelen kopyanın özeti) ve
     * `changed` (bu kasa değişti mi; değiştiyse çağıran kaydeder).
     * @param {Uint8Array | number[]} bytes
     * @returns {string}
     */
    merge_remote(bytes) {
        let deferred3_0;
        let deferred3_1;
        try {
            const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.kasa_merge_remote(this.__wbg_ptr, ptr0, len0);
            var ptr2 = ret[0];
            var len2 = ret[1];
            if (ret[3]) {
                ptr2 = 0; len2 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred3_0 = ptr2;
            deferred3_1 = len2;
            return getStringFromWasm0(ptr2, len2);
        } finally {
            wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
        }
    }
    /**
     * Ana parolayla açar. PIN (4 rakam) ve USB anahtar dosyasının metni
     * yalnız kasa istiyorsa verilir.
     * @param {Uint8Array | number[]} bytes
     * @param {string} password
     * @param {string | null} [pin]
     * @param {string | null} [usb_key]
     * @returns {Kasa}
     */
    static open(bytes, password, pin, usb_key) {
        let ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3;
        try {
            ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(password, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = isLikeNone(pin) ? 0 : passStringToWasm0(pin, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len2 = WASM_VECTOR_LEN;
            ptr3 = isLikeNone(usb_key) ? 0 : passStringToWasm0(usb_key, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len3 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr3) { wasm.__wbindgen_free(ptr3, len3 * 1, 1); }
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.kasa_open(ptr0, len0, ptr1, len1, ptr2, len2, ptr3, len3);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Kasa.__wrap(ret[0]);
    }
    /**
     * Face ID ile açar: `wrapped` bu cihazda saklanan sarılı kasa anahtarı,
     * `prf` passkey'in PRF çıktısı.
     * @param {Uint8Array | number[]} bytes
     * @param {Uint8Array | number[]} wrapped
     * @param {Uint8Array | number[]} prf
     * @returns {Kasa}
     */
    static open_face_id(bytes, wrapped, prf) {
        let ptr0, len0, ptr1, len1, ptr2, len2;
        try {
            ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passArray8ToWasm0(wrapped, wasm.__wbindgen_malloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = passArray8ToWasm0(prf, wasm.__wbindgen_malloc);
            len2 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.kasa_open_face_id(ptr0, len0, ptr1, len1, ptr2, len2);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return Kasa.__wrap(ret[0]);
    }
    /**
     * Kaydı kalıcı olarak siler
     * @param {string} id
     * @returns {boolean}
     */
    remove(id) {
        const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.kasa_remove(this.__wbg_ptr, ptr0, len0);
        return ret !== 0;
    }
    /**
     * @param {string} entry_id
     * @param {string} id
     * @returns {boolean}
     */
    remove_attachment(entry_id, id) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passStringToWasm0(entry_id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.kasa_remove_attachment(this.__wbg_ptr, ptr0, len0, ptr1, len1);
        return ret !== 0;
    }
    /**
     * @param {string} old
     * @param {string} _new
     * @returns {string}
     */
    rename_folder(old, _new) {
        let deferred4_0;
        let deferred4_1;
        try {
            let ptr0, len0, ptr1, len1;
            try {
                ptr0 = passStringToWasm0(old, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
                len0 = WASM_VECTOR_LEN;
                ptr1 = passStringToWasm0(_new, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
                len1 = WASM_VECTOR_LEN;
            } catch (e) {
                if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
                if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
                throw e;
            }
            const ret = wasm.kasa_rename_folder(this.__wbg_ptr, ptr0, len0, ptr1, len1);
            var ptr3 = ret[0];
            var len3 = ret[1];
            if (ret[3]) {
                ptr3 = 0; len3 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred4_0 = ptr3;
            deferred4_1 = len3;
            return getStringFromWasm0(ptr3, len3);
        } finally {
            wasm.__wbindgen_free(deferred4_0, deferred4_1, 1);
        }
    }
    /**
     * Çakışan hesabın (`key`) kayıtlarını `keep` kaydında birleştirir; öbürleri
     * çöp kutusuna gider. `new_password` verilirse kaydın parolası o olur.
     * Kasa yazılmaz; çağıran kaydeder. Çöpe giden kayıt sayısını döndürür.
     * @param {string} key
     * @param {string} keep
     * @param {string | null} [new_password]
     * @returns {number}
     */
    resolve_conflict(key, keep, new_password) {
        let ptr0, len0, ptr1, len1, ptr2, len2;
        try {
            ptr0 = passStringToWasm0(key, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(keep, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
            ptr2 = isLikeNone(new_password) ? 0 : passStringToWasm0(new_password, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len2 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr2) { wasm.__wbindgen_free(ptr2, len2 * 1, 1); }
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.kasa_resolve_conflict(this.__wbg_ptr, ptr0, len0, ptr1, len1, ptr2, len2);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * Kaydı çöp kutusundan geri alır
     * @param {string} id
     * @returns {boolean}
     */
    restore(id) {
        const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.kasa_restore(this.__wbg_ptr, ptr0, len0);
        return ret !== 0;
    }
    /**
     * `uri` ile aynı sitedeki giriş kayıtlarının sayısı (`except` kaydı
     * hariç). Düzenleyici etiket önerirken kullanır.
     * @param {string} uri
     * @param {string} except
     * @returns {number}
     */
    same_site_count(uri, except) {
        let ptr0, len0, ptr1, len1;
        try {
            ptr0 = passStringToWasm0(uri, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len0 = WASM_VECTOR_LEN;
            ptr1 = passStringToWasm0(except, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            len1 = WASM_VECTOR_LEN;
        } catch (e) {
            if (ptr1) { wasm.__wbindgen_free(ptr1, len1 * 1, 1); }
            if (ptr0) { wasm.__wbindgen_free(ptr0, len0 * 1, 1); }
            throw e;
        }
        const ret = wasm.kasa_same_site_count(this.__wbg_ptr, ptr0, len0, ptr1, len1);
        return ret >>> 0;
    }
    /**
     * Kaydı ekler ya da günceller; kimliğini döndürür. Telefonda
     * gösterilmeyen alanlar (hedef pencere, yazma dizisi) korunur.
     * @param {string} json
     * @returns {string}
     */
    save_entry(json) {
        let deferred3_0;
        let deferred3_1;
        try {
            const ptr0 = passStringToWasm0(json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.kasa_save_entry(this.__wbg_ptr, ptr0, len0);
            var ptr2 = ret[0];
            var len2 = ret[1];
            if (ret[3]) {
                ptr2 = 0; len2 = 0;
                throw takeFromExternrefTable0(ret[2]);
            }
            deferred3_0 = ptr2;
            deferred3_1 = len2;
            return getStringFromWasm0(ptr2, len2);
        } finally {
            wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
        }
    }
    /**
     * @param {string} id
     * @param {boolean} on
     * @returns {boolean}
     */
    set_favorite(id, on) {
        const val2 = +on;
        const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.kasa_set_favorite(this.__wbg_ptr, ptr0, len0, val2);
        return ret !== 0;
    }
    /**
     * Kayıtların etiketlerini değiştirir: JSON `[[kimlik, etiket], …]`.
     * Kasa yazılmaz; çağıran kaydeder. Değişen kayıt sayısı.
     * @param {string} json
     * @returns {number}
     */
    set_labels(json) {
        const ptr0 = passStringToWasm0(json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.kasa_set_labels(this.__wbg_ptr, ptr0, len0);
        if (ret[2]) {
            throw takeFromExternrefTable0(ret[1]);
        }
        return ret[0] >>> 0;
    }
    /**
     * Başlıkların masaüstünde seçilen simge ve renkleri (JSON nesne:
     * { anahtar: { icon, color } }; anahtar "tur:giris", "klasor:<ad>",
     * "klasorsuz" …). Varsayılandakiler yer almaz. Telefon renkleri tür ve
     * klasör çiplerinde kullanır.
     * @returns {string}
     */
    styles() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.kasa_styles(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Kasa içeriğinin sıradan bağımsız özeti (onaltılık). İki kopyanın içeriği
     * aynıysa özetleri de aynıdır.
     * @returns {string}
     */
    sync_digest() {
        let deferred1_0;
        let deferred1_1;
        try {
            const ret = wasm.kasa_sync_digest(this.__wbg_ptr);
            deferred1_0 = ret[0];
            deferred1_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
        }
    }
    /**
     * Eşitleme sunucusundaki adres ve erişim anahtarı. `server`:
     * `sync_url`dan geçmiş sunucu adresi. JSON: { id, token } ve kasa
     * sunucuda yoksa taşınacağı eski kimlik { onceki_id, onceki_token,
     * kanit } (X-Tasi başlığı). Kasa anahtarından ve adresten türetilir;
     * aynı kasanın her kopyasında aynıdır.
     * @param {string} server
     * @returns {string}
     */
    sync_keys(server) {
        let deferred2_0;
        let deferred2_1;
        try {
            const ptr0 = passStringToWasm0(server, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
            const len0 = WASM_VECTOR_LEN;
            const ret = wasm.kasa_sync_keys(this.__wbg_ptr, ptr0, len0);
            deferred2_0 = ret[0];
            deferred2_1 = ret[1];
            return getStringFromWasm0(ret[0], ret[1]);
        } finally {
            wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
        }
    }
    /**
     * Kasa sunucuda yeni kimlikte var; taşıma bilgisi silinir. `true`
     * dönerse kasa değişti, çağıran kaydeder.
     * @returns {boolean}
     */
    sync_moved() {
        const ret = wasm.kasa_sync_moved(this.__wbg_ptr);
        return ret !== 0;
    }
    /**
     * @returns {Uint8Array}
     */
    to_bytes() {
        const ret = wasm.kasa_to_bytes(this.__wbg_ptr);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v1;
    }
    /**
     * Kaydın o anki doğrulama kodu: JSON `{code, grouped, left, period}`;
     * anahtar kullanılamıyorsa `{error}`, anahtar yoksa `undefined`
     * @param {string} id
     * @returns {string | undefined}
     */
    totp_now(id) {
        const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.kasa_totp_now(this.__wbg_ptr, ptr0, len0);
        let v2;
        if (ret[0] !== 0) {
            v2 = getStringFromWasm0(ret[0], ret[1]);
            wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        }
        return v2;
    }
    /**
     * Kaydı çöp kutusuna atar
     * @param {string} id
     * @returns {boolean}
     */
    trash(id) {
        const ptr0 = passStringToWasm0(id, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.kasa_trash(this.__wbg_ptr, ptr0, len0);
        return ret !== 0;
    }
    /**
     * Face ID için kasa anahtarını passkey'in PRF çıktısıyla sarar
     * @param {Uint8Array | number[]} prf
     * @returns {Uint8Array}
     */
    wrap_face_id(prf) {
        const ptr0 = passArray8ToWasm0(prf, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.kasa_wrap_face_id(this.__wbg_ptr, ptr0, len0);
        if (ret[3]) {
            throw takeFromExternrefTable0(ret[2]);
        }
        var v2 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
        return v2;
    }
}
if (Symbol.dispose) Kasa.prototype[Symbol.dispose] = Kasa.prototype.free;

/**
 * Kart numarasından kuruluş adı (Visa, Mastercard, Troy …)
 * @param {string} number
 * @returns {string | undefined}
 */
export function card_brand(number) {
    const ptr0 = passStringToWasm0(number, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.card_brand(ptr0, len0);
    let v2;
    if (ret[0] !== 0) {
        v2 = getStringFromWasm0(ret[0], ret[1]);
        wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    }
    return v2;
}

/**
 * "30 saniye", "2 dakika" gibi
 * @param {number} secs
 * @returns {string}
 */
export function duration_text(secs) {
    let deferred1_0;
    let deferred1_1;
    try {
        const ret = wasm.duration_text(secs);
        deferred1_0 = ret[0];
        deferred1_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
}

/**
 * @param {string} s
 * @returns {string}
 */
export function fold(s) {
    let deferred2_0;
    let deferred2_1;
    try {
        const ptr0 = passStringToWasm0(s, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.fold(ptr0, len0);
        deferred2_0 = ret[0];
        deferred2_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
    }
}

/**
 * Kelime parolası üretir (Türkçe kelimeler)
 * @param {number} words
 * @param {string} separator
 * @param {boolean} capitalize
 * @param {boolean} number
 * @param {boolean} turkish
 * @returns {string}
 */
export function generate_passphrase(words, separator, capitalize, number, turkish) {
    let deferred6_0;
    let deferred6_1;
    try {
        const val2 = +words;
        const val3 = +capitalize;
        const val4 = +number;
        const val5 = +turkish;
        const ptr0 = passStringToWasm0(separator, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.generate_passphrase(val2, ptr0, len0, val3, val4, val5);
        deferred6_0 = ret[0];
        deferred6_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred6_0, deferred6_1, 1);
    }
}

/**
 * Parola üretir (her seçili gruptan en az bir karakter)
 * @param {number} length
 * @param {boolean} upper
 * @param {boolean} lower
 * @param {boolean} digits
 * @param {boolean} symbols
 * @param {boolean} avoid_ambiguous
 * @returns {string}
 */
export function generate_password(length, upper, lower, digits, symbols, avoid_ambiguous) {
    let deferred1_0;
    let deferred1_1;
    try {
        const ret = wasm.generate_password(length, upper, lower, digits, symbols, avoid_ambiguous);
        deferred1_0 = ret[0];
        deferred1_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
}

/**
 * Adres yalnız yerel ağda mı geçerli (192.168.1.1'deki modem gibi)?
 * @param {string} uri
 * @returns {boolean}
 */
export function is_local_address(uri) {
    const ptr0 = passStringToWasm0(uri, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.is_local_address(ptr0, len0);
    return ret !== 0;
}

/**
 * Eşitlemede sunucudaki kopya açılamadı mı (bozuk ya da başka kasanın)?
 * Öyleyse kullanıcıya sunucudakini buradakiyle değiştirme önerilir.
 * @param {string} message
 * @returns {boolean}
 */
export function is_unreadable_remote(message) {
    const ptr0 = passStringToWasm0(message, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.is_unreadable_remote(ptr0, len0);
    return ret !== 0;
}

/**
 * PIN'li kasada yanlış parola/PIN iletisi mi (deneme sayacı için)?
 * @param {string} message
 * @returns {boolean}
 */
export function is_wrong_secret(message) {
    const ptr0 = passStringToWasm0(message, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.is_wrong_secret(ptr0, len0);
    return ret !== 0;
}

/**
 * PIN tuş takımının dizilimi: ilk 9 rakam üç satıra, sonuncu alt ortaya
 * @param {boolean} shuffle
 * @returns {Uint8Array}
 */
export function keypad(shuffle) {
    const ret = wasm.keypad(shuffle);
    var v1 = getArrayU8FromWasm0(ret[0], ret[1]).slice();
    wasm.__wbindgen_free(ret[0], ret[1] * 1, 1);
    return v1;
}

/**
 * Aramada karşılaştırma için sadeleştirir (İ/ı → i, ş → s …)
 * Etiketin rozet rengi (0..8): masaüstüyle aynı
 * @param {string} label
 * @returns {number}
 */
export function label_color(label) {
    const ptr0 = passStringToWasm0(label, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.label_color(ptr0, len0);
    return ret;
}

/**
 * Etiketler birbirinden ayrı mı (JSON dizi)? Değilse kayıtlar yine çakışır.
 * @param {string} json
 * @returns {boolean}
 */
export function labels_distinct(json) {
    const ptr0 = passStringToWasm0(json, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.labels_distinct(ptr0, len0);
    return ret !== 0;
}

/**
 * Kasa dosyasının parolanın yanında istedikleri: bit 0 = PIN, bit 1 = USB
 * anahtarı. Dosya sifrelex kasası değilse hata.
 * @param {Uint8Array | number[]} bytes
 * @returns {number}
 */
export function needs(bytes) {
    const ptr0 = passArray8ToWasm0(bytes, wasm.__wbindgen_malloc);
    const len0 = WASM_VECTOR_LEN;
    const ret = wasm.needs(ptr0, len0);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return ret[0];
}

/**
 * Üretilecek kelime parolasının gücü: JSON `{bits, level, label}`
 * @param {number} words
 * @param {string} separator
 * @param {boolean} capitalize
 * @param {boolean} number
 * @param {boolean} turkish
 * @returns {string}
 */
export function passphrase_info(words, separator, capitalize, number, turkish) {
    let deferred6_0;
    let deferred6_1;
    try {
        const val2 = +words;
        const val3 = +capitalize;
        const val4 = +number;
        const val5 = +turkish;
        const ptr0 = passStringToWasm0(separator, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.passphrase_info(val2, ptr0, len0, val3, val4, val5);
        deferred6_0 = ret[0];
        deferred6_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred6_0, deferred6_1, 1);
    }
}

/**
 * Üretilecek parolanın gücü (seçeneklere göre): JSON `{bits, level, label}`
 * @param {number} length
 * @param {boolean} upper
 * @param {boolean} lower
 * @param {boolean} digits
 * @param {boolean} symbols
 * @param {boolean} avoid_ambiguous
 * @returns {string}
 */
export function password_info(length, upper, lower, digits, symbols, avoid_ambiguous) {
    let deferred1_0;
    let deferred1_1;
    try {
        const ret = wasm.password_info(length, upper, lower, digits, symbols, avoid_ambiguous);
        deferred1_0 = ret[0];
        deferred1_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
}

/**
 * Fotoğraftaki doğrulama QR kodunu okur. `luma`: gri tonlu pikseller
 * (satır satır, piksel başına bir bayt). İçindeki otpauth:// bağlantısını döndürür.
 * @param {number} width
 * @param {number} height
 * @param {Uint8Array | number[]} luma
 * @returns {string}
 */
export function qr_find_totp(width, height, luma) {
    let deferred5_0;
    let deferred5_1;
    try {
        const val2 = +width;
        const val3 = +height;
        const ptr0 = passArray8ToWasm0(luma, wasm.__wbindgen_malloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.qr_find_totp(val2, val3, ptr0, len0);
        var ptr4 = ret[0];
        var len4 = ret[1];
        if (ret[3]) {
            ptr4 = 0; len4 = 0;
            throw takeFromExternrefTable0(ret[2]);
        }
        deferred5_0 = ptr4;
        deferred5_1 = len4;
        return getStringFromWasm0(ptr4, len4);
    } finally {
        wasm.__wbindgen_free(deferred5_0, deferred5_1, 1);
    }
}

/**
 * Bayt sayısının okunur hâli ("1,2 MB")
 * @param {number} bytes
 * @returns {string}
 */
export function size_text(bytes) {
    let deferred1_0;
    let deferred1_1;
    try {
        const ret = wasm.size_text(bytes);
        deferred1_0 = ret[0];
        deferred1_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
}

/**
 * Parolanın kaba güç tahmini: JSON `{bits, level (0..=4), label}`
 * @param {string} pw
 * @returns {string}
 */
export function strength(pw) {
    let deferred2_0;
    let deferred2_1;
    try {
        const ptr0 = passStringToWasm0(pw, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.strength(ptr0, len0);
        deferred2_0 = ret[0];
        deferred2_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
    }
}

/**
 * Eşitleme sunucusu adresini denetleyip düzgün biçime getirir (sondaki /
 * atılır). Boş metin boş döner; geçersizse hata.
 * @param {string} s
 * @returns {string}
 */
export function sync_url(s) {
    let deferred3_0;
    let deferred3_1;
    try {
        const ptr0 = passStringToWasm0(s, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.sync_url(ptr0, len0);
        var ptr2 = ret[0];
        var len2 = ret[1];
        if (ret[3]) {
            ptr2 = 0; len2 = 0;
            throw takeFromExternrefTable0(ret[2]);
        }
        deferred3_0 = ptr2;
        deferred3_1 = len2;
        return getStringFromWasm0(ptr2, len2);
    } finally {
        wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
    }
}

/**
 * Doğrulama anahtarını denetler: JSON `{ok, error, issuer, account}`
 * @param {string} text
 * @returns {string}
 */
export function totp_check(text) {
    let deferred2_0;
    let deferred2_1;
    try {
        const ptr0 = passStringToWasm0(text, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.totp_check(ptr0, len0);
        deferred2_0 = ret[0];
        deferred2_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred2_0, deferred2_1, 1);
    }
}

/**
 * @returns {number}
 */
export function tries() {
    const ret = wasm.tries();
    return ret >>> 0;
}

/**
 * USB anahtar dosyasının metnini doğrular, parmak izini (8 onaltılık hane)
 * döndürür; anahtarın kendisi JavaScript'e geçmez.
 * @param {string} text
 * @returns {string}
 */
export function usb_key_id(text) {
    let deferred3_0;
    let deferred3_1;
    try {
        const ptr0 = passStringToWasm0(text, wasm.__wbindgen_malloc, wasm.__wbindgen_realloc);
        const len0 = WASM_VECTOR_LEN;
        const ret = wasm.usb_key_id(ptr0, len0);
        var ptr2 = ret[0];
        var len2 = ret[1];
        if (ret[3]) {
            ptr2 = 0; len2 = 0;
            throw takeFromExternrefTable0(ret[2]);
        }
        deferred3_0 = ptr2;
        deferred3_1 = len2;
        return getStringFromWasm0(ptr2, len2);
    } finally {
        wasm.__wbindgen_free(deferred3_0, deferred3_1, 1);
    }
}

/**
 * Uygulama sürümü (masaüstüyle aynı)
 * @returns {string}
 */
export function version() {
    let deferred1_0;
    let deferred1_1;
    try {
        const ret = wasm.version();
        deferred1_0 = ret[0];
        deferred1_1 = ret[1];
        return getStringFromWasm0(ret[0], ret[1]);
    } finally {
        wasm.__wbindgen_free(deferred1_0, deferred1_1, 1);
    }
}
function __wbg_get_imports() {
    const import0 = {
        __proto__: null,
        __wbg_Error_208446807d0d1e30: function(arg0, arg1) {
            const ret = Error(getStringFromWasm0(arg0, arg1));
            return ret;
        },
        __wbg___wbindgen_throw_4c88d8bf264fd984: function(arg0, arg1) {
            throw new Error(getStringFromWasm0(arg0, arg1));
        },
        __wbg_getRandomValues_2dd18d196cda08aa: function() { return handleError(function (arg0, arg1) {
            globalThis.crypto.getRandomValues(getArrayU8FromWasm0(arg0, arg1));
        }, arguments); },
        __wbg_now_463ac581d2fc7ea3: function() {
            const ret = Date.now();
            return ret;
        },
        __wbindgen_init_externref_table: function() {
            const table = wasm.__wbindgen_externrefs;
            table.set(0, undefined);
            table.set(1024, undefined);
            table.set(1025, null);
            table.set(1026, true);
            table.set(1027, false);
        },
    };
    return {
        __proto__: null,
        "./sifrelex_web_bg.js": import0,
    };
}

const DenemeFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_deneme_free(ptr, 1));
const KasaFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_kasa_free(ptr, 1));

function addToExternrefTable0(obj) {
    const idx = wasm.__externref_table_alloc();
    wasm.__wbindgen_externrefs.set(idx, obj);
    return idx;
}

function getArrayU8FromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return getUint8ArrayMemory0().subarray(ptr / 1, ptr / 1 + len);
}

function getStringFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return decodeText(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}

let cachedUint8ArrayMemory0 = null;
function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function handleError(f, args) {
    try {
        return f.apply(this, args);
    } catch (e) {
        const idx = addToExternrefTable0(e);
        wasm.__wbindgen_exn_store(idx);
    }
}

function isLikeNone(x) {
    return x === undefined || x === null;
}

function passArray8ToWasm0(arg, malloc) {
    const ptr = malloc(arg.length * 1, 1) >>> 0;
    getUint8ArrayMemory0().set(arg, ptr / 1);
    WASM_VECTOR_LEN = arg.length;
    return ptr;
}

function passStringToWasm0(arg, malloc, realloc) {
    if (realloc === undefined) {
        const buf = cachedTextEncoder.encode(arg);
        const ptr = malloc(buf.length, 1) >>> 0;
        getUint8ArrayMemory0().subarray(ptr, ptr + buf.length).set(buf);
        WASM_VECTOR_LEN = buf.length;
        return ptr;
    }

    let len = arg.length;
    let ptr = malloc(len, 1) >>> 0;

    const mem = getUint8ArrayMemory0();

    let offset = 0;

    for (; offset < len; offset++) {
        const code = arg.charCodeAt(offset);
        if (code > 0x7F) break;
        mem[ptr + offset] = code;
    }
    if (offset !== len) {
        if (offset !== 0) {
            arg = arg.slice(offset);
        }
        ptr = realloc(ptr, len, len = offset + arg.length * 3, 1) >>> 0;
        const view = getUint8ArrayMemory0().subarray(ptr + offset, ptr + len);
        const ret = cachedTextEncoder.encodeInto(arg, view);

        offset += ret.written;
        ptr = realloc(ptr, len, offset, 1) >>> 0;
    }

    WASM_VECTOR_LEN = offset;
    return ptr;
}

function takeFromExternrefTable0(idx) {
    const value = wasm.__wbindgen_externrefs.get(idx);
    wasm.__externref_table_dealloc(idx);
    return value;
}

let cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
cachedTextDecoder.decode();
const MAX_SAFARI_DECODE_BYTES = 2146435072;
let numBytesDecoded = 0;
function decodeText(bytes) {
    numBytesDecoded += bytes.length;
    if (numBytesDecoded >= MAX_SAFARI_DECODE_BYTES) {
        cachedTextDecoder = new TextDecoder('utf-8', { ignoreBOM: true });
        cachedTextDecoder.decode();
        numBytesDecoded = bytes.length;
    }
    return cachedTextDecoder.decode(bytes);
}

const cachedTextEncoder = new TextEncoder();

if (!('encodeInto' in cachedTextEncoder)) {
    cachedTextEncoder.encodeInto = function (arg, view) {
        const buf = cachedTextEncoder.encode(arg);
        view.set(buf);
        return {
            read: arg.length,
            written: buf.length
        };
    };
}

let WASM_VECTOR_LEN = 0;

let wasmModule, wasmInstance, wasm;
function __wbg_finalize_init(instance, module) {
    wasmInstance = instance;
    wasm = instance.exports;
    wasmModule = module;
    cachedUint8ArrayMemory0 = null;
    wasm.__wbindgen_start();
    return wasm;
}

async function __wbg_load(module, imports) {
    if (typeof Response === 'function' && module instanceof Response) {
        if (!module.ok) {
            throw new Error(`failed to fetch Wasm: ${module.status} ${module.statusText} fetching '${module.url}'`);
        }

        if (typeof WebAssembly.instantiateStreaming === 'function') {
            try {
                return await WebAssembly.instantiateStreaming(module, imports);
            } catch (e) {
                const validResponse = expectedResponseType(module.type);

                if (validResponse && module.headers.get('Content-Type') !== 'application/wasm') {
                    console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                } else { throw e; }
            }
        }

        const bytes = await module.arrayBuffer();
        return await WebAssembly.instantiate(bytes, imports);
    } else {
        const instance = await WebAssembly.instantiate(module, imports);

        if (instance instanceof WebAssembly.Instance) {
            return { instance, module };
        } else {
            return instance;
        }
    }

    function expectedResponseType(type) {
        switch (type) {
            case 'basic': case 'cors': case 'default': return true;
        }
        return false;
    }
}

function initSync(module) {
    if (wasm !== undefined) return wasm;


    if (module !== undefined) {
        if (Object.getPrototypeOf(module) === Object.prototype) {
            ({module} = module)
        } else {
            console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
        }
    }

    const imports = __wbg_get_imports();
    if (!(module instanceof WebAssembly.Module)) {
        module = new WebAssembly.Module(module);
    }
    const instance = new WebAssembly.Instance(module, imports);
    return __wbg_finalize_init(instance, module);
}

let __wbg_init_promise;
async function __wbg_init(module_or_path) {
    if (wasm !== undefined) return wasm;
    if (__wbg_init_promise === undefined) {
        __wbg_init_promise = __wbg_init_once(module_or_path);
        __wbg_init_promise.catch(() => { __wbg_init_promise = undefined; });
    }
    return __wbg_init_promise;
}

async function __wbg_init_once(module_or_path) {

    if (module_or_path !== undefined) {
        if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
            ({module_or_path} = module_or_path)
        } else {
            console.warn('using deprecated parameters for the initialization function; pass a single object instead')
        }
    }

    if (module_or_path === undefined) {
        module_or_path = new URL('sifrelex_web_bg.wasm', import.meta.url);
    }
    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync, __wbg_init as default };
