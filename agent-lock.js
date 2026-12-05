// Номер агента в WhatsApp — за код-фразой (решение Дениса 05.12). Учётных записей на сайте нет, фраза одна на всех.
// Репозиторий открытый, поэтому на сайте лежит только зашифрованный номер — agent.json; ключ выводится из фразы
// (PBKDF2-SHA256, ~600 000 итераций), шифр AES-GCM, расшифровка — здесь, в браузере (WebCrypto).
// Нет agent.json или нет WebCrypto — молча ничего не делает: кнопки WhatsApp открываются без адресата, как раньше.
//
// Договор (window.DAAgent в браузере, module.exports в Node):
//   normalize(фраза)            → строка: края обрезаны, строчные, пробелы по одному (Unicode NFC).
//   encrypt(номер, фраза, итер) → Promise<{v, iter, salt, iv, ct}> (base64) — содержимое agent.json; номер — 8–15 цифр.
//   decrypt(файл, фраза)        → Promise<номер | null>: неверная фраза или битый файл → null.
//   init(url)                   → Promise: загрузить agent.json; если фраза запомнена — открыть номер.
//   status()                    → 'off' (нет файла или WebCrypto: поле не показывать) | 'locked' | 'open'.
//   number()                    → номер (только цифры) или ''.
//   unlock(фраза)               → Promise<true | false>: верно — номер открыт, фраза запомнена в localStorage.
//   forget()                    — забыть фразу и номер.
(function (root) {
  'use strict';

  var KEY = 'da-agent-phrase';           // localStorage, рядом с «da-me»
  var ITER = 600000, MIN_ITER = 100000, MAX_ITER = 10000000;
  var NUM = /^\d{8,15}$/;
  var subtle = root.crypto && root.crypto.subtle;

  function normalize(p) {
    var s = String(p == null ? '' : p);
    if (s.normalize) s = s.normalize('NFC');
    return s.trim().toLowerCase().replace(/\s+/g, ' ');
  }
  function b64(bytes) { var s = ''; bytes = new Uint8Array(bytes); for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return root.btoa(s); }
  function unb64(s) { var t = root.atob(s), out = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) out[i] = t.charCodeAt(i); return out; }

  function keyFrom(phrase, salt, iter) {
    return subtle.importKey('raw', new TextEncoder().encode(normalize(phrase)), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) {
        return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iter }, base,
          { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      });
  }

  function valid(box) {
    return !!box && box.v === 1 && Number.isInteger(box.iter) && box.iter >= MIN_ITER && box.iter <= MAX_ITER &&
      typeof box.salt === 'string' && typeof box.iv === 'string' && typeof box.ct === 'string';
  }

  function encrypt(number, phrase, iter) {
    iter = iter || ITER;
    number = String(number);
    if (!NUM.test(number)) return Promise.reject(new Error('номер — 8–15 цифр, без + и пробелов'));
    if (!normalize(phrase)) return Promise.reject(new Error('фраза пустая'));
    var salt = root.crypto.getRandomValues(new Uint8Array(16)), iv = root.crypto.getRandomValues(new Uint8Array(12));
    return keyFrom(phrase, salt, iter)
      .then(function (k) { return subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, new TextEncoder().encode(number)); })
      .then(function (ct) { return { v: 1, iter: iter, salt: b64(salt), iv: b64(iv), ct: b64(ct) }; });
  }

  function decrypt(box, phrase) {
    if (!subtle || !valid(box) || !normalize(phrase)) return Promise.resolve(null);
    try { var salt = unb64(box.salt), iv = unb64(box.iv), ct = unb64(box.ct); } catch (e) { return Promise.resolve(null); }
    return keyFrom(phrase, salt, box.iter)
      .then(function (k) { return subtle.decrypt({ name: 'AES-GCM', iv: iv }, k, ct); })
      .then(function (pt) { var n = new TextDecoder().decode(pt); return NUM.test(n) ? n : null; })
      .catch(function () { return null; });                // неверная фраза: AES-GCM не сходится
  }

  // ---------- состояние страницы ----------
  var st = { box: null, number: '' };
  function load() { try { return root.localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function save(p) { try { root.localStorage.setItem(KEY, p); } catch (e) {} }
  function drop() { try { root.localStorage.removeItem(KEY); } catch (e) {} }

  function init(url) {
    if (!subtle || !root.fetch) return Promise.resolve();
    return root.fetch(url, { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (box) {
        if (!valid(box)) return;
        st.box = box;
        var saved = load();
        if (!saved) return;
        return decrypt(box, saved).then(function (n) { if (n) st.number = n; else drop(); }); // фразу сменили — забыть старую
      })
      .catch(function () {});
  }
  function status() { return !st.box ? 'off' : st.number ? 'open' : 'locked'; }
  function number() { return st.number; }
  function unlock(phrase) {
    if (!st.box) return Promise.resolve(false);
    return decrypt(st.box, phrase).then(function (n) {
      if (!n) return false;
      st.number = n; save(normalize(phrase)); return true;
    });
  }
  function forget() { st.number = ''; drop(); }

  var api = { normalize: normalize, encrypt: encrypt, decrypt: decrypt, init: init, status: status, number: number, unlock: unlock, forget: forget, ITER: ITER };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DAAgent = api;
})(typeof window !== 'undefined' ? window : globalThis);
