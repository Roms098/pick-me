/* The market, the agent and the practice wallet. No DOM in here, so node can test it.
   All state lives in one plain-JSON object (S) so it can be saved and restored whole. */
(function (root) {
  'use strict';
  const SUPPLY = 1e9, GAS = 0.001, VENUE_FEE = 0.009, AGENT_FEE = 0.01;
  const VENUES = [
    { id: 'PumpSwap', kind: 'AMM' }, { id: 'Raydium', kind: 'AMM' }, { id: 'Meteora', kind: 'AMM' }, { id: 'Pump.fun', kind: 'Launchpad' },
    { id: 'LetsBonk', kind: 'Launchpad' }, { id: 'Moonshot', kind: 'Launchpad' }, { id: 'Believe', kind: 'Launchpad' }, { id: 'Orca', kind: 'AMM' },
  ];
  // ticker | name | picture | colour
  const NAMES = `Gracie|Huh Cat Gracie|🐈|#dfe3e8;HOOD|dogwifhood|🥷|#15130f;SRF|Spontaneous Replicating Fish|🐟|#141a22;ZEC|Zcash|🪙|#f0a52c;baton|baton|🪄|#e9e2d4;Afterglow|Afterglow|🌇|#2a1420;SOLTUBE|SolTube|📺|#ffffff;three|three.ws|🌌|#4b3f8f;GIKO|Giko Cat|😼|#ffffff;Hobbes|Ansems Cat|🐅|#b98a78;P27|PROJECT 2027|🛰️|#123a63;Pepe|Pepe|🐸|#4f9a1b;GRASS|Grass|🌿|#b6f01c;CASH|CASH|💲|#f1ece2;LOCKIN|LOCK IN|🔒|#f4f4f4;anticancer|anticancer-molecule|🧬|#050505;DINGTOON|Dingtoon|🛎️|#45d6b5;GOAT|Goatseus Maximus|🐐|#0b0b0b;我的刀盾|what the dog doing?|🐕|#f7f7f7;YOYO|Self-Evolving Agent|🪀|#8f8be8;Q1|The First Quarter|📊|#1746c9;michi|michi|🐱|#c89a6b;GLORP|GLORP|👽|#1e2a1e;POLLY|Pudgy Polly|🐧|#eceaf6;KITTY|Roaring Kitty|😺|#f2c9a1;MANEKI|MANEKI|🐾|#ffffff;AgenC|AgenC|🔮|#1c0d2b;Zoe|Zoecoin|💛|#8a7a3c;aura|aura|✨|#11100d;KORI|Kori The Pom|🐶|#e6d7b8;NITE|Nite Owl|🦉|#5f9e4a;INU|Based Inu|🦊|#f4b3c8;ATOMS|Atoms Science|🪐|#b9ea2f;MUSHU|Mushu|🐲|#8b7d62;TSUKI|Tsuki|🌙|#e9edf2;POUR|Pour One Out|🫗|#1b1b1b;PXL|Pixel Labs|👾|#2b1a52;PUMP|Pump It|⛽|#21422f;SYDNEY|Sydney|🦘|#d9a066;based|based|🗿|#3757ff;pixel|pixel|🟪|#33204d;mini|mini|🐭|#cfcfd6;KING|King Coin|👑|#47350a;dog|dog|🐩|#e8dfcf;GI|GI Guy|🪖|#3c4a2e;NIKI|Niki|🎀|#f3c1d6;mittens|mittens|🧤|#a33d3d;euro|euro|💶|#1e3f9e;WIF|dogwifhat|🧢|#d8b9a2;Bert|Bertram|🎩|#2559c7;SF|San Francisco|🌉|#1b0907;PINO|Pinocchio|🤥|#8b2e2e;PIGGY|Guinea Pig|🐹|#c48a4a;SLEAN|Sleanboy|🏋️|#4b4b4b;MEME|Meme Lord|🤡|#15203d;ACT|Act I|🎭|#b79be0;BOME|Book of Memes|📗|#e7e2d2;Blue|Blue Bear|🐻|#3d6fb3;OPTI|Optimist|🤖|#b3202a;1327|1327|🎲|#1a2250;MIM|Mim|🧙|#f4f0e6;plug|plug|🔌|#e0c060;cap|cap|🍄|#c9a27a;MOTH|Moth|🦋|#5a4a3a;BAO|Bao Bun|🥟|#efe7d6;TURBO|Turbo Snail|🐌|#7c9c3c;WAVE|Wave|🌊|#0d6ba8;TOAST|Toast|🍞|#c98f4a;ORCA2|Lil Orca|🐋|#123;LUNCH|Free Lunch|🥪|#7ba05b;FROST|Frost|❄️|#bfe4f5;SAMMY|Samoyed Pal|🐕‍🦺|#dfe9f5;BEANS|Cool Beans|🫘|#3b2217;HAM|Ham Radio|📻|#39424e;TACO|Taco Tuesday|🌮|#f2d28b;OWL|Night Shift|🦉|#202a44;CRAB|Crab Market|🦀|#f5d9cf;YETI|Yeti|☃️|#9fc5e8;LLAMA|Drama Llama|🦙|#d8b892;CHILL|Chill Sloth|🦥|#7f9b72;PICKLE|Pickle Jar|🥒|#254d2b;DUCKY|Ducky|🦆|#f6e27a;ROCKY|Pet Rock|🪨|#4c5560;CACTI|Cacti|🌵|#e6d3a3;NOODL|Noodle|🍜|#6b2a1e;BONES|Bones|🦴|#232a33;MAPLE|Maple|🍁|#f0e0d0;ROBO|Robo Chef|🦾|#1f3550;GUAC|Holy Guac|🥑|#dfeccb;HONEY|Honey|🍯|#5a3a10;VINYL|Vinyl|💿|#1b1630;SKATE|Skate|🛹|#e0562f;ZAP|Zap|⚡|#1d1a3b;LEMON|Lemon|🍋|#2f5f4a;FERRY|Ferry|⛴️|#cfe5ee;MOLE|Mole Hill|🕳️|#8c6a4f;TIGER|Tiger|🐯|#3b1d10;KOI|Koi Pond|🎏|#dfeef2;PRISM|Prism|🔺|#12151c;SPORE|Spore|🦠|#d9f2d0;CAMEL|Camel|🐪|#e9c98b;BRICK|Brick|🧱|#3a1913;VOID|Void|⚫|#3d2a63;RAMEN|Ramen Cat|🍥|#21384a;PEACH|Peach|🍑|#fbe3d6;OTTER|Otter|🦦|#26495b;FLUTE|Flute|🪈|#efe2c6;GECKO|Gecko Guy|🦎|#173f33;MAKI|Sushi Roll|🍣|#101b26;DRUM|Drum Circle|🥁|#f3c9c9;KITE|Kite|🪁|#4a86c5;PLUTO|Pluto|🌑|#caa98a;BISON|Bison|🦬|#d7c7ad;MELON|Melon|🍉|#dff5e1;SPOON|Spoon|🥄|#3c3f5a;TULIP|Tulip|🌷|#1f3a2c;COBRA|Cobra|🐍|#e7f0c4;PIANO|Piano|🎹|#a53c52;RADAR|Radar|📡|#10202b;JELLY|Jelly|🪼|#2a1450;CLOVR|Clover|🍀|#e9f5e1;PANDA|Panda|🐼|#4f8f6a;WHIP|Whip|🍦|#7ac0d8;EMBER|Ember|🔥|#200f0c;SCROLL|Old Tale|📜|#5b4a7a;SEAL|Seal|🦭|#a9cfe0;GNOME|Gnome|🍄‍🟫|#2e4b2a;COMET|Comet|☄️|#0d1230;MANGO|Mango|🥭|#fff0c9;BRAIN|Big Brain|🧠|#2b2f4a;LOOP|Loop|➰|#f5f5f5;DINO|Dino|🦕|#f0d6a0;PUFF|Puff|🐡|#1b5563;ANVIL|Anvil|🔨|#c7ccd4;BLOOM|Bloom|🌸|#3a1f33;SONAR|Sonar|🔊|#e5e0f5;TORCH|Torch|🔦|#33291a;YAK|Yak|🐂|#e1d5c5;ZEBRA|Zebra|🦓|#b0503a;LATTE|Latte|☕|#eadccb;CHESS|Chess|♟️|#d7dde4;ORBIT|Orbit|🛸|#16233d`
    .split(';').map(r => { const [sym, name, pic, bg] = r.split('|'); return { sym, name, pic, bg }; });
  const TRADERS = [['Raven', 'Whale'], ['Ghost', 'Sniper'], ['Comet', 'Sniper'], ['Kraken', 'Degen'], ['Mamba', 'Degen'], ['Nova', 'Sniper'],
    ['Lynx', 'Swing'], ['Maru', 'Whale'], ['Echo', 'Swing'], ['Onyx', 'Degen'], ['Atlas', 'Whale'], ['Viper', 'Sniper']];

  /* st = which stages to scan. Values follow the strategy screens this was modelled on; Balanced is our own middle ground. */
  const mk = (st, size, slots, tp, tp2, sl, trail, maxHold, minScore, cooldown, minMc, maxMc, minLiq, minHolders, minVol5, minRatio, minCh5, maxCh5, minAge, maxAge, maxTop10, maxDev, maxSnipe, maxInside, maxBundle, social) =>
    ({ st: { new: st.includes('n'), final: st.includes('f'), migrated: st.includes('m') }, size, slots, tp, tpSell: 50, tp2, sl, trail, maxHold, minScore, cooldown, ask: false,
      minMc, maxMc, minLiq, minHolders, minVol5, minRatio, minCh5, maxCh5, minAge, maxAge, maxTop10, maxDev, maxSnipe, maxInside, maxBundle, social, budget: 5, dayLoss: 20, maxLosses: 4, apex: false });
  const PRESETS = {
    Apex: { ...mk('nfm', 0.25, 6, 35, 100, 16, 14, 25, 64, 6, 30000, 3000000, 15000, 80, 2500, 52, -5, 120, 30, 360, 32, 6, 12, 14, 18, true), apex: true },
    Early: mk('n', 0.1, 5, 60, 160, 25, 22, 8, 60, 8, 5520, 45000, 6000, 12, 700, 56, 0, 250, 8, 12, 38, 9, 16, 18, 22, false),
    'Final stretch': mk('f', 0.25, 4, 35, 90, 16, 14, 20, 62, 15, 37500, 74250, 15000, 90, 3000, 54, -3, 90, 60, 120, 30, 6, 12, 14, 18, true),
    Migration: mk('m', 0.5, 4, 25, 70, 12, 10, 45, 64, 20, 75000, 2500000, 25000, 250, 5000, 52, 1, 60, 120, 600, 28, 5, 10, 12, 15, true),
    Balanced: mk('fm', 0.2, 5, 30, 80, 15, 12, 30, 63, 15, 40000, 2000000, 15000, 120, 3000, 53, 0, 100, 60, 480, 30, 5, 12, 12, 16, true),
  };
  const BASE = { ...mk('fm', 0.1, 5, 36, 100, 18, 15, 45, 62, 15, 30000, 3000000, 15000, 80, 2500, 53, 0, 200, 60, 360, 32, 6, 12, 14, 18, true), budget: 1 };
  const STAGE_PLAY = { new: 'Early', final: 'Final stretch', migrated: 'Migration' };
  /* Apex judges each token by its stage's own playbook. Safety limits stay the tighter of the two. */
  function playbook(c, stage, ease = 0) {
    if (!c.apex) return c;
    const p = PRESETS[STAGE_PLAY[stage]]; if (!p) return c;
    const k = 1 - ease;
    return { ...c, tp: p.tp, tp2: p.tp2, sl: p.sl, trail: p.trail, maxHold: p.maxHold, minMc: p.minMc, maxMc: p.maxMc, minLiq: p.minLiq * (stage === 'migrated' ? 0.7 : 1), minHolders: p.minHolders * k, minVol5: p.minVol5 * k, minRatio: p.minRatio - ease * 8, minCh5: p.minCh5 - ease * 10, maxCh5: p.maxCh5, minAge: p.minAge, maxAge: p.maxAge, social: p.social,
      maxTop10: Math.min(p.maxTop10, Math.max(c.maxTop10, 0)), maxDev: Math.min(p.maxDev, c.maxDev), maxSnipe: Math.min(p.maxSnipe, c.maxSnipe), maxInside: Math.min(p.maxInside, c.maxInside), maxBundle: Math.min(p.maxBundle, c.maxBundle) };
  }
  /* What one trade costs, risks and can earn, before price impact. */
  function plan(c, size = c.size) {
    const F = VENUE_FEE, got = size * (1 - F), a = c.tpSell / 100;
    const entry = size + GAS, loss = size * c.sl / 100 + size * F + size * (1 - c.sl / 100) * F + 2 * GAS;
    const g1 = got * a * (1 + c.tp / 100), g2 = got * (1 - a) * (1 + c.tp2 / 100);
    const t1 = got * a * c.tp / 100, t2 = got * (1 - a) * c.tp2 / 100;
    const win = t1 + t2 - (g1 + g2) * (F + AGENT_FEE) - size * F - 3 * GAS, rr = win / loss;
    return { entry, loss, win, rr, be: 100 / (1 + rr), fees: size * 2 * F + 2 * GAS, out: got * a, t1, t2, day: c.budget * c.dayLoss / 100, stops: Math.floor(c.budget * c.dayLoss / 100 / loss), trail: c.tp - c.trail };
  }
  function problems(c) {
    const p = [];
    if (c.size * c.slots > c.budget + 1e-9) p.push(`Budget only covers ${Math.floor(c.budget / c.size + 1e-9)} of ${c.slots} positions`);
    if (c.tp2 <= c.tp) p.push('Take profit 2 should be above take profit 1');
    if (c.trail >= c.tp) p.push('Trailing is wider than take profit 1, so it can exit at a loss');
    if (c.minMc >= c.maxMc) p.push('Min market cap is above max');
    if (c.minAge >= c.maxAge * 60) p.push('Min age is above max age');
    if (c.minCh5 >= c.maxCh5) p.push('Min 5m change is above max');
    if (!c.st.new && !c.st.final && !c.st.migrated) p.push('Nothing to scan: pick at least one stage');
    if (plan(c).rr < 1) p.push('You risk more than you can win on each trade');
    return p;
  }
  /* With live prices some facts are missing. MUST: no entry until it is known. Otherwise the check is skipped and shown as "no data". */
  const NEEDS = { 3: 'top10', 4: 'dev', 5: 'holders', 6: 'snipe', 7: 'inside', 8: 'bundle', 18: 'lp', 19: 'mint', 20: 'freeze' }, MUST = [3, 5, 19, 20];
  const unknown = (t, i) => S.live && NEEDS[i] !== undefined && t[NEEDS[i]] == null;
  const shown = (t, i) => unknown(t, i) ? 'no data' : CHECKS[i][2](t);
  const CHECKS = [
    ['Liquidity', (t, c) => t.liq >= c.minLiq, t => usd(t.liq)],
    ['Buy ratio 5m', (t, c) => t.r5 * 100 >= c.minRatio, t => Math.round(t.r5 * 100) + '%'],
    ['Change 5m', (t, c) => t.c5 * 100 >= c.minCh5, t => pct(t.c5 * 100)],
    ['Top 10', (t, c) => t.top10 <= c.maxTop10, t => t.top10.toFixed(1) + '%'],
    ['Dev', (t, c) => t.dev <= c.maxDev, t => t.dev.toFixed(1) + '%'],
    ['Holders', (t, c) => t.holders >= c.minHolders, t => String(Math.round(t.holders))],
    ['Snipers', (t, c) => t.snipe <= c.maxSnipe, t => t.snipe.toFixed(1) + '%'],
    ['Insiders', (t, c) => t.inside <= c.maxInside, t => t.inside.toFixed(1) + '%'],
    ['Bundlers', (t, c) => t.bundle <= c.maxBundle, t => t.bundle.toFixed(1) + '%'],
    ['Volume 5m', (t, c) => t.v5 >= c.minVol5, t => usd(t.v5)],
    ['Market cap floor', (t, c) => t.mc >= c.minMc, t => usd(t.mc)],
    ['Market cap ceiling', (t, c) => t.mc <= c.maxMc, t => usd(t.mc)],
    ['Min age', (t, c) => t.age >= c.minAge, t => age(t.age)],
    ['Max age', (t, c) => t.age <= c.maxAge * 60, t => age(t.age)],
    ['Trades 5m', t => t.b5 + t.s5 >= 10, t => String(t.b5 + t.s5)],
    ['Overheated', (t, c) => t.c5 * 100 <= c.maxCh5, t => pct(t.c5 * 100)],
    ['Trend 1h', t => t.c60 > -0.5, t => pct(t.c60 * 100)],
    ['Volume / liquidity', t => t.v5 > t.liq * 0.15, t => (t.v5 / t.liq).toFixed(1) + 'x'],
    ['LP locked', t => t.lp >= 90 || t.stage === 'new' || t.stage === 'final', t => t.lp + '%'],
    ['Mint authority', t => t.mint, t => t.mint ? 'revoked' : 'active'],
    ['Freeze authority', t => t.freeze, t => t.freeze ? 'revoked' : 'active'],
    ['Socials', (t, c) => !c.social || t.soc.length > 0, t => t.soc.length ? t.soc.join(' ') : 'none'],
    ['Not dumping', t => t.c1 > -0.12, t => pct(t.c1 * 100) + ' 1m'],
  ];

  /* ---------- formatting, shared with the page ---------- */
  function usd(n) {
    const a = Math.abs(n), s = n < 0 ? '-$' : '$', f = (v, u) => s + (v >= 100 ? v.toFixed(0) : String(+v.toFixed(1))) + u;
    return a >= 999.5e6 ? f(a / 1e9, 'B') : a >= 999.5e3 ? f(a / 1e6, 'M') : a >= 999.5 ? f(a / 1e3, 'K') : a >= 100 ? s + a.toFixed(0) : s + +a.toFixed(1);
  }
  function pct(n, d = 1) { return (n >= 0 ? '+' : '') + (Math.abs(n) >= 100 ? n.toFixed(0) : n.toFixed(d)) + '%'; }
  function age(s) { s = Math.max(0, Math.floor(s)); return s < 60 ? s + 's' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : s < 5184000 ? Math.floor(s / 86400) + 'd' : Math.floor(s / 2629800) + 'mo'; }

  /* ---------- randomness ---------- */
  let seed = 1;
  function rnd() { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const R = (a, b) => a + rnd() * (b - a), pick = a => a[Math.floor(rnd() * a.length)], clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const G = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.28318 * rnd());
  const AL = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz123456789';
  const str = n => { let s = ''; while (n--) s += pick(AL); return s; };
  const short = () => str(4) + '…' + str(4);
  const fake = () => 'SIM0' + str(40); // full length, but 0 is not allowed in a Solana address, so no wallet can send to it

  let S, byId = new Map(), byCa = new Map(), handler = () => {};
  const emit = (type, d) => handler(type, d);
  const tok = id => byId.get(id);

  /* ---------- tokens ---------- */
  function spawn(stage, ageSec) {
    const live = new Set(S.tokens.map(t => t.sym));
    const free = NAMES.filter(n => !live.has(n.sym));
    const n = free.length ? pick(free) : (() => { const b = pick(NAMES); return { ...b, sym: b.sym + Math.floor(R(2, 99)) }; })();
    const bad = stage !== 'old' && rnd() < 0.34;
    const t = {
      id: S.nextId++, sym: n.sym, name: n.name, pic: n.pic, bg: n.bg, ca: fake(), stage,
      venue: stage === 'migrated' || stage === 'old' ? pick(['PumpSwap', 'PumpSwap', 'PumpSwap', 'PumpSwap', 'Raydium', 'Meteora', 'Orca']) : pick(['Pump.fun', 'Pump.fun', 'Pump.fun', 'Pump.fun', 'LetsBonk', 'Moonshot', 'Believe']),
      born: S.now - ageSec * 1000, mc: 0, lq: stage === 'old' ? R(250, 400) : stage === 'migrated' ? R(28, 92) : R(40, 104), liq: 0, act: R(0.5, 1.7), sig: stage === 'old' ? R(0.0012, 0.003) : R(0.005, 0.0095),
      holders: stage === 'new' ? R(1, 12) : stage === 'final' ? R(150, 600) : stage === 'old' ? R(9000, 120000) : R(280, 2300),
      top10: bad ? R(32, 58) : R(11, 31), dev: bad ? R(2, 13) : R(0, 5.5), snipe: bad ? R(1, 18) : R(0, 7), inside: bad ? R(0, 15) : R(0, 7), bundle: bad ? R(8, 40) : R(0, 9),
      lp: 100, mint: rnd() > 0.03, freeze: rnd() > 0.03, soc: ['X', 'TG', 'WEB'].filter(() => rnd() > (bad ? 0.55 : 0.25)),
      hot: rnd() < 0.42, life: S.now + R(50, 170) * 1000, mu: 0, until: 0, rugAt: 0, rugLeft: 0, rugged: false, skip: null,
      cs: [], tr: [], ath: 0, fails: [], score: 0,
    };
    if (isScam(t)) t.rugAt = S.now + R(40, 1100) * 1000;
    t.mc = stage === 'new' ? R(4200, 6200) : stage === 'final' ? R(46000, 64000) : stage === 'old' ? Math.exp(R(15, 19.2)) : R(70000, 300000);
    t.start = t.mc;
    if (stage === 'old') { t.p6 = t.mc * R(0.6, 1.6); t.p24 = t.mc * R(0.35, 2.4); t.p1 = t.mc * R(0.8, 1.3); }
    refresh(t, 0);
    S.tokens.push(t); byId.set(t.id, t);
    S.births.push([t.venue, S.now]);
    return t;
  }
  function scamWhy(t) {
    const w = [];
    if (t.rc) w.push(...t.rc.danger); // RugCheck's own danger flags
    if (S?.live && t.mc < t.ath * .2) w.push(`Fell ${Math.floor((1 - t.mc / t.ath) * 100)}% from its high`);
    if (t.dev > 7) w.push('Dev holds ' + t.dev.toFixed(1) + '%');
    if (t.top10 > 40) w.push('Top-10 own ' + t.top10.toFixed(0) + '%');
    if (t.bundle > 20) w.push('Bundled ' + t.bundle.toFixed(0) + '%');
    return w;
  }
  const isScam = t => scamWhy(t).length > 0;
  function weak(t) { // why a coin is not worth showing in Pulse's "Potential" view; '' when it has real buying behind it
    const n = t.b5 + t.s5, early = t.stage === 'new', curve = early || t.stage === 'final';
    if (n < (early ? 10 : 20)) return 'few trades'; if (t.v5 < (early ? 300 : 1000)) return 'little volume'; if (t.r5 < .45) return 'mostly selling'; if (t.c5 < -.2 || t.c60 < -.5) return 'falling';
    if (!curve && t.mc < 15000) return 'market cap under $15K'; if (!curve && t.liq < 8000) return 'little liquidity'; if (t.mc < t.ath * .4) return 'far below its high'; return '';
  }

  function refresh(t) { // derived numbers, read from running totals so every lookup is O(1)
    t.liq = t.lq * Math.sqrt(t.mc); t.age = (S.now - t.born) / 1000;
    const n = t.cs.length, last = t.cs[n - 1];
    const at = s => t.cs[Math.max(0, n - 1 - s)];
    if (!n) { t.c1 = t.c5 = t.c60 = t.c360 = t.c1440 = 0; t.b5 = t.s5 = t.v5 = t.b60 = t.s60 = t.v60 = 0; t.r5 = 0.5; return; }
    const ch = s => last.c / (n > s ? at(s).c : t.start) - 1;
    const span = (k, s) => last[k] - (n > s ? at(s)[k] : 0);
    t.c1 = ch(60); t.c5 = ch(300); t.c60 = n > 3600 || !t.p1 ? ch(3600) : last.c / t.p1 - 1;
    t.c360 = last.c / (t.p6 || t.start) - 1; t.c1440 = last.c / (t.p24 || t.start) - 1;
    t.v5 = span('V', 300); t.b5 = span('B', 300); t.s5 = span('S', 300); t.v60 = span('V', 3600); t.b60 = span('B', 3600); t.s60 = span('S', 3600);
    t.r5 = t.b5 + t.s5 ? t.b5 / (t.b5 + t.s5) : 0.5;
  }
  function moveToken(t, dt) {
    if (S.now > t.until) {
      t.until = S.now + R(40, 170) * 1000;
      t.mu = t.stage === 'old' ? G() * 0.0003 : t.stage === 'final' ? G() * 0.0011 - Math.log(t.mc / 54000) * 0.0025 : t.stage === 'migrated' ? G() * 0.0013 : t.hot ? (rnd() < (t.mc > 9000 ? 0.55 : 0.45) ? (t.hot = rnd() < 0.55, -R(0.004, 0.015)) : R(0.004, 0.019)) : G() * 0.002 - 0.0004;
      if (t.stage === 'new' && t.mu > 0.002) t.until = S.now + R(12, 50) * 1000; // runs are short, so chasing one is not a free win
      if (t.stage === 'migrated') t.mu -= Math.log(t.mc / 160000) * 0.0003; // very large and very small caps lean back
    }
    if (t.rugAt && S.now > t.rugAt && !t.rugged && t.mc > 4000) { t.rugged = true; t.rugLeft = R(3, 8); t.rugAt = 0; }
    let mu = t.mu;
    if (t.rugLeft > 0) { mu = -0.38; t.rugLeft -= dt; } else if (t.rugged) mu = -0.001;
    const r = mu * dt + t.sig * Math.sqrt(dt) * G(), prev = t.mc;
    t.mc = Math.max(1200, t.mc * Math.exp(r)); t.ath = Math.max(t.ath, t.mc);
    const rate = t.act * (t.stage === 'old' ? 7 : t.stage === 'migrated' ? 4 : t.stage === 'final' ? 1.8 : 0.7) * dt;
    const n = Math.floor(rate * R(0.2, 1.8) + rnd());
    const pb = clamp(0.5 + mu * 30 + r * 3, 0.06, 0.94);
    let buys = 0, vol = 0;
    for (let i = 0; i < n; i++) {
      const buy = rnd() < pb, sol = Math.exp(G() * 1.1 - 0.5) * (t.stage === 'new' ? 0.35 : 1);
      if (buy) buys++; vol += sol * S.sol;
      if (!S.quiet && n - i <= 4) { t.tr.unshift({ at: S.now, buy, mc: t.mc, sol, who: short() }); if (t.tr.length > 80) t.tr.pop(); }
    }
    t.holders = Math.max(1, t.holders + (2 * buys - n) * (t.stage === 'migrated' ? 0.12 : 0.3) + (t.hot && t.stage === 'new' ? 0.9 * dt : 0));
    const sec = Math.floor(S.now / 1000) * 1000, c = t.cs[t.cs.length - 1];
    if (!c || c.t !== sec) t.cs.push({ t: sec, o: prev, h: Math.max(prev, t.mc), l: Math.min(prev, t.mc), c: t.mc, v: vol, V: (c ? c.V : 0) + vol, B: (c ? c.B : 0) + buys, S: (c ? c.S : 0) + n - buys });
    else { c.c = t.mc; if (t.mc > c.h) c.h = t.mc; if (t.mc < c.l) c.l = t.mc; c.v += vol; c.V += vol; c.B += buys; c.S += n - buys; }
    if (t.cs.length > 9000) t.cs.splice(0, 1800);
    if (t.stage === 'new' && t.mc > 45000) { t.stage = 'final'; t.until = 0; }
    else if (t.stage === 'final' && t.mc < 24000) { t.stage = 'new'; t.hot = false; } // fell back down the curve
    else if (t.stage === 'final' && t.mc > 69000) { t.stage = 'migrated'; t.migratedAt = S.now; if (t.venue === 'Pump.fun') t.venue = 'PumpSwap'; else if (t.venue === 'LetsBonk') t.venue = 'Raydium'; else t.venue = 'Meteora'; t.hot = false; t.until = 0; }
    refresh(t);
  }
  const bond = t => t.bond != null ? t.bond : t.stage === 'old' || t.stage === 'migrated' ? 100 : clamp(Math.round((t.mc - 4500) / 645), 1, 100);

  /* ---------- buying and selling ---------- */
  const quote = (t, sol) => { const impact = Math.min(0.9, sol * S.sol / (t.liq / 2)); return { impact, qty: sol * (1 - VENUE_FEE) * S.sol / (t.mc / (t.sup || SUPPLY) * (1 + impact)) }; };
  const worth = (t, qty) => { const gross = qty * t.mc / (t.sup || SUPPLY) / S.sol; return gross * (1 - Math.min(0.9, gross * S.sol / (t.liq / 2))) * (1 - VENUE_FEE); };
  const newBook = (cfg, cash) => ({ cfg, cash, pos: [], n: 0, w: 0, pnl: 0, fees: 0, agentFee: 0, rugs: 0, held: 0, entries: 0, last: 0, row: 0, ease: 0, a: { n: 0, w: 0, pnl: 0, held: 0 } });

  const fresh = t => !S.live || S.now - t.seen < 20000; // never trade on an old live price
  const exitsOf = c => ({ tp: c.tp, tp2: c.tp2, tpSell: c.tpSell, sl: c.sl, trail: c.trail, maxHold: c.maxHold });
  function open(A, t, sol, o) { // o: { src, why, copy, gas, tp, sl }
    const gas = o.gas ?? GAS, cost = sol + gas;
    if (!(sol > 0)) return { err: 'Enter an amount' };
    if (!fresh(t)) return { err: 'No fresh price for this token' };
    if (cost > A.cash + 1e-9) return { err: 'Not enough SOL' };
    const q = quote(t, sol);
    if (o.slip != null && q.impact * 100 > o.slip) return { err: `Price impact ${(q.impact * 100).toFixed(1)}% is over your ${o.slip}% slippage` };
    A.cash -= cost; A.fees += gas + sol * VENUE_FEE; A.entries++;
    let p = o.src === 'manual' && A.pos.find(p => p.tid === t.id && p.src === 'manual');
    if (p) { p.mc = (p.mc * p.qty + t.mc * q.qty) / (p.qty + q.qty); p.qty += q.qty; p.cost += cost; p.peak = Math.max(p.peak, t.mc); if (o.tp) p.tp = o.tp; if (o.sl) p.sl = o.sl; }
    else { p = { id: S.nextId++, tid: t.id, sym: t.sym, pic: t.pic, bg: t.bg, img: t.img, src: o.src, copy: o.copy ?? null, at: S.now, mc: t.mc, peak: t.mc, qty: q.qty, cost, got: 0, tp1: false, tp: o.tp || 0, sl: o.sl || 0, x: o.x || exitsOf(playbook(A.cfg, t.stage)) }; A.pos.push(p); }
    if (A === S.w) log('Buy', t, cost, q.qty, null, o);
    return { p, q };
  }
  function close(A, p, frac, o) {
    const t = tok(p.tid), qty = p.qty * frac, gas = o.gas ?? GAS, share = p.cost * frac;
    const net = Math.max(0, worth(t, qty) - gas);
    let gain = net - share, fee = 0;
    if (gain > 0 && p.src !== 'manual') { fee = Math.min(net * AGENT_FEE, gain); gain -= fee; }
    A.cash += net - fee; A.pnl += gain; A.agentFee += fee; A.fees += gas + net * VENUE_FEE + fee;
    p.qty -= qty; p.cost -= share; p.got += gain; if (p.src !== 'manual') A.a.pnl += gain;
    if (frac >= 1 || p.qty < 1e-6) {
      A.pos.splice(A.pos.indexOf(p), 1); A.n++; A.held += S.now - p.at; if (p.got > 0) A.w++; if (t.rugged) A.rugs++;
      if (p.src !== 'manual') { A.a.n++; A.a.held += S.now - p.at; if (p.got > 0) A.a.w++; }
      if (p.src === 'agent') A.row = p.got > 0 ? 0 : A.row + 1;
    }
    if (A === S.w) log('Sell', t, net - fee, qty, gain, o, frac);
    return { net: net - fee, gain };
  }
  function log(type, t, sol, qty, pnl, o, frac) {
    const h = { at: S.now, type, tid: t.id, sym: t.sym, sol, qty, mc: t.mc, pnl, src: o.src || 'agent', why: o.why || '' };
    S.hist.unshift(h); if (S.hist.length > 2000) S.hist.pop();
    if (h.src !== 'manual') {
      const txt = type === 'Buy' ? `BUY ${(+sol.toFixed(2))} SOL $${t.sym} at ${usd(t.mc)} MC: ${h.why}` : `SELL ${Math.round(frac * 100)}% $${t.sym}: ${h.why}. ${pnl >= 0 ? '+' : ''}${pnl.toFixed(3)} SOL`;
      S.log.unshift({ at: S.now, txt, good: type === 'Buy' || pnl >= 0 }); if (S.log.length > 60) S.log.pop();
    }
    S.beat = S.now;
    emit('trade', { h, frac });
  }

  /* ---------- rules and exits ---------- */
  function check(t, cfg) { const f = []; for (let i = 0; i < CHECKS.length; i++) if (unknown(t, i) ? MUST.includes(i) : !CHECKS[i][1](t, cfg)) f.push(i); return f; }
  function rate(t) {
    return Math.round(clamp(46 + clamp((t.r5 - 0.5) * 150, -18, 18) + clamp(t.c5 * 24, -12, 13) + (t.top10 == null ? 0 : clamp((30 - t.top10) * 0.45, -12, 8)) + clamp(Math.log10(t.holders + 1) * 3, 0, 10)
      + clamp(t.liq / 2500, 0, 9) - t.dev * 0.7 - t.bundle * 0.25 - t.inside * 0.25 + t.soc.length * 1.2, 4, 98));
  }
  function exits(A) {
    for (const p of A.pos.slice()) {
      const t = tok(p.tid), g = (t.mc / p.mc - 1) * 100, c = p.x; if (!fresh(t)) continue; p.peak = Math.max(p.peak, t.mc); const top = (p.peak / p.mc - 1) * 100;
      const sell = (f, why) => close(A, p, f, { src: p.src, why });
      if (p.src === 'manual') {
        if (p.sl && g <= -p.sl) sell(1, `Stop loss hit (${g.toFixed(0)}%)`); else if (p.tp && g >= p.tp) sell(1, `Take profit hit (+${g.toFixed(0)}%)`);
        continue;
      }
      if (g <= -c.sl) sell(1, `Stop loss hit (${g.toFixed(0)}%)`);
      else if (g >= c.tp2) sell(1, `TP2 reached (+${g.toFixed(0)}%)`);
      else if (!p.tp1 && g >= c.tp) { p.tp1 = true; sell(c.tpSell / 100, `TP1 reached (+${g.toFixed(0)}%), selling ${c.tpSell}%`); }
      else if (p.tp1 && g <= top - c.trail) sell(1, `Trailing stop: ${c.trail}% off peak +${top.toFixed(0)}%`);
      else if (S.now - p.at > c.maxHold * 60000) sell(1, `Max hold ${c.maxHold}m`);
    }
  }
  const auto = A => A.pos.filter(p => p.src === 'agent').length;
  const spent = A => A.pos.reduce((s, p) => s + (p.src === 'manual' ? 0 : p.cost), 0);
  const sizeFor = (c, t) => c.apex ? +(c.size * clamp(0.5 + (t.score - c.minScore) / 22, 0.5, 1.6)).toFixed(3) : c.size;
  const reason = t => `score ${t.score}. Buy ratio ${Math.round(t.r5 * 100)}%, 5m vol ${usd(t.v5)}, 5m ${pct(t.c5 * 100, 0)}`;
  function seek(A, list, mine) { // best passing token that is not already held
    const c = A.cfg;
    if (auto(A) >= c.slots || S.now - A.last < c.cooldown * 1000 || (mine && S.ask)) return;
    let best = null;
    for (const t of list) if (!t.rugged && fresh(t) && !isScam(t) && (!best || t.score > best.score) && t.score >= c.minScore && !A.pos.some(p => p.tid === t.id) && !(t.block > S.now)) best = t;
    if (!best) return;
    const size = sizeFor(c, best), x = exitsOf(playbook(c, best.stage));
    if (spent(A) + size > c.budget + 0.02) return;
    if (!mine) { if (!open(A, best, size, { src: 'agent', x }).err) A.last = S.now; return; }
    if (c.ask) { S.ask = { tid: best.id, size, until: S.now + 30000 }; emit('ask', S.ask); return; }
    enter(best, size, x);
  }
  function enter(t, size, x) {
    const r = open(S.w, t, size, { src: 'agent', why: reason(t), x });
    if (!r.err) { S.w.last = S.now; S.entering = { sym: t.sym, score: t.score, at: S.now }; }
    return r;
  }
  function answer(yes) { const a = S.ask; S.ask = null; if (!a) return {}; const t = tok(a.tid); if (yes && t) return enter(t, a.size, exitsOf(playbook(S.w.cfg, t.stage))); if (t) t.block = S.now + 300000; return {}; }

  /* One engine pass: every token against every rule. The timing is real. */
  const clock = typeof performance !== 'undefined' ? () => performance.now() : () => Date.now();
  function pass() {
    const cfg = S.w.cfg, E = S.eng, t0 = clock();
    const ok = []; let near = 0, rej = 0, scam = 0; const why = {};
    const play = { new: playbook(cfg, 'new', S.w.ease), final: playbook(cfg, 'final', S.w.ease), migrated: playbook(cfg, 'migrated', S.w.ease), old: cfg };
    let scanned = 0, up = 0, mig = 0;
    for (const t of S.tokens) {
      t.fails = check(t, play[t.stage]); t.score = rate(t);
      if (t.stage === 'migrated') { mig++; if (t.c5 > 0) up++; }
      if (!cfg.st[t.stage]) { t.off = true; continue; } t.off = false; scanned++;
      if (!t.fails.length) ok.push(t); else if (t.fails.length <= 2) near++; else rej++;
      for (const f of t.fails) why[f] = (why[f] || 0) + 1;
      if (isScam(t)) scam++;
    }
    const ms = clock() - t0;
    E.tokens = S.tokens.length; E.ms = E.ms ? E.ms * 0.8 + ms * 0.2 : ms;
    E.total += S.tokens.length * CHECKS.length; E.scan++; E.pass = ok.length; E.near = near; E.rej = rej; E.scam = scam;
    E.scanned = scanned; E.up = mig ? up / mig * 100 : 50;
    if (cfg.apex) S.w.ease = ok.length ? Math.max(0, S.w.ease - 0.002) : Math.min(0.3, S.w.ease + 0.002); else S.w.ease = 0;
    E.good = ok.filter(t => t.score >= cfg.minScore).length;
    E.why = Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([i, n]) => [CHECKS[i][0], n]);
    return ok;
  }
  function think() {
    const ok = pass();
    exits(S.w);
    const total = value();
    const day = new Date(S.now).toDateString(); if (S.day !== day) { S.day = day; S.dayStart = total; }
    S.dayLoss = Math.max(0, (1 - total / S.dayStart) * 100);
    if (S.mode === 'run' && S.dayLoss >= S.w.cfg.dayLoss) { S.mode = 'pause'; emit('note', { bad: true, b: 'Agent paused', t: `day loss limit ${S.w.cfg.dayLoss}% reached` }); }
    if (S.mode === 'run' && S.w.row >= S.w.cfg.maxLosses && S.w.cfg.maxLosses > 0) { S.mode = 'pause'; emit('note', { bad: true, b: 'Agent paused', t: `${S.w.row} losses in a row` }); S.w.row = 0; }
    if (S.ask && (S.now > S.ask.until || S.mode !== 'run')) S.ask = null;
    if (S.mode === 'run' && !S.copyOnly) seek(S.w, ok, true);
    shield(); if (!S.live) copyTraders(); orders();
  }
  function race() {
    for (const k in S.race) {
      const A = S.race[k]; exits(A);
      const play = { new: playbook(A.cfg, 'new'), final: playbook(A.cfg, 'final'), migrated: playbook(A.cfg, 'migrated') };
      if (S.now - A.last >= A.cfg.cooldown * 1000) seek(A, S.tokens.filter(t => A.cfg.st[t.stage] && t.score >= A.cfg.minScore && !check(t, play[t.stage]).length));
    }
  }
  function shield() {
    for (const t of S.tokens) {
      if (!t.skip) { if (t.age > 15 && !t.rugged && isScam(t)) { t.skip = { mc: t.mc, at: S.now, why: scamWhy(t).slice(0, 2) }; S.sh.skipped++; } }
      else if (!t.skip.done && t.mc < t.skip.mc * 0.42) {
        t.skip.done = true; const drop = Math.round((1 - t.mc / t.skip.mc) * 100), secs = (S.now - t.skip.at) / 1000;
        S.sh.caught++; S.sh.saved += S.w.cfg.size * drop / 100;
        S.sh.list.unshift({ sym: t.sym, pic: t.pic, bg: t.bg, img: t.img, why: t.skip.why, drop, secs, rug: t.rugged }); S.sh.list.length = Math.min(S.sh.list.length, 12);
        emit('shield', { sym: t.sym, drop });
      }
    }
  }

  /* ---------- traders you can copy ---------- */
  function makeTraders() {
    return TRADERS.map(([name, tag], i) => {
      const n = Math.round(R(45, 130)), wr = tag === 'Sniper' ? R(0.52, 0.66) : R(0.42, 0.6), pnl = [120, 77, 63, 59, 56, 51, 46, 31, 22, 9, -6, -14][i] * R(0.95, 1.05);
      const bal = (tag === 'Whale' ? 600 : 40) + Math.abs(pnl) * (pnl > 0 ? 1 : 0.5); let v = 0;
      const curve = Array.from({ length: 40 }, (_, k) => { v = pnl * k / 39 + G() * Math.abs(pnl) * 0.07; return v; }); curve[39] = pnl;
      return { id: i, name, tag, addr: fake(), hue: Math.floor(R(0, 360)), bal, pnl, n, w: Math.round(n * wr), hold: null, next: S.now + R(0, 90) * 1000, hist: [], curve };
    });
  }
  const TASTE = { Whale: t => t.stage === 'migrated' && t.liq > 11000, Sniper: t => t.stage === 'new' && t.age < 90 && t.age > 6, Degen: t => t.stage !== 'new', Swing: t => t.stage === 'migrated' && t.age > 300 };
  const HOLD = { Whale: [120, 600], Sniper: [25, 150], Degen: [60, 300], Swing: [300, 900] };
  function copyTraders() {
    for (const T of S.traders) {
      if (T.hold) {
        const t = tok(T.hold.tid), g = t.mc / T.hold.mc - 1;
        if (S.now > T.hold.until || g < -0.3 || g > T.hold.goal) {
          const gain = T.hold.sol * (g * 0.97 - 0.01); T.bal += T.hold.sol + gain; T.pnl += gain; T.n++; if (gain > 0) T.w++;
          T.hist.unshift({ at: S.now, sym: T.hold.sym, sol: T.hold.sol, pnl: gain, pc: g * 100 }); T.hist.length = Math.min(20, T.hist.length); T.curve.push(T.pnl); if (T.curve.length > 80) T.curve.shift();
          T.hold = null; T.next = S.now + R(8, 90) * 1000;
          for (const p of S.w.pos.filter(p => p.copy === T.id && p.tid === t.id)) close(S.w, p, 1, { src: 'copy', why: `Copy ${T.name} sold` });
        }
      } else if (S.now > T.next) {
        T.next = S.now + 4000;
        const pool = S.tokens.filter(t => !t.rugged && TASTE[T.tag](t)); if (!pool.length) continue;
        let t = pick(pool); for (let i = 0; i < 4; i++) { const u = pick(pool); if (u.r5 > t.r5) t = u; }
        const sol = Math.min(T.bal * R(0.01, 0.05), 12); T.bal -= sol;
        T.hold = { tid: t.id, sym: t.sym, sol, mc: t.mc, at: S.now, until: S.now + R(...HOLD[T.tag]) * 1000, goal: R(0.25, 1.1) };
        const cp = S.copies[T.id];
        if (cp && S.mode === 'run') {
          if (S.shieldCopies && isScam(t)) { emit('note', { b: `Shield: skipped $${t.sym}`, t: `copied from ${T.name}, ${scamWhy(t)[0].toLowerCase()}` }); continue; }
          if (!S.w.pos.some(p => p.tid === t.id && p.src !== 'manual')) open(S.w, t, cp.amt, { src: 'copy', copy: T.id, why: `Copy ${T.name} (${T.tag})` });
        }
      }
    }
  }

  /* ---------- limit orders and alerts ---------- */
  function orders() {
    for (const o of S.orders.slice()) {
      const t = tok(o.tid); if (!fresh(t) || !(o.up ? t.mc >= o.mc : t.mc <= o.mc)) continue;
      S.orders.splice(S.orders.indexOf(o), 1);
      const r = o.side === 'Buy' ? buy(t.id, o.amt, { ...o.opt, why: 'Limit buy filled' }) : sell(t.id, o.amt, { ...o.opt, why: 'Limit sell filled' });
      if (r.err) emit('note', { bad: true, b: `Limit order for $${t.sym} failed`, t: r.err });
    }
    for (const a of S.alerts.slice()) { const t = tok(a.tid); if (!fresh(t)) continue; if (a.up ? t.mc >= a.mc : t.mc <= a.mc) { S.alerts.splice(S.alerts.indexOf(a), 1); emit('note', { b: `$${t.sym} reached ${usd(a.mc)}`, t: 'price alert' }); } }
  }
  const buy = (tid, sol, o = {}) => open(S.w, tok(tid), sol, { why: 'Market buy', ...o, src: 'manual' });
  function sell(tid, pc, o = {}) {
    const all = S.w.pos.filter(p => p.tid === tid); if (!all.length) return { err: 'You hold none of this token' };
    let net = 0, gain = 0; for (const p of all) { const r = close(S.w, p, Math.min(1, pc / 100), { why: 'Sold by you', ...o, src: 'manual' }); net += r.net; gain += r.gain; }
    return { net, gain };
  }
  function stop() { const n = S.w.pos.filter(p => p.src !== 'manual'); for (const p of n) close(S.w, p, 1, { src: p.src, why: 'Agent stopped' }); S.mode = 'stop'; S.ask = null; return n.length; }
  const posValue = p => worth(tok(p.tid), p.qty);
  const value = () => S.w.cash + S.w.pos.reduce((s, p) => s + posValue(p), 0);

  /* ---------- time ---------- */
  function held(id) { return S.w.pos.some(p => p.tid === id) || S.orders.some(o => o.tid === id) || S.alerts.some(o => o.tid === id) || S.favs.includes(id) || (S.ask && S.ask.tid === id) || S.view === id || S.traders.some(T => T.hold && T.hold.tid === id) || Object.values(S.race).some(A => A.pos.some(p => p.tid === id)); }
  function prune() {
    const mig = S.tokens.filter(t => t.stage === 'migrated').sort((a, b) => a.mc - b.mc); let extra = mig.length - 75;
    const gone = new Set(mig.filter(t => (t.rugged ? t.age > 120 : extra > 0) && !held(t.id) && extra-- > -99).map(t => t.id));
    for (const t of S.tokens) if (t.stage === 'new' && S.now > t.life && (!t.hot || t.rugged) && !held(t.id)) gone.add(t.id);
    if (gone.size) { S.tokens = S.tokens.filter(t => !gone.has(t.id)); gone.forEach(id => byId.delete(id)); }
    S.births = S.births.filter(b => S.now - b[1] < 60000);
  }
  function step(dt) {
    if (S.live) { S.now = Math.max(S.now, dt.now); pruneLive(); S.acc += dt.sec; if (S.acc >= 1) { S.acc = 0; race(); if (S.now - S.eqAt >= 5000 && S.w.pos.every(p => fresh(tok(p.tid)))) { S.eqAt = S.now; S.eq.push([S.now, value()]); if (S.eq.length > 1500) S.eq.shift(); } } think(); return; }
    S.now += dt * 1000; S.solPrev = S.sol; S.sol *= Math.exp(G() * 0.00004 * Math.sqrt(dt));
    if (rnd() < 0.42 * dt) spawn('new', 0);
    for (const t of S.tokens) moveToken(t, dt);
    S.acc += dt;
    if (S.acc >= 1 - 1e-9) { S.acc = 0; prune(); race(); if (S.now - S.eqAt >= 5000) { S.eqAt = S.now; S.eq.push([S.now, value()]); if (S.eq.length > 1500) S.eq.shift(); } }
    think();
  }
  /* ---------- live prices: tokens come from outside instead of from spawn() and moveToken() ---------- */
  function feed(items, now) { // items: see parsePairs in live.js
    S.now = Math.max(S.now, now);
    for (const x of items) {
      if (!(x.mc > 0) || !(x.price > 0)) continue;
      let t = byCa.get(x.ca);
      if (!t) {
        let h = 0; for (const c of x.ca) h = (h * 31 + c.charCodeAt(0)) % 360;
        t = { id: S.nextId++, ca: x.ca, pic: [...x.sym][0] || '?', bg: `hsl(${h} 45% 32%)`, holders: null, top10: null, dev: null, snipe: null, inside: null, bundle: null, lp: null, mint: null, freeze: null, dist: null, cs: [], tr: [], fails: [], score: 0, ath: 0, start: x.mc, rugged: false, skip: null, added: now, infoAt: 0 };
        S.tokens.push(t); byId.set(t.id, t); byCa.set(t.ca, t); if (now - x.born < 60000) S.births.push([x.venue, now]);
      }
      const was = t.stage, prev = t.mc || x.mc, sec = Math.floor(now / 1000) * 1000, c = t.cs[t.cs.length - 1];
      Object.assign(t, x, { sup: x.mc / x.price, seen: now, age: Math.max(0, (now - x.born) / 1000) });
      if (was && was !== 'migrated' && was !== 'old' && t.stage === 'migrated') t.migratedAt = now;
      if (!c || c.t !== sec) t.cs.push({ t: sec, o: prev, h: Math.max(prev, t.mc), l: Math.min(prev, t.mc), c: t.mc, v: 0 }); else { c.c = t.mc; c.h = Math.max(c.h, t.mc); c.l = Math.min(c.l, t.mc); }
      if (t.cs.length > 3600) t.cs.splice(0, 600);
      let i = t.cs.length - 1; while (i > 0 && t.cs[i].t > now - 60000) i--; t.c1 = t.mc / t.cs[i].c - 1;
      t.ath = Math.max(t.ath, t.mc, ...[t.c5, t.c60, t.c360, t.c1440].filter(c => c > -1).map(c => t.mc / (1 + c))); // also how high it was before PYDEX first saw it
      t.r5 = t.b5 + t.s5 ? t.b5 / (t.b5 + t.s5) : 0.5;
      t.rugged = t.mc < t.ath * 0.15 || (t.liq < 500 && (t.stage === 'migrated' || t.stage === 'old'));
    }
  }
  function info(ca, d) { const t = byCa.get(ca); if (t) Object.assign(t, d); }
  let pins = []; const pin = l => { pins = l; }; // coins you really own stay listed
  function pruneLive() {
    const gone = new Set(), keep = { new: 90, final: 25, migrated: 50, old: 25 }, n = {}, fresh45 = new Set(S.tokens.filter(t => t.stage === 'new').sort((a, b) => b.born - a.born).slice(0, 45)); // the newest coins, plus the busiest of the rest
    for (const t of [...S.tokens].sort((a, b) => fresh45.has(b) - fresh45.has(a) || b.v60 - a.v60)) { t.age = Math.max(0, (S.now - t.born) / 1000); n[t.stage] = (n[t.stage] || 0) + 1; if (!held(t.id) && !pins.includes(t.ca) && S.now - t.added > 15000 && (n[t.stage] > keep[t.stage] || S.now - t.seen > 90000 || (t.stage === 'new' && t.age > 1800 && t.v5 < 50))) gone.add(t); }
    if (gone.size) { S.tokens = S.tokens.filter(t => !gone.has(t)); gone.forEach(t => { byId.delete(t.id); byCa.delete(t.ca); }); }
    S.births = S.births.filter(b => S.now - b[1] < 60000);
  }
  function create(o = {}) {
    seed = o.seed ?? (Date.now() & 0x7fffffff);
    const at = o.now ?? Date.now(), warm = o.live ? 0 : o.warm ?? 1500;
    byId = new Map(); byCa = new Map();
    S = { v: 1, live: !!o.live, now: at - warm * 1000, nextId: 1, tokens: [], births: [], sol: 60.7, sol0: 60.6, acc: 0, mode: 'run', copyOnly: false, shieldCopies: true, copies: {}, orders: [], alerts: [], favs: [], view: null,
      preset: 'Custom', w: newBook({ ...BASE }, o.cash ?? 1), start: o.cash ?? 1, hist: [], log: [], eq: [], eqAt: 0, beat: 0, race: {}, sh: { skipped: 0, caught: 0, saved: 0, list: [] },
      ask: null, eng: { ms: 0, scanned: 0, up: 50, total: 0, scan: 0, pass: 0, near: 0, rej: 0, scam: 0, good: 0, why: [], tokens: 0 }, day: '', dayStart: o.cash ?? 1, dayLoss: 0, manual: 0, quiet: true, born: 0, addr: '' };
    S.addr = fake(); S.born = S.now; S.traders = makeTraders();
    for (const k in PRESETS) S.race[k] = newBook({ ...PRESETS[k] }, 1000);
    if (S.live) { S.quiet = false; return S; }
    for (let i = 0; i < 30; i++) spawn('new', R(0, 60));
    for (let i = 0; i < 10; i++) spawn('final', R(60, 600));
    for (let i = 0; i < 60; i++) spawn('migrated', R(120, 1800));
    for (let i = 0; i < 12; i++) spawn('old', R(7, 30) * 2629800);
    if (o.copies) for (const i of [0, 1]) S.copies[i] = { amt: 0.05 };
    for (let i = 0; i < warm; i++) { if (i === warm - 60) S.quiet = false; step(1); if (S.mode === 'pause') S.mode = 'run'; }
    S.quiet = false;
    return S;
  }
  function addFunds(n) { S.w.cash += n; S.start += n; S.dayStart += n; }

  /* ---------- saving: 1-second candles fold into 30-second rows ---------- */
  const r4 = n => +n.toPrecision(5);
  function save() {
    if (S.live) return JSON.stringify({ ...S, ask: null, tokens: S.tokens.filter(t => held(t.id) || t.stage !== 'new').map(t => ({ ...t, cs: t.cs.slice(-40), tr: [] })) });
    return JSON.stringify({ ...S, tokens: S.tokens.map(t => {
      const rows = []; for (let i = 0; i < t.cs.length; i += 30) { const b = t.cs.slice(i, i + 30); rows.push([b.length, b[0].t, r4(b[0].o), r4(Math.max(...b.map(c => c.h))), r4(Math.min(...b.map(c => c.l))), r4(b[b.length - 1].c), r4(b.reduce((s, c) => s + c.v, 0)), b[b.length - 1].B, b[b.length - 1].S]); }
      return { ...t, cs: rows, tr: t.tr.slice(0, 25) };
    }) });
  }
  function load(json, now = Date.now()) {
    const d = JSON.parse(json); if (d.v !== 1) throw new Error('old save');
    S = d; byId = new Map(); byCa = new Map();
    if (S.addr.includes('…')) S.addr = fake(); for (const t of S.tokens) if (t.ca.includes('…')) t.ca = fake(); for (const t of S.traders) if (t.addr.includes('…')) t.addr = fake(); // accounts saved with short addresses
    if (S.live) { S.now = now; for (const t of S.tokens) { t.seen = 0; byId.set(t.id, t); byCa.set(t.ca, t); } return S; } // real time passed, so nothing is shifted
    const shift = Math.max(0, now - S.now);
    for (const t of S.tokens) {
      const cs = []; let V = 0, B = 0, Sx = 0;
      for (const [n, t0, o, h, l, c, v, b, s] of t.cs) for (let i = 0; i < n; i++) {
        const a = o + (c - o) * i / n, z = o + (c - o) * (i + 1) / n; V += v / n;
        cs.push({ t: t0 + i * 1000 + shift, o: a, c: z, h: i === n >> 1 ? h : Math.max(a, z), l: i === n >> 1 ? l : Math.min(a, z), v: v / n, V, B: Math.round(B + (b - B) * (i + 1) / n), S: Math.round(Sx + (s - Sx) * (i + 1) / n) });
        if (i === n - 1) { B = b; Sx = s; }
      }
      t.cs = cs; byId.set(t.id, t);
    }
    jump(shift, true); return S;
  }
  function jump(ms, loaded) { // the market stood still while the page was closed, so move its clock forward
    S.now += ms;
    for (const t of S.tokens) { t.born += ms; t.life += ms; t.until += ms; if (t.rugAt) t.rugAt += ms; if (t.migratedAt) t.migratedAt += ms; if (t.skip) t.skip.at += ms; for (const r of t.tr) r.at += ms; if (!loaded) for (const c of t.cs) c.t += ms; }
    for (const A of [S.w, ...Object.values(S.race)]) { A.last += ms; for (const p of A.pos) p.at += ms; }
    for (const T of S.traders) { T.next += ms; if (T.hold) { T.hold.at += ms; T.hold.until += ms; } }
    for (const b of S.births) b[1] += ms; S.born += ms;
  }

  const api = { pin, feed, info, fresh, shown, unknown, find: ca => byCa.get(ca), plan, problems, playbook, answer, reason, exitsOf, GAS, VENUE_FEE, create, step, save, load, jump, buy, sell, close, stop, quote, value, posValue, check, rate, bond, isScam, scamWhy, weak, tok, addFunds, usd, pct, age, auto, spent,
    on: f => { handler = f; }, get S() { return S; }, CHECKS, PRESETS, BASE, VENUES, SUPPLY, rnd, pick, short };
  if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(this);
