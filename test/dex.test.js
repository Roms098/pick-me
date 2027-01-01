// The PYDEX practice market: the money must always add up, and the plan numbers must match the rules shown on screen.
const test = require('node:test'), assert = require('node:assert'), Sim = require('../dex/sim.js');
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
const start = (seed, o = {}) => Sim.create({ seed, now: 1.8e12, warm: 300, cash: 5, ...o });
const adds = () => { const { w, start } = Sim.S; near(start + w.pnl, w.cash + w.pos.reduce((s, p) => s + p.cost, 0)); };

test('deposits plus profit equal cash plus what open positions cost', () => {
  for (const seed of [1, 2, 3]) {
    start(seed, { copies: true });
    for (let i = 0; i < 600; i++) { Sim.step(1); if (i % 40 === 0) { const t = Sim.S.tokens[i % Sim.S.tokens.length]; Sim.buy(t.id, 0.05); if (i % 80 === 0) Sim.sell(t.id, 50); } if (i === 300) Sim.addFunds(2); }
    adds(); Sim.stop(); adds();
    assert.equal(Sim.S.mode, 'stop'); assert.ok(Sim.S.w.pos.every(p => p.src === 'manual')); assert.ok(Sim.S.w.cash >= 0);
  }
});
test('a buy is refused without enough SOL, with no amount, or over the slippage limit', () => {
  start(4); const t = Sim.S.tokens.find(t => t.stage === 'new'), c = Sim.S.w.cash;
  assert.ok(Sim.buy(t.id, 50).err); assert.ok(Sim.buy(t.id, 0).err); assert.ok(Sim.buy(t.id, NaN).err); assert.ok(Sim.buy(t.id, 4, { slip: 0.1 }).err); assert.ok(Sim.sell(t.id, 100).err); assert.equal(Sim.S.w.cash, c);
});
test('a stopped or paused agent opens nothing', () => {
  for (const mode of ['stop', 'pause']) { start(5, { copies: true }); Sim.S.mode = mode; const n = Sim.S.w.entries; for (let i = 0; i < 300; i++) Sim.step(1); assert.equal(Sim.S.w.entries, n); }
});
test('saving and loading keeps the account, and leaves no tokens missing', () => {
  start(6, { copies: true }); const j = Sim.save(), a = Sim.S, v = Sim.value(), n = a.tokens.length;
  Sim.load(j, a.now + 3600e3); near(Sim.S.w.cash, a.w.cash); near(Sim.value(), v, 1e-3); assert.equal(Sim.S.tokens.length, n);
  for (let i = 0; i < 200; i++) Sim.step(1); adds();
});
test('limit orders wait for their price', () => {
  start(7); Sim.S.mode = 'pause'; const t = Sim.S.tokens.find(t => t.stage === 'old'); Sim.S.orders.push({ tid: t.id, side: 'Buy', mc: t.mc * 100, up: true, amt: 0.1, opt: {} }, { tid: t.id, side: 'Buy', mc: t.mc * 2, up: false, amt: 0.1, opt: {} });
  Sim.step(1); assert.equal(Sim.S.orders.length, 1); assert.ok(Sim.S.w.pos.some(p => p.tid === t.id && p.src === 'manual'));
});
test('presets agree with the numbers in the strategy screens', () => {
  for (const [k, entry, loss, win] of [['Early', .101, .029, .101], ['Final stretch', .251, .046, .142], ['Migration', .501, .07, .214]]) { const p = Sim.plan(Sim.PRESETS[k]); near(p.entry, entry, 1e-3); near(p.loss, loss, 1.5e-3); near(p.win, win, 1.5e-3); assert.deepEqual(Sim.problems(Sim.PRESETS[k]), []); }
  assert.ok(Sim.problems({ ...Sim.PRESETS.Early, tp2: 10 }).length);
});
