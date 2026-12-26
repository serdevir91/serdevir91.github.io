// The page works without this file: every name is a link to the app's own page.
(() => {
  const apps = JSON.parse(document.getElementById('appdata').textContent);
  const stage = document.querySelector('.stage'), card = document.querySelector('.card');
  const links = [...document.querySelectorAll('.names a')];
  const img = card.querySelector('img'), box = card.querySelector('.about');
  let now = links.findIndex(a => a.hasAttribute('aria-current')), timer;
  const pick = i => {
    if (i === now) return;
    now = i;
    const a = apps[i];
    links.forEach((l, n) => n === i ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'));
    for (const k in a.c) stage.style.setProperty(k, a.c[k]);
    document.querySelector('meta[name=theme-color]').content = a.c['--bg'];
    card.className = 'card ' + a.o;
    img.src = a.s; img.alt = a.alt;
    box.innerHTML = document.getElementById('t-' + a.id).innerHTML;
  };
  links.forEach((l, i) => {
    l.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(() => pick(i), 120); } });
    l.addEventListener('pointerleave', () => clearTimeout(timer));
    l.addEventListener('focus', () => { if (l.matches(':focus-visible')) pick(i); });
    // Touch: the first tap shows the app here, the second opens its page.
    l.addEventListener('click', e => { if (matchMedia('(hover: none)').matches && now !== i) { e.preventDefault(); pick(i); card.scrollIntoView({block: 'nearest', behavior: 'smooth'}); } });
  });
  const buttons = [...document.querySelectorAll('.filter button')], rows = [...document.querySelectorAll('.row')];
  const status = document.getElementById('count');
  buttons.forEach(b => b.addEventListener('click', () => {
    buttons.forEach(x => x.setAttribute('aria-pressed', x === b));
    let n = 0;
    rows.forEach(r => { r.hidden = b.dataset.k !== 'all' && !r.dataset.f.split(' ').includes(b.dataset.k); n += !r.hidden; });
    status.textContent = n + (n === 1 ? ' app shown' : ' apps shown');
  }));
})();
