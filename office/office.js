// The Erdevir Labs office: the live state of every automation as a small 3D company. Watching only, nothing here can start or stop a job.
// Two pages use this file: erdevirlabs.com/office/ (public, /office/state.json without private data) and
// admin.erdevirlabs.com/ofis (owner, /api/office). Both states come every 2 minutes from engines/office_status.py on the Mac.
import * as THREE from '/office/three-0.170.0.min.js';

const $ = id => document.getElementById(id), { PI, sin, cos, min, max, abs, hypot, atan2 } = Math;
const ADMIN = document.body.dataset.mode === 'admin', LATE = 8 * 60e3, ZONE = 'Europe/Istanbul', CALM = matchMedia('(prefers-reduced-motion: reduce)');
const HOUR = (h => h === null ? null : +h)(new URLSearchParams(location.search).get('hour'));     // ?hour=13 shows another time of day
const WORDS = {
  en: {
    html: 'en', other: 'Türkçe', title: ['The office', 'runs itself'], intro: (n, r) => `${n} desks in ${r} rooms. Every desk is a real job of ours, and its state is live.`,
    run: 'Working now', ok: 'Waiting for the next job', pause: 'On a break', project: 'At the drawing board', care: 'Being looked at', warn: 'Needs attention', error: 'Failed',
    legend: { run: 'working', ok: 'waiting', care: 'being looked at', pause: 'on a break', project: 'project desks' },
    next: 'Coming up', rooms: 'Rooms', team: 'Team', back: 'Back', whole: 'Whole office', tour: 'Take the tour', stop: 'Stop the tour', nextRun: 'Next job', lastRun: 'Last seen', day: 'Today, Türkiye time',
    claude: n => n === 1 ? 'Claude is helping in this room' : `${n} Claudes are helping in this room`, claudeBusy: 'Claude at work', claudeAll: n => n === 1 ? '1 Claude at work' : `${n} Claudes at work`,
    wait: 'The office is opening', waitText: 'The first report has not arrived yet.', lost: 'No connection. Reload the page.', late: t => `The office is asleep. Last report: ${t}`, now: 'now', in: t => `in ${t}`, ago: t => `${t} ago`, min: 'min', h: 'h', no3d: 'This device cannot show the 3D view. The list has the same information.',
    short: { yonetim: 'Management', uygulama: 'Apps', studyo: 'Studio', yayin: 'Publishing', finans: 'Finance', muhendislik: 'Engineering', urun: 'Web', sistem: 'Systems' },
  },
  tr: {
    html: 'tr', other: 'English', title: ['Bu ofis', 'kendi çalışıyor'], intro: (n, r) => `${r} odada ${n} masa. Her masa gerçek bir işimiz ve durumu canlı.`,
    run: 'Şu an çalışıyor', ok: 'Sıradaki işi bekliyor', pause: 'Mola veriyor', project: 'Proje masası', care: 'Bakımda', warn: 'Dikkat istiyor', error: 'Hata verdi',
    legend: { run: 'çalışıyor', ok: 'bekliyor', care: 'bakımda', pause: 'molada', project: 'proje masası', error: 'hatalı', warn: 'dikkat istiyor' },
    next: 'Sıradaki işler', rooms: 'Odalar', team: 'Ekip', back: 'Geri', whole: 'Tüm ofis', tour: 'Ofis turu', stop: 'Turu durdur', nextRun: 'Sıradaki iş', lastRun: 'Son çalışma', day: 'Bugün, TR saati',
    claude: n => `Bu odada ${n} Claude çalışıyor`, claudeBusy: 'Claude çalışıyor', claudeAll: n => `${n} Claude çalışıyor`,
    wait: 'Ofis açılıyor', waitText: 'İlk rapor henüz gelmedi.', lost: 'Bağlantı yok. Sayfayı yenile.', late: t => `Ofis uyuyor. Son rapor: ${t}`, now: 'şimdi', in: t => `${t} sonra`, ago: t => `${t} önce`, min: 'dk', h: 'sa', no3d: 'Bu cihaz 3D göstermiyor. Aynı bilgiler listede.',
    short: { yonetim: 'Yönetim', uygulama: 'Uygulama', studyo: 'Stüdyo', yayin: 'Yayın', finans: 'Finans', muhendislik: 'Mühendislik', urun: 'Ürün', sistem: 'Sistem' },
  },
};
const CHAT = { run: 'çalışıyor', wait: 'arka plan işini bekliyor', ask: 'senden cevap bekliyor' };
let lang = ADMIN ? 'tr' : 'en', data = null, view = { kind: 'all' }, office = null, offline = false, tour = 0;
try { lang = WORDS[localStorage.getItem('office-lang')] && !ADMIN ? localStorage.getItem('office-lang') : lang; } catch { /* storage is off */ }
let tx = WORDS[lang];

// ---------- small helpers ----------
function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids.flat().filter(k => k != null && k !== false));
  return e;
}
const say = t => typeof t === 'string' ? t : t[lang] || t.en;       // the public state carries both languages
const dot = s => el('i', { className: 'dot ' + s, ariaHidden: 'true' });
const clock = d => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: ZONE });
const hourNow = (d = new Date()) => { const [h, m] = clock(d).split(':'); return +h + m / 60; };
const dayOf = d => new Date(d).toLocaleDateString('en-CA', { timeZone: ZONE });
function when(t) {
  if (!t) return '';
  const m = Math.round((new Date(t) - Date.now()) / 6e4), a = abs(m);
  if (a < 1) return tx.now;
  if (a < 60) return (m < 0 ? tx.ago : tx.in)(`${a} ${tx.min}`);
  if (a < 600) return (m < 0 ? tx.ago : tx.in)(`${Math.floor(a / 60)} ${tx.h}${a % 60 ? ` ${a % 60} ${tx.min}` : ''}`);
  return new Date(t).toLocaleDateString(tx.html === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'long', timeZone: ZONE }) + ' ' + clock(t);
}
const inRoom = id => data.staff.filter(s => s.room === id), person = id => data.staff.find(s => s.id === id), room = id => data.rooms.find(r => r.id === id);
const isBad = s => s.status === 'error' || s.status === 'warn' || s.status === 'care';
const late = () => offline || !data || Date.now() - new Date(data.generated_at) > LATE;
const line = s => s.say || (s.status === 'ok' && new Date(s.next || 0) > Date.now() ? `${tx.nextRun} ${when(s.next)}` : tx[s.status]);

// ---------- panel ----------
const row = (mark, name, text, v) => el(v ? 'button' : 'div', { className: 'row', ...(v && { type: 'button', onclick: () => { stopTour(); go(v); } }) }, mark, el('strong', {}, name), text && el('span', {}, text));
const staffRow = s => el('li', {}, row(dot(s.status), say(s.name), line(s), { kind: 'staff', id: s.id }));
const chat = t => el('li', {}, el(t.link ? 'a' : 'div', { className: 'row', ...(t.link && { href: t.link, target: '_blank', rel: 'noopener' }) }, dot('claude'), el('strong', {}, t.title), el('span', {}, `Claude ${CHAT[t.status]}, ${when(t.since)}`)));
const post = m => el('li', { className: 'post' }, el('span', {}, `${m.from}, ${when(m.at)}`), el('p', {}, m.text));
const block = (title, items) => items.length ? [el('h3', {}, title), el('ul', {}, items)] : [];
const roomRow = r => {
  const b = row(el('i', { className: 'tint' }), say(r.name), null, { kind: 'room', id: r.id });
  b.style.setProperty('--c', r.color); b.append(el('em', { ariaHidden: 'true' }, inRoom(r.id).map(s => dot(s.status))));
  return el('li', {}, b);
};
const soon = n => (data.today || []).filter(x => new Date(x.t) > Date.now()).slice(0, n);

function draw() {
  const p = $('panel'), top = p.scrollTop, same = p.dataset.view === JSON.stringify(view) + lang;
  p.replaceChildren();
  if (!data) { p.append(el('h2', {}, tx.wait), el('p', {}, offline ? tx.lost : tx.waitText)); return; }
  const s = view.kind === 'staff' && person(view.id), r = view.kind === 'room' && room(view.id);
  const back = el('button', { type: 'button', className: 'back', onclick: () => { stopTour(); go(s ? { kind: 'room', id: s.room } : { kind: 'all' }); } }, tx.back);
  if (s) {
    p.append(back, el('h2', {}, say(s.name)), el('p', {}, say(room(s.room).name)), el('div', { className: 'state ' + s.status }, dot(s.status), el('div', {}, el('strong', {}, tx[s.status]), s.say && el('p', {}, s.say))));
    const facts = [...(s.facts || []), ...(!s.jobs ? [s.next && [tx.nextRun, when(s.next)], s.last && [tx.lastRun, when(s.last)]].filter(Boolean) : [])];
    if (facts.length) p.append(el('dl', {}, facts.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])));
    if (ADMIN) {
      p.append(...block('İşler', s.jobs.map(j => { const e = row(dot(j.status), j.name, [j.say, j.when].filter(Boolean).join(', ')); if (j.last || j.next) e.append(el('span', {}, [j.last && 'Son: ' + when(j.last), j.next && 'Sıradaki: ' + when(j.next)].filter(Boolean).join(' | '))); return el('li', {}, e); })),
        ...block('Projeler', s.work.map(([n, t]) => el('li', {}, row(dot('project'), n, 'Son değişiklik: ' + when(t))))), ...block('Son haberler', s.news.map(post)));
      if (s.id === 'mudur') p.append(...block('Claude sohbetleri', data.claude.map(chat)));
    }
  } else if (r) {
    const helpers = data.claude.filter(t => t.room === r.id);
    p.append(back, el('h2', {}, say(r.name)), el('p', {}, say(r.about)), ...block(tx.team, inRoom(r.id).map(staffRow)));
    if (helpers.length) p.append(...(ADMIN ? block('Bu odada çalışan Claude', helpers.map(chat)) : [el('p', { className: 'help' }, dot('claude'), tx.claude(helpers.length))]));
  } else {
    if (ADMIN) p.append(...block('Sorun olan masalar', data.staff.filter(isBad).sort((a, b) => (b.status === 'error') - (a.status === 'error')).map(staffRow)), ...block('Claude sohbetleri', data.claude.map(chat)));
    p.append(...block(tx.rooms, data.rooms.map(roomRow)),
      ...block(tx.next, soon(5).map(x => { const s = person(x.staff), e = row(el('time', {}, clock(x.t)), say(s.name), when(x.t), { kind: 'staff', id: s.id }); e.classList.add('due'); return el('li', {}, e); })));
    if (ADMIN) p.append(...block('Son bildirimler', data.feed.map(post)), ...block('Okunamayan kaynaklar', data.notes.map(n => el('li', {}, el('p', {}, n)))));
  }
  p.dataset.view = JSON.stringify(view) + lang;
  p.scrollTop = same ? top : 0;
}

// ---------- title, legend and the line of the day ----------
function status() {
  const old = late();
  document.body.classList.toggle('old', old && !!data);
  document.documentElement.lang = tx.html;
  $('title').replaceChildren(...tx.title.map(t => el('span', {}, t)));
  $('lang').textContent = tx.other; $('lang').hidden = ADMIN; $('lang').lang = lang === 'en' ? 'tr' : 'en';
  $('whole').textContent = tx.whole; $('tour').textContent = tour ? tx.stop : tx.tour;
  $('stale').hidden = !old || !data && !offline;
  $('stale').textContent = offline ? tx.lost : data ? tx.late(when(data.generated_at)) : '';
  if (!data) { $('intro').textContent = offline ? tx.lost : tx.wait; return; }
  $('intro').textContent = tx.intro(data.staff.length, data.rooms.length);
  const busy = data.claude.filter(t => t.status !== 'wait').length;
  $('legend').replaceChildren(...['error', 'warn', 'care', 'run', 'ok', 'pause', 'project'].map(k => [k, data.staff.filter(s => s.status === k).length]).filter(([, n]) => n)
    .map(([k, n]) => el('li', {}, dot(k), `${n} ${tx.legend[k] || tx[k].toLowerCase()}`)), ...(busy ? [el('li', {}, dot('claude'), tx.claudeAll(busy))] : []));
  const today = (data.today || []).filter(x => dayOf(x.t) === dayOf(Date.now())), track = $('track'), at = hourNow();
  $('dayname').textContent = tx.day;
  track.replaceChildren(...[0, 6, 12, 18, 24].map(h => { const n = el('span', {}, String(h).padStart(2, '0')); n.style.left = h / .24 + '%'; return n; }),
    ...today.map(x => { const s = person(x.staff), i = el('i', { className: new Date(x.t) < Date.now() ? 'past' : '' }); i.style.cssText = `left:${hourNow(x.t) / .24}%;--c:${room(s.room).color};--n:${data.rooms.findIndex(r => r.id === s.room)}`; return i; }),
    Object.assign(el('b'), { style: `left:${at / .24}%` }));
  track.onpointermove = track.onpointerdown = e => {
    const box = track.getBoundingClientRect(), h = (e.clientX - box.left) / box.width * 24, near = today.reduce((a, x) => abs(hourNow(x.t) - h) < abs(hourNow((a || x).t) - h) ? x : a || x, null);
    if (!near) return;
    $('daytext').textContent = `${clock(near.t)}  ${say(person(near.staff).name)}`; track.dataset.staff = near.staff;
  };
  const first = soon(1)[0];
  track.onpointerleave = () => { $('daytext').textContent = first ? `${clock(first.t)}  ${say(person(first.staff).name)}, ${when(first.t)}` : ''; };
  track.onclick = () => { if (track.dataset.staff) { stopTour(); go({ kind: 'staff', id: track.dataset.staff }); } };
  if (!track.matches(':hover')) track.onpointerleave();
}
function go(v, quiet) {
  view = v.kind !== 'all' && !v.id ? { kind: 'all' } : v;
  const h = view.kind === 'all' ? '#' : `#${view.kind}=${view.id}`;
  if ((location.hash || '#') !== h) history[quiet ? 'replaceState' : 'pushState'](null, '', h === '#' ? location.pathname + location.search : h);
  document.body.classList.toggle('near', view.kind !== 'all');
  $('whole').hidden = view.kind === 'all';
  draw(); office?.focus();
}
function fromHash() {
  const m = /^#(room|staff)=([a-z0-9]+)$/.exec(location.hash), known = m && data && (m[1] === 'room' ? room : person)(m[2]);
  go(known ? { kind: m[1], id: m[2] } : { kind: 'all' }, true);
}
function stopTour() { if (tour) { clearInterval(tour); tour = 0; status(); } }
function startTour() {
  let i = 0;
  const step = () => go(i < data.rooms.length ? { kind: 'room', id: data.rooms[i++].id } : (i = 0, { kind: 'all' }), true);
  tour = setInterval(step, 7000); step(); status();
}

// ---------- 3D ----------
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78 });
const box = new THREE.BoxGeometry(), ball = new THREE.SphereGeometry(1, 18, 12), bead = new THREE.SphereGeometry(1, 8, 6), cyl = new THREE.CylinderGeometry(1, 1, 1, 20), cone = new THREE.ConeGeometry(1, 1, 7);
/** Collects coloured shapes and turns them into one mesh, so a whole room is one draw call. */
class Kit {
  parts = [];
  add(geo, color, [x, y, z], [sx, sy, sz] = [1, 1, 1], [rx, ry, rz] = [0, 0, 0]) {
    if (geo === ball && max(sx, sy, sz) < .2) geo = bead;
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)));
    this.parts.push([g, new THREE.Color(color)]);
    return this;
  }
  mesh(shadow = true) {
    const n = this.parts.reduce((a, [g]) => a + g.attributes.position.count, 0);
    const p = new Float32Array(n * 3), m = new Float32Array(n * 3), c = new Float32Array(n * 3), out = new THREE.BufferGeometry();
    let i = 0;
    for (const [g, k] of this.parts) {
      p.set(g.attributes.position.array, i); m.set(g.attributes.normal.array, i);
      for (const e = i + g.attributes.position.count * 3; i < e; i += 3) { c[i] = k.r; c[i + 1] = k.g; c[i + 2] = k.b; }
      g.dispose();
    }
    out.setAttribute('position', new THREE.BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.BufferAttribute(m, 3)); out.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const r = new THREE.Mesh(out, material);
    r.castShadow = shadow; r.receiveShadow = true;
    return r;
  }
}
/** Block with round corners seen from above and a soft edge. */
function slab(w, h, d, r = .15, b = .05) {
  const x = w / 2 - b, y = d / 2 - b, q = min(r, x, y), s = new THREE.Shape();
  s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.quadraticCurveTo(x, -y, x, -y + q); s.lineTo(x, y - q); s.quadraticCurveTo(x, y, x - q, y);
  s.lineTo(-x + q, y); s.quadraticCurveTo(-x, y, -x, y - q); s.lineTo(-x, -y + q); s.quadraticCurveTo(-x, -y, -x + q, -y);
  return new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 5 }).rotateX(-PI / 2).translate(0, b, 0);
}
const capsule = (r, l) => new THREE.CapsuleGeometry(r, l, 5, 14);
function paint(w, h, f) {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

const SIZE = 9, PITCH = 11, EDGE = PITCH + SIZE / 2 + 2.3;
const PLACE = { yonetim: [-1, -1], studyo: [0, -1], yayin: [1, -1], uygulama: [-1, 0], finans: [1, 0], muhendislik: [-1, 1], urun: [0, 1], sistem: [1, 1] };
const SKIN = ['#f2c29b', '#e0a577', '#b87748', '#8a5431', '#f6d0b1'], HAIR = ['#2a211d', '#5b3620', '#e5b93c', '#b5452b', '#171a20', '#8b6a49'];

function plant(k, x, z, s = 1) {
  k.add(cyl, '#b9623f', [x, .35 * s, z], [.38 * s, .7 * s, .38 * s]);
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, t = .35 + (i % 3) * .28;
    k.add(ball, ['#2f8f57', '#257a49', '#3ba466'][i % 3], [x + sin(a) * .42 * s, (1.15 + (i % 3) * .22) * s, z + cos(a) * .42 * s], [.13 * s, .62 * s, .2 * s], [cos(a) * t, 0, -sin(a) * t]);
  }
}
function tree(k, x, z) {
  k.add(slab(1.7, .7, 1.7, .3), '#f1efe8', [x, 0, z]).add(cyl, '#7c5233', [x, 1.5, z], [.17, 1.8, .17]);
  for (const [a, b, c, r] of [[0, 3, 0, 1.15], [.75, 2.6, .3, .8], [-.7, 2.7, -.2, .85], [.1, 2.6, .8, .75], [0, 3.8, -.1, .75]]) k.add(ball, r > .8 ? '#37a05f' : '#2c8a50', [x + a, b, z + c], [r, r, r]);
}
function desk(k, x, z, w, top, side) {
  k.add(slab(w, .14, 1.7, .12), top, [x, 1.28, z]).add(box, side, [x, .68, z + .62], [w - .3, 1.15, .1])
    .add(box, side, [x - w / 2 + .15, .65, z], [.1, 1.3, 1.4]).add(box, side, [x + w / 2 - .15, .65, z], [.1, 1.3, 1.4]);
}
function seat(k, x, z, color, i) {   // chair, laptop, cup, papers of one person; the person looks towards +z
  k.add(slab(1.15, .18, 1, .25), '#23292b', [x, .75, z]).add(slab(1.1, .16, 1.25, .3), '#23292b', [x, 1, z - .55], [1, 1, 1], [-PI / 2 + .12, 0, 0]).add(cyl, '#23292b', [x, .4, z], [.09, .75, .09]).add(cyl, '#23292b', [x, .06, z], [.5, .08, .5]);
  k.add(box, '#dfe3e3', [x, 1.45, z + 1.2], [.95, .05, .62]).add(box, '#eef1f0', [x, 1.75, z + 1.58], [.95, .62, .05], [.28, 0, 0]).add(ball, color, [x, 1.76, z + 1.62], [.08, .08, .03]);
  if (i % 2) k.add(cyl, color, [x + .82, 1.56, z + 1.35], [.12, .28, .12]);
  else k.add(box, '#ffffff', [x - .85, 1.44, z + 1.25], [.45, .03, .6], [0, .3, 0]);
}
const PROPS = {
  yonetim(k) {
    k.add(box, '#7a4a2b', [3.6, 1.5, -3.6], [1.3, 3, .6]);
    for (let y = 0; y < 3; y++) for (let i = 0; i < 6; i++) k.add(box, ['#c6392c', '#1f7a50', '#e8a02c', '#3f74e0'][(i + y) % 4], [3.12 + i * .19, .75 + y * .9, -3.3], [.14, .55 + (i % 3) * .07, .35]);
  },
  studyo(k) {
    k.add(box, '#20262a', [3.5, 2.3, 3], [.8, .55, .55], [0, .7, 0]).add(cyl, '#20262a', [3.15, 2.3, 2.7], [.2, .5, .2], [PI / 2, 0, .85]).add(ball, '#e0473a', [3.62, 2.65, 3.1], [.08, .08, .08]);
    for (const a of [0, 2.1, 4.2]) k.add(cyl, '#3a4247', [3.5 + sin(a) * .35, 1, 3 + cos(a) * .35], [.045, 2.1, .045], [-cos(a) * .33, 0, sin(a) * .33]);
    k.add(cyl, '#3a4247', [-3.9, 1.5, 3.3], [.05, 3, .05]).add(box, '#fff6d8', [-3.8, 3, 3.2], [1, .75, .2], [-.2, .8, 0]);
  },
  yayin(k) {
    k.add(cyl, '#3a4247', [3.6, 1, 3.3], [.06, 2, .06]).add(new THREE.CylinderGeometry(.2, .62, 1.1, 20), '#e36aa5', [3.6, 2.1, 3.3], [1, 1, 1], [0, .8, -PI / 2 + .1]).add(ball, '#ffffff', [3.9, 2.05, 3], [.16, .16, .16]);
  },
  uygulama(k) {
    k.add(slab(1.3, 2.7, .22, .1), '#1b2226', [3.5, .15, 3.4], [1, 1, 1], [0, .5, 0]).add(box, '#5b8cf0', [3.56, 1.55, 3.51], [1.1, 2.2, .03], [0, .5, 0]);
    for (let i = 0; i < 6; i++) k.add(box, ['#ffffff', '#ffd25c', '#8ee0b2'][i % 3], [3.57 + (i % 2 - .5) * .46 * cos(.5), 2.15 - (i >> 1) * .5, 3.535 - (i % 2 - .5) * .46 * sin(.5)], [.32, .32, .03], [0, .5, 0]);
  },
  finans(k) {
    k.add(slab(1.4, 1.5, 1.2, .1), '#465157', [3.5, 0, 3.4]).add(cyl, '#c9d2d3', [3.5, .8, 4.03], [.3, .08, .3], [PI / 2, 0, 0]);
    [.5, .9, .7, 1.3].forEach((h, i) => k.add(box, i === 3 ? '#2f9e6b' : '#a5d9bf', [3.05 + i * .3, 1.5 + h / 2, 3.4], [.22, h, .3]));
  },
  muhendislik(k) {
    k.add(slab(1.9, .15, 1.2, .08), '#a9764a', [3.3, 1.1, 3.3]).add(box, '#5b4632', [2.55, .55, 3.3], [.12, 1.1, 1]).add(box, '#5b4632', [4.05, .55, 3.3], [.12, 1.1, 1]);
    k.add(new THREE.TorusGeometry(.36, .13, 10, 24), '#8d989c', [3.3, 1.78, 3.3], [1, 1, 1], [0, .5, 0]);
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; k.add(box, '#8d989c', [3.3 + cos(a) * .53 * cos(.5), 1.78 + sin(a) * .53, 3.3 - cos(a) * .53 * sin(.5)], [.17, .17, .22], [0, .5, a]); }
  },
  urun(k) {
    k.add(cyl, '#7a5bd6', [3.5, .1, 3.4], [.6, .2, .6]).add(cyl, '#3a4247', [3.5, .6, 3.4], [.07, 1, .07]).add(ball, '#6aa9e8', [3.5, 1.8, 3.4], [.78, .78, .78]);
    for (const [a, b, r] of [[.3, .2, .42], [1.5, -.2, .34], [.9, .75, .36], [2.3, .4, .4], [-.5, -.3, .36]]) k.add(ball, '#4cab6c', [3.5 + sin(a) * cos(b) * .5, 1.8 + sin(b) * .5, 3.4 + cos(a) * cos(b) * .5], [r, r, r]);
  },
  sistem(k) {
    for (const x of [2.7, 3.8]) {
      k.add(slab(.95, 2.6, 1, .06), '#1d2528', [x, 0, 3.4]);
      for (let i = 0; i < 6; i++) k.add(box, '#35424a', [x, .4 + i * .37, 3.91], [.78, .26, .03]).add(ball, i % 3 ? '#5fe0a0' : '#ffd25c', [x + .28, .4 + i * .37, 3.94], [.045, .045, .03]);
    }
  },
};

/** One worker: body, head and two arms that move. */
function figure(color, n, claude = false) {
  const g = new THREE.Group(), skin = SKIN[(n * 7 + 1) % SKIN.length], hair = HAIR[(n * 5 + 2) % HAIR.length], style = n % 6;
  const body = new Kit().add(capsule(.44, .5), color, [0, 1.55, 0], [1, 1, .86]).add(cyl, skin, [0, 2.14, 0], [.15, .2, .15]);
  const legs = [-1, 1].map(s => {
    const l = new Kit().add(capsule(.17, .5), '#1d2833', [0, -.42, 0]).add(ball, '#f4f7f5', [0, -.84, .09], [.2, .14, .31]).mesh(false);
    l.position.set(s * .21, 1, 0); l.visible = claude;
    return l;
  });
  const h = new Kit().add(ball, skin, [0, .55, 0], [.62, .6, .58]).add(ball, skin, [-.61, .5, 0], [.1, .14, .1]).add(ball, skin, [.61, .5, 0], [.1, .14, .1])
    .add(ball, skin, [0, .44, .6], [.07, .06, .07]).add(ball, '#e98f7c', [-.34, .36, .46], [.1, .06, .05], [0, -.6, 0]).add(ball, '#e98f7c', [.34, .36, .46], [.1, .06, .05], [0, .6, 0]);
  for (const s of [-1, 1]) h.add(ball, '#1d1a19', [s * .22, .54, .545], [.066, .09, .04]).add(ball, '#fff', [s * .22 + .025, .575, .583], [.02, .022, .012]).add(box, claude ? '#8a3c20' : hair, [s * .22, .72, .55], [.19, .04, .05], [-.2, s * .3, -s * .08]);
  h.add(new THREE.TorusGeometry(.1, .022, 6, 12, PI), '#7c3327', [0, .33, .56], [1, .8, 1], [-.2, 0, PI]);
  const dome = new THREE.SphereGeometry(1, 20, 10, 0, 2 * PI, 0, PI * .5), cap = c => h.add(dome, c, [0, .6, -.05], [.67, .62, .64], [-.3, 0, 0]);
  if (claude) { cap('#d97757'); h.add(ball, '#d97757', [0, .74, .5], [.42, .05, .32]); }
  else if (style === 0) { cap(hair); h.add(ball, hair, [.15, 1.08, .25], [.42, .2, .32]); }
  else if (style === 1) { cap(hair); h.add(ball, hair, [0, 1.3, -.1], [.26, .26, .26]); }
  else if (style === 2) { cap(hair); for (const s of [-1, 1]) h.add(ball, hair, [s * .56, .3, -.16], [.18, .5, .32]); h.add(ball, hair, [0, .35, -.42], [.5, .55, .24]); }
  else if (style === 3) { cap(hair); for (let i = 0; i < 9; i++) h.add(ball, hair, [cos(i * .7) * .42, .98 + (i % 2) * .13, sin(i * .7) * .4 - .05], [.24, .24, .24]); }
  else if (style === 4) { cap(color); h.add(new THREE.TorusGeometry(.63, .075, 8, 26), color, [0, .66, -.04], [1, .95, 1], [PI / 2 - .3, 0, 0]).add(ball, '#fff', [0, 1.23, -.24], [.13, .13, .13]); }
  else { cap(hair); h.add(new THREE.TorusGeometry(.69, .05, 8, 20, PI), '#23292b', [0, .55, -.02]); for (const s of [-1, 1]) h.add(ball, '#23292b', [s * .68, .5, 0], [.11, .2, .2]); }
  if (n % 4 === 0 && !claude) for (const s of [-1, 1]) h.add(new THREE.TorusGeometry(.15, .022, 6, 18), '#1d1a19', [s * .22, .54, .6], [1, 1, 1], [0, s * .25, 0]);
  const head = h.mesh(); head.position.y = 2.12;
  const arms = [-1, 1].map(s => {
    const a = new Kit().add(capsule(.13, .48), color, [0, -.3, 0]).add(ball, skin, [0, -.7, 0], [.14, .15, .14]).mesh(false);
    a.position.set(s * .5, 1.88, 0);
    return a;
  });
  g.add(body.mesh(), head, ...arms, ...legs);
  return Object.assign(g, { head, arms, legs, n });
}
const SIGN = Object.fromEntries(Object.entries({ error: ['!', '#d63d2f'], warn: ['!', '#e39a17'], care: ['…', '#e39a17'], pause: ['II', '#68736e'], run: ['▶', '#1f9a62'], ask: ['?', '#d97757'] }).map(([k, [t, c]]) => [k, () => paint(128, 128, x => {
  x.fillStyle = '#0b0d0d'; x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(64, 64, 52, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.font = `800 ${t === 'II' ? 54 : 68}px Archivo, system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, t === '▶' ? 69 : 64, 69);
})]));

function build3d() {
  const canvas = $('c'), gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false;
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.02;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 1, 5, 260);
  const air = new THREE.HemisphereLight('#fffaf0', '#c9bba4', 2.3); scene.add(air);
  const sun = new THREE.DirectionalLight('#fff0d6', 1.95);
  sun.position.set(-14, 34, 20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; sun.shadow.radius = 5;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 80 });
  scene.add(sun);

  // floor, outer walls with windows, lounge
  const wood = paint(1024, 1024, (x, w) => {
    for (let r = 0; r < 32; r++) for (let i = -1; i < 5; i++) { const t = (r * 53 + i * 97) % 11; x.fillStyle = `hsl(36 ${30 + t}% ${78 + t * .45}%)`; x.fillRect(i * 256 + (r % 3) * 85, r * 32, 255, 31.2); }
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(EDGE * 2, EDGE * 2), new THREE.MeshStandardMaterial({ map: wood, roughness: .7 }));
  floor.rotation.x = -PI / 2; floor.receiveShadow = true; scene.add(floor);
  const base = new Kit().add(box, '#16212c', [0, -.36, 0], [EDGE * 2 + .5, .7, EDGE * 2 + .5]), panes = new Kit();
  const wall = 5.2, out = EDGE + .12;
  for (const side of [0, 1]) {
    const put = (kit, c, a, y, w, h, d, off = 0) => side ? kit.add(box, c, [-out + off, y, a], [d, h, w]) : kit.add(box, c, [a, y, -out + off], [w, h, d]);
    put(base, '#f4f7f5', 0, .6, EDGE * 2 + .5, 1.2, .3); put(base, '#f4f7f5', 0, wall - .3, EDGE * 2 + .5, .7, .3); put(base, '#cfd8d4', 0, .2, EDGE * 2, .4, .12, .2);
    for (let i = 0; i <= 6; i++) put(base, '#f4f7f5', -EDGE + .9 + i * (EDGE * 2 - 1.8) / 6, wall / 2, 2, wall, .3);
    for (let i = 0; i < 6; i++) { const a = -EDGE + .9 + (i + .5) * (EDGE * 2 - 1.8) / 6; put(panes, '#ffffff', a, 2.9, 4.2, 3.4, .06); put(base, '#111b26', a, 2.9, .09, 3.4, .16); put(base, '#111b26', a, 3.1, 4.2, .09, .16); }
  }
  const sky = new THREE.MeshBasicMaterial({ toneMapped: false }), glassWall = panes.mesh(false); glassWall.material = sky; scene.add(glassWall);
  const roof = new THREE.Mesh(new THREE.PlaneGeometry(15, 2.6), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, side: THREE.DoubleSide, map: paint(1500, 260, (x, w, h) => { x.font = '700 220px Archivo, system-ui'; x.letterSpacing = '-8px'; x.textBaseline = 'middle'; x.fillStyle = '#86f0c4'; x.fillText('Erdevir Labs', 20, h / 2 + 8); }) }));
  roof.position.set(-6.2, wall + 1.25, -out); scene.add(roof);
  base.add(cyl, '#c8f5e0', [0, .03, 0], [4.1, .06, 4.1]).add(cyl, '#86f0c4', [0, .02, 0], [4.35, .05, 4.35]);
  const sofa = (x, z, ry) => { const q = new Kit(); for (const [g, p] of [[slab(3.1, .55, 1.3, .25, .1), [0, .25, 0]], [slab(3.1, 1, .45, .2, .1), [0, .45, -.55]], [slab(.45, .8, 1.3, .2, .1), [-1.5, .25, 0]], [slab(.45, .8, 1.3, .2, .1), [1.5, .25, 0]]]) q.add(g, '#1b2b3b', p); q.add(slab(.8, .2, .75, .2, .08), '#86f0c4', [-.85, .8, -.25], [1, 1, 1], [1.2, 0, 0]); const m = q.mesh(); m.position.set(x, 0, z); m.rotation.y = ry; scene.add(m); };
  sofa(-.4, -2.5, 0); sofa(-2.6, -.1, PI / 2);
  base.add(cyl, '#c9925a', [0, .75, 0], [.95, .12, .95]).add(cyl, '#c9925a', [0, .38, 0], [.12, .75, .12]).add(box, '#1f6b4a', [.2, .84, .1], [.5, .06, .36], [0, .5, 0]).add(cyl, '#fff', [-.35, .92, -.2], [.12, .22, .12]);
  base.add(slab(3.4, 1.5, 1, .15), '#111b26', [2.9, 0, 2.9], [1, 1, 1], [0, PI / 4, 0]).add(slab(3.6, .12, 1.25, .15), '#86f0c4', [2.9, 1.5, 2.9], [1, 1, 1], [0, PI / 4, 0]);
  base.add(slab(1.9, 1.35, .9, .1), '#22313f', [2.4, 0, -3.7]).add(slab(2, .1, 1, .1), '#f4f7f5', [2.4, 1.35, -3.7]).add(slab(.75, .85, .6, .1), '#111b26', [2.1, 1.45, -3.75]).add(ball, '#86f0c4', [2.1, 2, -3.43], [.07, .07, .04]);   // coffee
  for (let i = 0; i < 3; i++) base.add(cyl, '#ffffff', [2.75 + i * .22, 1.56, -3.6], [.09, .2, .09]);
  tree(base, -3.6, 3.6); plant(base, 4.6, -4.4, 1.2); plant(base, 5.5, 15.9); plant(base, -5.5, 15.9, 1.2); plant(base, 15.9, 5.5, 1.2); plant(base, 15.9, -5.5); plant(base, -5.5, -16.6, 1.3); plant(base, -16.6, -5.5, 1.3);
  scene.add(base.mesh());
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3, .85), new THREE.MeshStandardMaterial({ roughness: .8, map: paint(720, 204, (x, w, h) => { x.fillStyle = '#111b26'; x.fillRect(0, 0, w, h); x.fillStyle = '#f4f7f5'; x.font = '680 96px Archivo, system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Erdevir Labs', w / 2, h / 2 + 6); }) }));
  sign.position.set(2.9 + .52 * sin(PI / 4), .78, 2.9 + .52 * cos(PI / 4)); sign.rotation.y = PI / 4; scene.add(sign);

  const glass = new THREE.MeshStandardMaterial({ color: '#dff3ee', transparent: true, opacity: .13, roughness: .2, depthWrite: false });
  const rooms = {}, staff = {}, guests = new Map(), signs = {}, tags = $('tags'), hits = [];
  // floor lamps with their pool of light, seen after sunset
  const shade = new THREE.MeshBasicMaterial({ toneMapped: false }), pool = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, map: paint(256, 256, x => { const q = x.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, '#ffc070'); q.addColorStop(.45, '#8a5a24'); q.addColorStop(1, '#000'); x.fillStyle = q; x.fillRect(0, 0, 256, 256); }) });
  function lamp(kit, parent, x, z) {
    kit.add(cyl, '#111b26', [x, 1.55, z], [.05, 3.1, .05]).add(cyl, '#111b26', [x, .05, z], [.4, .1, .4]);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(.28, .5, .6, 18), shade); s.position.set(x, 3.2, z); parent.add(s);
  }
  const glow = (parent, s) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(s, s), pool); p.rotation.x = -PI / 2; p.position.y = .1; p.renderOrder = 1; parent.add(p); };
  glow(scene, 13);
  const mixed = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);
  function daylight() {
    const h = HOUR ?? hourNow(), up = x => min(1, max(0, x)), day = up((h - 6.7) / 1.6) * up((19 - h) / 1.8), dusk = 1 - abs(day * 2 - 1);
    sun.color.copy(mixed('#c5cdf5', '#fff0d6', day)).lerp(new THREE.Color('#ffab70'), dusk * .7); sun.intensity = .95 + day * 1;
    air.color.copy(mixed('#d3d3e8', '#fffaf0', day)); air.groundColor.copy(mixed('#a98f78', '#c9bba4', day)); air.intensity = 1.5 + day * .75;
    sky.color.copy(mixed('#1d3c60', '#a8d6f5', day)).lerp(new THREE.Color('#f5a673'), max(0, dusk - .35) * 1.1);
    shade.color.copy(mixed('#ffd79a', '#e9e4d6', day)); pool.opacity = (1 - day) * .62;
  }
  const signTex = k => signs[k] ||= SIGN[k]();
  const setSign = (f, k) => {
    if (f.mark === k) return;
    f.mark = k;
    if (!f.sign) { f.sign = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false })); f.sign.renderOrder = 5; f.add(f.sign); }
    f.sign.visible = !!SIGN[k];
    if (SIGN[k]) { f.sign.material.map = signTex(k); f.sign.material.needsUpdate = true; }
  };
  const spot = (i, n) => {     // desk places: two rows of three
    const row = n > 3 && i >= Math.ceil(n / 2) ? 1 : 0, first = n > 3 ? Math.ceil(n / 2) : n, k = row ? i - first : i, m = row ? n - first : first;
    return [(k - (m - 1) / 2) * 2.35 - (row ? .6 : 0), n > 3 ? (row ? .55 : -3.25) : -2.1];
  };

  function addRoom(r) {
    const [cx, cz] = PLACE[r.id].map(v => v * PITCH), g = new THREE.Group(), k = new Kit(), H = SIZE / 2, people = inRoom(r.id), dark = '#1c2522';
    const tint = new THREE.Color(r.color).lerp(new THREE.Color('#ffffff'), .72).getStyle();
    k.add(slab(SIZE - .5, .07, SIZE - .5, .3, .02), tint, [0, 0, 0]);
    const post = (x, z, h) => k.add(box, dark, [x, h / 2, z], [.11, h, .11]);
    const pane = (x, z, w, h, turn) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass); m.position.set(x, h / 2, z); if (turn) m.rotation.y = PI / 2; g.add(m); };
    for (const t of [-1, -1 / 3, 1 / 3, 1]) { post(t * H, -H, 3.5); post(-H, t * H, 3.5); }
    for (const y of [.06, 3.45]) k.add(box, dark, [0, y, -H], [SIZE, .11, .11]).add(box, dark, [-H, y, 0], [.11, .11, SIZE]);
    pane(0, -H, SIZE, 3.5); pane(-H, 0, SIZE, 3.5, true);
    for (const t of [-1, 0, 1]) post(H, t * H, 1.2);      // low sides towards the camera, door in the front
    k.add(box, dark, [H, 1.2, 0], [.11, .09, SIZE]); pane(H, 0, SIZE, 1.2, true);
    for (const s of [-1, 1]) { post(s * 1.3, H, 1.2); k.add(box, dark, [s * (H + 1.3) / 2, 1.2, H], [H - 1.3, .09, .11]); pane(s * (H + 1.3) / 2, H, H - 1.3, 1.2); }
    plant(k, -3.8, 3.7, .9); PROPS[r.id]?.(k); glow(g, 12); lamp(k, g, r.id === 'yonetim' ? -3.9 : 3.95, -3.9);
    const spots = people.map((_, i) => spot(i, people.length)), boss = r.id === 'yonetim';
    for (const z of new Set(spots.map(s => s[1]))) {
      const xs = spots.filter(s => s[1] === z).map(s => s[0]), a = min(...xs) - 1.25, b = max(...xs) + 1.25;
      desk(k, (a + b) / 2, z + 1.15, b - a, boss ? '#8f5630' : '#e2b67c', boss ? '#5e3519' : r.color);
    }
    spots.forEach(([x, z], i) => seat(k, x, z, r.color, i));
    g.add(k.mesh());
    const c = Object.assign(document.createElement('canvas'), { width: 768, height: 336 }), tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const board = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })), frame = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color: dark }));
    board.position.set(-.9, 4.05, -H + .16); frame.position.set(-.9, 4.05, -H + .07); frame.scale.set(5, 2.3, .14); g.add(board, frame);
    g.position.set(cx, 0, cz); scene.add(g);
    const hit = new THREE.Mesh(box, new THREE.MeshBasicMaterial()); hit.visible = false; hit.scale.set(SIZE, 1, SIZE); hit.position.set(cx, .5, cz); hit.userData = { kind: 'room', id: r.id }; hit.updateMatrixWorld(); hits.push(hit);
    const tag = el('button', { type: 'button', className: 'room', onclick: () => go({ kind: 'room', id: r.id }) }); tag.style.setProperty('--c', r.color); tags.append(tag); hit.userData.tag = tag;
    people.forEach((s, i) => {
      const f = figure(boss && !i ? '#1b2b3b' : r.color, Object.keys(staff).length);
      f.position.set(cx + spots[i][0], 0, cz + spots[i][1]); scene.add(f);
      const h = new THREE.Mesh(box, hit.material); h.visible = false; h.scale.set(1.5, 2.6, 1.4); h.position.copy(f.position).setY(2); h.userData = { kind: 'staff', id: s.id }; h.updateMatrixWorld(); hits.push(h);
      const who = el('div', { className: 'who' }, say(s.name)), talk = el('div', { className: 'bubble' }); tags.append(who, talk);
      staff[s.id] = { f, who, talk, room: r.id, pos: f.position, home: [f.position.x, f.position.z] };
    });
    rooms[r.id] = { c, tex, tag, g, x: cx, z: cz };
  }
  function drawBoard(r) {
    const { c, tex } = rooms[r.id], x = c.getContext('2d'), people = inRoom(r.id), ink = { error: '#d63d2f', warn: '#e39a17', care: '#e39a17', run: '#1f9a62', pause: '#7d8883', ok: '#b9c8bf', project: '#d9d4c5' };
    x.fillStyle = '#f4f7f5'; x.fillRect(0, 0, 768, 336); x.fillStyle = r.color; x.fillRect(0, 0, 768, 78);
    x.fillStyle = '#fff'; x.font = '700 46px Archivo, system-ui'; x.textBaseline = 'middle'; x.fillText(say(r.name), 28, 42);
    const wide = people.length > 3, step = wide ? 74 : 78;
    people.slice(0, 6).forEach((s, i) => {
      const px = 28 + (wide ? i % 2 * 370 : 0), py = 128 + (wide ? i >> 1 : i) * step;
      x.fillStyle = ink[s.status]; x.beginPath(); x.arc(px + 15, py, 15, 0, 7); x.fill();
      x.fillStyle = '#1b2420'; x.font = '560 32px Archivo, system-ui'; x.fillText(say(s.name), px + 44, py + 2, wide ? 312 : 660);
    });
    tex.needsUpdate = true;
  }

  // Claude chats walk in from the lounge: through the corridor to the door of their room
  const lounge = i => [[1.5, 1.3], [-.9, 2], [.5, 2.9], [-1.9, 2.9], [2.9, .2], [1.7, 0]][i % 6];
  function route(from, room, i) {
    const r = rooms[room], door = r.z + PITCH / 2, col = r.x ? Math.sign(r.x) * PITCH / 2 : r.z > 0 ? PITCH / 2 : 0;
    return [from, [col, from[1]], [col, door], [r.x, door], [r.x - 2.4 + i * 1.35, r.z + 3.35]].filter((p, n, a) => !n || hypot(p[0] - a[n - 1][0], p[1] - a[n - 1][1]) > .1);
  }
  /** Someone without work gets a coffee and comes back to the desk. */
  const cups = [[2, -2.5], [3.1, -2.4]];
  function coffee() {
    const away = Object.values(staff).filter(m => m.trip), cup = cups.findIndex(c => !away.some(m => m.trip.cup === c)), idle = data.staff.filter(s => s.status === 'ok' && !staff[s.id].trip && view.id !== s.id);
    if (cup < 0 || !idle.length) return;
    const m = staff[idle[Math.floor(Math.random() * idle.length)].id], r = rooms[m.room], [hx, hz] = m.home, lane = r.x - 3.95;
    const way = [[hx, hz - .95], [lane, hz - .95], [lane, r.z + 2.8], [r.x, r.z + 3.4], ...route(cups[cup], m.room, 0).slice(0, -1).reverse()];
    m.trip = { cup: cups[cup], path: way, home: [...way].reverse().slice(1).concat([[hx, hz]]), rest: 0 };
  }
  /** One step along a path; false when the end is reached. */
  function walk(f, path, dt) {
    const to = path[0], [l, r] = f.arms;
    f.legs.forEach((g, i) => { g.visible = true; g.rotation.x = to ? sin(seconds * 9 + i * PI) * .6 : 0; });
    if (!to) { f.position.y = 0; return false; }
    const dx = to[0] - f.position.x, dz = to[1] - f.position.z, d = hypot(dx, dz), step = dt * 3.6, want = atan2(dx, dz);
    f.rotation.y += atan2(sin(want - f.rotation.y), cos(want - f.rotation.y)) * min(1, dt * 9);
    if (d <= step) { f.position.set(to[0], 0, to[1]); path.shift(); } else { f.position.x += dx / d * step; f.position.z += dz / d * step; }
    f.position.y = abs(sin(seconds * 9)) * .07; l.rotation.set(sin(seconds * 9) * .6, 0, .1); r.rotation.set(-l.rotation.x, 0, -.1); f.head.rotation.set(0, sin(seconds * 1.3) * .12, 0);
    return true;
  }
  function visitors() {
    const seen = new Set(), used = {};
    data.claude.forEach((t, i) => {
      const key = t.link || t.title || i, room = t.status === 'wait' ? null : t.room, slot = room ? (used[room] = (used[room] ?? -1) + 1) : i;
      seen.add(key);
      let v = guests.get(key);
      if (!v) {
        const f = figure('#d97757', guests.size * 2 + 1, true), [x, z] = lounge(i);
        f.position.set(x, 0, z); scene.add(f);
        v = { f, at: 'lounge', path: [], who: el('div', { className: 'who' }, 'Claude'), talk: el('div', { className: 'bubble' }) };
        tags.append(v.who, v.talk); guests.set(key, v);
      }
      const goal = (room || 'lounge') + slot;
      if (v.goal !== goal) {
        const here = [v.f.position.x, v.f.position.z], home = lounge(i);
        let p = v.room ? route(home, v.room, 0).reverse().slice(1) : [home];
        if (room) p = [...(v.room ? p : []), ...route(v.room ? home : here, room, min(slot, 3)).slice(1)];
        Object.assign(v, { goal, room, path: v.goal || room ? p : [] });
        if (CALM.matches && v.path.length) { const e = v.path.pop(); v.f.position.set(e[0], 0, e[1]); v.path = []; }
      }
      v.talk.textContent = t.title || tx.claudeBusy; setSign(v.f, t.status === 'ask' ? 'ask' : '');
    });
    for (const [key, v] of guests) if (!seen.has(key)) { scene.remove(v.f); v.who.remove(); v.talk.remove(); guests.delete(key); }
  }

  // ---------- camera ----------
  const now = { x: 0, y: 1, z: 0, az: PI / 4, el: .66, d: 90 }, goal = { ...now };
  let W = 1, Hh = 1, wake = 0, fit = 90;
  function measure() {
    W = canvas.parentElement.clientWidth; Hh = canvas.parentElement.clientHeight;
    gl.setPixelRatio(min(devicePixelRatio, W < 700 ? 1.75 : 2)); gl.setSize(W, Hh, false);
    cam.aspect = W / Hh; cam.updateProjectionMatrix();
    const t = Math.tan(cam.fov * PI / 360);
    fit = max(26.2 / (t * cam.aspect), (W < 700 ? 17.5 : 21.5) / t) * (W < 700 ? .96 : 1);
    focus();
  }
  function focus() {
    // rooms between the camera and the chosen one step aside
    const at = rooms[view.kind === 'staff' ? staff[view.id]?.room : view.id];
    for (const r of Object.values(rooms)) r.g.visible = !at || r === at || r.x < at.x || r.z < at.z;
    for (const s of Object.values(staff)) s.f.visible = rooms[s.room].g.visible;
    gl.shadowMap.needsUpdate = true;
    goal.az = now.az = atan2(sin(now.az), cos(now.az));
    if (view.kind === 'staff' && staff[view.id]) { const p = staff[view.id].pos; Object.assign(goal, { x: p.x, y: 2.3, z: p.z + .4, d: fit * .2, az: .5, el: .36 }); }
    else if (view.kind === 'room' && rooms[view.id]) { const r = rooms[view.id]; Object.assign(goal, { x: r.x, y: 1.9, z: r.z - .3, d: fit * (W < 700 ? .3 : .36), az: .62, el: .56 }); }
    else Object.assign(goal, { x: 0, y: W < 700 ? 1.6 : .3, z: 0, d: fit, az: PI / 4, el: .62 });
    wake = 90;
  }
  const fingers = new Map(); let moved = 0, gap = 0;
  const limit = () => { goal.el = min(1.35, max(.2, goal.el)); goal.d = min(fit * 1.3, max(fit * .12, goal.d)); goal.x = min(18, max(-18, goal.x)); goal.z = min(18, max(-18, goal.z)); wake = 60; };
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); if (fingers.size === 1) moved = 0; gap = 0; stopTour(); });
  canvas.addEventListener('pointermove', e => {
    const p = fingers.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') hover(e); return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += abs(dx) + abs(dy); p[0] = e.clientX; p[1] = e.clientY;
    const slide = (dx, dy) => { const s = goal.d * 2 * Math.tan(cam.fov * PI / 360) / Hh, c = cos(goal.az), n = sin(goal.az); goal.x -= (dx * c + dy * n / sin(goal.el) * 1) * s; goal.z -= (-dx * n + dy * c / sin(goal.el)) * s; };
    if (fingers.size > 1) { const [a, b] = [...fingers.values()], g = hypot(a[0] - b[0], a[1] - b[1]); if (gap) goal.d *= gap / g; gap = g; slide(dx / 2, dy / 2); }
    else if (e.buttons & 2 || e.shiftKey) slide(dx, dy);
    else { goal.az -= dx * .006; goal.el += dy * .005; }
    limit();
  });
  const ray = new THREE.Raycaster();
  let hot = null;
  function aim(e) {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam);
    const list = ray.intersectObjects(hits), man = list.find(h => h.object.userData.kind === 'staff');
    return (view.kind === 'all' ? list.find(h => h.object.userData.kind === 'room') : man || list[0])?.object.userData;
  }
  function hover(e) {
    const t = aim(e); canvas.style.cursor = t ? 'pointer' : '';
    if (hot !== t?.tag) { hot?.classList.remove('hot'); hot = t?.tag; hot?.classList.add('hot'); }
  }
  const lift = e => {
    if (!fingers.delete(e.pointerId) || e.type !== 'pointerup' || moved > 8 || fingers.size) return;
    const t = aim(e);
    if (t) go({ kind: t.kind, id: t.id });
  };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('wheel', e => { e.preventDefault(); stopTour(); goal.d *= Math.exp(max(-60, min(60, e.deltaY)) * .004); limit(); }, { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());

  // ---------- every frame ----------
  const v3 = new THREE.Vector3();
  const pin = (node, x, y, z, show) => {
    if (show) { v3.set(x, y, z).project(cam); show = abs(v3.x) < 1.05 && abs(v3.y) < 1.1; }
    node.style.visibility = show ? 'visible' : 'hidden';
    if (show) node.style.transform = `translate(${(v3.x + 1) / 2 * W}px,${(1 - v3.y) / 2 * Hh}px) translate(-50%,-100%)`;
  };
  function pose(f, s, t) {
    const o = t + f.n * 1.7, [l, r] = f.arms, type = s === 'run' ? 13 : 0;
    let nod = sin(o * .7) * .04 + .06, turn = sin(o * .31) * .22, a = -1.02, b = -1.02;
    if (s === 'run') { nod = .16; turn = sin(o * .5) * .08; a += sin(o * type) * .09; b += cos(o * type * 1.1) * .09; }
    else if (s === 'error') { a = b = -2.75 + sin(o * 5) * .16; turn = sin(o * 4) * .22; nod = -.06; }
    else if (s === 'warn') { b = -2.7 + sin(o * 3) * .14; }
    else if (s === 'pause') { nod = .5 + sin(o * 1.2) * .035; turn = .25; }
    else if (sin(o * .23) > .9) { b = -1.9; nod = -.04; }
    f.head.rotation.set(nod, turn, 0); l.rotation.set(a, 0, .16); r.rotation.set(b, 0, -.16);
    f.children[0].scale.y = 1 + sin(o * 1.8) * .008;
  }
  let prev = 0, seconds = 0, slow = 0, born = CALM.matches ? 9 : 0, thirst = 4;
  const spring = t => t <= 0 ? .001 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
  function frame(ms) {
    requestAnimationFrame(frame);
    const idle = CALM.matches || late();
    if (ms - prev < 31 || idle && !wake) return;
    const dt = min(.1, (ms - prev) / 1000); prev = ms; wake = max(0, wake - 1);
    if (!idle) seconds += dt;
    const e = CALM.matches ? 1 : 1 - Math.exp(-dt * 5.5);
    for (const k in now) now[k] += (goal[k] - now[k]) * e;
    cam.position.set(now.x + sin(now.az) * cos(now.el) * now.d, now.y + sin(now.el) * now.d, now.z + cos(now.az) * cos(now.el) * now.d);
    cam.near = max(1, now.d - 60); cam.far = now.d + 90; cam.updateProjectionMatrix(); cam.lookAt(now.x, now.y, now.z); cam.updateMatrixWorld();
    let walking = born < 3;
    if (born < 3) {        // the office builds itself room by room
      born += dt;
      data.rooms.forEach((r, i) => { const q = spring((born - .25 - i * .13) / .55); rooms[r.id].g.scale.set(1, q, 1); for (const s of inRoom(r.id)) staff[s.id].f.scale.setScalar(spring((born - .6 - i * .13) / .45)); });
    }
    if (tour) goal.az += dt * .035;
    if (!idle && !document.hidden && seconds > thirst) { thirst = seconds + 7; coffee(); }
    for (const s of data.staff) {
      const m = staff[s.id], t = m.trip;
      if (!t) { pose(m.f, s.status, seconds); continue; }
      if (walk(m.f, t.path, dt)) { walking = true; continue; }
      if (t.home && !t.rest) t.rest = seconds + 7;
      if (t.home && seconds < t.rest && s.status === 'ok') { m.f.rotation.y += sin(seconds * .5) * .004; m.f.arms[0].rotation.set(-.2, 0, .1); m.f.arms[1].rotation.set(-1.5 - max(0, sin(seconds * 1.4)) * .7, 0, -.2); }
      else if (t.home) { t.path = t.home; t.home = null; }
      else { m.f.rotation.y = 0; m.f.legs.forEach(l => { l.visible = false; }); m.trip = null; walking = true; }
    }
    for (const v of guests.values()) {
      const f = v.f, [l, r] = f.arms;
      if (born < 2.4) f.scale.setScalar(spring((born - 1.6) / .5));
      else if (walk(f, v.path, dt)) { walking = true; continue; }
      {
        const want = v.room ? PI : .6; f.rotation.y += atan2(sin(want - f.rotation.y), cos(want - f.rotation.y)) * min(1, dt * 4); f.position.y = 0;
        l.rotation.x = -.9 + sin(seconds * 2 + f.n) * .06; r.rotation.x = f.mark === 'ask' ? -2.8 + sin(seconds * 3) * .2 : -.95; f.head.rotation.set(.15, sin(seconds * .6 + f.n) * .25, 0);
      }
    }
    const near = view.kind !== 'all', place = view.kind === 'staff' ? staff[view.id]?.room : view.id, scale = near ? .62 : 1.5;
    for (const r of data.rooms) pin(rooms[r.id].tag, rooms[r.id].x, 5.7, rooms[r.id].z - 1.5, !near && born > 1.2);
    for (const s of data.staff) {
      const m = staff[s.id]; if (!m) continue;
      const here = near && m.room === place, mine = view.kind === 'staff' && view.id === s.id, y = near ? 4.4 : 4.3, talks = mine || view.kind === 'room' && here && isBad(s) && ADMIN;
      if (m.f.sign) { m.f.sign.scale.setScalar(scale); m.f.sign.position.y = y + (s.status === 'error' && !idle ? abs(sin(seconds * 3)) * .25 : 0); if (talks) m.f.sign.visible = false; else m.f.sign.visible = !!SIGN[m.f.mark]; }
      pin(m.who, m.pos.x, 3.42, m.pos.z, here && view.kind === 'room' && !talks); pin(m.talk, m.pos.x, 3.65, m.pos.z, talks);
    }
    for (const v of guests.values()) {
      const p = v.f.position, here = near && v.room === place && !v.path.length;
      if (v.f.sign) { v.f.sign.scale.setScalar(scale); v.f.sign.position.y = near ? 3.75 : 4.3; }
      pin(v.who, p.x, 3.35, p.z, !near && v.path.length > 0); pin(v.talk, p.x, 3.5, p.z, here && view.kind === 'room');
    }
    if (walking || slow++ % 20 === 0) gl.shadowMap.needsUpdate = true;
    gl.render(scene, cam);
  }
  const key = () => data.staff.map(s => s.room + s.id).join();
  for (const r of data.rooms) addRoom(r);
  const made = key();
  new ResizeObserver(measure).observe(canvas.parentElement);
  const api = {
    focus,
    update() {
      if (key() !== made) return location.reload();   // a desk was added or removed
      for (const s of data.staff) { const m = staff[s.id]; setSign(m.f, s.status); m.who.textContent = say(s.name); m.talk.replaceChildren(el('strong', {}, say(s.name)), el('span', {}, line(s))); m.talk.className = 'bubble ' + s.status; }
      for (const r of data.rooms) {
        drawBoard(r);
        const bad = inRoom(r.id).filter(isBad).length, name = say(r.name);
        rooms[r.id].tag.replaceChildren(el('i'), el('span', { className: 'long' }, name), el('span', { className: 'short', ariaHidden: 'true' }, tx.short[r.id] || name), ...(bad ? [el('b', {}, ADMIN ? String(bad) : '…')] : []));
      }
      visitors(); daylight(); wake = 60;
    },
    wake() { wake = 60; }, info: () => gl.info.render,
  };
  api.update(); measure(); Object.assign(now, goal, { d: goal.d * 1.3, az: goal.az + .45, el: .9 });
  requestAnimationFrame(frame);
  return api;
}

// ---------- start ----------
async function load() {
  try {
    const r = await fetch(ADMIN ? '/api/office' : '/office/state.json', { cache: 'no-store', redirect: 'manual' });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    offline = false;
    if (d.generated_at) {
      const first = !data;
      data = d;
      if (first) {
        status();
        await Promise.all(['700 40px Archivo', '560 32px Archivo'].map(f => document.fonts.load(f, 'Aş'))).catch(() => {});
        try { office = build3d(); } catch (e) { console.error(e); document.body.classList.add('flat'); $('stale').textContent = tx.no3d; }
        fromHash();
      } else { office?.update(); draw(); }
    }
  } catch (e) { offline = true; if (data && !office) console.error(e); }
  if (!data) draw();
  status(); office?.wake();
}
$('whole').onclick = () => { stopTour(); go({ kind: 'all' }); };
$('tour').onclick = () => { if (tour) stopTour(); else if (data) startTour(); };
$('lang').onclick = () => {
  lang = lang === 'en' ? 'tr' : 'en'; tx = WORDS[lang];
  try { localStorage.setItem('office-lang', lang); } catch { /* storage is off */ }
  status(); draw(); office?.update();
};
addEventListener('popstate', () => { stopTour(); fromHash(); });
addEventListener('keydown', e => { if (e.key === 'Escape') { stopTour(); go({ kind: 'all' }); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
setInterval(() => { if (!document.hidden) load(); }, 30e3);
status();
load().then(() => { window.ofis = office; });
