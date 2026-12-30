// De Engelse versie: elke TL`…` en elke vaste tekst staat in en.js, en in beeld blijft nergens Nederlands over. Nederlands blijft de standaard.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), assert = require('assert');
const P = path.join(__dirname, '../gezien-mobiel'), OUT = process.argv[2], lees = (n) => fs.readFileSync(path.join(P, n), 'utf8');
const F = JSON.parse(lees('films.json')), SER = JSON.parse(lees('series.json')), IE = JSON.parse(lees('info-en.json'));
const srv = require('http').createServer((q, r) => { const f = path.join(P, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': f.endsWith('html') ? 'text/html' : f.endsWith('js') ? 'text/javascript' : f.endsWith('json') ? 'application/json' : 'image/webp' }); fs.createReadStream(f).pipe(r); }).listen(0);
// Leest elke TL`…` uit de code, ook als er weer een `…` in staat, en maakt er de sleutel van.
function sleutels(s) {
  const uit = [];
  for (let at = s.indexOf('TL`'); at >= 0; at = s.indexOf('TL`', at + 3)) {
    let i = at + 3, k = '', n = 0;
    const sla = () => { for (let d = 1; d;) { const c = s[i++]; if (c === '{') d++; else if (c === '}') d--; else if (c === "'" || c === '"') { while (s[i] !== c) i += s[i] === '\\' ? 2 : 1; i++; } else if (c === '`') { while (s[i] !== '`') { if (s[i] === '$' && s[i + 1] === '{') { i += 2; sla(); } else i++; } i++; } } };
    while (s[i] !== '`') { if (s[i] === '$' && s[i + 1] === '{') { i += 2; sla(); k += `{${n++}}`; } else k += s[i++]; }
    if (k !== '…') uit.push(k);
  }
  return uit;
}
// Woorden die in Engelse tekst niet voorkomen.
const NL = /(^|[^\p{L}\p{N}])(de|het|een|van|je|jij|jouw|jullie|niet|nog|geen|gezien|zoek|kies|bekijk|vriend|vrienden|terug|sluiten|laden|naar|voor|deze|wordt|sterren|aflevering|afleveringen|seizoen|seizoenen|kast|filmkast|seriekast|videotheek|en|of met|instellingen|weet|wachtwoord|gebruikersnaam|overslaan|klaar|volgende|nieuwe|minuten|Verenigde|Koninkrijk)(?![\p{L}])/iu;
(async () => {
  const D = (await import('data:text/javascript,' + encodeURIComponent(lees('en.js')))).default, mist = [];
  for (const f of ['index.html', 'series.js', 'kast.js', 'seriekast.js', 'huiskamer.js', 'importeer.js']) for (const k of sleutels(lees(f))) if (!Object.hasOwn(D, k)) mist.push(f + ': ' + k);
  assert(!mist.length, 'niet in en.js: ' + mist.join(' | '));
  for (const [k, t] of Object.entries(D)) { const n = (x) => [...new Set(x.match(/\{\d\}/g) || [])].sort().join(); if (k !== 'van {0} {1}') assert.equal(n(t), n(k), 'andere plekken in: ' + k); assert.equal(/^ /.test(k), /^ /.test(t), 'spatie vooraan: ' + k); assert.equal(/ $/.test(k), / $/.test(t), 'spatie achteraan: ' + k); }
  assert.equal(IE.f.length, F.length, 'info-en.json loopt niet gelijk met films.json: draai tools/engels.mjs'); assert.equal(IE.s.length, SER.length, 'info-en.json loopt niet gelijk met series.json');
  const b = await chromium.launch(), url = 'http://localhost:' + srv.address().port + '/', fouten = [], nl = F.find((f) => f.t === 'Zwartboek'), id = (t) => F.find((f) => f.t === t).id;
  const open = async (o = {}, u = url) => {
    const c = await b.newContext({ viewport: { width: 390, height: 760 } }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', (e) => fouten.push(e.message));
    await c.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
    await p.addInitScript((o) => { sessionStorage['gezien-start'] = 1; if (!o.nieuw) { sessionStorage['gezien-profiel'] = sessionStorage['gezien-tour'] = 1; localStorage['gezien-uitleg'] = '{"friends":1,"account":1}'; } localStorage['gezien-mijlpaal'] = 1; for (const k in o.set || {}) localStorage[k] ??= o.set[k]; }, o);
    await p.goto(u); await p.waitForSelector('.card:not(.back)'); return p;
  };
  // Alles wat er staat, ook wat verborgen is, zonder titels, namen en beschrijvingen.
  const rest = async (p, waar) => {
    const l = await p.evaluate(() => { const o = [], sla = '.card h2,.card p,.card .more,#info h2,#info li,#sinfo h2,[lang=nl],#titles button,#grid,.tiprij,#rlist .open,script,style,#dirs button,.b b'; for (const e of document.body.querySelectorAll('*')) { if (e.closest(sla)) continue; for (const a of ['aria-label', 'title', 'placeholder', 'data-l']) if (e.getAttribute(a)) o.push(e.getAttribute(a)); for (const n of e.childNodes) if (n.nodeType === 3 && n.data.trim()) o.push(n.data.trim()); } return o; });
    const fout = [...new Set(l)].filter((t) => NL.test(t.replace(/Taal \/ Language/, ''))); assert(!fout.length, 'nog Nederlands bij ' + waar + ': ' + fout.join(' | '));
  };
  const foto = (p, n) => OUT && p.screenshot({ path: `${OUT}/${n}.png` });
  // Nederlands is de standaard; ?lang=en zet Engels aan en verdwijnt uit het adres; de knop zet het terug.
  let p = await open({ nieuw: 1 }); assert.equal(await p.textContent('#jh'), 'Maak je profiel'); assert.equal(await p.getAttribute('html', 'lang'), 'nl'); assert.equal(await p.evaluate(() => performance.getEntriesByType('resource').filter((r) => /en\.js/.test(r.name)).length), 0);
  await p.click('#join [data-taal=en]'); await p.waitForFunction(() => document.querySelector('#jh').textContent === 'Create your profile'); assert.equal(await p.getAttribute('html', 'lang'), 'en'); await rest(p, 'het startscherm'); await foto(p, 'start');
  await p.click('#jno'); await p.waitForSelector('#tour:not([hidden])'); await p.waitForTimeout(400); await foto(p, 'rondleiding'); for (let i = 0; i < 4; i++) { await rest(p, 'de rondleiding ' + i); assert(!NL.test(await p.textContent('#tbox'))); await p.click('#tnext'); }
  await p.context().close();
  p = await open({}, url + '?lang=en'); assert.equal(p.url(), url); assert.equal(await p.textContent('#swipe'), 'Films'); assert.equal((await p.textContent('#pal')).trim(), 'Friends');
  await p.click('#acc'); await p.click('#look [data-taal=nl]'); await p.waitForFunction(() => document.querySelector('#pal').textContent.trim() === 'Vrienden'); await p.context().close();
  // Zonder en.js blijft de app gewoon werken, in het Nederlands.
  { const c = await b.newContext(), q = await c.newPage(); await c.route(/en\.js/, (r) => r.abort()); await q.addInitScript(() => { localStorage['gezien-taal'] = 'en'; sessionStorage['gezien-start'] = sessionStorage['gezien-profiel'] = sessionStorage['gezien-tour'] = 1; }); await q.goto(url); await q.waitForSelector('.card:not(.back)'); assert.equal((await q.textContent('#pal')).trim(), 'Vrienden'); assert(await q.isVisible('#pal')); await c.close(); }
  // Een gevulde lijst: alle schermen langs.
  const d = { [nl.id]: ['seen', 5], [id('The Matrix')]: ['seen', 6], [id('Inception')]: ['seen', 7], [id('Titanic')]: ['watch', 8], [id('Up')]: ['no', 9] }, s = { [SER[0].id]: ['seen', 5, 2, 3, 4, 1], [SER[1].id]: ['watch', 6, 0, 0, 0, 0], [SER[2].id]: ['seen', 7, SER[2].s.length, SER[2].s.at(-1), 0, 0] };
  p = await open({ set: { 'gezien-taal': 'en', 'gezien-v1': JSON.stringify({ d, r: { [nl.id]: [4.5, 9, 1] } }), 'gezien-series': JSON.stringify(s), 'gezien-raten': 1 } });
  await rest(p, 'swipen'); assert.match(await p.textContent('.card:not(.back) .txt'), /United|France|Japan|Germany|Ireland|Canada|Australia|New Zealand/); await foto(p, 'swipen');
  await p.click('.card:not(.back) .more'); await p.waitForFunction(() => !/Loading/.test(document.querySelector('#info').textContent)); await rest(p, 'informatie'); await foto(p, 'informatie'); await p.click('#iclose');
  await p.click('#acts [data-a=seen]'); await p.waitForSelector('#rate:not([hidden])'); await rest(p, 'sterren'); await p.click('#rstars button >> nth=3').catch(() => {}); await p.click('#rgo');
  await p.click('#filter'); await rest(p, 'het filter'); await foto(p, 'filter'); await p.fill('#tq', 'zzzz'); await rest(p, 'zoeken'); await p.fill('#tq', 'zwartboek'); assert.match(await p.textContent('#titles'), /Black Book.*watched/); await p.fill('#tq', ''); await p.click('#fclose');
  await p.click('#open'); await rest(p, 'de videotheek'); assert.equal(await p.getAttribute(`#grid [data-t="Black Book"]`, 'title'), 'Black Book (2006)'); await foto(p, 'videotheek');
  await p.click(`#grid [data-t="Black Book"]`); await p.waitForFunction(() => document.querySelector('#info')?.textContent.length > 200); await rest(p, 'een film uit de videotheek'); assert.match(await p.textContent('#info'), /Netherlands/); await p.waitForFunction((t) => document.querySelector('#info').textContent.includes(t), IE.f[F.indexOf(nl)][0].slice(0, 60)); await p.keyboard.press('Escape');
  await p.click('#raten'); await rest(p, 'sterren geven'); await p.click('#rclose');
  for (const [k, n] of [['#kastknop', 'filmkast']]) { await p.click(k); await p.waitForSelector('#kast canvas'); await p.waitForTimeout(700); await rest(p, 'de ' + n); await foto(p, n); for (const m of ['fav', 'stars', '']) { await p.selectOption('#kast .kt div:first-child select', m); await rest(p, n + ' ' + m); assert(!(await p.evaluate(() => (document.querySelector('#kast').plan?.() || []).map((x) => x.genre).join())).match(/Nederlands|Overig|Komedie|Favorieten|sterren/)); } await p.click('#kast .kt button >> nth=0'); }
  await p.click('#list [data-v=series]'); await p.waitForSelector('#srows li'); await rest(p, 'series in de videotheek'); await foto(p, 'series'); for (const t of ['done', 'watch', 'no', 'busy']) { await p.click(`[data-sp=${t}]`); await rest(p, 'series ' + t); }
  await p.click('#srows .open'); await p.waitForFunction(() => !/Loading/.test(document.querySelector('#sinfo').textContent)); await rest(p, 'een serie'); await foto(p, 'serie'); await p.click('#sdclose');
  await p.click('#sraten'); await rest(p, 'sterren bij series'); await p.click('#srclose');
  await p.click('#skastknop'); await p.waitForSelector('#kast canvas'); await p.waitForTimeout(700); await rest(p, 'de seriekast'); await foto(p, 'seriekast'); await p.click('#kast .kt button >> nth=0');
  await p.click('#ser'); await p.waitForSelector('#sstage .card'); await rest(p, 'series swipen'); await p.click('#sfilter'); await rest(p, 'filter bij series'); await p.click('#fclose'); await p.click('#sacts [data-a=seen]'); await p.waitForSelector('#sprog:not([hidden])'); await rest(p, 'hoe ver'); await p.waitForTimeout(700); await p.click('#sgo');
  await p.click('#pal'); await rest(p, 'vrienden'); await foto(p, 'vrienden'); await p.click('#acc'); await p.waitForTimeout(300); await rest(p, 'instellingen'); await foto(p, 'instellingen');
  await p.click('#haal'); for (let i = 0; i < 5; i++) { await p.click(`#import .chips button >> nth=${i}`); await rest(p, 'importeren ' + i); } await p.click('#mclose');
  await p.click('#lead'); await rest(p, 'letterboxd');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-x=seen]')]); assert.equal(dl.suggestedFilename(), 'watched.csv'); assert.match(fs.readFileSync(await dl.path(), 'utf8'), new RegExp(`${nl.id},"?Black Book"?,2006`)); await rest(p, 'na het downloaden');
  assert.deepEqual(fouten, []); console.log('engels ok', Object.keys(D).length, 'teksten'); process.exit(0);
})().catch((e) => { console.log('FOUT', e.message.slice(0, 1500), (e.stack.match(/engels\.js:\d+:\d+/) || [])[0]); process.exit(1); });
