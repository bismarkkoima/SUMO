/* The dot-matrix display: a 160x76 frame buffer, a pixel font, and textbook layout. */
const Screen = (() => {
  const W = 160, H = 76, buf = new Uint8Array(W * H), glow = new Float32Array(W * H);
  // 5x7 font for ASCII 32-126, five column bytes each
  const hex = '0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649564050 0008070300 001C224100 0041221C00 2A1C7F1C2A 08083E0808 0000B07000 0808080808 0000606000 2010080402 ' +
    '3E4141413E 00427F4000 4261514946 2141454B31 1814127F10 2745454539 3C4A494930 0171090503 3649494936 064949291E 0000140000 0040340000 0008142241 1414141414 0041221408 0201590906 3E415D594E ' +
    '7C1211127C 7F49494936 3E41414122 7F4141413E 7F49494941 7F09090901 3E41415173 7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F021C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E 7F09192946 2649494932 01017F0101 3F4040403F 1F2040201F 3F4038403F 6314081463 0304780403 6151494543 ' +
    '007F414100 0204081020 0041417F00 0402010204 4040404040 0003070800 2054545478 7F48444438 3844444420 384444487F 3854545418 087E090102 085454543C 7F08040478 00447D4000 2040443D00 7F10284400 00417F4000 7C04180478 7C08040478 3844444438 7C14141408 081414187C 7C08040408 4854545420 043F444020 3C4040207C 1C2040201C 3C4030403C 4428102844 0C5050503C 4464544C44 0008364100 00007F0000 0041360800 0201020402';
  const F = {};
  hex.split(' ').forEach((h, i) => F[String.fromCharCode(32 + i)] = [0, 2, 4, 6, 8].map(j => parseInt(h.substr(j, 2), 16)));
  const G = { // drawn as seven rows
    'π': '..... ##### .#.#. .#.#. .#.#. .#.## .....', '×': '..... #...# .#.#. ..#.. .#.#. #...# .....', '÷': '..... ..#.. ..... ##### ..... ..#.. .....',
    '−': '..... ..... ..... ##### ..... ..... .....', '-': '..... ..... ..... .###. ..... ..... .....', '°': '.##.. #..#. .##.. ..... ..... ..... .....',
    'θ': '.##.. #..#. #..#. ####. #..#. #..#. .##..', 'Σ': '##### .#... ..#.. ...#. ..#.. .#... #####', '√': '..### ..#.. ..#.. ..#.. #.#.. .##.. ..#..',
    'σ': '..... ..... .#### #..#. #..#. #..#. .##..', 'ħ': '.#... ###.. .#... .###. .#..# .#..# .#..#', 'ε': '..... ..... .###. #.... .##.. #.... .###.',
    'μ': '..... ..... #..#. #..#. #..#. ###.# #....', '²': '.##.. #..#. ..#.. .#... ####. ..... .....', '³': '###.. ..#.. .##.. ..#.. ###.. ..... .....', '⁻': '..... ..... ###.. ..... ..... ..... .....', '¹': '.#... ##... .#... .#... ###.. ..... .....',
    '▸': '..... .#... .##.. .###. .##.. .#... .....', '▲': '..... ..... ..#.. .###. ##### ..... .....', '▼': '..... ..... ##### .###. ..#.. ..... .....', '◀': '...#. ..##. .###. ####. .###. ..##. ...#.', '▶': '.#... .##.. .###. .#### .###. .##.. .#...',
    'x': '..... ..... ##.## ..#.. ..#.. ..#.. ##.##', 'y': '..... ..... #...# #...# .#### ....# .###.', '∫': '...## ..#.. ..#.. ..#.. ..#.. ..#.. ##...', '□': '..... ##### #...# #...# #...# ##### .....', '≥': '.#... ..#.. ...#. ..#.. .#... ..... ####.', '≤': '...#. ..#.. .#... ..#.. ...#. ..... .####'
  };
  for (const k in G) { const r = G[k].split(' '); F[k] = [0, 1, 2, 3, 4].map(c => r.reduce((b, row, y) => b | (row[c] === '#') << y, 0)); }
  const MINI = { 0: 75557, 1: 26227, 2: 71747, 3: 71717, 4: 55711, 5: 74717, 6: 74757, 7: 71122, 8: 75757, 9: 75717, A: 25755, B: 65656, C: 34443, D: 65556, E: 74647, F: 74644, '×': '05250', '-': '00700' };
  const TALL = /[A-Za-z0-9()|∫√θħ!?/%#]/; // these get stretched from 7 to 9 dots high

  let clip = [0, 0, W, H], ink = true, dry = false;
  const px = (x, y, v = 1) => { if (!dry && x >= clip[0] && x < clip[2] && y >= clip[1] && y < clip[3]) buf[y * W + x] = ink ? v : 0; };
  const rect = (x, y, w, h, v = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, v); };
  const line = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) px(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)); };
  const invert = (x, y, w, h) => { for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) buf[j * W + i] ^= 1; };
  // glyph centred on row y (its axis)
  function glyph(ch, x, y, big, k = 1) {
    const g = F[ch] || F['?'], tall = big && TALL.test(ch);
    const map = tall ? [0, 1, 1, 2, 3, 4, 5, 5, 6] : [0, 1, 2, 3, 4, 5, 6], top = y - (map.length >> 1) * k;
    for (let c = 0; c < 5; c++) map.forEach((r, j) => { if (g[c] >> r & 1) k === 1 ? px(x + c, top + j) : rect(x + c * k, top + j * k, k, k); });
  }
  const text = (s, x, y, big, k = 1) => { for (const ch of String(s)) { glyph(ch, x, y, big, k); x += 6 * k; } return x; };
  const mini = (s, x, y) => { for (const ch of String(s)) { const m = String(MINI[ch] || 0).padStart(5, '0'); for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (+m[r] >> (2 - c) & 1) px(x + c, y + r); x += 4; } return x; };

  const SHOW = { ' mod ': ' mod ', 'asin(': 'sin⁻¹(', 'acos(': 'cos⁻¹(', 'atan(': 'tan⁻¹(', 'asinh(': 'sinh⁻¹(', 'acosh(': 'cosh⁻¹(', 'atanh(': 'tanh⁻¹(' };
  const name = t => SHOW[t] || (/^[@#>]/.test(t) && t.length > 1 ? (t === '@X' ? 'x' : t === '@Y' ? 'y' : t.slice(1)) : t);

  let ed = null, cur = null; // the editor being drawn, and where its cursor landed
  // Lay a row out into a box: w, up and dn (dots above and below the axis), d(x, y) draws it
  function lay(row, lv = 0) {
    const big = lv < 2, base = big ? 4 : 3, items = [];
    let w = 0, up = base, dn = base, prev = { up: base, dn: base };
    if (!row.length) items.push([0, { w: 6, up: base, dn: base, d: (x, y) => { if (!ed || ed.root !== row) glyph('□', x, y); } }]), w = 6;
    row.forEach(n => {
      let b;
      if (n === 'E') b = { w: 12, up: base, dn: base, d: (x, y) => mini('×10', x, y + base - 4) };
      else if (typeof n === 'string') { const s = [...name(n)]; b = { w: s.length * 6, up: base, dn: base, d: (x, y) => text(s.join(''), x, y, big) }; }
      else b = tmpl(n, lv, prev);
      items.push([w, b]); w += b.w; up = Math.max(up, b.up); dn = Math.max(dn, b.dn); prev = b;
    });
    return {
      w, up, dn, d: (x, y) => {
        items.forEach(([dx, b]) => b.d(x + dx, y));
        if (ed && ed.row === row) { const i = ed.i, b = items[Math.min(i, items.length - 1)]; cur = { x: x + (row.length && i < items.length ? b[0] : row.length ? w : 0), y, base }; }
      }
    };
  }
  function tmpl(n, lv, prev) {
    const S = (i, up) => lay(n.s[i], Math.max(lv + 1, up || 0));
    const mid = b => b.up + b.dn + 1;
    switch (n.t) {
      case 'frac': {
        const a = S(0), b = S(1), w = Math.max(a.w, b.w) + 3;
        return { w: w + 2, up: mid(a) + 1, dn: mid(b) + 1, d: (x, y) => { rect(x, y, w, 1); a.d(x + 2 + (w - 3 - a.w >> 1), y - 2 - a.dn); b.d(x + 2 + (w - 3 - b.w >> 1), y + 2 + b.up); } };
      }
      case 'sqrt': case 'root': {
        const c = n.t === 'sqrt' ? lay(n.s[0], lv) : lay(n.s[1], lv), k = n.t === 'root' ? S(0, 2) : null, o = k ? Math.max(0, k.w - 3) : 0;
        const top = c.up + 2, up = k ? Math.max(top, mid(k) - 1) : top;
        return { w: o + 7 + c.w + 2, up, dn: c.dn, d: (x, y) => { x += o; line(x, y + 1, x + 1, y); line(x + 1, y, x + 3, y + c.dn); line(x + 3, y + c.dn, x + 5, y - top); rect(x + 5, y - top, c.w + 3, 1); rect(x + 7 + c.w, y - top, 1, 3); c.d(x + 7, y); if (k) k.d(x - o, y - 2 - k.dn); } };
      }
      case 'pow': { const e = S(0, 2), lift = Math.max(prev.up - 2, 2); return { w: e.w, up: lift + e.up + e.dn, dn: 0, d: (x, y) => e.d(x, y - lift - e.dn) }; }
      case 'abs': { const c = lay(n.s[0], lv); return { w: c.w + 6, up: c.up + 1, dn: c.dn + 1, d: (x, y) => { rect(x + 1, y - c.up - 1, 1, mid(c) + 2); c.d(x + 4, y); rect(x + c.w + 4, y - c.up - 1, 1, mid(c) + 2); } }; }
      case 'logb': { const b = S(0, 2), c = lay(n.s[1], lv), up = Math.max(4, c.up); return { w: 18 + b.w + c.w + 12, up, dn: Math.max(c.dn, 2 + mid(b)), d: (x, y) => { text('log', x, y, true); b.d(x + 18, y + 3 + b.up); paren(x + 18 + b.w, y, c, 1); c.d(x + 24 + b.w, y); paren(x + 24 + b.w + c.w, y, c, 0); } }; }
      case 'int': {
        const lo = S(0, 2), hi = S(1, 2), f = lay(n.s[2], lv), bw = Math.max(lo.w, hi.w), up = Math.max(f.up, 4) + 3, dn = Math.max(f.dn, 4) + 3;
        return { w: 8 + bw + f.w + 14, up: up + hi.dn, dn: dn + lo.up, d: (x, y) => { rect(x + 3, y - up + 1, 1, up + dn - 1); px(x + 4, y - up); px(x + 5, y - up); px(x + 6, y - up + 1); px(x + 2, y + dn); px(x + 1, y + dn); px(x, y + dn - 1); hi.d(x + 8, y - up + hi.up); lo.d(x + 6, y + dn - lo.dn); f.d(x + 8 + bw, y); text('dx', x + 9 + bw + f.w, y, true); } };
      }
      case 'sum': case 'prod': {
        const lo = S(0, 2), hi = S(1, 2), f = lay(n.s[2], lv), bw = Math.max(12 + lo.w, hi.w, 12);
        return { w: bw + f.w + 13, up: Math.max(f.up, 6 + mid(hi)), dn: Math.max(f.dn, 6 + mid(lo)), d: (x, y) => {
          const s = x + (bw - 9 >> 1); rect(s, y - 5, 9, 1);
          if (n.t === 'sum') { rect(s, y + 5, 9, 1); line(s, y - 5, s + 4, y); line(s, y + 5, s + 4, y); px(s + 8, y - 4); px(s + 8, y + 4); } else { rect(s + 1, y - 4, 1, 10); rect(s + 7, y - 4, 1, 10); }
          hi.d(x + (bw - hi.w >> 1), y - 7 - hi.dn); text('x=', x + (bw - 12 - lo.w >> 1), y + 7 + lo.up); lo.d(x + (bw - 12 - lo.w >> 1) + 12, y + 7 + lo.up);
          paren(x + bw, y, f, 1); f.d(x + bw + 6, y); paren(x + bw + 6 + f.w, y, f, 0); } };
      }
      case 'diff': {
        const f = lay(n.s[0], lv), a = S(1, 2);
        return { w: 14 + f.w + 16 + 12 + a.w, up: Math.max(9, f.up), dn: Math.max(9, f.dn + 2, 3 + a.up + a.dn), d: (x, y) => { text('d', x + 3, y - 5); rect(x, y, 12, 1); text('dx', x, y + 5); paren(x + 13, y, f, 1); f.d(x + 19, y); const e = x + 19 + f.w; paren(e, y, f, 0); rect(e + 6, y - 6, 1, 14); text('x=', e + 8, y + 4); a.d(e + 20, y + 4); } };
      }
    }
  }
  function paren(x, y, c, left) { const t = y - c.up, h = c.up + c.dn + 1, a = left ? 1 : 3; rect(x + a, t + 2, 1, h - 4); px(x + 2, t + 1); px(x + 2, t + h - 2); px(x + (left ? 3 : 1), t); px(x + (left ? 3 : 1), t + h - 1); }

  // Draw an editor inside a window, scrolled so its cursor shows. Returns which sides overflow.
  let blink = true;
  function editor(e, x, y, w, h, focus = true) {
    ed = e; cur = null; dry = true; const b = lay(e.root); b.d(0, b.up); dry = false;
    const c = cur || { x: 0, y: b.up, base: 4 }, th = b.up + b.dn + 1;
    let sx = 0, sy = 0;
    if (b.w > w - 3) sx = Math.min(Math.max(0, c.x - Math.floor(w * .7)), b.w - w + 3);
    if (th > h) sy = Math.min(Math.max(0, c.y - (h >> 1)), th - h);
    clip = [x, y, x + w, y + h]; ed = e; b.d(x - sx, y + b.up - sy);
    if (focus && blink) rect(x + c.x - sx - (c.x ? 1 : 0), y + c.y - sy - c.base, 1, c.base * 2 + 1);
    clip = [0, 0, W, H]; ed = null;
    return [sx > 0, b.w - sx > w];
  }
  // Right-aligned answer at the bottom. Plain numbers print double size when they fit.
  function answer(row, label = '', bottom = H - 2) {
    const flat = row.every(t => typeof t === 'string' && [...name(t)].length === 1 && t !== 'E'), free = W - 4 - label.length * 6;
    if (flat && row.length * 12 <= free) { text(row.map(name).join(''), W - 1 - row.length * 12, bottom - 7, false, 2); if (label) text(label, 2, bottom - 7, true); return bottom - 15; }
    const b = lay(row), y = bottom - b.dn; clip = [label.length * 6 + 2, 0, W, H]; b.d(Math.max(label.length * 6 + 2, W - 2 - b.w), y); clip = [0, 0, W, H];
    if (label) text(label, 2, y, true);
    return y - b.up - 1;
  }
  const numRow = s => { const [m, e] = s.split('E'); return e === undefined ? [...m] : [...m, '×', '1', '0', { t: 'pow', s: [[...e]] }]; };

  // ---- glass ----
  const cv = document.getElementById('lcd'), g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion:reduce)');
  let cell = 2, grid = null, power = 1, want = 1, running = false, contrast = 1;
  function size() {
    const box = cv.parentElement, dpr = devicePixelRatio || 1, bw = box.clientWidth, bh = box.clientHeight;
    cell = Math.max(1, Math.floor(Math.min((bw - 8) * dpr / W, (bh - 6) * dpr / H)));
    cv.width = W * cell; cv.height = H * cell; cv.style.width = W * cell / dpr + 'px'; cv.style.height = H * cell / dpr + 'px';
    grid = document.createElement('canvas'); grid.width = cv.width; grid.height = cv.height;
    const c = grid.getContext('2d'), s = cell > 2 ? cell - 1 : cell; c.fillStyle = 'rgba(40,55,30,.055)';
    if (cell > 2) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) c.fillRect(x * cell, y * cell, s, s);
    wake();
  }
  function frame() {
    let busy = false; const rate = still.matches ? 1 : .38;
    if (Math.abs(want - power) > .01) { power += (want - power) * (still.matches ? 1 : .08); busy = true; } else power = want;
    for (let i = 0; i < buf.length; i++) { const d = buf[i] - glow[i]; if (d) { if (Math.abs(d) < .04) glow[i] = buf[i]; else { glow[i] += d * rate; busy = true; } } }
    g.clearRect(0, 0, cv.width, cv.height); g.drawImage(grid, 0, 0);
    const s = cell > 2 ? cell - 1 : cell, o = Math.max(1, Math.round(cell * .7));
    for (const [dx, col, a, z] of [[o, '#3d4a2e', .2, cell], [0, '#12180d', .6, cell], [0, '#12180d', .9, s]]) { // shadow on the back plate, soft bleed between dots, then the dots
      g.fillStyle = col; let last = -1;
      for (let i = 0; i < glow.length; i++) if (glow[i] > .02) { const v = Math.min(1, glow[i] * a * power * contrast); if (v !== last) g.globalAlpha = last = v; g.fillRect(i % W * cell + dx, (i / W | 0) * cell + dx, z, z); }
    }
    g.globalAlpha = 1;
    if (busy) requestAnimationFrame(frame); else running = false;
  }
  const wake = () => { if (grid && !running) { running = true; requestAnimationFrame(frame); } };
  const ro = new ResizeObserver(size); ro.observe(cv.parentElement);

  return { W, H, buf, clear: () => buf.fill(0), flush: wake, text, mini, rect, line, px, invert, glyph, lay, editor, answer, numRow, name, light: v => { want = v; wake(); }, setBlink: v => blink = v, setContrast: v => { contrast = v; wake(); } };
})();
