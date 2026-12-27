// Maakt reeksen.json voor de filmkast: namen van reeksen, films per franchise of studio, en welke films Nederlands zijn.
// TMDB_TOKEN=... node tools/reeksen.mjs   (na het toevoegen van films opnieuw draaien)
import { readFileSync, writeFileSync } from 'node:fs';
const dir = new URL('../gezien-mobiel/', import.meta.url), films = JSON.parse(readFileSync(new URL('films.json', dir))), at = new Map(films.map((f, i) => [f.id, i]));
const T = process.env.TMDB_TOKEN; if (!T) throw Error('TMDB_TOKEN ontbreekt');
async function api(p, q = {}, n = 0) {
  const u = new URL('https://api.themoviedb.org/3/' + p); for (const k in q) u.searchParams.set(k, q[k]);
  if (!T.startsWith('ey')) u.searchParams.set('api_key', T);
  const r = await fetch(u, { headers: T.startsWith('ey') ? { authorization: 'Bearer ' + T } : {} });
  if (r.status === 404) return null;
  if (!r.ok) { if (n > 4) throw Error(u.pathname + ' ' + r.status); await new Promise((k) => setTimeout(k, 1000 * (n + 1))); return api(p, q, n + 1); }
  return r.json();
}
async function pool(l, fn, n = 16) { const q = [...l.entries()], out = []; await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = q.shift());) out[x[0]] = await fn(x[1]); })); return out; }
async function discover(q) {
  const one = await api('discover/movie', q), l = [...one.results], pages = Math.min(one.total_pages, 60);
  for (const r of await pool(Array.from({ length: pages - 1 }, (_, i) => i + 2), (page) => api('discover/movie', { ...q, page }))) l.push(...r.results);
  return l.map((m) => m.id).filter((id) => at.has(id));
}
// Franchises die uit meer dan één TMDB-reeks bestaan. k: bedrijven, c: woorden in de naam van de reeks, t: losse titels, x: TMDB-nummers, niet: hoort er niet bij.
const WERELD = [
  { n: 'Marvel', k: '420|7505', c: /^(the )?(spider-man|the amazing spider-man|amazing spider-man|x-men|blade(?! runner)|venom|fantastic four|ghost rider|deadpool|wolverine|hulk|punisher|spider-verse)\b/i, t: /^(Daredevil|Elektra|Hulk|The Punisher|Punisher: War Zone|Morbius|Kraven the Hunter|Madame Web|Howard the Duck)$/ }, { n: 'DC', k: '429|9993|128064|184898', c: /^(batman|superman|the dark knight|joker)\b/i, t: /^(Batman.*|Catwoman|Constantine|Steel|Supergirl|Joker.*|Jonah Hex)$/, niet: /^RED/ }, { n: 'Star Wars', c: /^star wars/i, x: [330459, 348350, 12180] },
  { n: 'Midden-aarde', c: /lord of the rings|hobbit/i }, { n: 'Harry Potter', c: /harry potter|fantastic beasts/i }, { n: 'Fast & Furious', c: /fast and the furious|fast & furious/i, x: [384018] },
  { n: 'Alien en Predator', c: /^(alien|predator|the predator|avp|prometheus)\b/i }, { n: 'Star Trek', c: /^star trek/i }, { n: 'Planet of the Apes', c: /planet of the apes/i }, { n: 'The Conjuring', c: /conjuring|annabelle|the nun/i },
  { n: 'Godzilla en Kong', c: /godzilla|king kong|monsterverse/i }, { n: 'Rocky en Creed', c: /^(rocky|creed)/i },
];
const STUDIO = [{ n: 'Studio Ghibli', k: '10342' }, { n: 'Pixar', k: '3' }, { n: 'Disney', k: '6125|171656|2|3166', niet: /Ice Age/ }, { n: 'DreamWorks', k: '521' }, { n: 'Illumination', k: '6704' }, { n: 'Aardman', k: '297' }, { n: 'Sony Animation', k: '2251' }, { n: 'Laika', k: '11537' }];
const ids = [...new Set(films.map((f) => f.c).filter(Boolean))], names = {};
const cols = await pool(ids, (id) => api('collection/' + id, { language: 'en-US' }));
ids.forEach((id, i) => { const n = cols[i]?.name; if (n) names[id] = n.replace(/\s*[-–(\[]*\s*\b(the )?(collection|collectie|trilogy|trilogie|saga|series|filmreeks|anthology)\b\)?\]?.*$/i, '').replace(/\s*\([^)]*\)?\s*$/, '').replace(/[\s.:]+$/, '').trim(); });
const taken = new Set(), pick = async (l, animated) => { const out = {}; for (const w of l) {
  const s = new Set(w.x || []); if (w.k) for (const id of await discover({ with_companies: w.k, sort_by: 'vote_count.desc' })) s.add(id);
  if (w.c) for (const f of films) if (f.c && w.c.test(cols[ids.indexOf(f.c)]?.name || '')) s.add(f.id);
  if (w.t) for (const f of films) if (w.t.test(f.t) && f.n === 'en') s.add(f.id);
  out[w.n] = [...s].filter((id) => at.has(id) && !w.niet?.test(films[at.get(id)].t) && !taken.has(id) && (!animated || films[at.get(id)].g.includes(16))).map((id) => (taken.add(id), id)).sort((a, b) => at.get(a) - at.get(b));
} return out; };
const wereld = await pick(WERELD), studio = await pick(STUDIO, true);
// Nederlands: Nederlandstalig en (mede) uit Nederland, of helemaal uit Nederland.
const cand = [...new Set([...films.filter((f) => f.n === 'nl').map((f) => f.id), ...await discover({ with_origin_country: 'NL', sort_by: 'vote_count.desc' })])];
const det = await pool(cand, (id) => api('movie/' + id));
// Zelf bepaald: Ferry en Brimstone voelen Nederlands maar staan als Belgisch of internationaal, Fire and Ice is Amerikaans.
const WEL = /^(Ferry|Ferry 2|Brimstone)$/, NIET = /^Fire and Ice$/, naam = (id) => films[at.get(id)].t;
const nl = cand.filter((id, i) => { const m = det[i]; if (!m || NIET.test(naam(id))) return false; if (WEL.test(naam(id))) return true; const o = m.origin_country || [], p = (m.production_countries || []).map((c) => c.iso_3166_1); return m.original_language === 'nl' ? o.includes('NL') || p.includes('NL') || !(o.includes('BE') || p.includes('BE')) : o[0] === 'NL' && (!p.length || p[0] === 'NL' || p.length === 1); });
for (const [k, n] of Object.entries(names)) if (n === 'Peter Bell') names[k] = 'Pietje Bell';
writeFileSync(new URL('reeksen.json', dir), JSON.stringify({ namen: names, wereld, studio, nl: nl.sort((a, b) => a - b) }));
const t = (l) => l.map((id) => films[at.get(id)].t);
if (process.argv.includes('-v')) { for (const o of [wereld, studio]) for (const n in o) console.log(n, o[n].length, t(o[n]).join(' | ')); const no = cand.filter((id) => !nl.includes(id)); console.log('NL', nl.length, 'niet Nederlandstalig:', t(nl.filter((id) => films[at.get(id)].n !== 'nl')).join(' | '), '\nAFGEVALLEN', t(no).join(' | ')); console.log(Object.values(names).slice(0, 400).join(' ; ')); }
