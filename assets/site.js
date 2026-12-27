// Slideshow, app search, YouTube players and the contact form. Without this file the pages still show
// every app, the videos open on YouTube and the form is sent as a normal page.
(() => {
  const $ = (s, p = document) => p.querySelector(s), $$ = (s, p = document) => [...p.querySelectorAll(s)];

  // ---------- slideshow ----------
  const hero = $('.hero');
  if (hero) {
    const slides = $$('.slide', hero), tabs = $$('.tabs button', hero), hold = $('.hold', hero);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let now = 0, timer, paused = calm, over = false;
    const fetchPics = s => $$('img[data-src]', s).forEach(i => { i.src = i.dataset.src; i.removeAttribute('data-src'); });
    const show = i => {
      now = (i + slides.length) % slides.length;
      fetchPics(slides[now]); fetchPics(slides[(now + 1) % slides.length]);
      slides.forEach((s, n) => s.classList.toggle('on', n === now));
      tabs.forEach((t, n) => n === now ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current'));
      for (const k of ['--bg', '--ink', '--btn', '--btn-ink']) hero.style.setProperty(k, slides[now].style.getPropertyValue(k));
      const t = tabs[now], box = t.parentElement;
      box.scrollTo({ left: t.offsetLeft - box.clientWidth / 2, behavior: 'smooth' });
    };
    const plan = () => { clearTimeout(timer); if (!paused && !over && !document.hidden) timer = setTimeout(() => { show(now + 1); plan(); }, 6000); };
    const label = () => { hold.textContent = paused ? 'Play' : 'Pause'; };
    tabs.forEach((t, i) => t.addEventListener('click', () => { show(i); plan(); }));
    hold.addEventListener('click', () => { paused = !paused; label(); plan(); });
    hero.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { over = true; plan(); } });
    hero.addEventListener('pointerleave', () => { over = false; plan(); });
    hero.addEventListener('focusin', () => { over = true; plan(); });
    hero.addEventListener('focusout', () => { over = false; plan(); });
    hero.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (d) { show(now + d); if (tabs.includes(document.activeElement)) tabs[now].focus(); }
    });
    let x = null, y = 0;
    hero.addEventListener('touchstart', e => { x = e.target.closest('.tabs') ? null : e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
    hero.addEventListener('touchend', e => {
      if (x === null) return;
      const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) { show(now + (dx < 0 ? 1 : -1)); plan(); }
    });
    document.addEventListener('visibilitychange', plan);
    if (slides.length > 1) { $('.ctrl', hero).hidden = false; label(); plan(); }
  }

  // ---------- search and filter ----------
  const q = $('#q');
  if (q) {
    const plain = t => t.toLowerCase().replace(/\u0131/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const cards = $$('#apps .card').map(el => ({ el, f: el.dataset.f.split(' '), s: plain(el.dataset.s), n: plain($('b', el).textContent) }));
    const shelves = $$('.shelf'), chips = $$('.filter button'), count = $('#count');
    let kind = 'all';
    const run = () => {
      const words = plain(q.value).split(/\s+/).filter(Boolean);
      let n = 0;
      cards.forEach(c => {
        c.el.hidden = !((kind === 'all' || c.f.includes(kind)) && words.every(w => c.s.includes(w)));
        n += !c.el.hidden;
      });
      shelves.forEach(s => { s.hidden = !$('.card:not([hidden])', s); });
      const active = words.length || kind !== 'all';
      count.textContent = !active ? '' : n ? n + (n === 1 ? ' app' : ' apps') : 'No app matches. Try another word, or choose Everything.';
      const u = new URL(location.href);
      q.value.trim() ? u.searchParams.set('q', q.value.trim()) : u.searchParams.delete('q');
      history.replaceState(history.state, '', u);
    };
    q.addEventListener('input', run);
    q.form.addEventListener('submit', e => { e.preventDefault(); run(); q.blur(); });
    chips.forEach(b => b.addEventListener('click', () => {
      kind = b.dataset.k;
      chips.forEach(x => x.setAttribute('aria-pressed', x === b));
      run();
    }));
    q.value = new URLSearchParams(location.search).get('q') || q.value;
    if (q.value) run();
  }

  // ---------- YouTube ----------
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-v]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const box = document.createElement('div');
    box.className = a.className + ' play';
    const f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + a.dataset.v + '?autoplay=1&playsinline=1&rel=0';
    f.title = a.dataset.t;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    box.append(f);
    a.replaceWith(box);
    f.focus();
  });

  // ---------- contact form ----------
  const form = $('#ask');
  if (form) {
    const about = new URLSearchParams(location.search).get('about');
    if (about && [...form.about.options].some(o => o.value === about)) form.about.value = about;
    const note = $('.note', form), button = $('button', form);
    form.addEventListener('submit', async e => {
      e.preventDefault();
      button.disabled = true;
      button.textContent = 'Sending…';
      note.className = 'note'; note.textContent = '';
      try {
        const r = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams(new FormData(form)) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(typeof j.detail === 'string' ? j.detail : 'The question could not be sent. Try again in a few minutes, or write to the e-mail address on this page.');
        note.className = 'note good';
        note.textContent = 'Your question was sent. The answer goes to ' + form.email.value.trim() + '.';
        form.message.value = '';
      } catch (x) {
        note.className = 'note bad';
        note.textContent = x instanceof TypeError ? 'There is no connection. Your text is still here, so try again when you are online.' : x.message;
      }
      button.disabled = false;
      button.textContent = 'Send question';
    });
  }
})();
