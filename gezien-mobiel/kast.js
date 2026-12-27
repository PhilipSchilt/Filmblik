// Filmkast: al je geziene films als dvd's in een boekenkast, per genre. Wordt pas geladen als je hem opent.
// De seriekast (seriekast.js) is dezelfde kast met andere inhoud: soort geeft dan de indeling, de dikte per doos en wat erop en erin zit.
// Maten zijn in millimeters, zoals bij echte dvd's. De kast groeit mee: hoe meer films, hoe groter hij wordt onder de spotjes.
const DVD = { w: 14, h: 190, d: 130 }, BAY = 800, WOOD = 24, PITCH = 238, TOP = 230, FOOT = 90, PER = 55, FRONT = { step: 133, w: 128, n: 6 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), out = (t) => 1 - (1 - t) ** 3, both = (t) => (t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const RANKS = [[0, 'Lege kast'], [1, 'Eerste plankje'], [50, 'Filmkast'], [200, 'Verzameling'], [500, 'Videotheek'], [1000, 'Filmhuis'], [2500, 'Filmarchief']];
const AUTEURS = new Set(['Quentin Tarantino', 'Christopher Nolan', 'Martin Scorsese', 'David Fincher', 'Wes Anderson', 'Stanley Kubrick', 'Alfred Hitchcock', 'David Lynch', 'Paul Thomas Anderson', 'Joel & Ethan Coen', 'Denis Villeneuve', 'Darren Aronofsky', 'Yorgos Lanthimos', 'Edgar Wright', 'Guy Ritchie', 'M. Night Shyamalan', 'Pedro Almodóvar', 'Woody Allen', 'Tim Burton', 'Akira Kurosawa', 'Ingmar Bergman', 'Lars von Trier', 'Wong Kar-Wai']);
const CSS = `
#kast{position:fixed;inset:0;z-index:9;background:#17110c;color:#f3e6d2;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none}
#kast canvas{position:absolute;inset:0;width:100%;height:100%;outline-offset:-3px}
#kast .kt{position:absolute;left:0;right:0;top:0;padding:calc(8px + env(safe-area-inset-top)) 12px 8px;display:flex;justify-content:space-between;pointer-events:none}#kast .kt{flex-wrap:wrap;gap:8px}#kast .kt div{display:flex;gap:8px}#kast select{pointer-events:auto;min-height:44px;max-width:170px;padding:0 10px;border:0;border-radius:6px;background:#3a2618e6;color:#f3e6d2;font:500 15px/1.2 inherit;font-family:inherit}
#kast button{pointer-events:auto;min-height:44px;padding:0 16px;border-radius:6px;background:#3a2618e6;color:#f3e6d2;font-weight:500;font-size:15px}#kast .kt button{padding:0 13px}#kast button:active{background:#5a3b24}
#kast .kb{position:absolute;left:0;right:0;bottom:0;padding:10px 16px calc(14px + env(safe-area-inset-bottom));text-align:center;pointer-events:none;text-shadow:0 1px 4px #000}
#kast .kb p{margin:0 auto;width:fit-content;max-width:100%;padding:5px 12px;border-radius:6px;background:#17110cd9;overflow-wrap:anywhere}#kast .kb div{display:flex;gap:8px;justify-content:center;margin-top:10px}#kast .kb div button{flex:0 1 150px;padding:0 6px}
#kast .shade{position:absolute;inset:0;background:#0b0705;opacity:0;transition:opacity .35s;pointer-events:none}#kast.uit .shade{opacity:.66;pointer-events:auto}
#kast .dv{position:absolute;left:50%;top:50%;transform-style:preserve-3d;will-change:transform;touch-action:none;cursor:grab}
#kast .g3{position:absolute;inset:0;transform-style:preserve-3d}#kast .vl{position:absolute;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden}
#kast .plastic{background:linear-gradient(100deg,#26262a,#121214 30%,#1b1b1e 70%,#0c0c0e);border-radius:1px 7px 7px 1px;box-shadow:inset 0 0 0 1px #ffffff14,inset -2px 0 3px #ffffff1c}#kast .plastic.r{border-radius:7px 1px 1px 7px}
#kast .hoes{position:absolute;inset:1.1% 1.5% 1.1% 0;overflow:hidden;border-radius:0 3px 3px 0;background:#222}#kast .r .hoes{inset:1.1% 0 1.1% 1.5%;border-radius:3px 0 0 3px}#kast .hoes canvas{position:absolute;inset:0;width:100%;height:100%}
#kast .folie{position:absolute;inset:0;background:linear-gradient(90deg,#0009 0,#fff4 1.2%,#fff0 3.2%,#0003 4.2%,#0000 6%),linear-gradient(108deg,#fff0 38%,#ffffff12 44%,#ffffff47 49%,#ffffff1c 52%,#fff0 58%) 50% 0/160% 100%;box-shadow:inset 0 0 0 1px #ffffff2b,inset 0 1px 0 #ffffff59}#kast .r .folie{transform:scaleX(-1)}
#kast .rand{background:linear-gradient(#303035,#17171a 45%,#0a0a0b)}#kast .rand.v{background:linear-gradient(90deg,#303035,#17171a 60%,#050506)}
#kast .rand.v.h::after{content:"";position:absolute;left:0;right:0;top:44%;height:12%;background:#050506;border-radius:3px;box-shadow:inset 0 1px 1px #000,0 1px 0 #fff2}
#kast .tekst{display:flex;flex-direction:column;padding:6% 7%;font-size:clamp(12px,3.4cqw,14.500px);line-height:1.38;color:#eadfce}#kast .tekst h2{font-size:1.35em;line-height:1.15;margin:0 0 5px;color:#fff;font-weight:600;overflow-wrap:anywhere}#kast .tekst p{margin:0 0 8px}#kast .tekst .info{flex:0 1 auto;overflow:hidden;-webkit-box-orient:vertical}
#kast .beeld{flex:0 0 24%;margin:-6% -8% 5%;overflow:hidden;position:relative}#kast .beeld canvas{width:100%;height:auto;top:-55%;bottom:auto}#kast .beeld::after{content:"";position:absolute;inset:0;background:linear-gradient(#0000 40%,var(--c))}
/* Stills op de achterkant: een grote met twee kleine ernaast. In het boekje staat er een bovenaan. */
#kast .beeld.st{flex-basis:29%;display:grid;gap:2px;grid-template:1fr 1fr/2fr 1fr}#kast .beeld.st.n1{grid-template:1fr/1fr}#kast .beeld.st.n2{grid-template:1fr/1fr 1fr}#kast .beeld.st::after{display:none}
#kast .scene{display:block;width:100%;height:100%;min-height:0;object-fit:cover}#kast .st.n3 .scene:first-child{grid-row:span 2}#kast .boekje .scene{width:119.44%;height:auto;aspect-ratio:16/9;margin:-9.72% -9.72% 8%;filter:saturate(.88)}
#kast .voet{margin-top:auto;display:flex;align-items:flex-end;justify-content:space-between;font-size:11px;color:#cbbfae}#kast .code{width:64px;height:30px;border:3px solid #fff;background:repeating-linear-gradient(90deg,#000 0 1px,#fff 1px 3px,#000 3px 5px,#fff 5px 6px,#000 6px 7px,#fff 7px 10px)}
#kast .boekje{position:absolute;inset:5% 7%;padding:7%;background:linear-gradient(90deg,#cfc4ae,#efe6d3 8%,#e7dcc6);color:#2b2117;font-size:clamp(12px,3.4cqw,14.500px);line-height:1.4;box-shadow:0 2px 6px #000}#kast .boekje h2{font-size:1.2em;margin:0 0 6px;font-weight:600}#kast .boekje p{margin:0}
#kast .klem{position:absolute;right:4%;width:9%;height:5%;border-radius:4px;background:linear-gradient(#34343a,#131315);box-shadow:0 1px 3px #000}
#kast .bak{background:radial-gradient(circle at 50% 50%,#0a0a0b 0 46%,#1e1e22 60%);border-radius:1px 7px 7px 1px;box-shadow:inset 0 0 0 5px #1c1c20,inset 0 0 0 6px #333338,inset 0 0 26px #000}
#kast .kom{position:absolute;left:50%;top:50%;width:94%;aspect-ratio:1;translate:-50% -50%;border-radius:50%;background:#0b0b0d;box-shadow:inset 0 4px 9px #000,0 1px 0 #ffffff24}
#kast .naaf{position:absolute;left:50%;top:50%;width:11%;aspect-ratio:1;translate:-50% -50%;border-radius:50%;background:repeating-conic-gradient(#0d0d0f 0 8deg,#3a3a40 8deg 45deg);box-shadow:0 1px 3px #000,inset 0 0 0 2px #222}
#kast .schijf{position:absolute;left:50%;top:50%;width:89%;aspect-ratio:1;translate:-50% -50%;border-radius:50%;overflow:hidden;background:#ccc;-webkit-mask:radial-gradient(circle,#0000 7.5%,#000 8%);mask:radial-gradient(circle,#0000 7.5%,#000 8%)}#kast .schijf canvas{position:absolute;left:0;top:-25%;width:100%;height:150%}
#kast .schijf::after{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,#dfe3e8 0 12%,#9aa0a8 12.500% 13%,#e9edf1 13.500% 17%,#fff0 17.500%);box-shadow:inset 0 0 0 3px #e8ecf0}
#kast .glim{position:absolute;left:50%;top:50%;width:89%;aspect-ratio:1;translate:-50% -50%;border-radius:50%;background:conic-gradient(from 20deg,#0000,#fff7 6%,#0000 13% 46%,#8cf5 52%,#f8c4 56%,#fff6 59%,#0000 66%)}
#kast .open .schijf{animation:draai 2.6s .45s cubic-bezier(.3,.1,.3,1) infinite}@keyframes draai{to{rotate:360deg}}
#kast .slag{position:absolute;left:50%;top:50%;background:#000;opacity:.5;border-radius:14px;box-shadow:0 0 44px 22px #000;pointer-events:none}
@media(prefers-reduced-motion:reduce){#kast .open .schijf{animation:none}#kast .shade{transition:none}}`;

export async function open({ films, seen, who, rated, verdicts, at, genres, sheet, more, stills, scene, back, soort: X }) {
  const colors = X ? '' : await fetch('kast.json').then((r) => { if (!r.ok) throw Error('kast'); return r.json(); });
  const lines = X ? { namen: {}, wereld: {}, studio: {}, nl: [] } : await fetch('reeksen.json').then((r) => r.json()).catch(() => ({ namen: {}, wereld: {}, studio: {}, nl: [] }));
  const img = new Image(); img.src = 'hout.webp'; await Promise.all([img.decode(), X?.load()]);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const root = el('section'), cv = el('canvas'), top = el('div', 'kt'), bar = el('div', 'kb'), say = el('p'), acts = el('div'), shade = el('div', 'shade'), bye = el('button', '', 'Terug'), all = el('button', '', 'Hele kast'), side = el('button', '', 'Voorkanten'), right = el('div'), left = el('div'), sort = el('select');
  root.id = 'kast'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', (X ? 'Seriekast' : 'Filmkast') + (who ? ' van ' + who : ''));
  cv.setAttribute('role', 'img'); say.setAttribute('role', 'status'); acts.hidden = true; all.hidden = true;
  for (const [v, t] of [['', 'Per genre'], ...(X?.sorts || []), ['fav', 'Favorieten eerst'], ['stars', 'Hoogste rating']]) sort.append(Object.assign(el('option', '', t), { value: v }));
  sort.setAttribute('aria-label', 'Volgorde in de kast'); sort.hidden = !rated || !seen.length;
  left.append(bye, sort); right.append(side, all); top.append(left, right); side.hidden = !seen.length; bar.append(say, acts); root.append(el('style', '', CSS + (X?.css || '')), cv, shade, top, bar); document.body.append(root);
  const cg = cv.getContext('2d', { alpha: false }), font = getComputedStyle(document.body).fontFamily, stop = new AbortController(), on = (o, k, f, x) => o.addEventListener(k, f, { signal: stop.signal, ...x });

  // ---------- Indeling: elk genre heeft een eigen kolom, met daarin de films per franchise of regisseur ----------
  const secs = new Map([['nl', { name: 'Nederlands', l: [] }], ...genres.map(([id, name]) => [id, { name, l: [] }])]), rest = { name: 'Overig', l: [] };
  // Een film staat op één plek. Animatie, documentaire en horror zeggen meer dan het eerste genre in de lijst.
  const kind = (f) => [16, 99, 27].find((x) => f.g.includes(x)) ?? f.g.find((x) => secs.has(x));
  const old = (a, b) => a.y - b.y || a.t.localeCompare(b.t, 'nl', { numeric: true }), most = (l) => { const n = new Map(); for (const x of l) n.set(x, (n.get(x) || 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const lookup = (o) => new Map(Object.entries(o).flatMap(([n, ids]) => ids.map((id) => [id, n]))), world = lookup(lines.wereld), studio = lookup(lines.studio), dutch = new Set(lines.nl), coen = (d) => (/^(Joel|Ethan) Coen$/.test(d) ? 'Joel & Ethan Coen' : d), by = (f) => coen(f.d[0] || '');
  // Een unit is een losse film of alle geziene delen van een reeks. Die blijven altijd bij elkaar.
  const series = new Map(), lead = new Map(), units = [];
  for (const f of seen) if (f.c && series.has(f.c)) series.get(f.c).l.push(f); else { const u = { c: f.c, l: [f] }; units.push(u); if (f.c) series.set(f.c, u); }
  for (const u of units) { u.l.sort(old); for (const f of u.l) lead.set(f, u.l[0]); }
  const share = (u, m) => { const n = most(u.l.map((f) => m.get(f.id))); return n && u.l.filter((f) => m.get(f.id) === n).length * 2 > u.l.length ? n : ''; }, films0 = (l) => l.reduce((n, u) => n + u.l.length, 0);
  const put = (u, sec, key, name, short) => { Object.assign(u, { sec, key, name, short: short || name, done: true }); }, open0 = () => units.filter((u) => !u.done);
  const bundle = (l, fn) => { const m = new Map(); for (const u of l) { const k = fn(u); if (k) m.set(k, [...(m.get(k) || []), u]); } return m; };
  const last = (n) => { const m = /\s((?:van|von|de|der|den|del|di|da|la|le|ten|ter)\s.*|\S+)$/i.exec(n); return m ? m[1][0].toUpperCase() + m[1].slice(1) : n; }, title0 = (u) => lines.namen[u.c] || u.l[0].t;
  const dutch0 = units.filter((u) => u.l.filter((f) => dutch.has(f.id)).length * 2 > u.l.length);
  for (const u of dutch0) u.l.length > 1 ? put(u, 'nl', 'c' + u.c, title0(u)) : put(u, 'nl', 'd' + by(u.l[0]), by(u.l[0]), last(by(u.l[0])));
  // Franchises over meer reeksen heen, zoals Marvel.
  for (const [n, l] of bundle(open0(), (u) => share(u, world))) if (films0(l) > 1) { const g = most(l.flatMap((u) => u.l.map(kind))); for (const u of l) put(u, g, 'w' + n, n); }
  // Drama, thriller en mysterie staan bij bijna alles, dus een ander genre zegt meer over een regisseur.
  const home1 = (l) => { const n = new Map(); for (const f of l) for (const x of f.g) if (secs.has(x)) n.set(x, (n.get(x) || 0) + ([18, 53, 9648].includes(x) ? .7 : 1)); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  // Van deze regisseurs staat alles bij elkaar, ook als het genre per film verschilt.
  for (const [d, l] of bundle(open0(), (u) => (u.l.every((f) => by(f) === by(u.l[0])) && AUTEURS.has(by(u.l[0])) ? by(u.l[0]) : ''))) if (films0(l) > 2) { const g = home1(l.flatMap((u) => u.l)); for (const u of l) put(u, g, 'd' + d, d, last(d)); }
  for (const [n, l] of bundle(open0().filter((u) => most(u.l.map(kind)) === 16), (u) => share(u, studio))) if (films0(l) > 1) for (const u of l) put(u, 16, 's' + n, n);
  for (const u of open0()) if (u.l.length > 1) put(u, most(u.l.map(kind)), 'c' + u.c, title0(u));
  // Andere regisseurs: hun films schuiven naar het genre dat ze het meest maken, als de film dat genre ook heeft.
  for (const [d, l] of bundle(open0(), (u) => by(u.l[0]) || '-')) { const g = d !== '-' && l.length > 2 ? home1(l.map((u) => u.l[0])) : null; for (const u of l) { const f = u.l[0], k = kind(f); put(u, g && f.g.includes(g) && ![16, 99, 27].includes(k) ? g : k, 'd' + d, d, last(d)); } }
  for (const u of units) { const s = secs.get(u.sec) || rest; (s.u ??= new Map()).set(u.key, [...(s.u.get(u.key) || []), u]); }
  // Per genre: grootste groep eerst, daarna de losse films op jaar.
  const tag = new Map(); let groups = [...secs.values(), ...(rest.u ? [rest] : [])], mode = '';
  const byGenre = groups;
  for (const s of groups) {
    const all = [...(s.u || new Map()).values()].map((l) => ({ l: l.flatMap((u) => u.l).sort((a, b) => old(lead.get(a), lead.get(b)) || lead.get(a).id - lead.get(b).id || old(a, b)), name: l[0].name, short: l[0].short, key: l[0].key }));
    const big = all.filter((x) => x.l.length > 1 && x.key !== 'd-').sort((a, b) => b.l.length - a.l.length || a.name.localeCompare(b.name, 'nl')), one = { name: s.name === 'Nederlands' ? 'Meer Nederlandse films' : 'Meer ' + s.name.toLowerCase(), short: 'Meer', l: all.filter((x) => !big.includes(x)).flatMap((x) => x.l).sort(old) };
    for (const x of big.length ? [...big, one] : [one]) { for (const f of x.l) tag.set(f, big.length ? x : null); s.l.push(...x.l); }
  }
  let shelved = X?.groups('');
  if (X) groups = shelved.groups;
  // Andere volgorde: favorieten eerst, of per aantal sterren van hoog naar laag.
  function sorted(m) {
    if (X) return (shelved = X.groups(m)).groups;
    if (!m) return byGenre;
    const l = [...seen].sort((a, b) => { const [p, h] = rated(a), [q, k] = rated(b); return q - p || k - h || old(a, b); }), name = (n) => (n ? `${Math.floor(n) || ''}${n % 1 ? '½' : ''} ${n > 1 ? 'sterren' : 'ster'}` : 'Zonder sterren');
    if (m === 'fav') return [{ name: 'Favorieten', l: l.filter((f) => rated(f)[1]) }, { name: 'Andere films', l: l.filter((f) => !rated(f)[1]) }].filter((s, i) => !i || s.l.length);
    const s = new Map(); for (const f of l) { const n = rated(f)[0]; s.set(n, [...(s.get(n) || []), f]); } return [...s].map(([n, l]) => ({ name: name(n), l }));
  }
  const bays = [];
  // Twee standen: ruggen of voorkanten.
  let front = false, step = DVD.w, wide = DVD.w, PER1 = PER;
  let g = cg, dens = 1, full = 1, lag = 0, vw, vh, cols, rows, W, H, box, fit, slow = 0;
  const items = [], tiles = new Map(), per = []; let base = null;
  const items0 = new Map(), know = () => { items0.clear(); for (const [f, d] of seen.map((f) => { const i = X ? f.i : at.get(f.id), c = X ? X.color(f) : colors.slice(i * 12, i * 12 + 12) || '5a4a3a2a2018'; return [f, { f, i, a: '#' + c.slice(0, 6), b: '#' + c.slice(6), h: (f.id * 2654435761 >>> 0) % 997 }]; })) items0.set(f, d); }; know();
  function arrange() {
    items.length = 0; step = front ? FRONT.step : DVD.w; wide = front ? FRONT.w : DVD.w; PER1 = front ? FRONT.n : PER;
    for (const s of groups) { s.b = []; for (let k = 0, n; k === 0 || k < s.l.length; k += n || 1) {
      n = Math.min(PER1, s.l.length - k); const next = s.l[k + n], waste = front ? 3 : 15;
      if (X && !front) { n = X.fit(s.l, k, BAY - 20); }
      // Past een groep of reeks niet meer helemaal op de plank, dan begint hij op de volgende.
      else if (next && (X || !mode)) for (const same of X ? [(f) => f.c === next.c] : [(f) => tag.get(f)?.key && tag.get(f) === tag.get(next), (f) => next.c && f.c === next.c]) { let m = n; while (m && same(s.l[k + m - 1])) m--; if (m && m < n && n - m < waste) { n = m; break; } }
      const l = s.l.slice(k, k + n), marks = []; l.forEach((f, i) => { const t = X ? shelved.tag.get(f) : mode ? null : tag.get(f); if (t && (!i || t !== (X ? shelved.tag : tag).get(l[i - 1]))) marks.push({ k: i, t }); });
      s.b.push({ name: s.name, head: k ? 0 : 1, total: s.n ?? s.l.length, l, marks }); let x = 0; items.push(...l.map((f, i) => { const w = X && !front ? X.width(f) : wide, d = Object.assign(items0.get(f), { k: i, x: X && !front ? x : i * step, w, back: front ? 0 : (f.id * 40503 % 5) * .5 }); x += w + (l[i + 1] && l[i + 1].c !== f.c ? 8 : 0); return d; })); if (X) for (const m of marks) m.x = items0.get(l[m.k]).x;
    } }
  }
  // Genres over de kolommen verdelen: elk genre loopt in zijn eigen kolom naar beneden. Alleen een genre dat hoger is dan de kast gaat verder in de kolom ernaast.
  function pack(n) {
    // Op sterren of favorieten: gewoon doorlopen van boven naar beneden, en dan verder in de volgende kolom.
    if (mode) { const all = groups.flatMap((s) => s.b.map((b, i) => [b, i])), h = Math.max(6, Math.ceil(all.length / n)); return { rows: Math.min(h, Math.max(6, all.length)), out: all.map(([b, i], k) => { b.head = !i ? 1 : k % h ? 0 : 2; return [Math.floor(k / h), k % h, b]; }) }; }
    const T = groups.reduce((t, s) => t + s.b.length, 0), order = [...groups].sort((a, b) => b.b.length - a.b.length || b.l.length - a.l.length);
    for (let h = Math.max(6, Math.ceil(T / n)); ; h++) {
      const load = Array(n).fill(0), out = [], tall = order.filter((s) => s.b.length > h * 1.3), add = (b, c, head) => { b.head = head; out.push([c, load[c]++, b]); }; let c = -1;
      for (const s of tall) { c++; s.b.forEach((b, i) => { if (i && i % h === 0) c++; if (c < n) add(b, c, !i ? 1 : i % h === 0 ? 2 : 0); }); }
      if (c >= n) continue;
      const less = order.filter((s) => !tall.includes(s)), nl = secs.get('nl'); if (less.includes(nl)) less.unshift(...less.splice(less.indexOf(nl), 1));
      for (const s of less) { const at0 = load.indexOf(Math.min(...load)); s.b.forEach((b, i) => add(b, at0, i ? 0 : 1)); }
      return { rows: Math.max(...load), out };
    }
  }
  arrange();
  const light = (h) => (.299 * parseInt(h.slice(1, 3), 16) + .587 * parseInt(h.slice(3, 5), 16) + .114 * parseInt(h.slice(5), 16)) > 140;
  // Warm licht op de ruggen, per kleur vooraf uitgerekend (zachte belichting met geelwit).
  const lit = (h) => '#' + [255, 224, 172].map((l, k) => { const c = parseInt(h.slice(1 + k * 2, 3 + k * 2), 16) / 255, D = c > .25 ? Math.sqrt(c) : ((16 * c - 12) * c + 4) * c; return Math.round((c + .78 * (2 * l / 255 - 1) * (D - c)) * 255).toString(16).padStart(2, '0'); }).join('');
  const dye = () => items.forEach((d) => { d.wa = lit(d.a); d.wb = lit(d.b); d.ink = light(d.a) ? '#15100c' : '#fff'; }); dye();
  function layout() {
    vw = root.clientWidth; vh = root.clientHeight;
    dens = full = Math.min(2, devicePixelRatio || 1, Math.sqrt(2.1e6 / (vw * vh))); cv.width = Math.round(vw * dens); cv.height = Math.round(vh * dens); tiles.clear(); base = null;
    const want = clamp((vh - 130) / vw, .55, 1.8);
    for (cols = 2; ; cols++) { const p = pack(cols); rows = p.rows; if ((rows * PITCH + TOP + FOOT) / (cols * (BAY + WOOD) + 500) > want) continue;
      bays.length = per.length = 0; for (const [c, r, b] of p.out) { const bi = r * cols + c; bays[bi] = b; per[bi] = b.l.map((f) => Object.assign(items0.get(f), { bi })); } break; }
    W = cols * (BAY + WOOD) + WOOD; H = TOP + rows * PITCH + WOOD + FOOT;
    box = { x: -130, y: -170, w: W + 260, h: H + 370 };
    fit = Math.min(vw / box.w, (vh - 120) / box.h);
  }
  const bayAt = (bi) => [WOOD + (bi % cols) * (BAY + WOOD), TOP + Math.floor(bi / cols) * PITCH + PITCH - 6];
  const place = (d) => { const [x, y0] = bayAt(d.bi), y = y0 - 7 - d.back, last = !X && !front && d.k === per[d.bi].length - 1 && d.k > 1 && d.k < PER - 4; return { x: x + (front ? 3 : 8) + d.x + (last ? 25 : 0), y: y - DVD.h, tilt: last ? -.13 : 0 }; };

  // ---------- Camera ----------
  const cam = { x: 0, y: 0, s: 1 };
  let fly = null, vx = 0, vy = 0, need = true, raf = 0, t0 = performance.now(), prev = t0, held = null;
  const home = () => ({ x: box.x + box.w / 2, y: box.y + box.h / 2 + 0, s: fit });
  const MAX = 2.6;
  const THIN = X ? 24 : DVD.w, clear = (s) => (front ? wide * s >= 44 : THIN * s >= 11); // groot genoeg om er een te pakken
  function bound(c) {
    c.s = clamp(c.s, fit, MAX);
    const hw = vw / 2 / c.s, hh = (vh - 120) / 2 / c.s;
    c.x = box.w > 2 * hw ? clamp(c.x, box.x + hw, box.x + box.w - hw) : box.x + box.w / 2;
    c.y = box.h > 2 * hh ? clamp(c.y, box.y + hh, box.y + box.h - hh) : box.y + box.h / 2;
    return c;
  }
  const go = (to, ms = 750) => { intro = false; vx = vy = 0; bound(to); if (calm) { Object.assign(cam, to); need = true; } else fly = { from: { ...cam }, to, t: performance.now(), ms }; hud(to.s); };
  const sx = (x) => (x - cam.x) * cam.s + vw / 2, sy = (y) => (y - cam.y) * cam.s + vh / 2, wx = (x) => (x - vw / 2) / cam.s + cam.x, wy = (y) => (y - vh / 2) / cam.s + cam.y;
  const zoom = (k, x, y) => { intro = false; fly = null; const a = wx(x), b = wy(y); cam.s = clamp(cam.s * k, fit, MAX); cam.x = a - (x - vw / 2) / cam.s; cam.y = b - (y - vh / 2) / cam.s; bound(cam); need = true; hud(cam.s); };
  let total, count, rank, tally;
  const tell = () => { total = X ? X.count().n : items.length; count = `${total.toLocaleString('nl-NL')} ${X ? (total === 1 ? 'seizoen' : 'seizoenen') : total === 1 ? 'film' : 'films'}`; rank = who ? 'Kast van ' + who : X ? X.count().rank : RANKS.filter(([m]) => items.length >= m).pop()[1]; tally = who ? `${who} heeft ${count} gezien.` : `${count} gezien.`; }; tell();
  // Van dichtbij beginnen: één kolom breed, linksboven. Daarvoor zie je even de hele kast vollopen.
  const close = () => { const s = Math.max(fit * 1.25, Math.min(vw / (BAY + 110), vh / 900)); return bound({ x: -40 + vw / 2 / s, y: -150 + (vh - 60) / 2 / s, s }); };
  let near = null, intro = !calm && items.length > 0;
  function hud(s) {
    const z = s <= fit * 1.15 ? 0 : !clear(s) ? 1 : 2; all.hidden = !z || !!held; side.hidden = !!held || !items.length; sort.hidden = side.hidden || (!rated && !X); if (held || z === near) return;
    near = z; say.textContent = !items.length && X ? X.empty : !items.length ? who ? `De kast van ${who} is nog leeg.` : 'Je kast is nog leeg. Swipe films naar rechts en ze komen hier te staan.' : z === 2 ? X ? 'Tik op een doos om hem eruit te halen.' : 'Tik op een dvd om hem eruit te halen.' : `${tally} Tik op een plank.${X?.note() || ''}`;
  }
  const named = () => cv.setAttribute('aria-label', `Boekenkast${who ? ' van ' + who : ''} met ${count}. ` + groups.map((s) => `${s.name}: ${s.n ?? s.l.length}`).join(', ')); named();

  // ---------- Tekenen ----------
  const cut = new Map();
  function title(c, d, max) { // titel inkorten tot hij op de rug past; één keer per film
    let t = cut.get(d); if (t) return t;
    t = d.f.t; const w = (x) => c.measureText(x).width; if (w(t) > max) { while (t.length > 3 && w(t + '…') > max) t = t.slice(0, -1); t = t.trimEnd() + '…'; }
    cut.set(d, t); return t;
  }
  function rect(c, x, y, w, h) { g.fillStyle = c; g.fillRect(x, y, w, h); }
  // Houtstructuur: één plaatje, met kleinere versies zodat het van ver niet gaat flikkeren.
  const RES = 1.6, warm = document.createElement('canvas'), mips = [warm];
  { warm.width = img.width; warm.height = img.height; const q = warm.getContext('2d'); q.drawImage(img, 0, 0); q.globalCompositeOperation = 'soft-light'; q.fillStyle = '#ffdca6b0'; q.fillRect(0, 0, img.width, img.height); } // één keer lichter maken, daarna gratis
  for (let k = 1; k < 6; k++) { const c = document.createElement('canvas'), q = mips[k - 1]; c.width = q.width / 2; c.height = q.height / 2; c.getContext('2d').drawImage(q, 0, 0, c.width, c.height); mips.push(c); }
  const pats = mips.map((m) => g.createPattern(m, 'repeat')), M = new DOMMatrix();
  function wood(x, y, w, h, seed = 0, up = false) { // maten in de wereld; up: nerf van boven naar beneden
    const s = cam.s, l = clamp(Math.floor(-Math.log2(s / RES) + .3), 0, 5), k = s / RES * 2 ** l, X = sx(x), Y = sy(y), ox = seed * 173 % 640, oy = seed * 97 % 320, p = pats[l];
    if (X > vw || Y > vh || X + w * s < 0 || Y + h * s < 0) return;
    M.a = up ? 0 : k; M.b = up ? k : 0; M.c = up ? -k : 0; M.d = up ? 0 : k; M.e = X - (up ? oy : ox) * s; M.f = Y - (up ? ox : oy) * s; p.setTransform(M);
    g.fillStyle = p; g.fillRect(X, Y, w * s + .4, h * s + .4);
  }
  function fade(x, y, w, h, stops, across) { // verloop in wereldmaten: van boven naar beneden, of opzij
    const s = cam.s, X = sx(x), Y = sy(y), W2 = w * s, H2 = h * s; if (X > vw || Y > vh || X + W2 < 0 || Y + H2 < 0) return;
    const q = across ? g.createLinearGradient(X, 0, X + W2, 0) : g.createLinearGradient(0, Y, 0, Y + H2); stops.forEach(([a, c]) => q.addColorStop(a, c)); g.fillStyle = q; g.fillRect(X, Y, W2 + .4, H2 + .4);
  }
  // Plastic van een dvd-hoes: ronde rug, glans en donkere naad. Eén keer getekend, op elke rug gelegd.
  const gloss = document.createElement('canvas'); gloss.width = 28; gloss.height = 380;
  { const q = gloss.getContext('2d'), a = q.createLinearGradient(0, 0, 28, 0); for (const [t, c] of [[0, '#000b'], [.07, '#0006'], [.16, '#fff5'], [.26, '#fff1'], [.55, '#0000'], [.86, '#0005'], [1, '#000c']]) a.addColorStop(t, c); q.fillStyle = a; q.fillRect(0, 0, 28, 380);
    const b = q.createLinearGradient(0, 0, 0, 380); for (const [t, c] of [[0, '#fff5'], [.008, '#fff2'], [.016, '#0004'], [.03, '#0000'], [.8, '#0000'], [1, '#0007']]) b.addColorStop(t, c); q.fillStyle = b; q.fillRect(0, 0, 28, 380); }
  function room() {
    const s = cam.s, fy = sy(H); rect('#b9a88f', 0, 0, vw, Math.min(vh, fy) + 1); if (fy > vh + 200 * s) return;
    fade(-9000, H - 150, 20000, 150, [[0, '#e6d9c4'], [.06, '#a8967e'], [.12, '#cbbba3'], [.93, '#b7a68d'], [1, '#5d4e3e']]);
    if (fy < vh) { wood(wx(0) - 5, H, vw / s + 10, (vh - fy) / s + 5, 3); rect('#28100066', 0, fy, vw, vh - fy); let y = H, h = 34; for (let r = 0; sy(y) < vh && r < 12; r++, h *= 1.4) { rect('#0007', 0, sy(y), vw, Math.max(.6, 2 * s)); y += h; } fade(-9000, H, 20000, 70, [[0, '#0007'], [1, '#0000']]); }
  }
  // Lichtbundel van een spotje: één klein plaatje dat per kolom wordt uitgerekt.
  const beam = document.createElement('canvas'); beam.width = 96; beam.height = 128;
  { const q = beam.getContext('2d'), d = q.createImageData(96, 128); for (let i = 0, y = 0; y < 128; y++) for (let x = 0; x < 96; x++, i += 4) { const v = y / 128, u = (x - 47.5) / 48; d.data[i] = 255; d.data[i + 1] = 232; d.data[i + 2] = 186; d.data[i + 3] = 160 * Math.exp(-((u / (.26 + .5 * v)) ** 2) * 1.7) * (1 - v) ** 1.5 * (1 - u * u); } q.putImageData(d, 0, 0); }
  const middle = (c) => WOOD + c * (BAY + WOOD) + BAY / 2;
  function spots() { // messing spotjes boven de kroonlijst
    const s = cam.s; if (sy(-20) < 0) return;
    for (let c = 0; c < cols; c++) { const x = middle(c); if (sx(x + 90) < 0 || sx(x - 90) > vw) continue; rect('#6e5120', sx(x - 4), sy(-96), 8 * s, 64 * s); fade(x - 78, -112, 156, 30, [[0, '#7d5c24'], [.3, '#f2d794'], [.6, '#b98f42'], [1, '#6e5120']]); rect('#fff3cf', sx(x - 70), sy(-83), 140 * s, 5 * s); }
  }
  // Leeg plankvak met hout en schaduw. Per maat één keer gemaakt, daarna alleen nog neergezet.
  const arts = new Map();
  function onto(c, x, y, z, fn) { const was = [g, vw, vh, cam.x, cam.y, cam.s]; g = c.getContext('2d', { alpha: false }); vw = c.width; vh = c.height; cam.s = z; cam.x = x + vw / 2 / z; cam.y = y + vh / 2 / z; try { fn(); } finally { [g, vw, vh, cam.x, cam.y, cam.s] = was; } return c; }
  function shelfArt(v) {
    const z = Math.min(2, cam.s), id = z + '/' + v; let c = arts.get(id); if (c) return c;
    c = document.createElement('canvas'); c.width = Math.ceil((BAY + WOOD) * z); c.height = Math.ceil(PITCH * z);
    onto(c, 0, 0, z, () => { const x = WOOD, h = PITCH - WOOD, y = h;
      wood(0, 0, WOOD, PITCH, v * 5 + 2, true); fade(0, 0, WOOD, PITCH, [[0, '#ffe0b040'], [.12, '#ffe0b018'], [.5, '#0000'], [1, '#0008']], true);
      wood(x, 0, BAY, h, v * 3 + 1); fade(x, 0, BAY, h, [[0, '#120804d0'], [.25, '#12080490'], [.65, '#1208046c'], [1, '#12080484']]);
      fade(x, 0, 16, h, [[0, '#0002'], [1, '#0009']], true); fade(x + BAY - 16, 0, 16, h, [[0, '#0007'], [1, '#0002']], true);
      wood(x, y - 15, BAY, 15, v * 5); fade(x, y - 15, BAY, 15, [[0, '#0009'], [.5, '#0005'], [1, '#ffd9a022']]);
      wood(x, y, BAY, WOOD, v * 7 + 5); fade(x, y, BAY, WOOD, [[0, '#ffe6bf80'], [.1, '#ffe6bf28'], [.45, '#0000'], [.85, '#0004'], [1, '#0009']]);
    });
    arts.set(id, c); return c;
  }
  // De rug van een hoes, op de plank en in je hand dezelfde.
  function paint(c, d, x, y, w, h, s, A = d.a, B = d.b) {
    const box = (k, ...r) => { c.fillStyle = k; c.fillRect(...r); };
    const e = w > 6 ? w * .055 : 0, v = d.h % 4; if (e) box('#101012', x, y, w + .3, h);
    box(A, x + e, y + e, w - e * 2 + (e ? 0 : .3), h - e * 2);
    if (v === 0) { box(B, x + e, y + h * .045, w - e * 2, h * .035); box(B, x + e, y + h * .86, w - e * 2, h * .012); }
    else if (v === 1) box(B, x + e, y + h * .87, w - e * 2, h * .13 - e);
    else if (v === 2) { box(B, x + e, y + h * .075, w - e * 2, h * .006); box(B, x + e, y + h * .87, w - e * 2, h * .006); }
    else box(B, x + e, y + e, w - e * 2, h * .08);
    const ink = v === 1 ? (d.inkb ??= light(d.b) ? '#15100c' : '#fff') : d.ink;
    if (w >= 9.5) {
      c.save(); c.translate(x + w * .52, y + h * .11); c.rotate(Math.PI / 2); c.scale(s * 8 / 40, s * 8 / 40); c.font = `500 40px ${font}`; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillStyle = d.ink;
      c.fillText(title(c, d, 690), 0, 2); c.restore();
    }
    if (w >= 16) { c.fillStyle = ink; c.font = `500 ${4.6 * s}px ${font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d.f.y, x + w / 2, y + h * .905); c.strokeStyle = ink; c.lineWidth = .7 * s; c.beginPath(); c.arc(x + w / 2, y + h * .95, 2.6 * s, 0, 7); c.moveTo(x + w / 2 + .9 * s, y + h * .95); c.arc(x + w / 2, y + h * .95, .9 * s, 0, 7); c.stroke(); }
    if (w > 1.6) c.drawImage(gloss, x, y, w + .3, h);
  }
  function spine(d) {
    const p = place(d), s = cam.s, x = sx(p.x), y = sy(p.y), w = d.w * s, h = DVD.h * s, tilt = p.tilt;
    if (x > vw + h || x + w < -h || y > vh || y + h < 0) return;
    g.save();
    if (tilt) { g.translate(x, y + h); g.rotate(tilt); g.translate(-x, -y - h); }
    if (X) X.paint(g, d, x, y, w, h, s, d.wa, d.wb, tools); else paint(g, d, x, y, w, h, s, d.wa, d.wb);
    if (d.back && !d.f.dicht) rect(`rgba(0,0,0,${d.back * .09})`, x, y, w + .3, h);
    g.restore();
  }
  // Voorkant van een hoes, met de scherpste afbeelding die er al is.
  let mini = null;
  const tools = { gloss, font, light };
  const sheen = document.createElement('canvas'); sheen.width = 128; sheen.height = 190;
  { const q = sheen.getContext('2d'); let a = q.createLinearGradient(0, 0, 128, 0); for (const [t, c] of [[0, '#000a'], [.012, '#fff5'], [.03, '#fff0'], [.05, '#0004'], [.07, '#0000'], [.985, '#0000'], [1, '#0008']]) a.addColorStop(t, c); q.fillStyle = a; q.fillRect(0, 0, 128, 190);
    a = q.createLinearGradient(0, 0, 0, 190); for (const [t, c] of [[0, '#fff6'], [.008, '#0006'], [.16, '#0000'], [.97, '#0000'], [1, '#0008']]) a.addColorStop(t, c); q.fillStyle = a; q.fillRect(0, 0, 128, 190);
    a = q.createLinearGradient(20, 0, 110, 60); for (const [t, c] of [[.35, '#fff0'], [.5, '#ffffff24'], [.52, '#fff0']]) a.addColorStop(t, c); q.fillStyle = a; q.fillRect(0, 0, 128, 190); }
  function cover(d) {
    const p = place(d), s = cam.s, x = sx(p.x), y = sy(p.y), w = wide * s, h = DVD.h * s; if (x > vw || x + w < -4 * s || y > vh || y + h < 0) return;
    if (X) return X.cover(g, d, x, y, w, h, s, (s >= 2 && large.get(d.i)) || (s >= .8 && small.get(d.i)), sheen, tools);
    rect('#0007', x + 2 * s, y + 3 * s, w, h - 3 * s); const m = (s >= 2 && large.get(d.i)) || (s >= .8 && small.get(d.i));
    if (m) g.drawImage(m, x, y, w, h); else if (mini) g.drawImage(mini, d.i % 72 * 36, Math.floor(d.i / 72) * 54, 36, 54, x, y, w, h); else rect(d.a, x, y, w, h);
    g.drawImage(sheen, x, y, w, h);
  }
  // Van dichtbij: scherpe hoezen halen voor wat in beeld is, en ze op de bestaande tegels tekenen.
  let loading = 0; const failed = new Set();
  function want() {
    if (!front || !root.isConnected || fly || navigator.connection?.saveData) return; const k = level(cam.s); if (k < 0) return;
    const l = []; for (const d of items) { const p = place(d), x = sx(p.x + wide / 2) - vw / 2, y = sy(p.y + 95) - vh / 2; if (Math.abs(x) < vw / 2 + 60 && Math.abs(y) < vh / 2 + 60) l.push([Math.hypot(x, y), d]); }
    l.sort((a, b) => a[0] - b[0]); const near3 = l.slice(0, 160).map((x) => x[1]), todo = near3.filter((d) => !small.has(d.i) && !failed.has(d.i)).map((d) => [d, getSmall, small]);
    if (k > 0) todo.push(...near3.slice(0, 12).filter((d) => !large.has(d.i) && !failed.has(d.i + 'g')).map((d) => [d, getLarge, large]));
    for (const [d, f, map] of todo) { if (loading >= 4) break; const id = map === large ? d.i + 'g' : d.i; if (asked.has(id)) continue; asked.add(id); loading++; f(d.i).then(() => { loading--; asked.delete(id); if (map.has(d.i)) stamp(d); else failed.add(id); want(); }); }
  }
  const asked = new Set();
  function stamp(d) { if (!front) return; const p = place(d); for (const [n, t] of tiles) { const [k, a, b] = n.split(',').map(Number), u = TILE / 2 ** k; if (k > -1 && p.x < (a + 1) * u && p.x + wide > a * u && p.y < (b + 1) * u && p.y + DVD.h > b * u) { onto(t.c, a * u, b * u, 2 ** k, () => cover(d)); need = true; } } }
  async function turn() { // knop: ruggen of voorkanten
    if (held || side.disabled) return; side.disabled = true;
    if (!mini && !X) { side.textContent = 'Laden…'; try { mini = await blob('voor.webp').then((b) => createImageBitmap(b)).catch(() => snip('voor.webp', 0, 0, 2592, 3942)); } catch { side.textContent = 'Voorkanten'; side.disabled = false; say.textContent = 'De voorkanten laden nu niet. Probeer het opnieuw.'; return; } }
    if (!root.isConnected) return;
    front = !front; again(); side.textContent = front ? 'Ruggen' : 'Voorkanten'; side.disabled = false;
  }
  function again() { intro = false; fly = null; vx = vy = 0; hover = null; arrange(); layout(); Object.assign(cam, items.length ? close() : home()); near = null; hud(cam.s); need = true; }
  side.onclick = turn;
  sort.onchange = () => {
    if (held) return; mode = sort.value; groups = sorted(mode); again(); named();
    if (['fav', 'stars'].includes(mode) && !seen.some((f) => rated(f)[mode === 'fav' ? 1 : 0])) say.textContent = who ? `${who} heeft nog geen ${mode === 'fav' ? 'favorieten' : 'sterren gegeven'}.` : mode === 'fav' ? 'Je hebt nog geen favorieten. Geef ' + (X ? 'series een hartje in Mijn series.' : 'films een hartje in Mijn films.') : `Je hebt nog geen sterren gegeven. Dat kan in Mijn ${X ? 'series' : 'films'}.`;
  };
  function web(x, y) { const s = cam.s; g.strokeStyle = '#fff2'; g.lineWidth = Math.max(.4, .7 * s); g.beginPath(); for (const [a, b] of [[95, 0], [82, 40], [40, 82], [0, 95]]) { g.moveTo(x, y); g.lineTo(x + a * s, y + b * s); } for (const k of [.4, .7, 1]) { g.moveTo(x + 90 * k * s, y); g.quadraticCurveTo(x + 58 * k * s, y + 22 * k * s, x + 56 * k * s, y + 56 * k * s); g.quadraticCurveTo(x + 22 * k * s, y + 58 * k * s, x, y + 90 * k * s); } g.stroke(); }
  function card(b, x, y) { // kaartje op de plankrand; van ver groter, zodat het leesbaar blijft
    const s = cam.s, z = clamp(10.5 / s, 15, 54), t = b.head === 2 ? `${b.name}, vervolg` : b.total ? `${b.name}  ${b.total}` : b.name; g.font = `600 ${z * s}px ${font}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    const w = g.measureText(t).width + z * .9 * s, h = z * 1.32 * s, X = sx(x + 12), Y = sy(y + WOOD / 2) - h / 2;
    rect('#0008', X + 1.5 * s, Y + 3 * s, w, h); rect(b.total ? '#efe2c6' : '#9c8b70', X, Y, w, h); rect('#fff6', X, Y, w, Math.max(.5, s)); g.fillStyle = b.total ? '#2a1a0e' : '#2f2316'; g.fillText(t, X + z * .45 * s, Y + h * .54); return 12 + w / s;
  }
  // Bordjes voor franchise of regisseur, onder de eerste film van de groep. Alleen als ze leesbaar zijn en passen, anders de achternaam.
  const wide1 = new Map(), measure = (t) => { let w = wide1.get(t); if (!w) { cg.font = `500 100px ${font}`; wide1.set(t, (w = cg.measureText(t).width / 100)); } return w; };
  function signs(b, x, y, from) {
    const s = cam.s; if (s < .4 || !b.marks.length) return; const z = clamp(9.5 / s, 11, 21), h = z * 1.3, Y = sy(y + WOOD / 2) - h * s / 2;
    b.marks.forEach((m, i) => { const off = (m) => 8 + (m.x ?? m.k * step), a = Math.max(off(m), from ? from + 6 : 0), e = i + 1 < b.marks.length ? off(b.marks[i + 1]) - 3 : BAY, t = [m.t.name, m.t.short].find((t) => measure(t) * z + z * .8 <= e - a); if (!t) return;
      const X = sx(x + a), w = (measure(t) * z + z * .8) * s; if (X > vw || X + w < 0) return; rect('#0007', X + 1, Y + 2 * s, w, h * s); rect('#2a1a10', X, Y, w, h * s); rect('#e8c87855', X, Y, w, Math.max(.5, .8 * s));
      g.font = `500 ${z * s}px ${font}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#f0dcae'; g.fillText(t, X + z * .4 * s, Y + h * s * .54); });
  }
  const end = (l) => (X && !front && l.length ? l.at(-1).x + l.at(-1).w : l.length * step);
  function paintWorld() {
    const s = cam.s, shown = total; room();
    // schaduw op de muur, romp van de kast
    fade(W, 10, 150, H - 10, [[0, '#000a'], [1, '#0000']], true); fade(-60, H - 14, W + 160, 60, [[0, '#000c'], [1, '#0000']]);
    for (let c = 0; c <= cols; c++) { const x = c * (BAY + WOOD); wood(x, 0, WOOD, H, c * 5 + 2, true); fade(x, 0, WOOD, H, [[0, '#ffe0b040'], [.12, '#ffe0b018'], [.5, '#0000'], [1, '#0008']], true); }
    // fries en kroonlijst
    wood(WOOD, 0, W - WOOD * 2, TOP + 18, 3); fade(WOOD, 0, W - WOOD * 2, TOP + 18, [[0, '#000a'], [.16, '#0002'], [.8, '#0000'], [.96, '#0000'], [.97, '#ffe0b030'], [1, '#0005']]);
    for (const [y, h, o, l] of [[14, 16, 8, [[0, '#0007'], [.6, '#0002'], [1, '#0009']]], [-10, 24, 20, [[0, '#0008'], [.5, '#0000'], [1, '#0007']]], [-34, 24, 36, [[0, '#ffe6bf66'], [.12, '#ffe6bf1c'], [.6, '#0000'], [1, '#0008']]]]) { wood(-o, y, W + o * 2, h, y + 90); fade(-o, y, W + o * 2, h, l); }
    // koperen plaat met het aantal
    const pw = 620, px = W / 2 - pw / 2, py = 52, ph = 146; rect('#0008', sx(px + 3), sy(py + 5), pw * s, ph * s); fade(px, py, pw, ph, [[0, '#8f6a2c'], [.28, '#e8c878'], [.45, '#c9a04e'], [.7, '#f0d68e'], [1, '#8a6528']], true); fade(px, py, pw, ph, [[0, '#fff6'], [.05, '#fff0'], [.93, '#0000'], [1, '#0007']]);
    for (const [a, b] of [[16, 16], [pw - 16, 16], [16, ph - 16], [pw - 16, ph - 16]]) { g.fillStyle = '#6b4c1c'; g.beginPath(); g.arc(sx(px + a), sy(py + b), 6 * s, 0, 7); g.fill(); g.strokeStyle = '#2f1f08'; g.lineWidth = 1.5 * s; g.beginPath(); g.moveTo(sx(px + a - 4), sy(py + b - 2)); g.lineTo(sx(px + a + 4), sy(py + b + 2)); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [o, c] of [[1.6, '#fff1c4a0'], [0, '#3a2609']]) { g.fillStyle = c; g.font = `600 ${82 * s}px ${font}`; g.fillText(`${shown.toLocaleString('nl-NL')} ${X ? (shown === 1 ? 'seizoen' : 'seizoenen') : shown === 1 ? 'film' : 'films'}`, sx(W / 2), sy(py + 58 + o)); g.font = `500 ${36 * s}px ${font}`; g.fillText(rank, sx(W / 2), sy(py + 116 + o)); }
    const seen = []; for (let bi = 0; bi < cols * rows; bi++) { const [x, y] = bayAt(bi); if (sx(x - WOOD) < vw && sx(x + BAY) > 0 && sy(y - PITCH) < vh && sy(y + WOOD) > 0) seen.push([bi, x, y]); }
    for (const [bi, x, y] of seen) g.drawImage(shelfArt((bi * 7 + Math.floor(bi / cols)) % 3), sx(x - WOOD), sy(y - PITCH + WOOD), (BAY + WOOD) * s + .3, PITCH * s + .3);
    for (let c = 0; c < cols; c++) { const x = middle(c) - BAY / 2, h = Math.min(1150, H * .6); if (sx(x) < vw && sx(x + BAY) > 0 && sy(-34 + h) > 0) g.drawImage(beam, sx(x), sy(-34), BAY * s, h * s); }
    for (const [bi, x, y] of seen) { const b = bays[bi]; if (!b) continue; const l = per[bi]; if (!b.l.length) { web(sx(x), sy(y - PITCH + WOOD)); continue; }
      if (!X || l.some((d) => !d.f.dicht)) fade(x + 6, y - 9, end(l) + (front ? -6 : 10), 8, [[0, '#000c'], [1, '#0000']]);
      if (front) { for (const d of l) cover(d); continue; }
      for (const d of l) spine(d); fade(x, y - PITCH + WOOD, end(l) + 12, 44, [[0, '#0008'], [.35, '#0003'], [1, '#0000']]);
    }
    wood(-10, H - FOOT + 6, W + 20, FOOT - 6, 11); fade(-10, H - FOOT + 6, W + 20, FOOT - 6, [[0, '#ffe6bf60'], [.06, '#ffe6bf18'], [.16, '#0006'], [.22, '#0001'], [1, '#0009']]);
    spots();
  }
  // Tegels: de kast wordt per stukje één keer getekend. Bewegen is daarna alleen nog plaatjes verschuiven.
  const TILE = 512;
  let used = 0;
  const level = (s) => clamp(Math.ceil(Math.log2(s * full) - .35), -6, 2), key = (k, a, b) => `${k},${a},${b}`;
  function bake(k, a, b) {
    const c = document.createElement('canvas'), z = 2 ** k; c.width = c.height = TILE; onto(c, a * TILE / z, b * TILE / z, z, paintWorld);
    tiles.set(key(k, a, b), { c, t: used });
  }
  function span(c, k) { const u = TILE / 2 ** k, x0 = c.x - vw / 2 / c.s, y0 = c.y - vh / 2 / c.s; return [Math.floor(x0 / u), Math.floor(y0 / u), Math.floor((x0 + vw / c.s) / u), Math.floor((y0 + vh / c.s) / u)]; }
  function lacking(c, k) { // ontbrekende tegels in beeld, het midden eerst
    const [a0, b0, a1, b1] = span(c, k), l = []; for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) if (!tiles.has(key(k, a, b))) l.push([Math.hypot(a - (a0 + a1) / 2, b - (b0 + b1) / 2), a, b]);
    return l.sort((p, q) => p[0] - q[0]);
  }
  function work(ms) { // binnen de tijd die er is tegels bijtekenen: eerst het overzicht, dan wat in beeld is of komt
    const end = performance.now() + ms; let did = false; base ??= level(fit);
    do {
      const h = home(), c = fly ? fly.to : cam, k = level(c.s); let l = lacking(h, base), kk = base; if (!l.length) { l = lacking(c, k); kk = k; } if (!l.length && intro) { const n = close(); kk = level(n.s); l = lacking(n, kk); }
      if (!l.length) break; bake(kk, l[0][1], l[0][2]); did = true;
    } while (performance.now() < end);
    const most = Math.max(70, cv.width * cv.height / TILE ** 2 * 6); if (tiles.size > most) for (const [n] of [...tiles].filter(([n, x]) => x.t < used - 1 && !n.startsWith(base + ',')).sort((p, q) => p[1].t - q[1].t).slice(0, tiles.size - most)) tiles.delete(n);
    return did;
  }
  let rough = false;
  function draw(moving) {
    rough = moving; const want = moving && lag > 6 ? full * .6 : full; if (want !== dens) { dens = want; cv.width = Math.round(vw * dens); cv.height = Math.round(vh * dens); }
    used++; const k = level(cam.s), u = TILE / 2 ** k, [a0, b0, a1, b1] = span(cam, k), px = (x) => Math.round(sx(x) * dens), py = (y) => Math.round(sy(y) * dens);
    cg.setTransform(1, 0, 0, 1, 0, 0); cg.imageSmoothingQuality = moving ? 'low' : 'medium';
    for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
      const X = px(a * u), Y = py(b * u), w = px((a + 1) * u) - X, h = py((b + 1) * u) - Y; let j = k, t;
      for (; j >= base; j--) { const f = 2 ** (k - j); if ((t = tiles.get(key(j, Math.floor(a / f), Math.floor(b / f))))) { const n = TILE / f; t.t = used; cg.drawImage(t.c, (a - Math.floor(a / f) * f) * n, (b - Math.floor(b / f) * f) * n, n, n, X, Y, w, h); break; } }
      if (!t) { cg.fillStyle = '#2a1d14'; cg.fillRect(X, Y, w, h); }
    }
    cg.setTransform(dens, 0, 0, dens, 0, 0);
    bays.forEach((b, bi) => { const [x, y] = bayAt(bi), X = sx(x), Y = sy(y); if (X < vw && X > -BAY * cam.s && Y < vh + 20 && Y > -40) signs(b, x, y, b.head ? card(b, x, y) : 0); });
    if (held) { const p = place(held.d), s = cam.s; cg.save(); cg.translate(sx(p.x), sy(p.y + DVD.h)); cg.rotate(p.tilt); cg.fillStyle = '#0c0603'; cg.fillRect(0, -DVD.h * s, held.d.w * s, DVD.h * s); cg.restore(); }
  }

  // ---------- Hoezen: klein (snel) en groot (scherp). Alleen het stukje van deze film blijft in het geheugen ----------
  const small = new Map(), large = new Map(), busy = new Map();
  async function snip(u, x, y, w, h) { const m = new Image(), c = document.createElement('canvas'); m.src = u; await m.decode(); c.width = w; c.height = h; c.getContext('2d').drawImage(m, x, y, w, h, 0, 0, w, h); return c; } // voor oudere browsers
  const blobs = new Map();
  function blob(u) { let p = blobs.get(u); if (!p) { p = fetch(u).then((r) => { if (!r.ok) throw Error(u); return r.blob(); }); p.catch(() => blobs.delete(u)); blobs.set(u, p); if (blobs.size > 24) blobs.delete(blobs.keys().next().value); } return p; }
  function get(map, max, i, u, x, y, w, h, to) {
    if (map.has(i)) return Promise.resolve(); const id = u + i; let p = busy.get(id);
    if (!p) { p = blob(u).then((b) => createImageBitmap(b, x * w, y * h, w, h, ...(to ? [to] : []))).catch(() => snip(u, x * w, y * h, w, h)).then((m) => { map.set(i, m); if (map.size > max) map.delete(map.keys().next().value); }).catch(() => {}).finally(() => busy.delete(id)); busy.set(id, p); }
    return p;
  }
  const getSmall = (i) => X ? get(small, front ? 320 : 120, i, ...X.pic(i), { resizeWidth: 150, resizeHeight: 225, resizeQuality: 'medium' }) : get(small, front ? 320 : 120, i, `t/${Math.floor(i / 64)}.webp`, i % 8, Math.floor(i % 64 / 8), 150, 225), getLarge = (i) => { if (X) return get(large, 16, i, ...X.pic(i)); const [u, x, y] = sheet(i); return get(large, 16, i, u, x, y, 460, 690); };
  let calmAt = 0, run = 0;
  function ahead() { // staat het beeld stil en zijn de titels leesbaar, dan de hoezen in beeld alvast halen, het midden eerst
    if (front) return want(); if (!clear(cam.s) || navigator.connection?.saveData) return;
    const me = ++run, l = []; for (const d of items) { const p = place(d), x = sx(p.x) - vw / 2, y = sy(p.y + 95) - vh / 2; if (Math.abs(x) < vw / 2 && Math.abs(y) < vh / 2) l.push([Math.hypot(x, y), d.i]); }
    const q = l.sort((a, b) => a[0] - b[0]).slice(0, 20).map((x) => x[1]).filter((i) => !small.has(i)), next = () => { if (me === run && q.length && root.isConnected) return getSmall(q.shift()).then(next); };
    for (let k = 0; k < 2; k++) next();
  }
  // Welke doos staat er op deze plek van de plank?
  const pick = (row, x) => (X && !front ? row.find((d) => x >= d.x && x < d.x + d.w) : row[Math.floor(x / step)]);
  const under = (x, y) => { const x0 = wx(x), Y = wy(y), c = Math.floor((x0 - WOOD) / (BAY + WOOD)), bi = Math.floor((Y - TOP) / PITCH) * cols + c; if (c < 0 || c >= cols || !per[bi] || !clear(cam.s)) return null; return pick(per[bi], x0 - bayAt(bi)[0] - 8) || null; };
  const ready = (d) => { if (d) { getSmall(d.i); getLarge(d.i); } };

  // ---------- Een dvd in je hand ----------
  const POSE = ['x', 'y', 's', 'ry', 'rx', 'lid'];
  const slot = (d) => { const p = place(d), k = DVD.h * cam.s / held.H; return { x: sx(p.x + d.w / 2) - vw / 2, y: sy(p.y + DVD.h / 2) - vh / 2, s: k / 1.1, ry: front ? 0 : 90, rx: 0, lid: 0 }; };
  const thickness = (d) => (X ? X.width(d.f) : DVD.w);
  function take(d) {
    const Hh = Math.min(vh * (X ? .48 : .6), (vw * .74) * 1.46, 620), Ww = Hh * DVD.d / DVD.h, D = Hh * thickness(d) / DVD.h, f = d.f, e = el('div', 'dv' + (f.dicht ? ' dicht' : '')), hd = D / 2;
    Object.assign(e.style, { width: Ww + 'px', height: Hh + 'px', margin: `${-Hh / 2}px 0 0 ${-Ww / 2}px` });
    const face = (c, w, h, t, ...k) => { const x = el('div', 'vl ' + c); Object.assign(x.style, { width: w + 'px', height: h + 'px', left: (Ww - w) / 2 + 'px', top: (Hh - h) / 2 + 'px', transform: t }); x.append(...k); return x; };
    const group = (z, ...k) => { const x = el('div', 'g3'); x.style.transformOrigin = `0 50% ${z}px`; x.append(...k); return x; };
    // Halve doos: rand rechts, boven en onder. De naad zit in het midden.
    const rim = (z, up) => [face('rand v h', hd, Hh, `translateZ(${z}px) rotateY(90deg) translateZ(${Ww / 2}px)${up ? '' : ' scaleX(-1)'}`), face('rand', Ww, hd, `translateZ(${z}px) rotateX(90deg) translateZ(${Hh / 2}px)`), face('rand', Ww, hd, `translateZ(${z}px) rotateX(-90deg) translateZ(${Hh / 2}px)`)];
    // Elke afbeelding is een eigen doekje: eerst klein, en zodra het kan scherp.
    const pics = [], cover = () => { const c = el('canvas'); c.width = 460; c.height = 690; pics.push(c); return c; };
    const show = () => { const m = large.get(d.i) || small.get(d.i); if (!m) return false; for (const c of pics) { const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(m, 0, 0, 460, 690); } return true; };
    // Nog geen afbeelding: effen hoes met de titel, zodat de dvd nooit blijft hangen.
    const plain = () => { for (const c of pics) { const q = c.getContext('2d'); q.fillStyle = d.a; q.fillRect(0, 0, 460, 690); q.fillStyle = d.ink; q.textAlign = 'center'; q.font = `600 46px ${font}`; let y = 250, line = ''; for (const w of f.t.split(' ')) { if (line && q.measureText(line + ' ' + w).width > 380) { q.fillText(line, 230, y); y += 56; line = w; } else line += (line && ' ') + w; } q.fillText(line, 230, y); q.font = `400 32px ${font}`; q.fillText(f.y, 230, y + 60); } };
    // Lukt uitknippen op dit toestel niet, dan toont de browser zelf het juiste stukje van het vel.
    const plan = () => { const [u, x, y, r, n = 3] = sheet(d.i); for (const c of pics) { c.getContext('2d').clearRect(0, 0, 460, 690); Object.assign(c.style, { backgroundImage: `url(${u})`, backgroundSize: `${n}00% ${r}00%`, backgroundPosition: `${x * 100 / (n - 1)}% ${y * 100 / (r - 1)}%` }); } return true; };
    const sleeve = (...k) => { const x = el('div', 'hoes'); x.append(...k, el('div', 'folie')); return x; };
    const info = el('p', 'info'), who = el('p'), txt = el('div', 'tekst'), art = el('div', 'beeld'), foot = el('div', 'voet'), tint = `color-mix(in srgb,${d.a} 38%,#0d0a08)`; art.append(cover()); txt.style.cssText = `position:absolute;inset:0;background:${tint};--c:${tint}`;
    foot.append(el('span', '', [f.m && f.m + ' min', X ? 'Boxset' : 'DVD'].filter(Boolean).join('  ·  ')), el('span', 'code')); txt.append(art, el('h2', '', f.t), el('p', '', X ? X.about(f) : [f.y, f.d.join(' & ')].filter(Boolean).join(', ')), info, foot);
    const rug = el('canvas'), q = rug.getContext('2d'), z = Math.max(2, 44 / D); rug.width = D * z; rug.height = Hh * z; if (X) X.paint(q, d, 0, 0, rug.width, rug.height, rug.width / d.f.w, d.a, d.b, tools); else paint(q, d, 0, 0, rug.width, rug.height, rug.width / DVD.w); rug.style.cssText = 'width:100%;height:100%;display:block';
    const disc = el('div', 'schijf'), paper = el('div', 'boekje'); disc.append(cover()); if (X) paper.append(...X.inside(f)); paper.append(el('h2', '', 'Met'), who);
    const clip = (t) => { const x = el('div', 'klem'); x.style.top = t; return x; };
    const lid = group(hd, face('plastic', Ww, Hh, `translateZ(${hd}px)`, sleeve(cover(), ...(X ? X.label(f) : []))), face('plastic r', Ww, Hh, 'rotateY(180deg) translateZ(-.6px)', paper, clip('22%'), clip('73%')), ...rim(hd / 2, true));
    const hinge = group(-hd, face('', D, Hh, `rotateY(-90deg) translateZ(${Ww / 2}px)`, rug), face('rand v', D, Hh, `rotateY(90deg) translateZ(${-Ww / 2 + .6}px)`), lid);
    e.append(face('plastic r', Ww, Hh, `rotateY(180deg) translateZ(${hd}px)`, sleeve(txt)), face('bak', Ww, Hh, 'translateZ(-.6px)', el('div', 'kom'), ...(X ? X.discs(f, el, cover) : []), disc, el('div', 'glim'), el('div', 'naaf')), ...rim(-hd / 2, false), hinge);
    const shadow = el('div', 'slag'); Object.assign(shadow.style, { width: Ww + 'px', height: Hh + 'px', margin: `${-Hh / 2 + 22}px 0 0 ${-Ww / 2}px` });
    held = { d, e, lid, hinge, shadow, H: Hh, W: Ww, D, open: false, back: false, t: performance.now(), v: {}, turn: 0, phase: 0, pic: show() }; if (!held.pic) plain();
    const mine = held; getSmall(d.i).then(() => { if (held === mine && !large.has(d.i)) mine.pic = show() || mine.pic; }); getLarge(d.i).then(() => { if (held === mine) mine.pic = show() || (navigator.onLine !== false && blobs.has(sheet(d.i)[0]) && plan()); });
    held.p = slot(d); held.to = { ...held.p, s: held.p.s * 1.25, y: held.p.y + 6 }; POSE.forEach((k) => (held.v[k] = 0));
    root.classList.add('uit'); shade.after(shadow, e); say.textContent = X ? X.say(f) : `${f.t} (${f.y})`; acts.hidden = false; all.hidden = side.hidden = sort.hidden = true; acts.replaceChildren();
    if (rated) { const [n, h] = rated(f); if (n || h) say.textContent += ` ${'★'.repeat(n)}${n % 1 ? '½' : ''}${h ? ' ♥' : ''}`; }
    bar.querySelector('.oordeel')?.remove(); const v = verdicts?.(d.i); if (v) acts.before(v);
    const b = (t, fn) => { const x = el('button', '', t); x.onclick = fn; acts.append(x); return x; };
    const flip = b('Omdraaien', () => { if (held.open) toggle(); held.back = !held.back; held.turn += 180; pose(); }), lidb = b('Openen', () => toggle()), away = b('Zet terug', putBack);
    if (X) { lidb.hidden = !!f.dicht; X.buttons(f, b, { again: () => { putBack(true); renew(); const n = items.find((x) => x.f.id === f.id); if (n) take(n); } }); }
    function toggle() { if (held.back) { held.back = false; held.turn += 180; } held.open = !held.open; e.classList.toggle('open', held.open); lidb.textContent = held.open ? 'Sluiten' : 'Openen'; pose(); }
    held.flip = () => (held.open ? toggle() : flip.click()); away.focus({ preventScroll: true });
    // De beschrijving eindigt op een hele regel, met puntjes als er meer is.
    const trim = () => { info.style.display = 'block'; info.style.webkitLineClamp = ''; const n = Math.floor(info.clientHeight / parseFloat(getComputedStyle(info).lineHeight) + .05); if (info.scrollHeight > info.clientHeight + 1 && n > 0) { info.style.display = '-webkit-box'; info.style.webkitLineClamp = n; } };
    more().then((I) => { const x = I?.[d.i]; if ((x?.[0] || '').length > 330) art.style.flexBasis = art.classList.contains('st') ? '24%' : '9%'; info.textContent = x?.[0] || 'Geen beschrijving gevonden.'; trim(); who.textContent = x?.[2]?.map((c) => c[0]).join(', ') || 'Geen cast gevonden.'; });
    // Pas als ze binnen zijn komen de stills in de plaats van het stukje poster. Lukt het niet, dan blijft dat staan.
    stills?.(d.i, f).then(async (l) => {
      if (held !== mine || !l.length) return;
      const got = (await Promise.all(l.map((p, k) => { const m = scene(p, !k || k === 3 ? 'w780' : 'w300'); return m.decode().then(() => m, () => null); })));
      if (held !== mine) return; const out = got.slice(0, 3).filter(Boolean);
      if (out.length) { art.replaceChildren(...out); art.classList.add('st', 'n' + out.length); if (art.style.flexBasis) art.style.flexBasis = '24%'; trim(); }
      if (got[3]) paper.prepend(got[3]);
    });
    need = true;
  }
  function pose() { if (!held || held.phase === 2) return; const o = held.open, k = o ? Math.min(1, (vw - 24) / (held.W * 2.02 + held.D)) : 1; held.rest = false; held.to = { x: o ? (held.W + held.D) * k / 2 : 0, y: X ? -vh * .1 : -34, s: k, ry: held.turn + (o ? 0 : held.back ? 14 : 24), rx: o ? 8 : 5, lid: o ? -174 : 0 }; need = true; }
  function putBack(now) {
    if (!held || held.phase === 2) return;
    held.phase = 2; held.e.classList.remove('open'); held.e.style.pointerEvents = 'none'; acts.hidden = true; bar.querySelector('.oordeel')?.remove(); root.classList.remove('uit');
    held.turn = Math.round((held.p.ry - (front ? 0 : 90)) / 360) * 360; held.to = { ...held.to, lid: 0 }; held.t = performance.now(); if (calm || now === true) done(); need = true;
  }
  function done() { held.shadow.remove(); held.e.remove(); held = null; near = null; hud(cam.s); cv.focus({ preventScroll: true }); need = true; }
  function hand(now, dt) {
    const h = held, p = h.p, v = h.v; if (h.rest && h.phase === 1 && !h.drag) return true;
    if (h.phase === 0 && now - h.t > (h.pic ? 160 : 700)) { h.phase = 1; pose(); if (calm) Object.assign(p, h.to); } // eerst de hoes, dan pas draaien
    if (h.phase === 2) { const t = slot(h.d); h.to = { ...t, ry: h.turn + (front ? 0 : 90) }; }
    const K = h.phase === 2 ? 130 : 95, C = h.phase === 2 ? 22 : 14;
    if (!h.drag) for (let m = 0; m < 2; m++) for (const k of POSE) { v[k] += ((h.to[k] - p[k]) * K - v[k] * C) * dt / 2; p[k] += v[k] * dt / 2; }
    h.e.style.transform = `translate(${p.x}px,${p.y}px) scale(${p.s}) perspective(1400px) rotateX(${p.rx}deg) rotateY(${p.ry}deg)`; const a = `rotateY(${Math.min(0, p.lid) / 2}deg)`; h.hinge.style.transform = a; h.lid.style.transform = a;
    const c = Math.cos(p.ry * Math.PI / 180);
    h.shadow.style.transform = `translate(${p.x + 14}px,${p.y}px) scale(${p.s * (Math.abs(c) * .95 + .1)},${p.s})`;
    h.rest = h.phase === 1 && !h.drag && POSE.every((k) => Math.abs(v[k]) < .02 && Math.abs(h.to[k] - p[k]) < .02);
    if (h.phase === 2 && now - h.t > 260 && (now - h.t > 1100 || (Math.abs(p.x - h.to.x) < 1.5 && Math.abs(p.y - h.to.y) < 1.5 && Math.abs(p.ry - h.to.ry) < 3))) return done();
    return true;
  }
  function frame(now) {
    raf = requestAnimationFrame(frame); if (root.hidden) return;
    const dt = Math.min(.034, (now - prev) / 1000); prev = now;
    if (fly) { const t = clamp((now - fly.t) / fly.ms, 0, 1), k = both(t), { from: a, to: b } = fly; cam.s = a.s * (b.s / a.s) ** k; const q = Math.abs(b.s - a.s) < .001 ? k : (1 / cam.s - 1 / a.s) / (1 / b.s - 1 / a.s); cam.x = a.x + (b.x - a.x) * q; cam.y = a.y + (b.y - a.y) * q; if (t === 1) fly = null; need = true; }
    else if (Math.abs(vx) + Math.abs(vy) > 8 && !ptr.size) { cam.x -= vx * dt / cam.s; cam.y -= vy * dt / cam.s; vx *= .94; vy *= .94; bound(cam); need = true; }
    if (intro && now - t0 > 1000 && (now - t0 > 2000 || !lacking(close(), level(close().s)).length)) { intro = false; go(close(), 1000); }
    if (held) { hand(now, dt); }
    if (calmAt && now > calmAt && !need && !fly) { calmAt = 0; ahead(); }
    // Tegels bijtekenen kost tijd: tijdens het bewegen alleen als er tijd over is.
    const moving = fly || ptr.size || Math.abs(vx) + Math.abs(vy) > 8 || (held && !held.rest);
    if ((!moving || (ptr.size && dt < .02 && !held) || !tiles.size) && work(moving ? 1 : 7)) need = true;
    if (rough && !moving) need = true; if (moving && need && lag < 7) lag = Math.max(0, lag + (dt > .026 ? 1 : -.4));
    if (need) { need = false; calmAt = now + 500; const a = performance.now(); draw(!!moving); slow = Math.max(slow, performance.now() - a); }
  }

  // ---------- Aanraken ----------
  const ptr = new Map();
  let hover = null, hoverT;
  let moved = 0, lastT = 0, far = 7, from0 = [0, 0];
  on(cv, 'pointerdown', (e) => { if (e.button) return; cv.setPointerCapture(e.pointerId); if (!ptr.size) { moved = 0; from0 = [e.clientX, e.clientY]; far = e.pointerType === 'mouse' ? 6 : 16; } else moved = 99; ptr.set(e.pointerId, [e.clientX, e.clientY]); intro = false; if (ptr.size === 1 && !fly) ready(under(e.clientX, e.clientY)); vx = vy = 0; fly = null; lastT = e.timeStamp; });
  on(cv, 'pointermove', (e) => {
    const p = ptr.get(e.pointerId); if (!p) { if (e.pointerType === 'mouse') { const d = under(e.clientX, e.clientY); if (d !== hover) { hover = d; clearTimeout(hoverT); if (d) hoverT = setTimeout(ready, 90, d); } } return; }
    const x = e.clientX, y = e.clientY, dx = x - p[0], dy = y - p[1];
    if (ptr.size === 1) { moved = Math.max(moved, Math.hypot(x - from0[0], y - from0[1])); if (moved > far) { const dt = Math.max(8, e.timeStamp - lastT) / 1000; cam.x -= dx / cam.s; cam.y -= dy / cam.s; vx = vx * .6 + dx / dt * .4; vy = vy * .6 + dy / dt * .4; bound(cam); need = true; } }
    else { const o = [...ptr].find(([id]) => id !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(x - o[0], y - o[1]); cam.x -= dx / 2 / cam.s; cam.y -= dy / 2 / cam.s; zoom(b / Math.max(20, a), (x + o[0]) / 2, (y + o[1]) / 2); }
    ptr.set(e.pointerId, [x, y]); lastT = e.timeStamp;
  });
  const up = (e) => { if (!ptr.delete(e.pointerId)) return; if (e.timeStamp - lastT > 80) vx = vy = 0; if (e.type === 'pointerup' && !ptr.size && moved <= far) tap(e.clientX, e.clientY); };
  on(cv, 'pointerup', up); on(cv, 'pointercancel', up);
  on(cv, 'wheel', (e) => { e.preventDefault(); if (e.ctrlKey || !e.deltaX) zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), e.clientX, e.clientY); else { cam.x += e.deltaX / cam.s; cam.y += e.deltaY / cam.s; bound(cam); need = true; } }, { passive: false });
  function tap(x, y) {
    if (held) return;
    const x0 = wx(x), Y = wy(y), c = Math.floor((x0 - WOOD) / (BAY + WOOD)), r = Math.floor((Y - TOP) / PITCH), bi = r * cols + c, inside = c >= 0 && c < cols && r >= 0 && r < rows, deep = Math.max(fit * 1.5, clamp((vh - 120) * .5 / PITCH, 1.1, 2.2));
    if (!inside) return cam.s > fit * 1.15 && go(home());
    const [bx, by] = bayAt(bi), b = bays[bi], row = per[bi] || [], k = Math.floor((x0 - bx - 8) / step), d = X ? pick(row, x0 - bx - 8) : row[Math.min(k, !front && k <= row.length + 1 ? row.length - 1 : 1e9)];
    if (!clear(cam.s)) { go({ x: Math.min(x0, bx + 8 + Math.max(end(row) - vw / deep / 2 + 40, vw / deep / 2 - 20)), y: by - 95, s: deep }); if (b && !b.l.length) say.textContent = `${mode ? 'Nog geen favorieten' : 'Nog niets gezien bij ' + b.name}.`; return; }
    if (d && k >= 0) take(d); else if (b && !b.l.length) say.textContent = `${mode ? 'Nog geen favorieten' : 'Nog niets gezien bij ' + b.name}.`;
  }
  // Dvd draaien met je vinger; een tik draait hem om.
  let hold = null;
  on(root, 'pointerdown', (e) => { if (!held || held.phase !== 1 || !e.target.closest('.dv')) return; hold = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: e.pointerType === 'mouse' ? 6 : 14, m: 0 }; root.setPointerCapture(e.pointerId); });
  on(root, 'pointermove', (e) => { if (!hold || e.pointerId !== hold.id || !held) return; const dx = e.clientX - hold.x, dy = e.clientY - hold.y; hold.m = Math.max(hold.m, Math.hypot(e.clientX - hold.x0, e.clientY - hold.y0)); if (hold.m > hold.far && !held.open) { held.drag = true; held.p.ry += dx * .55; held.p.rx = clamp(held.p.rx - dy * .3, -45, 45); held.v.ry = dx * 18; } hold.x = e.clientX; hold.y = e.clientY; });
  const drop = (e) => { if (!hold || e.pointerId !== hold.id) return; const m = hold.m, lim = hold.far; hold = null; if (!held) return; held.drag = false; if (e.type === 'pointerup' && m <= lim) return held.flip(); if (!held.open) { held.turn = Math.round((held.p.ry + held.v.ry * .12) / 180) * 180; held.back = Math.abs(held.turn / 180) % 2 === 1; pose(); } };
  on(root, 'pointerup', drop); on(root, 'pointercancel', drop);
  shade.onclick = () => { if (held && performance.now() - held.t > 500) putBack(); }; // niet de klik van dezelfde tik

  function shut() { cancelAnimationFrame(raf); stop.abort(); root.remove(); for (const { c } of tiles.values()) c.width = 0; for (const c of arts.values()) c.width = 0; tiles.clear(); arts.clear(); // geheugen meteen vrij, want telefoons hebben daar weinig van
    back?.(); }
  // Er is iets veranderd aan wat je hebt gezien: opnieuw indelen, op dezelfde plek blijven kijken.
  function renew() { ({ seen, rated } = X.renew()); groups = sorted(mode); know(); arrange(); dye(); tell(); named(); layout(); bound(cam); near = null; hud(cam.s); need = true; }
  bye.onclick = () => (held ? putBack() : shut()); all.onclick = () => go(home());
  cv.tabIndex = 0;
  on(window, 'keydown', (e) => {
    if (root.hidden) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape' || e.key === 'Backspace') { e.preventDefault(); return e.repeat ? 0 : held ? putBack() : cam.s > fit * 1.15 ? go(home()) : shut(); }
    if (e.key === 'Tab') { const l = [...root.querySelectorAll('button,select,canvas')].filter((x) => x.offsetParent), i = l.indexOf(document.activeElement); e.preventDefault(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length]?.focus(); return; }
    if (held || e.target !== cv) return;
    const st = 90 / cam.s, mv = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, -st], ArrowDown: [0, st] }[e.key];
    if (mv) { e.preventDefault(); go({ x: cam.x + mv[0], y: cam.y + mv[1], s: cam.s }, 200); } else if (e.key === '+' || e.key === '=') zoom(1.3, vw / 2, vh / 2); else if (e.key === '-') zoom(1 / 1.3, vw / 2, vh / 2); else if (e.key === 'Enter') tap(vw / 2, vh / 2);
  }, { capture: true });
  on(window, 'online', () => { failed.clear(); calmAt = 1; });
  on(window, 'resize', () => { if (root.hidden) return; if (fly) { Object.assign(cam, fly.to); fly = null; } const was = cam.s <= fit * 1.15; layout(); if (was) Object.assign(cam, home()); bound(cam); pose(); need = true; });
  layout(); Object.assign(cam, calm && items.length ? close() : home()); hud(cam.s); bye.focus({ preventScroll: true }); raf = requestAnimationFrame(frame);
  // Voor de test: waar staat een film op het scherm?
  root.where = (id) => { const d = items.find((x) => x.f.id === id), p = place(d); return [sx(p.x + wide / 2), sy(p.y + DVD.h / 2)]; };
  root.rows = () => bays.filter(Boolean).map((b) => b.l.map((f) => f.id));
  root.plan = () => bays.map((b, bi) => ({ genre: b.name, col: bi % cols, row: Math.floor(bi / cols), head: b.head, films: b.l.map((f) => f.id), marks: b.marks.map((m) => [m.t.name, m.k]) })).filter(Boolean);
  root.state = () => ({ slow, n: items.length, cols, rows, zoom: cam.s / fit, held: held?.d.f.id || 0, open: !!held?.open, pic: !!held?.pic, tiles: tiles.size, phase: held?.phase, small: small.size, back: !!held?.back, fly: !!fly, bays: items.length && bays.filter(Boolean).length, intro, front, loading });
  // Alleen de seriekast gebruikt dit: even weg voor meer informatie, en daarna terug waar je was.
  return { close: shut, hide() { if (held) putBack(true); root.hidden = true; }, show() { root.hidden = false; renew(); cv.focus({ preventScroll: true }); } };
}
