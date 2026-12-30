// Huiskamer: de houten boekenkast van vroeger, als vierde ontwerp voor de film- en seriekast. Wordt alleen geladen als je hem kiest.
// kast.js doet de indeling, de dozen en het bewegen; hier staat alleen hoe de kast en de kamer eruitzien. T geeft de pen en de camera van dat moment.
export const css = `
#kast{background:#17110c;color:#f3e6d2}
#kast select{border:0;background:#3a2618e6;color:#f3e6d2;font-weight:500}#kast button{border:0;background:#3a2618e6;color:#f3e6d2;font-weight:500}#kast button:active{background:#5a3b24;color:#f3e6d2}
#kast .kb{color:#f3e6d2;text-shadow:0 1px 4px #000}#kast .kb p{background:#17110cd9}
#kast .shade{background:#0b0705}#kast.uit .shade{opacity:.66}
#kast .boekje{background:linear-gradient(90deg,#cfc4ae,#efe6d3 8%,#e7dcc6);color:#2b2117}#kast .afl .ja{background:#2f7a45}
#kast .slot{stroke:#f3e6d2}#kast .dicht .nr{color:#f3e6d2}`;

const img = new Image();
/** Voor maak(): haalt de houtstructuur op, en geeft een fout als dat niet lukt. */
export async function laad() { img.src = 'hout.webp'; await img.decode(); }

export function maak(T, { BAY, WOOD, PITCH, TOP, FOOT, font }) {
  const { cam, sx, sy, wx, rect, fade } = T, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // Houtstructuur: één plaatje, met kleinere versies zodat het van ver niet gaat flikkeren.
  const RES = 1.6, warm = document.createElement('canvas'), mips = [warm];
  { warm.width = img.width; warm.height = img.height; const q = warm.getContext('2d'); q.drawImage(img, 0, 0); q.globalCompositeOperation = 'soft-light'; q.fillStyle = '#ffdca6b0'; q.fillRect(0, 0, img.width, img.height); } // één keer lichter maken, daarna gratis
  for (let k = 1; k < 6; k++) { const c = document.createElement('canvas'), q = mips[k - 1]; c.width = q.width / 2; c.height = q.height / 2; c.getContext('2d').drawImage(q, 0, 0, c.width, c.height); mips.push(c); }
  const pats = mips.map((m) => T.g.createPattern(m, 'repeat')), M = new DOMMatrix();
  function wood(x, y, w, h, seed = 0, up = false) { // maten in de wereld; up: nerf van boven naar beneden
    const { g, vw, vh } = T, s = cam.s, l = clamp(Math.floor(-Math.log2(s / RES) + .3), 0, 5), k = s / RES * 2 ** l, X = sx(x), Y = sy(y), ox = seed * 173 % 640, oy = seed * 97 % 320, p = pats[l];
    if (X > vw || Y > vh || X + w * s < 0 || Y + h * s < 0) return;
    M.a = up ? 0 : k; M.b = up ? k : 0; M.c = up ? -k : 0; M.d = up ? 0 : k; M.e = X - (up ? oy : ox) * s; M.f = Y - (up ? ox : oy) * s; p.setTransform(M);
    g.fillStyle = p; g.fillRect(X, Y, w * s + .4, h * s + .4);
  }
  function room(H) {
    const { vw, vh } = T, s = cam.s, fy = sy(H); rect('#b9a88f', 0, 0, vw, Math.min(vh, fy) + 1); if (fy > vh + 200 * s) return;
    fade(-9000, H - 150, 20000, 150, [[0, '#e6d9c4'], [.06, '#a8967e'], [.12, '#cbbba3'], [.93, '#b7a68d'], [1, '#5d4e3e']]);
    if (fy < vh) { wood(wx(0) - 5, H, vw / s + 10, (vh - fy) / s + 5, 3); rect('#28100066', 0, fy, vw, vh - fy); let y = H, h = 34; for (let r = 0; sy(y) < vh && r < 12; r++, h *= 1.4) { rect('#0007', 0, sy(y), vw, Math.max(.6, 2 * s)); y += h; } fade(-9000, H, 20000, 70, [[0, '#0007'], [1, '#0000']]); }
  }
  // Lichtbundel van een spotje: één klein plaatje dat per kolom wordt uitgerekt.
  const beam = document.createElement('canvas'); beam.width = 96; beam.height = 128;
  { const q = beam.getContext('2d'), d = q.createImageData(96, 128); for (let i = 0, y = 0; y < 128; y++) for (let x = 0; x < 96; x++, i += 4) { const v = y / 128, u = (x - 47.5) / 48; d.data[i] = 255; d.data[i + 1] = 232; d.data[i + 2] = 186; d.data[i + 3] = 160 * Math.exp(-((u / (.26 + .5 * v)) ** 2) * 1.7) * (1 - v) ** 1.5 * (1 - u * u); } q.putImageData(d, 0, 0); }
  const middle = (c) => WOOD + c * (BAY + WOOD) + BAY / 2;
  function spots(cols) { // messing spotjes boven de kroonlijst
    const { vw } = T, s = cam.s; if (sy(-20) < 0) return;
    for (let c = 0; c < cols; c++) { const x = middle(c); if (sx(x + 90) < 0 || sx(x - 90) > vw) continue; rect('#6e5120', sx(x - 4), sy(-96), 8 * s, 64 * s); fade(x - 78, -112, 156, 30, [[0, '#7d5c24'], [.3, '#f2d794'], [.6, '#b98f42'], [1, '#6e5120']]); rect('#fff3cf', sx(x - 70), sy(-83), 140 * s, 5 * s); }
  }
  // Leeg plankvak met hout en schaduw.
  function shelf(v) {
    const x = WOOD, h = PITCH - WOOD, y = h;
    wood(0, 0, WOOD, PITCH, v * 5 + 2, true); fade(0, 0, WOOD, PITCH, [[0, '#ffe0b040'], [.12, '#ffe0b018'], [.5, '#0000'], [1, '#0008']], true);
    wood(x, 0, BAY, h, v * 3 + 1); fade(x, 0, BAY, h, [[0, '#120804d0'], [.25, '#12080490'], [.65, '#1208046c'], [1, '#12080484']]);
    fade(x, 0, 16, h, [[0, '#0002'], [1, '#0009']], true); fade(x + BAY - 16, 0, 16, h, [[0, '#0007'], [1, '#0002']], true);
    wood(x, y - 15, BAY, 15, v * 5); fade(x, y - 15, BAY, 15, [[0, '#0009'], [.5, '#0005'], [1, '#ffd9a022']]);
    wood(x, y, BAY, WOOD, v * 7 + 5); fade(x, y, BAY, WOOD, [[0, '#ffe6bf80'], [.1, '#ffe6bf28'], [.45, '#0000'], [.85, '#0004'], [1, '#0009']]);
  }
  function web(x, y) { const { g } = T, s = cam.s; g.strokeStyle = '#fff2'; g.lineWidth = Math.max(.4, .7 * s); g.beginPath(); for (const [a, b] of [[95, 0], [82, 40], [40, 82], [0, 95]]) { g.moveTo(x, y); g.lineTo(x + a * s, y + b * s); } for (const k of [.4, .7, 1]) { g.moveTo(x + 90 * k * s, y); g.quadraticCurveTo(x + 58 * k * s, y + 22 * k * s, x + 56 * k * s, y + 56 * k * s); g.quadraticCurveTo(x + 22 * k * s, y + 58 * k * s, x, y + 90 * k * s); } g.stroke(); }
  function card(b, x, y) { // kaartje op de plankrand; van ver groter, zodat het leesbaar blijft
    const { g } = T, s = cam.s, z = clamp(10.5 / s, 15, 54), t = b.head === 2 ? TL`${b.name}, vervolg` : b.total ? `${b.name}  ${b.total}` : b.name; g.font = `600 ${z * s}px ${font}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    const w = g.measureText(t).width + z * .9 * s, h = z * 1.32 * s, X = sx(x + 12), Y = sy(y + WOOD / 2) - h / 2;
    rect('#0008', X + 1.5 * s, Y + 3 * s, w, h); rect(b.total ? '#efe2c6' : '#9c8b70', X, Y, w, h); rect('#fff6', X, Y, w, Math.max(.5, s)); g.fillStyle = b.total ? '#2a1a0e' : '#2f2316'; g.fillText(t, X + z * .45 * s, Y + h * .54); return 12 + w / s;
  }
  // Bordje voor franchise of regisseur, in pixels.
  const tag = (X, Y, w, h) => { const s = cam.s; rect('#0007', X + 1, Y + 2 * s, w, h); rect('#2a1a10', X, Y, w, h); rect('#e8c87855', X, Y, w, Math.max(.5, .8 * s)); };
  // De kast zelf, zonder planken: romp, kroonlijst en de koperen plaat met het aantal.
  function body(W, H, cols, text, rank) {
    const { g } = T, s = cam.s;
    // schaduw op de muur, romp van de kast
    fade(W, 10, 150, H - 10, [[0, '#000a'], [1, '#0000']], true); fade(-60, H - 14, W + 160, 60, [[0, '#000c'], [1, '#0000']]);
    for (let c = 0; c <= cols; c++) { const x = c * (BAY + WOOD); wood(x, 0, WOOD, H, c * 5 + 2, true); fade(x, 0, WOOD, H, [[0, '#ffe0b040'], [.12, '#ffe0b018'], [.5, '#0000'], [1, '#0008']], true); }
    // fries en kroonlijst
    wood(WOOD, 0, W - WOOD * 2, TOP + 18, 3); fade(WOOD, 0, W - WOOD * 2, TOP + 18, [[0, '#000a'], [.16, '#0002'], [.8, '#0000'], [.96, '#0000'], [.97, '#ffe0b030'], [1, '#0005']]);
    for (const [y, h, o, l] of [[14, 16, 8, [[0, '#0007'], [.6, '#0002'], [1, '#0009']]], [-10, 24, 20, [[0, '#0008'], [.5, '#0000'], [1, '#0007']]], [-34, 24, 36, [[0, '#ffe6bf66'], [.12, '#ffe6bf1c'], [.6, '#0000'], [1, '#0008']]]]) { wood(-o, y, W + o * 2, h, y + 90); fade(-o, y, W + o * 2, h, l); }
    // koperen plaat met het aantal
    const pw = 620, px = W / 2 - pw / 2, py = 52, ph = 146; rect('#0008', sx(px + 3), sy(py + 5), pw * s, ph * s); fade(px, py, pw, ph, [[0, '#8f6a2c'], [.28, '#e8c878'], [.45, '#c9a04e'], [.7, '#f0d68e'], [1, '#8a6528']], true); fade(px, py, pw, ph, [[0, '#fff6'], [.05, '#fff0'], [.93, '#0000'], [1, '#0007']]);
    for (const [a, b] of [[16, 16], [pw - 16, 16], [16, ph - 16], [pw - 16, ph - 16]]) { g.fillStyle = '#6b4c1c'; g.beginPath(); g.arc(sx(px + a), sy(py + b), 6 * s, 0, 7); g.fill(); g.strokeStyle = '#2f1f08'; g.lineWidth = 1.5 * s; g.beginPath(); g.moveTo(sx(px + a - 4), sy(py + b - 2)); g.lineTo(sx(px + a + 4), sy(py + b + 2)); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [o, c] of [[1.6, '#fff1c4a0'], [0, '#3a2609']]) { g.fillStyle = c; g.font = `600 ${82 * s}px ${font}`; g.fillText(text, sx(W / 2), sy(py + 58 + o)); g.font = `500 ${36 * s}px ${font}`; g.fillText(rank, sx(W / 2), sy(py + 116 + o)); }
  }
  function light(W, H, cols) { const { g, vw } = T, s = cam.s; for (let c = 0; c < cols; c++) { const x = middle(c) - BAY / 2, h = Math.min(1150, H * .6); if (sx(x) < vw && sx(x + BAY) > 0 && sy(-34 + h) > 0) g.drawImage(beam, sx(x), sy(-34), BAY * s, h * s); } }
  function foot(W, H, cols) {
    wood(-10, H - FOOT + 6, W + 20, FOOT - 6, 11); fade(-10, H - FOOT + 6, W + 20, FOOT - 6, [[0, '#ffe6bf60'], [.06, '#ffe6bf18'], [.16, '#0006'], [.22, '#0001'], [1, '#0009']]);
    spots(cols);
  }
  return { room, shelf, card, web, tag, body, light, foot };
}
