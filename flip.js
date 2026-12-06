/* Перелистывание (наше, 06.12; не из макета — дизайн закрыт): направление для перехода браузера между страницами.
   Сам переход и анимация — style.css, блок «Перелистывание» (@view-transition { navigation: auto }).
   Порядок — как в меню: Главная → Правила → Табло. Дальше по меню — «вперёд» (новая страница въезжает справа),
   ближе к началу — «назад» (слева); та же страница на другом языке — просто плавная смена.
   Стоит в <head> без defer: событие pagereveal приходит до первой отрисовки новой страницы.
   Браузер без перехода — скрипт ничего не делает, страницы открываются как раньше. */
(function () {
  var ORDER = { index: 0, rules: 1, board: 2 };
  function place(url) {
    try {
      var u = new URL(url, location.href);
      if (u.origin !== location.origin) return -1;
      var m = /([a-z]+)\.html$/.exec(u.pathname);
      return m ? (m[1] in ORDER ? ORDER[m[1]] : -1) : 0;    // «…/digital-apartment/» и «…/en/» — главная
    } catch (e) { return -1; }
  }
  addEventListener('pagereveal', function (e) {
    var vt = e.viewTransition;
    if (!vt) return;
    var act = window.navigation && navigation.activation;
    var from = act && act.from ? act.from.url : document.referrer;
    if (!from) return;
    var a = place(from), b = place(location.href);
    if (a < 0 || b < 0 || a === b) return;
    var root = document.documentElement;
    root.setAttribute('data-flip', b > a ? 'forward' : 'back');
    function done() { root.removeAttribute('data-flip'); }
    vt.finished.then(done, done);
  });
})();
