// Run: node engine.test.js
const E = require('./engine.js'), assert = require('assert');
const T = (t, ...s) => ({ t, s: s.map(r => typeof r === 'string' ? tok(r) : r) });
function tok(s) { const out = []; const all = [...Object.keys(E.FN), 'Ans', 'Ran#', ' mod ', '@X', '@A'].sort((a, b) => b.length - a.length); while (s) { const k = all.find(k => s.startsWith(k)) || [...s][0]; out.push(k); s = s.slice(k.length); } return out; }
const r = (...p) => p.flatMap(x => typeof x === 'string' ? tok(x) : [x]);
const near = (row, v, tol = 1e-12) => { const g = E.evaluate(row); assert(Math.abs(g - v) <= tol * Math.max(1, Math.abs(v)), `${JSON.stringify(row)} gave ${g}, wanted ${v}`); };
const bad = (row, kind) => assert.throws(() => E.evaluate(row), e => e.kind === kind, JSON.stringify(row));
const show = v => { const f = x => x.map(n => typeof n === 'string' ? n : n.t + '[' + n.s.map(f).join('|') + ']').join(''); const x = E.exact(v); return x && f(x); };

near(r('1+2×3'), 7); near(r('6÷2(1+2)'), 1); near(r('-2', T('pow', '2')), -4); near(r('(-2)', T('pow', '2')), 4);
near(r('0.3−0.2−0.1'), 0, 0); near(r('2×-3'), -6); near(r('5!'), 120); near(r('5C2'), 10); near(r('5P2'), 20); near(r('200×15%'), 30);
near(r('1.5E3+1'), 1501); near(r('2E-3'), .002); near(r('2°30°'), 2.5); near(r('(-7) mod 3'), 2);
near(r('2', T('pow', ['3', T('pow', '2')])), 512); near(r('(-8)', T('pow', [T('frac', '1', '3')])), -2);
near(r('sin(30)'), .5, 0); near(r('sin(180)'), 0, 0); near(r('cos(60)'), .5, 0); near(r('tan(45)'), 1, 0); near(r('cos(90)'), 0, 0); near(r('sin(-90)'), -1, 0); near(r('sin(47)'), Math.sin(47 * Math.PI / 180)); near(r('cos(120'), -.5, 0);
bad(r('tan(90)'), 'Math'); bad(r('1÷0'), 'Math'); bad(r('1+'), 'Syntax'); bad(r('1.2.3'), 'Syntax'); bad(r('2)'), 'Syntax'); bad(r(T('sqrt', '-1')), 'Math'); bad(r(T('frac', '1', '')), 'Syntax');
E.ctx.angle = 'R'; near(r('sin(π)'), 0, 0); near(r('sin(π÷6)'), .5, 0); near(r('tan(1)'), Math.tan(1)); near(r('cos(1)'), Math.cos(1)); E.ctx.angle = 'D';
near(r(T('int', '0', '1', ['@X', T('pow', '2')])), 1 / 3); near(r(T('int', '0', '1', [T('frac', '1', [T('sqrt', ['@X'])])])), 2, 1e-6);
near(r(T('int', '-1', '2', [T('abs', ['@X'])])), 2.5, 1e-10); bad(r(T('int', '0', '1', [T('frac', '1', ['@X'])])), 'Time');
near(r(T('sum', '1', '100', ['@X'])), 5050); near(r(T('prod', '1', '5', ['@X'])), 120); near(r(T('diff', ['@X', T('pow', '3')], '2')), 12, 1e-10);
near(r(T('logb', '2', '8')), 3, 0); near(r(T('root', '3', '27')), 3, 0); near(r('log(1000)'), 3); near(r('GCD(12,18)'), 6); near(r('LCM(4,6'), 12); near([...'100', '>°C▸°F'], 212); near([...'212', '>°F▸°C'], 100);
assert.equal(show(.75), 'frac[3|4]'); assert.equal(show(Math.sqrt(8)), '2sqrt[2]'); assert.equal(show(-Math.sqrt(3) / 2), '-frac[sqrt[3]|2]'); assert.equal(show(Math.PI / 6), 'frac[π|6]');
assert.equal(show((1 + Math.sqrt(5)) / 2), 'frac[1+sqrt[5]|2]'); assert.equal(show(Math.sin(1)), null); assert.equal(show(Math.E), null); assert.equal(show(1 / 3), 'frac[1|3]');
let rnd = 0; for (let i = 0; i < 3000; i++) if (E.exact(Math.random() * 50)) rnd++; assert.equal(rnd, 0);
assert.equal(E.fmt(1 / 3), '0.3333333333'); assert.equal(E.fmt(6.02214076e23), '6.02214076E23'); assert.equal(E.fmt(.1 + .2), '0.3'); assert.equal(E.fmt(1e10), '1E10'); assert.equal(E.fmt(9999999999), '9999999999'); assert.equal(E.fmt(100), '100'); assert.equal(E.fmt(.00012), '0.00012'); assert.equal(E.fmt(2.5, { fix: 3 }), '2.500'); assert.equal(E.fmt(9.99999999999), '10');
assert.equal(E.eng(12345), '12.345E3'); assert.equal(E.eng(.00012), '120E-6'); assert.equal(E.dms(2.5).join(''), '2°30°0°'); assert.equal(JSON.stringify(E.factors(360)), JSON.stringify(['2', T('pow', '3'), '×', '3', T('pow', '2'), '×', '5']));
const sol = (l, q, x) => E.solve(E.compile(l), q && E.compile(q), x);
assert.equal(sol(r('@X', T('pow', '2')), r('2@X+3'), 2), 3); assert(Math.abs(sol(r('3@X−7'), null, 0) - 7 / 3) < 1e-14); assert(Math.abs(sol(r('cos(@X)'), r('@X'), 0) - .99984774) < 1e-7); assert.throws(() => sol(r('@X', T('pow', '2'), '+1'), null, 0), e => e.kind === 'Solve');
assert.deepEqual(E.quadratic(1, -5, 6), [[3, 0], [2, 0]]); assert.deepEqual(E.quadratic(1, 0, 4), [[0, 2], [0, -2]]); assert.deepEqual(E.quadratic(1, 0, 0), [[0, 0]]);
assert.deepEqual(E.cubic(1, -6, 11, -6).map(x => x[0]).sort(), [1, 2, 3]); assert.equal(E.cubic(1, 0, 0, -1).length, 3); assert.deepEqual(E.cubic(1, -3, 3, -1), [[1, 0]]);
assert.deepEqual(E.cubic(2, 0, 0, 0), [[0, 0]]); assert.deepEqual(E.cubic(8, 12, 6, 1), [[-.5, 0]]); assert.deepEqual(E.cubic(1, -4, 5, -2), [[2, 0], [1, 0]]);
assert.deepEqual(E.linear([[1, 1, 3], [1, -1, 1]]), [2, 1]); assert.throws(() => E.linear([[1, 1, 3], [2, 2, 1]]));
const st = Object.fromEntries(E.stats([[1], [2], [3], [4]])); assert.equal(st['x mean'], 2.5); assert.equal(st.median, 2.5); assert.equal(st.Q1, 1.5);
const rg = Object.fromEntries(E.stats([[1, 3], [2, 5], [3, 7]], true)); assert(Math.abs(rg.a - 1) < 1e-12 && Math.abs(rg.b - 2) < 1e-12 && Math.abs(rg.r - 1) < 1e-12);
assert.equal(E.baseEval([...'FF+1'], 16), 256); assert.equal(E.inBase(-1, 16), 'FFFFFFFF'); assert.equal(E.baseEval([...'FFFFFFFF'], 16), -1); assert.equal(E.baseEval(['6', ' and ', '3'], 10), 2); assert.throws(() => E.baseEval(['2'], 2));
console.log('engine: all checks passed');
