// Табло на трёх языках: баланс каждого жильца, журнал (общий и по человеку), касса со списком покупок.
// Правила (раздел 6): старт 5 €, 1-го числа +1 € бонусом (бонусами выше 5 € не поднимается),
// штрафы списываются, пополнения добавляются; минус — пополнить до нуля за 7 суток.
(function () {
  'use strict';

  var cents = function (x) { return Math.round(Number(x) * 100); };
  function key(e) { return e.date + ' ' + (e.time || '00:00'); }
  function addDays(iso, n) { var p = iso.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)).toISOString().slice(0, 10); }
  var FINE = { fine: 1, microwave: 1 };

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
    var events = (data.entries || []).slice();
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
        } else {
          return;
        }
        if (bal < 0 && negSince === null) negSince = e.date;
        if (bal >= 0) negSince = null;
      });
      var due = negSince ? addDays(negSince, 7) : null;
      return { id: id, person: person, balance: bal, start: start, fines: fines, deposits: deposits, bonuses: bonuses, due: due, overdue: !!(due && todayISO > due) };
    });
    var cashIn = 0, cashOut = 0, purchases = [];
    events.forEach(function (e) {
      if (e.type === 'deposit') cashIn += cents(e.amount);
      if (e.type === 'purchase') { cashOut += cents(e.amount); purchases.push(e); }
    });
    log.sort(order);
    return { people: people, cash: cashIn - cashOut, cashIn: cashIn, cashOut: cashOut, purchases: purchases.reverse(), log: log.reverse() };
  }

  // белый при балансе ≥ 0, к −10 € — красный
  function balanceColor(c) {
    var t = Math.max(0, Math.min(1, -c / 1000));
    return 'rgb(' + Math.round(255 - 7 * t) + ',' + Math.round(255 - 142 * t) + ',' + Math.round(255 - 142 * t) + ')';
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = { computeBoard: computeBoard, balanceColor: balanceColor };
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
      kind: { fine: 'штраф', microwave: 'микроволновка', deposit: 'пополнение', bonus: 'бонус' }, bonusText: 'Бонус месяца',
      flow: function (a, b) { return 'пришло ' + a + ' · потрачено ' + b; },
      demoOn: 'Показать настоящее табло', demoOff: 'Показать пример'
    },
    en: {
      dec: '.', rule: '§ ', plus: 'in plus',
      payBy: function (d) { return 'top up by ' + d; }, late: function (d) { return 'overdue since ' + d; },
      balance: 'Balance', start: 'Start', fines: 'Fines', deposits: 'Top-ups', bonuses: 'Bonuses',
      kind: { fine: 'fine', microwave: 'microwave', deposit: 'top-up', bonus: 'bonus' }, bonusText: 'Monthly bonus',
      flow: function (a, b) { return 'in ' + a + ' · spent ' + b; },
      demoOn: 'Show the real board', demoOff: 'Show example'
    },
    ps: {
      dec: '.', rule: '§ ', plus: 'مثبت',
      payBy: function (d) { return 'تر ' + d + ' پورې پیسې زیاتې کړئ'; }, late: function (d) { return 'له ' + d + ' راهیسې ځنډ'; },
      balance: 'بیلانس', start: 'پیل', fines: 'جریمې', deposits: 'زیاتې شوې پیسې', bonuses: 'بونسونه',
      kind: { fine: 'جریمه', microwave: 'مایکروویو', deposit: 'پیسې زیاتول', bonus: 'بونس' }, bonusText: 'د میاشتې بونس',
      flow: function (a, b) { return 'راغلي ' + a + ' · لګول شوي ' + b; },
      demoOn: 'ریښتینی حساب وښایاست', demoOff: 'بېلګه وښایاست'
    }
  }[LANG];

  function money(c, signed) {
    var a = Math.abs(c);
    var s = a % 100 === 0 ? String(a / 100) : (a / 100).toFixed(2).replace('.', S.dec);
    return (c < 0 ? '−' : (signed && c > 0 ? '+' : '')) + s + ' €';
  }
  function fullDate(iso, time) { var p = iso.split('-'); return p[2] + '.' + p[1] + '.' + p[0] + (time ? ' ' + time : ''); }
  function txt(v) { return v == null ? '' : (typeof v === 'string' ? v : (v[LANG] || v.ru || '')); }
  function nameOf(p) { return p ? txt(p.name) : ''; }
  function ruleHref(rule) { return 'rules.html#r' + String(rule).replace('.', '-'); }
  function todayISO() { var t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  var state = { data: null, who: null };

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
    bar.appendChild(fill); bar.appendChild(el('div', 'bzero'));
    c.appendChild(bar);
    var sc = el('div', 'bscale'); sc.appendChild(el('span', null, '−10 €')); sc.appendChild(el('span', null, '0')); sc.appendChild(el('span', null, '+10 €'));
    c.appendChild(sc);

    var dl = el('dl', 'facts');
    [[S.start, money(p.start)], [S.fines, p.fines ? money(-p.fines) : '0 €'], [S.deposits, money(p.deposits, true)], [S.bonuses, money(p.bonuses, true)]].forEach(function (r) {
      var row = el('div'); row.appendChild(el('dt', null, r[0])); row.appendChild(el('dd', null, r[1])); dl.appendChild(row);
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
      tr.appendChild(el('td', null, txt(e.what)));
      tr.appendChild(el('td', 'money amt', money(-cents(e.amount))));
      pb.appendChild(tr);
    });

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
      row.appendChild(el('div', 'lmeta', fullDate(e.date, e.time) + (state.who ? '' : ' · ' + nameOf(byId[e.who]))));
      body.appendChild(row);
    });

  }

  function start() {
    document.getElementById('filter-clear').addEventListener('click', function () { state.who = null; render(); });
    fetch(ROOT + 'data.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) { state.data = d; render(); })
      .catch(function () { document.getElementById('load-error').hidden = false; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
