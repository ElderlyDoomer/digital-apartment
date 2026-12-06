// Личный код жильца и статус агента (сайт v9, задание 3, п. 9–10; его слова 06.12 05:4x и 06:0x).
// Сайт статичный и открытый: личное (номер агента, настройки) лежит в data.json только зашифрованным — запись на жильца
// (data.json → "me": [...], порядок перемешан). Ключ — из его кода: PBKDF2-SHA256 (ITER повторов, соль своя у записи) →
// AES-GCM-256 (iv свой у записи); подход тот же, что у код-фразы (agent-lock.js). Сайт пробует введённый код на всех
// записях: какая расшифровалась — та его. Код запоминается в localStorage (da-me-code) вместе с солью его записи —
// на следующей странице расшифровка одна, а не на все записи.
// Записи шифрует учётчик (site_me.py) этой же функцией seal через node — одна реализация на обе стороны.
// Статус агента (аватарка агента в WhatsApp: бодрая — онлайн, спит — офлайн): data.json → "agent": {status, since} →
// window.DAAgentStatus и событие da-agent-status (договор settings.js); последний известный — localStorage da-agent-status,
// чтобы маскот не мигал при каждом заходе. Нет data.json или WebCrypto — молча ничего: «Настройки» без поля кода.
//
// Договор (window.DAMe в браузере — тот, что ждёт settings.js; module.exports в Node — учётчику и тестам):
//   normalize(код)          → строка: NFC, строчные, без пробелов и дефисов (- – — _ .), цифры ٠–٩ и ۰–۹ → 0–9 (пушту-клавиатура).
//   seal(запись, код, iter) → Promise<{v, iter, salt, iv, ct}> (base64); запись — {pid, name, number, prefs}; текст
//                             дополнен пробелами до кратного 256 байт — по длине не узнать, чья запись.
//   open(ящик, код)         → Promise<запись | null>: неверный код или битый ящик → null.
//   view2prefs(view)        → вид settings.js {tone: calm|harsh, swear 0|1, tease 0–2, stickers 0–3, stickerLevel 0–3,
//                             voice 0–3, voiceLevel 0–3, notify: [NK]} из настроек учётчика (personal.view);
//                             stickers/voice — частота (0 выкл, 1 редко, 2 иногда, 3 часто), *Level — уровень («цензура»,
//                             его слово 06.12 18:1x; как LV на странице стикеров: 0 чистые, 1 дерзкие, 2 грязные, 3 самые
//                             жёсткие); нет голосовых (voices: null) — voice и voiceLevel 0.
//                             prefs2view(prefs, view) — обратно: уровень из prefs (stickerLevel/voiceLevel), нет его в
//                             prefs — из view как есть; голосовые — только если они есть во view (иначе null, что бы ни
//                             пришло); при частоте 0 уровень в метку не идёт (stickers=off — так договор с ботом).
//   tagOf(prefs, view)      → метка последней строкой письма агенту (договор с ботом, не менять):
//                             «⚙ DA v1 tone=calm swear=0 tease=sometimes stickers=on:2:normal voices=off notify=claim_me,fine»
//   Только в браузере (window.DAMe):
//   init()      → Promise: загрузить data.json; если код запомнен — открыть его запись.
//   status()    → 'off' (нет записей или WebCrypto: поле кода не показывать) | 'locked' | 'open'.
//   me()        → {id, name: {ru, en, ps}, number: 'цифры', voice: bool, prefs (вид settings.js), view (как у учётчика)} | null
//   unlock(код) → Promise<true | false>: верно — код запомнен, me() — его.
//   forget()    — забыть код.
//   tag(prefs)  → tagOf(prefs, me().view) — метка для открытой записи; нет записи — ''.
(function (root) {
  'use strict';

  var KEY = 'da-me-code', SKEY = 'da-agent-status';
  var ITER = 300000, MIN_ITER = 100000, MAX_ITER = 10000000, PAD = 256;
  var NUM = /^\d{8,15}$/;
  var subtle = root.crypto && root.crypto.subtle;
  // уведомления: ключ settings.js ↔ ключ учётчика (personal.view, метка)
  var NK = { claim: 'claim_me', soon: 'claim_deadline', fine: 'fine', week: 'my_cleaning_week', minus: 'minus', dispute: 'dispute_answer' };
  var NK_ORDER = ['claim', 'soon', 'fine', 'week', 'minus', 'dispute'];
  var TEASE = ['no', 'sometimes', 'often'], OFTEN = ['rare', 'normal', 'often'];

  function normalize(code) {
    var s = String(code == null ? '' : code);
    if (s.normalize) s = s.normalize('NFC');
    return s.toLowerCase().replace(/[\s\-_.\u2010-\u2015\u2212]+/g, '')   // и без дефисов: код учётчика — ABCD-EFGH-JKMN
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }
  function b64(bytes) { var s = ''; bytes = new Uint8Array(bytes); for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return root.btoa(s); }
  function unb64(s) { var t = root.atob(s), out = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) out[i] = t.charCodeAt(i); return out; }

  function keyFrom(code, salt, iter) {
    return subtle.importKey('raw', new TextEncoder().encode(normalize(code)), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) {
        return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: iter }, base,
          { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
      });
  }
  function valid(box) {
    return !!box && box.v === 1 && Number.isInteger(box.iter) && box.iter >= MIN_ITER && box.iter <= MAX_ITER &&
      typeof box.salt === 'string' && typeof box.iv === 'string' && typeof box.ct === 'string';
  }
  function goodRec(r) { return !!r && typeof r === 'object' && typeof r.pid === 'string' && r.pid && NUM.test(String(r.number || '')) && !!r.prefs && typeof r.prefs === 'object'; }

  function seal(rec, code, iter) {
    iter = iter || ITER;
    if (!goodRec(rec)) return Promise.reject(new Error('запись: нужны pid, number (8–15 цифр) и prefs'));
    if (!normalize(code)) return Promise.reject(new Error('код пустой'));
    var text = new TextEncoder().encode(JSON.stringify(rec)), pad = (PAD - text.length % PAD) % PAD;
    var plain = new Uint8Array(text.length + pad); plain.set(text); plain.fill(0x20, text.length);
    var salt = root.crypto.getRandomValues(new Uint8Array(16)), iv = root.crypto.getRandomValues(new Uint8Array(12));
    return keyFrom(code, salt, iter)
      .then(function (k) { return subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, plain); })
      .then(function (ct) { return { v: 1, iter: iter, salt: b64(salt), iv: b64(iv), ct: b64(ct) }; });
  }
  function open(box, code) {
    if (!subtle || !valid(box) || !normalize(code)) return Promise.resolve(null);
    try { var salt = unb64(box.salt), iv = unb64(box.iv), ct = unb64(box.ct); } catch (e) { return Promise.resolve(null); }
    return keyFrom(code, salt, box.iter)
      .then(function (k) { return subtle.decrypt({ name: 'AES-GCM', iv: iv }, k, ct); })
      .then(function (pt) { var r = JSON.parse(new TextDecoder().decode(pt)); return goodRec(r) ? r : null; })
      .catch(function () { return null; });                  // неверный код: AES-GCM не сходится
  }

  // ---------- настройки: учётчик ↔ вид settings.js ----------
  function lvl(m) { return !m || !m.on ? 0 : (OFTEN.indexOf(m.often) + 1) || 2; }   // выкл / редко / иногда / часто
  function level(x) { return Math.min(3, Math.max(0, parseInt(x, 10) || 0)); }       // уровень 0–3; нет или мусор — 0
  function view2prefs(v) {
    v = v || {};
    return {
      tone: v.tone === 'aggressive' ? 'harsh' : 'calm', swear: v.swear ? 1 : 0, tease: Math.max(0, TEASE.indexOf(v.tease)),
      stickers: lvl(v.stickers), stickerLevel: level(v.stickers && v.stickers.level),
      voice: v.voices ? lvl(v.voices) : 0, voiceLevel: v.voices ? level(v.voices.level) : 0,
      notify: NK_ORDER.filter(function (k) { return (v.notify || []).indexOf(NK[k]) >= 0; })
    };
  }
  function media(n, was, lv) {                       // n — частота 0–3, was — как было у учётчика, lv — уровень с сайта (нет — из was)
    was = was || {};
    var lev = level(lv == null ? was.level : lv);
    return n > 0 ? { on: true, level: lev, often: OFTEN[Math.min(3, n) - 1] } : { on: false, level: lev, often: OFTEN.indexOf(was.often) >= 0 ? was.often : 'normal' };
  }
  function prefs2view(p, v) {
    v = v || {};
    return {
      tone: p.tone === 'harsh' ? 'aggressive' : 'calm', swear: !!(+p.swear), tease: TEASE[p.tease] || 'no',
      stickers: media(+p.stickers, v.stickers, p.stickerLevel), voices: v.voices ? media(+p.voice, v.voices, p.voiceLevel) : null,
      notify: NK_ORDER.filter(function (k) { return (p.notify || []).indexOf(k) >= 0; }).map(function (k) { return NK[k]; })
    };
  }
  function tagOf(p, v) {
    var w = prefs2view(p, v);
    function m(x) { return x && x.on ? 'on:' + x.level + ':' + x.often : 'off'; }
    return '⚙ DA v1 tone=' + w.tone + ' swear=' + (w.swear ? 1 : 0) + ' tease=' + w.tease + ' stickers=' + m(w.stickers) +
      ' voices=' + m(w.voices) + ' notify=' + (w.notify.length ? w.notify.join(',') : 'none');
  }

  var api = { normalize: normalize, seal: seal, open: open, view2prefs: view2prefs, prefs2view: prefs2view, tagOf: tagOf, ITER: ITER, NK: NK };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; return; }

  // ---------- страница ----------
  var doc = root.document, MAIN = doc.querySelector('[data-root]');
  var ROOT = (MAIN && MAIN.getAttribute('data-root')) || '';
  function get(k) { try { return root.localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { root.localStorage.setItem(k, v); } catch (e) {} }
  function drop(k) { try { root.localStorage.removeItem(k); } catch (e) {} }

  // статус агента: сначала последний известный (до settings.js — маскот сразу нужный), потом — из data.json
  if (!root.DAAgentStatus && get(SKEY)) root.DAAgentStatus = get(SKEY) === 'asleep' ? 'asleep' : 'online';
  var st = { boxes: null, rec: null };
  var loaded = (root.fetch ? root.fetch(ROOT + 'data.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }) : Promise.resolve(null))
    .catch(function () { return null; })
    .then(function (d) {
      var a = d && d.agent && d.agent.status;
      if (a === 'online' || a === 'asleep') {
        root.DAAgentStatus = a; put(SKEY, a);
        try { doc.dispatchEvent(new CustomEvent('da-agent-status', { detail: a })); } catch (e) {}
      }
      st.boxes = d && Array.isArray(d.me) ? d.me.filter(valid) : null;
      return d;
    });

  function tryAll(code, first) {                      // запомненная соль — первой; не она — все записи сразу
    var hint = st.boxes.filter(function (b) { return b.salt === first; });
    var go = function (list) {
      return Promise.all(list.map(function (b) { return open(b, code).then(function (r) { return r && { rec: r, salt: b.salt }; }); }))
        .then(function (all) { return all.filter(Boolean)[0] || null; });
    };
    return (hint.length ? go(hint) : Promise.resolve(null)).then(function (x) { return x || go(st.boxes.filter(function (b) { return b.salt !== first; })); });
  }
  function remember(code, salt) { put(KEY, JSON.stringify({ c: normalize(code), s: salt })); }
  function init() {
    return loaded.then(function () {
      if (!subtle || !st.boxes || !st.boxes.length) return;
      var saved = null; try { saved = JSON.parse(get(KEY) || 'null'); } catch (e) { saved = null; }
      if (!saved || !saved.c) return;
      return tryAll(saved.c, saved.s).then(function (x) {
        if (!x) { drop(KEY); return; }                 // код сменили или отозвали — забыть
        st.rec = x.rec; if (x.salt !== saved.s) remember(saved.c, x.salt);
      });
    }).catch(function () {});
  }
  function status() { return !subtle || !st.boxes || !st.boxes.length ? 'off' : st.rec ? 'open' : 'locked'; }
  function me() {
    var r = st.rec; if (!r) return null;
    var v = JSON.parse(JSON.stringify(r.prefs));
    return { id: r.pid, name: r.name || r.pid, number: r.number, voice: !!v.voices, prefs: view2prefs(v), view: v };
  }
  function unlock(code) {
    if (!subtle || !st.boxes || !st.boxes.length || !normalize(code)) return Promise.resolve(false);
    return tryAll(code, '').then(function (x) {
      if (!x) return false;
      st.rec = x.rec; remember(code, x.salt); return true;
    });
  }
  function forget() { st.rec = null; drop(KEY); }
  function tag(p) { return st.rec ? tagOf(p, st.rec.prefs) : ''; }

  root.DAMe = { init: init, status: status, me: me, unlock: unlock, forget: forget, tag: tag, normalize: normalize, seal: seal, open: open };
})(typeof window !== 'undefined' ? window : globalThis);
