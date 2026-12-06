// Табло на трёх языках: баланс каждого жильца, журнал (общий и по человеку), касса со списком покупок.
// Правила (раздел 6): старт 5 €, 1-го числа +1 € бонусом (бонусами выше 5 € не поднимается),
// штрафы списываются, пополнения добавляются; минус — пополнить до нуля за 7 суток.
// Отменённые и оспариваемые записи видны в журнале, но в баланс и кассу не идут (как в учётчике, rules.balances);
// оспариваемое — жёлтым: плашка, участок на полосе баланса, строка в цифрах карточки (его слово 04.12 22:2x).
// Претензии с таймером — открытые (open) и подтверждённые (confirmed).
(function () {
  'use strict';

  var cents = function (x) { return Math.round(Number(x) * 100); };
  function key(e) { return e.date + ' ' + (e.time || '00:00'); }
  function addDays(iso, n) { var p = iso.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10); }
  var FINE = { fine: 1, microwave: 1 };
  function counted(e) { return e.status !== 'cancelled' && e.status !== 'disputed'; }

  // 1-е числа месяцев с даты начала бонусов по сегодня
  function monthStarts(fromISO, todayISO) {
    var out = [];
    if (!fromISO) return out;
    var p = fromISO.split('-').map(Number), y = p[0], m = p[1];
    if (p[2] !== 1) { m += 1; if (m > 12) { m = 1; y += 1; } }
    for (;;) {
      var d = y + '-' + String(m).padStart(2, '0') + '-01';
      if (d > todayISO) break;
      out.push(d);
      m += 1; if (m > 12) { m = 1; y += 1; }
    }
    return out;
  }
  function order(a, b) {
    var ka = key(a) + (a.type === 'bonus' ? '0' : '1'), kb = key(b) + (b.type === 'bonus' ? '0' : '1');
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  }

  function computeBoard(data, todayISO) {
    var start = cents(data.start == null ? 5 : data.start);
    var all = (data.entries || []).slice();
    var events = all.filter(counted);
    monthStarts(data.bonusFrom, todayISO).forEach(function (d) { events.push({ type: 'bonus', date: d, time: '00:00' }); });
    events.sort(order);
    var log = [];
    var people = (data.people || []).map(function (person) {
      var id = person.id;
      var bal = start, fines = 0, deposits = 0, bonuses = 0, negSince = null;
      events.forEach(function (e) {
        if (e.type === 'bonus') {
          var b = Math.max(0, Math.min(100, start - bal)); // бонусами выше старта (5 €) не поднимается
          if (!b) return;
          bal += b; bonuses += b;
          log.push({ type: 'bonus', date: e.date, time: e.time, who: id, amount: b / 100, rule: '6.1' });
        } else if (e.who !== id) {
          return;
        } else if (FINE[e.type]) {
          bal -= cents(e.amount); fines += cents(e.amount); log.push(e);
        } else if (e.type === 'deposit') {
          bal += cents(e.amount); deposits += cents(e.amount); log.push(e);
        } else if (e.type === 'refund') {                  // возврат при выезде (п. 6.9)
          bal -= cents(e.amount); log.push(e);
        } else {
          return;
        }
        if (bal < 0 && negSince === null) negSince = e.date;
        if (bal >= 0) negSince = null;
      });
      var due = negSince ? addDays(negSince, 7) : null;
      // оспариваемое: в баланс не идёт, на полосе — жёлтый участок от баланса до «баланс с оспариваемым»
      // бонусные деньги (старт 5 € и бонусы) отдельно от своих: свои — пополнения минус возвраты, но не больше баланса;
      // штрафы сначала съедают бонусные (как предел возврата при выезде, п. 6.9, rules.refund_cap)
      var paid = 0;
      events.forEach(function (e) { if (e.who !== id) return; if (e.type === 'deposit') paid += cents(e.amount); if (e.type === 'refund') paid -= cents(e.amount); });
      var own = Math.max(0, Math.min(bal, paid)), bonusPart = Math.max(0, bal - own);
      var pending = 0, disputed = 0;
      all.forEach(function (e) {
        if (e.status !== 'disputed' || e.who !== id) return;
        if (FINE[e.type]) { pending -= cents(e.amount); disputed += cents(e.amount); }
        else if (e.type === 'deposit') pending += cents(e.amount);
      });
      return { id: id, person: person, balance: bal, start: start, fines: fines, deposits: deposits, bonuses: bonuses, due: due, overdue: !!(due && todayISO > due), pending: pending, disputed: disputed, own: own, bonusPart: bonusPart };
    });
    all.forEach(function (e) { if (!counted(e) && e.who && (FINE[e.type] || e.type === 'deposit')) log.push(e); });
    var cashIn = 0, cashOut = 0, purchases = [];
    events.forEach(function (e) {
      if (e.type === 'deposit') cashIn += cents(e.amount);
      if (e.type === 'purchase' || e.type === 'refund') cashOut += cents(e.amount);
    });
    all.forEach(function (e) { if (e.type === 'purchase') purchases.push(e); });
    purchases.sort(order);
    log.sort(order);
    var claims = (data.claims || []).filter(function (c) { return c.status === 'open' || c.status === 'confirmed'; });
    claims.sort(function (a, b) { var ka = a.deadline || a.opened, kb = b.deadline || b.opened; return ka < kb ? -1 : ka > kb ? 1 : 0; });
    return { people: people, cash: cashIn - cashOut, cashIn: cashIn, cashOut: cashOut, purchases: purchases.reverse(), log: log.reverse(), claims: claims };
  }

  // белый при балансе ≥ 0, к −10 € — красный
  function balanceColor(c) {
    var t = Math.max(0, Math.min(1, -c / 1000));
    return 'rgb(' + Math.round(255 - 7 * t) + ',' + Math.round(255 - 142 * t) + ',' + Math.round(255 - 142 * t) + ')';
  }

  // ссылка в WhatsApp: с номером агента (открыт код-фразой, agent-lock.js) — сразу его чат, без номера — чат выбирают сами
  function waLink(text, number) { return 'https://wa.me/' + (/^\d{8,15}$/.test(number || '') ? number : '') + '?text=' + encodeURIComponent(text); }

  if (typeof module !== 'undefined' && module.exports) module.exports = { computeBoard: computeBoard, balanceColor: balanceColor, waLink: waLink };
  if (typeof document === 'undefined') return;

  // ---------- страница ----------
  var MAIN = document.querySelector('[data-lang]');
  var LANG = (MAIN && MAIN.getAttribute('data-lang')) || 'ru';
  var ROOT = (MAIN && MAIN.getAttribute('data-root')) || '';

  var S = {
    ru: {
      dec: ',', rule: 'п. ', plus: 'в плюсе',
      payBy: function (d) { return 'пополнить до ' + d; }, late: function (d) { return 'просрочка с ' + d; },
      balance: 'Баланс', start: 'Старт', fines: 'Штрафы', deposits: 'Пополнения', bonuses: 'Бонусы',
      kind: { fine: 'штраф', microwave: 'микроволновка', deposit: 'пополнение', bonus: 'бонус', refund: 'возврат' }, bonusText: 'Бонус месяца',
      flow: function (a, b) { return 'пришло ' + a + ' · потрачено ' + b; },
      demoOn: 'Показать настоящее табло', demoOff: 'Показать пример',
      by: 'внёс\u00a0', claude: 'Клод', status: { disputed: 'оспаривается', cancelled: 'отменено' }, receipt: 'чек', disputedRow: 'Оспаривается', bonusRow: 'Из них бонусные', penShort: 'оспорить',
      zones: { k: 'кухня', t: 'туалет', c: 'коридор', b: 'ванная' }, day: 'д',
      unknown: 'виновный не назван', fineIn: function (t) { return 'штраф через ' + t; },
      fineRun: function (d) { return 'штраф идёт с ' + d; }, waiting: 'ждём второе фото или признание',
      paused: 'оспаривается — срок стоит', opened: function (d) { return 'открыта ' + d; },
      pen: 'оспорить — написать агенту в WhatsApp',
      penEntry: function (id, what) { return 'Оспариваю запись ' + id + ' (' + what + '). Почему: '; },
      penClaim: function (id, what) { return 'Оспариваю претензию ' + id + ' (' + what + '). Почему: '; },
      nk: { claim: 'претензия против меня', soon: 'срок по претензии скоро', fine: 'мне начислен штраф', week: 'моя неделя уборки кончается без фото', minus: 'минус вот-вот станет платным', dispute: 'ответ по моему спору' },
      me: 'Я —', meNone: 'выбери себя', yes: 'да', no: 'нет', send: 'Отправить выбор агенту в WhatsApp',
      notifyText: function (lines) { return 'Уведомления: ' + lines.join('; ') + '.'; },
      key: 'Код-фраза', keyGo: 'Ввести', keyWait: 'Проверяю…', keyBad: 'Не та фраза — проверь и набери ещё раз',
      keyOk: '✓ кнопки открывают чат агента', keyForget: 'забыть'
    },
    en: {
      dec: '.', rule: '§ ', plus: 'in plus',
      payBy: function (d) { return 'top up by ' + d; }, late: function (d) { return 'overdue since ' + d; },
      balance: 'Balance', start: 'Start', fines: 'Fines', deposits: 'Top-ups', bonuses: 'Bonuses',
      kind: { fine: 'fine', microwave: 'microwave', deposit: 'top-up', bonus: 'bonus', refund: 'refund' }, bonusText: 'Monthly bonus',
      flow: function (a, b) { return 'in ' + a + ' · spent ' + b; },
      demoOn: 'Show the real board', demoOff: 'Show example',
      by: 'by\u00a0', claude: 'Claude', status: { disputed: 'disputed', cancelled: 'cancelled' }, receipt: 'receipt', disputedRow: 'Disputed', bonusRow: 'Of which bonus', penShort: 'dispute',
      zones: { k: 'kitchen', t: 'toilet', c: 'hallway', b: 'bathroom' }, day: 'd',
      unknown: 'nobody admitted yet', fineIn: function (t) { return 'fine in ' + t; },
      fineRun: function (d) { return 'fine running since ' + d; }, waiting: 'waiting for a second photo or an admission',
      paused: 'disputed — the deadline is paused', opened: function (d) { return 'opened ' + d; },
      pen: 'dispute — write to the agent on WhatsApp',
      penEntry: function (id, what) { return 'I dispute entry ' + id + ' (' + what + '). Why: '; },
      penClaim: function (id, what) { return 'I dispute complaint ' + id + ' (' + what + '). Why: '; },
      nk: { claim: 'a complaint against me', soon: 'a complaint deadline is near', fine: 'I got a fine', week: 'my cleaning week ends without photos', minus: 'my negative balance is about to cost money', dispute: 'an answer to my dispute' },
      me: 'I am', meNone: 'choose yourself', yes: 'yes', no: 'no', send: 'Send my choice to the agent on WhatsApp',
      notifyText: function (lines) { return 'Notifications: ' + lines.join('; ') + '.'; },
      key: 'Code phrase', keyGo: 'Enter', keyWait: 'Checking…', keyBad: 'Wrong phrase — check it and type it again',
      keyOk: '✓ buttons open the agent’s chat', keyForget: 'forget'
    },
    ps: {
      dec: '.', rule: '§ ', plus: 'مثبت',
      payBy: function (d) { return 'تر ' + d + ' پورې پیسې زیاتې کړئ'; }, late: function (d) { return 'له ' + d + ' راهیسې ځنډ'; },
      balance: 'بیلانس', start: 'پیل', fines: 'جریمې', deposits: 'زیاتې شوې پیسې', bonuses: 'بونسونه',
      kind: { fine: 'جریمه', microwave: 'مایکروویو', deposit: 'پیسې زیاتول', bonus: 'بونس', refund: 'بېرته ورکړه' }, bonusText: 'د میاشتې بونس',
      flow: function (a, b) { return 'راغلي ' + a + ' · لګول شوي ' + b; },
      demoOn: 'ریښتینی حساب وښایاست', demoOff: 'بېلګه وښایاست',
      by: 'ثبت:\u00a0', claude: 'کلاډ', status: { disputed: 'اعتراض شوی', cancelled: 'لغوه شوی' }, receipt: 'رسید', disputedRow: 'اعتراض شوی', bonusRow: 'له دې جملې بونس', penShort: 'اعتراض',
      zones: { k: 'پخلنځی', t: 'تشناب', c: 'دهلېز', b: 'حمام' }, day: 'ورځ',
      unknown: 'مسؤل لا نه دی معلوم', fineIn: function (t) { return 'تر جریمې پورې ' + t; },
      fineRun: function (d) { return 'له ' + d + ' راهیسې جریمه روانه ده'; }, waiting: 'دویم عکس یا اعتراف ته انتظار',
      paused: 'اعتراض شوی — موده ودرول شوه', opened: function (d) { return 'ثبت شوی ' + d; },
      pen: 'اعتراض — اجنټ ته په واټساپ کې ولیکئ',
      penEntry: function (id, what) { return 'پر ثبت ' + id + ' اعتراض لرم (' + what + '). ولې: '; },
      penClaim: function (id, what) { return 'پر شکایت ' + id + ' اعتراض لرم (' + what + '). ولې: '; },
      nk: { claim: 'زما پر ضد شکایت', soon: 'د شکایت موده نږدې ده', fine: 'ماته جریمه ولګېده', week: 'زما د پاکولو اونۍ بې عکسه پای ته رسېږي', minus: 'منفي بیلانس مې ژر پیسې غواړي', dispute: 'زما د اعتراض ځواب' },
      me: 'زه —', meNone: 'خپل نوم وټاکئ', yes: 'هو', no: 'نه', send: 'خپله ټاکنه اجنټ ته په واټساپ کې ولېږئ',
      notifyText: function (lines) { return 'خبرتیاوې: ' + lines.join('؛ ') + '.'; },
      key: 'رمزي جمله', keyGo: 'تایید', keyWait: 'کتل کېږي…', keyBad: 'جمله سمه نه ده — وګورئ او بیا یې ولیکئ',
      keyOk: '✓ تڼۍ د اجنټ چټ خلاصوي', keyForget: 'هېر یې کړئ'
    }
  }[LANG];

  function money(c, signed) {
    var a = Math.abs(c);
    var s = a % 100 === 0 ? String(a / 100) : (a / 100).toFixed(2).replace('.', S.dec);
    return (c < 0 ? '−' : (signed && c > 0 ? '+' : '')) + s + ' €';
  }
  function fullDate(iso, time) { var p = iso.split('-'); return p[2] + '.' + p[1] + '.' + p[0] + (time ? '\u00a0' + time : ''); }
  function txt(v) { return v == null ? '' : (typeof v === 'string' ? v : (v[LANG] || v.ru || '')); }
  function nameOf(p) { return p ? txt(p.name) : ''; }
  function ruleHref(rule) { return 'rules.html#r' + String(rule).replace('.', '-'); }
  function todayISO() { var t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  var state = { data: null, who: null, claims: [] };

  var NK = ['claim', 'soon', 'fine', 'week', 'minus', 'dispute'];
  var AGENT = window.DAAgent || null;                                 // agent-lock.js; нет его — всё по-старому
  function agentNumber() { return AGENT ? AGENT.number() : ''; }
  function pen(text) {
    var a = el('a', 'pen', '✎ ' + S.penShort); a.href = waLink(text, agentNumber()); a.target = '_blank'; a.rel = 'noopener';
    a.title = S.pen; a.setAttribute('aria-label', S.pen); return a;
  }
  function thread(e, byId) {
    if (!e.thread || !e.thread.length) return null;
    var box = el('div', 'thread');
    e.thread.forEach(function (m) {
      box.appendChild(el('div', null, shortDT(m.t) + '\u00a0· ' + (nameOf(byId[m.from]) || m.from) + ': ' + m.text));
    });
    return box;
  }
  function byText(e, byId) {
    if (!e.by) return '';
    return '\u00a0· ' + S.by + (e.by === 'claude' ? S.claude : (nameOf(byId[e.by]) || e.by));
  }
  function localISO(s) { return s ? s.replace(' ', 'T') : s; }        // «2026-12-06T20:10:00» — местное время квартиры
  function shortDT(s) { var d = s.slice(0, 10), t = s.slice(11, 16); return fullDate(d).slice(0, 5) + '\u00a0' + t; }
  function left(ms) {
    var s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600),
        m = Math.floor(s % 3600 / 60), x = s % 60, p = function (n) { return String(n).padStart(2, '0'); };
    return d ? d + ' ' + S.day + ' ' + h + ':' + p(m) : h + ':' + p(m) + ':' + p(x);
  }
  function timerText(c) {
    if (c.disputed) return { t: S.paused, cls: 'disputed' };
    if (!c.deadline) return { t: S.waiting, cls: 'wait' };
    var ms = new Date(localISO(c.deadline)).getTime() - Date.now();
    return ms > 0 ? { t: S.fineIn(left(ms)), cls: '' } : { t: S.fineRun(shortDT(c.deadline)), cls: 'late' };
  }
  function renderClaims(claims, byId) {
    var box = document.getElementById('claims'), block = document.getElementById('claims-block');
    if (!box || !block) return;
    block.hidden = claims.length === 0; box.textContent = ''; state.claims = [];
    claims.forEach(function (c) {
      var row = el('div', 'lrow');
      var what = el('div', 'lmain');
      what.appendChild(document.createTextNode((txt(c.what) || c.kind) + (c.kind === 'zone' && S.zones[c.zone] ? ' — ' + S.zones[c.zone] : '') + ' '));
      if (c.rule) { var a = el('a', 'ref', S.rule + c.rule); a.href = ruleHref(c.rule); what.appendChild(a); }
      row.appendChild(what);
      var tm = el('div', 'lamt timer'); row.appendChild(tm);
      var cm = el('div', 'lmeta', (c.who ? nameOf(byId[c.who]) : S.unknown) + '\u00a0· ' + S.opened(shortDT(c.opened)) + byText(c, byId) + ' ');
      cm.appendChild(pen(S.penClaim(c.id, (txt(c.what) || c.kind) + (c.rule ? ', ' + S.rule + c.rule : ''))));
      row.appendChild(cm);
      var th = thread(c, byId); if (th) row.appendChild(th);
      box.appendChild(row);
      state.claims.push({ c: c, node: tm });
    });
    tickClaims();
  }
  function renderNotify(data) {
    var box = document.getElementById('notify'); if (!box) return;
    box.textContent = '';
    var me = null; try { me = localStorage.getItem('da-me'); } catch (e) {}
    var row = el('label', 'nme'); row.appendChild(document.createTextNode(S.me + ' '));
    var sel = el('select'); sel.appendChild(el('option', null, S.meNone)).value = '';
    (data.people || []).forEach(function (p) { var o = el('option', null, nameOf(p)); o.value = p.id; sel.appendChild(o); });
    sel.value = me || ''; row.appendChild(sel); box.appendChild(row);
    var key = keyRow(data); if (key) box.appendChild(key);
    var off = ((data.notify || {})[me] || {}).off || [];
    var list = el('div', 'nlist'), boxes = {};
    NK.forEach(function (k) {
      var l = el('label', 'nopt'), cb = el('input'); cb.type = 'checkbox'; cb.checked = off.indexOf(k) < 0; boxes[k] = cb;
      l.appendChild(cb); l.appendChild(document.createTextNode(' ' + S.nk[k])); list.appendChild(l);
    });
    box.appendChild(list);
    var go = el('a', 'btn nsend', S.send); go.target = '_blank'; go.rel = 'noopener';
    var upd = function () { go.href = waLink(S.notifyText(NK.map(function (k) { return S.nk[k] + ' — ' + (boxes[k].checked ? S.yes : S.no); })), agentNumber()); };
    NK.forEach(function (k) { boxes[k].addEventListener('change', upd); });
    sel.addEventListener('change', function () { try { localStorage.setItem('da-me', sel.value); } catch (e) {} renderNotify(data); });
    upd(); box.appendChild(go);
  }
  // код-фраза: верная — кнопки WhatsApp открывают чат агента (номер из agent.json); поле есть, только если есть agent.json
  function keyRow(data) {
    var st = AGENT ? AGENT.status() : 'off';
    if (st === 'off') return null;
    var row;
    if (st === 'open') {
      row = el('div', 'nkey ok', S.keyOk + '\u00a0· ');
      var fg = el('button', 'nkey-forget', S.keyForget); fg.type = 'button';
      fg.addEventListener('click', function () { AGENT.forget(); render(); renderNotify(data); });
      row.appendChild(fg);
      return row;
    }
    row = el('form', 'nkey');
    var lab = el('label', null, S.key + ' ');
    var inp = el('input'); inp.type = 'text'; inp.autocomplete = 'off'; inp.spellcheck = false;
    inp.setAttribute('autocapitalize', 'none'); inp.setAttribute('autocorrect', 'off'); inp.setAttribute('enterkeyhint', 'done');
    lab.appendChild(inp); row.appendChild(lab);
    var go = el('button', 'btn', S.keyGo); go.type = 'submit'; row.appendChild(go);
    var msg = el('span', 'nkey-msg'); msg.setAttribute('role', 'status'); row.appendChild(msg);
    row.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!inp.value.trim() || go.disabled) return;
      go.disabled = true; msg.className = 'nkey-msg'; msg.textContent = S.keyWait;
      AGENT.unlock(inp.value).then(function (ok) {
        go.disabled = false;
        if (ok) { render(); renderNotify(data); return; }
        msg.className = 'nkey-msg bad'; msg.textContent = S.keyBad; inp.select();
      });
    });
    return row;
  }
  function tickClaims() {
    state.claims.forEach(function (x) { var r = timerText(x.c); x.node.textContent = r.t; x.node.className = 'lamt timer' + (r.cls ? ' ' + r.cls : ''); });
  }

  function card(p) {
    var c = el('button', 'pcard'); c.type = 'button';
    c.setAttribute('aria-pressed', state.who === p.id ? 'true' : 'false');
    c.addEventListener('click', function () {
      state.who = state.who === p.id ? null : p.id; render();
      document.getElementById('log-h').scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    var top = el('div', 'pcard-top');
    top.appendChild(el('span', 'pname', nameOf(p.person)));
    var chip;
    if (p.balance >= 0) chip = el('span', 'chip plus', S.plus);
    else if (p.overdue) chip = el('span', 'chip late', S.late(fullDate(addDays(p.due, 1))));
    else chip = el('span', 'chip due', S.payBy(fullDate(p.due)));
    top.appendChild(chip);
    c.appendChild(top);

    var bal = el('div', 'bal');
    bal.appendChild(el('span', 'bal-label', S.balance));
    var num = el('span', 'bal-num', money(p.balance)); num.style.color = balanceColor(p.balance);
    bal.appendChild(num);
    c.appendChild(bal);

    var bar = el('div', 'bbar'); var fill = el('div', 'bfill');
    var w = Math.min(Math.abs(p.balance) / 1000, 1) * 50;
    fill.style.left = (p.balance >= 0 ? 50 : 50 - w) + '%';
    fill.style.width = w + '%';
    fill.style.background = balanceColor(p.balance);
    bar.appendChild(fill);
    if (p.pending) {
      var pos = function (c) { return 50 + Math.max(-1, Math.min(1, c / 1000)) * 50; };
      var a = pos(p.balance), z = pos(p.balance + p.pending);
      var pend = el('div', 'bpend'); pend.style.left = Math.min(a, z) + '%'; pend.style.width = Math.abs(a - z) + '%';
      bar.appendChild(pend);
    }
    bar.appendChild(el('div', 'bzero'));
    c.appendChild(bar);
    var sc = el('div', 'bscale'); sc.appendChild(el('span', null, '−10 €')); sc.appendChild(el('span', null, '0')); sc.appendChild(el('span', null, '+10 €'));
    c.appendChild(sc);

    var dl = el('dl', 'facts');
    var facts = [[S.start, money(p.start)], [S.fines, p.fines ? money(-p.fines) : '0 €'], [S.deposits, money(p.deposits, true)], [S.bonuses, money(p.bonuses, true)]];
    if (p.balance > 0) facts.push([S.bonusRow, money(p.bonusPart), 'bonus']);
    if (p.disputed) facts.push([S.disputedRow, money(-p.disputed), 'pend']);
    facts.forEach(function (r) {
      var row = el('div'); row.appendChild(el('dt', null, r[0])); row.appendChild(el('dd', r[2] || null, r[1])); dl.appendChild(row);
    });
    c.appendChild(dl);
    return c;
  }

  function render() {
    if (!state.data) return;
    var b = computeBoard(state.data, todayISO());
    var byId = {}; b.people.forEach(function (p) { byId[p.id] = p.person; });
    var grid = document.getElementById('people'); grid.textContent = '';
    b.people.forEach(function (p) { grid.appendChild(card(p)); });

    document.getElementById('cash').textContent = money(b.cash);
    document.getElementById('cash-flow').textContent = S.flow(money(b.cashIn), money(b.cashOut));
    var pb = document.getElementById('buys'); pb.textContent = '';
    document.getElementById('buys-empty').hidden = b.purchases.length > 0;
    document.getElementById('buys-table').hidden = b.purchases.length === 0;
    b.purchases.forEach(function (e) {
      var tr = el('tr');
      tr.appendChild(el('td', 'when', fullDate(e.date)));
      var wtd = el('td', null, txt(e.what));
      if (e.status) { tr.className = e.status === 'cancelled' ? 'off' : 'wait'; wtd.appendChild(el('span', 'chip st ' + e.status, S.status[e.status] || e.status)); }
      if (e.receipt) { var ra = el('a', 'ref', ' ' + S.receipt); ra.href = e.receipt; ra.target = '_blank'; ra.rel = 'noopener'; wtd.appendChild(ra); }
      tr.appendChild(wtd);
      tr.appendChild(el('td', 'money amt', money(-cents(e.amount))));
      pb.appendChild(tr);
    });

    renderClaims(b.claims.filter(function (c) { return !state.who || c.who === state.who; }), byId);

    var rows = b.log.filter(function (e) { return !state.who || e.who === state.who; });
    var body = document.getElementById('log'); body.textContent = '';
    document.getElementById('log-empty').hidden = rows.length > 0;
    document.getElementById('log-table').hidden = rows.length === 0;
    document.getElementById('filter').hidden = !state.who;
    document.getElementById('filter-name').textContent = state.who ? nameOf(byId[state.who]) : '';
    rows.forEach(function (e) {
      var row = el('div', 'lrow');
      var what = el('div', 'lmain');
      what.appendChild(el('span', 'kind kind-' + e.type, S.kind[e.type] || e.type));
      what.appendChild(document.createTextNode(' ' + (e.type === 'bonus' ? S.bonusText : txt(e.what)) + ' '));
      if (e.rule) { var a = el('a', 'ref', S.rule + e.rule); a.href = ruleHref(e.rule); what.appendChild(a); }
      row.appendChild(what);
      var plus = e.type === 'deposit' || e.type === 'bonus';
      row.appendChild(el('div', 'lamt' + (plus ? ' plus' : ''), money(plus ? cents(e.amount) : -cents(e.amount), true)));
      if (e.status) { row.classList.add(e.status === 'cancelled' ? 'off' : 'wait'); what.appendChild(el('span', 'chip st ' + e.status, S.status[e.status] || e.status)); }
      var meta = el('div', 'lmeta', fullDate(e.date, e.time) + (state.who ? '' : '\u00a0· ' + nameOf(byId[e.who])) + byText(e, byId));
      if (e.receipt) { var r = el('a', 'ref', '\u00a0· ' + S.receipt); r.href = e.receipt; r.target = '_blank'; r.rel = 'noopener'; meta.appendChild(r); }
      if (e.id && e.type !== 'bonus' && e.status !== 'cancelled') {
        meta.appendChild(document.createTextNode(' '));
        meta.appendChild(pen(S.penEntry(e.id, fullDate(e.date) + ', ' + (S.kind[e.type] || e.type) + ' ' + money(cents(e.amount)) + (e.rule ? ', ' + S.rule + e.rule : ''))));
      }
      row.appendChild(meta);
      var th = thread(e, byId); if (th) row.appendChild(th);
      body.appendChild(row);
    });

  }

  function start() {
    document.getElementById('filter-clear').addEventListener('click', function () { state.who = null; render(); });
    if (AGENT) AGENT.init(ROOT + 'agent.json').then(function () { if (AGENT.status() !== 'off' && state.data) { render(); renderNotify(state.data); } });
    fetch(ROOT + 'data.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { state.data = d; render(); renderNotify(d); setInterval(function () { if (state.claims.length) tickClaims(); }, 1000); })
      .catch(function () { document.getElementById('load-error').hidden = false; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
