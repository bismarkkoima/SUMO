/* Maths engine. An expression is a "row": an array of tokens (strings) and
   templates ({t:type, s:[row, ...]}). No DOM in here, so node can test it. */
const Engine = (() => {
  const fail = (kind, msg) => { const e = new Error(msg); e.kind = kind; throw e; };
  const syntax = m => fail('Syntax', m || 'check the expression');
  const math = m => fail('Math', m || 'no real answer');

  const ctx = { angle: 'D', vars: { A: 0, B: 0, C: 0, D: 0, E: 0, F: 0, X: 0, Y: 0, M: 0 }, Ans: 0, Pre: 0, pair: null };

  // symbol, name, SI value (CODATA 2018)
  const CONSTS = [
    ['c', 'light speed', 299792458], ['g', 'gravity', 9.80665], ['G', 'Newton', 6.6743e-11],
    ['h', 'Planck', 6.62607015e-34], ['ħ', 'h over 2π', 1.054571817e-34], ['qe', 'e charge', 1.602176634e-19],
    ['me', 'electron kg', 9.1093837015e-31], ['mp', 'proton kg', 1.67262192369e-27], ['mn', 'neutron kg', 1.67492749804e-27],
    ['NA', 'Avogadro', 6.02214076e23], ['k', 'Boltzmann', 1.380649e-23], ['R', 'gas const', 8.314462618],
    ['Fa', 'Faraday', 96485.33212], ['ε0', 'permittivity', 8.8541878128e-12], ['μ0', 'permeability', 1.25663706212e-6],
    ['σ', 'Stefan-Boltz', 5.670374419e-8], ['a0', 'Bohr radius', 5.29177210903e-11], ['atm', 'atmosphere', 101325]];
  // name, factor, offset: out = in * factor + offset
  const CONVS = [
    ['in▸cm', 2.54], ['cm▸in', 1 / 2.54], ['ft▸m', .3048], ['m▸ft', 1 / .3048], ['mi▸km', 1.609344], ['km▸mi', 1 / 1.609344],
    ['lb▸kg', .45359237], ['kg▸lb', 1 / .45359237], ['oz▸g', 28.349523125], ['g▸oz', 1 / 28.349523125],
    ['gal▸L', 3.785411784], ['L▸gal', 1 / 3.785411784], ['°F▸°C', 5 / 9, -160 / 9], ['°C▸°F', 1.8, 32],
    ['km/h▸m/s', 1 / 3.6], ['m/s▸km/h', 3.6], ['hp▸kW', .745699872], ['kW▸hp', 1 / .745699872], ['cal▸J', 4.184], ['J▸cal', 1 / 4.184]];
  const constMap = Object.fromEntries(CONSTS.map(c => ['#' + c[0], c[2]]));
  const convMap = Object.fromEntries(CONVS.map(c => ['>' + c[0], c]));

  const ok = v => Number.isFinite(v) ? v : math('too big, or undefined');
  const isInt = v => Number.isInteger(v);
  // Cancel float dust, so 0.3-0.2-0.1 is 0
  const add = (a, b) => { const r = a + b; return Math.abs(r) < 1e-14 * Math.max(Math.abs(a), Math.abs(b)) ? 0 : ok(r); };
  const div = (a, b) => b === 0 ? math("can't divide by 0") : ok(a / b);
  const fact = n => { if (!isInt(n) || n < 0) math('x! needs 0,1,2...'); if (n > 170) math('too big'); let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
  const perm = (n, r) => { if (!isInt(n) || !isInt(r) || r < 0 || n < r) math('nPr needs n≥r≥0'); let p = 1; for (let i = 0; i < r; i++) { p *= n - i; ok(p); } return p; };
  const comb = (n, r) => { if (!isInt(n) || !isInt(r) || r < 0 || n < r) math('nCr needs n≥r≥0'); r = Math.min(r, n - r); let c = 1; for (let i = 1; i <= r; i++) { c = c * (n - r + i) / i; ok(c); } return Math.round(c); };
  const gcd = (a, b) => { if (!isInt(a) || !isInt(b)) math('whole numbers only'); a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  const mod = (a, b) => b === 0 ? math("can't divide by 0") : a - b * Math.floor(a / b);
  const pow = (a, b) => {
    if (a === 0 && b <= 0) math('0 to power ≤0');
    if (a < 0 && !isInt(b)) { // odd roots of negatives, e.g. (-8)^(1/3)
      const q = ratio(b, 999);
      if (q && q[1] % 2) return ok((q[0] % 2 ? -1 : 1) * (-a) ** b);
      math('no real root');
    }
    return ok(a ** b);
  };
  const root = (n, x) => {
    if (n === 0) math('0th root');
    if (x < 0 && !(isInt(n) && n % 2)) math('no real root');
    const s = Math.sign(x), r = n === 3 ? Math.cbrt(x) : s * Math.abs(x) ** (1 / n), k = Math.round(r);
    return k !== 0 && k ** n === x ? k : ok(r);
  };
  const log = (x, b) => {
    if (x <= 0) math('log needs x>0');
    if (b === undefined) return Math.log10(x);
    if (b <= 0 || b === 1) math('bad log base');
    const r = b === 2 ? Math.log2(x) : Math.log(x) / Math.log(b), k = Math.round(r);
    return Math.abs(r - k) < 1e-13 * Math.max(1, Math.abs(k)) ? k : r;
  };

  const per = () => ({ D: 180, R: Math.PI, G: 200 })[ctx.angle];
  const toRad = x => ctx.angle === 'R' ? x : x * Math.PI / per();
  const fromRad = x => ctx.angle === 'R' ? x : x * per() / Math.PI;
  const sin = x => {
    const h = x / per() * 6; // in 30 degree steps: exact at the friendly angles
    const k = Math.round(h);
    if (Math.abs(h - k) < 1e-14 * Math.max(1, Math.abs(h))) {
      const m = mod(k, 12), s = m >= 6 ? -1 : 1;
      if (m % 6 === 0) return 0; if (m % 6 === 3) return s; if (m % 6 === 1 || m % 6 === 5) return s / 2;
      return s * Math.sqrt(3) / 2;
    }
    return Math.sin(toRad(x));
  };
  const cos = x => sin(per() / 2 - x);
  const tan = x => { const q = mod(x / per() * 4, 4); if (Math.abs(q - Math.round(q)) < 1e-14) { const k = Math.round(q) % 4; return k === 0 ? 0 : k === 1 ? 1 : k === 3 ? -1 : math('tan is infinite'); } return sin(x) / cos(x); };
  const unit = f => x => Math.abs(x) > 1 ? math('needs -1 to 1') : fromRad(f(x));

  const FN = {
    'sin(': [1, sin], 'cos(': [1, cos], 'tan(': [1, tan],
    'asin(': [1, unit(Math.asin)], 'acos(': [1, unit(Math.acos)], 'atan(': [1, x => fromRad(Math.atan(x))],
    'sinh(': [1, Math.sinh], 'cosh(': [1, Math.cosh], 'tanh(': [1, Math.tanh],
    'asinh(': [1, Math.asinh], 'acosh(': [1, x => x < 1 ? math('needs x≥1') : Math.acosh(x)], 'atanh(': [1, x => Math.abs(x) >= 1 ? math('needs -1<x<1') : Math.atanh(x)],
    'log(': [1, x => log(x)], 'ln(': [1, x => x <= 0 ? math('ln needs x>0') : Math.log(x)],
    'GCD(': [2, gcd], 'LCM(': [2, (a, b) => { const g = gcd(a, b); return g ? Math.abs(a * b) / g : 0; }],
    'Floor(': [1, Math.floor], 'Ceil(': [1, Math.ceil],
    'RanInt(': [2, (a, b) => { if (!isInt(a) || !isInt(b) || a > b) math('needs whole a≤b'); return a + Math.floor(Math.random() * (b - a + 1)); }],
    'Pol(': [2, (x, y) => { const r = Math.hypot(x, y), t = fromRad(Math.atan2(y, x)); ctx.pair = [['r', r], ['θ', t]]; return r; }],
    'Rec(': [2, (r, t) => { const x = r * cos(t), y = r * sin(t); ctx.pair = [['x', x], ['y', y]]; return x; }]
  };

  const withX = (x, f) => { const old = ctx.vars.X; ctx.vars.X = x; try { return f(); } finally { ctx.vars.X = old; } };

  function integrate(f, a, b) {
    if (a === b) return 0;
    let calls = 0;
    const at = x => { if (++calls > 60000) fail('Time', 'integral will not settle'); return withX(x, f); };
    const piece = (a, b, depth, tol) => { // tanh-sinh, halving the interval if it fails to settle
      const c = (a + b) / 2, h = (b - a) / 2;
      let sum = at(c) * Math.PI / 2, last = NaN, step = 1, tail = 0;
      for (let lv = 0; lv < 8; lv++) {
        for (let k = 1; ; k += lv ? 2 : 1) {
          const t = k * step; if (t > 4) break;
          const u = Math.PI / 2 * Math.sinh(t), q = 1 / (Math.exp(u) * Math.cosh(u)); // 1 - tanh u, without cancellation
          const w = Math.PI / 2 * Math.cosh(t) / Math.cosh(u) ** 2;
          const l = a + h * q, r = b - h * q;
          const p = l !== a ? w * at(l) : 0, m = r !== b ? w * at(r) : 0;
          sum += p + m; tail = Math.max(Math.abs(p), Math.abs(m));
        }
        const now = sum * step * h;
        if (tail * h > 1e-5 * Math.max(1e-9, Math.abs(now))) fail('Time', 'integral blows up'); // e.g. 1/x at 0
        if (lv > 2 && Math.abs(now - last) <= Math.max(tol, 1e-13 * Math.abs(now))) return now;
        last = now; step /= 2;
      }
      if (h < 1e-9 && Math.abs(sum * step * 2 * h) < 1e-9) return last; // a kink pinned to a negligible sliver
      if (depth > 40) fail('Time', 'integral will not settle');
      return piece(a, c, depth + 1, tol) + piece(c, b, depth + 1, tol);
    };
    return ok(piece(a, b, 0, 1e-12));
  }
  function derive(f, x) { // Ridders' extrapolation
    const at = v => withX(v, f), T = [];
    let h = Math.max(Math.abs(x), 1) * .05, best = NaN, e = Infinity;
    for (let i = 0; i < 10; i++, h /= 1.6) {
      T[i] = [(at(x + h) - at(x - h)) / (2 * h)];
      for (let j = 1, k = 2.56; j <= i; j++, k *= 2.56) {
        T[i][j] = (T[i][j - 1] * k - T[i - 1][j - 1]) / (k - 1);
        const d = Math.max(Math.abs(T[i][j] - T[i][j - 1]), Math.abs(T[i][j] - T[i - 1][j - 1]));
        if (d <= e) { e = d; best = T[i][j]; }
      }
    }
    if (!(e < 1e-4 * Math.max(1, Math.abs(best)))) math('no derivative there');
    const r = +best.toPrecision(11);
    return Math.abs(r) < 1e-11 ? 0 : r;
  }
  function series(f, a, b, prod) {
    if (!isInt(a) || !isInt(b) || a > b) math('needs whole a≤b');
    if (b - a > 200000) fail('Time', 'too many terms');
    let r = prod ? 1 : 0;
    for (let i = a; i <= b; i++) { const v = withX(i, f); r = ok(prod ? r * v : r + v); }
    return r;
  }

  const isDigit = t => typeof t === 'string' && /^[0-9.]$/.test(t);
  const POST = t => t === '!' || t === '%' || t === '°' || (typeof t === 'string' && t[0] === '>') || (t && t.t === 'pow');
  const BIN = new Set(['+', '−', '×', '÷', ' mod ', 'P', 'C', '=', ',', ')']);

  function compile(row) {
    let i = 0;
    const peek = () => row[i], eat = t => row[i] === t && (i++, true);
    const minus = t => t === '−' || t === '-';
    const expr = () => {
      let a = term();
      for (; ;) {
        if (eat('+')) { const l = a, r = term(); a = () => add(l(), r()); }
        else if (minus(peek())) { i++; const l = a, r = term(); a = () => add(l(), -r()); }
        else return a;
      }
    };
    const term = () => {
      let a = choose();
      for (; ;) {
        const l = a;
        if (eat('×')) { const r = choose(); a = () => ok(l() * r()); }
        else if (eat('÷')) { const r = choose(); a = () => div(l(), r()); }
        else if (eat(' mod ')) { const r = choose(); a = () => mod(l(), r()); }
        else return a;
      }
    };
    const choose = () => {
      let a = implied();
      for (; ;) {
        const l = a;
        if (eat('P')) { const r = implied(); a = () => perm(l(), r()); }
        else if (eat('C')) { const r = implied(); a = () => comb(l(), r()); }
        else return a;
      }
    };
    // Side by side binds tighter than ÷, so 1÷2π is 1÷(2π)
    const implied = () => {
      let a = signed();
      while (i < row.length && !BIN.has(peek()) && !minus(peek()) && !POST(peek())) { const l = a, r = signed(); a = () => ok(l() * r()); }
      return a;
    };
    const signed = () => { if (minus(peek())) { i++; const r = signed(); return () => -r(); } return postfix(); };
    const number = () => {
      let s = '';
      while (isDigit(peek())) s += row[i++];
      if (!/\d/.test(s) || s.split('.').length > 2) syntax('check the number');
      if (eat('E')) {
        s += 'e'; if (minus(peek())) { i++; s += '-'; } else eat('+');
        let d = ''; while (isDigit(peek())) d += row[i++];
        if (!/^\d+$/.test(d)) syntax('check the exponent');
        s += d;
      }
      const v = +s; ok(v); return () => v;
    };
    const postfix = () => {
      let a = atom();
      while (i < row.length && POST(peek())) {
        const t = row[i++], l = a;
        if (t === '!') a = () => fact(l());
        else if (t === '%') a = () => l() / 100;
        else if (t === '°') {
          let k = 60;
          while (isDigit(peek()) && k <= 3600) { const m = a, n = number(), q = k; eat('°'); a = () => m() + n() / q; k *= 60; }
        }
        else if (t.t === 'pow') { const e = compile(t.s[0]); a = () => pow(l(), e()); }
        else { const c = convMap[t]; a = () => ok(l() * c[1] + (c[2] || 0)); }
      }
      return a;
    };
    const atom = () => {
      const t = peek();
      if (t === undefined) syntax('something is missing');
      if (isDigit(t)) return number();
      i++;
      if (typeof t === 'object') return template(t);
      if (t === '(') { const a = expr(); if (!eat(')') && i < row.length) syntax('check brackets'); return a; }
      if (FN[t]) {
        const [n, f] = FN[t], args = [expr()];
        while (eat(',')) args.push(expr());
        if (!eat(')') && i < row.length) syntax('check brackets');
        if (args.length !== n) syntax(n === 2 ? 'needs two values' : 'needs one value');
        return () => ok(f(...args.map(a => a())));
      }
      if (t === 'π') return () => Math.PI;
      if (t === 'e') return () => Math.E;
      if (t === 'Ans') return () => ctx.Ans;
      if (t === 'PreAns') return () => ctx.Pre;
      if (t === 'Ran#') return () => Math.floor(Math.random() * 1000) / 1000;
      if (t[0] === '@' && t.slice(1) in ctx.vars) { const v = t.slice(1); return () => ctx.vars[v]; }
      if (t in constMap) return () => constMap[t];
      syntax();
    };
    const template = n => {
      const s = n.s.map(compile);
      switch (n.t) {
        case 'frac': return () => div(s[0](), s[1]());
        case 'sqrt': return () => { const v = s[0](); return v < 0 ? math('√ of a negative') : Math.sqrt(v); };
        case 'root': return () => root(s[0](), s[1]());
        case 'abs': return () => Math.abs(s[0]());
        case 'logb': return () => log(s[1](), s[0]());
        case 'int': return () => integrate(s[2], s[0](), s[1]());
        case 'sum': return () => series(s[2], s[0](), s[1](), false);
        case 'prod': return () => series(s[2], s[0](), s[1](), true);
        case 'diff': return () => derive(s[0], s[1]());
      }
      syntax();
    };
    const out = expr();
    if (i < row.length) syntax();
    return out;
  }
  const evaluate = row => { ctx.pair = null; return ok(compile(row)()); };

  // ---- exact forms ----
  function ratio(x, maxDen, tol = 5e-15) {
    let a = Math.abs(x), h0 = 0, h1 = 1, k0 = 1, k1 = 0, y = a;
    for (let n = 0; n < 24; n++) {
      const q = Math.floor(y);
      [h0, h1] = [h1, q * h1 + h0]; [k0, k1] = [k1, q * k1 + k0];
      if (k1 > maxDen) return null;
      if (Math.abs(a - h1 / k1) <= tol * a) return [Math.sign(x) * h1, k1];
      y = 1 / (y - q);
    }
    return null;
  }
  const digits = n => [...String(n)];
  const neg = (s, r) => s < 0 ? ['-', ...r] : r;
  const over = (num, d) => d === 1 ? num : [{ t: 'frac', s: [num, digits(d)] }];
  const pull = n => { let k = 1; for (let i = 2; i * i <= n; i++) while (n % (i * i) === 0) { n /= i * i; k *= i; } return [k, n]; };
  function exact(v) {
    if (v === 0 || isInt(v) || Math.abs(v) > 1e9 || Math.abs(v) < 1e-6) return null;
    const s = Math.sign(v), a = Math.abs(v);
    let q = ratio(a, 99999);
    if (q && String(q[0]).length + String(q[1]).length <= 10) return neg(s, over(digits(q[0]), q[1]));
    q = ratio(a / Math.PI, 999);
    if (q && q[0] < 9999) return neg(s, over([...(q[0] === 1 ? [] : digits(q[0])), 'π'], q[1]));
    q = ratio(a * a, 9999, 1e-14);
    if (q && q[0] < 1e7) {
      const [k, m] = pull(q[0] * q[1]), g = gcd(k, q[1]);
      if (m < 1000) return neg(s, over([...(k / g === 1 ? [] : digits(k / g)), { t: 'sqrt', s: [digits(m)] }], q[1] / g));
    }
    if (a < 100) for (const c of [2, 3, 5, 6, 7, 10, 11, 13, 14, 15, 17, 19, 21, 22, 23, 26, 29, 30, 33, 37, 41])
      for (let d = 1; d <= 12; d++) for (let b = -20; b <= 20; b++) if (b) {
        const p = v * d - b * Math.sqrt(c), k = Math.round(p);
        if (k && Math.abs(k) < 200 && Math.abs(p - k) < 2e-14 * Math.max(1, Math.abs(k), a * d)) {
          const n = Math.abs(b);
          return over([...neg(k, digits(Math.abs(k))), b < 0 ? '−' : '+', ...(n === 1 ? [] : digits(n)), { t: 'sqrt', s: [digits(c)] }], d);
        }
      }
    return null;
  }
  function factors(n) {
    if (!isInt(n) || n < 2 || n > 1e10) return null;
    const out = [];
    for (let p = 2; n > 1; p++) {
      if (p * p > n) p = n;
      let k = 0; while (n % p === 0) { n /= p; k++; }
      if (k) { if (out.length) out.push('×'); out.push(...digits(p)); if (k > 1) out.push({ t: 'pow', s: [digits(k)] }); }
    }
    return out;
  }
  // Decimal text such as "-1.5" or "6.02E23"
  function fmt(v, set = {}) {
    if (v === 0) v = 0;
    const tidy = s => { let [m, e] = s.split('e'); if (m.includes('.')) m = m.replace(/\.?0+$/, ''); return e && +e ? m + 'E' + +e : m; };
    const a = Math.abs(v);
    if (set.fix != null && a < 1e10) { const s = v.toFixed(set.fix); return +s === 0 ? s.replace('-', '') : s; }
    if (a === 0) return '0';
    const p = +v.toPrecision(10), b = Math.abs(p);
    return b >= 1e10 || b < 1e-4 ? tidy(p.toExponential(9)) : tidy(p.toFixed(Math.min(20, Math.max(0, 9 - Math.floor(Math.log10(b))))));
  }
  function eng(v, shift = 0) {
    if (!v) return '0E0';
    const e = Math.floor(Math.floor(Math.log10(Math.abs(v)) + 1e-12) / 3) * 3 + shift;
    return fmt(+(v / 10 ** e).toPrecision(10)).replace(/E.*/, '') + 'E' + e;
  }
  function dms(v) {
    if (Math.abs(v) > 1e7) return null;
    let s = Math.round(Math.abs(v) * 360000) / 100;
    const d = Math.floor(s / 3600); s -= d * 3600; const m = Math.floor(s / 60); s = +(s - m * 60).toFixed(2);
    return neg(v, [...digits(d), '°', ...digits(m), '°', ...digits(s), '°']);
  }

  // ---- solvers ----
  function solve(left, right, x0) {
    const f = x => { try { return withX(x, () => left() - (right ? right() : 0)); } catch (e) { if (e.kind === 'Syntax') throw e; return NaN; } };
    const size = x => { try { return Math.max(1e-300, Math.abs(withX(x, left)), right ? Math.abs(withX(x, right)) : 0); } catch { return 1; } };
    const good = x => { const y = Math.abs(f(x)); return y <= 1e-12 * Math.max(1, size(x)); };
    const polish = x => { for (const n of [6, 9, 12, 14]) { const r = +x.toPrecision(n); if (Math.abs(r - x) <= 1e-7 * Math.max(1, Math.abs(x)) && Math.abs(f(r)) <= Math.min(Math.abs(f(x)), 1e-13)) return r; } return Math.abs(x) < 1e-12 && good(0) ? 0 : x; };
    const starts = [x0, x0 + 1, x0 - 1, 1, -1, .5, 5, -5, 20, -20, 100, -100, 1000];
    for (const s of starts) {
      let x = s;
      for (let n = 0; n < 60; n++) {
        const y = f(x); if (!Number.isFinite(y)) break;
        if (y === 0) return polish(x);
        const h = 1e-6 * Math.max(1, Math.abs(x)), d = (f(x + h) - f(x - h)) / (2 * h);
        if (!d || !Number.isFinite(d)) break;
        const nx = x - y / d;
        if (Math.abs(nx - x) <= 1e-15 * Math.max(1, Math.abs(nx)) || (n > 40 && good(nx))) { x = nx; break; }
        x = nx;
      }
      if (Number.isFinite(x) && good(x)) return polish(x);
    }
    for (let k = -400; k < 400; k++) { // sign-change scan
      let a = k / 4, b = a + .25, fa = f(a), fb = f(b);
      if (!(fa * fb < 0)) continue;
      for (let n = 0; n < 80; n++) { const m = (a + b) / 2, y = f(m); if (y * fa > 0) { a = m; fa = y; } else b = m; }
      if (good(b)) return polish(b);
    }
    fail('Solve', 'no solution found');
  }
  const snap = x => { const r = +x.toPrecision(12); return Math.abs(r - Math.round(r)) < 1e-11 ? Math.round(r) + 0 : x; };
  function quadratic(a, b, c) { // [[re, im], ...]
    if (!a) math('a must not be 0');
    const d = b * b - 4 * a * c;
    if (d < 0) { const i = Math.sqrt(-d) / Math.abs(2 * a), r = -b / (2 * a) + 0; return [[r, i], [r, -i]]; }
    if (d === 0) return [[-b / (2 * a) + 0, 0]];
    const q = -(b + (b < 0 ? -1 : 1) * Math.sqrt(d)) / 2;
    return [q / a, c / q].sort((x, y) => y - x).map(x => [x + 0, 0]);
  }
  function cubic(a, b, c, d) {
    if (!a) math('a must not be 0');
    const t = -b / (3 * a) + 0, near = (p, q) => Math.abs(p - q) <= 1e-13 * Math.max(Math.abs(p), Math.abs(q));
    if (near(c, 3 * a * t * t) && near(d, -a * t * t * t)) return [[t, 0]]; // triple root: bisection would only find it roughly
    const f = x => ((a * x + b) * x + c) * x + d;
    let hi = 1 + Math.max(Math.abs(b), Math.abs(c), Math.abs(d)) / Math.abs(a), lo = -hi;
    const s = Math.sign(a);
    for (let n = 0; n < 200; n++) { const m = (lo + hi) / 2; if (f(m) * s > 0) hi = m; else lo = m; }
    const x = snap((lo + hi) / 2), B = b + a * x, C = c + B * x;
    let D = B * B - 4 * a * C;
    const rest = Math.abs(D) < 1e-9 * Math.max(B * B, Math.abs(4 * a * C), 1e-300) ? [[-B / (2 * a), 0]] : quadratic(a, B, C);
    const all = [[x, 0], ...rest].map(([r, i]) => [snap(r), i]);
    return all.filter((r, i) => all.findIndex(q => Math.abs(q[0] - r[0]) < 1e-7 * Math.max(1, Math.abs(r[0])) && Math.abs(q[1] - r[1]) < 1e-9) === i);
  }
  function linear(m) { // rows of coefficients | constant
    m = m.map(r => r.slice()); const n = m.length;
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c; r < n; r++) if (Math.abs(m[r][c]) > Math.abs(m[p][c])) p = r;
      if (Math.abs(m[p][c]) < 1e-12) fail('Solve', 'no single solution');
      [m[c], m[p]] = [m[p], m[c]];
      for (let r = 0; r < n; r++) if (r !== c) { const k = m[r][c] / m[c][c]; for (let j = c; j <= n; j++) m[r][j] -= k * m[c][j]; }
    }
    return m.map((r, i) => snap(r[n] / r[i]));
  }
  function stats(rows, two) {
    const xs = rows.map(r => r[0]), n = xs.length;
    if (!n) fail('Stat', 'enter some data first');
    const sum = a => a.reduce((p, q) => p + q, 0);
    const one = (a, s) => {
      const t = sum(a), m = t / n, v = sum(a.map(x => (x - m) ** 2));
      return [[s + ' mean', m], ['Σ' + s, t], ['Σ' + s + '²', sum(a.map(x => x * x))], ['σ' + s, Math.sqrt(v / n)], ...(n > 1 ? [['s' + s, Math.sqrt(v / (n - 1))]] : [])];
    };
    if (!two) {
      const o = xs.slice().sort((a, b) => a - b), med = a => a.length % 2 ? a[a.length >> 1] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2, h = n >> 1;
      return [...one(xs, 'x'), ['n', n], ['min', o[0]], ['Q1', n > 1 ? med(o.slice(0, h)) : o[0]], ['median', med(o)], ['Q3', n > 1 ? med(o.slice(n - h)) : o[0]], ['max', o[n - 1]]];
    }
    const ys = rows.map(r => r[1]), mx = sum(xs) / n, my = sum(ys) / n;
    const sxy = sum(xs.map((x, i) => (x - mx) * (ys[i] - my))), sxx = sum(xs.map(x => (x - mx) ** 2)), syy = sum(ys.map(y => (y - my) ** 2));
    if (!sxx) fail('Stat', 'x values are all equal');
    const b = sxy / sxx;
    return [['a', my - b * mx], ['b', b], ...(syy ? [['r', sxy / Math.sqrt(sxx * syy)]] : []), ['n', n], ...one(xs, 'x'), ...one(ys, 'y'), ['Σxy', sum(xs.map((x, i) => x * ys[i]))]];
  }

  // ---- 32-bit whole numbers for Base-N ----
  function baseEval(row, base, ans = 0) {
    let i = 0;
    const lim = v => v > 2147483647n || v < -2147483648n ? math('over 32 bits') : v;
    const eat = t => row[i] === t && (i++, true);
    const bin = (next, ops) => () => { let a = next(); for (; ;) { const f = ops[row[i]]; if (!f) return a; i++; a = lim(f(a, next())); } };
    const unary = () => {
      if (eat('-') || eat('−')) return lim(-unary());
      if (eat('Not ')) return ~unary();
      if (eat('(')) { const v = or(); if (!eat(')') && i < row.length) syntax('check brackets'); return v; }
      if (eat('Ans')) return BigInt(ans);
      let v = 0n, n = 0;
      while (/^[0-9A-F]$/.test(row[i] || '')) { const d = parseInt(row[i++], 16); if (d >= base) syntax('digit not in this base'); v = v * BigInt(base) + BigInt(d); n++; if (v > 0xffffffffn) math('over 32 bits'); }
      if (!n) syntax('something is missing');
      return base === 10 ? lim(v) : BigInt.asIntN(32, v);
    };
    const mul = bin(unary, { '×': (a, b) => a * b, '÷': (a, b) => b ? a / b : math("can't divide by 0") });
    const sum = bin(mul, { '+': (a, b) => a + b, '−': (a, b) => a - b, '-': (a, b) => a - b });
    const and = bin(sum, { ' and ': (a, b) => a & b });
    const or = bin(and, { ' or ': (a, b) => a | b, ' xor ': (a, b) => a ^ b });
    const v = or(); if (i < row.length) syntax();
    return Number(v);
  }
  const inBase = (v, b) => b === 10 ? String(v) : (v >>> 0).toString(b).toUpperCase();

  return { ctx, FN, CONSTS, CONVS, compile, evaluate, exact, factors, fmt, eng, dms, solve, quadratic, cubic, linear, stats, baseEval, inBase, POST, isDigit };
})();
if (typeof module !== 'undefined') module.exports = Engine;
