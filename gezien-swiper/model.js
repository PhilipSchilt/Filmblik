// Schat de kans dat je een film hebt gezien: logistische regressie op een paar
// begrijpelijke kenmerken. De startgewichten zijn een inschatting; elke swipe stelt ze bij.
export const PRIOR = { bias: -0.4, pop: 0.9, rec: 0.8, not: -0.5, genre: 0.7, decade: 0.7, lang: 0.6, coll: 1.6, people: 0.4 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const inc = (m, k, v = 1) => m.set(k, (m.get(k) || 0) + v);
const decade = (f) => Math.floor((f.y || 0) / 10);

export function norm(s) {
  return (s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/&/g, 'and').replace(/[^\p{L}\p{N}]/gu, '');
}

// Titel + jaar opzoeken; Letterboxd en TMDB kunnen een jaar verschillen.
export class TitleIndex {
  constructor(rows) {
    this.m = new Map();
    for (const [name, year] of rows) {
      const k = norm(name);
      if (!this.m.has(k)) this.m.set(k, []);
      this.m.get(k).push(+year || 0);
    }
  }
  has(f) {
    return [f.t, f.o].some((t) => t && this.m.get(norm(t))?.some((y) => Math.abs(y - f.y) <= 1));
  }
}

function shares(films) {
  const s = { g: new Map(), d: new Map(), l: new Map(), n: films.length };
  for (const f of films) {
    for (const g of f.g) inc(s.g, g);
    inc(s.d, decade(f));
    inc(s.l, f.l);
  }
  return s;
}

export function buildProfile(catalog, seen, notSeen, details) {
  const p = { base: shares(catalog), mine: shares(seen), coll: new Map(), rec: new Map(), not: new Map(), people: new Map() };
  for (const [films, sign] of [[seen, 1], [notSeen, -1]]) {
    for (const f of films) {
      const d = details[f.id];
      if (!d) continue;
      if (d.c) inc(p.coll, d.c, sign);
      for (const r of d.r) inc(sign > 0 ? p.rec : p.not, r);
      if (sign > 0) for (const x of d.p) inc(p.people, x);
    }
  }
  return p;
}

// Komt dit vaker (+) of minder vaak (-) voor in jouw films dan in het aanbod?
function affinity(p, kind, key) {
  const base = ((p.base[kind].get(key) || 0) + 1) / (p.base.n + 20);
  const mine = ((p.mine[kind].get(key) || 0) + 20 * base) / (p.mine.n + 20);
  return clamp(Math.log(mine / base), -1.5, 1.5);
}

export function features(f, p, d) {
  return {
    bias: 1,
    pop: clamp((Math.log(f.v + 1) - 8) / 1.2, -4, 2.5),
    rec: Math.log1p(p.rec.get(f.id) || 0),
    not: Math.log1p(p.not.get(f.id) || 0),
    genre: f.g.length ? f.g.reduce((s, g) => s + affinity(p, 'g', g), 0) / f.g.length : 0,
    decade: affinity(p, 'd', decade(f)),
    lang: affinity(p, 'l', f.l),
    coll: d?.c ? clamp(p.coll.get(d.c) || 0, -1.5, 1.5) : 0,
    people: d ? Math.log1p(d.p.reduce((s, x) => s + (p.people.get(x) || 0), 0)) : 0,
  };
}

export function probability(x, w) {
  let z = 0;
  for (const k in PRIOR) z += w[k] * x[k];
  return 1 / (1 + Math.exp(-z));
}

export function learn(x, w, label, rate = 0.06) {
  const err = label - probability(x, w);
  const out = {};
  for (const k in PRIOR) out[k] = w[k] + rate * err * x[k] - 0.003 * (w[k] - PRIOR[k]);
  return out;
}
