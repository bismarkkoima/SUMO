/* Keys, editing and modes. The top of `stack` is the view on the display. */
{
  const E = Engine, S = Screen, ctx = E.ctx, KEY = 'sumo-calc-v1';
  const VARS = ['A', 'B', 'C', 'D', 'E', 'F', 'X', 'Y', 'M'];
  const T = (t, ...s) => ({ t, s });
  const clone = x => JSON.parse(JSON.stringify(x));
  const newEd = (root = []) => ({ root, row: root, i: root.length });

  // id, face, shift legend, alpha legend, action, shift action, alpha action.
  // An action is a token to type, or "!command".
  const box = '<span class="fr"><b>a</b>b</span>';
  const KEYS = {
    top: [
      ['shift', 'SHIFT', '', '', '!shift'], ['alpha', 'ALPHA', '', '', '!alpha'], ['menu', 'MENU', 'SETUP', '', '!menu', '!setup'], ['on', 'ON', 'OFF', '', '!on', '!off'],
      ['calc', 'CALC', 'SOLVE', '=', '!calc', '!solve', '='], ['int', '∫dx', 'd/dx', '', '!t:int', '!t:diff'], ['inv', 'x<sup>-1</sup>', 'x!', '', '!inv', '!'], ['logb', 'log<sub>a</sub>b', 'Σ', '<i>Π</i>', '!t:logb', '!t:sum', '!t:prod']],
    fn: [
      ['frac', box, '|x|', '', '!t:frac', '!t:abs'], ['sqrt', '√x', '³√x', 'mod', '!t:sqrt', '!cbrt', ' mod '], ['sq', 'x²', 'x³', '', '!sq', '!cube'], ['pow', 'x<sup>y</sup>', '<sup>y</sup>√x', '', '!t:pow', '!t:root'], ['log', 'log', '10<sup>x</sup>', '', 'log(', '!tenx'], ['ln', 'ln', 'e<sup>x</sup>', '', 'ln(', '!ex'],
      ['neg', '(−)', 'FACT', 'A', '-', '!fact', '@A'], ['dms', '° ′ ″', 'ENG←', 'B', '!dms', '!engl', '@B'], ['hyp', 'hyp', '', 'C', '!hyp', '', '@C'], ['sin', 'sin', 'sin<sup>-1</sup>', 'D', 'sin(', 'asin(', '@D'], ['cos', 'cos', 'cos<sup>-1</sup>', 'E', 'cos(', 'acos(', '@E'], ['tan', 'tan', 'tan<sup>-1</sup>', 'F', 'tan(', 'atan(', '@F'],
      ['sto', 'STO', 'RECALL', '', '!sto', '!rcl'], ['eng', 'ENG', '', '', '!eng'], ['lp', '(', '%', '', '(', '%'], ['rp', ')', ',', 'x', ')', ',', '@X'], ['sd', 'S⇔D', '', 'y', '!sd', '', '@Y'], ['mp', 'M+', 'M−', 'M', '!m+', '!m-', '@M']],
    num: [
      ['7', '7', 'CONST', '', '7', '!const'], ['8', '8', 'CONV', '', '8', '!conv'], ['9', '9', 'RESET', '', '9', '!reset'], ['del', 'DEL', 'UNDO', '', '!del', '!undo'], ['ac', 'AC', '', '', '!ac'],
      ['4', '4', 'EQN', '', '4', '!eqn'], ['5', '5', 'TABLE', '', '5', '!table'], ['6', '6', 'BASE', '', '6', '!base'], ['mul', '×', 'nPr', 'GCD', '×', 'P', 'GCD('], ['div', '÷', 'nCr', 'LCM', '÷', 'C', 'LCM('],
      ['1', '1', 'STAT', '', '1', '!stat'], ['2', '2', 'Pol', '', '2', 'Pol('], ['3', '3', 'Rec', '', '3', 'Rec('], ['add', '+', 'Ceil', '', '+', 'Ceil('], ['sub', '−', 'Floor', '', '−', 'Floor('],
      ['0', '0', 'COPY', '', '0', '!copy'], ['dot', '.', 'Ran#', 'RanInt', '.', 'Ran#', 'RanInt('], ['exp', '×10<sup>x</sup>', 'π', 'e', 'E', 'π', 'e'], ['ans', 'Ans', 'PreAns', '', 'Ans', 'PreAns'], ['eq', '=', 'HISTORY', '', '!eq', '!hist']]
  };
  const byId = Object.fromEntries(Object.values(KEYS).flat().map(k => [k[0], k]));
  const say = { frac: 'Fraction', sqrt: 'Square root', sq: 'Square', pow: 'Power', inv: 'Reciprocal', logb: 'Log to a base', int: 'Integral', neg: 'Negative', dms: 'Degrees minutes seconds', sd: 'Switch exact and decimal', mul: 'Times', div: 'Divide', add: 'Plus', sub: 'Minus', eq: 'Equals', del: 'Delete', ac: 'All clear', exp: 'Times ten to the power', dot: 'Point', lp: 'Open bracket', rp: 'Close bracket' };
  const keyHtml = ([id, f, sh, al]) => `<div class="k"><div class="leg"><span>${sh}</span>${al ? `<i>${al}</i>` : ''}</div><button id="${/^\d$/.test(id) ? 'n' + id : id}" data-k="${id}" aria-label="${say[id] || f.replace(/<[^>]+>/g, '')}" class="${id === 'del' || id === 'ac' ? 'hot' : id === 'exp' || id === 'ans' ? 'sm' : ''}">${f}</button></div>`;
  const pad = document.getElementById('pad'), t = KEYS.top.map(keyHtml);
  pad.innerHTML = `<div class="row six" id="top">${t[0] + t[1]}<div id="dpad"><button id="up" data-k="up" aria-label="Up">▲</button><button id="left" data-k="left" aria-label="Left">◀</button><button id="right" data-k="right" aria-label="Right">▶</button><button id="down" data-k="down" aria-label="Down">▼</button></div>${t.slice(2).join('')}</div>`
    + [0, 6, 12].map(i => `<div class="row six">${KEYS.fn.slice(i, i + 6).map(keyHtml).join('')}</div>`).join('') + [0, 5, 10, 15].map(i => `<div class="row five">${KEYS.num.slice(i, i + 5).map(keyHtml).join('')}</div>`).join('');

  // ---- state ----
  const set = { exact: true, fix: null, contrast: 1, sound: false };
  let hist = [], histAt = -1, shift = false, alpha = false, sto = false, off = false, undo = [], toast = '', toastT = 0;
  const calcView = (root = []) => ({ type: 'calc', ed: newEd(root), res: null });
  let stack = [calcView()];
  const V = () => stack[stack.length - 1], push = v => { stack.push(v); }, pop = () => { if (stack.length > 1) stack.pop(); };
  const note = s => { toast = s; clearTimeout(toastT); toastT = setTimeout(() => { toast = ''; draw(); }, 1300); };

  // ---- cursor ----
  const spots = (row, out = []) => { for (let i = 0; i <= row.length; i++) { out.push([row, i]); if (row[i] && row[i].s) row[i].s.forEach(r => spots(r, out)); } return out; };
  const owner = (row, target) => { for (let i = 0; i < row.length; i++) if (row[i].s) for (let k = 0; k < row[i].s.length; k++) { if (row[i].s[k] === target) return { row, i, n: row[i], k }; const o = owner(row[i].s[k], target); if (o) return o; } return null; };
  const VERT = { frac: [0, 1], int: [1, 2, 0], sum: [1, 2, 0], prod: [1, 2, 0], root: [0, 1] };
  function step(ed, d) {
    const all = spots(ed.root), at = all.findIndex(p => p[0] === ed.row && p[1] === ed.i), n = (at + d + all.length) % all.length;
    [ed.row, ed.i] = all[n];
  }
  function vertical(ed, d) {
    for (let row = ed.row; ;) {
      const o = owner(ed.root, row); if (!o) break;
      const v = VERT[o.n.t], j = v ? v.indexOf(o.k) + d : -1;
      if (v && j >= 0 && j < v.length) { ed.row = o.n.s[v[j]]; ed.i = Math.min(ed.i, ed.row.length); return true; }
      if (o.n.t === 'pow' && d > 0) { ed.row = o.row; ed.i = o.i + 1; return true; }
      row = o.row;
    }
    const p = ed.row[ed.i - 1];
    if (d < 0 && p && p.t === 'pow') { ed.row = p.s[0]; ed.i = ed.row.length; return true; }
    return false;
  }
  function remember(ed) { const path = []; for (let r = ed.row, o; (o = owner(ed.root, r)); r = o.row) path.unshift(o.i, o.k); undo.push({ root: clone(ed.root), path, i: ed.i }); if (undo.length > 60) undo.shift(); }
  function restore(ed, u) { let r = u.root; for (let k = 0; k < u.path.length; k += 2) r = r[u.path[k]].s[u.path[k + 1]]; ed.root = u.root; ed.row = r; ed.i = u.i; }

  const count = row => row.reduce((n, t) => n + 1 + (t.s ? t.s.reduce((m, r) => m + count(r), 0) : 0), 0);
  function put(ed, ...toks) { if (count(ed.root) > 180) return note('LINE IS FULL'); remember(ed); ed.row.splice(ed.i, 0, ...toks); ed.i += toks.length; }
  const SLOTS = { frac: 2, sqrt: 1, root: 2, pow: 1, abs: 1, logb: 2, int: 3, sum: 3, prod: 3, diff: 2 };
  function template(ed, type) {
    if (count(ed.root) > 180) return note('LINE IS FULL');
    remember(ed);
    const n = T(type, ...Array.from({ length: SLOTS[type] }, () => []));
    if (type === 'frac') { // swallow the term just typed as the numerator
      let j = ed.i;
      while (j > 0) {
        const t = ed.row[j - 1];
        if (t === ')') { let d = 0, k = j - 1; for (; k >= 0; k--) { const u = ed.row[k]; if (u === ')') d++; else if (typeof u === 'string' && u.endsWith('(') && --d === 0) break; } if (k < 0) break; j = k; }
        else if (typeof t === 'object' || E.isDigit(t) || E.POST(t) || /^(E|π|e|Ans|PreAns|Ran#|[@#].+)$/.test(t)) j--;
        else break;
      }
      n.s[0].push(...ed.row.splice(j, ed.i - j)); ed.i = j;
    }
    ed.row.splice(ed.i, 0, n);
    const first = type === 'frac' && n.s[0].length ? 1 : type === 'int' || type === 'sum' || type === 'prod' ? 2 : 0;
    ed.row = n.s[first]; ed.i = 0;
  }
  function del(ed) {
    if (ed.i > 0) {
      const p = ed.row[ed.i - 1];
      if (p.s && p.s.some(r => r.length) && !(p.t === 'pow' && p.s[0].join('') === '2')) { ed.row = p.s[p.s.length - 1]; ed.i = ed.row.length; return; }
      remember(ed); ed.row.splice(--ed.i, 1); return;
    }
    const o = owner(ed.root, ed.row); if (!o) return;
    remember(ed); // at the front of a slot: dissolve the template, keep what was typed
    const before = o.n.s.slice(0, o.k).flat(); o.row.splice(o.i, 1, ...o.n.s.flat()); ed.row = o.row; ed.i = o.i + before.length;
  }

  // ---- answers ----
  function forms(v) { return { v, form: set.exact && E.exact(v) ? 'exact' : 'dec', eng: 0 }; }
  function resRow(r) {
    if (r.row) return r.row;
    if (r.form === 'exact') return E.exact(r.v) || S.numRow(E.fmt(r.v, set));
    if (r.form === 'dms') return E.dms(r.v) || S.numRow(E.fmt(r.v, set));
    if (r.form === 'fact') return E.factors(r.v);
    if (r.form === 'eng') return S.numRow(E.eng(r.v, r.eng));
    return S.numRow(E.fmt(r.v, set));
  }
  const plain = row => row.map(t => typeof t === 'string' ? (t === 'E' ? '×10^' : S.name(t)) : ({ frac: s => `(${s[0]})/(${s[1]})`, sqrt: s => `√(${s[0]})`, pow: s => `^(${s[0]})` }[t.t] || (s => `${t.t}(${s.join('; ')})`))(t.s.map(plain))).join('');
  const oops = e => { if (!e.kind) { console.error(e); e = { kind: 'Syntax', message: 'too complicated' }; } push({ type: 'error', kind: e.kind, msg: e.message }); buzz(120); };
  const attempt = f => { try { return f(); } catch (e) { oops(e); } };

  function equals(v) {
    if (!v.ed.root.length) return;
    if (v.ed.root.includes('=')) return solveNow(v);
    attempt(() => {
      const x = E.evaluate(v.ed.root); v.res = forms(x); v.pair = ctx.pair;
      if (ctx.pair) { ctx.vars.X = ctx.pair[0][1]; ctx.vars.Y = ctx.pair[1][1]; }
      ctx.Pre = ctx.Ans; ctx.Ans = x; undo = [];
      const s = JSON.stringify(v.ed.root); hist = hist.filter(h => JSON.stringify(h.e) !== s); hist.unshift({ e: JSON.parse(s), v: x }); hist.length = Math.min(hist.length, 40); histAt = 0;
    });
  }
  const usedVars = (row, out = new Set(), bound = false) => { row.forEach(t => { if (t.s) t.s.forEach((r, k) => usedVars(r, out, bound || (k === 2 && /int|sum|prod/.test(t.t)) || (k === 0 && t.t === 'diff'))); else if (t[0] === '@' && !(bound && t === '@X')) out.add(t.slice(1)); }); return out; };
  const ask = (label, value, then, raw) => push({ type: 'ask', label, value, ed: newEd(), then, raw });
  function calcNow(v) {
    const list = VARS.filter(x => usedVars(v.ed.root).has(x));
    const next = i => { if (i === list.length) return equals(v); ask(list[i].replace('X', 'x').replace('Y', 'y') + ' =', ctx.vars[list[i]], n => { ctx.vars[list[i]] = n; next(i + 1); }); };
    v.res = null; next(0);
  }
  function solveNow(v) {
    const root = v.ed.root; if (!root.length) return;
    if (!usedVars(root).has('X')) return note('NEEDS AN x: ALPHA )');
    v.res = null;
    ask('guess x =', ctx.vars.X, x0 => attempt(() => {
      const k = root.indexOf('='); if (k >= 0 && root.indexOf('=', k + 1) >= 0) throw Object.assign(new Error('only one = allowed'), { kind: 'Syntax' });
      const x = E.solve(E.compile(k < 0 ? root : root.slice(0, k)), k < 0 ? null : E.compile(root.slice(k + 1)), x0);
      ctx.vars.X = x; ctx.Pre = ctx.Ans; ctx.Ans = x; v.res = forms(x); v.label = 'x=';
    }));
  }

  // ---- menus ----
  const list = (title, items, at = 0) => push({ type: 'list', title, items, at });
  const typeIn = tok => { const v = V(); if (v.ed) { fresh(v, tok); put(v.ed, tok); } };
  const home = v => { stack = [v]; undo = []; histAt = -1; };
  const need = f => { while (stack.length > 1 && !V().ed) pop(); if (V().type === 'base') return note('NOT IN BASE MODE'); f(); };
  const MODES = {
    calc: () => home(calcView()),
    eqn: () => list('EQUATIONS', [['2 unknowns', () => lin(2)], ['3 unknowns', () => lin(3)], ['ax²+bx+c=0', () => poly(2)], ['ax³+bx²+cx+d=0', () => poly(3)]]),
    table: () => { home(calcView()); ask('f(x) =', null, root => {
      const go = (name, d, then) => ask(name + ' =', d, then);
      go('start', 1, a => go('end', 5, b => go('step', 1, s => attempt(() => {
        const n = Math.floor((b - a) / s + 1e-9) + 1; if (!(n >= 1 && n <= 60)) throw Object.assign(new Error('1 to 60 rows please'), { kind: 'Table' });
        const f = E.compile(root), old = ctx.vars.X, rows = [];
        for (let i = 0; i < n; i++) { const x = +(a + i * s).toPrecision(12); ctx.vars.X = x; let y = null; try { y = f(); } catch (e) { if (e.kind === 'Syntax') { ctx.vars.X = old; throw e; } } rows.push([x, y]); }
        ctx.vars.X = old; push({ type: 'grid', heads: ['x', 'f(x)'], rows, r: 0, c: 1, ed: newEd(), ro: true });
      }))));
    }, true); },
    stat: () => list('STATISTICS', [['1 variable  x', () => data(1)], ['line  y=a+bx', () => data(2)]]),
    base: () => home({ type: 'base', ed: newEd(), b: 0, val: 0, res: false })
  };
  const grid = (heads, n, done, rows) => home({ type: 'grid', heads, rows: rows || Array.from({ length: n }, () => heads.map(() => 0)), fixed: n, r: 0, c: 0, ed: newEd(), done });
  const lin = n => grid([...'xyz'.slice(0, n), '='], n, rows => push({ type: 'pages', at: 0, items: E.linear(rows).map((v, i) => ['xyz'[i] + '=', forms(v)]) }));
  const poly = n => grid([...'abcd'.slice(0, n + 1)], 1, rows => {
    const im = i => { const a = Math.abs(i), s = E.exact(a) && set.exact ? E.exact(a) : S.numRow(E.fmt(+a.toPrecision(n > 2 ? 7 : 10), set)); return a === 1 ? [] : s; };
    const rs = (n === 2 ? E.quadratic : E.cubic)(...rows[0]);
    push({ type: 'pages', at: 0, items: rs.map(([r, i], k) => [rs.length > 1 ? `x${k + 1}=` : 'x=', i ? { v: r, row: [...(r ? resRow(forms(r)) : []), ...(r ? [i < 0 ? '−' : '+'] : i < 0 ? ['-'] : []), ...im(i), 'i'] } : forms(r)]) });
  });
  const data = n => grid(n === 1 ? ['x'] : ['x', 'y'], 0, rows => {
    const full = rows.filter(r => r.every(v => v !== null)); if (full.length < rows.filter(r => r.some(v => v !== null)).length) return note('FILL EVERY y');
    push({ type: 'report', title: n === 1 ? '1 VARIABLE' : 'y=a+bx', lines: E.stats(full, n === 2), top: 0 });
  }, [Array(n).fill(null)]);
  const setup = () => list('SETUP', [
    ['Degrees', () => { ctx.angle = 'D'; }], ['Radians', () => { ctx.angle = 'R'; }], ['Gradians', () => { ctx.angle = 'G'; }],
    [set.exact ? 'Answers: exact' : 'Answers: decimal', () => { set.exact = !set.exact; note(set.exact ? 'EXACT ANSWERS' : 'DECIMAL ANSWERS'); }],
    ['Fix decimals', () => ask('places 0-9 =', set.fix ?? 2, n => { set.fix = Math.min(9, Math.max(0, Math.round(n))); })], ['Normal decimals', () => { set.fix = null; }],
    [set.sound ? 'Key clicks: on' : 'Key clicks: off', () => { set.sound = !set.sound; }],
    ['Contrast', () => { set.contrast = set.contrast > 1 ? .7 : +(set.contrast + .15).toFixed(2); S.setContrast(set.contrast); note('CONTRAST ' + Math.round(set.contrast * 100)); }]]);
  const reset = () => list('RESET', [['Go back', () => { }], ['Clear memories', () => { VARS.forEach(v => ctx.vars[v] = 0); ctx.Ans = ctx.Pre = 0; note('MEMORIES CLEARED'); }], ['Clear history', () => { hist = []; note('HISTORY CLEARED'); }], ['Reset everything', () => { VARS.forEach(v => ctx.vars[v] = 0); ctx.Ans = ctx.Pre = 0; ctx.angle = 'D'; hist = []; Object.assign(set, { exact: true, fix: null, contrast: 1, sound: false }); S.setContrast(1); home(calcView()); note('LIKE NEW'); }]]);

  // ---- typing ----
  const JOIN = t => t !== '-' && (/^(\+|−|×|÷| mod |P|C)$/.test(t) || E.POST(t));
  function fresh(v, tok) { // the first key after an answer starts a new line
    if (!v.res) return;
    v.res = null; v.label = ''; v.pair = null; undo = [];
    v.ed = newEd(JOIN(tok) || tok === '!t:pow' || tok === '!t:frac' ? ['Ans'] : []);
  }
  const VARKEY = { neg: 'A', dms: 'B', hyp: 'C', sin: 'D', cos: 'E', tan: 'F', rp: 'X', sd: 'Y', mp: 'M' }, HEXKEY = { neg: 'A', dms: 'B', hyp: 'C', sin: 'D', cos: 'E', tan: 'F' };
  const BASES = [[10, 'DEC'], [16, 'HEX'], [8, 'OCT'], [2, 'BIN']];

  function press(id) {
    if (off) { if (id === 'on') { off = false; S.light(1); splash(); } return; }
    click();
    if (id === 'shift') { shift = !shift; alpha = false; return draw(); }
    if (id === 'alpha') { alpha = !alpha; shift = false; return draw(); }
    const k = byId[id];
    if (sto) {
      const v = VARKEY[id]; sto = false;
      if (v) { ctx.vars[v] = stoVal; note(E.fmt(stoVal).slice(0, 12) + '▸' + v.replace('X', 'x').replace('Y', 'y')); shift = alpha = false; return draw(); }
    }
    let a = !k ? '!' + id : shift ? (k[5] || k[4]) : alpha ? (k[6] || k[4]) : k[4];
    if (V().type === 'base' && BASES[V().b][0] === 16 && HEXKEY[id] && !shift) a = HEXKEY[id];
    shift = alpha = false;
    if (id !== 'inv' && a[0] === '!' && a.length > 1) command(a.slice(1)); else if (a === '!inv') command('inv'); else token(a);
    draw(); save();
  }
  let stoVal = 0;
  function token(tok) {
    let v = V();
    if (v.type === 'list') { const n = +tok; if (n >= 1 && n <= 9 && n <= v.items.length) { v.at = n - 1; choose(v); } return; }
    if (v.type === 'error') { pop(); return; }
    if (!v.ed || v.ro) return;
    if (v.type === 'base') { if (!/^([0-9A-F+−×÷()-]|Ans| and | or | xor |Not )$/.test(tok)) return note('NOT IN BASE MODE'); if (/^[0-9A-F]$/.test(tok) && parseInt(tok, 16) >= BASES[v.b][0]) return note('NOT A ' + BASES[v.b][1] + ' DIGIT'); if (v.res) { v.res = false; v.ed = newEd(/^( |[+−×÷])/.test(tok) ? ['Ans'] : []); } }
    fresh(v, tok); put(v.ed, tok);
  }
  function choose(v) { const it = v.items[v.at]; pop(); if (it) attempt(() => it[1]()); }

  function value() { // the value on show, working it out first if need be
    const v = V(); if (v.type === 'pages') return v.items[v.at][1].v;
    if (v.type === 'grid') return v.rows[v.r][v.c] || 0;
    if (v.type !== 'calc') return null;
    if (!v.res) { if (!v.ed.root.length) return ctx.Ans; equals(v); }
    return v.res ? v.res.v : null;
  }
  const shown = () => { const v = V(); return v.type === 'pages' ? v.items[v.at][1] : v.res && v.type === 'calc' ? v.res : null; };

  function command(c) {
    const v = V(), T2 = c.startsWith('t:');
    if (c === 'on') { return MODES.calc(); }
    if (c === 'off') { off = true; S.light(0); return; }
    if (c === 'ac') {
      if (v.type === 'calc') { if (v.res || v.ed.root.length) { if (!v.res) { undo = []; } v.ed = newEd(); v.res = null; v.label = ''; v.pair = null; histAt = -1; } return; }
      if (v.type === 'base') { v.ed = newEd(); v.res = false; return; }
      if (v.type === 'grid' && !v.ro) { v.ed = newEd(); return; }
      if (v.type === 'ask' && v.ed.root.length) { v.ed = newEd(); return; }
      return stack.length > 1 ? pop() : MODES.calc();
    }
    if (c === 'menu') { while (stack.length > 1) pop(); return push({ type: 'list', big: true, title: 'MENU', at: 0, items: [['Calculate', MODES.calc], ['Equations', MODES.eqn], ['Table', MODES.table], ['Statistics', MODES.stat], ['Base-N', MODES.base], ['Setup', setup]] }); }
    if (c === 'setup') return setup();
    if (MODES[c] && c !== 'calc') return MODES[c]();
    if (c === 'reset') return reset();
    if (c === 'hist') return hist.length ? list('HISTORY', hist.map(h => [plain(h.e), () => { home(calcView(clone(h.e))); }])) : note('NO HISTORY YET');
    if (c === 'copy') { const r = shown(), t = r ? (r.row ? plain(r.row) : E.fmt(r.v, set).replace('E', 'e')) : v.ed ? plain(v.ed.root) : ''; if (!t) return note('NOTHING TO COPY'); return copyText(t); }
    if (v.type === 'error') { pop(); const u = V(); if (u.ed && c === 'left') u.ed.i = u.ed.row.length; return; }
    if (v.type === 'list') {
      const n = v.items.length, w = v.big ? 3 : 1;
      if (c === 'up') v.at = (v.at - w + n) % n; else if (c === 'down') v.at = (v.at + w) % n;
      else if (c === 'left') v.at = Math.max(0, v.at - (v.big ? 1 : 5)); else if (c === 'right') v.at = Math.min(n - 1, v.at + (v.big ? 1 : 5));
      else if (c === 'eq') choose(v); else if (c === 'del') pop();
      return;
    }
    if (v.type === 'report') { if (c === 'down') v.top = Math.min(Math.max(0, v.lines.length - 6), v.top + 1); else if (c === 'up') v.top = Math.max(0, v.top - 1); else if (c === 'eq' || c === 'del') pop(); return; }
    if (v.type === 'pages' && ['up', 'down', 'eq', 'left', 'right', 'del'].includes(c)) { if (c === 'eq' && v.at === v.items.length - 1 || c === 'del') return pop(); v.at = Math.max(0, Math.min(v.items.length - 1, v.at + (c === 'up' || c === 'left' ? -1 : 1))); return; }

    if (c === 'sto') { const x = value(); if (x === null || V().type === 'error') return; stoVal = x; sto = true; return; }
    if (c === 'rcl') return need(() => list('RECALL', VARS.map(n => [n.replace('X', 'x').replace('Y', 'y') + ' = ' + E.fmt(ctx.vars[n]), () => typeIn('@' + n)])));
    if (c === 'm+' || c === 'm-') { const x = value(); if (x === null || V().type === 'error') return; ctx.vars.M += c === 'm+' ? x : -x; return note('M = ' + E.fmt(ctx.vars.M)); }
    const r = shown();
    if (c === 'sd' || c === 'eng' || c === 'engl' || c === 'fact' || (c === 'dms' && r)) {
      if (!r) return note('PRESS = FIRST'); if (r.row) return;
      if (c === 'sd') { if (r.form === 'dec' && !E.exact(r.v)) note('NO EXACT FORM'); r.form = r.form === 'dec' && E.exact(r.v) ? 'exact' : 'dec'; }
      else if (c === 'dms') r.form = r.form === 'dms' ? 'dec' : 'dms';
      else if (c === 'fact') { if (!E.factors(r.v)) return note('WHOLE NUMBERS ≥2'); r.form = r.form === 'fact' ? 'dec' : 'fact'; }
      else { if (r.form !== 'eng') { r.form = 'eng'; r.eng = c === 'eng' ? 0 : 3; } else r.eng += c === 'eng' ? -3 : 3; r.eng = Math.max(-12, Math.min(12, r.eng)); }
      return;
    }
    if (v.type === 'grid') { if (gridKey(v, c)) return; }
    if (v.type === 'base') {
      if (c === 'eq') return void attempt(() => { v.val = E.baseEval(v.ed.root, BASES[v.b][0], v.val); v.res = true; });
      if (c === 'up' || c === 'down') { if (!v.res && v.ed.root.length) try { v.val = E.baseEval(v.ed.root, BASES[v.b][0], v.val); } catch { v.val = 0; } const had = v.res || v.ed.root.length; v.b = (v.b + (c === 'up' ? 3 : 1)) % 4; v.ed = newEd(had ? [...E.inBase(v.val, BASES[v.b][0])] : []); v.res = false; return; }
      if (c === 'hyp') return list('LOGIC', [['and', () => token(' and ')], ['or', () => token(' or ')], ['xor', () => token(' xor ')], ['Not', () => token('Not ')]]);
      if (!['left', 'right', 'del', 'undo'].includes(c)) return note('NOT IN BASE MODE');
      if (v.res) { v.res = false; if (c !== 'undo') return; }
    }
    if (!v.ed || v.ro) return;
    if (c === 'left' || c === 'right') { if (v.type === 'calc' && v.res) { v.res = null; v.label = ''; v.pair = null; v.ed.row = v.ed.root; v.ed.i = c === 'left' ? v.ed.root.length : 0; return; } return step(v.ed, c === 'left' ? -1 : 1); }
    if (c === 'up' || c === 'down') {
      if (!v.res && vertical(v.ed, c === 'up' ? -1 : 1)) return;
      if (v.type !== 'calc' || !hist.length) return;
      const n = histAt + (c === 'up' ? 1 : -1); if (n < 0 || n >= hist.length) return;
      histAt = n; v.ed = newEd(clone(hist[n].e)); v.res = forms(hist[n].v); v.label = ''; return;
    }
    if (c === 'del') { if (v.type === 'calc' && v.res) { v.res = null; v.label = ''; v.pair = null; v.ed.row = v.ed.root; v.ed.i = v.ed.root.length; return; } return del(v.ed); }
    if (c === 'undo') { const u = undo.pop(); if (!u) return note('NOTHING TO UNDO'); v.res = v.type === 'base' ? false : null; return restore(v.ed, u); }
    if (c === 'eq') {
      if (v.type === 'calc') { if (v.res) { if (v.label) return; const old = v.res; v.res = null; equals(v); if (!v.res && V().type !== 'error') v.res = old; } else equals(v); return; }
      if (v.type === 'ask') { const root = v.ed.root; if (!root.length && v.raw) return; return void attempt(() => { const x = v.raw ? (E.compile(root), root) : root.length ? E.evaluate(root) : v.value; pop(); v.then(x); }); }
      return;
    }
    if (c === 'calc') return v.type === 'calc' && v.ed.root.length ? (v.ed.root.includes('=') ? solveNow(v) : calcNow(v)) : undefined;
    if (c === 'solve') return v.type === 'calc' ? solveNow(v) : undefined;
    if (c === 'const') return need(() => list('CONSTANTS', E.CONSTS.map(k => [k[0].padEnd(4) + k[1], () => typeIn('#' + k[0])])));
    if (c === 'conv') return need(() => list('CONVERT', E.CONVS.map(k => [k[0], () => typeIn('>' + k[0])])));
    if (c === 'hyp') return list('HYPERBOLIC', ['sinh(', 'cosh(', 'tanh(', 'asinh(', 'acosh(', 'atanh('].map(f => [S.name(f).slice(0, -1), () => typeIn(f)]));
    if (c === 'dms') return put(v.ed, '°');
    const power = { inv: ['-', '1'], sq: ['2'], cube: ['3'] }[c];
    if (power) { fresh(v, '!t:pow'); return put(v.ed, T('pow', power)); }
    if (c === 'tenx' || c === 'ex') { fresh(v, c); put(v.ed, ...(c === 'ex' ? ['e'] : ['1', '0'])); return template(v.ed, 'pow'); }
    if (c === 'cbrt') { fresh(v, c); template(v.ed, 'root'); const o = owner(v.ed.root, v.ed.row); o.n.s[0].push('3'); v.ed.row = o.n.s[1]; v.ed.i = 0; return; }
    if (T2) { fresh(v, '!' + c); return template(v.ed, c.slice(2)); }
  }
  function gridKey(v, c) {
    const move = { left: [0, -1], right: [0, 1], up: [-1, 0], down: [1, 0] }[c], typing = v.ed.root.length;
    if (move && !(typing && move[1])) {
      if (typing) return true;
      const rows = v.rows.length; v.r = Math.max(0, Math.min(rows - 1, v.r + move[0])); v.c = Math.max(0, Math.min(v.heads.length - 1, v.c + move[1])); return true;
    }
    if (v.ro) { if (c === 'eq' || c === 'del') pop(); return true; }
    if (c === 'del' && !typing) { if (v.fixed) v.rows[v.r][v.c] = 0; else if (v.rows.length > 1) { v.rows.splice(v.r, 1); v.r = Math.min(v.r, v.rows.length - 1); } else v.rows[0].fill(null); return true; }
    if (c === 'eq') {
      attempt(() => {
        if (!typing) return v.done(v.rows);
        v.rows[v.r][v.c] = E.evaluate(v.ed.root); v.ed = newEd();
        if (v.fixed) { if (++v.c === v.heads.length) { v.c = 0; if (++v.r === v.fixed) { v.r = v.fixed - 1; v.c = v.heads.length - 1; } } }
        else { if (v.r === v.rows.length - 1 && v.rows.length < 80) v.rows.push(v.heads.map(() => null)); v.r = Math.min(v.r + 1, v.rows.length - 1); }
      });
      return true;
    }
    return false;
  }

  // ---- drawing ----
  const fit = (v, n) => { if (v === null) return ''; let s = E.fmt(v); for (let p = 9; s.length > n && p > 0; p--) s = E.fmt(+v.toPrecision(p)); return s.length > n ? s.slice(0, n - 1) + '~' : s; };
  function bar(title) { S.rect(0, 0, S.W, 9); S.invert(0, 0, S.W, 9); S.text(title, 3, 4); S.invert(0, 0, S.W, 9); }
  function badge(s, x) { S.text(s, x + 1, 4); S.invert(x, 0, 7, 9); return x + 9; }
  function status(over) {
    let x = 0;
    if (shift) x = badge('S', x); if (alpha) x = badge('A', x);
    x = Math.max(x, 10); if (sto) x = S.text('STO', x, 4) + 3; if (ctx.vars.M) x = S.text('M', x, 4) + 3;
    if (toast) S.text(toast, Math.max(x, S.W - toast.length * 6 >> 1), 4);
    else { x = badge(ctx.angle, x); if (set.fix !== null) x = S.text('FIX' + set.fix, x, 4) + 3; if (over && over[0]) S.glyph('◀', 122, 4); if (over && over[1]) S.glyph('▶', 128, 4); if (hist.length > histAt + 1) S.glyph('▲', 136, 3); if (histAt > 0) S.glyph('▼', 136, 6); }
    if (!toast) { S.rect(146, 1, 12, 7); S.invert(147, 2, 10, 5); S.rect(148, 3, 8, 3); S.rect(158, 3, 1, 3); }
  }
  const ICON = [ // little pictures for the menu
    (x, y) => { S.text('+−', x, y + 1); S.text('×÷', x, y + 9); }, (x, y) => { S.text('x=', x, y + 1); S.text('y=', x, y + 9); }, (x, y) => { for (let i = 0; i < 4; i++) { S.rect(x - 1, y - 3 + i * 5, 14, 1); if (i < 3) S.rect(x - 1 + i * 6 + (i > 1 ? 1 : 0), y - 3, 1, 16); } },
    (x, y) => { [5, 9, 14, 8].forEach((h, i) => S.rect(x - 1 + i * 4, y + 12 - h, 3, h)); S.rect(x - 2, y + 12, 17, 1); }, (x, y) => { S.text('10', x, y + 1); S.text('0F', x, y + 9); }, (x, y) => { [2, 8, 4].forEach((k, i) => { S.rect(x - 1, y - 1 + i * 5, 14, 1); S.rect(x + k, y - 2 + i * 5, 3, 3); }); }];
  let blink = true;
  function draw() {
    S.clear(); const v = V(); let live = '';
    if (v.type === 'calc') {
      let floor = S.H;
      if (v.res && v.pair) { v.pair.forEach(([n, x], i) => S.text(n + ' = ' + E.fmt(x, set), 2, S.H - 17 + i * 11, true)); floor = S.H - 23; live = v.pair.map(p => p[0] + ' ' + E.fmt(p[1], set)).join(', '); }
      else if (v.res) { const r = resRow(v.res); floor = S.answer(r, v.label || ''); live = plain(r); }
      status(S.editor(v.ed, 1, 11, S.W - 2, Math.max(12, floor - 12), !v.res));
    } else if (v.type === 'ask') {
      S.text(v.label, 2, 16, true); const o = S.editor(v.ed, 6, 24, S.W - 8, 34); live = v.label;
      if (!v.ed.root.length && v.value !== null) S.answer(S.numRow(E.fmt(v.value))); status(o);
    } else if (v.type === 'list') {
      bar(v.title);
      if (v.big) v.items.forEach(([n], i) => { const x = i % 3 * 53 + 1, y = (i / 3 | 0) * 28 + 12; ICON[i](x + 6, y + 6); S.text(i + 1, x + 38, y + 15); if (i === v.at) S.invert(x, y, 51, 26); });
      if (v.big) { S.rect(0, S.H - 9, S.W, 9, 0); const n = v.items[v.at][0]; S.text(n, S.W - n.length * 6 >> 1, S.H - 4); }
      else {
        const top = Math.max(0, Math.min(v.at - 2, v.items.length - 6)), more = v.items.length > 6;
        v.items.slice(top, top + 6).forEach(([n], j) => { const i = top + j, y = 15 + j * 11; S.text((i < 9 ? i + 1 + ' ' : '  ') + (n.length > 23 ? n.slice(0, 22) + '~' : n), 3, y, false); if (i === v.at) S.invert(0, y - 5, more ? S.W - 5 : S.W, 11); });
        if (more) { const h = 64 * 6 / v.items.length; S.rect(S.W - 3, 10 + Math.round(top / v.items.length * 64), 2, Math.max(4, Math.round(h))); }
      }
      live = v.title + ': ' + v.items[v.at][0];
    } else if (v.type === 'error') {
      S.rect(0, 0, S.W, 32); S.invert(0, 0, S.W, 32); const w = v.kind.toUpperCase(); S.text(w, 5, 11, false, 2); S.text('ERROR', S.W - 35, 24, true); S.invert(0, 0, S.W, 32);
      S.text(v.msg.length > 26 ? v.msg.slice(0, 26) : v.msg, 3, 42, false); S.text('◀▶ fix it', 3, 57); S.text('AC back', 3, 69); live = v.kind + ' error: ' + v.msg;
    } else if (v.type === 'grid') {
      const n = v.heads.length, L = v.fixed ? 8 : 14, w = Math.floor((S.W - L) / n), top = Math.max(0, Math.min(v.r - 2, v.rows.length - 4));
      v.heads.forEach((h, c) => S.text(h, L + c * w + (w - h.length * 6 >> 1), 4)); S.invert(0, 0, S.W, 9);
      v.rows.slice(top, top + 4).forEach((r, j) => {
        const y = 14 + j * 11, i = top + j; S.text(i + 1, L - 1 - String(i + 1).length * 6 + 1, y); S.invert(0, y - 5, L - 1, 11);
        r.forEach((x, c) => { const s = v.ro && x === null ? 'ERROR' : fit(x, Math.floor((w - 2) / 6)); S.text(s, L + (c + 1) * w - 1 - s.length * 6, y); S.rect(L + c * w - 1, y - 5, 1, 11); if (i === v.r && c === v.c) S.invert(L + c * w, y - 5, w - 1, 11); });
        S.rect(0, y + 5, S.W, 1);
      });
      if (v.ed.root.length) S.editor(v.ed, 1, 55, S.W - 2, 21);
      else { const x = v.rows[v.r][v.c]; if (toast) S.text(toast, 2, 69); else { if (!v.ro) S.text('= go', 1, 71); const s = x === null ? '' : E.fmt(x); S.text(s, S.W - 1 - s.length * 6, 69, true); live = s; } }
    } else if (v.type === 'pages') {
      const [n, r] = v.items[v.at], row = resRow(r); status(); S.text(n, 2, 22, false, 2); S.text(`${v.at + 1}/${v.items.length}`, S.W - 20, 20); if (v.at < v.items.length - 1) S.glyph('▼', S.W - 6, 30); S.answer(row); live = n + plain(row);
    } else if (v.type === 'report') {
      bar(v.title + (toast ? '  ' + toast : '')); v.lines.slice(v.top, v.top + 6).forEach(([n, x], j) => { const s = E.fmt(x, set), y = 15 + j * 11; S.text(n, 2, y, true); S.text(s, S.W - 6 - s.length * 6, y, true); });
      const h = 64 * Math.min(1, 6 / v.lines.length); S.rect(S.W - 3, 11 + Math.round(v.top / v.lines.length * 64), 2, Math.round(h)); live = v.lines.map(l => l[0] + ' ' + E.fmt(l[1], set)).join(', ');
    } else if (v.type === 'base') {
      status(S.editor(v.ed, 1, 11, S.W - 2, 12, !v.res));
      let val = v.val; if (!v.res) try { val = v.ed.root.length ? E.baseEval(v.ed.root, BASES[v.b][0], v.val) : 0; } catch { val = null; }
      BASES.forEach(([b, n], i) => { const y = 31 + i * 12, s = val === null ? '...' : E.inBase(val, b); S.text(n, 2, y); if (i === v.b) S.invert(0, y - 5, 21, 11); b === 2 && val !== null ? S.mini(s, S.W - 1 - s.length * 4, y - 2) : S.text(s, S.W - 1 - s.length * 6, y, true); });
      live = val === null ? '' : String(val);
    }
    S.flush(); say2(live);
    document.getElementById('shift').classList.toggle('on', shift); document.getElementById('alpha').classList.toggle('on', alpha);
  }
  const liveEl = document.getElementById('live'); const say2 = s => { if (liveEl.textContent !== s) liveEl.textContent = s; };
  function splash() { S.clear(); S.text('SUMO', 44, 34, false, 3); S.invert(0, 10, S.W, 48); S.flush(); setTimeout(draw, 650); }

  // Browsers only allow copying once the finger lifts, but keys act on the way down
  function copyText(t) {
    const done = ok => { note(ok ? 'COPIED' : 'COPY WAS BLOCKED'); draw(); };
    if (window.SumoApp) { window.SumoApp.copy(t); return done(true); }
    const go = () => navigator.clipboard ? navigator.clipboard.writeText(t).then(() => done(true), () => done(false)) : done(false);
    if (pad.querySelector('[data-p]')) addEventListener('pointerup', go, { once: true }); else go();
  }

  // ---- feel ----
  let audio; const buzz = n => { try { navigator.vibrate && navigator.vibrate(n); } catch { } };
  function click() {
    buzz(8); if (!set.sound) return;
    try { audio = audio || new AudioContext(); const o = audio.createOscillator(), a = audio.createGain(), t = audio.currentTime; o.type = 'square'; o.frequency.value = 1900; a.gain.setValueAtTime(.05, t); a.gain.exponentialRampToValueAtTime(.0001, t + .03); o.connect(a).connect(audio.destination); o.start(t); o.stop(t + .04); } catch { }
  }
  pad.addEventListener('pointerdown', e => { const b = e.target.closest('[data-k]'); if (b && e.button === 0) { b.dataset.p = 1; blink = true; S.setBlink(true); press(b.dataset.k); const k = b.dataset.k; if (/^(del|left|right|up|down)$/.test(k)) hold(k); } });
  pad.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b && !b.dataset.p) press(b.dataset.k); if (b) delete b.dataset.p; }); // keyboard and assistive tech
  let rep; const hold = k => { clearTimeout(rep); const go = () => { press(k); rep = setTimeout(go, 90); }; rep = setTimeout(go, 420); };
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { clearTimeout(rep); if (!off) S.light(1); sun.classList.remove('covered'); setTimeout(() => pad.querySelectorAll('[data-p]').forEach(b => delete b.dataset.p), 50); });
  const sun = document.getElementById('sun'); sun.addEventListener('pointerdown', () => { sun.classList.add('covered'); S.light(.12); });
  document.getElementById('pad').addEventListener('contextmenu', e => e.preventDefault());

  const KB = { Enter: 'eq', '=': 'eq', Backspace: 'del', Delete: 'ac', Escape: 'ac', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '*': 'mul', '+': 'add', '-': 'sub', '/': 'frac', '.': 'dot', '(': 'lp', ')': 'rp', '^': 'pow', s: 'sin', c: 'cos', t: 'tan', l: 'ln', g: 'log', r: 'sqrt', a: 'ans', m: 'menu', d: 'sd', e: 'exp' };
  const KT = { '!': '!', '%': '%', ',': ',', x: '@X', y: '@Y', p: 'π' };
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); command('undo'); return draw(); }
    if (e.ctrlKey || e.metaKey || e.altKey || off) return;
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('button:focus-visible')) return;
    const hexd = V().type === 'base' && /^[a-f]$/i.test(e.key), id = /^\d$/.test(e.key) ? e.key : KB[e.key];
    if (hexd) token(e.key.toUpperCase());
    else if (id) { const b = pad.querySelector(`[data-k="${id}"]`); if (b) { b.classList.add('dn'); setTimeout(() => b.classList.remove('dn'), 90); } e.preventDefault(); return press(id === 'sub' && V().ed && !V().ed.row[V().ed.i - 1] && !V().res ? 'neg' : id === 'frac' && V().type === 'base' ? 'div' : id); }
    else if (KT[e.key]) token(KT[e.key]); else return;
    e.preventDefault(); draw(); save();
  });

  // ---- memory between visits ----
  const state = () => { const v = stack[0]; return { set, angle: ctx.angle, vars: ctx.vars, Ans: ctx.Ans, Pre: ctx.Pre, hist, line: v.type === 'calc' ? v.ed.root : null, res: v.type === 'calc' && v.res ? v.res : null, label: v.label || '', grid: v.type === 'grid' ? { heads: v.heads, rows: v.rows } : null }; };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state())); } catch { } };
  function start() {
    let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { }
    try {
      if (d && d.vars) {
        Object.assign(set, d.set); Object.assign(ctx.vars, d.vars); ctx.angle = d.angle; ctx.Ans = d.Ans; ctx.Pre = d.Pre; hist = d.hist || [];
        if (d.grid) { const h = d.grid.heads.join(''); h === 'x' ? data(1) : h === 'xy' ? data(2) : h === 'xy=' ? lin(2) : h === 'xyz=' ? lin(3) : poly(h.length - 1); V().rows = d.grid.rows; }
        else if (d.line) { stack = [calcView(d.line)]; V().res = d.res; V().label = d.label; if (d.res) histAt = 0; }
      } else { stack = [calcView([T('frac', ['3'], ['4']), '+', T('sqrt', ['5', '0']), '×', 'sin(', '4', '5', ')'])]; equals(V()); }
    } catch (e) { console.error(e); stack = [calcView()]; }
    S.setContrast(set.contrast || 1); draw();
  }
  start();
  setInterval(() => { if (off || document.hidden) return; blink = !blink; S.setBlink(blink); if (V().ed && !V().ro) draw(); }, 530);
  if (!window.SumoApp && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { });
}
