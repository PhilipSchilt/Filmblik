// Filmkast: al je geziene films als dvd's in een boekenkast, per genre. Wordt pas geladen als je hem opent.
// Maten zijn in millimeters, zoals bij echte dvd's. De kast groeit mee: hoe meer films, hoe groter hij wordt naast de lamp en de kat.
const DVD = { w: 14, h: 190, d: 130 }, BAY = 800, WOOD = 24, PITCH = 238, TOP = 210, FOOT = 80, PER = 55;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), out = (t) => 1 - (1 - t) ** 3, both = (t) => (t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const RANKS = [[0, 'Lege kast'], [1, 'Eerste plankje'], [50, 'Filmkast'], [200, 'Verzameling'], [500, 'Videotheek'], [1000, 'Filmhuis'], [2500, 'Filmarchief']];
const CSS = `
#kast{position:fixed;inset:0;z-index:9;background:#17110c;color:#f3e6d2;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}
#kast canvas{position:absolute;inset:0;width:100%;height:100%;outline-offset:-3px}
#kast .kt{position:absolute;left:0;right:0;top:0;padding:calc(8px + env(safe-area-inset-top)) 12px 8px;display:flex;justify-content:space-between;pointer-events:none}
#kast button{pointer-events:auto;min-height:44px;padding:0 16px;border-radius:6px;background:#3a2618e6;color:#f3e6d2;font-weight:500;font-size:15px}#kast button:active{background:#5a3b24}
#kast .kb{position:absolute;left:0;right:0;bottom:0;padding:10px 16px calc(14px + env(safe-area-inset-bottom));text-align:center;pointer-events:none;text-shadow:0 1px 4px #000}
#kast .kb p{margin:0 auto;width:fit-content;max-width:100%;padding:5px 12px;border-radius:6px;background:#17110cd9;overflow-wrap:anywhere}#kast .kb div{display:flex;gap:8px;justify-content:center;margin-top:10px}#kast .kb div button{flex:0 1 150px;padding:0 6px}
#kast .shade{position:absolute;inset:0;background:#0b0705;opacity:0;transition:opacity .35s;pointer-events:none}#kast.uit .shade{opacity:.78;pointer-events:auto}
#kast .dv{position:absolute;left:50%;top:50%;transform-style:preserve-3d;will-change:transform;touch-action:none;cursor:grab}
#kast .dv>*,#kast .lid>*{position:absolute;backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden}
#kast .lid{backface-visibility:visible!important;-webkit-backface-visibility:visible!important;overflow:visible!important;transform-style:preserve-3d;transform-origin:0 50%;inset:0}
#kast .f{inset:0;border-radius:2px 5px 5px 2px;background:#111}#kast .f .pic{position:absolute!important;inset:0!important;left:0!important;width:100%!important;height:100%!important;translate:none!important;border-radius:0;box-shadow:none!important;filter:none!important}
#kast .glans::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,#fff3 0,#fff0 7%,#fff0 45%,#ffffff24 52%,#fff0 60%);box-shadow:inset 0 0 0 1px #fff2}
#kast .tekst{padding:7% 8%;font-size:clamp(12px,3.5cqw,15px);line-height:1.4;background:#191512;color:#eadfce}#kast .tekst h2{font-size:1.35em;line-height:1.15;margin:0 0 6px;color:#fff;font-weight:600;overflow-wrap:anywhere}#kast .tekst p{margin:0 0 8px}
#kast .bak{background:#0d0d0f}#kast .schijf{position:absolute;left:50%;top:50%;width:88%;aspect-ratio:1;translate:-50% -50%;border-radius:50%;overflow:hidden;background:#ccc;-webkit-mask:radial-gradient(circle,#0000 7.5%,#000 8%);mask:radial-gradient(circle,#0000 7.5%,#000 8%)}
#kast .schijf .pic{inset:auto!important;left:0!important;top:-25%!important;width:100%!important;height:150%!important}
#kast .schijf::after{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,#dfe3e8 0 17%,#fff0 17.500%),conic-gradient(#fff0,#fff6 8%,#fff0 16% 48%,#cff6 56%,#fff0 64%);box-shadow:inset 0 0 0 3px #e8ecf0}
#kast .open .schijf{animation:draai 2.6s .35s cubic-bezier(.3,.1,.3,1) infinite}@keyframes draai{to{rotate:360deg}}
@media(prefers-reduced-motion:reduce){#kast .open .schijf{animation:none}#kast .shade{transition:none}}`;

export async function open({ films, seen, at, genres, poster, more, back }) {
  const colors = await fetch('kast.json').then((r) => { if (!r.ok) throw Error('kast'); return r.json(); });
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const root = el('section'), cv = el('canvas'), top = el('div', 'kt'), bar = el('div', 'kb'), say = el('p'), acts = el('div'), shade = el('div', 'shade'), bye = el('button', '', 'Terug'), all = el('button', '', 'Hele kast');
  root.id = 'kast'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Filmkast');
  cv.setAttribute('role', 'img'); say.setAttribute('role', 'status'); acts.hidden = true; all.hidden = true;
  top.append(bye, all); bar.append(say, acts); root.append(el('style', '', CSS), cv, shade, top, bar); document.body.append(root);
  const g = cv.getContext('2d', { alpha: false }), font = getComputedStyle(document.body).fontFamily, stop = new AbortController(), on = (o, k, f, x) => o.addEventListener(k, f, { signal: stop.signal, ...x });

  // ---------- Indeling: elk genre begint op een eigen plank, volste genre bovenaan ----------
  const sets = new Map(genres.map(([id, name]) => [id, { name, l: [] }])), rest = { name: 'Overig', l: [] };
  // Een film staat op één plek. Animatie, documentaire en horror zeggen meer dan het eerste genre in de lijst.
  for (const f of seen) (sets.get([16, 99, 27].find((x) => f.g.includes(x)) ?? f.g.find((x) => sets.has(x))) || rest).l.push(f);
  const groups = [...sets.values(), ...(rest.l.length ? [rest] : [])].sort((a, b) => b.l.length - a.l.length), bays = [];
  for (const s of groups) {
    s.l.sort((a, b) => a.y - b.y || a.t.localeCompare(b.t, 'nl'));
    for (let k = 0; k === 0 || k < s.l.length; k += PER) bays.push({ name: s.name, first: !k, total: s.l.length, l: s.l.slice(k, k + PER) });
  }
  let vw, vh, cols, rows, W, H, box, fit, n = 0, slow = 0;
  const items = [];
  bays.forEach((b, bi) => b.l.forEach((f, k) => { const i = at.get(f.id), c = colors.slice(i * 12, i * 12 + 12) || '5a4a3a2a2018'; items.push({ f, i, bi, k, a: '#' + c.slice(0, 6), b: '#' + c.slice(6), n: n++, lean: 0 }); }));
  const per = bays.map(() => []); items.forEach((d) => per[d.bi].push(d));
  const light = (h) => (.299 * parseInt(h.slice(1, 3), 16) + .587 * parseInt(h.slice(3, 5), 16) + .114 * parseInt(h.slice(5), 16)) > 140;
  items.forEach((d) => (d.ink = light(d.a) ? '#15100c' : '#fff'));
  function layout() {
    vw = root.clientWidth; vh = root.clientHeight;
    const dpr = Math.min(2, devicePixelRatio || 1); cv.width = vw * dpr; cv.height = vh * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const want = clamp((vh - 130) / vw, .55, 1.8);
    for (cols = 2; ; cols++) { rows = Math.ceil(bays.length / cols); if ((rows * PITCH + TOP + FOOT) / (cols * (BAY + WOOD) + 500) <= want) break; }
    W = cols * (BAY + WOOD) + WOOD; H = TOP + rows * PITCH + WOOD + FOOT;
    box = { x: -330, y: -60, w: W + 560, h: H + 300 };
    fit = Math.min(vw / box.w, (vh - 120) / box.h);
  }
  const bayAt = (bi) => [WOOD + (bi % cols) * (BAY + WOOD), TOP + Math.floor(bi / cols) * PITCH + PITCH - 6];
  const place = (d) => { const [x, y] = bayAt(d.bi), last = d.k === per[d.bi].length - 1 && d.k > 1 && d.k < PER - 4; return { x: x + 8 + d.k * DVD.w + (last ? 25 : 0), y: y - DVD.h, tilt: last ? -.13 : 0 }; };

  // ---------- Camera ----------
  const cam = { x: 0, y: 0, s: 1 };
  let fly = null, vx = 0, vy = 0, need = true, raf = 0, t0 = performance.now(), prev = t0, held = null;
  const home = () => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 + 0, s: fit });
  const MAX = 4;
  function bound(c) {
    c.s = clamp(c.s, fit, MAX);
    const hw = vw / 2 / c.s, hh = (vh - 120) / 2 / c.s;
    c.x = box.w > 2 * hw ? clamp(c.x, box.x + hw, box.x + box.w - hw) : box.x + box.w / 2;
    c.y = box.h > 2 * hh ? clamp(c.y, box.y + hh, box.y + box.h - hh) : box.y + box.h / 2;
    return c;
  }
  const go = (to, ms = 750) => { vx = vy = 0; bound(to); if (calm) { Object.assign(cam, to); need = true; } else fly = { from: { ...cam }, to, t: performance.now(), ms }; hud(to.s); };
  const sx = (x) => (x - cam.x) * cam.s + vw / 2, sy = (y) => (y - cam.y) * cam.s + vh / 2, wx = (x) => (x - vw / 2) / cam.s + cam.x, wy = (y) => (y - vh / 2) / cam.s + cam.y;
  const zoom = (k, x, y) => { fly = null; const a = wx(x), b = wy(y); cam.s = clamp(cam.s * k, fit, MAX); cam.x = a - (x - vw / 2) / cam.s; cam.y = b - (y - vh / 2) / cam.s; bound(cam); need = true; hud(cam.s); };
  const count = `${items.length.toLocaleString('nl-NL')} ${items.length === 1 ? 'film' : 'films'}`, rank = RANKS.filter(([m]) => items.length >= m).pop()[1];
  let near = null;
  function hud(s) {
    const z = s > fit * 1.15; all.hidden = !z || !!held; if (held || z === near) return;
    near = z; say.textContent = !items.length ? 'Je kast is nog leeg. Swipe films naar rechts en ze komen hier te staan.' : z ? 'Tik op een dvd om hem eruit te halen.' : `${count} gezien. Tik op een plank om dichterbij te komen.`;
  }
  cv.setAttribute('aria-label', `Boekenkast met ${count}. ` + groups.map((s) => `${s.name}: ${s.l.length}`).join(', '));

  // ---------- Tekenen ----------
  const cut = new Map();
  function title(d, max) { // titel inkorten tot hij op de rug past; één keer per film
    let t = cut.get(d); if (t) return t;
    t = d.f.t; const w = (x) => g.measureText(x).width; if (w(t) > max) { while (t.length > 3 && w(t + '…') > max) t = t.slice(0, -1); t = t.trimEnd() + '…'; }
    cut.set(d, t); return t;
  }
  function rect(c, x, y, w, h) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  function room() {
    rect('#2b2018', 0, 0, vw, vh);
    const lx = sx(-185), ly = sy(H - 1420), r = Math.max(vw, vh, 2600 * cam.s), l = g.createRadialGradient(lx, ly, 0, lx, ly, r);
    l.addColorStop(0, '#ffc97a66'); l.addColorStop(.35, '#d88a3c26'); l.addColorStop(1, '#0000'); g.fillStyle = l; g.fillRect(0, 0, vw, vh);
    const fy = sy(H); if (fy < vh) { rect('#3b2413', 0, fy, vw, vh - fy); rect('#0005', 0, fy, vw, Math.max(1, 14 * cam.s)); for (let k = 1; k < 9; k++) rect('#0003', 0, fy + (k * k * 9 + 40) * cam.s, vw, Math.max(.6, 3 * cam.s)); }
  }
  function props() { // lamp en kat blijven even groot: daaraan zie je hoe groot de kast is geworden
    g.save(); g.translate(sx(0), sy(H)); g.scale(cam.s, cam.s);
    rect('#0e0b09', -193, -1330, 12, 1370); g.fillStyle = '#0e0b09'; g.beginPath(); g.ellipse(-187, 42, 110, 20, 0, 0, 7); g.fill();
    g.fillStyle = '#ffdc9c'; g.beginPath(); g.moveTo(-255, -1560); g.lineTo(-119, -1560); g.lineTo(-60, -1310); g.lineTo(-314, -1310); g.fill();
    g.translate(W + 105, 60); g.fillStyle = '#0b0908'; g.beginPath(); g.ellipse(0, -85, 62, 95, 0, 0, 7); g.ellipse(-8, -205, 44, 40, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(-50, -215); g.lineTo(-44, -270); g.lineTo(-14, -238); g.moveTo(34, -215); g.lineTo(30, -270); g.lineTo(0, -238); g.fill();
    g.strokeStyle = '#0b0908'; g.lineWidth = 18; g.lineCap = 'round'; g.beginPath(); g.moveTo(45, -14); g.quadraticCurveTo(125, -10, 100, -90); g.stroke();
    g.fillStyle = '#ffd35c'; g.beginPath(); g.ellipse(-24, -208, 6, 8, 0, 0, 7); g.ellipse(8, -208, 6, 8, 0, 0, 7); g.fill(); g.restore();
  }
  function spine(d, now) {
    if (held?.d === d) return;
    const p = place(d), s = cam.s, age = calm ? 1 : clamp((now - t0 - 250 - d.n / items.length * 1500) / 420, 0, 1);
    if (!age) return;
    const drop = (1 - out(age)) * 70, x = sx(p.x), y = sy(p.y - drop), w = DVD.w * s, h = DVD.h * s, tilt = p.tilt + d.lean;
    if (x > vw + h || x + w < -h || y > vh || y + h < 0) return;
    g.save(); g.globalAlpha = age;
    if (tilt) { g.translate(x, y + h); g.rotate(tilt); g.translate(-x, -y - h); }
    rect(d.a, x, y, w + .3, h); rect(d.b, x, y + h * .045, w, h * .035); rect(d.b, x, y + h * .86, w, h * .012);
    if (w > 2.5) { rect('#fff3', x, y, w * .13, h); rect('#0006', x + w * .84, y, w * .16 + .3, h); }
    if (w >= 9.5) {
      g.translate(x + w * .5, y + h * .11); g.rotate(Math.PI / 2); g.scale(s * 8 / 40, s * 8 / 40); g.font = `500 40px ${font}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = d.ink;
      g.fillText(title(d, 690), 0, 2);
    }
    g.restore();
    if (w >= 16 && !tilt) { g.fillStyle = d.ink; g.globalAlpha = .8 * age; g.font = `500 ${5 * s}px ${font}`; g.textAlign = 'center'; g.fillText(d.f.y, x + w / 2, y + h * .92); g.globalAlpha = 1; }
  }
  function web(x, y) { const s = cam.s; g.strokeStyle = '#fff2'; g.lineWidth = Math.max(.5, 1.2 * s); g.beginPath(); for (const [a, b] of [[95, 0], [82, 40], [40, 82], [0, 95]]) { g.moveTo(x, y); g.lineTo(x + a * s, y + b * s); } for (const k of [.4, .7, 1]) { g.moveTo(x + 90 * k * s, y); g.quadraticCurveTo(x + 58 * k * s, y + 22 * k * s, x + 56 * k * s, y + 56 * k * s); g.quadraticCurveTo(x + 22 * k * s, y + 58 * k * s, x, y + 90 * k * s); } g.stroke(); }
  function draw(now) {
    const s = cam.s; room(); props();
    rect('#0007', sx(18), sy(30), W * s, (H - 20) * s);
    rect('#6b4226', sx(0), sy(0), W * s, H * s); rect('#7f5130', sx(-22), sy(0), (W + 44) * s, 34 * s); rect('#a06c43', sx(-22), sy(0), (W + 44) * s, Math.max(1, 5 * s)); rect('#4a2c18', sx(0), sy(34), W * s, 8 * s);
    // naamplaat
    const shown = calm ? items.length : Math.round(items.length * clamp((now - t0 - 250) / 1900, 0, 1));
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#f0c987'; g.font = `600 ${88 * s}px ${font}`; g.fillText(`${shown.toLocaleString('nl-NL')} ${shown === 1 ? 'film' : 'films'}`, sx(W / 2), sy(100)); g.fillStyle = '#d9b98f'; g.font = `400 ${42 * s}px ${font}`; g.fillText(rank, sx(W / 2), sy(170));
    for (let bi = 0; bi < cols * rows; bi++) {
      const [x, y] = bayAt(bi), X = sx(x), Y = sy(y - PITCH + WOOD + 6), w = BAY * s, h = (PITCH - WOOD) * s, b = bays[bi];
      if (X > vw || X + w < 0 || Y > vh || Y + h + 30 * s < 0) continue;
      rect('#23160d', X, Y, w, h); rect('#0006', X, Y, w, 26 * s); rect('#0004', X, Y, 12 * s, h);
      const f = sy(y); rect('#8a5a36', X, f, w, WOOD * s); rect('#b57d50', X, f, w, Math.max(.6, 3 * s));
      if (!b) continue;
      if (!b.l.length) web(X, Y);
      for (const d of per[bi]) spine(d, now);
      if (b.first && 15 * s > 3) { g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `600 ${15 * s}px ${font}`; const t = `${b.name}  ${b.total}`; rect('#f1e3c8', X + 8 * s, f + 3.5 * s, g.measureText(t).width + 14 * s, 18 * s); g.fillStyle = '#2a1a0e'; g.fillText(t, X + 15 * s, f + 13 * s); }
    }
    rect('#4a2c18', sx(0), sy(H - FOOT + 10), W * s, (FOOT - 10) * s);
    // Van ver zijn de kaartjes te klein: dan de naam van het genre in het lege deel van de plank.
    if (15 * s <= 9) { g.textAlign = 'right'; g.textBaseline = 'middle'; bays.forEach((b, bi) => { if (!b.first) return; const [x, y] = bayAt(bi), free = BAY - 8 - b.l.length * DVD.w, z = clamp(11 / s, 34, 64); g.font = `500 ${z * s}px ${font}`; const w = g.measureText(b.name).width; g.fillStyle = b.total ? '#d9b98f' : '#8d7258'; if (w < (free - 50) * s) g.fillText(b.name, sx(x + BAY - 16), sy(y - 95)); else { rect('#1a0f08d9', sx(x + BAY - 10) - w - 10 * s, sy(y - 95 - z * .7), w + 20 * s, z * 1.4 * s); g.fillStyle = '#f3dcb8'; g.fillText(b.name, sx(x + BAY - 10), sy(y - 95)); } }); }
  }

  // ---------- Een dvd in je hand ----------
  const POSE = ['x', 'y', 's', 'ry', 'rx', 'lid'];
  const slot = (d) => { const p = place(d), k = DVD.h * cam.s / held.H; return { x: sx(p.x + DVD.w / 2) - vw / 2, y: sy(p.y + DVD.h / 2) - vh / 2, s: k / 1.1, ry: 90, rx: 0, lid: 0 }; };
  function take(d) {
    const Hh = Math.min(vh * .6, (vw * .74) * 1.46, 620), Ww = Hh * DVD.d / DVD.h, D = Hh * DVD.w / DVD.h, f = d.f, e = el('div', 'dv'), face = (c, w, h, t, ...k) => { const x = el('div', c); Object.assign(x.style, { width: w + 'px', height: h + 'px', left: (Ww - w) / 2 + 'px', top: (Hh - h) / 2 + 'px', transform: t }); x.append(...k); return x; };
    Object.assign(e.style, { width: Ww + 'px', height: Hh + 'px', margin: `${-Hh / 2}px 0 0 ${-Ww / 2}px` });
    const rug = face('', D, Hh, `rotateY(-90deg) translateZ(${Ww / 2}px)`), rt = el('span', '', f.t); rug.style.background = d.a;
    Object.assign(rt.style, { position: 'absolute', left: '50%', top: '11%', maxWidth: Hh * .73 + 'px', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', transformOrigin: '0 0', transform: 'rotate(90deg) translateY(-50%)', font: `500 ${D * .57}px/1.2 ${font}`, color: d.ink }); rug.append(rt);
    const edge = (w, h, t) => { const x = face('', w, h, t); x.style.background = '#1b1b1e'; return x; };
    const info = el('p', '', ''), who = el('p', '', ''), txt = face('f tekst', Ww, Hh, `rotateY(180deg) translateZ(${D / 2}px)`, el('h2', '', f.t), el('p', '', [f.y, f.d.join(' & '), f.m && f.m + ' min'].filter(Boolean).join(', ')), info);
    txt.style.background = `linear-gradient(#0b0806a6,#0b0806d9),${d.a}`;
    const disc = el('div', 'schijf'); disc.append(poster(d.i));
    const tray = face('f bak', Ww, Hh, `translateZ(${D / 2 - 3}px)`, disc), lid = el('div', 'lid'), front = face('f glans', Ww, Hh, `translateZ(${D / 2}px)`, poster(d.i)), inner = face('f tekst', Ww, Hh, `rotateY(180deg) translateZ(${-D / 2 + 1}px)`, el('h2', '', 'Met'), who);
    inner.style.background = `linear-gradient(#0b0806a6,#0b0806d9),${d.a}`; lid.append(front, inner); e.append(txt, rug, edge(D, Hh, `rotateY(90deg) translateZ(${Ww / 2}px)`), edge(Ww, D, `rotateX(90deg) translateZ(${Hh / 2}px)`), edge(Ww, D, `rotateX(-90deg) translateZ(${Hh / 2}px)`), tray, lid);
    held = { d, e, lid, H: Hh, W: Ww, open: false, back: false, t: performance.now(), v: {}, turn: 0, phase: 0 };
    held.p = slot(d); held.to = { ...held.p, s: held.p.s * 1.25, y: held.p.y + 6 }; POSE.forEach((k) => (held.v[k] = 0));
    root.classList.add('uit'); shade.after(e); say.textContent = `${f.t} (${f.y})`; acts.hidden = false; all.hidden = true; acts.replaceChildren();
    const b = (t, fn) => { const x = el('button', '', t); x.onclick = fn; acts.append(x); return x; };
    const flip = b('Omdraaien', () => { if (held.open) toggle(); held.back = !held.back; held.turn += 180; pose(); }), lidb = b('Openen', () => toggle()), away = b('Zet terug', putBack);
    function toggle() { if (held.back) { held.back = false; held.turn += 180; } held.open = !held.open; e.classList.toggle('open', held.open); lidb.textContent = held.open ? 'Sluiten' : 'Openen'; pose(); }
    held.flip = () => (held.open ? toggle() : flip.click()); away.focus({ preventScroll: true });
    more().then((I) => { const x = I?.[d.i]; info.textContent = x?.[0] || 'Geen beschrijving gevonden.'; who.textContent = x?.[2]?.map((c) => c[0]).join(', ') || 'Geen cast gevonden.'; });
    if (calm) { held.phase = 1; pose(); Object.assign(held.p, held.to); }
    need = true;
  }
  function pose() { if (!held || held.phase === 2) return; const o = held.open, k = o ? Math.min(1, (vw - 24) / (held.W * 2.02)) : 1; held.to = { x: o ? held.W * k / 2 : 0, y: -34, s: k, ry: held.turn + (held.back || o ? 0 : -16), rx: o ? 0 : 4, lid: o ? -172 : 0 }; need = true; }
  function putBack() {
    if (!held || held.phase === 2) return;
    held.phase = 2; held.e.classList.remove('open'); held.e.style.pointerEvents = 'none'; acts.hidden = true; root.classList.remove('uit');
    held.turn = Math.round((held.p.ry - 90) / 360) * 360; held.t = performance.now(); if (calm) done(); need = true;
  }
  function done() { held.e.remove(); held = null; near = null; hud(cam.s); cv.focus({ preventScroll: true }); need = true; }
  function hand(now, dt) {
    const h = held, p = h.p, v = h.v;
    if (h.phase === 0 && now - h.t > 230) { h.phase = 1; pose(); }
    if (h.phase === 2) { const t = slot(h.d); h.to = { ...t, ry: h.turn + 90 }; }
    const K = h.phase === 2 ? 130 : 95, C = h.phase === 2 ? 22 : 14;
    if (!h.drag) for (let m = 0; m < 2; m++) for (const k of POSE) { v[k] += ((h.to[k] - p[k]) * K - v[k] * C) * dt / 2; p[k] += v[k] * dt / 2; }
    h.e.style.transform = `translate(${p.x}px,${p.y}px) scale(${p.s}) perspective(1400px) rotateX(${p.rx}deg) rotateY(${p.ry}deg)`; h.lid.style.transform = `rotateY(${Math.min(0, p.lid)}deg)`;
    if (h.phase === 2 && now - h.t > 260 && (now - h.t > 1100 || (Math.abs(p.x - h.to.x) < 1.5 && Math.abs(p.y - h.to.y) < 1.5 && Math.abs(p.ry - h.to.ry) < 3))) return done();
    return true;
  }
  // De buurman zakt in het gat dat overblijft.
  function lean(dt) { let busy = false; const q = held && held.phase < 2 ? per[held.d.bi][held.d.k + 1] : null; for (const d of leaning) { const to = d === q ? -.07 : 0; d.lean += (to - d.lean) * Math.min(1, dt * 9); if (Math.abs(to - d.lean) > .001) busy = true; else { d.lean = to; if (!to) leaning.delete(d); } } if (q && !place(q).tilt && !leaning.has(q)) { leaning.add(q); busy = true; } return busy; }
  const leaning = new Set();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.034, (now - prev) / 1000); prev = now;
    if (fly) { const t = clamp((now - fly.t) / fly.ms, 0, 1), k = both(t), { from: a, to: b } = fly; cam.s = a.s * (b.s / a.s) ** k; const q = Math.abs(b.s - a.s) < .001 ? k : (1 / cam.s - 1 / a.s) / (1 / b.s - 1 / a.s); cam.x = a.x + (b.x - a.x) * q; cam.y = a.y + (b.y - a.y) * q; if (t === 1) fly = null; need = true; }
    else if (Math.abs(vx) + Math.abs(vy) > 8 && !ptr.size) { cam.x -= vx * dt / cam.s; cam.y -= vy * dt / cam.s; vx *= .94; vy *= .94; bound(cam); need = true; }
    if (held) { hand(now, dt); }
    if (lean(dt)) need = true;
    if (need || (!calm && now - t0 < 2400)) { need = false; const a = performance.now(); draw(now); slow = Math.max(slow, performance.now() - a); }
  }

  // ---------- Aanraken ----------
  const ptr = new Map();
  let moved = 0, lastT = 0, start = 0;
  on(cv, 'pointerdown', (e) => { if (e.button) return; cv.setPointerCapture(e.pointerId); if (!ptr.size) { moved = 0; start = e.timeStamp; } else moved = 99; ptr.set(e.pointerId, [e.clientX, e.clientY]); vx = vy = 0; fly = null; lastT = e.timeStamp; });
  on(cv, 'pointermove', (e) => {
    const p = ptr.get(e.pointerId); if (!p) return;
    const x = e.clientX, y = e.clientY, dx = x - p[0], dy = y - p[1];
    if (ptr.size === 1) { moved += Math.hypot(dx, dy); if (moved > 7) { const dt = Math.max(8, e.timeStamp - lastT) / 1000; cam.x -= dx / cam.s; cam.y -= dy / cam.s; vx = vx * .6 + dx / dt * .4; vy = vy * .6 + dy / dt * .4; bound(cam); need = true; } }
    else { const o = [...ptr].find(([id]) => id !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(x - o[0], y - o[1]); cam.x -= dx / 2 / cam.s; cam.y -= dy / 2 / cam.s; zoom(b / Math.max(20, a), (x + o[0]) / 2, (y + o[1]) / 2); }
    ptr.set(e.pointerId, [x, y]); lastT = e.timeStamp;
  });
  const up = (e) => { if (!ptr.delete(e.pointerId)) return; if (e.timeStamp - lastT > 80) vx = vy = 0; if (e.type === 'pointerup' && !ptr.size && moved <= 7 && e.timeStamp - start < 600) tap(e.clientX, e.clientY); };
  on(cv, 'pointerup', up); on(cv, 'pointercancel', up);
  on(cv, 'wheel', (e) => { e.preventDefault(); if (e.ctrlKey || !e.deltaX) zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), e.clientX, e.clientY); else { cam.x += e.deltaX / cam.s; cam.y += e.deltaY / cam.s; bound(cam); need = true; } }, { passive: false });
  function tap(x, y) {
    if (held) return;
    const X = wx(x), Y = wy(y), c = Math.floor((X - WOOD) / (BAY + WOOD)), r = Math.floor((Y - TOP) / PITCH), bi = r * cols + c, inside = c >= 0 && c < cols && r >= 0 && bi < bays.length, close = Math.max(fit * 1.5, clamp((vh - 120) * .5 / PITCH, 1.1, 2.2));
    if (!inside) return cam.s > fit * 1.15 && go(home());
    const [bx, by] = bayAt(bi), b = bays[bi], k = Math.floor((X - bx - 8) / DVD.w), d = per[bi][Math.min(k, k <= per[bi].length + 1 ? per[bi].length - 1 : 1e9)];
    if (DVD.w * cam.s < 13) { go({ x: Math.min(X, bx + 8 + Math.max(per[bi].length * DVD.w - vw / close / 2 + 40, vw / close / 2 - 20)), y: by - 95, s: close }); if (!b.l.length) say.textContent = `Nog niets gezien bij ${b.name}.`; return; }
    if (d && k >= 0) take(d); else if (!b.l.length) say.textContent = `Nog niets gezien bij ${b.name}.`;
  }
  // Dvd draaien met je vinger; een tik draait hem om.
  let hold = null;
  on(root, 'pointerdown', (e) => { if (!held || held.phase !== 1 || !e.target.closest('.dv')) return; hold = { id: e.pointerId, x: e.clientX, y: e.clientY, m: 0 }; root.setPointerCapture(e.pointerId); });
  on(root, 'pointermove', (e) => { if (!hold || e.pointerId !== hold.id || !held) return; const dx = e.clientX - hold.x, dy = e.clientY - hold.y; hold.m += Math.hypot(dx, dy); if (hold.m > 7 && !held.open) { held.drag = true; held.p.ry += dx * .55; held.p.rx = clamp(held.p.rx - dy * .3, -45, 45); held.v.ry = dx * 18; } hold.x = e.clientX; hold.y = e.clientY; });
  const drop = (e) => { if (!hold || e.pointerId !== hold.id) return; const m = hold.m; hold = null; if (!held) return; held.drag = false; if (e.type === 'pointerup' && m <= 7) return held.flip(); if (!held.open) { held.turn = Math.round((held.p.ry + held.v.ry * .12) / 180) * 180; held.back = Math.abs(held.turn / 180) % 2 === 1; pose(); } };
  on(root, 'pointerup', drop); on(root, 'pointercancel', drop);
  shade.onclick = putBack;

  function close() { cancelAnimationFrame(raf); stop.abort(); root.remove(); back?.(); }
  bye.onclick = () => (held ? putBack() : close()); all.onclick = () => go(home());
  cv.tabIndex = 0;
  on(window, 'keydown', (e) => {
    e.stopImmediatePropagation();
    if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); return e.repeat ? 0 : held ? putBack() : cam.s > fit * 1.15 ? go(home()) : close(); }
    if (e.key === 'Tab') { const l = [...root.querySelectorAll('button,canvas')].filter((x) => x.offsetParent), i = l.indexOf(document.activeElement); e.preventDefault(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length]?.focus(); return; }
    if (held || e.target !== cv) return;
    const st = 90 / cam.s, mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
    if (mv) { e.preventDefault(); go({ x: cam.x + mv[0], y: cam.y + mv[1], s: cam.s }, 200); } else if (e.key === '+' || e.key === '=') zoom(1.3, vw / 2, vh / 2); else if (e.key === '-') zoom(1 / 1.3, vw / 2, vh / 2); else if (e.key === 'Enter') tap(vw / 2, vh / 2);
  }, { capture: true });
  on(window, 'resize', () => { const was = cam.s <= fit * 1.15; layout(); if (was) Object.assign(cam, home()); bound(cam); pose(); need = true; });
  layout(); Object.assign(cam, home()); hud(cam.s); bye.focus({ preventScroll: true }); raf = requestAnimationFrame(frame);
  // Voor de test: waar staat een film op het scherm?
  root.where = (id) => { const d = items.find((x) => x.f.id === id), p = place(d); return [sx(p.x + DVD.w / 2), sy(p.y + DVD.h / 2)]; };
  root.state = () => ({ slow, n: items.length, cols, rows, zoom: cam.s / fit, held: held?.d.f.id || 0, open: !!held?.open, back: !!held?.back, fly: !!fly, bays: bays.length });
}
