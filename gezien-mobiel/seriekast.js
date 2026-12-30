// Seriekast: dezelfde kast als de filmkast (kast.js), met per seizoen een boxset. Meer afleveringen = een dikkere doos.
// Seizoenen die je nog moet zien staan er doorzichtig bij, met een slotje, zoals een personage dat je nog moet vrijspelen.
// Dikte in millimeters, zoals alle maten in kast.js: van een miniserie tot een seizoen van meer dan veertig afleveringen.
export const thick = (n) => Math.round(Math.max(26, Math.min(130, 6 + 3 * n)));
const CREAM = '#f1efe8', LOCK = '<svg class="slot" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9.500" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const CSS = `#kast[hidden]{display:none}#kast .kb>div:last-child{flex-wrap:wrap}#kast .kb>div:last-child button{flex:0 1 auto;padding:0 14px}
#kast .nr{position:absolute;left:0;right:0;bottom:0;padding:26% 8% 7%;background:linear-gradient(#0000,#000d 60%);color:#fff;font-size:clamp(16px,5cqw,24px);line-height:1.15;font-weight:600;text-align:center}#kast .nr small{display:block;font-size:14px;font-weight:400;margin-top:3px}
#kast .afl{display:flex;flex-wrap:wrap;gap:3px;margin:0 0 9px;padding:0;list-style:none}#kast .afl li{width:22px;height:20px;border-radius:3px;background:#2b211722;font-size:12px;line-height:20px;text-align:center}#kast .afl .ja{background:#111;color:#fff}#kast .boekje{overflow:hidden}#kast .schijf.x{animation:none!important;box-shadow:0 0 0 1px #0008}
#kast .slot{position:absolute;left:50%;top:38%;width:34%;translate:-50% -50%;fill:none;stroke:${CREAM};stroke-width:1.4;stroke-linecap:round;stroke-linejoin:round}
#kast .dicht .plastic,#kast .dicht .rand,#kast .dicht .rand.v{background:#e8e8e412;box-shadow:inset 0 0 0 1.5px #f1efe870}#kast .dicht .rand.v.h::after,#kast .dicht .folie,#kast .dicht .bak{display:none}#kast .dicht .hoes{background:#e8e8e414}#kast .dicht .hoes>canvas{opacity:.26;filter:grayscale(1)}#kast .dicht .nr{background:none;color:${CREAM}}#kast .dicht .tekst{background:#17110c99!important}#kast .dicht .beeld{opacity:.2;filter:grayscale(1)}#kast.uit:has(.dicht) .slag{opacity:.2}`;

/** x: { el, vers, genres, klein, series, rec, watched, at, seen, who, info, friends, detail, back }. series(): { list: met minstens een geziene aflevering, open: aantal zonder keuze }.
 *  who: naam van een vriend, dan zonder seen. Geeft { close, hide, show }. */
export async function open(x) {
  const { el } = x, { open: shelf } = await import('./kast.js' + x.vers());
  const name = (f) => f.t, rate = (f) => { const r = x.rec(f); return [r?.[4] || 0, r?.[5] || 0]; };
  let S, boxes;
  // Per seizoen een doos. got: aantal geziene afleveringen, alles voor het seizoen waar je bent en dat seizoen zelf tot en met je aflevering.
  function read() {
    S = x.series(); boxes = [];
    for (const f of S.list) { let left = x.watched(f); const i = x.at(f); f.s.forEach((n, j) => { const got = Math.min(n, left); left -= got; boxes.push({ id: i * 100 + j + 1, i, f, k: j + 1, n, got, dicht: !got, w: thick(n), t: f.t, y: f.y, c: f.id, g: f.g, d: [], m: f.m }); }); }
    return boxes;
  }
  const told = (b) => (!b.got ? TL`Nog niet gezien, ${b.n} ${b.n === 1 ? TL`aflevering` : TL`afleveringen`}` : b.got < b.n ? TL`${b.got} van ${b.n} afleveringen gezien` : b.n === 1 ? TL`1 aflevering` : TL`${b.n} afleveringen`);

  // ---------- Indeling: per genre een kolom, met de seizoenen van een serie naast elkaar ----------
  const title = (a, b) => a.t.localeCompare(b.t, 'nl', { numeric: true }), stars = (a, b) => rate(b)[0] - rate(a)[0] || rate(b)[1] - rate(a)[1] || title(a, b);
  const kind = (f) => [16, 99].find((g) => f.g.includes(g)) ?? f.g.find((g) => x.genres[g]);
  function groups(mode) {
    const tag = new Map(), per = new Map(); for (const b of boxes) { if (!per.has(b.f)) per.set(b.f, []); per.get(b.f).push(b); }
    const pile = (n, l) => ({ name: n, l: l.flatMap((f) => per.get(f)), n: l.reduce((s, f) => s + per.get(f).filter((b) => b.got).length, 0) }), size = (f) => per.get(f).filter((b) => b.got).length;
    for (const [f, l] of per) { const t = { name: name(f), short: name(f).split(/[:–(]/)[0].trim(), key: f.id }; for (const b of l) tag.set(b, t); }
    const all = [...S.list]; let out;
    if (mode === 'title') out = [pile(TL`Van A tot Z`, all.sort(title))];
    else if (mode === 'new') out = [pile(TL`Laatst bijgewerkt`, all.sort((a, b) => x.rec(b)[1] - x.rec(a)[1]))];
    else if (mode === 'fav') out = [pile(TL`Favorieten`, all.filter((f) => rate(f)[1]).sort(stars)), pile(TL`Andere series`, all.filter((f) => !rate(f)[1]).sort(stars))].filter((s, i) => !i || s.l.length);
    else if (mode === 'stars') { const m = new Map(); for (const f of all.sort(stars)) { const n = rate(f)[0]; m.set(n, [...(m.get(n) || []), f]); } out = [...m].map(([n, l]) => pile(n ? `${Math.floor(n) || ''}${n % 1 ? '½' : ''} ${n > 1 ? TL`sterren` : TL`ster`}` : TL`Zonder sterren`, l)); }
    else { const by = new Map(Object.keys(x.genres).map((g) => [+g, []])), rest = []; for (const f of all) (by.get(kind(f)) || rest).push(f); out = [...by].map(([g, l]) => pile(x.genres[g], l.sort((a, b) => size(b) - size(a) || title(a, b)))); if (rest.length) out.push(pile(TL`Overig`, rest)); }
    return { groups: out, tag };
  }
  // Hoeveel dozen passen er vanaf k op een plank? Past een serie niet meer, dan begint hij op de volgende. Alleen heel lange series lopen door.
  function fit(l, k, room) {
    let w = 0, n = 0;
    while (k + n < l.length) {
      const c = l[k + n].c; let m = 0, r = 0; while (l[k + n + m]?.c === c) r += l[k + n + m++].w;
      if (w + r <= room) { w += r + 8; n += m; continue; }
      if (!n || r > room) { let a = 0; while (a < m && w + l[k + n + a].w <= room) w += l[k + n + a++].w; if (!n || a > 1) n += a; }
      break;
    }
    return n;
  }

  // ---------- Kleuren en plaatje per serie, uit het blad met kleine posters ----------
  // Alleen de bladen van series die in de kast staan. Komt er later een serie bij van een ander blad, dan wordt dat alsnog geladen.
  const bladen = new Map(), blad = (i) => { const k = Math.floor(i / 256); let m = bladen.get(k); if (!m) { bladen.set(k, (m = new Image())); m.src = x.klein(k); } return m; }, klaar = (i) => { const m = blad(i); return m.complete && m.naturalWidth > 0; };
  const cell = (i, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d', { willReadFrequently: w < 40 }); q.imageSmoothingQuality = 'high'; if (klaar(i)) q.drawImage(blad(i), i % 16 * 150, Math.floor(i % 256 / 16) * 225, 150, 225, 0, 0, w, h); return c; };
  const pics = new Map(), pic = (i) => { let c = pics.get(i); if (!c) { c = cell(i, 100, 150); if (klaar(i)) pics.set(i, c); } return c; }, hues = new Map();
  // De twee kleuren die de poster het meest bepalen: a voor de doos, b voor de band onderop.
  function color(b) {
    let v = hues.get(b.i); if (v) return v;
    const d = cell(b.i, 20, 30).getContext('2d').getImageData(0, 0, 20, 30).data, m = new Map();
    for (let j = 0; j < d.length; j += 4) { const k = (d[j] >> 5) << 6 | (d[j + 1] >> 5) << 3 | d[j + 2] >> 5, o = m.get(k) || [0, 0, 0, 0]; for (let c = 0; c < 3; c++) o[c] += d[j + c]; o[3]++; m.set(k, o); }
    const l = [...m.values()].map(([r, g, u, n]) => [r / n, g / n, u / n, n]), sat = (p) => (Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2])) / 255, best = (fn) => l.reduce((p, q) => (fn(q) > fn(p) ? q : p));
    const a = best((p) => p[3] * (.35 + sat(p))), far = (p) => Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]), z = best((p) => Math.sqrt(p[3]) * far(p) * (.4 + sat(p)));
    v = [a, z].map((p) => p.slice(0, 3).map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')).join(''); if (klaar(b.i)) hues.set(b.i, v); return v;
  }

  // ---------- Rug en voorkant ----------
  function lock(c, x0, y0, z, ink) { c.save(); c.translate(x0 - z / 2, y0 - z / 2); c.scale(z / 24, z / 24); c.strokeStyle = ink; c.lineWidth = 1.7; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.roundRect(5, 11, 14, 9.5, 2); c.moveTo(8, 11); c.lineTo(8, 8); c.arc(12, 8, 4, Math.PI, 0); c.lineTo(16, 11); c.stroke(); c.restore(); }
  const cuts = new Map();
  // x, y, w, h in pixels, s: pixels per millimeter.
  function paint(c, d, X, Y, w, h, s, A, B, { gloss, font, light, ghost }) {
    const b = d.f, mm = b.w, box = (k, ...r) => { c.fillStyle = k; c.fillRect(...r); }, no = b.dicht, foot = 33 * s, head = Math.min(mm * 1.25, 62) * s, ink = no ? ghost : light(A) ? '#15100c' : '#fff', inkb = no ? ghost : light(B) ? '#15100c' : '#fff';
    c.save(); c.beginPath(); c.rect(X, Y, w + .3, h); c.clip();
    if (no) {
      const q = c.createLinearGradient(X, Y, X + w, Y + h * .4); q.addColorStop(0, ghost + '3d'); q.addColorStop(.35, ghost + '12'); q.addColorStop(.6, ghost + '26'); q.addColorStop(1, ghost + '0d'); box(q, X, Y, w, h);
      const e = Math.max(.8, .7 * s); c.strokeStyle = ghost + 'a0'; c.lineWidth = e; c.setLineDash([]); c.strokeRect(X + e, Y + e, w - e * 2, h - e * 2); c.globalAlpha = .8;
      if (w > 5) lock(c, X + w / 2, Y + head * .5, Math.min(w * .62, 22 * s), ghost);
    } else {
      // Plaatje van de serie bovenop, dan de titel, onderop het seizoen.
      const p = pic(b.i), k = Math.max(w / 100, head / 150), sw = w / k, sh = head / k; box(A, X, Y, w + .3, h); c.drawImage(p, (100 - sw) / 2, (150 - sh) * .22, sw, sh, X, Y, w + .3, head);
      box(B, X, Y + head, w + .3, 1.6 * s); box(B, X, Y + h - foot, w + .3, foot);
      if (b.got < b.n) { box('#000c', X, Y + h - 3.5 * s, w, 3.5 * s); box('#00e054', X, Y + h - 3.5 * s, w * b.got / b.n, 3.5 * s); }
    }
    if (w >= 8) {
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = inkb; const z = Math.min(20, mm * .55); c.font = `700 ${z * s}px ${font}`; c.fillText(b.k, X + w / 2, Y + h - foot + 12.5 * s);
      if (w >= 22) { c.font = `500 ${5.6 * s}px ${font}`; c.fillText(mm > 34 ? b.n + TL` afl.` : b.n, X + w / 2, Y + h - foot + 25 * s); }
      // De titel op de rug, van boven naar beneden, in twee regels als hij lang is en de doos breed genoeg.
      const room = (h - foot - head) / s - 8; let t = cuts.get(b); c.font = `600 40px ${font}`;
      if (!t) {
        const wd = (q) => c.measureText(q).width / 40, one = Math.min(17, mm * .42, room / wd(b.t)), words = b.t.split(' '); t = { z: one, l: [b.t] };
        if (one < 11 && words.length > 1) { let half = null; for (let j = 1; j < words.length; j++) { const l = [words.slice(0, j).join(' '), words.slice(j).join(' ')], m = Math.max(...l.map(wd)); if (!half || m < half.m) half = { m, l }; } const z2 = Math.min(13, mm * .3, room / half.m); if (z2 > one) t = { z: z2, l: half.l }; }
        if (t.z < 7) { t.z = Math.min(7, mm * .3); t.l = t.l.map((q) => { if (wd(q) * t.z <= room) return q; while (q.length > 2 && wd(q + '…') * t.z > room) q = q.slice(0, -1); return q.trimEnd() + '…'; }); } cuts.set(b, t);
      }
      c.translate(X + w / 2, Y + head + (h - foot - head) / 2 + s); c.rotate(Math.PI / 2); c.scale(s * t.z / 40, s * t.z / 40); c.fillStyle = ink; t.l.forEach((q, j) => c.fillText(q, 0, 2 + (j - (t.l.length - 1) / 2) * 44));
    }
    c.restore(); if (!no && w > 1.6) c.drawImage(gloss, X, Y, w + .3, h);
  }
  function cover(c, d, X, Y, w, h, s, m, sheen, { font, ghost }) {
    const b = d.f; m ||= pic(b.i);
    if (b.dicht) { c.save(); c.globalAlpha = .3; c.drawImage(m, X, Y, w, h); c.globalAlpha = 1; c.strokeStyle = ghost + 'a0'; c.lineWidth = Math.max(.8, .8 * s); c.strokeRect(X + .5, Y + .5, w - 1, h - 1); lock(c, X + w / 2, Y + h * .4, w * .4, ghost); c.restore(); }
    else { c.fillStyle = '#0007'; c.fillRect(X + 2 * s, Y + 3 * s, w, h - 3 * s); c.drawImage(m, X, Y, w, h); }
    if (w > 30) { const y = Y + h - 25 * s; c.fillStyle = b.dicht ? '#111b' : '#000b'; c.fillRect(X, y, w, 25 * s); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${11 * s}px ${font}`; c.fillText(TL`Seizoen ` + b.k, X + w / 2, y + 13 * s); if (b.got && b.got < b.n) { c.fillStyle = '#00e054'; c.fillRect(X, Y + h - 3 * s, w * b.got / b.n, 3 * s); } }
    if (!b.dicht) c.drawImage(sheen, X, Y, w, h);
  }

  // ---------- Een doos in je hand ----------
  const discs = (b) => Math.min(3, Math.ceil(b.n / 4));
  let kast;
  const soort = {
    css: CSS, sorts: [['title', TL`Op titel`], ...(x.who ? [] : [['new', TL`Laatst bijgewerkt`]])], groups, fit, width: (b) => b.w, color, paint, cover,
    load: () => Promise.all([...new Set(boxes.map((b) => Math.floor(b.i / 256)))].map((k) => blad(k * 256).decode())),
    renew() { read(); return { seen: boxes, rated }; },
    count: () => ({ n: boxes.filter((b) => b.got).length, rank: TL`van ${S.list.length} ${S.list.length === 1 ? TL`serie` : TL`series`}` }),
    empty: x.who ? TL`De kast van ${x.who} is nog leeg.` : TL`Je kast is nog leeg. Kies bij een serie tot waar je hebt gekeken, dan komt die hier te staan.`,
    note: () => (!S.open ? '' : x.who ? TL` Van ${S.open === 1 ? TL`1 serie` : S.open + TL` series`} is niet bekend hoe ver ${x.who} is.` : TL` Bij ${S.open === 1 ? TL`1 serie` : S.open + TL` series`} heb je nog niet gekozen hoe ver je bent.`),
    pic: (i) => [`s/${Math.floor(i / 32)}.webp`, i % 4, Math.floor(i % 32 / 4), 460, 690],
    about: (b) => TL`Seizoen ${b.k} van ${b.f.s.length}. ${told(b)}.`, say: (b) => TL`${b.t}, seizoen ${b.k}. ${told(b)}.`,
    label(b) { const n = el('div', 'nr', TL`Seizoen ` + b.k), t = el('template'); n.append(el('small', '', b.n === 1 ? TL`1 aflevering` : b.n + TL` afleveringen`)); t.innerHTML = LOCK; return b.dicht ? [t.content.firstChild, n] : [n]; },
    inside(b) { const u = el('ul', 'afl'); if (b.n <= 40) for (let j = 1; j <= b.n; j++) u.append(el('li', j <= b.got ? 'ja' : '', j)); return [el('h2', '', b.n <= 40 ? TL`Afleveringen` : told(b)), u]; },
    discs: (b, e, art) => Array.from({ length: discs(b) - 1 }, (_, j) => { const n = e('div', 'schijf x'); n.style.top = j ? '69%' : '31%'; n.append(art()); return n; }),
    buttons(b, add, { again }) {
      // Een seizoen vrijspelen: dan geldt alles tot en met dit seizoen als gezien.
      if (x.seen && b.got < b.n) add(TL`Dit seizoen gezien`, () => { x.seen(b.f, b.k); again(); });
      add(TL`Meer informatie`, () => { kast.hide(); x.detail(b.i); });
    },
  };
  const rated = (b) => rate(b.f);
  read();
  kast = await shelf({ films: [], seen: boxes, who: x.who, rated, verdicts: x.friends, at: new Map(), genres: [], sheet: (i) => [`s/${Math.floor(i / 32)}.webp`, i % 4, Math.floor(i % 32 / 4), 8, 4], more: x.info, back: x.back, soort,
    // Van een seizoen dat je nog moet zien geen stills: die verraden te veel.
    scene: x.scene, stills: async (i, b) => (b.dicht ? [] : (await x.stills(i, 's'))[b.k - 1] || []) });
  return kast;
}
