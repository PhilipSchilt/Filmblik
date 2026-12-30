// Engelse beschrijvingen voor wie de app in het Engels gebruikt: gezien-mobiel/info-en.json.
//   NODE_USE_ENV_PROXY=1 TMDB_TOKEN=... node tools/engels.mjs     Draai dit na info.mjs of series.mjs.
// Engelse titels staan al in films.json en series.json (o bij Nederlandstalige titels).
// info-en.json is {f, s}: zelfde volgorde en opbouw als info.json en seriesinfo.json, met 1 achteraan als de beschrijving nog Nederlands is.
import fs from 'fs'; import { Tmdb } from '../gezien-swiper/data.js';
const dir = new URL('../gezien-mobiel/', import.meta.url).pathname, lees = (n) => JSON.parse(fs.readFileSync(dir + n)), t = new Tmdb(process.env.TMDB_TOKEN || '');
let act = 0; t.get = ((g) => async function (p, q) { while (act >= 20) await new Promise((r) => setTimeout(r, 20)); act++; this.active = 0; try { return await g.call(this, p, q); } finally { act--; } })(t.get);
const uit = {};
for (const [k, lijst, info, pad] of [['f', 'films.json', 'info.json', '/movie/'], ['s', 'series.json', 'seriesinfo.json', '/tv/']]) {
  const L = lees(lijst), I = lees(info), q = L.map((x, i) => i), out = (uit[k] = []); let leeg = 0;
  await Promise.all(Array.from({ length: 20 }, async () => { while (q.length) {
    const i = q.shift(), r = await t.get(pad + L[i].id, { language: 'en-US' }), txt = (r.overview || '').replace(/\s+/g, ' ').trim();
    out[i] = [...I[i]]; out[i][0] = txt || I[i][0]; out[i][3] = txt ? 0 : I[i][3] ? 0 : 1; if (!txt) leeg++;
  } }));
  console.log(lijst, L.length, 'zonder Engelse beschrijving:', leeg);
}
fs.writeFileSync(dir + 'info-en.json', '{"f":[\n' + uit.f.map((x) => JSON.stringify(x)).join(',\n') + '\n],"s":[\n' + uit.s.map((x) => JSON.stringify(x)).join(',\n') + '\n]}');
