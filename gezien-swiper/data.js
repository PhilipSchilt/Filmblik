// Letterboxd-export (zip met CSV's) en TMDB.
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else q = false;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

export async function unzip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let e = bytes.length - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Dit is geen geldig zipbestand.');
  const out = {};
  let p = v.getUint32(e + 16, true);
  for (let n = v.getUint16(e + 10, true); n > 0; n--) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
    const nl = v.getUint16(p + 28, true), skip = v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    const at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nl));
    p += 46 + nl + skip;
    if (!/^(watched|watchlist)\.csv$/.test(name)) continue;
    const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
    const raw = new Blob([bytes.subarray(start, start + size)]);
    out[name] = await (method === 0 ? raw : new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw')))).text();
  }
  return out;
}

export async function readExport(bytes) {
  const files = await unzip(bytes);
  if (!files['watched.csv']) throw new Error('In deze zip zit geen watched.csv. Is het je Letterboxd-export?');
  const list = (t) => {
    const [head = [], ...rows] = parseCsv(t || '');
    const n = head.indexOf('Name'), y = head.indexOf('Year');
    return rows.filter((r) => r[n]).map((r) => [r[n], +r[y] || 0]);
  };
  return { watched: list(files['watched.csv']), watchlist: list(files['watchlist.csv']) };
}

export function csv(rows) {
  return rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(',')).join('\n');
}

export class Tmdb {
  constructor(key) { this.key = key.trim(); this.active = 0; this.wait = []; }

  async get(path, params = {}) {
    if (this.active >= 6) await new Promise((r) => this.wait.push(r));
    else this.active++;
    try {
      const u = new URL('https://api.themoviedb.org/3' + path);
      for (const k in params) u.searchParams.set(k, params[k]);
      const bearer = this.key.startsWith('eyJ');
      if (!bearer) u.searchParams.set('api_key', this.key);
      for (let i = 0; ; i++) {
        const r = await fetch(u, bearer ? { headers: { Authorization: 'Bearer ' + this.key } } : {});
        if (r.ok) return await r.json();
        if (r.status === 401) throw new Error('TMDB accepteert deze sleutel niet.');
        if ((r.status !== 429 && r.status < 500) || i >= 4) throw new Error('TMDB gaf fout ' + r.status);
        await new Promise((s) => setTimeout(s, 1000 * 2 ** i));
      }
    } finally {
      const next = this.wait.shift();
      next ? next() : this.active--;
    }
  }

  static film(m) {
    return { id: m.id, t: m.title, o: m.original_title === m.title ? '' : m.original_title, y: +(m.release_date || '').slice(0, 4) || 0,
      v: m.vote_count, g: m.genre_ids || [], l: m.original_language, img: m.poster_path };
  }

  async discover(page, extra = {}) {
    const r = await this.get('/discover/movie', { sort_by: 'vote_count.desc', include_adult: 'false', page, ...extra });
    return r.results.map(Tmdb.film);
  }

  async search(name, year) {
    const r = await this.get('/search/movie', { query: name, include_adult: 'false' });
    return r.results.map(Tmdb.film).filter((f) => !year || Math.abs(f.y - year) <= 1);
  }

  // c = filmreeks, p = regisseurs + hoofdrollen, r = verwante films
  async details(id) {
    const r = await this.get('/movie/' + id, { append_to_response: 'credits,recommendations' });
    return {
      c: r.belongs_to_collection?.id || 0,
      p: [...new Set([...r.credits.crew.filter((x) => x.job === 'Director'), ...r.credits.cast.slice(0, 5)].map((x) => x.id))],
      r: r.recommendations.results.map((x) => x.id),
      films: r.recommendations.results.map(Tmdb.film),
    };
  }
}
