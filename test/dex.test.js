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

/* ---------- live prices ---------- */
const Live = require('../dex/live.js'), CA = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', T0 = 1.8e12;
const pair = (o = {}) => ({ chainId: 'solana', dexId: 'pumpswap', pairAddress: 'P1', baseToken: { address: CA, name: 'Bonk', symbol: 'BONK' }, priceUsd: '0.0003', marketCap: 300000, liquidity: { usd: 60000 }, volume: { m5: 9000, h1: 90000, h24: 5e5 }, txns: { m5: { buys: 80, sells: 40 }, h1: { buys: 900, sells: 500 } }, priceChange: { m5: 4, h1: 20 }, pairCreatedAt: T0 - 3.6e6, info: { imageUrl: 'https://cdn.dexscreener.com/a.png', socials: [{ type: 'twitter' }], websites: [{}] }, ...o });
const live = () => { Sim.create({ live: true, now: T0, cash: 1 }); Sim.feed(Live.parsePairs([pair()], 60, T0), T0); return Sim.S.tokens[0]; };
test('a live listing keeps its real numbers, and bad or hostile ones are dropped', () => {
  const [t] = Live.parsePairs([pair({ liquidity: { usd: 5 }, marketCap: 1 }), pair()], 60, T0);
  assert.deepEqual([t.mc, t.liq, t.stage, t.b5, t.c5, t.soc.join()], [300000, 60000, 'migrated', 80, 0.04, 'X,WEB']);
  assert.equal(Live.parsePairs([pair({ chainId: 'base' }), pair({ priceUsd: null }), pair({ marketCap: 1 }), pair({ baseToken: { address: '"><img>' } }), null], 60, T0).length, 0);
  assert.equal(Live.parsePairs([pair({ info: { imageUrl: 'javascript:alert(1)' } })], 60, T0)[0].img, '');
});
test('live facts that are missing are never guessed, and the agent waits for the important ones', () => {
  const t = live(), cfg = Sim.playbook(Sim.S.w.cfg, 'migrated'); for (const k of ['holders', 'top10', 'dev', 'snipe', 'mint', 'freeze']) assert.equal(t[k], null);
  for (const i of [3, 5, 19, 20]) assert.ok(Sim.check(t, cfg).includes(i)); assert.ok(!Sim.check(t, cfg).includes(6)); assert.equal(Sim.shown(t, 6), 'no data');
  Sim.info(CA, { ...Live.parseInfo({ data: { attributes: { holders: { count: 2000, distribution_percentage: { top_10: '15' } }, mint_authority: 'no', freeze_authority: 'yes' } } }) });
  const f = Sim.check(t, cfg); assert.ok(!f.includes(3) && !f.includes(5) && !f.includes(19)); assert.ok(f.includes(20));
  assert.deepEqual(Live.parseMints({ result: { value: [{ data: { parsed: { info: { mintAuthority: null, freezeAuthority: 'x' } } } }, null] } }, ['a', 'b']), [['a', { mint: true, freeze: false }]]);
});
test('nothing is bought or sold on an old live price, and live money adds up', () => {
  const t = live(); assert.ok(!Sim.buy(t.id, 0.1).err); adds(); Sim.step({ now: T0 + 25000, sec: 1 });
  assert.ok(Sim.buy(t.id, 0.1).err); const n = Sim.S.w.pos.length; Sim.feed(Live.parsePairs([pair({ priceUsd: '0.0006', marketCap: 600000 })], 60, T0), T0 + 26000);
  assert.ok(Sim.posValue(Sim.S.w.pos[0]) > 0.17); assert.ok(!Sim.sell(t.id, 100).err); adds(); assert.equal(n, 1); assert.ok(Sim.S.w.pnl > 0);
});
