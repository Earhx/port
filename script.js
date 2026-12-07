(function () {
  document.documentElement.classList.add('js');

  // Мобильное меню
  var toggle = document.getElementById('navToggle');
  var menu = document.getElementById('navMenu');
  function setMenu(open) {
    menu.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  }
  toggle.addEventListener('click', function () {
    setMenu(!menu.classList.contains('open'));
  });
  menu.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') setMenu(false);
  });

  // Диалог с ботом: сообщения появляются по очереди
  var items = document.querySelectorAll('#chat > *');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  items.forEach(function (el, i) {
    if (reduce) { el.classList.add('show'); return; }
    setTimeout(function () { el.classList.add('show'); }, 500 + i * 900);
  });
})();
