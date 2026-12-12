/* «Настройки» и «Написать ИИ-агенту» (задание 3, п. 9–10, его слово 06.12 05:4x) — вид; проверка личных кодов — договор window.DAMe.
   Главная (index.html) — внизу раскрывающиеся «Настройки» (<details id="settings">): поле своего кода → его настройки бота (тон, мат,
   подъёбки, стикеры, голосовые — только тем, кому их шлют, уведомления); «Сохранить» — WhatsApp агенту с готовым текстом (сервера нет:
   человек сам жмёт «Отправить»). Каждая страница (главная, Табло, правила — его слово 06.12 08:0x: «должна быть на всех страницах») — кнопка «Написать ИИ-агенту» (#agent-btn): с кодом — чат агента, без кода —
   к «Настройкам» на главной (index.html#settings: site.js раскрывает и прокручивает, здесь — курсор в поле кода).
   Договор window.DAMe (на сайте — me.js, подключён перед этим файлом; в макете — maket.js с проверочными кодами):
     init()       → Promise: запомненный код проверить
     status()     → 'off' (DAMe нет — поля нет, кнопка ведёт к «Настройкам») | 'locked' | 'open'
     me()         → { id, name: {ru, en, ps}, number: 'цифры', voice: true | false, prefs } | null
                    prefs = { tone: 'calm' | 'harsh', swear: 0 | 1, tease: 0–2, stickers: 0–3, stickerLevel: 0–3, voice: 0–3,
                              voiceLevel: 0–3, notify: ['claim', …] }
                    stickers/voice — частота (0 выкл … 3 часто); *Level — «цензура» (его слово 06.12 18:1x): 0 чистые, 1 дерзкие,
                    2 грязные, 3 самые жёсткие; строка уровня видна, только когда частота не «выкл»; у кого голосовых нет —
                    строки «Цензура голосовых» нет совсем. Нет *Level в prefs (старый макет) — 0.
     unlock(код)  → Promise<true | false>: верно — код запомнен, me() — его
     forget()     — забыть код
     tag(prefs)   → метка для бота последней строкой письма «Сохранить» («⚙ DA v1 …», me.js); нет tag — письмо без метки
   Статус агента на кнопке (добавка к п. 9, его слова 06.12 06:0x) — иконкой, без текста: маскот в очках — онлайн, спит — офлайн;
   читалке — aria-label «Агент онлайн / Агент спит». Откуда статус — логика Research (сервера нет); вид берёт его так:
     window.DAAgentStatus = 'online' | 'asleep' до загрузки settings.js, или в любой момент
     document.dispatchEvent(new CustomEvent('da-agent-status', { detail: 'online' | 'asleep' })); нет статуса — «онлайн». */
(function () {
  'use strict';
  var MAIN = document.querySelector('[data-lang]');
  var LANG = (MAIN && MAIN.getAttribute('data-lang')) || 'ru';
  var NK = ['claim', 'soon', 'fine', 'week', 'minus', 'dispute'];
  var L = {
    ru: {
      lead: 'У каждого жильца свой код\u00a0— его даёт Денис. С\u00a0кодом здесь твои настройки бота, а\u00a0кнопка «Написать ИИ\u2011агенту»\u00a0— она на\u00a0каждой странице\u00a0— открывает его чат.',
      code: 'Твой код', go: 'Ввести', wait: 'Проверяю…', bad: 'Код не\u00a0подошёл\u00a0— проверь и\u00a0набери ещё раз',
      you: function (n) { return '✓ Ты\u00a0— ' + n; }, forget: 'забыть код',
      rows: { tone: 'Тон бота', swear: 'Мат', tease: 'Подъёбки', stickers: 'Стикеры', stickerLevel: 'Цензура стикеров',
              voice: 'Голосовые', voiceLevel: 'Цензура голосовых' },
      opts: { tone: { calm: 'спокойный', harsh: 'агрессивный' }, swear: ['нет', 'да'], tease: ['нет', 'иногда', 'часто'],
              lvl: ['выкл', 'редко', 'иногда', 'часто'], cens: ['чистые', 'дерзкие', 'грязные', 'жёсткие'] },
      voiceNo: 'агент шлёт их только Денису и\u00a0Никите',
      nh: 'Уведомления в личку', nsub: 'что присылать',
      nk: { claim: 'претензия или\u00a0предупреждение против меня', soon: 'срок по\u00a0претензии скоро', fine: 'мне начислен штраф', week: 'моя неделя уборки кончается, а\u00a0я не\u00a0сдал', minus: 'минус вот-вот станет платным', dispute: 'ответ по\u00a0моему спору' },
      yes: 'да', no: 'нет',
      save: 'Сохранить\u00a0— отправить агенту', clean: 'Так сейчас у\u00a0агента', dirty: 'Изменено\u00a0— не\u00a0отправлено',
      sent: 'Нажми «Отправить» в\u00a0WhatsApp\u00a0— агент применит',
      wa: function (n, lines) { return 'Мои настройки бота (' + n + '): ' + lines.join('; ') + '.'; }, nwa: 'уведомления: ',
      online: 'Агент онлайн', asleep: 'Агент спит',
      agentLocked: 'Нужен твой код\u00a0— введи его в\u00a0«Настройках» внизу главной',
      agentOpen: 'Откроется его чат в\u00a0WhatsApp\u00a0— опиши, что хочешь: оспорить, спросить, поменять'
    },
    en: {
      lead: 'Each housemate has their own code\u00a0— Denis gives it out. With your code you see your agent settings here, and “Message the AI agent”\u00a0— on every page\u00a0— opens its chat.',
      code: 'Your code', go: 'Enter', wait: 'Checking…', bad: 'That code didn’t work\u00a0— check it and type it again',
      you: function (n) { return '✓ You are ' + n; }, forget: 'forget code',
      rows: { tone: 'Agent’s tone', swear: 'Swearing', tease: 'Teasing', stickers: 'Stickers', stickerLevel: 'Sticker content',
              voice: 'Voice messages', voiceLevel: 'Voice content' },
      opts: { tone: { calm: 'calm', harsh: 'aggressive' }, swear: ['no', 'yes'], tease: ['none', 'sometimes', 'often'],
              lvl: ['off', 'rarely', 'sometimes', 'often'], cens: ['clean', 'cheeky', 'dirty', 'hardcore'] },
      voiceNo: 'the agent sends them only to Denis and Nikita',
      nh: 'Private notifications', nsub: 'what to send',
      nk: { claim: 'a complaint or warning against me', soon: 'a complaint deadline is near', fine: 'I got a fine', week: 'my cleaning week ends and I haven\u2019t handed it in', minus: 'my negative balance is about to cost money', dispute: 'an answer to my dispute' },
      yes: 'yes', no: 'no',
      save: 'Save\u00a0— send to the agent', clean: 'This is what the agent has now', dirty: 'Changed\u00a0— not sent',
      sent: 'Tap “Send” in WhatsApp\u00a0— the agent will apply it',
      wa: function (n, lines) { return 'My agent settings (' + n + '): ' + lines.join('; ') + '.'; }, nwa: 'notifications: ',
      online: 'Agent online', asleep: 'Agent asleep',
      agentLocked: 'Needs your code\u00a0— enter it in “Settings” at the bottom of Home',
      agentOpen: 'Opens the agent’s WhatsApp chat\u00a0— say what you want: dispute, ask, change something'
    },
    ps: {   // черновик — проверить обратным переводом (Research)
      lead: 'هر اوسېدونکی خپل کوډ لري\u00a0— دېنیس یې ورکوي. له کوډ سره دلته د بوټ خپل تنظیمات وینئ، او په هره پاڼه کې د «ای‌آی اجنټ ته ولیکئ» تڼۍ د هغه چټ خلاصوي.',
      code: 'ستاسو کوډ', go: 'تایید', wait: 'کتل کېږي…', bad: 'کوډ سم نه دی\u00a0— وګورئ او بیا یې ولیکئ',
      you: function (n) { return '✓ تاسو\u00a0— ' + n; }, forget: 'کوډ هېر کړئ',
      rows: { tone: 'د بوټ لهجه', swear: 'کنځل', tease: 'ټوکې', stickers: 'سټیکرونه', stickerLevel: 'د سټیکرونو کچه',
              voice: 'غږیز پیغامونه', voiceLevel: 'د غږیزو پیغامونو کچه' },
      opts: { tone: { calm: 'ارام', harsh: 'تند' }, swear: ['نه', 'هو'], tease: ['نه', 'کله ناکله', 'ډېر'],
              lvl: ['بند', 'لږ', 'کله ناکله', 'ډېر'], cens: ['پاک', 'شوخ', 'چټل', 'ډېر سخت'] },   // cens и *Level — черновик 06.12, носителем не проверен
      voiceNo: 'اجنټ یې یوازې دېنیس او نیکیتا ته لېږي',
      nh: 'شخصي خبرتیاوې', nsub: 'څه ولېږل شي',
      nk: { claim: 'زما پر ضد شکایت یا خبرداری', soon: 'د شکایت موده نږدې ده', fine: 'ماته جریمه ولګېده', week: 'زما د پاکولو اونۍ پای ته رسېږي او ما لا نه دي سپارلي', minus: 'منفي بیلانس مې ژر پیسې غواړي', dispute: 'زما د اعتراض ځواب' },
      yes: 'هو', no: 'نه',
      save: 'خوندي کړئ\u00a0— اجنټ ته ولېږئ', clean: 'اوس اجنټ همدا لري', dirty: 'بدل شوی\u00a0— نه دی لېږل شوی',
      sent: 'په واټساپ کې «ولېږئ» کېکاږئ\u00a0— اجنټ به یې پلي کړي',
      wa: function (n, lines) { return 'د بوټ زما تنظیمات (' + n + '): ' + lines.join('؛ ') + '.'; }, nwa: 'خبرتیاوې: ',
      online: 'اجنټ آنلاین دی', asleep: 'اجنټ ویده دی',
      agentLocked: 'ستاسو کوډ پکار دی\u00a0— د کور پاڼې لاندې په «تنظیمات» کې یې ولیکئ',
      agentOpen: 'په واټساپ کې یې چټ خلاصېږي\u00a0— ولیکئ چې څه غواړئ: اعتراض، پوښتنه، بدلون'
    }
  };
  var T = L[LANG] || L.ru;
  var ME = null;                                                      // window.DAMe — берётся при запуске (maket.js / скрипт Research)
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function nameOf(m) { return m ? (typeof m.name === 'string' ? m.name : (m.name[LANG] || m.name.ru || '')) : ''; }
  function waLink(text, number) { return 'https://wa.me/' + (/^\d{8,15}$/.test(number || '') ? number : '') + (text ? '?text=' + encodeURIComponent(text) : ''); }
  function status() { return ME ? ME.status() : 'off'; }

  // ── Табло: кнопка «Написать ИИ-агенту» ──
  function agentButton() {                          // и весть «код введён / забыт»: board.js перерисует «✎ оспорить» (номер агента)
    try { document.dispatchEvent(new Event('da-me')); } catch (e) {}
    var a = document.getElementById('agent-btn'); if (!a) return;
    var m = status() === 'open' ? ME.me() : null, sub = document.getElementById('agent-sub');
    a.classList.toggle('open', !!m);
    if (m) { a.href = waLink('', m.number); a.target = '_blank'; a.rel = 'noopener'; sub.textContent = T.agentOpen; }
    else { a.href = 'index.html#settings'; a.removeAttribute('target'); a.removeAttribute('rel'); sub.textContent = T.agentLocked; }
  }

  var ASLEEP = window.DAAgentStatus === 'asleep';
  function agentStatus() {                          // смена маскота — затуханием (style.css, .agent.asleep)
    var a = document.getElementById('agent-btn'), pic = document.getElementById('agent-pic'); if (!a || !pic) return;
    a.classList.toggle('asleep', ASLEEP); pic.setAttribute('aria-label', ASLEEP ? T.asleep : T.online);
  }
  document.addEventListener('da-agent-status', function (e) { ASLEEP = e.detail === 'asleep'; agentStatus(); });

  // ── Главная: «Настройки» ──
  var body = document.getElementById('set-body');
  function render(focus) {
    if (!body) return;
    body.textContent = '';
    var st = status(), m = st === 'open' ? ME.me() : null;
    body.classList.toggle('in', !!m);
    if (!m) { body.appendChild(el('p', 'nlead set-lead', T.lead)); if (st !== 'off') body.appendChild(codeForm(focus)); return; }
    // 12.12 «на потом» п. 18: без «·» перед «забыть код» — при переносе точка висела в конце строки; капсула кнопки и так отдельна
    var ok = el('div', 'nkey ok'); ok.appendChild(el('span', 'nkey-you', T.you(nameOf(m))));
    var fg = el('button', 'nkey-forget', T.forget); fg.type = 'button';
    fg.addEventListener('click', function () { ME.forget(); render(true); agentButton(); });
    ok.appendChild(fg); body.appendChild(ok);
    prefsForm(m);
  }
  function codeForm(focus) {
    var f = el('form', 'nkey');
    var lab = el('label', null, T.code + ' ');
    var inp = el('input'); inp.type = 'text'; inp.id = 'set-code'; inp.autocomplete = 'off'; inp.spellcheck = false;
    inp.setAttribute('autocapitalize', 'none'); inp.setAttribute('autocorrect', 'off'); inp.setAttribute('enterkeyhint', 'done');
    lab.appendChild(inp); f.appendChild(lab);
    var go = el('button', 'btn', T.go); go.type = 'submit'; f.appendChild(go);
    var msg = el('span', 'nkey-msg'); msg.setAttribute('role', 'status'); f.appendChild(msg);
    f.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!inp.value.trim() || go.disabled) return;
      go.disabled = true; msg.className = 'nkey-msg'; msg.textContent = T.wait;
      ME.unlock(inp.value).then(function (ok) {
        go.disabled = false;
        if (ok) { render(); agentButton(); return; }
        msg.className = 'nkey-msg bad'; msg.textContent = T.bad; inp.select();
      });
    });
    if (focus) setTimeout(function () { inp.focus({ preventScroll: true }); }, 0);
    return f;
  }
  function seg(key, opts, cur, onChange) {          // капсула выбора — как переключатель языка; варианты — радиокнопки
    var g = el('div', 'seg'); g.setAttribute('role', 'radiogroup');
    opts.forEach(function (o) {
      var l = el('label'), r = el('input'); r.type = 'radio'; r.name = 'set-' + key; r.value = String(o.v); r.checked = String(o.v) === String(cur);
      r.addEventListener('change', function () { onChange(o.v); });
      l.appendChild(r); l.appendChild(el('span', null, o.t)); g.appendChild(l);
    });
    return g;
  }
  function prefsForm(m) {
    var base = JSON.parse(JSON.stringify(m.prefs)), cur = JSON.parse(JSON.stringify(m.prefs));
    [base, cur].forEach(function (p) {               // уровень «цензуры» 0–3; нет его (старый макет) — 0
      ['stickerLevel', 'voiceLevel'].forEach(function (k) { p[k] = Math.min(3, Math.max(0, parseInt(p[k], 10) || 0)); });
    });
    var OF = { stickerLevel: 'stickers', voiceLevel: 'voice' };   // строка уровня → её частота: при «выкл» строки не видно
    function shown(k) { return !OF[k] || +cur[OF[k]] > 0; }
    var list = el('div', 'set-list'), rows = {};
    function lvl(arr) { return arr.map(function (t, i) { return { v: i, t: t }; }); }
    var spec = [
      ['tone', [{ v: 'calm', t: T.opts.tone.calm }, { v: 'harsh', t: T.opts.tone.harsh }]],
      ['swear', lvl(T.opts.swear)], ['tease', lvl(T.opts.tease)], ['stickers', lvl(T.opts.lvl)], ['stickerLevel', lvl(T.opts.cens)],
      ['voice', lvl(T.opts.lvl)], ['voiceLevel', lvl(T.opts.cens)]
    ];
    spec.forEach(function (s) {
      var k = s[0];
      if (k === 'voiceLevel' && !m.voice) return;   // голосовых нет — и строки их цензуры нет
      var row = el('div', 'set-row'); rows[k] = row;
      row.appendChild(el('span', 'set-name', T.rows[k]));
      if (k === 'voice' && !m.voice) { row.classList.add('na'); row.appendChild(el('span', 'set-na', T.voiceNo)); }
      else row.appendChild(seg(k, s[1], cur[k], function (v) { cur[k] = v; upd(); }));
      list.appendChild(row);
    });
    body.appendChild(list);
    var nh = el('div', 'set-sub'); nh.appendChild(el('b', null, T.nh)); nh.appendChild(el('span', null, T.nsub)); body.appendChild(nh);
    var nl = el('div', 'nlist set-nlist'), boxes = {};
    NK.forEach(function (k) {
      var l = el('label', 'nopt'), cb = el('input'); cb.type = 'checkbox'; cb.checked = cur.notify.indexOf(k) >= 0; boxes[k] = cb;
      cb.addEventListener('change', function () { cur.notify = NK.filter(function (x) { return boxes[x].checked; }); upd(); });
      l.appendChild(cb); l.appendChild(document.createTextNode(' ' + T.nk[k])); nl.appendChild(l);
    });
    body.appendChild(nl);
    var foot = el('div', 'set-save');
    var go = el('a', 'btn nsend', T.save); go.target = '_blank'; go.rel = 'noopener';
    var state = el('span', 'set-state'); state.setAttribute('role', 'status');
    foot.appendChild(go); foot.appendChild(state); body.appendChild(foot);
    var sent = false;
    function text() {
      var o = T.opts, lines = [
        T.rows.tone.toLowerCase() + ' — ' + o.tone[cur.tone], T.rows.swear.toLowerCase() + ' — ' + o.swear[cur.swear],
        T.rows.tease.toLowerCase() + ' — ' + o.tease[cur.tease], T.rows.stickers.toLowerCase() + ' — ' + o.lvl[cur.stickers]];
      if (shown('stickerLevel')) lines.push(T.rows.stickerLevel.toLowerCase() + ' — ' + o.cens[cur.stickerLevel]);
      if (m.voice) lines.push(T.rows.voice.toLowerCase() + ' — ' + o.lvl[cur.voice]);
      if (m.voice && shown('voiceLevel')) lines.push(T.rows.voiceLevel.toLowerCase() + ' — ' + o.cens[cur.voiceLevel]);
      lines.push(T.nwa + NK.map(function (k) { return T.nk[k] + ' — ' + (cur.notify.indexOf(k) >= 0 ? T.yes : T.no); }).join(', '));
      var tag = ME.tag ? ME.tag(cur) : '';           // последней строкой — метка для бота (me.js; договор с ботом)
      return T.wa(nameOf(m), lines) + (tag ? '\n\n' + tag : '');
    }
    function upd() {
      var dirty = false;
      Object.keys(rows).forEach(function (k) {         // скрытый уровень (частота «выкл») в метку не идёт — и изменением не считается
        var on = shown(k), c = on && String(cur[k]) !== String(base[k]);
        rows[k].style.display = on ? '' : 'none'; rows[k].classList.toggle('chg', c); dirty = dirty || c;
      });
      NK.forEach(function (k) { var c = (cur.notify.indexOf(k) >= 0) !== (base.notify.indexOf(k) >= 0); boxes[k].parentNode.classList.toggle('chg', c); dirty = dirty || c; });
      if (dirty) sent = false;
      foot.classList.toggle('dirty', dirty);
      state.className = 'set-state' + (dirty ? ' dirty' : sent ? ' sent' : '');
      state.textContent = dirty ? T.dirty : sent ? T.sent : T.clean;
      go.href = waLink(text(), m.number);
    }
    go.addEventListener('click', function () {        // ушло в WhatsApp: отправит ли человек — сайт не знает; выбранное — новая точка отсчёта
      base = JSON.parse(JSON.stringify(cur)); sent = true; upd();
    });
    upd();
  }

  function start() {
    ME = window.DAMe || null;
    agentStatus();
    var after = function () { render(); agentButton(); if (location.hash === '#settings') focusCode(); };
    if (ME && ME.init) ME.init().then(after, after); else after();
    window.addEventListener('hashchange', function () { if (location.hash === '#settings') focusCode(); });
  }
  function focusCode() {                             // пришёл с Табло без кода: «Настройки» раскрыты (site.js), курсор — в поле
    var d = document.getElementById('settings'); if (!d) return;
    d.open = true;
    var inp = document.getElementById('set-code');
    d.scrollIntoView({ block: inp ? 'center' : 'start' });
    // курсор — после раскрытия: пока содержимое <details> скрыто (content-visibility), фокус не встаёт
    if (inp) requestAnimationFrame(function () { setTimeout(function () { inp.focus({ preventScroll: true }); }, 30); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
