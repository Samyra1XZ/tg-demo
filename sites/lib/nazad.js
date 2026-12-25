// Возврат к списку работ. Полоса сверху стоит в самой странице, здесь язык ссылки и круглая кнопка при прокрутке.
(function () {
  var home = '';
  try { home = sessionStorage.getItem('portfolio') || ''; } catch (e) {}
  if (home !== 'index.html' && home !== 'en.html') home = document.documentElement.lang === 'ru' ? 'index.html' : 'en.html';
  var text = home === 'index.html' ? 'Все работы' : 'All work';
  var top = document.querySelector('.nazad-top'), a = document.querySelector('.nazad');
  [top, a].forEach(function (el) {
    if (!el) return;
    el.setAttribute('href', home);
    el.lastElementChild.textContent = text;
  });
  if (!top || !a) return;
  new IntersectionObserver(function (e) { a.hidden = e[0].isIntersecting; }).observe(top);

  // Запас внизу страницы, чтобы кнопка не легла на последние строки.
  // Добавляется самому нижнему блоку во всю ширину: так сохраняется его цвет.
  function lastBlock(el) {
    for (; el; el = el.previousElementSibling) {
      if (el.offsetHeight > 8 && el.offsetWidth >= innerWidth - 20 && !/fixed|absolute|sticky/.test(getComputedStyle(el).position)) return el;
    }
    return null;
  }
  var end = lastBlock(a.previousElementSibling), next;
  while (end && (next = lastBlock(end.lastElementChild)) && next.getBoundingClientRect().bottom > end.getBoundingClientRect().bottom - 2) end = next;
  if (end) end.style.paddingBottom = (parseFloat(getComputedStyle(end).paddingBottom) + 56) + 'px';
})();
