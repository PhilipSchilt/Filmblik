// Leest exports van Letterboxd, IMDb, MovieMeter, Trakt en andere sites (zip, csv of json), helemaal in de browser.
// lees() geeft per film uit films.json: s = gezien, w = watchlist, r = cijfer van 1 t/m 10 (halve sterren), f = favoriet.
const norm = (s) => (s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]/gu, '');

export function parseCsv(text) {
  // Het scheidingsteken staat in de eerste regel: Excel in het Nederlands maakt er puntkomma's van.
  const top = text.slice(0, (text.indexOf('\n') + 1 || text.length + 1) - 1).replace(/"[^"]*"/g, ''), sep = [',', ';', '\t'].sort((a, b) => top.split(b).length - top.split(a).length)[0];
  const rows = []; let row = [], cell = '', inq = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inq) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else inq = false; }
    else if (c === '"') inq = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell.replace(/\r$/, '')]);
  return rows;
}
function decode(b) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}
// Alleen csv en json. Verwijderde films en losse lijstjes van Letterboxd tellen niet mee.
async function unzip(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [];
  let e = b.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error(TL`Dit is geen geldig zipbestand.`);
  let p = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n > 0; n--) {
    const how = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), o = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (!/\.(csv|json)$/i.test(name) || /(^|\/)(deleted|orphaned|lists|__MACOSX)\//.test(name)) continue;
    const st = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true), raw = new Blob([b.subarray(st, st + size)]);
    out.push([name, decode(await (how ? new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))) : raw).arrayBuffer())]);
  }
  return out;
}

// ---------- Welke film is dit? ----------
// Nederlandstalige films hebben in films.json hun eigen titel als t en de Engelse als o. Letterboxd gebruikt de Engelse.
function matcher(films, moved) {
  const m = new Map(), ids = new Map(films.map((f) => [f.id, f]));
  for (const f of films) for (const t of new Set([norm(f.t), norm(f.o)])) if (t) m.set(t, [...(m.get(t) || []), f]);
  // Letterboxd laat soms de ondertitel weg: 'Glass Onion' is hier 'Glass Onion: A Knives Out Mystery'.
  const starts = (n, y) => { const h = n.length < 8 ? [] : films.filter((f) => f.y === y && norm((f.n === 'nl' && f.o) || f.t).startsWith(n)); return h.length === 1 ? h[0] : null; };
  // r: { id, titles, y, d }. Met een TMDB-nummer weten we het zeker, anders titel en jaar, en de regisseur als die erbij staat.
  return (r) => {
    if (r.id) return ids.get(moved[r.id] || r.id) || null;
    const names = r.titles.map(norm).filter(Boolean), who = norm(r.d), same = (f) => !!who && f.d.some((d) => who.includes(norm(d)));
    if (!r.y) { const h = [...new Set(names.flatMap((n) => m.get(n) || []))], k = who ? h.filter(same) : h; return k.length === 1 ? k[0] : null; }
    const off = (f) => Math.abs(f.y - r.y), hits = [...new Set(names.flatMap((n) => m.get(n) || []))].filter((f) => off(f) <= 1 && (!who || !off(f) || same(f)));
    if (hits.length) return hits.sort((p, q) => same(q) - same(p) || off(p) - off(q) || q.v - p.v)[0];
    for (const n of names) { const f = starts(n, r.y); if (f && (!who || same(f))) return f; }
    return null;
  };
}

// Series: op IMDb-nummer, anders op titel en jaar. Geeft { s, w, r, found, missed }, of { error } als de lijst met series niet laadt.
async function matchShows(rows, load) {
  let list; try { list = await load(); } catch { return { error: true, found: 0 }; }
  const ids = new Map(list.map((f) => [f.i, f])), s = new Set(), w = new Set(), r = new Map(), lost = new Set();
  for (const x of rows) {
    const names = x.titles.map(norm).filter(Boolean), f = ids.get(x.i) || list.find((f) => (!f.i || !x.i) && Math.abs(f.y - x.y) <= 1 && names.some((n) => n === norm(f.t) || n === norm(f.o)));
    if (!f) lost.add(x.i || names[0]); else if (x.watch) w.add(f.id); else { s.add(f.id); if (x.r) r.set(f.id, x.r); }
  }
  for (const id of s) w.delete(id);
  return { s, w, r, found: s.size + w.size, missed: lost.size };
}

// ---------- Rijen uit een bestand ----------
const COLS = {
  id: ['tmdbid', 'tmdb', 'themoviedbid'], title: ['title', 'name', 'titel', 'filmtitel', 'film', 'movie', 'movietitle'], orig: ['originaltitle', 'origineletitel', 'alternatievetitel', 'alternativetitle'],
  year: ['year', 'jaar', 'jaartal', 'releaseyear', 'releasedate'], dir: ['directors', 'director', 'regisseur', 'regisseurs', 'regie'],
  rate: ['yourrating', 'rating10', 'rating', 'myrating', 'userrating', 'mijnstem', 'stem', 'jouwstem', 'mijnwaardering', 'waardering', 'mijncijfer', 'cijfer', 'beoordeling', 'score'],
  type: ['titletype', 'type', 'mediatype', 'soort'], list: ['watchlist', 'status'],
};
const num = (s) => { const n = parseFloat(String(s ?? '').replace(',', '.')); return n > 0 ? n : 0; };
const SERIE = /series|episode|season|game|podcast|music|^(tv|show|shows|anime|serie|aflevering)$/i;
// Uit IMDb nemen we series wel mee, in een eigen lijst. Losse afleveringen niet: daar staat geen seizoen bij.
const SHOW = /^tv ?(mini ?)?-?series$/i;
const WATCH = /watch-?list|wish-?list|plan ?to ?watch|kijklijst|verlanglijst/i;
// Een rij wordt { id, titles, y, d, r, max, seen, watch, fav }. max: waar het cijfer uit is, 0 = nog onbekend.
function fromCsv(name, text) {
  const [head = [], ...rows] = parseCsv(text), h = head.map(norm), at = {};
  for (const k in COLS) at[k] = COLS[k].map((c) => h.indexOf(c)).find((i) => i >= 0) ?? -1;
  if (at.title < 0 && at.id < 0) return null;
  const has = (c) => h.includes(c), lb = has('letterboxduri'), imdb = has('const'), lens = has('averagerating') && has('movieid');
  const max = has('yourrating') || h[at.rate] === 'rating10' || has('simklid') ? 10 : lb || lens ? 5 : 0;
  // IMDb geeft een watchlist een kolom Position; een film met een cijfer heb je toch gezien.
  const wl = WATCH.test(name) || (imdb && has('position'));
  const out = [], shows = [];
  for (const c of rows) {
    const g = (k) => (at[k] < 0 ? '' : (c[at[k]] || '').trim());
    if (imdb && SHOW.test(g('type'))) { const r = num(g('rate')); shows.push({ i: c[h.indexOf('const')].trim(), titles: [g('title'), g('orig')], y: +(g('year').match(/\d{4}/) || [0])[0], r, watch: !r && wl }); continue; }
    if (SERIE.test(g('type')) || !(g('title') || g('id'))) continue;
    // MovieLens schrijft 'Matrix, The (1999)'.
    const [, t, ty] = g('title').match(/^(.*?)\s*\((\d{4})\)$/) || [0, g('title'), ''], flip = t.replace(/^(.*), (The|A|An|De|Het|Een|Le|La|Les|Der|Die|Das)$/i, '$2 $1');
    const r = num(g('rate')), to = WATCH.test(g('list')) || /^plan/i.test(g('list'));
    out.push({ id: +g('id') || 0, titles: [...new Set([ty && +g('year') !== +ty ? g('title') : flip, flip, g('orig')])], y: +(g('year').match(/\d{4}/) || [ty])[0] || 0, d: g('dir'), r, max, watch: !r && (wl || to) });
  }
  return { site: lb ? 'Letterboxd' : imdb ? 'IMDb' : lens ? 'MovieLens' : has('simklid') ? 'Simkl' : h.some((x) => /^(mmid|moviemeter)/.test(x)) || /moviemeter/i.test(name) ? 'MovieMeter' : '', rows: out, shows };
}
// Trakt: ratings-movies.json, watched-movies.json, history, watchlist en favorites, elk een lijst met { movie: { title, year, ids } }.
function fromJson(name, text) {
  if (!/rating|watched|history|watchlist|favorite/i.test(name)) return null;
  let a; try { a = JSON.parse(text); } catch { return null; }
  if (!Array.isArray(a) || !a.some((x) => x?.movie)) return null;
  const wl = /watchlist/i.test(name), fav = /favorite/i.test(name);
  return { site: 'Trakt', rows: a.filter((x) => x?.movie && !x.episode).map(({ movie: m, rating }) => ({ id: +m.ids?.tmdb || 0, titles: [String(m.title || '')], y: +m.year || 0, d: '', r: num(rating), max: 10, watch: wl && !num(rating), fav })) };
}

/** files: [{ name, bytes }]. Geeft { site, lb, s, w, r, f, n, found, missed, profile, series }. lb: een Letterboxd-export, met per bestand of het erin zat. */
export async function lees(files, films, moved = {}, loadShows = null) {
  const parts = [];
  for (const { name, bytes: b } of files) {
    if (b[0] === 0x50 && b[1] === 0x4b) {
      try { parts.push(...(await unzip(b)).map((x) => [...x, true])); } catch { throw new Error(globalThis.DecompressionStream ? TL`Dit zipbestand is beschadigd. Download je export opnieuw.` : TL`Deze browser kan het zipbestand niet openen. Pak het uit en kies de losse bestanden.`); }
    } else parts.push([name, decode(b)]);
  }
  const find = matcher(films, moved), s = new Set(), w = new Set(), r = new Map(), f = new Set(), all = new Set(), lost = new Set(), sites = new Set(), shows = [];
  const lb = { s: null, w: null, n: 0, r: false, f: false }; let profile = '';
  for (const [path, text, zipped] of parts) {
    const name = path.split('/').pop();
    if (/^profile\.csv$/i.test(name)) { profile = text; continue; }
    const p = /\.json$/i.test(name) || /^\s*\[/.test(text) ? fromJson(name, text) : fromCsv(name, text);
    if (!p) continue;
    shows.push(...(p.shows || []));
    const isLb = p.site === 'Letterboxd', like = isLb && /^likes?\b.*films|^films\.csv$/i.test(name);
    // In een Letterboxd-export staan ook dagboek, recensies en reacties: die herhalen alleen wat er al in staat.
    if (isLb && zipped && (!/^(watched|watchlist|ratings|films)\.csv$/i.test(name) || (like && !/(^|\/)likes\//.test(path)))) continue;
    // Zonder schaal: iets boven de 5 betekent uit 10, iets boven de 10 uit 100.
    const top = p.rows.reduce((m, x) => Math.max(m, x.r), 0), scale = p.rows[0]?.max || (top > 10 ? 100 : top > 5 ? 10 : 5);
    const mine = new Set();
    sites.add(p.site);
    for (const x of p.rows) {
      const key = x.id || norm(x.titles[0]) + x.y, hit = find(x);
      all.add(key);
      if (!hit) { lost.add(key); continue; }
      if (x.watch) { w.add(hit.id); mine.add(hit.id); continue; }
      if (like || x.fav) f.add(hit.id);
      s.add(hit.id); mine.add(hit.id);
      if (x.r) r.set(hit.id, Math.min(10, Math.max(1, Math.round(x.r / scale * 10))));
    }
    if (isLb) {
      if (like) lb.f = true;
      else if (/^ratings/i.test(name)) lb.r = true;
      else if (/watchlist/i.test(name)) lb.w = [...mine];
      else if (!/^(diary|reviews)/i.test(name)) { lb.s = [...mine]; lb.n = p.rows.length; }
    }
  }
  const series = loadShows && shows.length ? await matchShows(shows, loadShows) : null;
  if (!all.size && !series) throw new Error(TL`Hier staan geen films in. Kies het bestand dat je bij je export hebt gekregen.`);
  if (sites.has('Letterboxd') && sites.size > 1) throw new Error(TL`Kies je bestanden van Letterboxd apart van die van een andere site.`);
  for (const id of s) w.delete(id);
  return { site: sites.size === 1 ? [...sites][0] : '', lb: sites.has('Letterboxd') ? lb : null, s, w, r, f, n: all.size, found: all.size - lost.size, missed: lost.size, profile, series };
}
