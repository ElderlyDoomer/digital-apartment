/* Страница «Мусор: что куда» — поиск «Найти вещь» (версия 10, пакет 11.12, С1; вопрос Research 11.12 22:2x — «да», можно убрать).
   Включается атрибутом data-find у <section id="t3">: нет атрибута — поиска нет, страница как без скрипта (все группы — свёртки).
   Что делает: поле над группами «Что куда»; набрано от 2 знаков — видны только строки, где есть все слова запроса в любой форме
   (по основе слова, 12.12 — см. stems() ниже: «стекло» = «стекла» = «стеклянная»; кусок слова, как «стекл», — тоже) (вещь, куда,
   нюанс; без учёта регистра, ё = е, ä = a, ß = ss, неразрывный дефис = дефис (круг 2: «E‑bike»), у пушту — без огласовок и ZWNJ, ي = ی, цифры ۰–۹ = 0–9), найденное подсвечено;
   группы с находками раскрыты, без находок — гаснут; в счётчике группы — «найдено / всего». Ничего — «По «…» ничего. Посмотри
   «Коротко» или спроси агента» + «Сбросить». Очистить (✕, Esc, «Сбросить») — всё как было до поиска (и какие группы были раскрыты).
   Плавность — style.css («Версия 10»); «меньше движения» — без анимации. Тексты — ниже, на трёх языках (пушту — черновик). */
(function () {
  'use strict';
  var sec = document.getElementById('t3');
  if (!sec || !sec.hasAttribute('data-find')) return;
  var LANG = (document.documentElement.getAttribute('lang') || 'ru').slice(0, 2);
  var L = {
    ru: { ph: 'Найти вещь', clear: 'Очистить поиск', reset: 'Сбросить', found: function (n) { return 'Нашлось: ' + n; },
          none: function (q, a1, a2) { return ['По «' + q + '» ничего. Посмотри ', a1, ' или ', a2, '.']; }, ask: 'спроси агента' },
    en: { ph: 'Find an item', clear: 'Clear search', reset: 'Reset', found: function (n) { return 'Found: ' + n; },
          none: function (q, a1, a2) { return ['Nothing found for “' + q + '”. Check ', a1, ' or ', a2, '.']; }, ask: 'ask the agent' },
    // пушту — черновик 11.12; 12.12 проверен обратным переводом (Research, без носителя): reset «پاک یې کړئ» («очистите его» —
    // на странице о мусоре читается и как «вымойте это») → «لټون پاک کړئ» («очистите поиск», как у ✕); остальное — без явных ошибок
    ps: { ph: 'یو شی ولټوئ', clear: 'لټون پاک کړئ', reset: 'لټون پاک کړئ', found: function (n) { return 'وموندل شول: ' + n; },
          none: function (q, a1, a2) { return ['د «' + q + '» لپاره هېڅ ونه موندل شول. ', a1, ' وګورئ یا ', a2, '.']; }, ask: 'له اجنټ وپوښتئ' }
  };
  var T = L[LANG] || L.ru;
  var groups = [].slice.call(sec.querySelectorAll('details'));
  if (!groups.length) return;
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  // ── поле ──
  var box = el('div', 'wfind'); box.setAttribute('role', 'search');
  var field = el('div', 'wfind-f');
  var inp = el('input'); inp.type = 'search'; inp.id = 'wfind'; inp.placeholder = T.ph; inp.setAttribute('aria-label', T.ph);
  inp.autocomplete = 'off'; inp.spellcheck = false; inp.setAttribute('enterkeyhint', 'search'); inp.setAttribute('autocapitalize', 'none');
  var x = el('button', 'wfind-x'); x.type = 'button'; x.setAttribute('aria-label', T.clear); x.tabIndex = -1;
  field.appendChild(inp); field.appendChild(x);
  var live = el('p', 'wfind-live'); live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite');
  var none = el('div', 'wfind-none'); none.hidden = true;
  var noneTx = el('p'), resetBtn = el('button', 'btn', T.reset); resetBtn.type = 'button';
  none.appendChild(noneTx); none.appendChild(resetBtn);
  box.appendChild(field); box.appendChild(live); box.appendChild(none);
  var head = sec.querySelector('.sec-head');
  head.parentNode.insertBefore(box, head.nextSibling);

  // ── строки ──
  function fold(s) {                                // строка → для сравнения; длины кусков записываются (подсветка — по исходному тексту)
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/ß/g, 'ss').replace(/ё/g, 'е').replace(/\u2011/g, '-').replace(/\u00ad/g, '').replace(/[ً-ٰٟـ‌‍]/g, '')
      .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x660); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x6f0); }).replace(/\s+/g, ' ');
  }
  // ── основа слова (12.12, Research): «стекло» находит и «стекла», и «стеклянная»; «bottles» — «bottle»; «ښیښه» — «ښیښې».
  // Без библиотек: у слова запроса отрезается типичное окончание — основа (stems). Строка находится, если в ней есть слово, которое
  // начинается с основы, а дальше — только окончание (tailOk). Прежний поиск куском («стекл», «automat» в «Pfandautomat») — как был.
  // RU: падежи и прилагательные (-ая, -ые, -ого…), у прилагательных ещё -янн-/-енн-/-ов-/-ск-/-н- («стеклянная» → «стекл»,
  // «пластиковый» → «пластик», «бумажный» → «бумаж» / «бумаг»), уменьшительное -очк- («лампочка» → «ламп»), беглая «о» («окурок» → «окурк»).
  // EN: множественное число и -y («batteries» / «battery» → «batter»). Пушту: -ونه / -ونو (мн. ч.), -ه / -ې / -ۍ / -و / -ی.
  // Основа — не короче 3 букв. Подсветка: совпало куском — этот кусок; по основе — слово целиком.
  var WL = /[\p{L}\p{N}'’]/u;                         // буква слова (апостроф — внутри слова: «can’t» — не «can»)
  function isL(c) { return !!c && WL.test(c); }
  // окончания — после fold(): «й» там уже «и» (fold снимает значок над буквой), поэтому «-ый» записано как «-ыи»
  var RU_END = ['иями', 'ями', 'ами', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'иеи', 'иях', 'иям', 'ием', 'ои', 'еи', 'ии', 'ыи', 'ая',
    'яя', 'ое', 'ее', 'ые', 'ие', 'ую', 'юю', 'ых', 'их', 'ым', 'им', 'ом', 'ем', 'ам', 'ям', 'ах', 'ях', 'ов', 'ев', 'ью', 'ия',
    'а', 'я', 'о', 'е', 'ы', 'и', 'у', 'ю', 'ь'];
  var RU_ADJ = /^(ого|его|ому|ему|ыми|ими|ои|еи|ии|ыи|ая|яя|ое|ее|ые|ие|ую|юю|ых|их|ым|им)$/;
  var PS_END = ['ګانې', 'ګانو', 'ونه', 'ونو', 'انو', 'ې', 'ه', 'ۍ', 'و', 'ی'];
  var EN_TAIL = { '': 1, s: 1, es: 1, y: 1, ies: 1 };
  var PS_TAIL = { '': 1, 'ونه': 1, 'ونو': 1, 'انو': 1, 'ان': 1, 'ګانې': 1, 'ګانو': 1, 'ګان': 1, 'ې': 1, 'ه': 1, 'ۍ': 1, 'و': 1, 'ی': 1 };
  function script(w) { return /[а-я]/.test(w) ? 'ru' : /[a-z]/.test(w) ? 'en' : /[؀-ۿ]/.test(w) ? 'ps' : ''; }
  // RU: после основы в слове текста — окончание или суффикс + окончание («стекл|янная», «пластик|овые», «батаре|ик|и»);
  // после основы, полученной отрезанием суффикса (strict: «крас» из «красное»), — только окончание: «краска» не находится
  var RU_DER = ['янн', 'енн', 'анн', 'нн', 'ян', 'ан', 'ов', 'ев', 'ск', 'н', 'очк', 'ечк', 'ик'];
  var RU_TAIL = { '': 1 }, RU_TAIL0 = { '': 1 };
  RU_END.forEach(function (e) { RU_TAIL[e] = RU_TAIL0[e] = 1; });
  RU_DER.forEach(function (d) { RU_TAIL[d] = 1; RU_END.forEach(function (e) { RU_TAIL[d + e] = 1; }); });
  function stems(w) {                               // слово запроса (уже fold) → основы [{ v, strict }], отличные от самого слова
    var out = [], sc = script(w), base = w, end = '', i, e;
    function add(s, strict) { if (s.length >= 3 && s !== w && !out.some(function (o) { return o.v === s; })) out.push({ v: s, strict: !!strict }); }
    if (sc === 'ru') {
      for (i = 0; i < RU_END.length; i++) { e = RU_END[i]; if (w.length - e.length >= 3 && w.slice(-e.length) === e) { base = w.slice(0, -e.length); end = e; break; } }
      add(base);
      var d = null;
      if (/(очк|ечк)$/.test(base)) d = base.slice(0, -3);
      else if (RU_ADJ.test(end)) d = /(янн|енн)$/.test(base) ? base.slice(0, -3) : /нн$/.test(base) ? base.slice(0, -1)
        : /(ян|ов|ев|ск)$/.test(base) ? base.slice(0, -2) : /н$/.test(base) ? base.slice(0, -1) : null;
      if (d) add(d, true);
      if (!end && base.length >= 5 && /[^аеиоуыэюя](ок|ек)$/.test(base)) add(base.slice(0, -2) + base.slice(-1), true);   // окурок → окурк
      if (!end && base.length >= 5 && /ец$/.test(base)) add(base.slice(0, -2) + 'ц', true);                                // огурец → огурц
      out.slice().forEach(function (o) {            // чередование на конце основы: «бумаж» → «бумаг», «молоч» → «молок»
        if (/ж$/.test(o.v)) add(o.v.slice(0, -1) + 'г', true); if (/ч$/.test(o.v)) add(o.v.slice(0, -1) + 'к', true);
      });
    } else if (sc === 'en') {
      if (w.length >= 5 && /ies$/.test(w)) add(w.slice(0, -3));
      else if (w.length >= 5 && /(s|x|z|ch|sh)es$/.test(w)) add(w.slice(0, -2));
      else if (w.length >= 4 && /[^su’']s$/.test(w)) add(w.slice(0, -1));
      else if (w.length >= 5 && /[^aeiou]y$/.test(w)) add(w.slice(0, -1));
    } else if (sc === 'ps') {
      for (i = 0; i < PS_END.length; i++) { e = PS_END[i]; if (w.length - e.length >= 3 && w.slice(-e.length) === e) { add(w.slice(0, -e.length)); break; } }
    }
    return out;
  }
  function tailOk(sc, o, tail) {                    // после основы в слове текста — только окончание
    if (sc === 'en') return EN_TAIL.hasOwnProperty(tail);
    if (sc === 'ps') return PS_TAIL.hasOwnProperty(tail);
    return (o.strict ? RU_TAIL0 : RU_TAIL).hasOwnProperty(tail);
  }
  function spans(low, w) {                          // где в low (уже fold) слово запроса w: [начало, конец)
    var out = [], k = low.indexOf(w), sc = script(w);
    while (k >= 0) { out.push([k, k + w.length]); k = low.indexOf(w, k + w.length); }
    stems(w).forEach(function (o) {
      for (var k = low.indexOf(o.v); k >= 0; k = low.indexOf(o.v, k + 1)) {
        if (k && isL(low[k - 1])) continue;            // основа — только с начала слова
        var e = k + o.v.length; while (e < low.length && isL(low[e])) e++;
        if (tailOk(sc, o, low.slice(k + o.v.length, e))) out.push([k, e]);
      }
    });
    return out;
  }

  var rows = [];
  groups.forEach(function (d) {
    var n = d.querySelector('.wg-n'); d._n = n ? n.textContent : ''; d._rows = [];
    [].forEach.call(d.querySelectorAll('tbody tr'), function (tr) { var r = { tr: tr, d: d, text: fold([].map.call(tr.cells, function (c) { return c.textContent; }).join(' ')) }; rows.push(r); d._rows.push(r); });
  });

  // подсветка: в текстовых узлах строки — <mark class="hit"> вокруг найденного (сравнение — по fold() каждого знака)
  function marks(tr, words) {
    var walker = document.createTreeWalker(tr, NodeFilter.SHOW_TEXT, null), nodes = [], t;
    while ((t = walker.nextNode())) nodes.push(t);
    nodes.forEach(function (node) {
      var src = node.nodeValue, map = [], low = '';
      for (var i = 0; i < src.length; i++) { var f = fold(src[i]); for (var j = 0; j < f.length; j++) map.push(i); low += f; }
      map.push(src.length);
      var hits = [];
      words.forEach(function (w) { spans(low, w).forEach(function (s) { hits.push([map[s[0]], map[s[1] - 1] + 1]); }); });
      if (!hits.length) return;
      hits.sort(function (a, b) { return a[0] - b[0]; });
      var merged = [hits[0]];
      hits.slice(1).forEach(function (s) { var m = merged[merged.length - 1]; if (s[0] <= m[1]) m[1] = Math.max(m[1], s[1]); else merged.push(s); });
      var frag = document.createDocumentFragment(), at = 0;
      merged.forEach(function (s) {
        if (s[0] > at) frag.appendChild(document.createTextNode(src.slice(at, s[0])));
        frag.appendChild(el('mark', 'hit', src.slice(s[0], s[1]))); at = s[1];
      });
      if (at < src.length) frag.appendChild(document.createTextNode(src.slice(at)));
      node.parentNode.replaceChild(frag, node);
    });
  }
  function unmark() {
    [].forEach.call(sec.querySelectorAll('mark.hit'), function (m) { var p = m.parentNode; p.replaceChild(document.createTextNode(m.textContent), m); p.normalize(); });
  }
  function appear(n) {                              // показалось — проявляется (style.css: .w-in); «меньше движения» — сразу (правило сайта)
    n.classList.remove('w-in', 'w-out'); void n.offsetWidth; n.classList.add('w-in');
  }
  var RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function vanish(n) {                              // «ничего не нашлось» уходит — гаснет за 180 мс, потом убирается
    if (n.hidden || n.classList.contains('w-out')) return;
    if (RM) { n.hidden = true; return; }
    n.classList.add('w-out');
    setTimeout(function () { if (n.classList.contains('w-out')) { n.hidden = true; n.classList.remove('w-out'); } }, 180);
  }

  // поле не прыгает (круг 2, DesignQA 11.12 23:4x, «мешает» 2): пока идёт поиск, раздел не короче, чем нужно, чтобы страница
  // доставала до низа окна там, где она сейчас, — находок мало или нет, а прокрутка не упирается в конец и не тянет поле вниз.
  // Запас — min-height раздела (style.css: #t3 — содержимое сверху), считается до того, как группы гаснут; поиск сброшен — запаса нет.
  // Финал 13.12 (Дизайнер, п. 20): запас — только пока он держит поле при текущей прокрутке. Не прокручено — запаса нет: подвал
  // поднимается к панели. Прокручено — запас ровно до низа окна (как было), а когда листают вверх и панель «ничего» (конец найденного)
  // уходит ниже окна — запас снимается (всё, что от этого сдвинется, — ниже окна, поле на месте): долистав потом вниз, под панелью пусто
  // уже не будет (было: 1920 × 1200 — 450–500 px пустого до самого сброса поиска).
  function hold() {
    var y = window.pageYOffset, r = sec.getBoundingClientRect();
    if (y <= 0) { sec.style.minHeight = ''; return; }
    var below = document.body.getBoundingClientRect().bottom - r.bottom;   // от низа раздела до конца страницы
    var need = Math.ceil(y + document.documentElement.clientHeight - below - (r.top + y));
    sec.style.minHeight = need > 0 ? need + 'px' : '';
  }
  var before = null;                                // какие группы были раскрыты до поиска
  function apply() {
    var raw = inp.value.trim(), q = fold(raw).trim(), words = q ? q.split(' ').filter(Boolean) : [];
    var on = q.length >= 2;
    if (on) hold();
    field.classList.toggle('has', !!inp.value);
    x.tabIndex = inp.value ? 0 : -1;
    unmark();
    if (!on) {
      sec.classList.remove('w-search');
      rows.forEach(function (r) { r.tr.classList.remove('w-off'); });
      groups.forEach(function (d) { if (d.classList.contains('w-off')) { d.classList.remove('w-off'); appear(d); }
        var n = d.querySelector('.wg-n'); if (n) n.textContent = d._n; d.classList.remove('w-hit'); });
      if (before) { groups.forEach(function (d, i) { d.open = before[i]; }); before = null; }
      vanish(none); live.textContent = '';
      sec.style.minHeight = '';                      // поиск сброшен — запаса нет (группы уже на месте)
      return;
    }
    if (!before) before = groups.map(function (d) { return d.open; });
    sec.classList.add('w-search');
    var total = 0;
    groups.forEach(function (d) {
      var hit = 0;
      d._rows.forEach(function (r) {
        var ok = words.every(function (w) { return spans(r.text, w).length > 0; });
        if (ok) { hit++; if (r.tr.classList.contains('w-off')) { r.tr.classList.remove('w-off'); appear(r.tr); } marks(r.tr, words); }
        else r.tr.classList.add('w-off');
      });
      total += hit;
      var n = d.querySelector('.wg-n'); if (n) n.textContent = hit ? hit + ' / ' + d._n : d._n;
      d.classList.toggle('w-hit', !!hit);
      if (hit) { if (d.classList.contains('w-off')) { d.classList.remove('w-off'); appear(d); } d.open = true; }
      else d.classList.add('w-off');
    });
    live.textContent = T.found(total);
    if (total) { vanish(none); return; }
    noneTx.textContent = '';
    var a1 = el('a', null, '«' + (document.querySelector('#t1 h2') || {}).textContent + '»'); a1.href = '#t1';
    if (LANG === 'en') a1.textContent = '“' + document.querySelector('#t1 h2').textContent + '”';
    var a2 = el('a', null, T.ask); a2.href = '#agent';
    T.none(raw, a1, a2).forEach(function (p) { noneTx.appendChild(typeof p === 'string' ? document.createTextNode(p) : p); });
    if (none.hidden || none.classList.contains('w-out')) { none.hidden = false; appear(none); }
  }
  function clear(focus) { inp.value = ''; apply(); if (focus) inp.focus(); }
  window.addEventListener('scroll', function () {        // п. 20: запас снимается, как только его не видно (см. hold)
    if (!sec.style.minHeight) return;
    var end = 0;
    [].forEach.call(sec.children, function (c) { if (c.getClientRects().length) end = Math.max(end, c.getBoundingClientRect().bottom); });
    if (end > document.documentElement.clientHeight) sec.style.minHeight = '';
  }, { passive: true });
  inp.addEventListener('input', apply);
  inp.addEventListener('keydown', function (e) { if (e.key === 'Escape' && inp.value) { e.preventDefault(); clear(true); } });
  x.addEventListener('click', function () { clear(true); });
  resetBtn.addEventListener('click', function () { clear(true); });
  // «спроси агента» — к кнопке «Написать ИИ-агенту» внизу страницы, она подсвечивается (site.js: #agent → .flash), фокус — на ней
  none.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#agent"]'); if (!a) return;
    setTimeout(function () { var b = document.getElementById('agent-btn'); if (b) b.focus({ preventScroll: true }); }, 400);
  });
})();
