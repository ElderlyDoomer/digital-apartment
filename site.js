// Общий скрипт сайта на трёх языках (ru, en, ps): главная (кто убирает + календарь),
// ссылки на пункты правил (текст пункта поверх страницы), переход к пункту по адресу вида rules.html#r2-4.
// Язык и путь к общим файлам берутся из <main data-lang="…" data-root="…">.
(function () {
  'use strict';

  var MAIN = document.querySelector('[data-lang]');
  var LANG = (MAIN && MAIN.getAttribute('data-lang')) || 'ru';
  var ROOT = (MAIN && MAIN.getAttribute('data-root')) || '';

  var T = {
    ru: {
      thisWeek: 'Эта неделя', nextWeek: 'Следующая неделя', week: 'неделя', A: 'А', B: 'Б',
      zones: { k: 'Кухня', t: 'Туалет', b: 'Ванная', c: 'Коридор' },
      done: 'сдано', notDone: 'не сдано', ahead: 'впереди', noMark: 'нет отметки', cleaning: 'Уборка: ', sun: 'вс', mon: 'пн',
      months: ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'],
      dows: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'], dowShort: ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'],
      rule: 'Пункт', close: 'Закрыть', open: 'Открыть в правилах →',
      fail: 'Не удалось загрузить график.', nowLabel: 'сейчас',
      cleaningNow: function (d) { return 'идёт уборка, до пн ' + d + ' 23:59'; },
      nextCleaning: function (d) { return 'уборка с вс ' + d + ' 00:01'; },
      warn: 'оспаривается', confirm: 'ждёт подтверждения',
      redone: function (d, n) { return 'переубрано' + (d ? ' ' + d : '') + ' — ждём «убрано» от ' + n; },
      voided: 'не засчитано', sep: ', ', doneAt: function (d) { return 'сдано ' + d; }, redoneAt: function (d) { return 'переубрано ' + d; }
    },
    en: {
      thisWeek: 'This week', nextWeek: 'Next week', week: 'week', A: 'A', B: 'B',
      zones: { k: 'Kitchen', t: 'Toilet', b: 'Bathroom', c: 'Hallway' },
      done: 'done', notDone: 'not done', ahead: 'ahead', noMark: 'no mark', cleaning: 'Cleaning: ', sun: 'Sun', mon: 'Mon',
      months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      dows: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], dowShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      rule: 'Rule', close: 'Close', open: 'Open in the rules →',
      fail: 'Could not load the schedule.', nowLabel: 'now',
      cleaningNow: function (d) { return 'cleaning time, until Mon ' + d + ' 23:59'; },
      nextCleaning: function (d) { return 'next cleaning from Sun ' + d + ' 00:01'; },
      warn: 'disputed', confirm: 'waiting for confirmation',
      redone: function (d, n) { return 'cleaned again' + (d ? ' ' + d : '') + ' — waiting for “it\'s clean” from ' + n; },
      voided: 'not counted', sep: ', ', doneAt: function (d) { return 'done ' + d; }, redoneAt: function (d) { return 'cleaned again ' + d; }
    },
    ps: {
      thisWeek: 'دا اونۍ', nextWeek: 'راتلونکې اونۍ', week: 'اونۍ', A: 'الف', B: 'ب',
      zones: { k: 'پخلنځی', t: 'تشناب', b: 'حمام', c: 'دهلېز' },
      done: 'سپارل شوی', notDone: 'نه دی سپارل شوی', ahead: 'راتلونکې', noMark: 'نښه نشته', cleaning: 'پاکول: ', sun: 'یکشنبه', mon: 'دوشنبه',
      months: ['جنوري', 'فبروري', 'مارچ', 'اپرېل', 'می', 'جون', 'جولای', 'اګست', 'سپتمبر', 'اکتوبر', 'نومبر', 'دسمبر'],
      dows: ['یکشنبه', 'دوشنبه', 'درېشنبه', 'څلورشنبه', 'پنځشنبه', 'جمعه', 'شنبه'], dowShort: ['یکشنبه', 'دوشنبه', 'درېشنبه', 'څلورشنبه', 'پنځشنبه', 'جمعه', 'شنبه'],
      rule: 'بند', close: 'بندول', open: 'په مقرراتو کې یې پرانیزئ ←',
      fail: 'مهال‌وېش پرانیستل نه شو.', nowLabel: 'اوس',
      cleaningNow: function (d) { return 'د پاکولو وخت دی، تر دوشنبې ' + d + ' 23:59 پورې'; },
      nextCleaning: function (d) { return 'پاکول له یکشنبې ' + d + ' 00:01 پیلېږي'; },
      warn: 'اعتراض شوی', confirm: 'تایید ته انتظار',
      redone: function (d, n) { return 'بیا پاک شوی' + (d ? ' ' + d : '') + ' — له ' + n + ' څخه «پاک دی» ته انتظار'; },
      voided: 'نه دی شمېرل شوی', sep: '، ', doneAt: function (d) { return 'سپارل شوی ' + d; }, redoneAt: function (d) { return 'بیا پاک شوی ' + d; }
    }
  }[LANG] || null;
  var S = T || null;

  function fullDate(d) { return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear(); }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function parseIso(s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function sundayOf(d) { return addDays(new Date(d.getFullYear(), d.getMonth(), d.getDate()), -d.getDay()); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  function nameOf(data, id) {
    var p = (data.people || []).filter(function (x) { return x.id === id; })[0];
    if (!p) return id || '—';
    return (p.name && (p.name[LANG] || p.name.ru)) || id;
  }

  // Круг из нескольких недель (сейчас 4): каждую неделю каждый сдвигается на зону против часовой стрелки
  function weekInfo(data, sun) {
    var sch = data.schedule, n = sch.weeks.length;
    var i = ((Math.round((sun - parseIso(sch.refSunday)) / 864e5 / 7) % n) + n) % n;
    return { label: String(i + 1), start: sun, end: addDays(sun, 6), mon: addDays(sun, 1), who: sch.weeks[i] };
  }

  // ---------- Главная: кто убирает ----------
  var ZONES = [{ key: 'k', cls: 'z-k' }, { key: 't', cls: 'z-t' }, { key: 'b', cls: 'z-b' }, { key: 'c', cls: 'z-c' }];

  // «2026-12-14T15:00:00» → «14.12 15:00»
  function shortDue(s) { s = String(s || ''); return s.slice(8, 10) + '.' + s.slice(5, 7) + ' ' + s.slice(11, 16); }
  // «2026-12-13T11:00:00» → «вс 13.12 11:00» (день недели — по дате); не дата со временем — пусто
  function atText(s) {
    s = String(s || '');
    if (!/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d/.test(s)) return '';
    return S.dowShort[parseIso(s.slice(0, 10)).getDay()] + ' ' + shortDue(s);
  }

  // statuses — data.cleaning[неделя], warns — data.cleaningWarn[неделя], ats — data.cleaningAt[неделя] (нет — null)
  function panel(data, title, w, statuses, isNow, warns, ats) {
    var p = el('div', 'wkp' + (isNow ? ' now' : ''));
    var t = el('div', 'wkp-title');
    t.appendChild(el('strong', null, title));
    t.appendChild(el('span', null, fullDate(w.start) + ' – ' + fullDate(w.end)));
    p.appendChild(t);
    var plan = el('div', 'plan');
    ZONES.forEach(function (z) {
      // нет записи за неделю — серый «нет отметки»; запись есть — зелёный «сдано» или красный «не сдано»
      var mark = statuses ? statuses[z.key] : undefined; // true — сдано, false — не сдано, нет ключа — нет отметки
      // жалоба на сданную уборку (data.cleaningWarn, простая схема 12.12, п. 2.7): redo — переубрал, ждём «убрано»
      // жалобщика — жёлтая «ждёт подтверждения»; void (без redo) — две жалобы, «убрал» не засчитан (ложь, п. 4.5) —
      // красная, даже если cleaning ещё true; иначе одна жалоба — жёлтая «оспаривается»: только пометка, без срока и штрафа
      var wn = isNow && warns ? warns[z.key] : null;
      var at = isNow && ats ? ats[z.key] : null;
      var st = !isNow ? 'fut' : wn && wn.redo ? 'confirm' : wn && wn.void ? 'void' : wn ? 'warn'
        : mark === true ? 'ok' : mark === false ? 'bad' : 'none';
      var box = el('div', 'zone ' + z.cls + (st === 'ok' || st === 'bad' || st === 'warn' ? ' ' + st
        : st === 'confirm' ? ' warn' : st === 'void' ? ' bad' : ''));
      box.appendChild(el('b', null, S.zones[z.key]));
      box.appendChild(el('span', 'who', nameOf(data, w.who[z.key])));
      box.appendChild(el('span', 'st', st === 'warn' ? S.warn : st === 'confirm' ? S.confirm : st === 'void' ? S.voided
        : st === 'ok' ? S.done : st === 'bad' ? S.notDone : st === 'none' ? S.noMark : S.ahead));
      // когда сдано (data.cleaningAt: t — время сообщения «убрал» или фото; fix — когда переубрано после жалобы)
      if ((st === 'ok' || st === 'warn') && at) {
        var fx = atText(at.fix), tt = atText(at.t);
        if (fx || tt) box.appendChild(el('span', 'at', fx ? S.redoneAt(fx) : S.doneAt(tt)));
      }
      if (wn) {
        // кто пожаловался: первый и второй (second — вторая жалоба: ложь); переубрал — когда и от кого ждём «убрано»
        var names = nameOf(data, wn.from) + (wn.second && wn.second.from ? S.sep + nameOf(data, wn.second.from) : '');
        var why = wn.why || (wn.second && wn.second.why) || '';
        var head = st === 'confirm' ? S.redone(wn.redo.t ? shortDue(wn.redo.t) : '', names) : names + (why ? ': ' + why : '');
        var line = el('span', 'wn', head);
        line.title = head;
        box.appendChild(line);
      }
      plan.appendChild(box);
    });
    plan.appendChild(el('div', 'plan-mid', S.week + ' ' + w.label));
    p.appendChild(plan);
    var due = el('div', 'wkp-due');
    due.appendChild(document.createTextNode(S.cleaning));
    due.appendChild(el('b', null, S.sun + ' ' + fullDate(w.start) + ' 00:01 – ' + S.mon + ' ' + fullDate(w.mon) + ' 23:59'));
    p.appendChild(due);
    return p;
  }

  function renderWeeks(data, cleaning) {
    var box = document.getElementById('weeks');
    if (!box) return;
    var sun = sundayOf(new Date());
    var warns = data.cleaningWarn || {}, ats = data.cleaningAt || {};
    box.textContent = '';
    box.appendChild(panel(data, S.thisWeek, weekInfo(data, sun), cleaning[iso(sun)], true, warns[iso(sun)], ats[iso(sun)]));
    box.appendChild(panel(data, S.nextWeek, weekInfo(data, addDays(sun, 7)), null, false));
  }

  // ---------- Главная: календарь ----------
  function hhmm(d) { return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  // Окно уборки: воскресенье 00:01 — понедельник 23:59
  function nowText(now) {
    var day = now.getDay(), mins = now.getHours() * 60 + now.getMinutes(), sun = sundayOf(now);
    if ((day === 0 && mins >= 1) || day === 1) return S.nowLabel + ' ' + hhmm(now) + ' · ' + S.cleaningNow(fullDate(addDays(sun, 1)));
    return S.nowLabel + ' ' + hhmm(now) + ' · ' + S.nextCleaning(fullDate(day === 0 ? sun : addDays(sun, 7)));
  }

  function renderCalendar() {
    var box = document.getElementById('cal');
    if (!box) return;
    var today = new Date();
    var first = new Date(today.getFullYear(), today.getMonth(), 1);
    var last = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    var thisSun = iso(sundayOf(today));
    box.textContent = '';
    var head = el('div', 'cal-head');
    head.appendChild(el('strong', null, S.months[today.getMonth()] + ' ' + today.getFullYear()));
    head.appendChild(el('span', 'cal-now', nowText(today)));
    box.appendChild(head);
    var grid = el('div', 'cal-grid');
    S.dows.forEach(function (d) { grid.appendChild(el('div', 'cal-dow', d)); });
    for (var s = sundayOf(first); s <= last; s = addDays(s, 7)) {
      var row = el('div', 'cal-week' + (iso(s) === thisSun ? ' now' : ''));
      for (var i = 0; i < 7; i++) {
        var d = addDays(s, i);
        var cls = 'cal-day';
        if (d.getMonth() !== today.getMonth()) cls += ' other';
        if (i < 2) cls += ' clean';
        if (iso(d) === iso(today)) cls += ' today';
        var cell = el('div', cls, String(d.getDate()));
        if (iso(d) === iso(today)) {
          // черта «сейчас»: где мы внутри сегодняшнего дня (начало дня — у начала клетки)
          var line = el('i', 'nowline');
          // ход черты — между отступами --now-in от краёв клетки (стиль: внутри кольца «сегодня»; нет переменной — от края до края)
          line.style.insetInlineStart = 'calc(var(--now-in, 0px) + (100% - 2 * var(--now-in, 0px)) * ' + ((today.getHours() * 60 + today.getMinutes()) / 1440).toFixed(4) + ')';
          line.title = hhmm(today);
          cell.appendChild(line);
        }
        row.appendChild(cell);
      }
      grid.appendChild(row);
    }
    box.appendChild(grid);
  }

  function startHome() {
    if (!document.getElementById('weeks')) return;
    renderCalendar();
    setInterval(renderCalendar, 60000);
    fetch(ROOT + 'data.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { renderWeeks(d, d.cleaning || {}); })
      .catch(function () { var b = document.getElementById('weeks'); if (b) b.textContent = S.fail; });
  }

  // ---------- Ссылки на пункты ----------
  var back = null, sheet = null, lastFocus = null;
  function currentPage() { return (location.pathname.split('/').pop() || 'index.html'); }
  function close(now) {
    if (!sheet) return;
    var s = sheet, b = back; sheet = back = null;
    document.removeEventListener('keydown', onKey);
    if (lastFocus) lastFocus.focus();
    var quick = now === true || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (quick) { s.remove(); b.remove(); return; }
    s.classList.add('out'); b.classList.add('out');   // уход — в style.css (.sheet.out, .sheet-back.out)
    setTimeout(function () { s.remove(); b.remove(); }, 240);
  }
  function onKey(e) { if (e.key === 'Escape') close(); }
  // лист сменяет лист: высота нового листа едет от высоты прежнего (верх стекла не прыгает); «меньше движения» — сразу
  function resize(s, from) {
    var to = s.getBoundingClientRect().height;
    if (!from || Math.abs(to - from) < 2 || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    s.style.height = from + 'px';
    s.getBoundingClientRect();   // прежняя высота — точка отсчёта (переход включается после: иначе с interpolate-size едет auto → прежняя)
    s.classList.add('resize'); s.style.height = to + 'px';
    var done = function () { s.removeEventListener('transitionend', done); s.classList.remove('resize'); s.style.height = ''; };
    s.addEventListener('transitionend', done); setTimeout(done, 400);
  }
  function reveal(t) {
    var d = t.closest('details');
    while (d) { d.open = true; d = d.parentElement ? d.parentElement.closest('details') : null; }
    // раздел (.sec — цель оглавления, «Коротко» из поиска «Мусора») — началом сразу под шапку (отступ — style.css, --bar-h);
    // пункт правил, кнопка агента — серединой окна, как было (вокруг видно, откуда он, и подсветку)
    t.scrollIntoView({ block: t.classList.contains('sec') ? 'start' : 'center' });
    t.classList.add('flash');
    setTimeout(function () { t.classList.remove('flash'); }, 2400);
  }
  function open(clause, href, samePage) {
    var keep = sheet ? back : null;   // лист сменяет лист: затемнение и прежний фокус остаются
    var fromH = keep ? sheet.getBoundingClientRect().height : 0;   // высота прежнего листа — новый едет от неё
    if (keep) { sheet.remove(); sheet = null; document.removeEventListener('keydown', onKey); }
    else { close(true); lastFocus = document.activeElement; }
    back = keep || el('div', 'sheet-back'); if (!keep) back.addEventListener('click', close);
    sheet = el('div', keep ? 'sheet swap' : 'sheet');
    sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
    var title = clause.getAttribute('data-title') || (S.rule + ' ' + (clause.getAttribute('data-n') || ''));
    sheet.setAttribute('aria-label', title);
    var top = el('div', 'sheet-top');
    top.appendChild(el('strong', null, title));
    var x = el('button', 'btn', S.close); x.type = 'button'; x.addEventListener('click', close);
    top.appendChild(x);
    var body = el('div', 'sheet-body');
    var src = clause.querySelector('.c-body') || clause;
    Array.prototype.forEach.call(src.childNodes, function (n) { body.appendChild(document.importNode(n, true)); });
    if (!samePage) {
      body.querySelectorAll('a.ref').forEach(function (a) {
        var hr = a.getAttribute('href');
        if (hr && hr.charAt(0) === '#') a.setAttribute('href', href.split('#')[0] + hr);
      });
    }
    var go = el('a', 'btn sheet-go', S.open); go.href = href;
    if (samePage) go.addEventListener('click', function (e) { e.preventDefault(); close(); if (location.hash === href) reveal(clause); else location.hash = href; });
    sheet.appendChild(top); sheet.appendChild(body); sheet.appendChild(go);
    if (!keep) document.body.appendChild(back);   // то же затемнение не вставлять заново — его появление началось бы снова
    document.body.appendChild(sheet);
    if (keep) resize(sheet, fromH);
    document.addEventListener('keydown', onKey);
    x.focus();
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a.ref') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var i = href.indexOf('#');
    if (i < 0) return;
    var page = href.slice(0, i), id = href.slice(i + 1);
    var same = !page || page === currentPage();
    e.preventDefault();
    if (same) { var t = document.getElementById(id); if (t) open(t, '#' + id, true); return; }
    fetch(page)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) {
        var t = new DOMParser().parseFromString(html, 'text/html').getElementById(id);
        if (t) open(t, href, false); else location.href = href;
      })
      .catch(function () { location.href = href; });
  });
  function revealHash() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    var t = document.getElementById(id);
    if (t) reveal(t);
  }

  // ---------- Кнопка «Назад» ----------
  // Внутри сайта — как браузерное «назад»; если сайт открыт прямо из чата и назад некуда — на главную своего языка.
  function setupBack() {
    var b = document.getElementById('back');
    if (!b) return;
    var fromSite = false, jumps = 0;
    try { fromSite = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) { fromSite = false; }
    var isHome = /(^|\/)(index\.html)?$/.test(location.pathname);
    function update() { b.hidden = isHome && !fromSite && jumps === 0; }
    window.addEventListener('hashchange', function () { jumps++; update(); });
    b.addEventListener('click', function () {
      if (jumps > 0 || fromSite) history.back();
      else location.href = 'index.html';
    });
    update();
  }

  // ---------- Высота шапки ----------
  // Шапка в 1–3 ряда (зависит от ширины, языка, «← Назад»): её высота — переменная --bar-h у <html> (класс bar-h), по ней
  // style.css ставит отступ разделов при переходе по оглавлению — начало раздела сразу под шапкой. Без скрипта — прежние числа.
  function barHeight() {
    var b = document.querySelector('.bar');
    if (!b) return;
    var set = function () { document.documentElement.style.setProperty('--bar-h', b.offsetHeight + 'px'); };
    set(); document.documentElement.classList.add('bar-h');
    if (window.ResizeObserver) new ResizeObserver(set).observe(b); else window.addEventListener('resize', set);
  }

  // «На потом» п. 22 (12.12, Research): адрес с якорем открыт сразу — браузер сам держит цель у верха окна, пока страница грузится,
  // а шапка за это время вырастает («← Назад», шрифты): пункт правил вставал под шапку на 17–25 px, раздел — на 18,6 (RU 768).
  // После загрузки — ещё раз по своему правилу (пункт — серединой окна, раздел — сразу под шапкой), если человек сам ещё не листал.
  // Только пункты правил и разделы (.clause, .sec): «Настройки» (#settings) и прочее — как было.
  function revealAfterLoad() {
    if (!location.hash) return;
    var moved = false, mark = function () { moved = true; };
    ['wheel', 'touchstart', 'keydown', 'mousedown'].forEach(function (e) { window.addEventListener(e, mark, { once: true, passive: true }); });
    var go = function () {
      setTimeout(function () {
        var id = decodeURIComponent(location.hash.slice(1)), t = id && document.getElementById(id);
        if (moved || !t || !(t.classList.contains('clause') || t.classList.contains('sec'))) return;
        t.scrollIntoView({ block: t.classList.contains('sec') ? 'start' : 'center' });
      }, 60);
    };
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
  }

  // ---------- Финал 13.12 (Дизайнер), 1: таблица на узком — без прокрутки вбок ----------
  // Договор: каждая .table-wrap > table, кроме table.waste («Мусор» — свой вид на телефоне). Колонки сначала ужимаются переносом слов
  // (обычная раскладка таблицы); не влезла — снимается запас ширины у сумм (класс tt-tight: td.money без min-width 7rem); не влезла и так
  // (самая узкая колонка уже своего самого длинного слова) — класс tt-stack: строка — блок, в ячейке «заголовок колонки: значение»
  // (data-th — текст <th> своей колонки; вид — style.css «Финал 13.12»). Порог — замер самой таблицы в браузере (scrollWidth рамки
  // больше clientWidth), не число: другой язык, шрифт, текст — свой порог. Замер заново, когда меняется ширина рамки (окно, поворот,
  // раскрытие «Все нюансы»), догрузился шрифт, board.js перерисовал строки. Без скрипта — как было (листается вбок).
  function fitTables() {
    var tables = [].slice.call(document.querySelectorAll('.table-wrap > table:not(.waste)'));
    if (!tables.length || !window.ResizeObserver) return;
    function label(t) {
      var hs = t.tHead && t.tHead.rows[0] ? [].map.call(t.tHead.rows[0].cells, function (c) { return c.textContent.trim(); }) : [];
      [].forEach.call(t.tBodies, function (b) { [].forEach.call(b.rows, function (r) { [].forEach.call(r.cells, function (c, i) {
        if (hs[i] && c.getAttribute('data-th') !== hs[i]) c.setAttribute('data-th', hs[i]); }); }); });
    }
    function fit(t) {
      var w = t.parentNode, over = function () { return w.scrollWidth > w.clientWidth; };
      if (!w.clientWidth) return;                         // скрыта (нет покупок, свёрнуто) — замер, когда появится
      t.classList.remove('tt-stack', 'tt-tight');
      if (!over()) return;
      t.classList.add('tt-tight');
      if (!over()) return;
      t.classList.remove('tt-tight'); label(t); t.classList.add('tt-stack');
    }
    var ro = new ResizeObserver(function (es) {
      es.forEach(function (e) { var t = e.target.querySelector('table'); if (t && e.contentRect.width !== t._ttw) { t._ttw = e.contentRect.width; fit(t); } });
    });
    tables.forEach(function (t) {
      ro.observe(t.parentNode);
      if (window.MutationObserver) new MutationObserver(function () { fit(t); }).observe(t, { childList: true, subtree: true });
    });
    var again = function () { tables.forEach(fit); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
    window.addEventListener('load', again, { once: true });
  }

  // ---------- Финал 13.12 (Дизайнер), 2: заголовки и подписи кнопок — без одного слова в последней строке ----------
  // Перенос ровными строками (style.css: text-wrap: balance) и неразрывный пробел между двумя последними словами, если оба короткие
  // (до 12 знаков: «Написать ИИ‑агенту», «остаточный мусор», «bulbs, electronics», «AI agent», «забыть код»): последняя строка — не меньше
  // двух слов.
  // Только внутри одной строки текста элемента (подпись-капсула «8.1–8.7» у «Все нюансы» — отдельный блок, её не трогаем);
  // уже неразрывное — как есть. То же для добавленного скриптами потом (settings.js, trash.js, board.js) — следит MutationObserver.
  var GLUE = 'h1, h2, h3, h4, summary, .card-link strong, .agent-tx strong, .map-tx strong, .wg-name, .set-sum b, button, .btn, .back, .toc a, a.src > span:not(.arrow)';
  var SHORT = 12;
  function glue(el) {
    var inline = function (n) { for (var p = n.parentNode; p && p !== el; p = p.parentNode) { var d = getComputedStyle(p).display; if (d !== 'inline' && d !== 'contents') return false; } return true; };
    var tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = tw.nextNode())) if (inline(n)) nodes.push(n);
    var s = nodes.map(function (x) { return x.nodeValue; }).join(''), m = /(\S+)([ \u00a0]+)(\S+)\s*$/.exec(s);
    if (!m || m[2].indexOf('\u00a0') >= 0 || m[1].length > SHORT || m[3].length > SHORT) return;
    var at = m.index + m[1].length;                       // первый пробел между словами — в каком узле
    for (var i = 0; i < nodes.length; i++) {
      var v = nodes[i].nodeValue;
      if (at < v.length) { nodes[i].nodeValue = v.slice(0, at) + '\u00a0' + v.slice(at + 1).replace(/^ +/, ''); return; }
      at -= v.length;
    }
  }
  function glueAll(root) {
    if (root.nodeType !== 1) return;
    var list = [].slice.call(root.querySelectorAll(GLUE));
    if (root.matches(GLUE)) list.unshift(root);
    list.forEach(function (el) { if (!list.some(function (o) { return o !== el && el.contains(o); })) glue(el); });   // самый внутренний
  }
  function startGlue() {
    glueAll(document.body);
    if (!window.MutationObserver) return;
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        var t = m.target.nodeType === 1 ? m.target : m.target.parentNode, h = t && t.closest && t.closest(GLUE);
        if (h) glueAll(h);
        [].forEach.call(m.addedNodes, function (a) { if (a.nodeType === 1) glueAll(a); });
      });
    }).observe(document.body, { childList: true, subtree: true });
  }

  function start() { if (!S) return; barHeight(); setupBack(); startHome(); revealHash(); revealAfterLoad(); window.addEventListener('hashchange', revealHash); fitTables(); startGlue(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
