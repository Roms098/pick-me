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

/* ---------- real swaps: every way a bad trade could reach Phantom, or be counted wrongly ---------- */
const Real = require('../dex/real.js'), OWN = new Uint8Array(32).fill(7), ME = Real.b58(OWN), ATA = Real.b58(new Uint8Array(32).fill(9)), TP = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', SOLM = 'So11111111111111111111111111111111111111112';
const un58 = s => { let n = 0n; for (const c of s) n = n * 58n + BigInt('123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'.indexOf(c)); const b = []; while (b.length < 32) { b.unshift(Number(n & 255n)); n >>= 8n; } return b; };
const makeTx = (o = {}) => Uint8Array.from([o.sigs ?? 1, ...new Array(64 * (o.sigs ?? 1)).fill(o.sig || 0), 0x80, o.sigs ?? 1, 0, 1, 3, ...(o.owner || OWN), ...new Array(32).fill(9), ...un58(TP), ...new Array(32).fill(1), 1, 2, 1, 0, 1, o.op ?? 17, 0]);
function rig(o = {}) {
  const t = live(); t.mint = t.freeze = true; t.seen = Sim.S.now; const mem = { ...(o.mem || {}) }, calls = [], told = []; let clock = T0, bal = o.bal ?? 0n;
  const ok = j => ({ ok: true, status: 200, json: async () => j }), out = 3e7, buyOut = '20000000000'; // 0.1 SOL at $60 buys 20,000 coins at $0.0003
  Real.use({ now: () => clock, wait: async () => {}, sim: Sim, store: { getItem: k => mem[k] ?? null, setItem: (k, v) => { if (o.full) throw Error('full'); mem[k] = v; } }, P: { address: ME, watch: false, sol: o.sol ?? 2 }, tell: (...a) => told.push(a), changed() {}, sign: async b => { calls.push('sign'); if (o.no) throw Error('You said no in Phantom. Nothing was sent.'); const c = b.slice(); c.fill(5, 1, 65); return c; },
    fetch: async (u, q) => {
      if (u.includes('/order')) { calls.push('order'); const s = new URL(u).searchParams, buy = s.get('inputMint') === SOLM; return ok({ inputMint: s.get('inputMint'), outputMint: s.get('outputMint'), inAmount: s.get('amount'), outAmount: buy ? buyOut : '98000000', otherAmountThreshold: buy ? '19000000000' : '93000000', slippageBps: 500, feeBps: 10, priceImpact: -0.1, signatureFeeLamports: 5000, prioritizationFeeLamports: 1000, rentFeeLamports: 0, lastValidBlockHeight: '100', requestId: 'r1', transaction: Real.to64(makeTx(o.tx)), ...o.order }); }
      if (u.includes('/execute')) { calls.push('execute'); if (o.drop) throw Error('network'); return ok(o.exec || { status: 'Success', code: 0, totalInputAmount: '100000000', totalOutputAmount: '19900000000' }); }
      const m = JSON.parse(q.body); calls.push(m.method); const tb = a => [{ owner: ME, mint: CA, accountIndex: 1, uiTokenAmount: { amount: String(a), decimals: 6 } }];
      if (m.method === 'simulateTransaction') return ok({ result: { value: { err: null, preBalances: [2e9], postBalances: [o.side === 'sell' ? 2e9 + 97e6 : 2e9 - 100006000], preTokenBalances: tb(o.side === 'sell' ? 19900000000 : 0), postTokenBalances: tb(o.side === 'sell' ? 0 : 20000000000), loadedAddresses: {}, ...o.simu } } });
      if (m.method === 'getMultipleAccounts') return ok({ result: { value: [{ data: { parsed: { info: { owner: ME, tokenAmount: { amount: String(bal) } } } } }] } });
      if (m.method === 'getSignatureStatuses') return ok({ result: { value: [o.status ?? null] } }); if (m.method === 'getBlockHeight') return ok({ result: o.height ?? 50 }); throw Error(m.method);
    } });
  Object.assign(Real.R, { plan: null, tip: null, hist: [] }); Real.load(); Real.R.on = true; Real.set('max', 0.2); Real.set('day', 0.25); return { t, calls, told, mem, o, tick: ms => { clock += ms; }, bal: v => { bal = v; } };
}
test('a real buy is rehearsed, signed once, sent once and counted with its fees', async () => {
  const r = rig(), p = await Real.prepare('buy', r.t, 0.1); assert.equal(p.state, 'ready', p.err); assert.ok(!r.calls.includes('sign') && !r.calls.includes('execute')); near(p.net, 0.100006);
  await Promise.all([Real.approve(), Real.approve()]); assert.equal(r.calls.filter(c => c === 'sign').length, 1); assert.equal(r.calls.filter(c => c === 'execute').length, 1);
  const { list } = Real.holdings(); assert.equal(list[0].raw, 19900000000n); near(list[0].cost, 0.100006); near(Real.spent(), 0.1); assert.equal(JSON.parse(r.mem['pydex.real']).on, undefined);
  assert.equal(Real.R.plan.state, 'done'); await Real.approve(); assert.equal(r.calls.filter(c => c === 'sign').length, 1);
  assert.match((await Real.prepare('buy', r.t, 0.16)).err, /24 hours/); r.tick(25 * 36e5); assert.equal(Real.spent(), 0);
  r.o.side = 'sell'; r.bal(19900000000n); r.o.exec = { status: 'Success', code: 0, totalInputAmount: '19900000000', totalOutputAmount: '98000000' }; const s = await Real.prepare('sell', r.t, 100); assert.equal(s.state, 'ready', s.err); await Real.approve(); assert.equal(Real.holdings().list.length, 0); near(Real.holdings().won, 0.097 - 0.100006);
});
test('unsafe or dishonest trades never reach Phantom', async () => {
  const bad = { 'two signers': { tx: { sigs: 2 } }, 'another wallet': { tx: { owner: new Uint8Array(32).fill(8) } }, 'control of coins': { tx: { op: 4 } }, 'other amount': { order: { inAmount: '900000000' } }, 'other coin': { order: { outputMint: SOLM } }, 'looser slippage': { order: { slippageBps: 5000 } }, 'takes more SOL': { simu: { postBalances: [1e9] } }, 'hides SOL spent as unwrapping': { simu: { postBalances: [2e9 + 1e9], preTokenBalances: [{ owner: ME, mint: SOLM, accountIndex: 1, uiTokenAmount: { amount: '5000000000', decimals: 9 } }] } }, 'gives too few': { simu: { postTokenBalances: [] } }, 'would fail': { simu: { err: { InstructionError: [] } } }, 'no rehearsal': { simu: { preBalances: null } }, 'terrible price': { order: { outAmount: '9000000000', otherAmountThreshold: '8900000000' } },
    'takes another coin': { simu: { preTokenBalances: [{ owner: ME, mint: 'X', accountIndex: 2, uiTokenAmount: { amount: '5', decimals: 0 } }] } }, 'no transaction': { order: { transaction: '', errorCode: 1 } }, 'broken': { order: { transaction: 'AQID' } } };
  for (const k in bad) { const r = rig(bad[k]), p = await Real.prepare('buy', r.t, 0.1); assert.equal(p.state, 'bad', k); assert.ok(p.err, k); await Real.approve(); assert.ok(!r.calls.includes('sign'), k); }
});
test('limits, missing facts and old prices stop a real buy before any request', async () => {
  const tries = [[{}, 0.21, /per trade/], [{ sol: 0.05 }, 0.1, /Not enough/], [{}, 0, /amount/], [{}, NaN, /./]];
  for (const [o, a, re] of tries) { const r = rig(o), p = await Real.prepare('buy', r.t, a); assert.equal(p.state, 'bad'); assert.match(p.err, re); assert.ok(!r.calls.length); }
  for (const f of [t => { t.freeze = false; }, t => { t.mint = null; }, t => { t.seen = 0; }, () => { Real.R.on = false; }]) { const r = rig(); f(r.t); assert.equal((await Real.prepare('buy', r.t, 0.1)).state, 'bad'); assert.ok(!r.calls.length); }
  const r = rig(); await Real.prepare('buy', r.t, 0.1); r.tick(31000); await Real.approve(); assert.ok(!r.calls.includes('sign')); assert.equal(Real.R.plan.state, 'ready');
});
test('saying no, or a browser that cannot save, sends nothing', async () => {
  let r = rig({ no: true }); await Real.prepare('buy', r.t, 0.1); await Real.approve(); assert.ok(!r.calls.includes('execute')); assert.equal(Real.R.hist.length, 0); assert.match(Real.R.plan.err, /said no/);
  r = rig({ full: true }); await Real.prepare('buy', r.t, 0.1); await Real.approve(); assert.ok(!r.calls.includes('sign'));
});
test('a lost answer is checked on the chain, never sent twice, and blocks the next trade', async () => {
  const go = async o => { const r = rig({ drop: true, ...o }); await Real.prepare('buy', r.t, 0.1); await Real.approve(); await new Promise(f => setTimeout(f, 20)); return r; };
  let r = await go({}); assert.equal(Real.waiting().status, 'sent'); near(Real.spent(), 0.1); assert.match((await Real.prepare('buy', r.t, 0.01)).err, /Wait/); assert.equal(r.calls.filter(c => c === 'execute').length, 1);
  r.o.status = { err: null, confirmationStatus: 'confirmed' }; await Real.settle(); assert.equal(Real.R.hist[0].status, 'ok');
  await go({ status: { err: {} } }); assert.equal(Real.R.hist[0].status, 'failed'); assert.equal(Real.spent(), 0); assert.equal(Real.holdings().list.length, 0);
  await go({ height: 200 }); assert.match(Real.R.hist[0].note, /expired/);
});
test('the agent can only suggest, within your limits', () => {
  const r = rig(); Real.suggest('buy', r.t, 'x'); assert.equal(Real.R.tip.amt, 0.2); assert.ok(!r.calls.length); Real.off(); assert.equal(Real.R.tip, null); Real.suggest('buy', r.t, 'x'); assert.equal(Real.R.tip, null);
});

test('order flow: sold and bought per price, only from real trades', () => {
  const Flow = require('../dex/flow.js'), T = 1.8e12, tr = (s, buy, usd, mc) => ({ at: T + s * 1000, buy, usd, mc });
  const F = Flow.build([tr(1, true, 100, 1000), tr(2, false, 20, 990), tr(5, true, 60, 1010), tr(130, false, 50, 1005)], 60, 3, 10), [a, b, c] = F.bars;
  assert.equal(F.bars.length, 3); assert.equal(a.buy, 160); assert.equal(a.sell, 20); assert.equal(a.delta, 140); assert.equal(a.o, 1000); assert.equal(a.c, 1010);
  assert.equal(b.n, 0); assert.deepEqual(b.levels, []); assert.equal(c.delta, -50);
  assert.equal(a.levels.reduce((s, l) => s + l.buy + l.sell, 0), 180); assert.ok(a.levels.find(l => l.i === a.poc).buy === 100);
  assert.deepEqual(Flow.build([], 60), { bars: [], step: 0 }); assert.equal(Flow.big([tr(1, true, 9, 9)]).min, null);
  const big = Flow.big([...Array.from({ length: 20 }, (_, i) => tr(i, true, 10, 1000)), tr(30, false, 900, 1000)]); assert.ok(big.l.some(t => t.usd === 900)); assert.equal(Flow.sum([tr(1, true, 75, 1), tr(2, false, 25, 1)], T).share, .75);
});

test('trades are collected once and survive a short reply', () => {
  const t = { pool: 'tapetest' }, x = (id, ago) => ({ id, at: Date.now() - ago, buy: true, usd: 1, mc: 1 });
  Live.keepTape(t.pool, [x('a', 3000), x('b', 2000)]); Live.keepTape(t.pool, [x('b', 2000), x('c', 1000), x('old', 9e7)]); assert.deepEqual(Live.tape(t).map(v => v.id), ['c', 'b', 'a']);
});

test('RugCheck: pools are not holders, danger flags stop the agent', () => {
  const j = { token: { supply: 1000, mintAuthority: null, freezeAuthority: null }, creator: 'CR', creatorBalance: 60, totalHolders: 12, score_normalised: 40, knownAccounts: { PO: { name: 'Pump Fun AMM', type: 'AMM' }, CR: { name: 'Creator', type: 'CREATOR' } }, topHolders: [{ address: 'x', owner: 'PO', pct: 50 }, { address: 'y', owner: 'CR', pct: 6 }, { address: 'z', owner: 'ZZ', pct: 5 }], markets: [{ pubkey: 'P1', lp: { lpLockedPct: 0 } }, { pubkey: 'P2', lp: { lpLockedPct: 100 } }], risks: [{ name: 'Large Amount of LP Unlocked', level: 'danger' }, { name: 'Copycat token', level: 'warn' }], creatorTokens: [1, 2, 3] };
  const d = Live.parseReport(j, 'P1', false); assert.equal(d.top10, 11); assert.equal(d.dev, 6); assert.equal(d.lp, 0); assert.equal(d.mint, true); assert.equal(d.rc.made, 3); assert.deepEqual(d.rc.danger, ['Large Amount of LP Unlocked']); assert.equal(d.who[1].tag, 'Creator');
  assert.deepEqual(Live.parseReport(j, 'P1', true).rc.danger, []); assert.equal(Live.parseReport(j, 'P2', false).lp, 100); assert.equal(Live.parseReport({}, 'P1'), null); assert.equal(Live.parseReport(null), null);
  assert.ok(Live.parseReport({ ...j, token_extensions: { permanentDelegate: {} }, transferFee: { pct: 5 } }, 'P2', false).rc.danger.length >= 2);
  assert.ok(Sim.isScam({ rc: d.rc, dev: 0, top10: 5, bundle: null })); assert.ok(!Sim.isScam({ rc: { danger: [], warn: [] }, dev: 1, top10: 5, bundle: null }));
});

test('PumpPortal: a new coin starts with its real price and the creator share', () => {
  const m = 'BQXfB1HzyxAvsFUA5kur3yBJ8yM8RrKaVuVDFLQZwitn', d = { mint: m, txType: 'create', pool: 'pump', initialBuy: 107300000, solAmount: 3, bondingCurveKey: 'K', vTokensInBondingCurve: 1e9, vSolInBondingCurve: 32, marketCapSol: 32, name: 'N', symbol: 'S' }, n = Live.parseNew(d, 100, 5);
  assert.equal(n.it.mc, 3200); assert.ok(Math.abs(n.dev - 10.73) < .01); assert.equal(n.it.v5, 300); assert.equal(n.it.stage, 'new');
  for (const bad of [{}, null, { ...d, mint: '<b>' }, { ...d, pool: 'other' }, { ...d, vTokensInBondingCurve: 0 }, { ...d, txType: 'buy' }]) assert.equal(Live.parseNew(bad, 100), null);
});

test('a coin that crashed before PYDEX saw it is hidden or flagged', () => {
  Sim.create({ seed: 1, now: 1.8e12, live: true, cash: 1 });
  const c = (ca, c60, mc = 3500) => ({ ca, pool: ca, sym: 'X', name: 'X', img: '', price: mc / 1e9, mc, liq: 3000, venue: 'PumpSwap', born: 1.8e12 - 36e5, stage: 'migrated', bond: 100, soc: [], c5: 0, c60, c360: 0, c1440: 0, v5: 100, v60: 1000, v24: 1000, b5: 4, s5: 25, b60: 9, s60: 9 });
  Sim.feed([c('crash', -.91), c('down', -.82), c('fine', -.4), c('dead', -1)], 1.8e12);
  assert.ok(Sim.find('crash').rugged); assert.deepEqual(Sim.scamWhy(Sim.find('down')), ['Fell 82% from its high']); assert.ok(!Sim.find('down').rugged);
  for (const k of ['fine', 'dead']) { assert.ok(!Sim.find(k).rugged); assert.ok(!Sim.isScam(Sim.find(k))); }
});

test('the Potential view keeps coins with real buying and drops the rest', () => {
  const g = { stage: 'migrated', b5: 60, s5: 40, r5: .6, v5: 5000, c5: .1, c60: .2, mc: 60000, ath: 70000, liq: 15000 };
  assert.equal(Sim.weak(g), ''); assert.equal(Sim.weak({ ...g, stage: 'new', b5: 8, s5: 4, v5: 400, mc: 2500, ath: 2500, liq: 0 }), '');
  for (const x of [{ b5: 2, s5: 2 }, { v5: 50 }, { r5: .1 }, { c5: -.3 }, { c60: -.9 }, { mc: 3500, ath: 4000 }, { liq: 900 }, { ath: 400000 }]) assert.notEqual(Sim.weak({ ...g, ...x }), '');
});
