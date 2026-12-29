// The loose app icons on the home page fall, bounce off the letters and can be thrown.
// Two groups: the icons of the first screen fall as you scroll, down to the lower edge of "Take your pick",
// and fly back when you return to the top; the icons of the last section rain into it when it comes into view.
// Physics: matter-js (assets/matter.min.js, MIT). With reduced motion, or without this file, the icons stay where the page puts them.
(() => {
  const src = document.currentScript.dataset.matter;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !document.querySelector('.fall')) return;
  const $$ = s => [...document.querySelectorAll(s)];
  const STEP = 1000 / 120, LETTER = 1, ICON = 2, WALL = 4;
  const pageRect = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; };

  // The ink of every letter, so that an icon can sit in the dip of a "u" or on the dot of an "i".
  const pen = document.createElement('canvas').getContext('2d');
  function letters(el) {
    const css = getComputedStyle(el), out = [], range = document.createRange();
    pen.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const text = walk.currentNode.textContent;
      for (let i = 0; i < text.length; i++) {
        if (!text[i].trim()) continue;
        range.setStart(walk.currentNode, i); range.setEnd(walk.currentNode, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.width) continue;
        const m = pen.measureText(text[i]);
        const base = r.top + scrollY + (r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
        out.push({ x: r.left, y: base - m.actualBoundingBoxAscent, w: r.width, h: Math.max(4, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) });
      }
    }
    return out;
  }

  function start() {
    const { Engine, Bodies, Body, Composite, Constraint, Events, Query } = Matter;
    const layer = document.createElement('div');
    layer.className = 'layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.append(layer);

    function group({ icons, solids, words, end, rain }) {
      const engine = Engine.create({ gravity: { x: 0, y: 1.9 }, positionIterations: 8 });
      const box = document.querySelector(end);
      let list = [], fixed = [], leans = [], floor, floorY = 0, endY = 0, width = 0, held = null, live = !rain, home = !rain, frame = 0, last = 0, still = 0;

      const twins = icons.map(el => {
        const twin = el.cloneNode(true);
        twin.hidden = !!rain;
        layer.append(twin);
        el.style.visibility = 'hidden';
        return twin;
      });

      function measure() {
        const keep = new Map(list.map(i => [i.el, i.body])), before = endY;
        Composite.clear(engine.world, false);
        held = null;
        width = document.documentElement.clientWidth;
        leans.forEach(l => { l.el.style.rotate = ''; });
        const b = pageRect(box);
        endY = b.y + b.h - 1;
        const slab = (r, o) => Bodies.rectangle(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, { isStatic: true, friction: .6, collisionFilter: { category: LETTER, mask: ICON }, ...o });
        fixed = [...words.flatMap(s => $$(s).flatMap(letters)), ...solids.flatMap(s => $$(s).map(pageRect))].filter(r => r.w > 0).map(r => slab(r));
        leans = rain ? [] : $$(width < 900 ? '.hero .lean' : '.hero .lean, .pick .lean').filter(el => el.offsetWidth).map(el => {
          const r = pageRect(el), rest = parseFloat(getComputedStyle(el).rotate) * Math.PI / 180 || 0;
          const body = Bodies.rectangle(r.x + r.w / 2, r.y + r.h / 2, el.offsetWidth, el.offsetHeight, { isStatic: true, friction: .35, collisionFilter: { category: LETTER, mask: ICON } });
          Body.setAngle(body, rest);
          return { el, body, rest, half: el.offsetWidth / 2, small: el.offsetWidth < 200, tilt: 0, speed: 0 };
        });
        const wall = x => Bodies.rectangle(x, endY / 2, 400, endY * 4, { isStatic: true, collisionFilter: { category: WALL, mask: ICON } });
        floor = Bodies.rectangle(width / 2, 0, width * 3, 1000, { isStatic: true, friction: .8, collisionFilter: { category: WALL, mask: ICON } });
        Composite.add(engine.world, [...fixed, ...leans.map(l => l.body), floor, wall(-200), wall(width + 200)]);
        list = twins.map((el, i) => {
          const place = icons[i], size = place.offsetWidth, r = pageRect(place), angle = parseFloat(getComputedStyle(place).rotate) * Math.PI / 180 || 0;
          const spot = { x: r.x + r.w / 2, y: r.y + r.h / 2, angle }, old = keep.get(el);
          el.hidden = !size || (rain && !live);
          el.style.width = el.style.height = size + 'px';
          const at = old && !home ? { x: Math.min(old.position.x, width - size / 2), y: old.position.y + (rain ? endY - before : 0), angle: old.angle } : spot;
          const body = Bodies.rectangle(at.x, at.y, size || 1, size || 1, { chamfer: { radius: size * .24 }, angle: at.angle, restitution: .32, friction: .55, frictionStatic: .8, frictionAir: .01, density: .002, collisionFilter: { category: ICON, mask: LETTER | ICON | WALL } });
          if (size) Composite.add(engine.world, body);
          return { el, body, size, spot, wait: 0 };
        });
        floorY = rain ? endY : Math.min(Math.max(floorY, scrollY + innerHeight), endY);
        draw();
      }

      // A hit tips the pictures and the tiles; they swing back.
      Events.on(engine, 'collisionStart', ({ pairs }) => pairs.forEach(p => {
        const l = leans.find(l => l.body === p.bodyA || l.body === p.bodyB), i = list.find(i => i.body === p.bodyA || i.body === p.bodyB);
        if (!l || !i || i.body.speed < 2) return;
        const side = Math.max(-1, Math.min(1, (i.body.position.x - l.body.position.x) / l.half));
        l.speed += side * Math.min(i.body.speed, 20) / 20 * (l.small ? 2.4 : .35);
      }));

      function step() {
        for (const i of list) {
          const b = i.body;
          if (held && held.bodyB === b) continue;
          if (home) { // fly back to the first place
            const turn = Math.atan2(Math.sin(i.spot.angle - b.angle), Math.cos(i.spot.angle - b.angle));
            b.collisionFilter.mask = 0;
            b.force.y -= b.mass * engine.gravity.y * engine.gravity.scale;
            Body.setVelocity(b, { x: b.velocity.x * .88 + (i.spot.x - b.position.x) * .012, y: b.velocity.y * .88 + (i.spot.y - b.position.y) * .012 });
            Body.setAngularVelocity(b, b.angularVelocity * .88 + turn * .012);
          } else if (!rain && b.position.y < scrollY - i.size) { // left above the screen: drop through everything to catch up
            b.collisionFilter.mask = WALL;
          } else if (!(b.collisionFilter.mask & LETTER)) { // solid again once it touches nothing
            if (!Query.collides(b, [...fixed, ...leans.map(l => l.body)]).length) b.collisionFilter.mask = LETTER | ICON | WALL;
          }
        }
        for (const l of leans) {
          if (!l.tilt && !l.speed) continue;
          l.speed += (-l.tilt * 130 - l.speed * 14) * STEP / 1000;
          l.tilt += l.speed * STEP / 1000;
          if (Math.abs(l.tilt) < 4e-4 && Math.abs(l.speed) < .004) l.tilt = l.speed = 0;
          Body.setAngle(l.body, l.rest + l.tilt);
        }
        Engine.update(engine, STEP);
      }

      function draw() {
        for (const { el, body: b, size } of list) el.style.transform = `translate3d(${(b.position.x - size / 2).toFixed(1)}px,${(b.position.y - size / 2).toFixed(1)}px,0) rotate(${b.angle.toFixed(4)}rad)`;
        for (const l of leans) l.el.style.rotate = l.tilt ? `${l.rest + l.tilt}rad` : '';
      }

      function tick(now) {
        if (!rain) {
          const top = scrollY < 24;
          if (home && !top) list.forEach(({ body: b }) => { b.collisionFilter.mask = WALL; Body.setVelocity(b, { x: (Math.random() - .5) * 5, y: 0 }); Body.setAngularVelocity(b, (Math.random() - .5) * .08); });
          home = top;
          floorY = top ? Math.min(scrollY + innerHeight, endY) : Math.max(floorY, Math.min(scrollY + innerHeight, endY));
        }
        Body.setPosition(floor, { x: width / 2, y: floorY + 500 });
        const n = Math.min(5, Math.max(1, Math.round((now - last) / STEP)));
        last = now;
        for (let k = 0; k < n; k++) step();
        draw();
        const moving = held || leans.some(l => l.tilt || l.speed) || list.some(({ body: b, size }) => size && (b.speed > .25 || b.angularSpeed > .004));
        still = moving ? 0 : still + 1;
        frame = still > 45 ? 0 : requestAnimationFrame(tick);
      }
      const wake = () => { still = 0; if (live && !frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };

      twins.forEach((el, n) => {
        let from = null, far = 0;
        el.addEventListener('pointerdown', e => {
          if (e.pointerType === 'touch' || e.button) return;
          e.preventDefault();
          el.setPointerCapture(e.pointerId);
          const b = list[n].body, at = { x: e.pageX, y: e.pageY };
          from = at; far = 0;
          home = false;
          b.collisionFilter.mask = ICON | WALL;
          held = Constraint.create({ pointA: at, bodyB: b, pointB: { x: at.x - b.position.x, y: at.y - b.position.y }, length: 0, stiffness: .14, damping: .08 });
          Composite.add(engine.world, held);
          wake();
        });
        el.addEventListener('pointermove', e => {
          if (!held || !from) return;
          far = Math.max(far, Math.hypot(e.pageX - from.x, e.pageY - from.y));
          held.pointA = { x: e.pageX, y: e.pageY };
          wake();
        });
        el.addEventListener('lostpointercapture', () => { if (held) Composite.remove(engine.world, held); held = null; from = null; wake(); });
        el.addEventListener('click', () => { if (far < 6) location.href = el.dataset.href; });
      });

      measure();
      let size = '';
      new ResizeObserver(() => {
        clearTimeout(size.t);
        size = { t: setTimeout(() => { measure(); wake(); }, 160) };
      }).observe(document.body);

      if (rain) {
        const eye = new IntersectionObserver(([x]) => {
          if (!x.isIntersecting) return;
          eye.disconnect();
          live = true;
          list.forEach((i, n) => {
            if (!i.size) return;
            i.el.hidden = false;
            const left = width > 900 ? width * .42 : i.size;
            Body.setPosition(i.body, { x: left + Math.random() * (width - left - i.size), y: scrollY - i.size - n * 95 });
            Body.setAngle(i.body, (Math.random() - .5) * 2);
          });
          wake();
        }, { rootMargin: '0px 0px -45% 0px' });
        eye.observe(box);
      } else {
        addEventListener('scroll', wake, { passive: true });
      }
      wake();
    }

    group({ icons: $$('.floats .fall'), words: ['.hero h1', '.pick h2'], solids: ['.hero .btn', '.hint'], end: '.pick' });
    group({ icons: $$('.pile .fall'), words: ['.cta h2'], solids: ['.cta .btn'], end: '.cta', rain: true });
    document.documentElement.classList.add('falling');
  }

  const loaded = new Promise(ok => document.readyState === 'complete' ? ok() : addEventListener('load', ok, { once: true }));
  loaded.then(() => new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = no;
    document.head.append(s);
  })).then(() => Promise.allSettled([document.fonts.ready, ...(document.querySelector('.hero')?.getAnimations({ subtree: true }) || []).map(a => a.finished)])).then(start).catch(() => {});
})();
