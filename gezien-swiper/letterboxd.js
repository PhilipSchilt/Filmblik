// Letterboxd heeft geen openbare API. We doen dezelfde verzoeken als de knoppen op de site,
// vanuit een Letterboxd-tab, met de sessie waarin je daar al bent ingelogd.
const LB = 'https://letterboxd.com';
let own = null;

async function tab() {
  const open = (await chrome.tabs.query({ url: LB + '/*' })).find((t) => !t.discarded && t.status === 'complete');
  if (open) return open.id;
  if (own != null && !(await chrome.tabs.get(own).catch(() => null))) own = null;
  if (own == null) own = (await chrome.tabs.create({ url: LB + '/', active: false })).id;
  for (let i = 0; i < 100; i++) {
    const t = await chrome.tabs.get(own);
    if (t.status === 'complete') return own;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Letterboxd laadt niet.');
}

async function run(func, args = []) {
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: await tab() }, func, args });
    return r?.result || { ok: false, code: 'network', error: 'Geen antwoord van de Letterboxd-tab.' };
  } catch (e) {
    // Bijvoorbeeld een foutpagina na een verbroken verbinding: volgende keer een verse tab.
    console.warn(e.message);
    if (own != null) { chrome.tabs.remove(own).catch(() => {}); own = null; }
    return { ok: false, code: 'network', error: 'Letterboxd is niet bereikbaar.' };
  }
}

export const write = (tmdbId, op) => run(pageWrite, [tmdbId, op]);
export const fetchExport = () => run(pageExport);

// De functies hieronder draaien ín de Letterboxd-tab en kunnen niets van buiten gebruiken.
async function pageWrite(tmdbId, op) {
  const fail = (code, error) => ({ ok: false, code, error });
  const status = (s) =>
    s === 401 ? fail('auth', 'Je bent niet ingelogd op Letterboxd.')
    : s === 404 ? fail('notfound', 'Niet gevonden op Letterboxd.')
    : s === 403 || s === 429 || s >= 500 ? fail('blocked', `Letterboxd houdt verzoeken tegen (${s}).`)
    : fail('rejected', `Letterboxd gaf fout ${s}.`);
  const opt = () => ({ credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(30000) });
  try {
    const page = await fetch(`/tmdb/${tmdbId}/`, opt());
    if (!page.ok) return status(page.status);
    const html = await page.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const slug = (new URL(page.url).pathname.match(/^\/film\/([^/]+)/) || [])[1];
    if (!slug) return fail('notfound', 'Niet gevonden op Letterboxd.');
    const tid = doc.body.dataset.tmdbId;
    if (tid && +tid !== tmdbId) return fail('notfound', 'Letterboxd koppelt dit aan een andere film.');
    const login = [...html.matchAll(/\bloggedIn\s*[:=]\s*(true|false)/g)].pop();
    if (login?.[1] === 'false') return fail('auth', 'Je bent niet ingelogd op Letterboxd.');

    let ident = {};
    try { ident = JSON.parse(doc.querySelector('meta[name="production:identifier"]')?.content || '{}'); } catch {}
    const num = (String(ident.uid || '').match(/film:(\d+)/) || html.match(/data-film-id="(\d+)"/) || html.match(/film:(\d+)/) || [])[1];
    const csrf = (html.match(/supermodelCSRF\s*=\s*['"]([^'"]+)/) || [])[1]
      || decodeURIComponent((document.cookie.match(/com\.xk72\.webparts\.csrf=([^;]+)/) || [])[1] || '')
      || doc.querySelector('input[name="__csrf"]')?.value;
    if (!csrf) return fail('auth', 'Geen Letterboxd-sessie gevonden. Log opnieuw in.');

    const form = (url, body = {}) => url && fetch(url, { ...opt(), method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' },
      body: new URLSearchParams({ ...body, __csrf: csrf }).toString() });
    const api = (on) => ident.lid && fetch(`/api/v0/me/watchlist/${ident.lid}`, { ...opt(), method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-TOKEN': csrf }, body: JSON.stringify({ inWatchlist: on }) });
    const watch = num && `/s/film:${num}/watch/`;
    // Per actie een reserveroute, voor als Letterboxd de eerste heeft weggehaald.
    const routes = {
      seen: [() => form(watch, { watched: 'true' }), () => form(`/film/${slug}/mark-as-watched/`)],
      unseen: [() => form(watch, { watched: 'false' }), () => form(`/film/${slug}/mark-as-not-watched/`)],
      watch: [() => form(`/film/${slug}/add-to-watchlist/`), () => api(true)],
      unwatch: [() => form(`/film/${slug}/remove-from-watchlist/`), () => api(false)],
    }[op];

    let last = fail('rejected', 'Letterboxd is veranderd; deze actie werkt niet meer.');
    for (const route of routes) {
      const r = await route();
      if (!r) continue;
      if (/\/sign-in/.test(r.url)) return fail('auth', 'Je bent niet ingelogd op Letterboxd.');
      if (r.status === 404 || r.status === 405) continue;
      if (!r.ok) return status(r.status);
      const text = await r.text();
      let json = null;
      try { json = JSON.parse(text); } catch {}
      if (json?.result === false) return fail('rejected', [].concat(json.messages || []).join(' ').replace(/<[^>]+>/g, '') || 'Letterboxd weigerde dit.');
      if (!json && /<html/i.test(text)) { last = fail('rejected', 'Onverwacht antwoord van Letterboxd.'); continue; }
      return { ok: true };
    }
    return last;
  } catch (e) {
    return fail('network', 'Letterboxd is niet bereikbaar.');
  }
}

async function pageExport() {
  try {
    const r = await fetch('/data/export/', { credentials: 'include', cache: 'no-store' });
    const b = new Uint8Array(await r.arrayBuffer());
    if (!r.ok || b[0] !== 0x50 || b[1] !== 0x4b) {
      return { ok: false, code: 'auth', error: 'Ophalen lukte niet. Log in op letterboxd.com en probeer het opnieuw, of kies de zip zelf.' };
    }
    let s = '';
    for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
    return { ok: true, base64: btoa(s) };
  } catch {
    return { ok: false, code: 'network', error: 'Letterboxd is niet bereikbaar.' };
  }
}
