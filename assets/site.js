// Scroll scenes, app search, YouTube players and the contact form. Without this file the pages still show
// every app, the videos open on YouTube and the form is sent as a normal page.
(() => {
  const $ = (s, p = document) => p.querySelector(s), $$ = (s, p = document) => [...p.querySelectorAll(s)];

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- menu line, and the phone to PC scene that plays while you scroll ----------
  const menu = $('.top'), relay = $('.relay'), pin = relay && $('.pin', relay);
  const parts = relay ? $$('[data-a]', relay) : [];
  const pinned = matchMedia('(min-width: 68rem) and (min-height: 43rem)');
  const clamp = n => Math.min(1, Math.max(0, n));
  const paint = () => {
    if (menu) menu.classList.toggle('down', scrollY > 8);
    if (!relay || calm) return;
    if (pinned.matches) {
      const box = relay.getBoundingClientRect(), pad = parseFloat(getComputedStyle(relay).paddingTop);
      const t = clamp((parseFloat(getComputedStyle(pin).top) - box.top - pad) / (box.height - pad - pin.offsetHeight));
      parts.forEach(el => el.style.setProperty('--p', (1 - (1 - clamp((t - el.dataset.a) / (el.dataset.b - el.dataset.a))) ** 3).toFixed(3)));
    } else {
      parts.forEach(el => { if (el.matches('li,.done')) el.style.setProperty('--p', clamp((innerHeight * .82 - el.getBoundingClientRect().top) / 110).toFixed(3)); else el.style.removeProperty('--p'); });
    }
  };
  let frame = 0;
  const later = () => { frame ||= requestAnimationFrame(() => { frame = 0; paint(); }); };
  addEventListener('scroll', later, { passive: true });
  addEventListener('resize', later);
  paint();

  // ---------- icons that drop in beside their words ----------
  const seen = new IntersectionObserver(list => list.forEach(x => { if (x.isIntersecting) { x.target.classList.add('in'); seen.unobserve(x.target); } }), { rootMargin: '0px 0px -18% 0px' });
  $$('.pop').forEach(x => seen.observe(x));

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
