// Seriekast: van elke serie een boxset per seizoen. Wat je nog moet zien staat er doorzichtig bij, met een slotje. Meer afleveringen = een dikkere doos.
// Losse, lichte variant van de filmkast (kast.js): gewone planken die je naar beneden schuift, zonder 3D tot je een doos pakt.
const HIGH = 200, GAP = 14, PLANK = 252;
// Dikte in pixels: van een miniserie tot een seizoen van meer dan vijftig afleveringen.
export const thick = (n) => Math.round(Math.max(26, Math.min(130, 6 + 3 * n)));
const CSS = `
#skast{position:fixed;inset:0;z-index:9;background:#17110c;color:#f3e6d2;display:flex;flex-direction:column;user-select:none;-webkit-user-select:none}
#skast .st{flex:none;display:flex;gap:8px;padding:calc(8px + env(safe-area-inset-top)) 12px 8px}#skast .st select{margin-left:auto;min-height:44px;max-width:60%;padding:0 10px;border:0;border-radius:6px;background:#3a2618;color:#f3e6d2;font:500 15px/1.2 inherit;font-family:inherit}
#skast button{color:#f3e6d2}#skast .knop{min-height:44px;padding:0 16px;border-radius:6px;background:#3a2618;font-weight:500;font-size:15px}#skast .knop:active{background:#5a3b24}
#skast .rol{flex:1;overflow:hidden auto;overscroll-behavior:contain;outline-offset:-3px}#skast .kast{width:min(100%,960px);margin:0 auto;border:solid #0000;border-width:0 12px;background:url(hout.webp) 0 0/900px;box-shadow:inset 0 0 0 100vmax #1a0d0466;padding-bottom:calc(16px + env(safe-area-inset-bottom))}
#skast .plaat{width:min(290px,86%);margin:0 auto;padding:12px 10px 11px;border-radius:3px;text-align:center;color:#3a2609;background:linear-gradient(90deg,#8f6a2c,#e8c878 28%,#c9a04e 45%,#f0d68e 70%,#8a6528);box-shadow:0 2px 5px #0009,inset 0 1px #fff8;line-height:1.25}#skast .plaat b{display:block;font-size:22px;font-weight:600;color:#3a2609}#skast .plaat span{font-size:14px}#skast .kroon{padding:18px 0}
#skast .plank{position:relative;height:${PLANK}px;content-visibility:auto;contain-intrinsic-size:auto ${PLANK}px;background:linear-gradient(#0d0502d9,#0d050299 30%,#0d050280)}#skast .plank::after{content:"";position:absolute;left:0;right:0;bottom:0;height:26px;background:linear-gradient(#ffe6bf70,#ffe6bf1c 12%,#0000 50%,#0009),url(hout.webp) 0 40px/700px;box-shadow:0 -3px 6px #0007}
#skast .doos{position:absolute;bottom:26px;height:${HIGH}px;min-height:0;padding:0;border-radius:2px;overflow:hidden;background-color:#444;color:#fff;box-shadow:0 0 0 .5px #000a}#skast .doos:focus-visible{outline-offset:-3px;outline-color:#fff}
#skast .doos::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#000b,#fff4 7%,#fff0 18%,#0000 80%,#000a),linear-gradient(#fff4,#0000 2%,#0000 60%,#0009)}
#skast .rug{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;background:var(--t);text-shadow:0 1px 3px #000}#skast .rug b{flex:none;width:100%;padding:7px 0 6px;font-size:17px;line-height:1;font-weight:600;color:#fff;background:#0007}#skast .rug span{flex:1;min-height:0;writing-mode:vertical-rl;padding:9px 0;font-size:14px;line-height:1.15;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#skast .rug small{flex:none;width:100%;padding:5px 0;font-size:12px;line-height:1;background:#0007}
#skast .rug .lint{position:absolute;right:0;top:0;width:100%;height:5px;background:#000a}#skast .rug .lint i{display:block;height:100%;background:#00e054}
/* Nog niet gezien: een doorzichtig silhouet, zoals een personage dat je nog moet vrijspelen */
#skast .dicht{background:none!important;box-shadow:inset 0 0 0 1.5px #f3e6d280;border-radius:3px}#skast .dicht::before{background:linear-gradient(100deg,#ffffff30,#ffffff0a 30%,#ffffff1c 55%,#ffffff06)}#skast .dicht .rug{background:none;color:#f3e6d2;opacity:.72}#skast .dicht .rug b,#skast .dicht .rug small{background:none;color:inherit}#skast .slot{flex:none;width:18px;height:18px;margin:2px 0;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#skast .set.dicht{background:none!important;box-shadow:none}#skast .set.dicht::before{content:none}#skast .set.dicht .voor{background:#d8c8ae1f;box-shadow:inset 0 0 0 2px #f3e6d280}#skast .set.dicht .pic{opacity:.3;filter:grayscale(1) brightness(.6)}#skast .set.dicht .zij{background:#d8c8ae14!important;box-shadow:inset 0 0 0 1.5px #f3e6d280}#skast .voor .slot{position:absolute;left:50%;top:40%;width:72px;height:72px;margin:-36px;stroke-width:1.5}
#skast .bord{position:absolute;bottom:3px;z-index:1;padding:2px 7px;font-size:13px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:#2a1a10;color:#f0dcae;box-shadow:0 1px 2px #0009,inset 0 1px #e8c87855}
#skast .leeg{padding:28px 20px 40px;text-align:center;background:#0d0502b0;margin:0}#skast .rest{margin:14px 14px 0;padding:10px 12px;border-radius:6px;background:#17110cd9;font-size:14px;text-align:center}
#skast .hand{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;padding:20px;background:#0b0705d9;perspective:1300px}
#skast .set{position:relative;height:min(52vh,400px);aspect-ratio:2/3;transform-style:preserve-3d;transform:rotateY(24deg) rotateX(4deg);animation:pak .55s cubic-bezier(.2,.8,.3,1)}@keyframes pak{from{transform:translateY(60px) scale(.6) rotateY(88deg)}}
#skast .set>div{position:absolute;top:0;bottom:0;backface-visibility:hidden;-webkit-backface-visibility:hidden}#skast .voor{left:0;right:0;border-radius:2px;overflow:hidden;transform:translateZ(calc(var(--d)/2));background:#222}#skast .voor .pic{left:0;translate:none;width:100%;height:100%;aspect-ratio:auto}#skast .voor p{position:absolute;left:0;right:0;bottom:0;margin:0;padding:34px 14px 12px;background:linear-gradient(#0000,#000d 55%);font-size:21px;font-weight:600;line-height:1.2}#skast .voor p small{display:block;font-size:14px;font-weight:400}#skast .voor::after{content:"";position:absolute;inset:0;background:linear-gradient(108deg,#fff0 38%,#ffffff24 49%,#fff0 58%);box-shadow:inset 0 0 0 1px #fff3}
#skast .zij{left:calc(50% - var(--d)/2);width:var(--d);transform:rotateY(-90deg) translateZ(var(--h));overflow:hidden}
#skast .over{text-align:center;max-width:440px;overflow-wrap:anywhere}#skast .over p{margin:0 0 12px}#skast .over div{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
@media(prefers-reduced-motion:reduce){#skast .set{animation:none}}`;

/** x: { el, list, rec, watched, poster, small, detail, back }. list: series met minstens een gezien seizoen of aflevering. Geeft { close, esc, show, hide }. */
export async function open(x) {
  const { el } = x, root = el('section'), bar = el('div', 'st'), bye = el('button', 'knop', 'Terug'), sort = el('select'), roll = el('div', 'rol'), kast = el('div', 'kast'), stop = new AbortController();
  root.id = 'skast'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Seriekast');
  for (const [v, t] of [['title', 'Op titel'], ['new', 'Laatst bijgewerkt'], ['big', 'Meeste seizoenen'], ['stars', 'Hoogste rating'], ['fav', 'Favorieten eerst']]) sort.append(new Option(t, v));
  sort.setAttribute('aria-label', 'Volgorde in de kast'); roll.tabIndex = -1;
  bar.append(bye, sort); roll.append(kast); root.append(el('style', '', CSS), bar, roll); document.body.append(root);
  // Een tint per serie, uit de kleine poster. Lukt dat niet, dan blijft de rug donker.
  let tint = () => '#0006';
  try {
    const m = new Image(); m.src = x.sprite; await m.decode();
    const c = document.createElement('canvas'), w = 16, h = Math.max(1, x.rows); c.width = w; c.height = h;
    const q = c.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; q.drawImage(m, 0, 0, w, h);
    const d = q.getImageData(0, 0, w, h).data; tint = (i) => `rgb(${[0, 1, 2].map((k) => Math.round(d[i * 4 + k] * .55)).join(' ')} / .62)`;
  } catch {}
  // Gezien per seizoen: alles voor het seizoen waar je bent, en dat seizoen zelf tot en met je aflevering.
  const boxes = (f) => { let left = x.watched(f); return f.s.map((n, k) => { const got = Math.min(n, left); left -= got; return { f, k: k + 1, n, got, w: thick(n) }; }); }, own = (f) => boxes(f).filter((b) => b.got).length;
  const lock = () => { const t = el('template'); t.innerHTML = '<svg class="slot" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9.500" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>'; return t.content.firstChild; };
  const ORDER = { title: (a, b) => a.t.localeCompare(b.t, 'nl', { numeric: true }), new: (a, b) => x.rec(b)[1] - x.rec(a)[1], big: (a, b) => own(b) - own(a) || ORDER.title(a, b), stars: (a, b) => x.rec(b)[4] - x.rec(a)[4] || x.rec(b)[5] - x.rec(a)[5] || ORDER.title(a, b), fav: (a, b) => x.rec(b)[5] - x.rec(a)[5] || x.rec(b)[4] - x.rec(a)[4] || ORDER.title(a, b) };

  function spine(b) {
    const r = el('div', 'rug'); r.style.setProperty('--t', tint(x.at(b.f)));
    r.append(el('b', '', b.k), el('span', '', b.f.t), el('small', '', b.w > 44 ? b.n + ' afl.' : b.n));
    if (!b.got) r.querySelector('b').after(lock());
    else if (b.got < b.n) { const l = el('div', 'lint'), i = el('i'); i.style.width = `${b.got / b.n * 100}%`; l.append(i); r.prepend(l); }
    return r;
  }
  // De dozen van een serie vormen samen één afbeelding, zoals bij een echte boxset.
  function art(e, i, off, wide) {
    const z = Math.max(HIGH / 225, wide / 150);
    Object.assign(e.style, { backgroundImage: `url(${x.sprite})`, backgroundSize: `${2400 * z}px ${x.rows * 225 * z}px`, backgroundPosition: `${-(i % 16) * 150 * z - off - (150 * z - wide) / 2}px ${-Math.floor(i / 16) * 225 * z - (225 * z - HIGH) * .25}px` });
  }
  let wide = 0;
  function build() {
    const { list, open } = x.series(), W = kast.clientWidth || 300, shelves = []; wide = W;
    let row = null, at = 0;
    const fresh = () => { row = []; at = 10; shelves.push(row); };
    for (const f of [...list].sort(ORDER[sort.value])) {
      const l = boxes(f), all = l.reduce((s, b) => s + b.w, 0);
      // Past een serie niet meer op deze plank, dan begint hij op de volgende. Alleen heel lange series lopen door.
      if (!row || (at + all > W - 10 && at > 10)) fresh();
      let part = null;
      for (const b of l) { if (at + b.w > W - 10) { fresh(); part = null; } if (!part) row.push(part = { f, x: at, w: 0, l: [], more: b.k > l[0].k }); part.l.push({ ...b, x: part.w }); part.w += b.w; at += b.w; }
      at += GAP;
    }
    const total = list.reduce((n, f) => n + own(f), 0), plate = el('div', 'plaat'), crown = el('div', 'kroon');
    plate.append(el('b', '', `${total} ${total === 1 ? 'seizoen' : 'seizoenen'}`), el('span', '', `van ${list.length} ${list.length === 1 ? 'serie' : 'series'}`)); crown.append(plate);
    kast.replaceChildren(crown, ...shelves.map((parts) => {
      const s = el('div', 'plank');
      parts.forEach((p, n) => {
        const i = x.at(p.f), sign = el('div', 'bord', p.f.t + (p.more ? ', vervolg' : ''));
        for (const b of p.l) {
          const e = el('button', 'doos' + (b.got ? '' : ' dicht')); e.style.left = p.x + b.x + 'px'; e.style.width = b.w + 'px'; if (b.got) art(e, i, b.x, p.w); e.append(spine(b));
          e.setAttribute('aria-label', `${p.f.t}, seizoen ${b.k}, ${told(b)}`); e.onclick = () => take(b, e); s.append(e);
        }
        // Het bordje mag doorlopen tot de volgende serie.
        sign.style.left = p.x + 'px'; sign.style.maxWidth = (parts[n + 1] ? parts[n + 1].x - 6 : W - 8) - p.x + 'px'; sign.setAttribute('aria-hidden', 'true'); s.append(sign);
      });
      return s;
    }));
    sort.hidden = !list.length;
    if (!list.length) kast.append(el('p', 'leeg', 'Je kast is nog leeg. Kies bij een serie tot waar je hebt gekeken, dan komt die hier te staan.'));
    if (open) kast.append(el('p', 'rest', open === 1 ? 'Van 1 serie heb je nog niet gekozen hoe ver je bent. Die staat er daarom nog niet in.' : `Van ${open} series heb je nog niet gekozen hoe ver je bent. Die staan er daarom nog niet in.`));
  }
  const told = (b) => (!b.got ? `nog niet gezien, ${b.n} ${b.n === 1 ? 'aflevering' : 'afleveringen'}` : b.got < b.n ? `${b.got} van ${b.n} afleveringen gezien` : b.n === 1 ? '1 aflevering' : `${b.n} afleveringen`);

  // ---------- Een boxset in je hand ----------
  let hand = null, from = null;
  function take(b, e) {
    drop(); from = e; hand = el('div', 'hand');
    const set = el('div', 'set' + (b.got ? '' : ' dicht')), front = el('div', 'voor'), side = el('div', 'zij'), t = el('p', '', `Seizoen ${b.k}`), over = el('div', 'over'), k = el('div'), away = el('button', 'knop', 'Zet terug'), more = el('button', 'knop', 'Meer over deze serie');
    const high = Math.min(innerHeight * .52, 400), d = b.w * high / HIGH;
    set.style.setProperty('--d', d + 'px'); set.style.setProperty('--h', high / 3 + 'px');
    t.append(el('small', '', told(b))); front.append(x.poster(x.at(b.f)), ...(b.got ? [] : [lock()]), t);
    const s = spine(b); s.style.cssText += `;width:${b.w}px;height:${HIGH}px;inset:auto;left:0;top:0;transform-origin:0 0;transform:scale(${high / HIGH})`; if (b.got) side.style.background = '#222'; side.append(s);
    set.append(front, side); k.append(away);
    // Een seizoen vrijspelen: dan geldt alles tot en met dit seizoen als gezien.
    if (b.got < b.n) { const all = el('button', 'knop', 'Dit seizoen gezien'); all.onclick = () => { x.seen(b.f, b.k); drop(); const y = roll.scrollTop; build(); roll.scrollTop = y; roll.focus({ preventScroll: true }); }; k.append(all); }
    k.append(more); over.append(el('p', '', `${b.f.t}, seizoen ${b.k} van ${b.f.s.length}`), k); hand.append(set, over); root.append(hand);
    away.onclick = drop; more.onclick = () => { drop(); x.detail(x.at(b.f)); }; hand.onclick = (e) => { if (e.target === hand) drop(); };
    bar.inert = roll.inert = true; away.focus({ preventScroll: true });
  }
  function drop() { if (!hand) return; hand.remove(); hand = null; bar.inert = roll.inert = false; (from?.isConnected ? from : roll).focus({ preventScroll: true }); }
  function close() { stop.abort(); root.remove(); x.back(); }
  bye.onclick = close; sort.onchange = () => { build(); roll.scrollTop = 0; };
  addEventListener('resize', () => { if (!root.hidden && kast.clientWidth !== wide) { drop(); build(); } }, { signal: stop.signal });
  build(); bye.focus({ preventScroll: true });
  return { close, esc: () => (hand ? drop() : close()), hide() { root.hidden = true; }, show() { root.hidden = false; const y = roll.scrollTop; build(); roll.scrollTop = y; roll.focus({ preventScroll: true }); } };
}
