// Series: een eigen onderdeel naast de films, met een eigen lijst (series.json) en eigen keuzes ('gezien-series').
// index.html geeft in begin() mee wat gedeeld is. TMDB-nummers van series en films overlappen, dus de keuzes blijven gescheiden.
//
// series.json, per serie: id (TMDB), i (IMDb), t, o, y (eerste jaar), e (laatste jaar, 0 = loopt nog), v (stemmen), b (Nederlandse series: stemmen waarmee de app rekent), g, n, l (land),
//   c (makers), s (uitgezonden afleveringen per seizoen), m (minuten), r (lijkt op, plekken in series.json).
//   De posters staan op volgorde in s/: alleen achteraan toevoegen.
// Keuzes: { id: [keuze, tijd, seizoen, aflevering, sterren, hartje] }. Seizoen en aflevering: tot en met daar gezien. Seizoen 0 = onbekend.
const KEY = 'gezien-series', $ = (s) => document.querySelector(s);
const LABEL = { seen: TL`Gezien`, watch: TL`Watchlist`, no: TL`Niet gezien`, skip: TL`Weet niet` };
const GENRES = { 10759: TL`Actie en avontuur`, 16: TL`Animatie`, 35: TL`Komedie`, 80: TL`Misdaad`, 99: TL`Documentaire`, 18: TL`Drama`, 10751: TL`Familie`, 10762: TL`Kinderen`, 9648: TL`Mysterie`, 10764: TL`Reality`, 10765: TL`Sciencefiction en fantasy`, 10766: TL`Soap`, 10768: TL`Oorlog en politiek`, 37: TL`Western` };
const REDO = { seen: [TL`Sterren`, TL`Sterren geven`], no: [TL`Overslaan`, TL`Even overslaan`] }, FILTER = 'gezien-series-filter';
const MONTH = 30 * 864e5;
const count = (n) => n + (n === 1 ? TL` aflevering` : TL` afleveringen`);
const votes = (f) => f.b || f.v;
const norm = (s) => (s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]/gu, '');

// ---------- Hoe ver ben je? ----------
const total = (f) => f.s.reduce((a, b) => a + b, 0);
// Aantal geziene afleveringen. Kloppen de aantallen bij TMDB later niet meer met je keuze, dan telt wat er wel is.
export function watched(f, r) {
  if (!r?.[2]) return 0;
  if (r[2] > f.s.length) return total(f);
  return f.s.slice(0, r[2] - 1).reduce((a, b) => a + b, 0) + Math.min(r[3], f.s[r[2] - 1]);
}
// Komt er een seizoen bij, dan staat een serie die je bij had vanzelf weer bij Bezig.
export const done = (f, r) => !!r?.[2] && watched(f, r) >= total(f);
export function where(f, r) {
  if (!r?.[2]) return TL`Hoe ver ben je?`;
  if (done(f, r)) return f.e ? TL`Helemaal gezien` : TL`Helemaal bij`;
  return TL`Seizoen ${r[2]}, ${r[3] >= f.s[r[2] - 1] ? TL`helemaal gezien` : TL`aflevering ` + r[3]}`;
}
// Een aflevering verder of terug, ook over de grens van een seizoen.
export function step(f, r, by) {
  let [s, e] = r?.[2] ? [Math.min(r[2], f.s.length), r[3]] : [1, 0];
  e = Math.min(e, f.s[s - 1]) + by;
  if (e > f.s[s - 1]) { if (s < f.s.length) { s++; e = 1; } else e = f.s[s - 1]; }
  if (e < 1) { if (s > 1) { s--; e = f.s[s - 1]; } else e = 1; }
  return [s, e];
}

/** x: { el, store, giver, vers, inTest, rpc, account, doc }. pals() geeft per vriend [id, vriend, keuzes]. Geeft { open, friend, key, refresh, list, take, flush }. */
export async function begin(x) {
  const { el } = x;
  const list = await fetch('series.json' + x.vers()).then((r) => { if (!r.ok) throw new Error('series'); return r.json(); }); if (EN) list.forEach(x.engels);
  const at = new Map(list.map((f, i) => [f.id, i]));
  let S = {}, Q, deck = [], hist = [], part = 'busy', holding = false, shown = null, after = null, info = null, kast = null;
  const rec = (f) => S[f.id], pick = (f) => rec(f)?.[0] || '';

  // ---------- Bewaren: op dit toestel, en bij een account of in Claude ook online ----------
  let dirty = false, busy = null, timer, bound = null;
  // Een tip van een vriend komt langs, ook als je de serie eerder op niet gezien zette.
  const tipped = (f) => { const t = x.tipVan('s', f.id), r = rec(f); return !!t && (!r?.[0] || (['no', 'skip'].includes(r[0]) && r[1] < t.t)); };
  const read = () => { S = { ...x.store(KEY) }; Q = { g: [], e: [], d: [], ...x.store(FILTER) }; };
  // Per serie wint de nieuwste keuze.
  function merge(o) { let any = false; for (const id in o || {}) if (!S[id] || o[id][1] > S[id][1]) { S[id] = o[id]; any = true; } return any; }
  function save() { merge(x.store(KEY)); x.store(KEY, S); x.paintTips(); if (x.inTest()) return; dirty = true; clearTimeout(timer); timer = setTimeout(() => push().catch(() => {}), 900); }
  const push = () => (busy ??= send().finally(() => (busy = null)));
  async function send() {
    if (x.inTest()) return;
    const token = x.account(), doc = x.doc();
    if (!token && !doc) return;
    dirty = false;
    try {
      if (token) {
        const r = await x.rpc('series', { token, r: S });
        if (!r?.r) throw new Error(r?.error || 'server');
        if (x.account() === token && !x.inTest() && merge(r.r)) { x.store(KEY, S); refresh(); }
      } else await doc.set({ r: JSON.parse(JSON.stringify(S)) });
    } catch (e) { dirty = true; clearTimeout(timer); timer = setTimeout(() => push().catch(() => {}), 15000); throw e; }
    if (dirty) { clearTimeout(timer); timer = setTimeout(() => push().catch(() => {}), 900); }
  }
  // In Claude komen wijzigingen van een ander toestel vanzelf binnen.
  function sync() {
    if (x.inTest()) return;
    const doc = x.doc();
    if (doc && bound !== doc) {
      bound = doc;
      doc.onSnapshot((s) => {
        if (s.metadata.fromCache || x.inTest()) return;
        const o = s.exists ? s.data().r : {};
        if (merge(o)) { x.store(KEY, S); refresh(); }
        if (Object.keys(S).some((id) => !o[id] || o[id][1] < S[id][1])) push().catch(() => {});
      }, () => {});
    } else if (x.account()) push().catch(() => {});
  }
  addEventListener('storage', (e) => { if (e.key === KEY && e.newValue && !x.inTest()) { try { if (merge(JSON.parse(e.newValue))) refresh(); } catch {} } });
  document.addEventListener('visibilitychange', () => { if (document.hidden ? dirty : !$('#series').hidden || x.inList()) push().catch(() => {}); });
  function put(f, o) {
    const r = rec(f) || ['', 0, 0, 0, 0, 0], n = { k: r[0], s: r[2], e: r[3], n: r[4], h: r[5], ...o };
    S[f.id] = [n.k, Math.max(Date.now(), r[1] + 1, (x.tipVan('s', f.id)?.t || 0) + 1), n.s, n.e, n.n, n.h ? 1 : 0]; save();
  }

  // ---------- Volgorde: bekende series eerst, en wat lijkt op wat je hebt gezien ----------
  const free = (f) => { const r = rec(f); return tipped(f) || !r?.[0] || (r[0] === 'skip' && Date.now() - r[1] > MONTH); };
  const fits = (f) => x.fits(f, Q, f.c), filtered = () => x.nFilter(Q);
  // Alles gehad en de ratingmodus staat aan: opnieuw langs geziene series zonder sterren, net als bij de films.
  let redo = false;
  const later = new Set(), toRate = (f) => pick(f) === 'seen' && !rec(f)[4];
  const LATER = 'gezien-series-later', reswipe = (n, s = x.overgeslagen(LATER)) => list.map((f, i) => [f, i]).filter(([f, i]) => toRate(f) && !later.has(f.id) && fits(f) && !deck.includes(i)).sort(([a], [b]) => (s[a.id] || 0) - (s[b.id] || 0) || votes(b) - votes(a)).slice(0, n).map(([, i]) => i);
  function setRedo() {
    const was = redo;
    redo = x.rmode() && !deck.some((i) => free(list[i])) && !list.some((f) => free(f) && fits(f));
    if (was === redo) return;
    document.body.classList.toggle('sredo', redo);
    for (const a in REDO) { const b = acts.querySelector(`[data-a=${a}]`); b.dataset.l = redo ? REDO[a][0] : LABEL[a]; b.title = redo ? REDO[a][1] : LABEL[a]; b.setAttribute('aria-label', b.title); }
  }
  function next(n) {
    const like = new Map(), taste = new Map(), add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
    for (const f of list) { const k = pick(f), w = k === 'seen' || k === 'watch' ? 1 : k === 'no' ? -.4 : 0; if (w) { f.r.forEach((i) => add(like, i, w)); f.g.forEach((g) => add(taste, g, w)); } }
    const last = [...deck, ...hist.slice(-3).map((h) => h.i)].map((i) => list[i]);
    const score = (f, i) => Math.log(votes(f) + 1) + .5 * Math.max(-2, Math.min(3, like.get(i) || 0)) + .6 * Math.tanh(f.g.reduce((s, g) => s + (taste.get(g) || 0), 0) / 10)
      - .25 * last.reduce((s, o) => s + o.g.filter((g) => f.g.includes(g)).length / (f.g.length || 1), 0);
    const pool = list.map((f, i) => [f, i]).filter(([f, i]) => free(f) && fits(f) && !deck.includes(i)).map(([f, i]) => [score(f, i), i]).sort((a, b) => b[0] - a[0]).map((a) => a[1]);
    // Tips komen snel langs, de oudste eerst, met steeds twee andere series ertussen. Net als bij de films.
    const tip = (i) => x.tipVan('s', list[i].id), tips = pool.filter((i) => tipped(list[i])).sort((a, b) => tip(a).t - tip(b).t), out = [], before = [...hist.slice(-2).map((h) => h.i), ...deck];
    while (out.length < n && pool.length) {
      const i = tips.length && ![...before, ...out].slice(-2).some(tip) ? tips[0] : pool[0];
      for (const l of [pool, tips]) { const j = l.indexOf(i); if (j >= 0) l.splice(j, 1); }
      out.push(i);
    }
    return out;
  }

  // ---------- Posters: s/N.webp 4x8 groot, s/kN.webp klein, 16x16 ----------
  // Per klein blad 256 series; het laatste kan korter zijn.
  const rows = (k) => Math.min(16, Math.ceil(list.length / 16) - k * 16), klein = (k) => `s/k${k}.webp${x.vers()}`;
  function poster(i) {
    const p = el('div', 'pic'), k = i % 32;
    Object.assign(p.style, { backgroundImage: `url(s/${Math.floor(i / 32)}.webp)`, backgroundSize: '400% 800%', backgroundPosition: `${(k % 4) * 100 / 3}% ${Math.floor(k / 4) * 100 / 7}%` });
    return p;
  }
  function small(e, i) {
    const k = Math.floor(i / 256), n = rows(k);
    x.scherp(e, i, `url(${klein(k)})`, `1600% ${n * 100}%`, 's'); Object.assign(e.style, { backgroundPosition: `${(i % 16) * 100 / 15}% ${n > 1 ? Math.floor(i % 256 / 16) * 100 / (n - 1) : 0}%` });
    return e;
  }
  const years = (f) => (f.e === f.y ? String(f.y) : `${f.y}–${f.e || TL`nu`}`);
  const seasons = (f) => (f.s.length === 1 ? TL`1 seizoen` : f.s.length + TL` seizoenen`);

  // ---------- Swipen ----------
  const stage = $('#sstage'), acts = $('#acts').cloneNode(true);
  acts.id = 'sacts';
  acts.querySelector('#undo').id = 'sundo';
  acts.querySelectorAll('[data-a]').forEach((b) => { b.dataset.l = b.title = LABEL[b.dataset.a]; b.setAttribute('aria-label', b.title); b.onclick = () => act(b.dataset.a); });
  stage.append(acts); $('#sundo').onclick = undo;
  function card(i, back) {
    const f = list[i], c = el('div', 'card' + (back ? ' back' : '')), bg = el('div', 'bg'), t = el('div', 'txt'), h = el('h2', '', f.t + ' ');
    h.append(el('span', '', years(f))); bg.append(poster(i));
    t.append(h, el('p', '', f.c.join(' & ') || f.l), el('p', '', `${seasons(f)}, ${count(total(f))}`));
    c.append(bg, x.still(i, 's'), poster(i), t);
    if (!redo) c.append(...x.tipLabel('s', f.id));
    if (back) { c.setAttribute('aria-hidden', 'true'); return c; }
    for (const a in LABEL) c.append(el('div', 'stamp ' + a, redo && REDO[a]?.[0] || LABEL[a]));
    const m = el('button', 'more');
    m.setAttribute('aria-label', TL`Meer over ` + f.t); m.innerHTML = '<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>';
    t.append(m); drag(c, i); return c;
  }
  function draw() {
    const was = redo; setRedo();
    deck = deck.filter((i) => (redo ? toRate(list[i]) && !later.has(list[i].id) : free(list[i])));
    const more = redo ? reswipe(4) : next(4);
    while (deck.length < 2 && more.length) deck.push(more.shift());
    const [i, n] = deck, fly = stage.querySelector('.fly');
    stage.querySelectorAll('.card:not(.fly),.empty').forEach((e) => e.remove());
    if (i == null) {
      const fil = filtered(), e = el('div', 'empty', fil ? TL`Geen series meer met dit filter. Kies een ander filter of wis het.` : TL`Je hebt alle series gehad.`);
      if (!fil) { const b = el('button', 'main', TL`Bekijk mijn series`); b.style.marginTop = '18px'; b.onclick = () => x.openList('series'); e.append(b); }
      const seen = list.filter((f) => pick(f) === 'seen'), rest = seen.filter((f) => toRate(f) && fits(f)).length;
      if (seen.length) { const k = el('button', 'kastje'), m = el('p'); m.setAttribute('role', 'status'); k.append($('#skastknop svg').cloneNode(true), el('span', '', TL`Bekijk je seriekast`)); k.onclick = () => ownKast(k, m); e.append(k, m); }
      if (redo) e.firstChild.textContent = rest ? TL`Je hebt alle series gehad. ${rest === 1 ? TL`1 serie heeft` : rest + TL` series hebben`} nog geen sterren, omdat je ze oversloeg.` : fil ? TL`Al je geziene series met dit filter hebben sterren.` : seen.length ? TL`Al je geziene series hebben sterren.` : e.firstChild.textContent;
      if (rest) { const b = el('button', fil ? 'main' : 'alt', redo ? TL`Nog een keer langs deze series` : TL`Swipe opnieuw en geef sterren`); b.id = 'sredo'; b.style.marginTop = '10px'; b.onclick = () => { later.clear(); if (x.rmode()) draw(); else $('#srmode').click(); }; (e.querySelector('.main') || e.firstChild).after(b); }
      stage.prepend(e);
    } else {
      if (redo && !was) x.tip(TL`Alles gehad. Nu langs je geziene series: rechts is sterren geven, links is even overslaan.`, 6000);
      const top = card(i);
      if (fly) fly.before(top); else acts.before(top);
      if (n != null) top.before(card(n, true));
    }
    $('#sundo').disabled = !hist.length;
    acts.querySelectorAll('[data-a]').forEach((b) => (b.disabled = i == null));
    $('#sfilter').textContent = filtered() ? TL`Filter (${filtered()})` : TL`Filter`; $('#sfilter').classList.toggle('on', filtered() > 0);
  }
  // Schuin omlaag telt als zijwaarts, net als bij de films.
  const dirOf = (dx, dy) => (Math.abs(dx) * (dy > 0 ? 2.2 : 1) > Math.abs(dy) ? (dx > 0 ? 'seen' : 'no') : redo ? '' : dy < 0 ? 'watch' : 'skip');
  function drag(c, i) {
    let id = null, sx, sy, dx, dy, t0, tap = false;
    c.onclick = (e) => { if (tap || e.detail === 0) detail(i); tap = false; };
    c.onpointerdown = (e) => { if (e.button || id != null || holding) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; dx = dy = 0; t0 = e.timeStamp; tap = false; c.setPointerCapture(id); c.classList.remove('home'); };
    c.onpointermove = (e) => {
      if (e.pointerId !== id) return;
      dx = e.clientX - sx; dy = e.clientY - sy;
      const a = dirOf(dx, dy), n = Math.max(Math.abs(dx), Math.abs(dy));
      c.style.transform = `translate(${dx}px,${dy}px) rotate(${dx / 22}deg)`; c.classList.toggle('drag', n >= 8);
      c.querySelectorAll('.stamp').forEach((s) => (s.style.opacity = s.classList.contains(a) ? Math.min(1, n / 80) : 0));
    };
    c.onpointerup = c.onpointercancel = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      const n = Math.max(Math.abs(dx), Math.abs(dy)), up = e.type === 'pointerup';
      const a = dirOf(dx, dy);
      if (a && up && (n > 85 || (n > 35 && n / (e.timeStamp - t0) > .5))) return act(a);
      tap = up && n < 8;
      c.classList.add('home'); c.classList.remove('drag'); c.style.transform = '';
      c.querySelectorAll('.stamp').forEach((s) => (s.style.opacity = 0));
    };
  }
  function act(a) {
    const i = deck[0], c = stage.querySelector('.card:not(.back):not(.fly)');
    if (i == null || holding || !c || (redo && !REDO[a])) return;
    const f = list[i], [mx, my] = { seen: [1, 0], no: [-1, 0], watch: [0, -1], skip: [0, 1] }[a];
    c.classList.remove('home'); c.classList.add('fly'); void c.offsetWidth;
    const leave = () => { holding = false; c.classList.add('drag'); c.style.transform = `translate(${mx * innerWidth * 1.2}px,${my * innerHeight}px) rotate(${mx * 18}deg)`; setTimeout(() => c.remove(), 300); };
    if (a === 'watch') {
      holding = true; c.classList.remove('drag'); c.style.transform = '';
      c.querySelectorAll('.stamp').forEach((s) => (s.style.opacity = 0));
      const v = el('div', 'saved', TL`Op je watchlist`); v.setAttribute('role', 'status'); c.append(v); setTimeout(leave, 450);
    } else { c.querySelector('.' + a).style.opacity = 1; leave(); }
    if (redo) {
      hist.push({ i, r: rec(f), redo, l: x.slaOver(LATER, f.id) }); later.add(f.id);
      deck.shift(); draw();
      if (a === 'seen') ask(i, null, true);
      return;
    }
    hist.push({ i, r: rec(f) }); put(f, { k: a });
    deck.shift(); draw();
    if (a === 'seen') ask(i);
  }
  function undo() {
    if (holding) return;
    const h = hist.pop();
    if (!h) return;
    const f = list[h.i], [k, , s, e, n, hart] = h.r || ['', 0, 0, 0, 0, 0];
    later.delete(f.id); if (h.redo) x.slaOver(LATER, f.id, h.l); put(f, { k, s, e, n, h: hart });
    deck = [h.i, ...deck.filter((i) => i !== h.i)].slice(0, 2); draw();
  }

  // ---------- Kiezen hoe ver je bent ----------
  function progress(f, changed) {
    const box = el('div', 'ver'), sel = el('select'), line = el('div', 'stap'), less = el('button', '', '−'), more = el('button', '', '+'), txt = el('span'), range = el('input'), quick = el('div', 'chips'), sum = el('p', 'meta');
    const set = (s, e) => { put(f, { k: 'seen', s, e }); paint(); changed?.(); };
    sel.setAttribute('aria-label', TL`Seizoen`); less.setAttribute('aria-label', TL`Een aflevering terug`); more.setAttribute('aria-label', TL`Een aflevering verder`); txt.setAttribute('role', 'status');
    Object.assign(range, { type: 'range', min: 1 }); range.setAttribute('aria-label', TL`Aflevering`);
    sel.append(new Option(TL`Kies een seizoen`, 0), ...f.s.map((n, i) => new Option(TL`Seizoen ${i + 1}`, i + 1)));
    sel.onchange = () => { const s = +sel.value; set(s, s ? 1 : 0); };
    less.onclick = () => set(...step(f, rec(f), -1)); more.onclick = () => set(...step(f, rec(f), 1));
    range.oninput = () => { txt.textContent = TL`Aflevering ${range.value} van ${range.max}`; };
    range.onchange = () => set(+sel.value, +range.value);
    const all = el('button', '', TL`Alles gezien`), dunno = el('button', '', TL`Weet ik niet`);
    all.onclick = () => set(f.s.length, f.s.at(-1)); dunno.onclick = () => set(0, 0);
    quick.append(all, dunno); line.append(less, txt, more); box.append(sel, line, range, quick, sum);
    function paint() {
      const r = rec(f), s = Math.min(r?.[2] || 0, f.s.length), n = s && f.s[s - 1], e = s && (r[2] > f.s.length ? n : Math.min(r[3], n));
      sel.value = s; txt.textContent = s ? TL`Aflevering ${e} van ${n}` : TL`Nog niet gekozen`;
      range.hidden = !s || n < 2; range.max = n || 1; range.value = e || 1;
      less.disabled = !s || (s === 1 && e === 1); more.disabled = done(f, r);
      all.setAttribute('aria-pressed', done(f, r)); dunno.setAttribute('aria-pressed', !s);
      sum.textContent = s ? TL`${watched(f, r)} van ${count(total(f))} gezien` : TL`Kies tot en met welke aflevering je hebt gezien.`;
    }
    paint(); return box;
  }
  const stars = (f, changed) => { const g = x.giver(f, changed, () => { const r = rec(f); return r ? [r[4], r[5]] : [0, 0]; }, (_, n, h) => put(f, { n, h })); const d = el('div', 'give'); d.append(g.row, g.heart); return d; };
  // Sterren horen bij de ratingmodus. only: alleen sterren, als je opnieuw langs geziene series swipet.
  function ask(i, then, only = false) {
    const f = list[i], t = el('div'), label = () => { const r = rec(f); $('#sgo').textContent = !only || r[4] || r[5] ? TL`Klaar` : TL`Overslaan`; };
    if (x.rmode() && !only) x.slaOver(LATER, f.id);
    after = then; t.append(el('h2', '', f.t), el('p', '', `${years(f)}, ${seasons(f)}`));
    const w = el('div'); w.id = 'swhat'; w.append(small(el('div', 'pic'), i), t);
    $('#sask').replaceChildren(w, ...(only ? [] : [el('h3', '', TL`Hoe ver ben je?`), progress(f)]), ...(x.rmode() ? [stars(f, label), el('p', 'small half-uitleg', x.half)] : [])); label();
    $('#sprog>div').setAttribute('aria-label', only ? TL`Hoeveel sterren geef je?` : TL`Hoe ver ben je?`); $('#srtip').hidden = true;
    askAt = performance.now(); $('#sprog').hidden = false; $('#sprog>div').scrollTop = 0; $('#sprog>div').focus({ preventScroll: true });
  }
  let askAt = 0;
  function closeAsk() { $('#sprog').hidden = true; const t = after; after = null; if (t) t(); else if (x.inList()) mine(); else if (redo) draw(); }
  $('#sgo').onclick = closeAsk;
  // Wie twee keer snel op Gezien tikt, kiest niet per ongeluk iets.
  $('#sprog').addEventListener('click', (e) => { if (performance.now() - askAt < 300 && e.detail) { e.stopPropagation(); e.preventDefault(); } else if (e.target === $('#sprog')) closeAsk(); }, true);

  // ---------- Series in de Videotheek ----------
  // Volgorde, dezelfde keuzes als bij de films. of: de keuze bij een serie, van jezelf of van een vriend. Zonder: laat staan.
  const byName = (a, b) => a.t.localeCompare(b.t, 'nl', { numeric: true });
  const orders = (of) => ({ title: byName, year: (a, b) => b.y - a.y || votes(b) - votes(a), pop: (a, b) => votes(b) - votes(a), stars: (a, b) => (of(b)?.[4] || 0) - (of(a)?.[4] || 0) || (of(b)?.[5] || 0) - (of(a)?.[5] || 0), fav: (a, b) => (of(b)?.[5] || 0) - (of(a)?.[5] || 0) || (of(b)?.[4] || 0) - (of(a)?.[4] || 0) });
  const matches = (q) => { const words = q.trim().split(/\s+/).map(norm).filter(Boolean); return words.length ? (f) => { const t = norm(f.t + ' ' + f.o); return words.every((w) => t.includes(w)); } : null; };
  const PARTS = { busy: TL`Bezig`, done: TL`Klaar`, watch: TL`Watchlist`, no: TL`Niet gezien` };
  const parts = () => {
    const by = (k) => list.filter((f) => pick(f) === k).sort((a, b) => rec(b)[1] - rec(a)[1]), seen = by('seen');
    return { busy: seen.filter((f) => !done(f, rec(f))), done: seen.filter((f) => done(f, rec(f))), watch: by('watch'), no: by('no') };
  };
  function open(i) { detail(i); }
  function row(f) {
    const i = at.get(f.id), li = el('li'), b = el('button', 'open'), t = el('span'), bar = el('span', 'balk'), fill = el('i'), plus = el('button', 'plus', rec(f)[2] ? '+1' : TL`Kies`), txt = el('small');
    const paint = () => { const r = rec(f); txt.textContent = where(f, r); fill.style.width = `${watched(f, r) / total(f) * 100}%`; b.setAttribute('aria-label', `${f.t}, ${where(f, r)}${r[4] ? TL`, ${x.num(r[4])} sterren` : ''}${r[5] ? TL`, favoriet` : ''}`); };
    b.dataset.i = i; bar.append(fill); t.append(el('b', '', f.t), txt, ...(rec(f)[4] || rec(f)[5] ? [mark(rec(f))] : []), bar); b.append(small(el('span', 'pic'), i), t); b.onclick = () => open(i);
    plus.setAttribute('aria-label', rec(f)[2] ? TL`Een aflevering verder bij ${f.t}` : TL`Kies hoe ver je bent bij ${f.t}`);
    plus.onclick = () => {
      if (!rec(f)[2]) return ask(i);
      const [s, e] = step(f, rec(f), 1); put(f, { s, e }); paint();
      // Pas als je alles hebt gezien, verhuist de serie naar Klaar.
      if (done(f, rec(f))) { mine(); $('#sq').focus({ preventScroll: true }); }
    };
    paint(); li.append(b, plus); return li;
  }
  // label: zet er ook op wat je had gekozen.
  function tile(f, label) {
    const i = at.get(f.id), b = small(el('button'), i), r = rec(f);
    b.dataset.i = i; b.dataset.t = f.t; b.dataset.o = `${years(f)}, ${seasons(f)}`; b.title = `${f.t} (${f.y})`; b.setAttribute('aria-label', b.title + (r?.[0] === 'seen' ? (r[4] ? TL`, ${x.num(r[4])} sterren` : '') + (r[5] ? TL`, favoriet` : '') : '')); b.onclick = () => open(i);
    if (r?.[0] === 'seen' && (r[4] || r[5])) { const s = el('span', 'badge'); if (r[4]) s.append(el('i', '', '★ '), x.num(r[4]) + (r[5] ? ' ' : '')); if (r[5]) s.append(el('i', 'h', '♥')); b.append(s); }
    else if (label && LABEL[r?.[0]]) { b.append(el('span', 'badge', LABEL[r[0]])); b.setAttribute('aria-label', `${b.title}, ${LABEL[r[0]].toLowerCase()}`); }
    return b;
  }
  function mine() {
    const p = parts(), find = matches($('#sq').value), by = orders(rec)[$('#ssort').value], y = $('#list').scrollTop;
    document.querySelectorAll('[data-sp]').forEach((b) => { b.setAttribute('aria-pressed', !find && b.dataset.sp === part); b.replaceChildren(PARTS[b.dataset.sp] + ' ', el('span', '', p[b.dataset.sp].length)); });
    // Zoeken gaat door alle series, ook die je nog niet had geswiped.
    const hits = find ? list.filter(find).sort((a, b) => votes(b) - votes(a)) : p[part], asRows = !find && part === 'busy';
    const kies = !find && part === 'watch', vol = hits.length, m = kies && x.alleenMijn(x.alleen());
    if (kies && (vol || x.alleen())) x.waarKnop($('#swaar'), x.alleen(), x.metWaar((v) => { x.zetAlleen(v); $('#list').scrollTop = 0; mine(); })); else $('#swaar').replaceChildren();
    if (m) hits.splice(0, vol, ...hits.filter(x.bijMij));
    if (by) hits.sort(by);
    $('#skastknop').hidden = $('#sraten').hidden = !(p.busy.length + p.done.length);
    $('#srows').replaceChildren(...(asRows ? hits.map(row) : [])); $('#sgrid').replaceChildren(...(asRows ? [] : hits.map((f) => tile(f, !!find))));
    $('#snone').hidden = hits.length > 0;
    $('#snone').textContent = find ? TL`Deze serie staat niet in de app.` : m && vol ? TL`Niets van je watchlist staat nu op jouw diensten.` : { busy: TL`Je bent nu met geen enkele serie bezig.`, done: TL`Hier komen series die je helemaal hebt gezien.`, watch: TL`Je watchlist met series is nog leeg.`, no: TL`Je hebt nog geen series op niet gezien gezet.` }[part];
    $('#list').scrollTop = y;
  }
  document.querySelectorAll('[data-sp]').forEach((b) => (b.onclick = () => { part = b.dataset.sp; $('#sq').value = ''; $('#list').scrollTop = 0; mine(); }));
  $('#ssort').onchange = $('#sq').oninput = () => { $('#list').scrollTop = 0; mine(); };
  // ---------- Sterren geven aan geziene series, net als bij de films ----------
  // Een serie die je net sterren gaf, blijft staan tot je van tabblad wisselt, zodat de lijst niet verspringt.
  let rate = 'todo', rated = [];
  const rsets = () => { const l = list.filter((f) => pick(f) === 'seen').sort((a, b) => rec(b)[1] - rec(a)[1]), by = orders(rec).stars; return { todo: l.filter((f) => !rec(f)[4]), done: l.filter((f) => rec(f)[4]).sort(by), fav: l.filter((f) => rec(f)[5]).sort(by) }; };
  function rcount() { const s = rsets(); document.querySelectorAll('[data-sr]').forEach((b) => { b.setAttribute('aria-pressed', !$('#srq').value.trim() && b.dataset.sr === rate); b.replaceChildren({ todo: TL`Zonder sterren`, done: TL`Met sterren`, fav: TL`Favorieten` }[b.dataset.sr] + ' ', el('span', '', s[b.dataset.sr].length)); }); return s; }
  function rater(top) {
    const box = $('#srater'), y = top ? 0 : box.scrollTop, s = rcount(), find = matches($('#srq').value);
    rated = top ? (find ? list.filter((f) => pick(f) === 'seen' && find(f)) : s[rate]) : rated.filter((f) => pick(f) === 'seen');
    $('#slist').replaceChildren(...rated.map((f) => {
      const li = el('li'), i = at.get(f.id), p = small(el('div', 'pic'), i), d = el('div'), o = el('button', 'open', f.t + ' ');
      o.append(el('small', '', years(f))); o.dataset.i = i; o.onclick = p.onclick = () => detail(i); d.append(o, stars(f, rcount)); li.append(p, d); return li;
    }));
    $('#srnone').hidden = rated.length > 0; $('#srhalf').hidden = !rated.length; $('#srhalf').textContent = x.half;
    $('#srnone').textContent = find ? TL`Geen geziene serie gevonden met deze naam.` : { todo: s.done.length ? TL`Al je geziene series hebben sterren.` : TL`Je hebt nog geen series gezien.`, done: TL`Je hebt nog geen sterren gegeven.`, fav: TL`Je hebt nog geen favorieten. Tik op het hartje bij een serie.` }[rate];
    box.scrollTop = y;
  }
  $('#sraten').onclick = () => { rate = 'todo'; $('#srq').value = ''; $('#srater').hidden = false; rater(true); $('#srclose').focus(); };
  $('#srclose').onclick = () => { $('#srater').hidden = true; mine(); ($('#sraten').hidden ? $('#close') : $('#sraten')).focus({ preventScroll: true }); };
  document.querySelectorAll('[data-sr]').forEach((b) => (b.onclick = () => { rate = b.dataset.sr; $('#srq').value = ''; rater(true); }));
  $('#srq').oninput = () => rater(true);
  // ---------- Seriekast: een boxset per gezien seizoen ----------
  // o: eigen kast of die van een vriend. Bij een vriend (who) kun je niets vrijspelen.
  async function openKast(b, say, { from: r, out, ...o }) {
    b.disabled = true; say('');
    try {
      const m = await import('./seriekast.js' + x.vers());
      kast = await m.open({ el, vers: x.vers, genres: GENRES, info: loadInfo, stills: x.stills, scene: x.scene, friends: chips, klein, rec: r, at: (f) => at.get(f.id), watched: (f) => watched(f, r(f)), detail(i) { kast.hide(); detail(i, out); }, ...o,
        series() { const seen = list.filter((f) => r(f)?.[0] === 'seen'), l = seen.filter((f) => watched(f, r(f))); return { list: l, open: seen.length - l.length }; } });
    } catch { document.querySelector('#kast')?.remove(); kast = null; say(TL`De kast gaat nu niet open. Controleer je verbinding en probeer het opnieuw.`); }
    b.disabled = false;
  }
  const ownKast = (b, m) => openKast(b, (t) => (m.textContent = t), { from: rec, seen: (f, s) => put(f, { s, e: f.s[s - 1] }), back() { kast = null; refresh(); (b.isConnected ? b : stage.querySelector('.kastje'))?.focus({ preventScroll: true }); } });
  $('#skastknop').onclick = (e) => ownKast(e.currentTarget, $('#skastmsg'));

  // ---------- Series van een vriend, op diens pagina ----------
  let palPart = 'busy', palFind = '', palSort = 'pop';
  const seenBy = (f, r) => (r[2] ? where(f, r) : TL`Gezien`);
  const mark = (r) => { const s = el('small', 'r'); if (r[4]) s.append(el('i', '', '★ '), x.num(r[4]) + (r[5] ? ' ' : '')); if (r[5]) s.append(el('i', 'h', '♥')); return s; };
  function palRow(f, r) {
    const i = at.get(f.id), li = el('li'), b = el('button', 'open'), t = el('span'), m = rec(f), k = m?.[0];
    const me = k === 'seen' ? TL`Jij: ` + (m[2] ? where(f, m) : TL`gezien`).toLowerCase() : k === 'watch' ? TL`Jij: op je watchlist` : k === 'no' ? TL`Jij: niet gezien` : TL`Jij: nog niets gekozen`;
    t.append(el('b', '', f.t));
    if (r[0] === 'seen') { const bar = el('span', 'balk'), fill = el('i'); fill.style.width = `${watched(f, r) / total(f) * 100}%`; bar.append(fill); t.append(el('small', '', seenBy(f, r)), ...(r[4] || r[5] ? [mark(r)] : []), bar); }
    t.append(el('small', 'jij', me)); b.dataset.i = i; b.append(small(el('span', 'pic'), i), t); b.onclick = () => detail(i, true); li.append(b); return li;
  }
  function friend(box, p, top) {
    if (top) { kast?.close(); sync(); palFind = ''; }
    const r = (f) => p.r[f.id], l = [...list].sort((a, b) => votes(b) - votes(a)), seen = l.filter((f) => r(f)?.[0] === 'seen');
    const sets = { busy: seen.filter((f) => !done(f, r(f))), done: seen.filter((f) => done(f, r(f))), watch: l.filter((f) => r(f)?.[0] === 'watch') };
    if (top) palPart = Object.keys(sets).find((k) => sets[k].length) || 'busy';
    const knop = el('button', 'kastje'), msg = el('p'), tabs = el('div', 'tabs'), rows = el('ul', 'srows'), tools = el('div', 'tools'), q = el('input'), by = el('select');
    Object.assign(q, { type: 'search', placeholder: TL`Zoek een serie`, autocomplete: 'off', spellcheck: false, value: palFind }); q.setAttribute('aria-label', TL`Zoek een serie in deze lijst`); by.setAttribute('aria-label', TL`Volgorde`);
    const rates = seen.some((f) => r(f)[4] || r(f)[5]); for (const [v, t] of [['pop', TL`Bekendheid`], ['title', TL`Titel`], ['year', TL`Jaar`], ...(rates ? [['stars', TL`Hoogste rating`], ['fav', TL`Favorieten eerst`]] : [])]) by.append(new Option(t, v));
    by.value = palSort; if (!by.value) by.value = palSort = 'pop'; tools.append(q, by); q.oninput = () => { palFind = q.value; paint(); }; by.onchange = () => { palSort = by.value; paint(); };
    knop.append($('#skastknop svg').cloneNode(true), el('span', '', TL`Bekijk de seriekast van ` + p.n)); knop.hidden = !seen.length; msg.setAttribute('role', 'status'); msg.style.margin = 0;
    knop.onclick = () => openKast(knop, (t) => (msg.textContent = t), { from: r, out: true, who: p.n, back() { kast = null; (knop.isConnected ? knop : $('#bseries .kastje'))?.focus({ preventScroll: true }); } });
    const paint = () => {
      tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', !palFind.trim() && b.dataset.bp === palPart));
      const find = matches(palFind), l = (find ? Object.values(sets).flat().filter(find) : [...sets[palPart]]).sort(orders(r)[palSort]);
      rows.replaceChildren(...l.map((f) => palRow(f, r(f)))); none.hidden = l.length > 0;
      none.textContent = find ? TL`Geen serie gevonden in deze lijst.` : !seen.length && !sets.watch.length ? TL`${p.n} heeft nog geen series gekozen.` : { busy: TL`${p.n} is nu met geen enkele serie bezig.`, done: TL`${p.n} heeft nog geen serie helemaal gezien.`, watch: TL`De watchlist met series van ${p.n} is leeg.` }[palPart];
    }, none = el('p', 'meta');
    for (const k in sets) { const b = el('button', '', PARTS[k] + ' '); b.dataset.bp = k; b.append(el('span', '', sets[k].length)); b.onclick = () => { palPart = k; palFind = q.value = ''; paint(); }; tabs.append(b); }
    const now = document.activeElement, had = box.contains(now) && (now.matches('input') ? { sel: 'input' } : now.matches('select') ? { sel: 'select' } : now.dataset), y = $('#buddy').scrollTop;
    paint(); box.replaceChildren(knop, msg, tabs, tools, rows, none);
    if (had) (had.sel ? box.querySelector(had.sel) : had.i ? box.querySelector(`[data-i="${had.i}"]`) : had.bp ? box.querySelector(`[data-bp="${had.bp}"]`) : knop)?.focus({ preventScroll: true });
    $('#buddy').scrollTop = top ? 0 : y;
  }
  // Voor Samen kijken (index.html): per serie wie hem wil zien, en of iemand hem al kent. old: vrienden van wie we geen series hebben.
  function together(ids) {
    const l = x.pals().filter(([id]) => ids.has(id)), have = l.filter((p) => p[2]);
    return { old: l.filter((p) => !p[2]).map(([, p]) => p.n), items: list.map((f) => {
      const who = have.filter(([, , r]) => r[f.id]?.[0] === 'watch').map(([, p]) => p.n);
      if (pick(f) === 'watch') who.unshift(TL`Jij`);
      return { who, seen: pick(f) === 'seen' || have.some(([, , r]) => r[f.id]?.[0] === 'seen'), v: votes(f), mijn: () => x.bijMij(f), tile: () => { const b = tile(f); b.onclick = () => detail(at.get(f.id), true); return b; } };
    }) };
  }
  // Voor Aanbevolen voor jou (index.html): dezelfde vorm als vjFilms daar.
  async function voorjou() {
    const d = await loadInfo();
    return { list, keus: (f) => { const r = rec(f); return [r?.[0], r?.[4] || 0, r?.[5] || 0]; }, cijfer: (i) => d?.[i]?.[1], tegel: (i) => { const b = tile(list[i]); b.onclick = () => detail(i, true); return b; } };
  }
  // Wie van je vrienden deze serie kent, en hoe ver die is.
  const chips = (i) => {
    const f = list[i], l = x.pals().filter((p) => p[2]?.[f.id]).map(([, p, s]) => ({ p, r: s[f.id] })), rank = ({ r }) => (r[0] === 'seen' ? 1 + r[4] * 2 + r[5] + watched(f, r) / 1e5 : 0);
    return x.oordeel(l.sort((a, b) => rank(b) - rank(a)).map(({ p, r }) => {
      const seen = r[0] === 'seen', say = seen ? seenBy(f, r) : TL`wil hem zien`;
      return { p, n: r[4], h: r[5], say: say.toLowerCase(), txt: !seen ? TL`wil zien` : !r[2] ? TL`gezien` : done(f, r) ? (f.e ? TL`alles gezien` : TL`helemaal bij`) : TL`S${r[2]}, afl. ${Math.min(r[3], f.s[r[2] - 1])}` };
    }));
  };
  function known(f) {
    const v = el('div', 'vonden');
    if (x.pals().length) v.append(...x.tipLabel('s', f.id), el('h3', '', TL`Je vrienden`), chips(at.get(f.id)) || el('p', 'meta', x.palsBad() ? TL`De series van je vrienden laden niet. Controleer je verbinding.` : TL`Nog niemand heeft deze serie gezien of op de watchlist.`),
      ...x.tipKnop('s', f, () => small(el('div', 'pic'), at.get(f.id)), (p) => x.pals().find(([id]) => id === p.id)?.[2]?.[f.id]?.[0] || ''));
    return v;
  }

  // ---------- Meer over een serie ----------
  const loadInfo = () => (info ??= x.beschrijving('s', 'seriesinfo.json' + x.vers()).catch(() => { info = null; return null; }));
  // out: geopend vanaf de pagina van een vriend, dus daar ga je ook weer naar terug.
  let outside = false;
  async function detail(i, out = false) {
    if (holding) return;
    const f = list[i], box = $('#sinfo'), hero = el('div', 'hero'), art = el('div'), a = el('div', 'about'), h = el('h2', '', f.t + ' '), meta = el('p', 'meta', [seasons(f), f.l, f.m && f.m + ' min'].filter(Boolean).join(', ')), pickers = el('div', 'chips'), own = el('div'), text = el('p', '', TL`Laden…`), rest = el('div'), tags = el('div', 'tags');
    shown = i; outside = out;
    let pals = known(f);
    x.palsReady().then(() => { if (shown === i && pals.isConnected) { const n = known(f); pals.replaceWith(n); pals = n; } });
    h.append(el('span', '', years(f))); art.append(poster(i), x.still(i, 's')); hero.append(art, $('#sdclose')); hero.onclick = (e) => { if (!e.target.closest('button')) $('#sdclose').click(); };
    tags.append(...f.g.filter((g) => GENRES[g]).map((g) => el('span', '', GENRES[g])));
    const paint = () => {
      const k = pick(f);
      pickers.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === k));
      own.replaceChildren(...(k === 'seen' ? [el('h3', '', TL`Hoe ver ben je?`), progress(f), stars(f)] : []));
    };
    for (const [k, l] of [['seen', TL`Gezien`], ['watch', TL`Watchlist`], ['no', TL`Niet gezien`], ['', TL`Opnieuw swipen`]]) { const b = el('button', '', l); b.dataset.k = k; b.onclick = () => { put(f, { k }); hist = hist.filter((h) => h.i !== i); paint(); }; pickers.append(b); }
    paint(); a.append(h, meta, tags, pals, pickers, own, x.waarBlok(f), text, rest); box.replaceChildren(hero, a);
    $('#sdetail').hidden = false; box.scrollTop = 0; $('#sdclose').focus({ preventScroll: true });
    const d = (await loadInfo())?.[i];
    if (shown !== i) return;
    text.textContent = d ? d[0] || TL`Van deze serie is geen beschrijving.` : TL`De beschrijving laadt niet. Controleer je verbinding.`;
    if (d?.[3]) text.lang = EN ? 'nl' : 'en';
    if (d?.[1]) meta.textContent += TL`, ${d[1].toLocaleString(LOC, { minimumFractionDigits: 1 })} op TMDB`;
    const group = (title, items) => { if (!items.length) return; const ul = el('ul'); for (const [l, r] of items) { const li = el('li'); li.append(l); if (r) li.append(el('small', '', r)); ul.append(li); } rest.append(el('h3', '', title), ul); };
    group(TL`Met`, d?.[2] || []); group(TL`Bedacht door`, f.c.map((n) => [n]));
    group(TL`Seizoenen`, f.s.map((n, k) => [TL`Seizoen ${k + 1}`, count(n)]));
    // Alleen uit het eerste seizoen, zodat je niets te vroeg ziet.
    const l = await x.stills(i, 's'); if (shown === i && text.isConnected) x.strooi(text, rest, l[0] || []);
  }
  $('#sdclose').onclick = () => { const i = shown; shown = null; $('#sdetail').hidden = true; if (kast) return kast.show(); if (!$('#voorjou').hidden) { refresh(); x.voorjou().then(() => $(`#vjuit [data-i="${i}"]`)?.focus({ preventScroll: true })); return; } if (outside) { x.buddy(); if ($('#buddy').hidden && $('#samen').hidden) return $(`#tips .s [data-i="${i}"]`)?.focus({ preventScroll: true }); return ($(`${$('#samen').hidden ? '#bseries' : '#guit'} [data-i="${i}"]`) || $($('#samen').hidden ? '#bclose' : '#gclose')).focus({ preventScroll: true }); } if (!$('#srater').hidden) { rater(); return $(`#slist [data-i="${i}"]`)?.focus({ preventScroll: true }); } refresh(); if (!$('#fsheet').hidden) { x.refilter(); return $('#tq').focus({ preventScroll: true }); } ($(`#smine [data-i="${i}"]`) || home()).focus({ preventScroll: true }); };

  // ---------- Scherm ----------
  // Swipen staat onder de knop Series, je eigen lijst in de Videotheek.
  const home = () => (x.inList() ? $('#close') : $('#sfilter'));
  const SERIES = {
    key: FILTER, q: () => Q, set(q) { Q = q; }, list: () => list, genres: Object.entries(GENRES).map(([k, t]) => [+k, t]).filter(([k]) => list.some((f) => f.g.includes(k))).sort((a, b) => a[1].localeCompare(b[1])), wie: (f) => f.c, free, again: toRate,
    now: (f) => LABEL[pick(f)], info: (f) => detail(at.get(f.id)),
    first(f) { const i = at.get(f.id); deck = [i, ...deck.filter((j) => j !== i && fits(list[j]))]; draw(); },
    done() { if (deck.some((i) => !fits(list[i]))) deck = []; draw(); },
    een: TL`serie`, meer: TL`series`, kop: TL`Bedacht door`, maker: TL`maker`, button: '#sfilter',
  };
  $('#sfilter').onclick = () => { if (!holding) x.filter(SERIES); };
  // Wat er van een ander toestel binnenkomt, verandert niets aan een venster dat openstaat.
  function refresh() { if (!($('#buddy').hidden && $('#samen').hidden) && $('#sdetail').hidden) x.buddy(); if (!$('#sprog').hidden || !$('#sdetail').hidden || !$('#srater').hidden || holding || stage.querySelector('.drag:not(.fly)')) return; if (!$('#series').hidden) draw(); else if (x.inList()) mine(); }
  read();
  if (Q.m) await Promise.race([x.loadWaar(), new Promise((k) => setTimeout(k, 5000))]);
  return {
    // Je koos andere diensten.
    diensten() { if (Q.m) { deck = []; if ($('#fsheet').hidden) refresh(); } },
    open() { kast?.close(); shown = null; draw(); sync(); home().focus({ preventScroll: true }); },
    // Je lijst, op het tabblad Series van de Videotheek.
    shelf() { kast?.close(); shown = null; $('#sq').value = ''; $('#swaar').open = false; mine(); sync(); },
    // De ratingmodus ging aan of uit.
    mode() { later.clear(); if (!x.rmode()) hist = hist.filter((h) => !h.redo); refresh(); },
    // Testmodus aan of uit: andere lijst.
    reload() { kast?.close(); read(); deck = []; hist = []; later.clear(); after = null; },
    // Bij Vrienden: de poster van een getipte serie.
    tegel(id) { const f = list[at.get(id)]; if (!f) return null; const b = tile(f); b.querySelector('.badge')?.remove(); b.onclick = () => detail(at.get(id), true); return b; },
    refresh, friend, together, voorjou, flush: () => push(),
    // Geeft true als de toets hier is gebruikt.
    key(e, esc, back) {
      if (!$('#sprog').hidden) {
        const t = e.target.tagName, row = $('#sask .stars');
        if (esc) closeAsk();
        else if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || t === 'SELECT' || t === 'INPUT') return true;
        else if (e.key === 'Enter' && t !== 'BUTTON') { e.preventDefault(); closeAsk(); }
        else if (row && /^[1-5]$/.test(e.key)) row.children[e.key - 1].click();
        else if (row && e.key.toLowerCase() === 'h') $('#sask .heart').click();
        return true;
      }
      if (!$('#sdetail').hidden) { if (esc) $('#sdclose').click(); return true; }
      if (!$('#srater').hidden) { if (esc) $('#srclose').click(); return true; }
      if (x.inList()) { if (esc) $('#close').click(); return true; }
      if (back && hist.length) undo(); else if (esc && !back) x.leave();
      if (esc || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return true;
      const a = { ArrowRight: 'seen', ArrowLeft: 'no', ArrowUp: 'watch', ArrowDown: 'skip' }[e.key];
      if (a) { e.preventDefault(); act(a); } else if (e.key.toLowerCase() === 'z') undo();
      return true;
    },
    list,
    // Uit een import: { s, w, r }. Wat je hier zelf koos of gaf, blijft staan. Hoe ver je bent, staat niet in zo'n bestand.
    take({ s, w, r }) {
      for (const id of s) { const f = list[at.get(id)], k = pick(f); if (!['seen', 'no'].includes(k)) put(f, { k: 'seen' }); if (pick(f) === 'seen' && r.has(id) && !rec(f)[4]) put(f, { n: r.get(id) / 2 }); }
      for (const id of w) { const f = list[at.get(id)]; if (!['seen', 'no', 'watch'].includes(pick(f))) put(f, { k: 'watch' }); }
      deck = []; hist = []; refresh();
    },
  };
}
