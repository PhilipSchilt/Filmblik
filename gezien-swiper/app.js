import { PRIOR, TitleIndex, buildProfile, features, probability, learn, norm } from './model.js';
import { Tmdb, readExport, csv } from './data.js';
import * as lb from './letterboxd.js';

const $ = (s) => document.querySelector(s);
const DAY = 864e5, PAGES = 150, UNDO_MS = 4000;
const LABEL = { seen: 'Gezien', watch: 'Watchlist', no: 'Niet gezien', skip: 'Weet niet' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Opslag ----------
const S = { key: '', lists: null, films: {}, details: {}, resolved: {}, decisions: {}, queue: [], weights: { ...PRIOR }, pages: 0 };
Object.assign(S, await chrome.storage.local.get(Object.keys(S)));
const dirty = new Set();
let timer;
const flush = () => {
  clearTimeout(timer); timer = null;
  const o = Object.fromEntries([...dirty].map((k) => [k, S[k]]));
  dirty.clear();
  return chrome.storage.local.set(o);
};
function save(...keys) {
  keys.forEach((k) => dirty.add(k));
  // Swipes meteen bewaren; de grote filmcache mag wachten.
  if (keys.includes('decisions') || keys.includes('queue')) flush();
  else timer ??= setTimeout(flush, 3000);
}

// ---------- Kandidaten ----------
let tmdb, watched, watchlist, profile, stale = true, deck = [], history = [], running = false;

const byId = (id) => S.films[id];
const addFilms = (list) => { for (const f of list) if (f.y && !S.films[f.id]) S.films[f.id] = f; };

function reindex() {
  watched = new TitleIndex(S.lists.watched);
  watchlist = new TitleIndex(S.lists.watchlist);
  stale = true;
}

function seenFilms() {
  const ids = new Set(Object.values(S.resolved).filter(Boolean));
  for (const f of Object.values(S.films)) {
    const a = S.decisions[f.id]?.a;
    if (a === 'seen' || (!a && watched.has(f))) ids.add(f.id);
  }
  return [...ids].map(byId).filter(Boolean);
}

let onLetterboxd = new Set(); // al gezien of op de watchlist volgens de export
function refreshProfile() {
  const seen = seenFilms();
  onLetterboxd = new Set(seen.map((f) => f.id));
  for (const f of Object.values(S.films)) if (watchlist.has(f)) onLetterboxd.add(f.id);
  const not = Object.values(S.decisions).filter((d) => d.a === 'no').map((d) => byId(d.id)).filter(Boolean);
  profile = buildProfile(Object.values(S.films), seen, not, S.details);
  stale = false;
  return seen;
}

function available(f) {
  const d = S.decisions[f.id];
  if (d && !(d.a === 'skip' && Date.now() - d.t > 30 * DAY)) return false;
  return !onLetterboxd.has(f.id) && !deck.some((x) => x.id === f.id);
}

const chance = (f) => probability(features(f, profile, S.details[f.id]), S.weights);

function ranked(n) {
  if (stale) refreshProfile();
  return Object.values(S.films).filter(available).map((f) => [chance(f), f]).sort((a, b) => b[0] - a[0]).slice(0, n).map((x) => x[1]);
}

async function loadDetails(id) {
  if (S.details[id]) return;
  const { films, ...d } = await tmdb.details(id);
  addFilms(films);
  S.details[id] = d;
  stale = true;
  save('details', 'films');
}

// Van de kansrijkste films ook reeks, cast en regie ophalen: dat verfijnt de volgorde.
function lookAhead() {
  for (const f of ranked(25)) {
    if (f.img) new Image().src = poster(f);
    loadDetails(f.id).catch(() => {});
  }
}

async function pool(items, n, fn) {
  const it = items[Symbol.iterator]();
  await Promise.all(Array.from({ length: n }, async () => {
    for (let x = it.next(); !x.done; x = it.next()) await fn(x.value).catch((e) => console.warn(e.message));
  }));
}

async function loadPages(to) {
  while (S.pages < to) {
    const from = S.pages + 1, last = Math.min(to, S.pages + 6);
    const got = await Promise.all(Array.from({ length: last - from + 1 }, (_, i) => tmdb.discover(from + i)));
    got.forEach(addFilms);
    S.pages = last;
    stale = true;
    save('films', 'pages');
  }
}

async function background() {
  await loadPages(PAGES).catch((e) => console.warn(e.message));
  // Nederlandse films hebben wereldwijd weinig stemmen en zouden anders nooit langskomen.
  await pool([1, 2, 3, 4, 5, 6], 2, async (p) => { addFilms(await tmdb.discover(p, { with_original_language: 'nl' })); stale = true; save('films'); });
  // Films uit je export die nog niet aan TMDB gekoppeld zijn, opzoeken.
  const known = new TitleIndex(Object.values(S.films).flatMap((f) => [[f.t, f.y], ...(f.o ? [[f.o, f.y]] : [])]));
  const missing = S.lists.watched.filter(([t, y]) => !((t + '|' + y) in S.resolved) && !known.has({ t, y }));
  await pool(missing, 3, async ([t, y]) => {
    const r = await tmdb.search(t, y);
    const hit = r.find((f) => norm(f.t) === norm(t) || norm(f.o) === norm(t)) || r[0];
    if (hit) addFilms([hit]);
    S.resolved[t + '|' + y] = hit?.id || 0;
    stale = true;
    save('resolved', 'films');
  });
  const seen = refreshProfile().filter((f) => !S.details[f.id]).sort((a, b) => b.v - a.v);
  await pool(seen, 3, (f) => loadDetails(f.id));
  lookAhead();
}

// ---------- Kaarten ----------
const poster = (f) => 'https://image.tmdb.org/t/p/w500' + f.img;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function card(f, back) {
  const c = el('div', 'card' + (back ? ' back' : ''));
  const none = () => c.prepend(el('div', 'none', f.t));
  if (f.img) {
    const i = el('img');
    i.alt = 'Poster van ' + f.t; i.src = poster(f); i.draggable = false;
    i.onerror = () => { i.remove(); none(); };
    c.append(i);
  } else none();
  if (!back) {
    for (const a in LABEL) c.append(el('div', 'stamp ' + a, LABEL[a]));
    drag(c);
  }
  return c;
}

function draw() {
  while (deck.length < 2) {
    const [f] = ranked(1);
    if (!f) break;
    deck.push(f);
  }
  const [f, next] = deck, stage = $('#stage');
  stage.querySelectorAll('.card:not(.fly),.empty').forEach((n) => n.remove());
  if (next) stage.prepend(card(next, true));
  if (f) {
    const top = card(f);
    const flying = stage.querySelector('.fly');
    flying ? flying.before(top) : stage.append(top);
    $('#title').textContent = f.t;
    if (stale) refreshProfile();
    $('#meta').textContent = `${f.y} · ${Math.round(chance(f) * 100)}% kans dat je deze zag`;
  } else {
    stage.append(el('div', 'empty', 'Even geen films meer. Er wordt nog bijgeladen.'));
    $('#title').textContent = $('#meta').textContent = '';
  }
  $('#undo').disabled = !history.length;
  document.querySelectorAll('[data-act]').forEach((b) => (b.disabled = !f));
}

const direction = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'seen' : 'no') : dy < 0 ? 'watch' : 'skip');

function drag(c) {
  let x, y, dx = 0, dy = 0, t0;
  c.onpointerdown = (e) => {
    if (e.button || c.classList.contains('fly')) return;
    x = e.clientX; y = e.clientY; t0 = e.timeStamp; dx = dy = 0;
    c.setPointerCapture(e.pointerId);
    c.classList.remove('home');
  };
  c.onpointermove = (e) => {
    if (x == null) return;
    dx = e.clientX - x; dy = e.clientY - y;
    c.style.transform = `translate(${dx}px,${dy}px) rotate(${dx / 22}deg)`;
    const dir = direction(dx, dy), n = Math.max(Math.abs(dx), Math.abs(dy));
    c.querySelectorAll('.stamp').forEach((s) => (s.style.opacity = s.classList.contains(dir) ? Math.min(1, n / 100) : 0));
  };
  const end = (e) => {
    if (x == null) return;
    x = null;
    const n = Math.max(Math.abs(dx), Math.abs(dy)), quick = n > 40 && n / (e.timeStamp - t0) > 0.6;
    if (e.type === 'pointerup' && (n > 100 || quick)) return act(direction(dx, dy));
    c.classList.add('home');
    c.style.transform = '';
    c.querySelectorAll('.stamp').forEach((s) => (s.style.opacity = 0));
  };
  c.onpointerup = c.onpointercancel = end;
}

function act(a) {
  const f = deck[0];
  if (!f || $('#play').hidden) return;
  const c = $('#stage .card:not(.back):not(.fly)');
  const [dx, dy] = { seen: [1, 0], no: [-1, 0], watch: [0, -1], skip: [0, 1] }[a];
  c.querySelector('.stamp.' + a).style.opacity = 1;
  c.classList.remove('home');
  c.classList.add('fly');
  void c.offsetWidth;
  c.style.transform = `translate(${dx * innerWidth}px,${dy * innerHeight}px) rotate(${dx * 20}deg)`;
  c.style.opacity = 0;
  setTimeout(() => c.remove(), 300);

  if (stale) refreshProfile();
  history.push({ f, weights: S.weights });
  // Watchlist betekent ook: niet gezien. 'Weet niet' leert ons niets.
  if (a !== 'skip') S.weights = learn(features(f, profile, S.details[f.id]), S.weights, a === 'seen' ? 1 : 0);
  S.decisions[f.id] = { id: f.id, a, t: Date.now(), s: a === 'seen' || a === 'watch' ? 'queued' : '' };
  if (S.decisions[f.id].s) S.queue.push({ id: f.id, op: a, t: Date.now() });
  save('decisions', 'queue', 'weights');
  stale = true;
  deck.shift();
  draw(); status();
  setTimeout(lookAhead, 320);
}

function undo() {
  const h = history.pop();
  if (!h) return;
  const d = S.decisions[h.f.id];
  delete S.decisions[h.f.id];
  S.weights = h.weights;
  if (d?.s) {
    const i = S.queue.findIndex((q) => q.id === d.id && q !== busy);
    if (i >= 0) S.queue.splice(i, 1);
    // Staat het al op Letterboxd (of is het onderweg), dan daar ook terugdraaien.
    else if (d.s !== 'failed') S.queue.push({ id: d.id, op: 'un' + d.a, t: Date.now() });
  }
  save('decisions', 'queue', 'weights');
  stale = true;
  deck = [h.f, ...deck].slice(0, 2);
  draw(); status();
}

// ---------- Synchroniseren ----------
let busy = null, paused = null, resumeAt = 0, strikes = 0;

async function syncLoop() {
  for (;;) {
    await sleep(400);
    if (paused && !(resumeAt && Date.now() > resumeAt)) continue;
    const q = S.queue[0];
    if (!q || Date.now() - q.t < UNDO_MS) continue;
    busy = q;
    const r = await lb.write(q.id, q.op);
    busy = null;
    const d = S.decisions[q.id], mine = d?.a === q.op;
    if (r.ok || r.code === 'notfound' || r.code === 'rejected') {
      S.queue.splice(S.queue.indexOf(q), 1);
      if (mine) Object.assign(d, r.ok ? { s: 'done' } : { s: 'failed', e: r.error });
      paused = null; strikes = 0;
      save('queue', 'decisions');
    } else {
      // Niet ingelogd: wachten op jou. Geblokkeerd of offline: steeds langer wachten.
      paused = r;
      resumeAt = r.code === 'auth' ? 0 : Date.now() + Math.min(15 * 60e3, 30e3 * 2 ** strikes++);
    }
    status();
    // Rustig aan, zodat het Letterboxd niet overbelast.
    await sleep(1200 + Math.random() * 800);
  }
}

function status() {
  const n = S.queue.length, bad = Object.values(S.decisions).filter((d) => d.s === 'failed').length, p = $('#sync');
  p.hidden = !running;
  p.classList.toggle('bad', !!paused || bad > 0);
  p.textContent = paused ? `Gepauzeerd, ${n} in wachtrij` : n ? `${n} naar Letterboxd…` : bad ? `${bad} niet gelukt` : 'Bijgewerkt';
  $('#banner').hidden = !paused;
  if (paused) $('#banner span').textContent = paused.error + (resumeAt ? ' Ik probeer het zo vanzelf opnieuw.' : ' Je swipes blijven bewaard.');
  if (!$('#panel').hidden) overview();
}

// ---------- Overzicht ----------
function overview() {
  const all = Object.values(S.decisions), c = (a) => all.filter((d) => d.a === a).length;
  $('#stats').textContent = `${S.lists.watched.length} films uit je Letterboxd. Geswiped: ${c('seen')} gezien, ${c('watch')} watchlist, ${c('no')} niet gezien.`;
  $('#recent').replaceChildren(...all.sort((a, b) => b.t - a.t).slice(0, 60).map((d) => {
    const li = el('li'), f = byId(d.id);
    const s = { queued: ', in wachtrij', done: ', op Letterboxd', failed: ': ' + d.e }[d.s] || '';
    li.append(el('span', '', f ? `${f.t} (${f.y})` : d.id), el('span', d.s === 'failed' ? 'bad' : '', LABEL[d.a] + s));
    return li;
  }));
}

function download(a) {
  const rows = Object.values(S.decisions).filter((d) => d.a === a).map((d) => [d.id, byId(d.id).t, byId(d.id).y]);
  const u = URL.createObjectURL(new Blob([csv([['tmdbID', 'Title', 'Year'], ...rows])], { type: 'text/csv' }));
  Object.assign(el('a'), { href: u, download: a === 'seen' ? 'gezien.csv' : 'watchlist.csv' }).click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}

// ---------- Opstarten ----------
const say = (t) => ($('#msg').textContent = t);

function setup() {
  $('#play').hidden = $('#panel').hidden = true;
  $('#setup').hidden = false;
  $('#menu').hidden = !running;
  $('#back').hidden = !running;
  $('#keyform').hidden = !!S.key;
  $('#importstep').hidden = !S.key;
}

async function start() {
  if (!S.key || !S.lists) return setup();
  tmdb = new Tmdb(S.key);
  reindex();
  setup();
  $('#importstep').hidden = true;
  say('Populaire films laden…');
  try { await loadPages(12); } catch (e) {
    say(e.message + ' Controleer je sleutel of verbinding.');
    $('#keyform').hidden = false;
    return;
  }
  say('');
  $('#setup').hidden = true;
  $('#play').hidden = $('#menu').hidden = false;
  deck = [];
  draw(); lookAhead();
  if (!running) { running = true; syncLoop(); }
  status();
  background().then(() => { if (!deck.length) draw(); });
}

async function importBytes(bytes) {
  S.lists = await readExport(bytes);
  save('lists');
  await flush();
  start();
}

$('#keyform').onsubmit = async (e) => {
  e.preventDefault();
  say('Sleutel controleren…');
  try {
    await new Tmdb($('#key').value).get('/configuration');
    S.key = $('#key').value.trim();
    save('key'); say(''); start();
  } catch (err) { say(err.message); }
};
$('#import').onclick = async () => {
  $('#import').disabled = true;
  say('Je films ophalen bij Letterboxd…');
  try {
    const r = await lb.fetchExport();
    if (!r.ok) throw new Error(r.error);
    await importBytes(Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0)));
  } catch (e) { say(e.message); }
  $('#import').disabled = false;
};
$('#zip').onchange = async (e) => {
  try { await importBytes(new Uint8Array(await e.target.files[0].arrayBuffer())); } catch (err) { say(err.message); }
  e.target.value = '';
};
$('#menu').onclick = $('#sync').onclick = () => {
  $('#panel').hidden = !$('#panel').hidden;
  $('#menu').setAttribute('aria-expanded', String(!$('#panel').hidden));
  if (!$('#panel').hidden) overview();
};
$('#refresh').onclick = setup;
$('#back').onclick = () => { $('#setup').hidden = true; $('#play').hidden = false; };
$('#rekey').onclick = () => { setup(); $('#keyform').hidden = false; $('#importstep').hidden = true; };
$('#csvseen').onclick = () => download('seen');
$('#csvwatch').onclick = () => download('watch');
$('#undo').onclick = undo;
$('#banner').onclick = (e) => {
  const a = e.target.dataset.do;
  if (a === 'login') chrome.tabs.create({ url: 'https://letterboxd.com/sign-in/' });
  if (a === 'retry') { paused = null; strikes = 0; status(); }
};
document.querySelectorAll('[data-act]').forEach((b) => (b.onclick = () => act(b.dataset.act)));
addEventListener('keydown', (e) => {
  if (e.target.matches('input') || e.repeat || e.metaKey || e.ctrlKey || $('#play').hidden) return;
  const a = { ArrowRight: 'seen', ArrowLeft: 'no', ArrowUp: 'watch', ArrowDown: 'skip' }[e.key];
  if (a) { e.preventDefault(); act(a); } else if (e.key.toLowerCase() === 'z') undo();
});
addEventListener('pagehide', flush);
start();
