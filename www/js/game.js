(function () {
  'use strict';
  const { T, los, ray, findPath, walk, noticeRate } = Logic, A = Art, $ = s => document.querySelector(s);
  const view = $('#view'), ctx = view.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let VW = 480, VH = 270, yaw = 0, W3 = false; const WD = window.World, gl3 = $('#world');
  const [dark, dg] = A.cv(480, 270), TAU = Math.PI * 2;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot, rand = (a, b) => a + Math.random() * (b - a), pickOf = a => a[Math.floor(Math.random() * a.length)];
  const angd = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
  const store = { get(k, d) { try { const v = localStorage.getItem('rotward.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('rotward.' + k, JSON.stringify(v)); } catch (e) { /* private mode: nothing is kept */ } } };

  const DIFF = {
    quiet:  { name: 'Quiet',  walkers: 4, dmg: 0.65, sense: 0.75, ammo: 8, cap: 10 },
    hunted: { name: 'Hunted', walkers: 6, dmg: 1,    sense: 1,    ammo: 5, cap: 13 },
    rotten: { name: 'Rotten', walkers: 8, dmg: 1.35, sense: 1.25, ammo: 3, cap: 17 },
  };
  const KIND = {
    walker:  { hp: 90,  slow: 20, fast: 57,  dmg: 18, r: 6, hear: 1,   wind: 0.5,  skins: ['patient', 'nurse', 'doctor'] },
    runner:  { hp: 65,  slow: 28, fast: 101, dmg: 15, r: 6, hear: 1.1, wind: 0.34, skins: ['runner'] },
    listener:{ hp: 120, slow: 24, fast: 92,  dmg: 24, r: 6, hear: 1.9, wind: 0.36, skins: ['listener'], blind: 1 },
    hulk:    { hp: 300, slow: 18, fast: 66,  dmg: 32, r: 8, hear: 1.1, wind: 0.7,  skins: ['butcher'], big: 1 },
    butcher: { hp: 620, slow: 30, fast: 74,  dmg: 44, r: 9, hear: 1.4, wind: 0.85, skins: ['butcher'], big: 2 },
  };
  // The virus learns: every night lived through makes all of them tougher.
  const grow = () => 1 + Math.min(12, G.nights || 0) * 0.1;
  const PARTS = { need: 4, icons: ['battery', 'fuel', 'keys', 'wheel'], find: 'Search the ruins for hauler parts', got: 'Part', all: 'All parts found', next: 'Now get to the red hauler.', fix: 'Fit the parts to the red hauler', out: 'Get in the hauler', fixBtn: 'Fix the hauler' };
  const LV = {
    town:  { name: 'Rust District', open: ['Rust Row', 'First boot', 'Nobody home'], wake: 'Rust Row. Your one good eye comes on in a heap of scrap.', won: 'The scrapyard shrinks behind you. You were junk there once.', lead: 'Where broken things end up.' },
    woods: { name: 'Mast District', open: ['Blackwire', 'Under the masts'], wake: 'Blackwire. Radio masts, dead lots, and a lot of places to lose sight of them.', won: 'The masts close behind you like a door.', lead: 'Cabins under old radio masts. Good cover, long walks, and a pool with eels.' },
    farm:  { name: 'Green District', open: ['Harrow Works', 'The long grass'], wake: 'Harrow Works. Nobody mows now. You can hide in the grass, and so can they.', won: 'Dust behind you, road ahead.', lead: 'Fields that once grew power. They see far here.' },
    pass:  { name: 'Frost District', open: ['Coldwater Pass', 'White out'], wake: 'Coldwater Pass. The old coolers never stopped. Snow is loud underfoot.', won: 'Down below the snow line, something like spring.', lead: 'Always snowing. Every step is heard.', sky: 'snow' },
    city:  { name: 'Neon District', open: ['Marrow Street', 'Open late'], wake: 'Marrow Street. Lights, snow, people. The walls hold, and every stall buys.', won: 'The bridge is clear. You do not stop.', lead: 'The one city that held. Walls, guards on every gate, and stalls that buy and sell anything.', sky: 'sleet' },
    lake:  { name: 'Water District', open: ['Mirror Basin', 'Still water'], wake: 'Mirror Basin. Three pools, a few cabins, and something walking the far shore.', won: 'The water goes dark behind you.', lead: 'Coolant and eels everywhere, little in the cupboards.' },
  }; for (const k in LV) Object.assign(LV[k], PARTS);
  // How many dead a place holds near you at once. Clear them and it stays quieter until the next nights refill it.
  const CROWD = { town: 1, woods: 0.9, farm: 0.9, pass: 1, lake: 0.8, city: 0.9 };
  /* Things to wear or hold. Everything else in the bag is a supply. */
  const GEAR = {
    bat:     { name: 'Baseball bat', slot: 'hand', say: 'Knocks them back and stuns them longer.', dmg: [24, 32], st: 7, cd: 0.46, loud: 120, stun: 0.9, wear: 1.8 },
    machete: { name: 'Machete', slot: 'hand', say: 'Faster, and cuts much deeper.', dmg: [40, 52], st: 7, cd: 0.34, loud: 80, stun: 0, wear: 2 },
    spear:   { name: 'Spear', slot: 'hand', say: 'Long reach. Keeps them off you, but wears out fast.', dmg: [32, 42], st: 8, cd: 0.5, loud: 70, stun: 0, wear: 3.2, far: 16, made: 1 },
    spike:   { name: 'Spiked bat', slot: 'hand', say: 'A bat that means it. Stuns and tears.', dmg: [40, 50], st: 8, cd: 0.46, loud: 120, stun: 0.9, wear: 2.2, made: 1 },
    rod:     { name: 'Fishing rod', slot: 'hand', say: 'Hold it beside a pool to catch eels. A poor weapon.', dmg: [9, 14], st: 6, cd: 0.5, loud: 50, stun: 0, wear: 3, far: 10, made: 1 },
    shock:   { name: 'Shock baton', slot: 'hand', say: 'Locks their joints, and the current jumps to the next one.', dmg: [26, 34], st: 7, cd: 0.42, loud: 90, stun: 1.1, wear: 1.7, volt: 1 },
    arc:     { name: 'Arc blade', slot: 'hand', say: 'Cuts with light. The current jumps to everything close.', dmg: [56, 70], st: 8, cd: 0.38, loud: 100, stun: 0.3, wear: 1.2, volt: 2, made: 1 },
    edge:    { name: 'Rail blade', slot: 'hand', say: 'A sword ground from a train rail. Slow, heavy, and it cuts everyone in front of you.', dmg: [50, 64], st: 9, cd: 0.52, loud: 90, stun: 0.5, wear: 0.5, far: 14, wide: 1.5, made: 1 },
    fists:   { name: 'Metal fists', slot: 'hand', say: 'Never break. Every third punch lets the current go.', dmg: [15, 21], st: 4, cd: 0.32, loud: 60, stun: 0, wear: 0, made: 1 },
    cap:     { name: 'Heat cap', slot: 'head', say: 'Keeps the warmth in. You use power 15% slower.' },
    helmet:  { name: 'Hard hat', slot: 'head', say: 'Bites and blows hurt 15% less.' },
    leather: { name: 'Armour vest', slot: 'body', say: 'Hard to bite through. 25% less damage.' },
    camo:    { name: 'Stealth cloak', slot: 'body', say: 'They notice you 25% slower.' },
    hiker:   { name: 'Cargo pack', slot: 'back', say: 'Room for 10 more things.' },
    soft:    { name: 'Rubber soles', slot: 'feet', say: 'Your footsteps carry 35% less far.' },
  }, SLOTS = { head: 'Hat', body: 'Cover', back: 'Back', feet: 'Shoes', hand: 'Hand' };
  const STUFF = { food: ['Power cell', 'Charges you by 45.', 'eat', 'Use'], water: ['Coolant', 'Cools you by 50.', 'drink', 'Pour in'], bandage: ['Repair kit', 'Mends 45 hull and stops leaks.', 'heal', 'Use'], bottle: ['Empty flask', 'Throw it to draw them away, or fill it.'], wood: ['Panel', 'For building, for boarding up a door, and for the fire.'],
    pondw: ['Dirty water', 'Cools 50, but may carry a virus. Boil it on a fire, or water your bed.', 'drink', 'Pour in'], potato: ['Glow root', 'A plant bred to hold a charge. Plant it, or bake it. Raw it gives 12.', 'eat', 'Use raw'], onion: ['Volt bulb', 'Plant it, or put it in a brew. Raw it gives 8.', 'eat', 'Use raw'], fish: ['Live eel', 'It bites with electricity. Cure it on a fire. Raw it may carry a virus.', 'eat', 'Use raw'],
    baked: ['Baked root', 'Charges you by 32.', 'eat', 'Use'], grill: ['Cured eel', 'Charges you by 42.', 'eat', 'Use'], stew: ['Bio brew', 'Charges you by 80, and cools 25.', 'eat', 'Use'],
    gas: ['Fuel can', 'Fills the hauler by 40, or makes a fire flask.'], molo: ['Fire flask', 'Burns everything where it lands. Including you.', 'burn', 'Throw'], pills: ['Antivirus', 'Fights off a virus.', 'pills', 'Run'], rag: ['Wire', 'For repair kits and fire flasks.'], nails: ['Bolts', 'For building, hooks and a spiked bat.'], scrap: ['Scrap metal', 'For upgrades. Mends a weapon or the hauler, and can be cut into bolts.'] };
  const FILL = { food: 45, baked: 32, grill: 42, stew: 80, potato: 12, onion: 8, fish: 18 }, READY = ['baked', 'grill', 'food', 'stew'];
  const SMALL = { pills: 1, rag: 1, nails: 1, scrap: 1, chip: 1, core: 1 }; // these fit in your pockets
  // Whole robot parts are worn like anything else, each in a place of its own.
  for (const k in window.Robot.PART) GEAR[k] = window.Robot.PART[k];
  const PSLOT = window.Robot.PSLOT, isPart = k => !!window.Robot.PART[k], gives = f => window.Robot.gives(G.p.wear, f);
  // Things from before the fall. They do nothing but sell.
  const Bot = window.Robot, RELIC = Bot.RELIC; STUFF.chip = ['Chip', 'For upgrades. The stronger ones carry them in their heads.']; STUFF.core = ['Power core', 'For the best upgrades. Hulks carry one.']; for (const k in RELIC) { STUFF[k] = [RELIC[k][0], RELIC[k][1] + ' A trader pays ' + RELIC[k][2] + ' credits, or more.']; SMALL[k] = 1; }
  const MAKE = [
    { id: 'bandage', need: { rag: 2 }, say: 'Mends hull and stops leaks.' }, { id: 'spear', need: { wood: 1, rag: 1 }, say: 'Long reach, wears out fast.' },
    { id: 'spike', need: { bat: 1, nails: 2 }, say: 'Turns your baseball bat into something worse.' }, { id: 'molo', need: { bottle: 1, rag: 1, gas: 1 }, say: 'Throw it at a crowd.' },
    { id: 'rod', need: { wood: 1, rag: 1, nails: 1 }, say: 'Hold it beside a pool to catch eels.' }, { id: 'nails', n: 4, need: { scrap: 1 }, say: 'Four bolts from one piece of scrap.' },
    { id: 'arc', need: { machete: 1, chip: 3, core: 1 }, say: 'Puts a live edge on your machete.' }, { id: 'mendw', need: { scrap: 1 }, name: 'Mend weapon', say: 'Puts 45% back on what you are holding.' },
  ];
  const COOK = [
    { id: 'baked', need: { potato: 1 }, say: 'Charges 32.' }, { id: 'grill', need: { fish: 1 }, say: 'Charges 42.' },
    { id: 'stew', need: { fish: 1, potato: 1, onion: 1, water: 1 }, say: 'Charges 80 and cools 25.' }, { id: 'water', name: 'Boil dirty water', need: { pondw: 1 }, say: 'Makes it clean coolant.' },
  ];
  const BUILD = {
    wall:   { name: 'Panel wall', need: { wood: 1, nails: 1 }, hp: 150, say: 'Blocks the way and the view until they break it.' },
    gate:   { name: 'Gate', need: { wood: 2, nails: 2 }, hp: 130, say: 'Opens for you and your friends only.' },
    box:    { name: 'Storage box', need: { wood: 3, nails: 2 }, hp: 90, say: 'Keeps 40 things safe.' },
    camp:   { name: 'Campfire', need: { wood: 2, rag: 1 }, hp: 60, say: 'Cure eels, boil water and get warm. Feed it panels.' },
    plot:   { name: 'Grow bed', need: { wood: 2, nails: 1 }, hp: 70, say: 'Grows glow roots and volt bulbs. Not in snow.' },
    barrel: { name: 'Rain barrel', need: { wood: 3, scrap: 1 }, hp: 80, say: 'Collects clean coolant when it rains.' },
    gen:    { name: 'Generator', need: { scrap: 4, nails: 4, rag: 1 }, hp: 80, say: 'Burns fuel for light and heat, and keeps things cold. Loud.' },
    roll:   { name: 'Charge mat', need: { rag: 4 }, hp: 40, say: 'Reboot anywhere. Put walls round it first.' },
  }, HOLD = 40;
  /* Who you were before. A job gives you a head start; strengths cost points and weaknesses give them back. */
  const JOB = {
    none:   { name: 'Technomancer', say: 'Learned it all alone. Two points to spend.', pts: 2 },
    post:   { name: 'Courier', say: 'Running 2 and rubber soles.', xp: { run: 41 }, gear: ['soft'] },
    wood:   { name: 'Builder', say: 'Building 2, five panels and eight bolts.', xp: { build: 41 }, kit: { wood: 3, nails: 8 } },
    ward:   { name: 'Street medic', say: 'Repair kits mend more. Starts with two more and antivirus.', kit: { bandage: 2, pills: 1 } },
    soil:   { name: 'Grower', say: 'Farming 2, curing 1, glow roots and volt bulbs.', xp: { farm: 41, cook: 11 }, kit: { potato: 2, onion: 2 } },
    wrench: { name: 'Mechanic', say: 'Cars need one scrap, not three, and last longer.', kit: { scrap: 2 } },
    boat:   { name: 'Eel catcher', say: 'Fishing 2 and a rod.', xp: { fish: 41 }, gear: ['rod'] },
    watch:  { name: 'Night guard', say: 'Fighting 2 and six more bullets.', xp: { fight: 41 }, kit: { ammo: 6 } },
  };
  const TRAIT = {
    lungs: { name: 'Big battery', pts: -1, say: 'Running drains it 25% less.' }, tough: { name: 'Hard shell', pts: -2, say: 'Every blow does 15% less.' }, hush: { name: 'Quiet joints', pts: -2, say: 'Its steps carry 30% less far.' },
    little: { name: 'Low power', pts: -1, say: 'It uses power 25% slower.' }, haul: { name: 'Extra rack', pts: -2, say: 'Room for 5 more things.' }, gut: { name: 'Clean filters', pts: -1, say: 'Dirty water and live eels never carry a virus in.' },
    knee: { name: 'Bad knee', pts: 2, say: 'It runs 12% slower.', not: 'lungs' }, frail: { name: 'Thin shell', pts: 2, say: 'Every blow does 15% more.', not: 'tough' }, clumsy: { name: 'Heavy feet', pts: 1, say: 'Its steps carry 30% further.', not: 'hush' },
    hungry: { name: 'Power leak', pts: 1, say: 'It uses power 30% faster.', not: 'little' }, shaky: { name: 'Loose fingers', pts: 1, say: 'Searching and building take 30% longer.' }, sleepy: { name: 'Old memory', pts: 1, say: 'It needs a reboot 35% sooner.' },
  };
  const LOOKS = { body: ['Man', 'Woman'], cut: ['Long coat', 'Parka', 'Overalls'], skin: ['#f0c6a0', '#dba27a', '#a86f4a', '#6e452e'], hair: ['#d8b062', '#3a2417', '#a8662c', '#1d1512', '#8a8a86'], coat: ['#48607c', '#383b44', '#e27a2c', '#8c2f2a', '#3f6a72', '#5b6e3a', '#c9a13a'] };
  // The hero, unless you change them.
  const ME = () => ({ name: 'Corin Vale', job: 'none', traits: [], look: { body: 1, cut: 2, skin: 0, hair: 0, coat: 2 }, v: 4 });
  const who = (() => { const a = ME(), b = store.get('who', null); if (!b || typeof b !== 'object') return a; if (JOB[b.job]) a.job = b.job; if (typeof b.name === 'string' && b.name.trim()) a.name = b.name.slice(0, 16); if (Array.isArray(b.traits)) a.traits = b.traits.filter(k => TRAIT[k]); if (b.v >= 4) for (const k in LOOKS) if (b.look && LOOKS[k][b.look[k]]) a.look[k] = b.look[k]; if (points(a) < 0) a.traits = []; return a; })();
  function points(w) { return (JOB[w.job].pts || 0) + w.traits.reduce((n, k) => n + TRAIT[k].pts, 0); }
  const is = k => G.p.who.job === k, has = k => G.p.who.traits.includes(k);
  // Where a blow lands, and what it costs you until it heals.
  const LIMB = { leg: ['Leg', 'You limp.'], arm: ['Arm', 'You hit weaker and slower.'], chest: ['Chest', 'Boost comes back slowly.'], head: ['Head', 'The picture shakes. Aiming is harder.'] };
  const sore = k => { const w = G.p.hurt[k]; return w ? clamp(w.v / 100, 0, 1) * (w.wrap ? 0.45 : 1) : 0; };
  // Cars left in the streets. They need work before they run, and every one has a boot.
  const CAR = { saloon: { name: 'car', type: 0, top: 1.1, tough: 0.85, hold: 15 }, pickup: { name: 'pickup', type: 1, top: 1, tough: 1, hold: 30 }, van: { name: 'van', type: 2, top: 0.82, tough: 1.3, hold: 45 }, truck: { name: 'hauler', type: 1, top: 1, tough: 1, hold: 30 } };
  const SKILL = { fight: ['Fighting', 'Hit harder, break weapons less'], sneak: ['Sneaking', 'Harder to notice while crouched'], build: ['Building', 'Stronger boards'], run: ['Running', 'Running tires you less'], farm: ['Farming', 'Bigger harvests'], fish: ['Fishing', 'Lose fewer eels'], cook: ['Curing', 'What you cure charges you more'] };
  const lvl = k => Math.min(5, Math.floor(Math.sqrt(G.p.xp[k] / 10)));
  function learn(k, n) { const a = lvl(k); G.p.xp[k] += n; if (lvl(k) > a) { log(SKILL[k][0] + ' is now level ' + lvl(k) + '.', 'good'); Sfx.play('part'); } }
  const freeGear = () => Object.keys(GEAR).filter(k => !GEAR[k].made && !G.items.some(i => i.part === k) && !G.p.gear.includes(k) && !wears(k) && !G.built.concat(G.lot, G.car || [], mate() || []).some(b => b.gear && b.gear.includes(k)));
  const wears = id => Object.values(G.p.wear).includes(id), room = () => (wears('hiker') ? 24 : 14) + gives('room') + (has('haul') ? 5 : 0), used = () => { const p = G.p; let n = p.gear.length; for (const k in STUFF) if (!SMALL[k]) n += p[k]; return n; };
  // Whatever does not fit is left on the ground beside you.
  function stow(k, n) { const p = G.p; for (let i = 0; i < n; i++) if (SMALL[k] || used() < room()) p[k]++; else spill(k); }
  function spill(type, part) { const p = G.p, a = rand(0, TAU); let x = p.x + Math.cos(a) * 20, y = p.y + Math.sin(a) * 20; if (solid(x, y)) { x = p.x; y = p.y; } G.items.push({ type, part, x, y, rest: 1.5 }); }
  function leave(type, part) { spill(type, part); G.items[G.items.length - 1].left = 1; }
  function gain(id) { const p = G.p, g = GEAR[id]; if (isPart(id) && !p.seen.includes(id)) p.seen.push(id); if (g.slot === 'hand' && !p.cond[id]) p.cond[id] = Math.round(rand(60, 100)); if (!p.wear[g.slot] || g.slot === 'hand' && p.wear.hand === 'fists') { if (p.wear[g.slot] && p.wear[g.slot] !== 'fists') { if (used() < room()) p.gear.push(p.wear[g.slot]); else spill('gear', p.wear[g.slot]); } p.wear[g.slot] = id; log((isPart(id) ? 'Fitted: ' : 'You put on the ') + g.name.toLowerCase() + '. ' + g.say, 'good'); if (g.slot === 'hand') $('#log').lastChild.textContent = 'You take the ' + g.name.toLowerCase() + '. ' + g.say; } else { p.gear.push(id); log('Found a ' + g.name.toLowerCase() + '. It is in your bag.', 'good'); } Sfx.play('pick'); }
  function dropGear(n) { while (n-- > 0) { const id = rareGear(); if (!id) return; const r = pickOf(G.m.rooms), q = wander({ x: r.cx * T + 12, y: r.cy * T + 12 }, 2); G.items.push({ type: 'gear', part: id, x: q.x, y: q.y }); } }
  // A day lasts four and a half minutes: light, a slow dusk, a minute of night, then dawn.
  const DAY = 270, DUSK = 185, DAWN = 250;
  const daylight = t => { const c = t % DAY; return c < DAWN ? clamp(1 - (c - 15) / 170, 0, 1) : (c - DAWN) / (DAY - DAWN); };
  let use3d = true, forceSky = '', level = 'town';
  let G = null, mode = 'menu', diff = store.get('diff', 'quiet'), muted = store.get('muted', false), touch = matchMedia('(pointer:coarse)').matches;
  if (!DIFF[diff]) diff = 'quiet';
  const keys = {}, mouse = { x: 0, y: 0, on: false }, stick = { id: null, x: 0, y: 0, dx: 0, dy: 0 };

  /* ================= setup ================= */
  // `one` plays a single small map: the menu's backdrop, and a quick bench for the tests. `old` is a saved game to go on with.
  let solo = false;
  // One city: dirt tracks between the districts become streets, and the ground round every building is paved. Only the look of the ground changes, and the sky train gets its pillars.
  function merge(m) {
    const { GRASS, ROAD, WALK, DIRT } = Logic.GROUND, W = m.W, H = m.H, I = (x, y) => y * W + x, was = Logic.highrise(m).gt.slice(), run = (x, y, a, b) => { let n = 1; for (const k of [-1, 1]) for (let i = 1; i < 20; i++) { const X = x + a * i * k, Y = y + b * i * k; if (X < 0 || Y < 0 || X >= W || Y >= H || was[I(X, Y)] !== DIRT && was[I(X, Y)] !== ROAD) break; n++; } return n; }, road = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (was[I(x, y)] === DIRT) { const a = run(x, y, 1, 0) >= 20, b = run(x, y, 0, 1) >= 20; if (a && (was[I(x, Math.max(0, y - 1))] === DIRT || was[I(x, Math.min(H - 1, y + 1))] === DIRT) || b && (was[I(Math.max(0, x - 1), y)] === DIRT || was[I(Math.min(W - 1, x + 1), y)] === DIRT)) { m.gt[I(x, y)] = ROAD; road[I(x, y)] = 1; } }
    const pave = (x, y) => { const i = I(x, y); if (x >= 0 && y >= 0 && x < W && y < H && m.gt[i] === GRASS && !m.tall[i]) m.gt[i] = WALK; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (road[I(x, y)]) for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) pave(x + i, y + j);
    for (const h of m.houses) for (let y = h.y - 2; y < h.y + h.h + 3; y++) for (let x = h.x - 2; x < h.x + h.w + 2; x++) { pave(x, y); const i = I(x, y); if (m.gt[i] === DIRT) m.gt[i] = WALK; }
    m.stalls = []; for (const f of m.fires) { let best = null, bd = 1e9; for (let y = f.y - 8; y < f.y + 8; y++) for (let x = f.x - 9; x < f.x + 8; x++) { let ok = true; for (let j = -1; j < 3 && ok; j++) for (let i = -1; i < 4; i++) { const k = I(x + i, y + j); if (x < 4 || y < 4 || x > W - 8 || y > H - 7 || m.g[k] !== 1 || m.block[k] || was[k] === Logic.GROUND.INDOOR || was[k] === ROAD) { ok = false; break; } } const d = Math.hypot(x + 1 - f.x, y - f.y + 1); if (ok && d > 3.2 && d < bd) { bd = d; best = { x, y }; } } if (best) { for (let i = 0; i < 3; i++) m.block[I(best.x + i, best.y)] = 1; m.stalls.push(best); } }
    m.rail = { y: m.roads[0].y - 2, posts: [] }; for (let x = 19; x < W - 8; x += 14) { const i = I(x, m.rail.y); if (m.g[i] !== 1 || m.block[i] || was[I(x, m.rail.y - 1)] === ROAD) continue; m.block[i] = 1; m.rail.posts.push(x); }
    // The Neon District is a trading city: rows of stalls along its streets, and homes that were searched long ago.
    { const z = m.zones.find(k => k.kind === 'city'), mid = [z.x + z.w / 2, z.y + z.h / 2], a = []; for (let y = z.y + 5; y < z.y + z.h - 6; y++) for (let x = z.x + 4; x < z.x + z.w - 7; x++) { let ok = true, near = false; for (let j = -1; j < 4 && ok; j++) for (let i = -1; i < 4; i++) { const k = I(x + i, y + j); if (j === 3) { if (was[k] === ROAD || m.gt[k] === ROAD) near = true; continue; } if (m.g[k] !== 1 || m.block[k] || was[k] === Logic.GROUND.INDOOR || was[k] === ROAD || m.gt[k] === ROAD) { ok = false; break; } } if (ok && near) a.push({ x, y, d: Math.hypot(x - mid[0], y - mid[1]) }); }
      a.sort((p, q) => p.d - q.d); let n = 0; for (const s of a) { if (n >= 9) break; if (m.stalls.some(q => Math.abs(q.x - s.x) + Math.abs(q.y - s.y) < 8)) continue; for (let i = 0; i < 3; i++) m.block[I(s.x + i, s.y)] = 1; m.stalls.push({ x: s.x, y: s.y, sign: [7, 10, 1, 3, 0, 4, 13, 9, 7][n++] }); }
      for (const o of m.props) if (o.search && o.type !== 'stairs' && Logic.safe(m, o.x, o.y) && (o.id * 7 + m.seed) % 10 < 7) o.done = true; }
    return Logic.fence(m);
  }
  function newGame(seed, one, old) {
    const D = DIFF[diff], sd = seed === undefined ? (Math.random() * 1e9) | 0 : seed, m = one || solo ? Logic.generateTown(sd, level) : merge(Logic.generateWorld(sd, level)), size = m.world ? 1.15 : m.W * m.H / 4144;
    if (m.world) { const hub = o => Logic.zoneAt(m, o.x, o.y) === 'city'; for (const h of m.houses) if (!hub(h)) h.lit = 0; m.lamps = m.lamps.filter(hub); } // ruins have no power
    W3 = use3d && !!WD && WD.init(gl3); yaw = W3 ? WD.YAW : 0; gl3.style.display = W3 ? 'block' : 'none';
    const wx = old ? old.wx : m.world ? ['clear', 'clear', 'rain'][sd % 3] : ['clear', 'rain', 'clear', 'snow'][sd % 4], sky = forceSky || LV[level].sky || wx, snowAt = (x, y) => forceSky ? forceSky === 'snow' : m.world ? LV[Logic.zoneAt(m, x + Math.sin(y * 0.7) * 2.2 + Math.sin(y * 0.23 + 2) * 2.5, y + Math.sin(x * 0.6) * 1.6 + Math.sin(x * 0.19) * 1.8)].sky === 'snow' : sky === 'snow', ground = new A.Ground(m, W3, snowAt);
    G = {
      built: [], plan: null, spot: null, caught: {}, cut: [], L: LV[level], sky, wx, snowAt, ground, fires: [], zone: level, left: {}, car: null, aid: 0, saveT: 20, bolt: 0, horde: 0, camp: campers(m), day: 1, nights: 0, night: false, hunt: 0, cap: Math.round(D.cap * Math.sqrt(size)), warm: 0, wave: 0, roofs: !W3 ? m.houses.map(h => ({ h, c: A.paintRoof(h), a: 1 })) : [], m, D, fg: ground, t: 0, zs: [], fx: [], nums: [], shots: [], rings: [], falls: [], surv: [], turning: [], saved: 0, have: [], items: m.items.slice(), found: 0, power: false, shake: 0, flash: 0, kills: 0, hides: 0, over: false, banner: 0, seen: new Uint8Array(m.W * m.H), siren: 0, goalT: 0, danger: 0,
      p: { x: m.start.cx * T + 12, y: m.start.cy * T + 12, hp: 100, st: 100, a: Math.PI / 2, dir: 0, step: 0, crouch: false, light: true, hide: null, back: null, inv: 0, cd: 0, swing: 0, swa: 0, ammo: D.ammo, bottle: 2, bandage: 1, food: 1, water: 1, wood: 2, gear: [], wear: { hand: 'fists' }, cond: {}, xp: { fight: 0, sneak: 0, build: 0, run: 0, farm: 0, fish: 0, cook: 0 }, pondw: 0, potato: 0, onion: 0, fish: 0, baked: 0, grill: 0, stew: 0, gas: 0, molo: 0, pills: 0, rag: 0, nails: 0, scrap: 0, chip: 0, core: 0, credits: 0, up: Bot.fresh(), seen: [], surge: 0, heat: 0, over: 0, rank: 0, been: [], sold: 0, hulks: 0, combo: 0, bleed: 0, sick: 0, rest: 100, sleep: false, drive: false, fed: 100, wet: 100, busy: null, who: JSON.parse(JSON.stringify(who)), hurt: {}, held: false, stepS: 0, breathT: 0, still: 0, tired: false, loud: 0, moving: false },
    };
    for (const k in RELIC) G.p[k] = 0; G.bought = {};
    G.lot = []; G.cur = null; G.off = 2 + sd % 3; G.dark = false; if (!old) kitOut();
    m.shut = new Uint8Array(m.W * m.H); G.fogC = A.cv(m.W, m.H); G.fogI = G.fogC[1].createImageData(m.W, m.H);
    for (let i = 0; i < m.W * m.H; i++) G.fogI.data[i * 4 + 3] = 255;
    G.cam = { x: G.p.x, y: G.p.y }; resize(); if (m.world) for (const z of m.zones) G.left[z.kind] = Math.round(crowd(z.kind) * 2.4);
    if (m.world) parkCars(m); if (old) restore(old); else { if (m.world) { partner(); parkMedic(); parkRook(); } if (W3 || m.world) scavengers(); for (let i = 0; i < Math.round(D.walkers * 1.7 * size); i++) spawn('walker', 16); dropGear(m.world ? 8 : 2 + Math.round(m.houses.length / 2)); spawn('runner', 20); spawn('listener', 20); pantry(); relics(2); firstPart(); } G.base = m.world ? crowd(G.zone) + 2 : G.zs.length;
    $('#log').textContent = '';
    partIcons(); if (old) { log('You pick up where you left off.'); banner('Day ' + (G.nights + 1)); } else { log(G.L.wake); banner(pickOf(G.L.open)); }
    setHud(true); tips(); mode = 'play'; show(null);
  }
  /* Ferro kept the gates for thirty years and now keeps a counter. They teach a machine to fight, one rank at a time. */
  const SENTRY = ['Nothing dead gets past us.', 'Walk in. Keep your weapons low.', 'Quiet night. I do not trust it.', 'Stalls are open late.'], KEEPER = ['Scrap, wire, teeth, I buy it all.', 'Fresh parts today.', 'You find it, I pay for it.', 'Best prices inside the walls.'], FOLK = ['Mind the slush.', 'Is that robot yours?', 'They say the lake lights came back on.', 'I have not been outside the wall in years.', 'Noodles?', 'The guards never sleep. I checked.'];
  const FERRO = ['Stand up straight. You are a machine, not a coat rack.', 'I can bend a shot round a corner. Ask me how.', 'Corin built you? Then you had better be good.', 'Ranks are earned. Come and see me.'], RANKS = [
    { name: 'Gate hand', ask: 'Put down 10 of the dead.', n: 10, got: () => G.kills, say: 'The rail blade and Overdrive.', give() { gain('edge'); G.p.heat = 100; } },
    { name: 'Gate runner', ask: 'Walk through 3 different districts.', n: 3, got: () => G.p.been.length, say: '120 credits, and your shots bend to a second target.', give() { G.p.credits += 120; } },
    { name: 'Ruin runner', ask: 'Sell 8 old-world things.', n: 8, got: () => G.p.sold, say: 'A power core, and Overdrive lasts 4 seconds longer.', give() { G.p.core++; } },
    { name: 'Night runner', ask: 'Live through 3 nights.', n: 3, got: () => G.nights, say: '2 chips and a power core, and Overdrive fills twice as fast.', give() { G.p.chip += 2; G.p.core++; } },
    { name: 'Free blade', ask: 'Bring down 3 hulks.', n: 3, got: () => G.p.hulks, say: '400 credits, and every swing in Overdrive throws light twice as far.', give() { G.p.credits += 400; } },
  ];
  const rankReady = () => { const q = RANKS[G.p.rank]; return !!q && q.got() >= q.n; };
  function rankUp() { const p = G.p; if (!rankReady()) return false; const q = RANKS[p.rank++]; q.give(); Sfx.play('up'); G.fx.push({ surge: 50, x: p.x, y: p.y, t: 0 }); banner(q.name); log('Ferro makes you a ' + q.name.toLowerCase() + '. ' + q.say, 'good'); if (p.rank === 1) log('Hits fill Overdrive. When it glows, press ' + (touch ? 'the blade button' : 'X') + '.', 'good'); save(); return true; }
  // Overdrive: a few seconds of everything the core can give.
  const overT = () => 8 + (G.p.rank > 2 ? 4 : 0), stoke = n => { const p = G.p; if (p.rank && !(p.over > 0)) p.heat = Math.min(100, p.heat + n * (p.rank > 3 ? 2 : 1)); };
  function overdrive() { const p = G.p; if (!p.rank || p.over > 0 || p.hide || p.drive || G.over) return; if (p.heat < 100) { num(p.x, p.y - 30, Math.floor(p.heat) + '%', '#7fd8e0'); Sfx.play('click'); return; } p.heat = 0; p.over = overT(); p.busy = null; p.tired = false; p.st = 100; G.shake = calm ? 0 : 6; G.fx.push({ surge: 90, x: p.x, y: p.y, t: 0 }); Sfx.play('surge'); num(p.x, p.y - 34, 'Overdrive', '#6af2ff'); for (const z of G.zs) if (hyp(z.x - p.x, z.y - p.y) < 90 && !z.k.big) z.stun = Math.max(z.stun, 0.8); hud(); }
  // The blade throws a crescent of light that goes through whatever it meets.
  function wave(a) { const p = G.p, far = ray(G.m, p.x, p.y, a, p.rank > 4 ? 230 : 115); G.fx.push({ wave: far, x: p.x, y: p.y, a, t: 0 }); for (const z of G.zs.slice()) { const d = hyp(z.x - p.x, z.y - p.y), b = Math.atan2(z.y - p.y, z.x - p.x); if (d < far + z.k.r && d > 40 && Math.abs(angd(b, a)) < 0.55 && los(G.m, p.x, p.y, z.x, z.y)) hurtZ(z, rand(38, 50), b, false); } }
  const crowd = k => Math.round(DIFF[diff].walkers * 1.9 * CROWD[k]);
  // The world only keeps the dead who are near you; the rest are a number for each place.
  function stream() {
    const p = G.p, m = G.m, k = Logic.zoneAt(m, p.x / T, p.y / T); for (const o of m.fires) if (hyp(o.x * T - p.x, o.y * T - p.y) < hyp(m.fire.x * T - p.x, m.fire.y * T - p.y)) m.fire = o;
    if (!p.been.includes(k)) p.been.push(k); if (k !== G.zone) { G.zone = k; G.base = crowd(k) + 2; G.cap = Math.round(crowd(k) * 1.5) + 2; if (!(G.named > G.t)) { G.named = G.t + 40; banner(LV[k].open[0]); } } const s = forceSky || LV[k].sky || G.wx; G.sky = s === 'snow' && !LV[k].sky && !forceSky ? 'clear' : s;
    if (G.m.world) G.zs = G.zs.filter(z => !inCity(z));
    for (const z of G.zs.slice()) { const d = hyp(z.x - p.x, z.y - p.y); if (d > (z.st === 'chase' || z.horde ? 90 : 62) * T) { G.zs.splice(G.zs.indexOf(z), 1); if (!z.horde && z.kind !== 'butcher') G.left[Logic.zoneAt(m, z.x / T, z.y / T)]++; } }
    if (inCity() !== !!G.inside) { G.inside = inCity(); if (G.inside) { banner('Safe city'); log('Inside the walls. The guards stop the dead at the gates. Every stall here buys and sells.', 'good'); G.horde = G.horde || 0; } else log('You leave the city. Nobody guards you out here.', 'bad'); }
    if (!G.inside && G.zs.length < crowd(k) && G.left[k] > 0) { const q = Math.random(), z = spawn(q < 0.1 ? 'runner' : q < 0.18 ? 'listener' : q > 0.97 - Math.min(0.12, G.nights * 0.03) ? 'hulk' : 'walker', 30); if (z) G.left[k]--; }
  }
  /* A life is kept as the seed of its land and what changed since. */
  const KEEP = ['hp', 'st', 'x', 'y', 'a', 'crouch', 'light', 'ammo', 'bottle', 'bandage', 'food', 'water', 'wood', 'gear', 'wear', 'cond', 'xp', 'gas', 'molo', 'pills', 'rag', 'nails', 'scrap', 'bleed', 'sick', 'rest', 'fed', 'wet', 'pondw', 'potato', 'onion', 'fish', 'baked', 'grill', 'stew', 'who', 'hurt', 'chip', 'core', 'credits', 'up', 'seen', 'surge', 'heat', 'rank', 'been', 'sold', 'hulks'].concat(Object.keys(RELIC)), KEEPG = ['bought', 'dark', 'caught', 'cut', 't', 'nights', 'night', 'found', 'have', 'power', 'warm', 'kills', 'hides', 'left', 'wx', 'horde', 'aid', 'zone'];
  function save() {
    if (!G || !G.m.world || G.over || mode === 'menu') return; const o = { v: 1, built: G.built, seed: G.m.seed, home: G.m.kind, diff, p: {}, g: {}, items: G.items.map(i => [i.type, i.part, i.x | 0, i.y | 0, i.left]), done: G.m.props.filter(q => q.search && q.done).map(q => q.id), boards: G.m.doors.map((d, i) => [i, Math.round(d.board || 0)]).filter(q => q[1] > 0), surv: G.surv.map(q => ({ who: q.who, name: q.name, x: q.x, y: q.y, hp: q.hp, st: q.st, met: q.met, loot: q.loot, store: q.store, gear: q.gear, mate: q.mate, medic: q.medic, rook: q.rook })), car: G.car && tin(G.car), lot: G.lot.map(tin), cur: G.p.drive ? G.lot.indexOf(G.cur) : -1 };
    for (const k of KEEP) o.p[k] = G.p[k]; if (G.p.hide) { o.p.x = G.p.back.x; o.p.y = G.p.back.y; } if (G.p.drive) o.p.drive = true; for (const k of KEEPG) o.g[k] = G[k]; o.wx = G.wx; store.set('save', o);
  }
  const tin = c => ({ x: c.x, y: c.y, a: c.a, fuel: c.fuel, hp: c.hp, runs: c.runs, store: c.store, gear: c.gear });
  // The start your old life gives you.
  function kitOut() { const p = G.p, j = JOB[p.who.job]; Object.assign(p.xp, j.xp); for (const k in j.kit || {}) p[k] += j.kit[k]; for (const id of j.gear || []) { const g = GEAR[id]; if (g.slot === 'hand') { p.cond[id] = 100; p.gear.push(id); } else p.wear[g.slot] = id; } }
  // Some of the wrecks are not wrecks. The same ones every time for the same land.
  function parkCars(m) {
    const n = {}; for (const o of m.props) { if (o.type !== 'wreck') continue; const z = Logic.zoneAt(m, o.x, o.y), k = (o.id * 7 + m.seed) % 11; if (k > 4 || (n[z] || 0) > 1) continue;
      let free = false; for (const d of [3, -5]) { let ok = true; for (let i = 0; i < 5 && ok; i++) for (let j = 0; j < 2; j++) if (!walk(m, o.x + d + i - (d < 0 ? 0 : 0), o.y + j)) { ok = false; break; } if (ok) free = d > 0 ? 1 : -1; } if (!free) continue; n[z] = (n[z] || 0) + 1;
      o.type = 'gone'; o.hide = o.search = undefined; const kind = ['saloon', 'van', 'pickup'][(o.id + m.seed) % 3], c = centre(o);
      G.lot.push({ spot: [o.x, o.y, o.w, o.h], kind, paint: (o.id + m.seed) % 5, x: c.x, y: c.y, a: free > 0 ? 0 : Math.PI, v: 0, fuel: 8 + (o.id * 13 + m.seed) % 30, hp: 25 + (o.id * 17 + m.seed) % 30, runs: false, run: false, n: 0, store: k === 1 ? { food: 2, water: 1 } : k === 2 ? { wood: 3, nails: 4 } : k === 3 ? { gas: 1, rag: 2 } : {}, gear: [] }); }
  }
  // A parked car is in everyone's way, route-finding included, until somebody drives it off.
  function unpark(c) { if (!c || !c.spot) return; const [x, y, w, h] = c.spot, m = G.m; c.spot = null; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) m.block[(y + j) * m.W + x + i] = 0; }
  const spec = c => CAR[c.kind || 'truck'], autos = () => G.car ? [G.car].concat(G.lot) : G.lot;
  function restore(o) {
    const xp = G.p.xp; Object.assign(G.p, o.p); G.p.xp = Object.assign(xp, o.p.xp); G.p.who = G.p.who || ME(); if (!(G.p.who.v >= 4)) Object.assign(G.p.who, { look: ME().look, v: 4 }); /* saved before there was a painting */ G.p.hurt = G.p.hurt || {}; G.p.up = Object.assign(Bot.fresh(), o.p.up); G.p.gear = G.p.gear.filter(k => GEAR[k]); if (!GEAR[G.p.wear.hand]) G.p.wear.hand = 'fists'; Object.assign(G, o.g); (o.lot || []).forEach((c, i) => { if (!G.lot[i]) return; if (!c.spot) unpark(G.lot[i]); Object.assign(G.lot[i], c); }); for (const b of o.built || []) setUp(b); G.items = o.items.map(([type, part, x, y, left]) => ({ type, part: part || undefined, x, y, left })); for (const id of o.done) G.m.props[id].done = true; for (const [i, v] of o.boards) G.m.doors[i].board = v;
    G.surv = o.surv.map((s, i) => Object.assign({ k: { r: 6 }, a: 0, path: null, pi: 0, think: 0, wait: 1, step: 0, ph: i, cd: 0, swing: 0, hurt: 0, say: '', sayT: 0, goal: null }, s)); if (!mate()) partner(); { const e = mate(); e.store = e.store || {}; e.gear = (e.gear || []).filter(k => GEAR[k]); } if (!medicBot()) parkMedic(); if (!rookBot()) parkRook(); if (o.car) { rollOut(); Object.assign(G.car, o.car); } G.cam = { x: G.p.x, y: G.p.y }; if (G.p.drive) { G.cur = o.cur >= 0 && G.lot[o.cur] || G.car; if (G.cur) G.cur.run = true; else G.p.drive = false; } if (G.dark) for (const h of G.m.houses) h.lit = 0;
    for (const q of [G.p, ...G.surv]) if (!G.p.hide && !walk(G.m, Math.floor(q.x / T), Math.floor(q.y / T))) { const c = { x: G.m.start.cx * T + 12, y: G.m.start.cy * T + 12 }; q.x = c.x; q.y = c.y; } // an older save can put someone inside a wall that is new
    for (let i = 0; i < crowd(G.zone) * 0.7; i++) if (G.left[G.zone] > 0 && spawn('walker', 22)) G.left[G.zone]--;
  }
  const saved = () => { const o = store.get('save', null); return o && o.v === 1 && LV[o.home] && DIFF[o.diff] ? o : null; };
  // Three survivors keep a fire going. They shoot what comes close, until the bullets run out.
  function campers(m) {
    const a = [], SAY = ['Come closer. I buy old-world things.', 'Keep your voice down after dark.', 'That red hauler still turns over. Just needs parts.', 'Bring me something from before. I pay in credits.', 'A robot with one eye. Now I have seen everything.', 'I counted nine on the main road.', 'They cannot see you in the long grass.', 'Somebody left a light on. Nobody lives there.'];
    for (const f of m.fires && m.fires.length ? m.fires : [m.fire]) for (const [x, y, who, sit] of [[-1.6, 0.9, 'guardB', 1], [2.5, 1.0, 'guardC', 1], [-0.6, -1.4, 'guardA', 0]]) { const X = (f.x + x) * T + 12, Y = (f.y + y) * T + 12; if (walk(m, Math.floor(X / T), Math.floor(Y / T))) a.push({ f, x: X, y: Y, who, sit, ammo: who === 'guardA' ? 10 : 0, cool: 0, ph: a.length * 2.1, say: '', sayT: 0, next: 2 + a.length * 5 }); }
    { const s = (m.stalls || []).slice().sort((u, v) => hyp(u.x - m.start.cx, u.y - m.start.cy) - hyp(v.x - m.start.cx, v.y - m.start.cy))[0]; let c = null, cd = 1e9; if (s) for (let y = s.y - 1; y < s.y + 5; y++) for (let x = s.x - 4; x < s.x + 8; x++) { const d = hyp(x - s.x - 4.5, y - s.y - 1.5); if (d < cd && walk(m, x, y) && m.gt[y * m.W + x] !== 4 && hyp(x - s.x - 1, y - s.y) > 2.6 && !a.some(q => hyp(q.x / T - x, q.y / T - y) < 1.6)) { cd = d; c = [x, y]; } } if (c) a.push({ f: { x: c[0] - 0.4, y: c[1] + 2 }, x: c[0] * T + 12, y: c[1] * T + 12, who: 'ferro', name: 'Ferro', ammo: 1e6, cool: 0, ph: 1, say: '', sayT: 0, next: 3 }); }
    // Two guards at every gate of the city, one keeper at every stall inside it.
    for (const g of m.gates || []) if (g.zone === 'city') { const out = g.v ? g.at === m.zones.find(z => z.kind === 'city').x ? -1 : 1 : 1; for (const i of [g.a, g.b - 1]) { const X = g.v ? g.at + out : i, Y = g.v ? i : g.at + out; if (walk(m, X, Y)) a.push({ f: { x: X + (g.v ? out * 4 : 0), y: Y + (g.v ? 0 : 4) }, x: X * T + 12, y: Y * T + 12, who: 'sentry', name: 'A gate guard', gate: 1, ammo: 1e6, cool: 0, ph: a.length * 1.7, say: '', sayT: 0, next: 4 + a.length }); } }
    (m.stalls || []).forEach((s, i) => { if (s.sign !== undefined) a.push({ f: { x: s.x + 1, y: s.y + 5 }, x: (s.x + 2.75) * T, y: (s.y + 1.3) * T, who: 'folk' + i % 6, keeper: 1, ammo: 0, sit: 0, cool: 0, ph: i * 2.3, say: '', sayT: 0, next: 5 + i * 3 }); });
    a.lines = SAY; return a;
  }
  /* Scavengers: living people with their own day. They search houses, fight one zombie, run from more, and join you if you ask. */
  /* Your partner: the technomancer who woke you. Always at your side, never lost for good. */
  const mate = () => G.surv.find(s => s.mate), pal = () => G.p.who.name.split(' ')[0], REVIVE = 2.4;
  function partner() {
    const p = G.p, q = wander(p, 2); G.surv.unshift({ mate: 1, store: {}, gear: [], who: 'guardE', name: pal(), k: { r: 6 }, x: q.x, y: q.y, a: 0, hp: 100, st: 'follow', path: null, pi: 0, think: 0, wait: 0, step: 0, ph: 2, cd: 0, swing: 0, hurt: 0, loot: 0, say: '', sayT: 0, met: true, goal: null, zap: 1, down: 0, next: 12 });
  }
  const kin = s => s.mate || s.medic || s.rook, medicBot = () => G.surv.find(s => s.medic), rookBot = () => G.surv.find(s => s.rook);
  // The medic robot waits by the fire of your own district, switched off. Wake it and it stays with you.
  function parkMedic() {
    const f = G.m.fire, by = (G.camp || []).find(n => n.who === 'ferro'); let q; for (let i = 0; i < 40; i++) { q = wander({ x: f.x * T + 50, y: f.y * T + 20 }, 2 + i / 12); if (!by || hyp(q.x - by.x, q.y - by.y) > 62) break; } G.surv.push({ medic: 1, who: 'guardD', name: 'Patch-7', k: { r: 6 }, x: q.x, y: q.y, a: 1.2, hp: 100, st: 'off', path: null, pi: 0, think: 0, wait: 0, step: 0, ph: 4, cd: 0, swing: 0, hurt: 0, loot: 0, say: '', sayT: 0, met: true, goal: null, down: 0, next: 20, dose: 0 });
  }
  const PATCH = { idle: ['Hull check: acceptable.', 'I was built for people. You will do.', 'Please stop punching things.', 'Nine hundred patients. You are my first robot.'], fix: ['Hold still. This will not hurt.', 'Sealing that up.', 'Repairing.'], cure: ['Virus found. Virus gone.'] };
  // The guard robot was left by the fire of the nearest other ruined district. It walks in front and takes the blows.
  function parkRook() {
    const m = G.m, h = m.fire, f = (m.fires || []).filter(q => q !== h && !/city/.test(Logic.zoneAt(m, q.x, q.y)) && Logic.zoneAt(m, q.x, q.y) !== Logic.zoneAt(m, h.x, h.y)).sort((a, b) => hyp(a.x - h.x, a.y - h.y) - hyp(b.x - h.x, b.y - h.y))[0]; if (!f) return; let q; for (let i = 0; i < 40; i++) { q = wander({ x: f.x * T + 12, y: f.y * T + 40 }, 2 + i / 12); if (!(m.stalls || []).some(n => hyp((n.x + 1.5) * T - q.x, (n.y + 1) * T - q.y) < 66)) break; }
    G.surv.push({ rook: 1, who: 'guardD', name: 'Rook', k: { r: 7 }, x: q.x, y: q.y, a: 1.2, hp: 100, st: 'off', path: null, pi: 0, think: 0, wait: 0, step: 0, ph: 7, cd: 0, swing: 0, hurt: 0, loot: 0, say: '', sayT: 0, met: true, goal: null, down: 0, next: 30 });
  }
  const ROOK = { idle: ['Nothing gets past.', 'Left foot is loud. Sorry.', 'I guarded a bank once. Empty now.', 'Stay behind me.'], hot: ['Behind me!', 'Mine.', 'Not this one. Not today.'] };
  function updRook(s, dt) {
    const p = G.p, m = G.m, u = p.up.link || 0; if (s.st === 'off') { s.act = 'rest'; return true; } s.next -= dt;
    if (s.st === 'down') { s.down -= dt; s.act = 'rest'; if (s.down <= 0) { s.st = 'follow'; s.hp = 50; log(s.name + ' gets up again.', 'good'); } return true; }
    if (s.hp < 100 && s.hurt < -3) s.hp = Math.min(100, s.hp + dt * 4);
    { const d = hyp(p.x - s.x, p.y - s.y); if (d > 620 && !p.drive) { const q = wander(p, 5); if (!los(m, p.x, p.y, q.x, q.y) || d > 1100) { s.x = q.x; s.y = q.y; s.path = null; } } }
    let foe = null, fd = 1e9; if (!p.hide && !p.sleep) for (const z of G.zs) { const a = hyp(z.x - p.x, z.y - p.y), b = hyp(z.x - s.x, z.y - s.y); if ((z.st === 'chase' || b < 34) && a < 170 && b < fd && b < 240 && los(m, s.x, s.y, z.x, z.y)) { fd = b; foe = z; } }
    if (!foe) { if (s.next < 0) { s.next = rand(60, 100); if (G.danger < 0.1 && !p.hide && !p.crouch) say(s, pickOf(ROOK.idle)); } return false; }
    if (fd > 28) goTo(s, foe.x, foe.y, 92, dt); else { s.a = Math.atan2(foe.y - s.y, foe.x - s.x); if (s.cd <= 0) { s.cd = 1.15; s.swing = 0.24; play('swing', s.x, s.y); hurtZ(foe, rand(26, 38) * (1 + u * 0.25), s.a, false, s); if (!foe.k.big) foe.stun = Math.max(foe.stun || 0, 0.7); if (s.sayT <= 0 && Math.random() < 0.15) say(s, pickOf(ROOK.hot)); } }
    return true;
  }
  function updMedic(s, dt) {
    const p = G.p, m = G.m, u = p.up.link || 0; if (s.st === 'off') { s.act = 'rest'; return true; } s.next -= dt; s.dose = Math.max(0, (s.dose || 0) - dt);
    if (s.st === 'down') { s.down -= dt; s.act = 'rest'; if (s.down <= 0) { s.st = 'follow'; s.hp = 40; log(s.name + ' starts up again.', 'good'); } return true; }
    if (s.hp < 100 && s.hurt < -3) s.hp = Math.min(100, s.hp + dt * 3); const d = hyp(p.x - s.x, p.y - s.y);
    if (d > 620 && !p.drive) { const q = wander(p, 5); if (!los(m, p.x, p.y, q.x, q.y) || d > 1100) { s.x = q.x; s.y = q.y; s.path = null; } }
    let foe = null, fd = 60; for (const z of G.zs) { const q = hyp(z.x - s.x, z.y - s.y); if (q < fd && los(m, s.x, s.y, z.x, z.y)) { fd = q; foe = z; } } if (foe) { const a = Math.atan2(s.y - foe.y, s.x - foe.x); s.a = a; push(s, Math.cos(a) * 88 * dt, Math.sin(a) * 88 * dt, 6); s.step += 88 * dt / 9; return true; }
    if (d < 70 && !p.hide && !p.sleep) { // it works even in a fight, as long as it can reach you
      if (p.sick && s.dose <= 0) { p.sick = Math.max(0, p.sick - 45); s.dose = 90; log(s.name + ' runs antivirus on you.', 'good'); num(p.x, p.y - 34, 'Virus down', '#7fff9a'); say(s, PATCH.cure[0]); }
      const e = mate(); if (p.hp < 100 || p.bleed > 0 || worst()) { s.act = 'use'; s.a = Math.atan2(p.y - s.y, p.x - s.x); p.hp = Math.min(100, p.hp + dt * (2.6 + u * 0.5)); p.bleed = Math.max(0, p.bleed - dt * 0.4); for (const k in p.hurt) if (p.hurt[k].v > 5) p.hurt[k].v -= dt * 0.6; s.tick = (s.tick || 0) + dt; if (s.tick > 1) { s.tick = 0; if (p.hp < 100) num(p.x, p.y - 34, '+', '#7fff9a'); } if (!(s.fixing > 0) && s.sayT <= 0) say(s, pickOf(PATCH.fix)); s.fixing = 6; if (!p.moving) return true; } else if (e && e.hp < 100 && e.st !== 'down' && hyp(e.x - s.x, e.y - s.y) < 60) e.hp = Math.min(100, e.hp + dt * 5); } s.fixing = Math.max(0, (s.fixing || 0) - dt);
    if (s.next < 0) { s.next = rand(50, 90); if (G.danger < 0.1 && !p.hide && !p.crouch && !p.sleep) say(s, pickOf(PATCH.idle)); } return false;
  }
  const MATE = { idle: ['Your left knee squeaks. I like it.', 'Every chip we find makes you more you.', 'Old-world things sell well. Keep your eyes open.', 'I built you from a bus, two fridges and a prayer.', 'Listen. The city hums when they are close.'], hot: ['Behind you!', 'I have got this one.', 'Hands off my robot!'], fix: ['Hold still.', 'There. Good as scrap.'], up: ['Look at you.', 'Try that on for size.'] };
  function bolt(a, b, n) { G.shots.push({ x: a.x, y: a.y, x2: b.x, y2: b.y, t: 0, volt: 1, ph: Math.random() * 9 }); play('zap', b.x, b.y, n || 0.8); }
  const COVER = { locker: 'in the wardrobe', bed: 'under the bed', bush: 'in the bush', car: 'behind the wreck' }, shy = ['Monster! Hiding!', 'Hide! Hide!', 'I am not here.'];
  // The nearest hiding place a partner can reach without running at the thing they hide from.
  function cover(s, foe) {
    const p = G.p; let b = null, bd = 185; for (const o of G.m.props) { if (!o.hide || o === p.hide || o.no > G.t || Math.abs(o.x * T - s.x) > 190 || Math.abs(o.y * T - s.y) > 190) continue; const c = centre(o), d = hyp(c.x - s.x, c.y - s.y); if (d >= bd || hyp(c.x - p.x, c.y - p.y) > 220 || foe && (hyp(c.x - foe.x, c.y - foe.y) < 50 || hyp(c.x - foe.x, c.y - foe.y) < d * 0.8)) continue; bd = d; b = o; }
    return b;
  }
  function peekOut(s) { if (!s.hid) return; s.hid = s.den = null; s.path = null; play('locker', s.x, s.y, 0.5); }
  function hideAway(s, dt, d, foe) { // true while they are in hiding, or on the way there
    const p = G.p; if (foe) s.fear = 2.5; else s.fear = Math.max(0, (s.fear || 0) - dt);
    if (p.drive || d > 300 || !(s.fear > 0) && !p.hide) { if (s.hid) { const calm = d <= 300 && !p.drive; peekOut(s); if (calm && s.sayT <= 0) say(s, pickOf(['All clear.', 'Gone? Good.', 'Coming out.'])); } s.den = null; return false; }
    if (s.hid) return true;
    if (!s.den) { if (s.look > G.t) return false; s.den = cover(s, foe); s.look = G.t + 0.7; s.path = null; s.try = 5; if (!s.den) return false; if (s.sayT <= 0 && foe) say(s, pickOf(shy)); }
    const c = centre(s.den), n = goTo(s, c.x, c.y, 104, dt), q = hyp(c.x - s.x, c.y - s.y); s.try -= dt;
    if (q < 34 + (s.den.w > 1 ? 14 : 0)) { s.hid = s.den; s.path = null; play('locker', s.x, s.y, 0.6); log(s.name + ' hides ' + COVER[s.hid.hide] + '.'); } else if (n || s.try < 0) { s.den.no = G.t + 15; s.den = null; s.look = 0; }
    return true;
  }
  const named = o => o.type === 'gear' ? GEAR[o.part].name.toLowerCase() : STUFF[o.type] ? STUFF[o.type][0].toLowerCase() : o.type === 'ammo' ? 'bullets' : '';
  // When it is quiet they pick up what lies around you and carry it in a bag of their own.
  function collect(s, dt, d) {
    const p = G.p; if (p.hide || p.drive || p.sleep || p.crouch || d > 260) { s.want = null; return false; }
    if (s.want && (!G.items.includes(s.want) || hyp(s.want.x - p.x, s.want.y - p.y) > 230)) { s.want = null; s.path = null; }
    if (!s.want) {
      if (s.eye > G.t) return false; s.eye = G.t + 0.5; const full = inBox(s) >= spec0(s); let b = null, bd = 200, saw = false;
      for (const o of G.items) { if (!named(o) || o.left || o.rest > 0 || o.no > G.t) continue; const q = hyp(o.x - s.x, o.y - s.y); if (q >= bd || hyp(o.x - p.x, o.y - p.y) > 170 || hyp(o.x - p.x, o.y - p.y) < 26) continue; if (full && !SMALL[o.type]) { saw = true; continue; } bd = q; b = o; }
      if (saw && !b && !(s.told > G.t)) { s.told = G.t + 45; say(s, 'My bag is full. Take something.'); } if (!b) return false; s.want = b; s.path = null; s.try = 7;
    }
    const o = s.want, q = hyp(o.x - s.x, o.y - s.y); s.try -= dt;
    if (q < 15) {
      G.items.splice(G.items.indexOf(o), 1); s.want = null; s.path = null; if (o.type === 'gear') { s.gear.push(o.part); if (isPart(o.part) && !p.seen.includes(o.part)) p.seen.push(o.part); if (GEAR[o.part].slot === 'hand' && !p.cond[o.part]) p.cond[o.part] = Math.round(rand(60, 100)); } else s.store[o.type] = (s.store[o.type] || 0) + 1;
      play('pick', s.x, s.y); num(s.x, s.y - 30, named(o), '#f0cf6a'); log(s.name + ' picks up: ' + named(o) + '. It is in their bag.', 'good'); if (s.sayT <= 0 && Math.random() < 0.35) say(s, pickOf(['Found something.', 'Into the bag.', 'Ooh, shiny.', 'This will sell.'])); return true;
    }
    if (goTo(s, o.x, o.y, 84, dt) || s.try < 0) { o.no = G.t + 25; s.want = null; s.path = null; } return true;
  }
  function updMate(s, dt) {
    const p = G.p, m = G.m, u = p.up.link || 0; s.zap -= dt; s.aimT = (s.aimT || 0) - dt; s.next -= dt; const d = hyp(p.x - s.x, p.y - s.y);
    if (s.st === 'down') { s.hid = s.den = s.want = null; s.down -= dt; s.act = 'rest'; if (s.down <= 0) { s.st = 'follow'; s.hp = 35; log(s.name + ' is back up.', 'good'); } return true; }
    if (s.hp < 100 && s.hurt < -3) s.hp = Math.min(100, s.hp + dt * 2.5);
    if (d > 620 && !p.drive) { const q = wander(p, 5); if (!los(m, p.x, p.y, q.x, q.y) || d > 1100) { s.x = q.x; s.y = q.y; s.path = null; } }
    let foe = null, fd = 165 + u * 12, near = false; if (!p.hide && !p.sleep) for (const z of G.zs) { const q = hyp(z.x - s.x, z.y - s.y); if (q > 210) continue; if (z.st === 'chase') near = true; if (q < fd && (z.st === 'chase' || !p.crouch && z.st === 'look' || q < 34) && los(m, s.x, s.y, z.x, z.y)) { fd = q; foe = z; } }
    if (foe && s.zap <= 0 && (!s.hid || foe.st === 'chase')) { s.zap = (1.7 - u * 0.12) * (s.hid ? 1.35 : 1); s.aimT = 0.3; s.a = Math.atan2(foe.y - s.y, foe.x - s.x); bolt(s, foe); hurtZ(foe, rand(12, 18) * (1 + u * 0.35), s.a, false, s); if (foe.stun < 0.45 && !foe.k.big) foe.stun = 0.45; if (s.sayT <= 0 && Math.random() < 0.12) say(s, pickOf(MATE.hot)); }
    let bad = null, bq = 175; for (const z of G.zs) { const q = hyp(z.x - s.x, z.y - s.y); if (q < (z.st === 'chase' ? 210 : bq) && (z.st === 'chase' || !p.crouch || q < 90) && (s.hid || los(m, s.x, s.y, z.x, z.y))) { bq = Math.min(bq, q); bad = z; } }
    if (hideAway(s, dt, d, bad)) { s.sneak = true; s.want = null; return true; }
    if (foe) { s.a += angd(Math.atan2(foe.y - s.y, foe.x - s.x), s.a) * Math.min(1, dt * 8); if (fd < 46) { const a = Math.atan2(s.y - foe.y, s.x - foe.x); push(s, Math.cos(a) * 74 * dt, Math.sin(a) * 74 * dt, 6); s.step += 74 * dt / 9; return true; } }
    if (s.aimT > 0) return true;
    if (!near && d < 62 && p.hp < 100 && !p.moving && !p.busy && !p.sleep) { s.act = 'use'; s.a = Math.atan2(p.y - s.y, p.x - s.x); p.hp = Math.min(100, p.hp + dt * (1.3 + u * 0.8)); if (u > 1 && p.bleed) p.bleed = Math.max(0, p.bleed - dt * 0.12 * u); if (!s.fixing && s.sayT <= 0) say(s, pickOf(MATE.fix)); s.fixing = 4; return true; } s.fixing = Math.max(0, (s.fixing || 0) - dt);
    if (!near && !bad && collect(s, dt, d)) return true;
    if (s.next < 0) { s.next = rand(35, 70); if (G.danger < 0.1 && !p.hide && !p.crouch && !p.sleep) say(s, pickOf(MATE.idle)); }
    return false;
  }
  // Surge: your partner pushes everything through you at once.
  const surgeCd = () => Math.max(8, 42 - (G.p.up.link || 0) * 5 - gives('surge'));
  function surge() {
    const p = G.p, s = mate(), u = p.up.link || 0; if (p.hide || p.drive || p.sleep || G.over) return;
    if (!s) { log('A surge needs your partner.'); return; } if (p.surge > 0) { num(p.x, p.y - 30, Math.ceil(p.surge) + 's', '#7fd8e0'); Sfx.play('click'); return; }
    if (s.st === 'down') { log(s.name + ' is down. Get them up first.', 'bad'); return; } if (hyp(s.x - p.x, s.y - p.y) > 230) { log(s.name + ' is too far away.'); return; }
    const R = 120 + u * 14; p.surge = surgeCd(); p.busy = null; G.fx.push({ surge: R, x: p.x, y: p.y, t: 0 }); G.shake = calm ? 0 : 7; Sfx.play('surge'); bolt(s, p, 0.4); let n = 0;
    for (const z of G.zs.slice()) { const d = hyp(z.x - p.x, z.y - p.y); if (d > R) continue; n++; bolt(p, z, 0.3); hurtZ(z, 32 + u * 16, Math.atan2(z.y - p.y, z.x - p.x), false); if (z.hp > 0) z.stun = Math.max(z.stun, z.k.big ? 1.1 : 2.6); }
    noise(p.x, p.y, 320, true); num(p.x, p.y - 34, 'Surge', '#6af2ff'); if (!n) log('The surge hits nothing. Use it when they are close.'); hud();
  }
  /* Old-world finds, credits and the traders at the fires. */
  // One common part always waits near where you wake.
  function firstPart() { const a = freeParts().filter(k => GEAR[k].tier === 1), q = wander(G.p, 5); if (G.m.world) G.items.push({ type: 'gear', part: pickOf(a), x: q.x, y: q.y }); }
  const LUCK = { city: 2, pass: 1.2, lake: 0.6 };
  function relics(n) { const m = G.m; if (!m.world) return; for (const z of m.zones) { if (z.kind === 'city') continue; const a = m.rooms.filter(q => Logic.zoneAt(m, q.cx, q.cy) === z.kind); for (let i = 0; i < n && a.length; i++) { const r = pickOf(a), q = wander({ x: r.cx * T + 12, y: r.cy * T + 12 }, 2); G.items.push({ type: Bot.find(Math.random(), LUCK[z.kind] || 0), x: q.x, y: q.y }); } } }
  // The floors above: slower to search, better finds, and sometimes somebody is still up there.
  function upstairs() {
    const p = G.p, r = Math.random(); G.climbed = (G.climbed || 0) + 1; Sfx.play('pick'); const id = r < 0.3 && used() < room() && rareGear(); if (id) gain(id); else { foundRelic(); stow(r < 0.6 ? 'scrap' : 'chip', r < 0.6 ? 2 : 1); log(r < 0.6 ? 'And two pieces of scrap.' : 'And a chip.', 'good'); }
    if (Math.random() < 0.3) { const q = wander(p, 3), z = spawn('walker', 7); if (z) { z.x = q.x; z.y = q.y; } log('Something follows you back down the stairs.', 'bad'); }
  }
  function foundRelic() { const p = G.p, k = Bot.find(Math.random(), (LUCK[G.zone] || 0) + Math.min(3, G.nights * 0.3)); p[k]++; log('From before the fall: ' + RELIC[k][0].toLowerCase() + '. Worth ' + RELIC[k][2] + ' credits.', 'good'); num(G.p.x, G.p.y - 34, RELIC[k][0], '#f0cf6a'); Sfx.play('part'); }
  // The city sells more, and buys whatever you carry in.
  const STOCK = { core: 1, chip: 4, scrap: 6 }, left = k => (STOCK[k] || 5) * (inCity() ? 2 : 1) - (G.bought[G.zone + k] || 0), MORE = { rag: 14, nails: 10, bottle: 8, molo: 62 }, goods = () => inCity() ? Object.assign({}, Bot.BUY, MORE) : Bot.BUY, pays = k => Math.round(Bot.price(k, G.zone) * (inCity() ? 1.25 : 1));
  const SHOP = { bat: 70, machete: 150, shock: 190, cap: 60, helmet: 90, leather: 160, camo: 190, hiker: 130, soft: 80 }, gearBid = id => Math.max(5, Math.round((SHOP[id] || { edge: 120, arc: 160 }[id] || 40) * 0.35 * (G.p.cond[id] === undefined ? 1 : 0.3 + G.p.cond[id] / 140)));
  function buyGear(id) { const p = G.p, c = SHOP[id]; if (!inCity() || !c || G.bought['gear' + id]) return 'Sold.'; if (p.credits < c) return 'Not enough credits.'; if (used() >= room()) return 'Your pack is full.'; p.credits -= c; G.bought['gear' + id] = 1; if (GEAR[id].slot === 'hand') p.cond[id] = 100; Sfx.play('sell'); gain(id); return ''; }
  function sellGear(i) { const p = G.p, id = p.gear[i]; if (!inCity() || !id || isPart(id)) return 0; const c = gearBid(id); p.gear.splice(i, 1); if (!p.gear.includes(id) && p.wear.hand !== id) delete p.cond[id]; p.credits += c; Sfx.play('sell'); return c; }
  function sell(k, all) { const p = G.p; if (!p[k]) return 0; const n = all ? p[k] : 1, c = n * pays(k); p[k] -= n; p.credits += c; if (RELIC[k]) p.sold += n; Sfx.play('sell'); return c; }
  function buy(k) { const p = G.p, c = goods()[k]; if (!c) return 'Not sold here.'; if (p.credits < c) return 'Not enough credits.'; if (left(k) < 1) return 'Sold out until tomorrow.'; if (k !== 'ammo' && !SMALL[k] && used() >= room()) return 'Your pack is full.'; p.credits -= c; p[k]++; G.bought[G.zone + k] = (G.bought[G.zone + k] || 0) + 1; Sfx.play('sell'); return ''; }
  // Upgrades: scrap, chips and cores, and your partner's hands.
  function canFit(k) { const p = G.p, c = Bot.cost(p.up[k] || 0); return !!c && Object.keys(c).every(q => p[q] >= c[q]); }
  function fit(k) { const p = G.p, s = mate(); if (!canFit(k) || p.busy || p.hide || p.drive || G.over) return; if (s && (s.st === 'down' || hyp(s.x - p.x, s.y - p.y) > 260)) { log(s.name + (s.st === 'down' ? ' is down. Get them up first.' : ' has to be near to fit parts.'), 'bad'); return; } p.busy = { kind: 'fit', id: k, t: 0, need: 2.6, n: 0 }; }
  function fitted(k) {
    const p = G.p, c = Bot.cost(p.up[k] || 0), was = Bot.mark(p.up), s = mate(); if (!canFit(k)) return; for (const q in c) p[q] -= c[q]; p.up[k] = (p.up[k] || 0) + 1; Sfx.play('up'); G.fx.push({ surge: 40, x: p.x, y: p.y, t: 0 });
    log(Bot.MODS[k].name + ' is now level ' + p.up[k] + '. ' + Bot.MODS[k].say[0], 'good'); if (Bot.mark(p.up) > was) banner(Bot.title(p.up)); if (s) say(s, pickOf(MATE.up)); save();
  }
  const freeParts = () => freeGear().filter(isPart);
  // Common parts turn up six times as often as the best ones.
  function rarePart(a) { const w = a.map(k => [0, 6, 3, 1, 0.4][GEAR[k].tier]); let t = Math.random() * w.reduce((n, q) => n + q, 0); for (let i = 0; i < a.length; i++) if ((t -= w[i]) < 0) return a[i]; return a[0]; }
  const rareGear = () => { const a = freeGear(), x = a.filter(isPart), y = a.filter(k => !isPart(k)); return x.length && (Math.random() < 0.55 || !y.length) ? rarePart(x) : pickOf(y); };
  const dropPart = z => { const k = rarePart(freeParts()); if (k) G.items.push({ type: 'gear', part: k, x: z.x, y: z.y, rest: 0.4 }); };
  // A part you do not need is still worth something.
  const junk = id => { const t = GEAR[id].tier; return { scrap: t + 1, chip: [0, 1, 2, 4, 7][t], core: t > 2 ? t - 2 : 0 }; }, RARE = ['', 'Common', 'Rare', 'Old-world', 'Advanced'];
  function breakUp(i) { const p = G.p, id = p.gear[i]; if (!isPart(id)) return; p.gear.splice(i, 1); const J = junk(id); for (const k in J) p[k] += J[k]; Sfx.play('hammer'); log('You take the ' + GEAR[id].name.toLowerCase() + ' to pieces: ' + J.scrap + ' scrap, ' + J.chip + (J.chip > 1 ? ' chips' : ' chip') + (J.core > 1 ? ' and ' + J.core + ' cores.' : J.core ? ' and a core.' : '.'), 'good'); }
  function swapPart(i) { const p = G.p, id = p.gear[i], s = GEAR[id].slot, old = p.wear[s]; p.gear.splice(i, 1); if (old) p.gear.push(old); p.wear[s] = id; Sfx.play('up'); save(); }
  // What the market here has on its shelf today, less what you have bought or already own.
  const offers = () => { const own = freeParts(); return Bot.shelf(G.zone, Logic.rng(G.m.seed + G.nights * 977 + Object.keys(LV).indexOf(G.zone) * 131 + 5)).filter(id => own.includes(id) && !G.bought['part' + id]); };
  const sellPart = i => { const p = G.p, id = p.gear[i]; if (!isPart(id)) return 0; const c = Bot.bid(id, G.zone); p.gear.splice(i, 1); p.credits += c; Sfx.play('sell'); return c; };
  function buyPart(id) { const p = G.p, c = Bot.ask(id, G.zone); if (!offers().includes(id)) return 'Sold.'; if (p.credits < c) return 'Not enough credits.'; if (used() >= room()) return 'Your pack is full.'; p.credits -= c; G.bought['part' + id] = 1; Sfx.play('sell'); gain(id); return ''; }
  // What they leave behind.
  function loot(z) {
    const drop = (k, n) => { for (let i = 0; i < n; i++) { const a = rand(0, TAU), x = z.x + Math.cos(a) * 9, y = z.y + Math.sin(a) * 9; G.items.push({ type: k, x: solid(x, y) ? z.x : x, y: solid(x, y) ? z.y : y, rest: 0.4 }); } }, q = Math.random() * (1 - gives('loot'));
    if (z.kind === 'butcher') { drop('core', 2); drop('chip', 4); dropPart(z); } else if (z.kind === 'hulk') { drop('core', 1); drop('chip', 2); if (Math.random() < 0.5) dropPart(z); } else if (q < { walker: 0.26, runner: 0.42, listener: 0.6 }[z.kind]) drop('chip', 1); else if (q < 0.5) drop('scrap', 1);
  }
  const NAMES = ['Mara', 'Teo', 'June', 'Silas', 'Ines', 'Cole', 'Wren', 'Abel'];
  function scavengers() {
    const m = G.m, names = NAMES.slice().sort(() => Math.random() - 0.5);
    const here = m.rooms.filter(r => !m.world || Logic.zoneAt(m, r.cx, r.cy) === level); for (let i = 0; i < (m.world ? 6 : 3); i++) for (let k = 0; k < 40; k++) { const r = pickOf(i < 3 ? here : m.rooms), x = r.cx * T + 12, y = r.cy * T + 12; if (!walk(m, r.cx, r.cy) || G.surv.some(s => hyp(s.x - x, s.y - y) < 200)) continue; G.surv.push({ who: ['guardD', 'guardE', 'guardF'][i % 3], name: names[i], k: { r: 6 }, x, y, a: rand(0, TAU), hp: 100, st: 'scav', path: null, pi: 0, think: 0, wait: rand(1, 4), step: 0, ph: rand(0, 6), cd: 0, swing: 0, hurt: 0, loot: 1, say: '', sayT: 0, met: false, goal: null }); break; }
  }
  function hurtS(s, dmg, a) {
    if (kin(s) && s.st !== 'follow') return; if (kin(s)) dmg *= s.rook ? 0.3 : 0.55; s.hp -= dmg; s.hurt = 0.3; gore(s.x, s.y, 10, a); play('hurt', s.x, s.y, 0.7); if (s.hp > 0) { if (s.sayT <= 0) say(s, pickOf(['Get it off me!', 'I am hit!', 'Help!'])); return; }
    if (kin(s)) { s.hp = 0; s.st = 'down'; s.down = 40; s.path = null; log(s.name + ' is down! Help them up.', 'bad'); banner(s.name + ' is down'); return; }
    G.surv.splice(G.surv.indexOf(s), 1); G.falls.push({ who: s.who, look: s.who, a: s.a, x: s.x, y: s.y, dir: 2, t: 0 }); gore(s.x, s.y, 30, a); log(s.name + ' is dead. They will not stay down.', 'bad'); G.turning.push({ x: s.x, y: s.y, t: 9 });
  }
  const fireBy = o => { let b = G.m.fire, d = 1e9; for (const f of G.m.fires || []) { const q = hyp(f.x * T - o.x, f.y * T - o.y); if (q < d) { d = q; b = f; } } return centre(b); };
  function updS(s, dt) {
    const p = G.p, m = G.m; if (s.ride) { s.x = p.x; s.y = p.y; s.hid = s.den = s.want = null; return; } if (m.world && hyp(p.x - s.x, p.y - s.y) > 70 * T) return; s.cd -= dt; s.swing -= dt; s.hurt -= dt; s.sayT -= dt; s.act = ''; s.sneak = false; if (s.mate && updMate(s, dt) || s.medic && updMedic(s, dt) || s.rook && updRook(s, dt)) return; let foe = null, fd = 120, n = 0;
    for (const z of G.zs) { const d = hyp(z.x - s.x, z.y - s.y); if (d < 120 && los(m, s.x, s.y, z.x, z.y)) { n++; if (d < fd) { fd = d; foe = z; } } }
    const with0 = s.st === 'follow', quiet = kin(s) || with0 && p.crouch && foe && foe.st !== 'chase';
    if (foe && !quiet && !foe.k.big && s.hp > 35 && (n < 2 || with0 && n < 4 || fd < 24)) { // stand and fight
      if (fd > 26) goTo(s, foe.x, foe.y, 78, dt); else { s.a = Math.atan2(foe.y - s.y, foe.x - s.x); if (s.cd <= 0) { s.cd = 0.95; s.swing = 0.24; play('swing', s.x, s.y); hurtZ(foe, rand(20, 32), s.a, false, s); } }
      return;
    }
    if (foe && !quiet && !with0) { s.flee = 5; if (s.sayT <= 0 && fd < 90) say(s, pickOf(['Too many!', 'Run!', 'Not today.'])); }
    if (s.flee > 0) { s.flee -= dt; const f = fireBy(s); if (!goTo(s, f.x - 30, f.y + 30, 96, dt)) return; }
    if (with0) {
      const d = hyp(p.x - s.x, p.y - s.y); s.sneak = p.crouch || !!p.hide; if (d > 34 + 14 * G.surv.indexOf(s)) { const q = p.hide ? p.back : p; goTo(s, q.x, q.y, d > 130 ? 118 : p.crouch ? 40 : p.loud > 1 ? 110 : 68, dt); } else if (!s.sneak) s.a += angd(p.a, s.a) * Math.min(1, dt * 3);
      if (d > 700 && !kin(s)) { s.st = 'scav'; s.goal = null; } return;
    }
    if (s.st === 'stay') return;
    if (s.wait > 0) { s.wait -= dt; if (s.goal) { s.act = 'use'; if (s.wait <= 0) { s.goal.o.done = s.goal.o.done || Math.random() < 0.35; s.loot = Math.min(3, s.loot + 1); s.goal = null; s.wait = 0.6; } } return; }
    if (G.day < 0.2) { const f = fireBy(s), i = G.surv.indexOf(s); if (goTo(s, f.x + 44 - i * 40, f.y + 46, 60, dt)) { s.act = 'rest'; s.a = Math.atan2(f.y - s.y, f.x - s.x); } return; }
    if (!s.goal) { const a = m.props.filter(o => o.search && (!m.world || Math.abs(o.x * T - s.x) + Math.abs(o.y * T - s.y) < 60 * T)); if (!a.length) { s.wait = 5; return; } s.goal = { o: pickOf(a) }; s.path = null; }
    const c = centre(s.goal.o); if (goTo(s, c.x, c.y, 54, dt) || hyp(c.x - s.x, c.y - s.y) < 30) { s.a = Math.atan2(c.y - s.y, c.x - s.x); s.wait = rand(2.5, 5); }
  }
  function talk(s) {
    const p = G.p; s.a = Math.atan2(p.y - s.y, p.x - s.x);
    if (s.st === 'follow') { s.st = 'stay'; say(s, pickOf(['I will hold here.', 'Do not be long.'])); return; }
    if (!s.met) { s.met = true; const g = pickOf(['bandage', 'ammo', 'bottle']); if (g === 'ammo') p.ammo += 2; else stow(g, 1); Sfx.play('pick'); log(s.name + ' joins you and shares ' + { bandage: 'a repair kit.', ammo: '2 bullets.', bottle: 'a flask.' }[g], 'good'); say(s, pickOf(['Thought I was the last one.', 'Is that thing friendly? Good.', 'You have a hauler? I am in.'])); }
    else { if (s.loot > 1) { s.loot = 0; stow('bandage', 1); Sfx.play('pick'); log(s.name + ' found you a repair kit.', 'good'); } say(s, pickOf(['Right behind you.', 'Let us move.'])); }
    s.st = 'follow'; s.path = null;
  }
  function spawn(kind, minSteps) {
    const m = G.m, k = KIND[kind], px = Math.floor(G.p.x / T), py = Math.floor(G.p.y / T), d = Logic.flood(m, px, py);
    for (let i = 0; i < 400; i++) {
      const x = m.world ? px + Math.floor(rand(-46, 47)) : 1 + Math.floor(Math.random() * (m.W - 2)), y = m.world ? py + Math.floor(rand(-46, 47)) : 1 + Math.floor(Math.random() * (m.H - 2)), v = x > 0 && y > 0 && x < m.W - 1 && y < m.H - 1 ? d[y * m.W + x] : -1;
      if (m.g[y * m.W + x] !== 1 || v < minSteps - (i >> 4) || v < 7 || Logic.safe(m, x, y)) continue;
      if (hyp(x * T + 12 - G.p.x, y * T + 12 - G.p.y) < 340 && los(m, G.p.x, G.p.y, x * T + 12, y * T + 12)) continue;
      const z = { kind, k, skin: pickOf(k.skins), look: W3 && kind === 'walker' ? pickOf(['worker', 'student', 'patient', 'nurse', 'worker', 'student']) : W3 && kind === 'hulk' ? 'hulk' : undefined, x: x * T + 12, y: y * T + 12, a: rand(0, TAU), hp: Math.round(k.hp * grow()), max: Math.round(k.hp * grow()), st: 'patrol', see: 0, path: null, pi: 0, think: rand(0, 1), wait: rand(0, 3), step: rand(0, 9), cd: 0, wind: 0, stun: 0, last: null, lost: 0, groan: rand(1, 9), ph: rand(0, 4), dir: 0, sawHide: false, sus: 0, flash: 0, mark: 0 };
      G.zs.push(z); return z;
    }
    return null;
  }

  /* ================= messages ================= */
  function log(s, c) { const e = document.createElement('p'); e.textContent = s; if (c) e.className = c; const L = $('#log'); L.appendChild(e); while (L.children.length > 4) L.firstChild.remove(); setTimeout(() => { e.style.opacity = 0; }, 5200); setTimeout(() => e.remove(), 6400); }
  function banner(s) { const b = $('#banner'); b.textContent = s; b.style.opacity = 1; G.banner = 2.4; }
  const TIPS = () => touch ? ['Drag the left side to walk. Push well past the ring to run.', 'Running is loud. Crouch and nothing hears you.', 'Power and coolant run down. Search fridges and sinks.', 'Before dark, get inside and tap the panels to board the door.', 'Sell old-world things at the fires. Spend chips and scrap in the bag, under Robot.']
    : ['WASD to walk, hold Shift to run.', 'Running is loud. Press C to crouch: nothing hears you.', 'Power and coolant run down. Search fridges and sinks.', 'Before dark, get inside and press B to board the door.', 'Sell old-world things at the fires. Press U to upgrade.', 'Press R for a surge when they close in.', 'Find Ferro beside the market. Ten dead, and they teach you Overdrive.'];
  let tipTimers = [];
  function tips() {
    tipTimers.forEach(clearTimeout); tipTimers = []; $('#tip').style.opacity = 0;
    if (store.get('runs', 0) > 2) return;
    TIPS().forEach((s, i) => { tipTimers.push(setTimeout(() => { const e = $('#tip'); if (mode !== 'play') return; e.textContent = s; e.style.opacity = 1; }, 3000 + i * 9000), setTimeout(() => { $('#tip').style.opacity = 0; }, 8500 + i * 9000)); });
  }

  /* ================= noise and damage ================= */
  const pan = x => clamp((x - G.p.x) / 200, -1, 1), vol = (x, y) => clamp(1 - hyp(x - G.p.x, y - G.p.y) / 330, 0, 1);
  const play = (n, x, y, v) => { const k = vol(x, y) * (v || 1); if (k > 0.03) Sfx.play(n, k, pan(x)); };
  function noise(x, y, r, mine) {
    if (r > 50) G.rings.push({ x, y, r, t: 0 });
    for (const z of G.zs) {
      if (z.stun > 0.5) continue;
      const d = hyp(z.x - x, z.y - y), reach = r * z.k.hear * G.D.sense * (los(G.m, x, y, z.x, z.y) ? 1 : 0.7);
      if (d > reach) continue;
      if (z.st === 'chase' && !z.k.blind) continue;
      z.last = { x, y }; z.path = null; z.think = 0; z.wait = 0;
      if (z.k.blind) { if (z.st !== 'chase') alert(z); z.st = 'chase'; z.lost = 0; }
      else { if (z.st === 'patrol') { z.mark = 1; play('groan', z.x, z.y); } z.st = 'look'; z.sus = Math.max(z.sus, mine ? 5 : 3.5); }
    }
  }
  function alert(z) { z.mark = 1; play(z.kind === 'butcher' ? 'roar' : 'alert', z.x, z.y); if (hyp(z.x - G.p.x, z.y - G.p.y) < 70 && !G.p.hide && G.t - (G.scared || -99) > 20) { G.scared = G.t; Sfx.play('scare'); G.shake = 5; } }
  function chase(z) { if (z.st !== 'chase') alert(z); z.st = 'chase'; z.see = 1; z.lost = 0; z.last = { x: G.p.x, y: G.p.y }; z.think = 0; }
  function num(x, y, s, c) { G.nums.push({ x, y, s, c, t: 0 }); }
  const spark = (x, y, n, a) => { for (let i = 0; i < n; i++) { const b = a === undefined ? rand(0, TAU) : a + rand(-0.8, 0.8), s = rand(40, 170); G.fx.push({ x, y, z: rand(8, 18), vx: Math.cos(b) * s, vy: Math.sin(b) * s * 0.8, vz: rand(20, 90), t: 0.5, c: pickOf(['#fff2b0', '#ffb040', '#6af2ff']), s: 1, dry: 1 }); } };
  function gore(x, y, n, a) {
    A.splat(G.fg, x, y, 0.5 + n / 30, 0.95, G.m); G.floorDirty = true;
    for (let i = 0; i < n; i++) { const b = a === undefined ? rand(0, TAU) : a + rand(-0.7, 0.7), s = rand(20, 130); G.fx.push({ x, y, z: rand(6, 16), vx: Math.cos(b) * s, vy: Math.sin(b) * s * 0.8, vz: rand(10, 70), t: 0, c: pickOf(['#a5131f', '#7c0d16', '#d1222f']), s: rand(1, 3) | 0 }); }
  }
  // Four parts of one advanced set make a whole machine. Said once, the moment the last one clicks in.
  const SETSAY = { android: ['Android', 'Somebody built this to be a person. You hit harder, take less, and the current jumps.'], duel: ['Duelist', 'This one was built to fight. You hit much harder, and every blow mends you.'] };
  function complete() { const p = G.p, on = Bot.whole(p.wear); if (on && p.whole !== on) { banner(SETSAY[on][0]); log('The last part clicks in. ' + SETSAY[on][1], 'good'); G.fx.push({ surge: 40, x: p.x, y: p.y, t: 0 }); } p.whole = on; }
  function hurtZ(z, dmg, a, sneak, by) {
    z.hp -= dmg; z.flash = 0.1; if (by && by.fire) z.st = z.st === 'patrol' ? 'look' : z.st; z.stun = Math.max(z.stun, by && by.fire ? 0 : z.k.big ? 0.08 : !by && G.p.swing > 0 && GEAR[G.p.wear.hand].stun || 0.38); if (!z.k.big) z.wind = 0; z.hurt = 0.28;
    if (!by || !by.fire) push(z, Math.cos(a) * (z.k.big ? 2 : 8), Math.sin(a) * (z.k.big ? 2 : 8), z.k.r);
    gore(z.x, z.y, sneak ? 22 : 12, a); play('hit', z.x, z.y); num(z.x, z.y - 30, sneak ? 'Silent kill' : String(Math.round(dmg)), sneak ? '#9cc47e' : '#f0d9a0');
    if (!by) stoke(z.hp > 0 ? 3 : 9); if (z.hp > 0) { if (!by) chase(z); else if (z.st !== 'chase') { z.st = 'look'; z.sus = 4; z.path = null; z.last = { x: by.x, y: by.y }; } return; }
    gore(z.x, z.y, 26, a); G.falls.push({ who: z.skin, look: z.look, a: z.a, x: z.x, y: z.y, dir: Math.cos(a) > 0 ? 3 : 2, t: 0 });
    if (z.kind === 'hulk' && (!by || by.mate)) G.p.hulks++; G.zs.splice(G.zs.indexOf(z), 1); if (!by || by.mate) loot(z); if (by && by.mate) G.kills++; if (by) { if (hyp(z.x - G.p.x, z.y - G.p.y) < 200) log((by.name || 'A camper') + ' put one down.', 'good'); return; } G.kills++;
    log(z.kind === 'butcher' ? 'The Butcher is down.' : z.kind === 'hulk' ? 'The hulk goes down. Something glows in its chest.' : pickOf(['It stops moving.', 'It drops, still twitching.', 'You put it down.']), 'good');
  }
  // What you take of a blow, and what you add to your own. The bag shows both.
  const shield = () => (wears('helmet') ? 0.85 : 1) * (wears('leather') ? 0.75 : 1) * (has('tough') ? 0.85 : has('frail') ? 1.15 : 1) * (1 - (G.p.up.plate || 0) * 0.12) * (1 - gives('guard')), hitting = () => (1 + lvl('fight') * 0.08) * (1 - sore('arm') * 0.4) * (1 + (G.p.up.arms || 0) * 0.3 + gives('dmg'));
  function hurtP(dmg, a, why) {
    const p = G.p; if (p.inv > 0 || G.over) return; p.sleep = false;
    if (p.drive) { const c = G.cur; c.hp -= dmg * 0.5 / spec(c).tough * (is('wrench') ? 0.8 : 1); p.inv = 0.5; G.shake = calm ? 0 : 4; Sfx.play('bang'); if (c.hp <= 0) { c.hp = 0; c.v = 0; getOut(); log('The ' + spec(c).name + ' is wrecked. Scrap metal will mend it.', 'bad'); } return; }
    dmg = Math.round(dmg * G.D.dmg * shield()); if (p.over > 0) dmg = Math.ceil(dmg / 2); stoke(5); p.hp -= dmg; p.inv = 0.7; p.busy = null; G.flash = 1; G.stop = 0.08; G.shake = calm ? 0 : 6;
    spark(p.x, p.y, 16, a); Sfx.play('hurt'); num(p.x, p.y - 30, '-' + dmg, '#ff6a6a'); push(p, Math.cos(a) * 7, Math.sin(a) * 7, 6);
    if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) { /* not allowed here */ }
    if (p.hp <= 0) { die(p, a, why); return; }
    { const q = Math.random(), k = why === 'Burned' ? q < 0.5 ? 'leg' : 'arm' : q < 0.34 ? 'arm' : q < 0.6 ? 'leg' : q < 0.88 ? 'chest' : 'head', was = sore(k), w = p.hurt[k] || (p.hurt[k] = { v: 0, wrap: false }); w.v = Math.min(100, w.v + dmg * (k === 'head' && wears('helmet') ? 0.8 : 1.7)); w.wrap = false; if (was <= 0.12 && sore(k) > 0.12) log('Your ' + LIMB[k][0].toLowerCase() + ' is hurt. ' + LIMB[k][1], 'bad'); }
    if (why !== 'Burned' && Math.random() < (wears('leather') ? 0.16 : 0.34) * (1 - (p.up.plate || 0) * 0.17)) { p.bleed = Math.min(3, p.bleed + 1); if (p.bleed === 1) log('You are leaking. Use a repair kit.', 'bad'); }
    if (/Torn|Run down|Listener/.test(why) && !p.sick && G.t > 60 && Math.random() < (wears('leather') ? 0.04 : 0.1) * G.D.dmg * (1 - (p.up.plate || 0) * 0.17)) { p.sick = 1; log('Something got in through that bite. Find antivirus before it takes you.', 'bad'); }
  }
  function die(p, a, why) { p.hp = 0; p.hide = null; p.sleep = false; if (G.m.world) store.set('save', null); G.falls.push({ who: 'player', a: p.a, x: p.x, y: p.y, dir: Math.cos(a) > 0 ? 3 : 2, t: 0 }); G.over = 'dead'; G.why = why; G.endT = 1.6; spark(p.x, p.y, 50); Sfx.play('scare'); }

  /* ================= movement ================= */
  // Boards stop you and the dead. Scavengers know a way round.
  const boarded = (tx, ty) => { const m = G.m, i = ty * m.W + tx; if (m.shut[i]) return builtAt(tx, ty); return m.g[i] === 2 && m.doors[m.doorAt[i]].board > 0 ? m.doors[m.doorAt[i]] : null; };
  function solid(x, y, o) { const tx = Math.floor(x / T), ty = Math.floor(y / T); if (!walk(G.m, tx, ty)) return true; if (o && o.kind && o.k && Logic.safe(G.m, tx, ty)) return true; if (o && o.name) return false; const b = boarded(tx, ty); return !!b && !(b.kind === 'gate' && !(o && o.kind)); }
  function push(o, dx, dy, r) {
    const h = r * 0.62, free = (x, y) => !solid(x - r, y - h, o) && !solid(x + r, y - h, o) && !solid(x - r, y + h, o) && !solid(x + r, y + h, o);
    let moved = false; const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
    for (let i = 0; i < n; i++) { if (free(o.x + dx / n, o.y)) { o.x += dx / n; moved = true; } if (free(o.x, o.y + dy / n)) { o.y += dy / n; moved = true; } }
    return moved;
  }
  const dirOf = a => { const c = Math.cos(a), s = Math.sin(a); return Math.abs(c) > Math.abs(s) * 0.9 ? (c > 0 ? 2 : 3) : s > 0 ? 0 : 1; };
  const centre = o => ({ x: (o.x + o.w / 2) * T, y: (o.y + o.h / 2) * T });

  const grassy = o => { const t = G.m.tall; return !!t && t[Math.floor(o.y / T) * G.m.W + Math.floor(o.x / T)] === 1; };

  /* ================= the truck ================= */
  // Once it runs it is no longer part of the map: it has a place, a heading and a speed of its own.
  const carAt = () => G.car || centre(G.m.truck);
  function rollOut() { const m = G.m, o = m.truck, c = centre(o); for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) m.block[(o.y + j) * m.W + o.x + i] = 0; m.props.splice(m.props.indexOf(o), 1); G.power = false; G.warm = 0; G.car = { x: c.x, y: c.y, a: 0, v: 0, fuel: 70, hp: 100, run: false, runs: true, n: 0, store: {}, gear: [] }; }
  function getIn(c) { unpark(c);
    const p = G.p; c = c || G.car; if (c.hp <= 0) { log('It will not start. Mend it with scrap metal.', 'bad'); return; } if (c.fuel <= 0) { log('The tank is dry. Find a fuel can.', 'bad'); return; }
    G.cur = c; p.drive = true; p.crouch = false; p.busy = null; p.x = c.x; p.y = c.y; c.run = true; c.v = 0; Sfx.play('power'); for (const s of G.surv) if (s.st === 'follow' && (kin(s) || hyp(s.x - p.x, s.y - p.y) < 190)) s.ride = true; if (!G.drove) { G.drove = true; log(touch ? 'Steer with the stick. Both ends of the main road lead out.' : 'Steer with WASD. Both ends of the main road lead out.', 'good'); }
  }
  function getOut() {
    const p = G.p, c = G.cur; c.run = false; c.v = 0; p.drive = false; for (const [l, f] of [[32, 0], [-32, 0], [32, -30], [-32, -30], [0, -56], [0, 56]]) { const x = c.x - Math.sin(c.a) * l + Math.cos(c.a) * f, y = c.y + Math.cos(c.a) * l + Math.sin(c.a) * f; if (![[-6, -4], [6, -4], [-6, 4], [6, 4]].some(d => solid(x + d[0], y + d[1]))) { p.x = x; p.y = y; break; } }
    for (const s of G.surv) if (s.ride) { s.ride = false; const q = wander(p, 2); s.x = q.x; s.y = q.y; s.path = null; } Sfx.play('locker');
  }
  const carHits = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); for (const f of [-32, -16, 0, 16, 32]) for (const l of [-15, 15]) if (solid(x + c * f - s * l, y + s * f + c * l)) return true; for (const o of autos()) if (o !== G.cur) { const d = hyp(o.x - x, o.y - y); if (d < 44 && d < hyp(o.x - G.cur.x, o.y - G.cur.y)) return true; } return false; };
  // Nobody walks through a parked truck.
  function offCar(o, r) { for (const c of autos()) shove(o, r, c); }
  function shove(o, r, c) { const dx = o.x - c.x, dy = o.y - c.y; if (dx * dx + dy * dy > 3600) return; const C = Math.cos(c.a), S = Math.sin(c.a), f = dx * C + dy * S, l = -dx * S + dy * C, a = 35 + r - Math.abs(f), b = 18 + r - Math.abs(l); if (a <= 0 || b <= 0) return; if (a < b) { const k = a * (f < 0 ? -1 : 1); push(o, C * k, S * k, 5); } else { const k = b * (l < 0 ? -1 : 1); push(o, -S * k, C * k, 5); } }
  function drive(dt, mx, my, mag) {
    const p = G.p, c = G.cur, m = G.m, car = spec(c); let gas = 0;
    if (mag > 0.15 && c.fuel > 0) { const w = Math.atan2(my, mx), d = angd(w, c.a), back = Math.abs(d) > 2 && (c.v < 30 || c.back); c.back = back; gas = back ? -0.5 : Math.max(0.25, Math.cos(d)); const t = back ? -angd(w + Math.PI, c.a) : d, na = c.a + (back ? -1 : 1) * clamp(t, -1, 1) * Math.min(1, Math.abs(c.v) / 70) * 2.6 * dt; if (!carHits(c.x, c.y, na)) c.a = na; else for (const r of [3, 6, 10]) { const q = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [c.x + Math.cos(k * TAU / 8) * r, c.y + Math.sin(k * TAU / 8) * r]).find(q => !carHits(q[0], q[1], na)); if (q) { c.x = q[0]; c.y = q[1]; c.a = na; break; } } } else c.back = false;
    const gt = m.gt[Math.floor(c.y / T) * m.W + Math.floor(c.x / T)], top = (gt === 0 ? c === G.car ? 125 : 105 : gt === 3 ? 165 : 215) * car.top; c.v += gas * 150 * dt; if (!gas) c.v *= Math.pow(0.25, dt); c.v = clamp(c.v, -60, 215 * car.top); if (c.v > top) c.v = Math.max(top, c.v - 260 * dt);
    const sp = Math.abs(c.v), n = Math.max(1, Math.ceil(sp * dt / 5)); for (let i = 0; i < n; i++) { const x = c.x + Math.cos(c.a) * c.v * dt / n, y = c.y + Math.sin(c.a) * c.v * dt / n; if (!carHits(x, y, c.a)) { c.x = x; c.y = y; continue; } const sx = Math.abs(x - c.x), sy = Math.abs(y - c.y); if (sx > sy * 0.6 && !carHits(x, c.y, c.a)) { c.x = x; c.v *= 1 - 1.5 * dt / n; continue; } if (sy > sx * 0.6 && !carHits(c.x, y, c.a)) { c.y = y; c.v *= 1 - 1.5 * dt / n; continue; }
      // Caught by a corner: ease sideways round it.
      { const nx = -Math.sin(c.a), ny = Math.cos(c.a), k = [5, -5, 10, -10, 14, -14].find(k => !carHits(x + nx * k, y + ny * k, c.a)); if (k && !carHits(c.x + nx * Math.sign(k), c.y + ny * Math.sign(k), c.a)) { c.x += nx * Math.sign(k); c.y += ny * Math.sign(k); c.v = Math.sign(c.v) * Math.max(25, Math.abs(c.v) * (1 - 3 * dt / n)); continue; } }
      if (sp > 60) { c.hp -= sp * 0.05 / car.tough * (is('wrench') ? 0.8 : 1); Sfx.play('bang'); noise(c.x, c.y, 260, true); G.shake = calm ? 0 : sp / 30; if (c.hp <= 0) { c.hp = 0; getOut(); log('The ' + spec(c).name + ' is wrecked. Scrap metal will mend it.', 'bad'); return; } } c.v *= -0.2; break; }
    c.fuel = Math.max(0, c.fuel - sp * dt * 0.0055); if (c.fuel <= 0 && !c.dry) { c.dry = true; log('Out of fuel.', 'bad'); } if (c.fuel > 0) c.dry = false; if (c.run && (c.n -= dt) < 0) { c.n = 0.42; if (c.fuel > 0) Sfx.play('engine', 0.5); noise(c.x, c.y, 240, true); }
    for (const z of G.zs.slice()) { const dx = z.x - c.x, dy = z.y - c.y; if (dx * dx + dy * dy > 3000) continue; const f = dx * Math.cos(c.a) + dy * Math.sin(c.a), l = -dx * Math.sin(c.a) + dy * Math.cos(c.a); if (Math.abs(f) < 42 && Math.abs(l) < 24 && Math.abs(c.v) > 70 && !(z.rolled > G.t)) { z.rolled = G.t + 0.5; c.v *= z.kind === 'butcher' ? 0.3 : 0.9; c.hp -= z.kind === 'butcher' ? 12 : 1.2; hurtZ(z, sp * 0.75, Math.atan2(dy, dx), false); } }
    p.x = c.x; p.y = c.y; p.a = c.a; p.loud = 2; p.moving = false; p.st = Math.min(100, p.st + dt * 20);
    if (m.exits && m.exits.some(e => Math.abs(e.y * T + 12 - c.y) < 6 * T && Math.abs(e.x * T - c.x) < 4 * T)) { if (c !== G.car) { c.v = -40; if (!(G.stuck > G.t)) { G.stuck = G.t + 6; log('The way out is buried in rubble. Only the red hauler could climb it.', 'bad'); } return; } G.saved = G.surv.filter(s => s.ride && !kin(s)).length; G.over = 'won'; G.endT = 0.9; store.set('save', null); }
  }
  function fires(dt) {
    for (let i = G.fires.length - 1; i >= 0; i--) { const f = G.fires[i]; f.t -= dt; f.n -= dt; if (f.n < 0) { f.n = 0.4; play('heal', f.x, f.y, 0.5); for (const z of G.zs.slice()) if (hyp(z.x - f.x, z.y - f.y) < 42) hurtZ(z, 15, rand(0, TAU), false, { fire: 1, name: 'The fire', x: f.x, y: f.y }); if (!G.p.drive && hyp(G.p.x - f.x, G.p.y - f.y) < 34) { G.p.inv = 0; hurtP(7, 0, 'Burned'); } } if (f.t <= 0) G.fires.splice(i, 1); }
  }

  /* ================= player ================= */
  function target() {
    const p = G.p, m = G.m; let best = null, bd = 34;
    if (G.plan) { const q = G.spot, u = G.plan === 'undo'; return { kind: 'place', label: q && q.why || (u ? 'Take it apart' : 'Place ' + BUILD[G.plan].name.toLowerCase()), icon: G.plan, off: !q || !!q.why }; }
    if (p.hide) return { kind: 'leave', label: 'Get out', icon: 'hide' }; if (p.drive) return { kind: 'park', label: 'Get out', icon: 'exit' }; if (p.sleep) return { kind: 'wake', label: 'Start up', icon: 'exit' };
    let c0 = null, cd = 62; for (const c of autos()) { const d = hyp(c.x - p.x, c.y - p.y); if (d < cd) { cd = d; c0 = c; } }
    // The red truck still waiting for its parts always comes first, whatever is parked beside it.
    if (!G.car && G.m.truck) { const t = G.m.truck, dx = p.x - clamp(p.x, t.x * T, (t.x + t.w) * T), dy = p.y - clamp(p.y, t.y * T, (t.y + t.h) * T); if (Math.hypot(dx, dy) < 25) c0 = null; }
    if (c0) {
      const n = spec(c0).name, f = (p.x - c0.x) * Math.cos(c0.a) + (p.y - c0.y) * Math.sin(c0.a), cost = is('wrench') ? 1 : 3; if (f < -18) return { kind: 'open', o: c0, label: c0.kind === 'saloon' ? 'Open boot' : 'Open the back', icon: 'box' };
      if (!c0.runs) return { kind: 'wire', o: c0, label: p.scrap < cost ? 'Needs ' + cost + ' scrap' : 'Repair the ' + n, icon: 'scrap', off: p.scrap < cost, say: 'This ' + n + ' might run again. It needs ' + cost + ' scrap metal and a few loud seconds.' };
      if (c0.fuel < 60 && p.gas) return { kind: 'fuel', label: 'Refuel', icon: 'gas', o: c0 }; if (c0.hp < 50 && p.scrap) return { kind: 'mend', label: 'Mend ' + n, icon: 'scrap', o: c0 }; return { kind: 'ride', label: 'Drive', icon: 'exit', o: c0 };
    }
    for (const o of m.props) {
      if (Math.abs(o.x * T - p.x) > 200 || Math.abs(o.y * T - p.y) > 130) continue; if (!o.hide && !o.search && !o.drink && o !== m.truck) continue;
      if (o.search && o.done) continue;
      const nx = clamp(p.x, o.x * T, (o.x + o.w) * T), ny = clamp(p.y, o.y * T, (o.y + o.h) * T), d = hyp(nx - p.x, ny - p.y);
      const key = o === m.truck ? -99 : 0; if (d < 25 && d + key < bd) { bd = d + key; best = o; }
    }
    { const t = G.camp.find(n => n.who === 'ferro'), d = t ? hyp(t.x - p.x, t.y - p.y) : 99; if (d < 36 && best !== m.truck && !G.surv.some(s => kin(s) && (s.st === 'off' || s.st === 'down') && hyp(s.x - p.x, s.y - p.y) < d)) return { kind: 'ferro', o: t, label: rankReady() ? 'Ferro: rank up' : 'Ferro', icon: 'edge' }; }
    if (!best || best !== m.truck) for (const s of G.surv) { const d = hyp(s.x - p.x, s.y - p.y); if (kin(s)) { if (s.st === 'off' && d < 62) return { kind: 'wake', o: s, label: s.rook ? 'Wake the guard robot' : 'Wake the medic robot', icon: s.rook ? 'fists' : 'bandage' }; if (s.st === 'down' && d < 40) return { kind: 'revive', o: s, label: 'Help ' + s.name + ' up', icon: 'bandage' }; continue; } if (d < 32 && (d < bd || !best) && !G.zs.some(z => z.st === 'chase' && hyp(z.x - p.x, z.y - p.y) < 130)) return { kind: 'talk', o: s, label: s.st === 'follow' ? 'Wait here' : s.met ? 'Follow me' : 'Ask to join', icon: 'talk' }; }
    { const t = (m.stalls || []).find(n => hyp((n.x + 1.5) * T - p.x, (n.y + 1) * T - p.y) < 46); if (t && best !== m.truck && !G.surv.some(s => kin(s) && s.st === 'off' && hyp(s.x - p.x, s.y - p.y) < 62)) return { kind: 'trade', o: t, label: 'Market', icon: 'credit' }; }
    { const t = G.camp.find(n => !n.sit && !n.gate && n.who !== 'ferro' && hyp(n.x - p.x, n.y - p.y) < 40); if (t && best !== m.truck && !G.zs.some(z => z.st === 'chase' && hyp(z.x - p.x, z.y - p.y) < 200)) return { kind: 'trade', o: t, label: 'Trade', icon: 'credit' }; }
    const d0 = doorNear(); if (d0 && d0.board > 0 && best !== m.truck && (!best || hyp(d0.x * T + 12 - p.x, d0.y * T + 12 - p.y) - 12 < bd)) return { kind: 'unboard', o: d0, label: 'Pull boards off', icon: 'wood' };
    const mine = best === m.truck ? null : homely(best ? bd : 34); if (mine) return mine;
    if (!best) return woodcut();
    if (best === m.truck && G.power) return { kind: 'exit', o: best, label: G.warm > 0 ? 'Warming up' : 'Drive', icon: 'exit', off: G.warm > 0 };
    if (best === m.truck) return { kind: 'power', o: best, label: G.found < G.L.need ? 'Needs ' + (G.L.need - G.found) + ' more' : G.L.fixBtn, icon: 'power', off: G.found < G.L.need };
    if (best.drink && p.wear.hand === 'rod') return { kind: 'fish', o: best, label: 'Fish', icon: 'rod' };
    if (best.drink) return p.wet > 92 ? p.bottle ? { kind: 'fill', o: best, label: 'Fill a flask', icon: 'water' } : null : { kind: 'sip', o: best, label: 'Cool down', icon: 'water' };
    if (best.type === 'homebed' && p.rest < 70 && G.danger < 0.3) return { kind: 'sleep', o: best, label: 'Reboot', icon: 'hide' };
    if (best.type === 'stairs') return { kind: 'search', o: best, label: 'Search upstairs', icon: 'search' };
    return best.hide ? { kind: 'hide', o: best, label: 'Hide', icon: 'hide' } : { kind: 'search', o: best, label: 'Search', icon: 'search' };
  }
  function act() {
    const p = G.p; if (p.busy && p.busy.kind === 'fish') { reel(); return; } const t = target(); if (!t || G.over) return;
    if (p.busy) { p.busy = null; return; }
    if (t.kind === 'place') { place(); return; } if (t.kind === 'open') { openBag('box', t.o); return; } if (t.kind === 'cook') { openBag('cook'); return; }
    if (t.kind === 'fish') { cast(t.o); return; }
    if (t.kind === 'leave') { p.x = p.back.x; p.y = p.back.y; p.hide = null; p.held = false; Sfx.play('locker'); noise(p.x, p.y, 34, true); return; }
    if (t.kind === 'talk') { talk(t.o); return; } if (t.kind === 'ferro') { openBag('ferro'); return; } if (t.kind === 'trade') { t.o.a = 0; openBag('trade'); return; } if (t.kind === 'ride') { getIn(t.o); return; } if (t.kind === 'park') { getOut(); return; } if (t.kind === 'wake' && !t.o) { p.sleep = false; return; }
    if (t.kind === 'sleep') { p.sleep = true; p.crouch = false; log('You shut down. Anything close will start you up.'); return; }
    if (t.kind === 'hide') {
      for (const z of G.zs) z.sawHide = z.st === 'chase' && !z.k.blind && z.lost < 0.35 && los(G.m, z.x, z.y, p.x, p.y);
      p.back = { x: p.x, y: p.y }; const c = centre(t.o); p.x = c.x; p.y = c.y; p.hide = t.o; p.crouch = false; p.breathT = 0; G.hides++; Sfx.play('locker');
      if (G.zs.some(z => z.sawHide)) log('It saw you get in.', 'bad'); else if (G.hides === 1) log('Hidden. Go quiet when one is close.');
      return;
    }
    if (t.off && t.say) { log(t.say); return; }
    if (t.off) { log(t.kind === 'power' ? 'Still missing ' + (G.L.need - G.found) + '.' : 'Not yet. Hold them off.'); Sfx.play('click'); return; }
    p.busy = { kind: t.kind, o: t.o, t: 0, need: ({ search: 1.3, power: 3, sip: 2, fill: 1.6, fuel: 2.2, mend: 3, unboard: 1.4, chop: 3.2, patch: 1.8, plant: 1.6, pour: 1.2, pick: 1.8, feed: 0.8, tap: 1.4, wire: 5, fuelup: 1.6, wake: 1.6, revive: REVIVE }[t.kind] || 0.7) * (t.o && t.o.type === 'stairs' ? 2.4 : 1) * (has('shaky') ? 1.3 : 1) * (1 - gives('hands')), n: 0 };
  }
  function finishBusy(b) {
    const p = G.p;
    if (b.kind === 'search') {
      b.o.done = true; if (b.o.type === 'stairs') { upstairs(); return true; } if (b.o.type !== 'sink' && Math.random() < 0.15 + (LUCK[G.zone] || 0) * 0.03 + gives('luck')) foundRelic(); const r = Math.random(), t = b.o.type, give = (k, n, s) => { if (k === 'ammo') p.ammo += n; else stow(k, n); log('Found ' + s, 'good'); Sfx.play('pick'); };
      const rare = t !== 'sink' && Math.random() < 0.11 && used() < room() && rareGear();
      if (rare) gain(rare);
      else if (t === 'sink') { if (G.nights > 2) log('The taps are dry. Ponds and bottles only now.'); else if (r < 0.85) give('water', 1, 'a flask of clean coolant.'); else log('The tap coughs up rust.'); }
      else if (t === 'cabinet' && r < 0.16) give('pills', 1, 'an antivirus chip.');
      else if (t === 'fridge' && G.dark && r > 0.38) log(pickOf(['Warm and green. Nothing you would put in your mouth.', 'The smell tells you not to look further.'])); else if (t === 'fridge') { if (r < 0.5) give('food', 1, 'a power cell, still sealed.'); else if (r < 0.7) give('water', 1, 'a flask of coolant.'); else if (r < 0.82) give('potato', 2, 'two glow roots, sprouting.'); else if (r < 0.92) give('onion', 2, 'two volt bulbs.'); else log('Everything in here has legs now.'); }
      else if (r < 0.3) { const n = Math.random() < 0.4 ? 2 : 1; give('ammo', n, n + (n > 1 ? ' bullets.' : ' bullet.')); }
      else if (r < 0.4) give('bandage', 1, 'a repair kit.'); else if (r < 0.48) give('bottle', 1, 'an empty flask.'); else if (r < 0.62) give('wood', 2, 'two good panels.'); else if (r < 0.7) give('food', 1, 'a dented power cell.'); else if (r < 0.79) give('rag', 2, 'some good wire.'); else if (r < 0.86) give('nails', 4, 'a tin of bolts.'); else if (r < 0.94) give('scrap', 2, 'scrap metal.'); else if (r < 0.97) give('chip', 1, 'a chip in an old phone.');
      else log(pickOf(['Nothing but teeth.', 'Empty. Someone was here first.', 'Just stained paperwork.']));
    } else if (b.kind === 'eat') { const k = b.id; p[k]--; p.fed = Math.min(100, p.fed + FILL[k] * (/baked|grill|stew/.test(k) ? 1 + lvl('cook') * 0.06 : 1)); if (k === 'stew') p.wet = Math.min(100, p.wet + 25); num(p.x, p.y - 30, 'Charged', '#ffc04a'); if (k === 'fish') ill(0.35);
    } else if (b.kind === 'drink') { p[b.id]--; p.bottle++; p.wet = Math.min(100, p.wet + 50); if (b.id === 'pondw') ill(0.25); num(p.x, p.y - 30, 'Cooled', '#8fdcec');
    } else if (b.kind === 'sip') { p.wet = Math.min(100, p.wet + 45); ill(0.12); num(p.x, p.y - 30, 'Cooled', '#8fdcec');
    } else if (b.kind === 'fill') { p.bottle--; stow('pondw', 1); log('You fill a flask. Boil it before you use it.', 'good');
    } else if (b.kind === 'fuel') { p.gas--; b.o.fuel = Math.min(100, b.o.fuel + 40); b.o.dry = false; log('Tank at ' + Math.round(b.o.fuel) + '%.', 'good');
    } else if (b.kind === 'mend') { p.scrap--; b.o.hp = Math.min(100, b.o.hp + 40); learn('build', 5); log('The ' + spec(b.o).name + ' holds together. Just.', 'good');
    } else if (b.kind === 'wire') { const n = is('wrench') ? 1 : 3; if (p.scrap < n) return; p.scrap -= n; b.o.runs = true; b.o.hp = Math.max(b.o.hp, is('wrench') ? 80 : 55); learn('build', 8); Sfx.play('power'); noise(b.o.x, b.o.y, 380, true); log('The ' + spec(b.o).name + ' coughs and catches. ' + Math.round(b.o.fuel) + '% fuel.', 'good');
    } else if (b.kind === 'pills') { p.pills--; p.sick = Math.max(0, p.sick - 70); num(p.x, p.y - 30, p.sick ? 'Better' : 'Cured', '#9cc47e'); if (!p.sick) log('The virus is gone.', 'good');
    } else if (b.kind === 'fit') { fitted(b.id);
    } else if (b.kind === 'wake') { b.o.st = 'follow'; b.o.hp = 100; Sfx.play('up'); G.fx.push({ surge: 34, x: b.o.x, y: b.o.y, t: 0 }); banner(b.o.name + ' joins you'); log(b.o.name + (b.o.rook ? ' is a guard robot. It goes for whatever is after you, and hits hard.' : ' is a medic robot. It repairs your hull, seals leaks and fights viruses.'), 'good'); say(b.o, b.o.rook ? 'Guard unit online. Who do I hit?' : 'Medical unit online. Who is hurt?'); save();
    } else if (b.kind === 'revive') { b.o.st = 'follow'; b.o.hp = 60; b.o.down = 0; say(b.o, 'I am fine. I am fine.'); log(b.o.name + ' is back on their feet.', 'good');
    } else if (b.kind === 'make') { const q = b.o; for (const k in q.need) if (GEAR[k]) { const i = p.gear.indexOf(k); if (i >= 0) p.gear.splice(i, 1); else p.wear.hand = 'fists'; } else p[k] -= q.need[k]; if (!q.fire) learn('build', 4); if (q.id === 'mendw') { p.cond[p.wear.hand] = Math.min(100, p.cond[p.wear.hand] + 45); log('Good as it will get.', 'good'); } else if (GEAR[q.id]) { p.cond[q.id] = 100; gain(q.id); } else if (q.fire) { stow(q.id, 1); learn('cook', 5); if (q.id === 'stew') p.bottle++; log(q.id === 'water' ? 'Boiled. Clean coolant.' : 'It hums with power. ' + STUFF[q.id][0] + '.', 'good'); } else { stow(q.id, q.n || 1); log('Made: ' + STUFF[q.id][0].toLowerCase() + '.', 'good'); }
    } else if (homeDone(b)) { /* what you build and grow */
    } else if (b.kind === 'board') {
      const d = b.o, x = d.x * T + 12, y = d.y * T + 12; if ([p].concat(G.zs, G.surv).some(o => Math.abs(o.x - x) < 19 && Math.abs(o.y - y) < 17)) { log('Something is in the doorway.'); return; }
      p.wood--; d.board = 100 + lvl('build') * 20; learn('build', 6); d.hold = 0; log('Boarded up. It will hold for a while.', 'good');
    } else if (b.kind === 'unboard') { if (b.o.board > 50) stow('wood', 1); b.o.board = 0; Sfx.play('door');
    } else if (b.kind === 'power') {
      G.power = true; Sfx.play('power'); G.shake = 6; banner('They are awake');
      G.warm = 30; G.wave = 4; log('The engine coughs. Everything for a mile heard it.', 'bad');
      spawn('butcher', 16); spawn('runner', 16); const c = centre(G.m.truck); noise(c.x, c.y, 2000, false);
    } else if (G.m.exits) { rollOut(); getIn();
    } else { G.saved = G.surv.filter(s => s.st === 'follow' && !kin(s) && hyp(s.x - p.x, s.y - p.y) < 190).length; G.over = 'won'; G.endT = 0.9; Sfx.play('power'); }
    hud();
  }
  function nearest(maxD, arc) {
    const p = G.p; let b = null, s = 1e9;
    for (const z of G.zs) { const d = hyp(z.x - p.x, z.y - p.y); if (d > maxD || !los(G.m, p.x, p.y, z.x, z.y)) continue; const off = Math.abs(angd(Math.atan2(z.y - p.y, z.x - p.x), p.a)); if (off > arc) continue; const k = d + off * 40; if (k < s) { s = k; b = z; } }
    return b;
  }
  const usingMouse = () => mouse.on && !touch;
  function melee() {
    const p = G.p; if (p.cd > 0 || p.hide || G.over || p.drive) return; p.sleep = false;
    const arm = GEAR[p.wear.hand], bare = p.wear.hand === 'fists'; if (p.st < arm.st) { num(p.x, p.y - 30, 'Tired', '#d8a93a'); return; }
    if (!usingMouse()) { const z = nearest(46 + (arm.far || 0), 2.6); if (z) p.a = Math.atan2(z.y - p.y, z.x - p.x); }
    p.busy = null; p.st -= arm.st; p.cd = arm.cd * (1 + gives('slow')) * (1 + sore('arm') * 0.5); p.swing = 0.2; p.swung = true; p.swa = p.a; Sfx.play('swing'); if (p.over > 0) { p.cd *= 0.7; wave(p.a); } let any = false; p.combo = G.t - (p.hitAt || -9) < 1.6 ? p.combo + 1 : 1; const live = bare && p.combo % 3 === 0;
    for (const z of G.zs.slice()) {
      const d = hyp(z.x - p.x, z.y - p.y), a = Math.atan2(z.y - p.y, z.x - p.x);
      if (d > 32 + z.k.r + (arm.far || 0) || Math.abs(angd(a, p.a)) > (arm.wide || 1) || !los(G.m, p.x, p.y, z.x, z.y)) continue;
      const sneak = !z.k.big && z.st !== 'chase' && z.see < 0.6 && (z.k.blind || Math.abs(angd(z.a, a)) < 1.25);
      hurtZ(z, sneak ? 999 : rand(...arm.dmg) * hitting() * (p.over > 0 ? 1.8 : 1) * (live ? 2.2 : 1), a, sneak); any = true; if (live && z.hp > 0) z.stun = Math.max(z.stun, 1); { const k = gives('stun'); if (k && z.hp > 0 && !z.k.big) z.stun = Math.max(z.stun, k); } if (!sneak) arcs(z, gives('arc') + (p.up.arms || 0) + (arm.volt || 0) * 2 + (live ? 2 : 0), rand(...arm.dmg) * (0.3 + (p.up.arms || 0) * 0.08)); learn(sneak ? 'sneak' : 'fight', sneak ? 4 : 1); if (!sneak) noise(p.x, p.y, arm.loud, true);
    }
    if (any) { p.hitAt = G.t; p.hp = Math.min(100, p.hp + gives('leech')); if (live) { spark(p.x + Math.cos(p.a) * 20, p.y + Math.sin(p.a) * 20, 14); Sfx.play('zap'); } G.shake = Math.max(G.shake, 2.5); G.stop = 0.06; const id = p.wear.hand; if (arm.wear) { const was = p.cond[id]; p.cond[id] = was - arm.wear * (1 - lvl('fight') * 0.1); if (was > 20 && p.cond[id] <= 20) log('Your ' + arm.name.toLowerCase() + ' is about to break.', 'bad');
      if (p.cond[id] <= 0) { delete p.cond[id]; const i = p.gear.findIndex(k => GEAR[k].slot === 'hand'); p.wear.hand = i < 0 ? 'fists' : p.gear.splice(i, 1)[0]; Sfx.play('crack'); log('Your ' + arm.name.toLowerCase() + ' breaks. ' + (i < 0 ? 'Fists, then.' : 'You grab the ' + GEAR[p.wear.hand].name.toLowerCase() + '.'), 'bad'); } } }
  }
  // Current jumps from the one you hit to the next few.
  function arcs(z, n, dmg) { if (n < 1) return; for (const o of G.zs.filter(o => o !== z && hyp(o.x - z.x, o.y - z.y) < 58 && los(G.m, z.x, z.y, o.x, o.y)).slice(0, n)) { bolt(z, o, 0.5); hurtZ(o, dmg, Math.atan2(o.y - z.y, o.x - z.x), false); } }
  function shoot() {
    const p = G.p; if (p.cd > 0 || p.hide || G.over || p.drive) return;
    if (!p.ammo) { Sfx.play('click'); p.cd = 0.3; num(p.x, p.y - 30, 'Empty', '#aaa'); return; }
    if (!usingMouse()) { const z = nearest(200, 2.2); if (z) p.a = Math.atan2(z.y - p.y, z.x - p.x); }
    p.busy = null; p.ammo--; p.cd = 0.5; p.aim = 0.34; Sfx.play('shot'); G.shake = calm ? 0 : 5; G.muzzle = 0.09;
    const a = p.a + rand(-1, 1) * (sore('head') * 0.3 + sore('arm') * 0.12), max = ray(G.m, p.x, p.y, a, 260); let hit = null, hd = max;
    for (const z of G.zs) { const dx = z.x - p.x, dy = z.y - p.y, f = dx * Math.cos(a) + dy * Math.sin(a), s = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)); if (f > 0 && f < hd && s < z.k.r + 5) { hd = f; hit = z; } }
    G.shots.push({ x: p.x, y: p.y - 14, x2: p.x + Math.cos(a) * hd, y2: p.y - 14 + Math.sin(a) * hd, t: 0 });
    if (hit) hurtZ(hit, 95 * (1 + (p.up.eyes || 0) * 0.35 + gives('shot')), a, false);
    // What Ferro taught you: the shot bends on to the next one, round a corner if it has to.
    if (hit && p.rank > 1) { const o = G.zs.filter(z => z !== hit && hyp(z.x - hit.x, z.y - hit.y) < 110 && los(G.m, hit.x, hit.y, z.x, z.y)).sort((u, v) => hyp(u.x - hit.x, u.y - hit.y) - hyp(v.x - hit.x, v.y - hit.y))[0]; if (o) { const sx0 = hit.x, sy0 = hit.y - 14, mx = (sx0 + o.x) / 2 + Math.cos(a) * 16, my = (sy0 + o.y - 14) / 2 + Math.sin(a) * 16; G.shots.push({ x: sx0, y: sy0, x2: mx, y2: my, t: 0 }, { x: mx, y: my, x2: o.x, y2: o.y - 14, t: 0 }); hurtZ(o, 70 * (1 + gives('shot')), Math.atan2(o.y - my, o.x - mx), false); } }
    noise(p.x, p.y, 430, true); hud();
  }
  function toss(hot) {
    const p = G.p; if (p.cd > 0 || p.hide || p.drive || !(hot ? p.molo : p.bottle) || G.over) return;
    p.busy = null; if (hot) { p.molo--; if (!usingMouse()) { const z = nearest(190, 2.2); if (z) p.a = Math.atan2(z.y - p.y, z.x - p.x); } } else p.bottle--; p.cd = 0.4; const mw = W3 ? WD.pick(mouse.x, mouse.y) : null, want = usingMouse() ? clamp(mw ? hyp(mw[0] - p.x, mw[1] - p.y) : hyp(mouse.x - sx(p.x), mouse.y - sy(p.y)), 30, 170) : 150, d = Math.min(want, ray(G.m, p.x, p.y, p.a, want) - 5);
    G.fx.push({ bottle: 1, hot, x: p.x, y: p.y, x0: p.x, y0: p.y, x1: p.x + Math.cos(p.a) * d, y1: p.y + Math.sin(p.a) * d, t: 0, dur: 0.25 + d / 320 }); Sfx.play('swing'); hud();
  }
  // The worst wound that has no bandage on it yet.
  const worst = () => Object.keys(G.p.hurt).filter(k => !G.p.hurt[k].wrap && G.p.hurt[k].v > 12).sort((a, b) => G.p.hurt[b].v - G.p.hurt[a].v)[0];
  function heal() {
    const p = G.p; if (!p.bandage || p.hp >= 100 && !p.bleed && !worst() || p.busy || p.drive || G.over) return;
    p.busy = { kind: 'heal', t: 0, need: 1.5, n: 0 };
  }
  function pills() { const p = G.p; if (!p.pills || !p.sick || p.busy || p.hide || G.over) return; p.busy = { kind: 'pills', t: 0, need: 1.2, n: 0 }; }
  const canMake = q => { const p = G.p; if (q.fire && !byFire()) return false; if (q.id === 'mendw' ? !GEAR[p.wear.hand].wear || p.cond[p.wear.hand] > 90 : GEAR[q.id] && (wears(q.id) || p.gear.includes(q.id))) return false; return Object.keys(q.need).every(k => GEAR[k] ? wears(k) || p.gear.includes(k) : p[k] >= q.need[k]); };
  function make(q) { const p = G.p; if (!canMake(q) || p.busy || p.hide || p.drive || G.over) return; p.busy = { kind: 'make', o: q, t: 0, need: q.fire ? 3 : 2.2, n: 0 }; }
  function eat(id) { const p = G.p; id = id || READY.find(k => p[k]); if (!p[id] || p.fed > 92 || p.busy || p.hide || G.over) return; p.busy = { kind: 'eat', id, t: 0, need: 1.8, n: 0 }; }
  function drink(id) { const p = G.p; id = id || (p.water ? 'water' : 'pondw'); if (!p[id] || p.wet > 92 || p.busy || p.hide || G.over) return; p.busy = { kind: 'drink', id, t: 0, need: 1.3, n: 0 }; }
  const doorNear = () => { const p = G.p; let b = null, bd = 36; for (const d of G.m.doors) { const q = hyp(d.x * T + 12 - p.x, d.y * T + 12 - p.y); if (q < bd) { bd = q; b = d; } } return b; };
  function board() {
    const p = G.p, d = doorNear(); if (p.busy || p.hide || p.drive || G.over) return; if (G.plan) { stopPlan(); return; } if (!d || d.board > 90) { openBag('build'); return; } if (!p.wood) { log('No panels. Search for some, or tear them off old masts and wrecks.'); return; }
    if (Math.abs(d.x * T + 12 - p.x) < 19 && Math.abs(d.y * T + 12 - p.y) < 17) { log('Step out of the doorway first.'); return; }
    p.a = Math.atan2(d.y * T + 12 - p.y, d.x * T + 12 - p.x); p.busy = { kind: 'board', o: d, t: 0, need: 1.9, n: 0 };
  }
  const ACT = { act, surge, over: overdrive, melee() { if (G.plan && usingMouse()) act(); else melee(); }, eat: () => eat(), drink: () => drink(), board, pills, shoot() { if (G.plan) stopPlan(); else shoot(); }, throw: () => toss(), burn: () => toss(true), heal, crouch() { const p = G.p; if (!p.hide && !p.drive) p.crouch = !p.crouch; }, light() { G.p.light = !G.p.light; Sfx.play('click'); } };
  function fire(a) { if (mode !== 'play' || !G || G.over) return; if (G.p.hide && (a === 'melee' || a === 'surge')) return; ACT[a](); hud(); }

  // Food lasts a little over a day, water a little less. Empty means you are dying; well fed means you slowly mend.
  function needs(p, dt, hard) {
    if (G.over) return; const was = [p.fed, p.wet], k = (G.m.world ? 0.75 : 1) * (hard ? 1.5 : 1) * (diff === 'quiet' ? 0.8 : diff === 'rotten' ? 1.2 : 1) * (p.sleep ? 0.45 : 1), cold = G.sky === 'snow' && !warmBy() && !wears('leather') && !wears('camo') ? 1.4 : 1; p.cold = cold > 1; p.fed = Math.max(0, p.fed - dt * 0.33 * k * cold * (wears('cap') ? 0.85 : 1) * (has('little') ? 0.75 : has('hungry') ? 1.3 : 1) * (1 - (p.up.core || 0) * 0.1) * (1 - gives('drain'))); p.wet = Math.max(0, p.wet - dt * 0.42 * k);
    for (const [i, v, low, out] of [[0, p.fed, 'Power is low. Use a cell.', 'No power left. Your hull is failing.'], [1, p.wet, 'You are running hot. Use coolant.', 'You are overheating.']]) { if (was[i] >= 25 && v < 25) log(low, 'bad'); if (was[i] > 0 && v <= 0) { log(out, 'bad'); Sfx.play('hurt'); } }
    const r0 = p.rest; if (!p.sleep) p.rest = Math.max(0, p.rest - dt * 0.27 * (has('sleepy') ? 1.35 : 1) * (diff === 'quiet' ? 0.85 : 1)); if (r0 >= 25 && p.rest < 25) log('Your thoughts are slowing. Find a bed and reboot.', 'bad');
    if (p.bleed > 0) { p.bleed = Math.max(0, p.bleed - dt / 50); p.hp -= dt * 0.5 * Math.ceil(p.bleed); if ((p.drip = (p.drip || 0) - dt) < 0) { p.drip = 0.9; G.fg.fillStyle = '#15181c'; G.fg.fillRect(p.x + rand(-4, 2) | 0, p.y + rand(-2, 3) | 0, 3, 2); G.floorDirty = true; } if (p.hp <= 0) { die(p, p.a, 'Leaked dry'); return; } }
    if (p.sick > 0) { const w = p.sick; p.sick = Math.min(100, p.sick + dt * 0.17 * (p.sleep ? 0.5 : 1)); if (w < 50 && p.sick >= 50) log('The virus is spreading. You need antivirus.', 'bad'); if (p.sick >= 100) { p.hp -= dt * 2; if (p.hp <= 0) { die(p, p.a, 'The virus took you'); return; } } }
    for (const k in p.hurt) { const w = p.hurt[k]; w.v -= dt * (w.wrap ? 0.34 : 0.1) * (p.sleep ? 2 : 1) * (p.fed > 25 ? 1 : 0.4) * (is('ward') ? 1.4 : 1); if (w.v <= 0) { delete p.hurt[k]; log('Your ' + LIMB[k][0].toLowerCase() + ' feels right again.', 'good'); } }
    const bad = (p.fed <= 0 ? 0.9 : 0) + (p.wet <= 0 ? 1.3 : 0); if (bad) { p.hp -= dt * bad; if (p.hp <= 0) die(p, p.a, p.wet <= 0 ? 'Overheated' : 'Out of power'); }
    else if (p.fed > 50 && p.wet > 50 && p.hp < 100 && G.danger < 0.3 && !p.bleed && p.sick < 50) p.hp = Math.min(100, p.hp + dt * (p.sleep ? 1 : 0.5));
  }
  function updP(dt) {
    const p = G.p, m = G.m; let mx = 0, my = 0, run = false;
    p.inv -= dt; p.cd -= dt; p.aim = (p.aim || 0) - dt; p.swing -= dt;
    if (stick.id !== null) { mx = stick.dx; my = stick.dy; run = stick.run; }
    else { mx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0); my = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0); run = !!(keys.ShiftLeft || keys.ShiftRight); }
    if (yaw) { const c = Math.cos(yaw), s = Math.sin(yaw); [mx, my] = [mx * c + my * s, my * c - mx * s]; }
    complete(); p.surge = Math.max(0, p.surge - dt); if (p.over > 0) { p.over = Math.max(0, p.over - dt); p.st = Math.max(p.st, 60); if (!p.over) log('The glow fades. Hits will fill it again.'); } else if (!p.moving && (G.m.fires || []).some(f => hyp(f.x * T + 12 - p.x, f.y * T + 12 - p.y) < 70)) stoke(dt * 3); { const q = gives('mend'); if (q && p.hp > 0 && p.hp < 100) p.hp = Math.min(100, p.hp + q * dt); } if (p.up.core && G.danger < 0.2 && p.hp < 100 && p.hp > 0) p.hp = Math.min(100, p.hp + dt * 0.25 * p.up.core);
    const mag = hyp(mx, my); p.moving = false; p.loud = 0; needs(p, dt, run && mag > 0.15); if (G.over) return;
    if (p.drive) { drive(dt, mx, my, mag); return; }
    if (p.sleep) { p.rest = Math.min(100, p.rest + dt * 1.05); p.st = 100; if (p.rest >= 100) { p.sleep = false; log('You start up with a clear head.', 'good'); } else if (mag > 0.15 || G.zs.some(z => hyp(z.x - p.x, z.y - p.y) < (z.st === 'chase' ? 190 : 80)) || G.m.doors.some(d => d.board > 0 && d.hit > G.t - 1 && hyp(d.x * T - p.x, d.y * T - p.y) < 260)) { p.sleep = false; G.shake = 3; log('Something wakes you.', 'bad'); } return; }
    if (p.hide) {
      p.held = !!(keys.Space || keys.KeyQ || G.holdBreath) && !p.tired;
      if (p.held) { p.st -= dt * 9; if (p.st <= 0) { p.st = 0; p.tired = true; log('Your fans roar back on!', 'bad'); Sfx.play('breath'); noise(p.x, p.y, 75, true); } }
      else { p.st = Math.min(100, p.st + dt * 13); if (p.st > 30) p.tired = false; p.breathT -= dt; if (p.breathT < 0) { p.breathT = 2.4; Sfx.play('breath', 0.5); } }
      return;
    }
    if (mag > 0.15 && !G.over) {
      if (p.busy && p.busy.t > 0.12) p.busy = null;
      if (run && p.crouch && stick.id === null) p.crouch = false;
      run = run && !p.crouch && !p.tired && p.st > 0;
      const sp = (p.crouch ? 36 : run ? 112 * (has('knee') ? 0.88 : 1) : 52) * (1 - sore('leg') * (run ? 0.42 : 0.28)) * (1 + (p.up.legs || 0) * 0.06) * (1 + gives('speed')) * (p.over > 0 ? 1.3 : 1), k = Math.min(1, mag) / mag; const ox = p.x, oy = p.y;
      push(p, mx * k * sp * dt, my * k * sp * dt, 6); const went = hyp(p.x - ox, p.y - oy); p.moving = went > 0.05;
      if (run && p.moving) { p.st -= dt * 8 * (1 - (p.up.core || 0) * 0.07) * (1 - gives('boost')) * (1 - lvl('run') * 0.08) * (has('lungs') ? 0.75 : 1); p.xp.run += dt * 0.12; if (p.st <= 0) { p.st = 0; p.tired = true; } }
      if (!usingMouse()) p.a += angd(Math.atan2(my, mx), p.a) * Math.min(1, dt * 12);
      if (run && p.moving && gives('stomp')) for (const z of G.zs) if (!z.k.big && hyp(z.x - p.x, z.y - p.y) < 22 && !(z.rolled > G.t)) { z.rolled = G.t + 0.8; const a = Math.atan2(z.y - p.y, z.x - p.x); hurtZ(z, 18, a, false); push(z, Math.cos(a) * 22, Math.sin(a) * 22, z.k.r); z.stun = 1.1; p.st -= 4; Sfx.play('bang', 0.6); }
      p.step += went / 9; p.stepS += went; if (p.stepS > (run ? 30 : 22)) { p.stepS = 0; Sfx.play('step', p.crouch ? 0.15 : run ? 1 : 0.5); const r = (p.crouch ? 0 : run ? 180 : 58) * (wears('soft') ? 0.65 : 1) * (has('hush') ? 0.7 : has('clumsy') ? 1.3 : 1) * (1 - (p.up.legs || 0) * 0.08) * (1 - gives('hush')) * (G.sky === 'rain' ? 0.65 : G.sky === 'snow' ? 1.15 : 1); if (G.sky === 'snow' && W3 && G.m.gt[Math.floor(p.y / T) * G.m.W + Math.floor(p.x / T)] !== 4) { G.fg.fillStyle = '#a3adc4'; const s = (G.foot = -(G.foot || 1)) * 3; G.fg.fillRect(Math.round(p.x - Math.sin(p.a) * s) - 1, Math.round(p.y + Math.cos(p.a) * s) - 1, 3, 2); G.floorDirty = true; } if (r) noise(p.x, p.y, r, true); }
      p.loud = p.crouch ? 0 : run ? 2 : 1;
    }
    if (!(run && p.moving)) p.st = Math.min(100, p.st + dt * (p.moving ? 16 : 28) * (Math.min(p.fed, p.wet, p.rest) < 15 || p.sick > 50 ? 0.45 : 1) * (1 - sore('chest') * 0.6)); offCar(p, 6);
    if (p.st > 18) p.tired = false;
    if (usingMouse()) { if (W3) { const w = WD.pick(mouse.x, mouse.y); p.a = Math.atan2(w[1] - p.y, w[0] - p.x); } else p.a = Math.atan2(mouse.y - sy(p.y - 12), mouse.x - sx(p.x)); }
    p.dir = dirOf(p.a);
    if (p.busy) {
      const b = p.busy; b.t += dt; b.n -= dt;
      if (b.n < 0) { b.n = 0.4; if (b.kind === 'search') { Sfx.play('rummage'); noise(p.x, p.y, 42, true); } if (/board|mend|raise|undo|patch|chop|fit/.test(b.kind) || b.kind === 'make' && !b.o.fire) { Sfx.play('hammer'); noise(p.x, p.y, 120, true); } if (b.kind === 'heal') Sfx.play('heal'); if (b.kind === 'eat' || b.kind === 'pills') Sfx.play('eat', 0.7); if (/drink|sip|fill|fuel|pour|tap/.test(b.kind)) Sfx.play('gulp'); if (/plant|pick|feed/.test(b.kind)) Sfx.play('rummage'); if (b.kind === 'make' && b.o.fire) Sfx.play('heal', 0.6); }
      if (b.kind === 'fish') bites(b, dt);
      if (b.t >= b.need) { p.busy = null; if (b.kind === 'heal') { const n = is('ward') ? 65 : 45; p.bandage--; p.hp = Math.min(100, p.hp + n); p.bleed = 0; num(p.x, p.y - 30, '+' + n, '#9cc47e'); const k = worst(); if (k) { p.hurt[k].wrap = true; log('You patch your ' + LIMB[k][0].toLowerCase() + '. It will mend now.', 'good'); } } else finishBusy(b); }
    }
    for (let i = G.items.length - 1; i >= 0 && !p.drive; i--) {
      const o = G.items[i]; if (o.rest > 0) { o.rest -= dt; continue; } if (hyp(o.x - p.x, o.y - p.y) > 16) continue;
      if (o.type !== 'part' && !SMALL[o.type] && used() >= room()) { if (!(G.full > G.t)) { G.full = G.t + 6; log('Your bag is full. Drop something first.', 'bad'); } continue; }
      G.items.splice(i, 1);
      if (o.type === 'part') {
        G.found++; Sfx.play('part'); banner(G.found < G.L.need ? G.L.got + ' ' + G.found + ' of ' + G.L.need : G.L.all); log(G.found < G.L.need ? 'Something stirs in the dark.' : G.L.next, G.found < G.L.need ? 'bad' : 'good');
        G.have.push(o.part || 'part');
        if (G.zs.length < G.cap) spawn(['walker', 'runner', 'listener', 'runner', 'walker'][G.found - 1], 14);
      } else if (o.type === 'gear') gain(o.part);
      else { p[o.type]++; Sfx.play('pick'); log('Picked up ' + { bottle: 'an empty flask.', bandage: 'a repair kit.', food: 'a power cell.', potato: 'a glow root.', onion: 'a volt bulb.', fish: 'a live eel.', baked: 'a baked root.', grill: 'a cured eel.', stew: 'a pot of bio brew.', pondw: 'a flask of dirty water.', water: 'a flask of coolant.', wood: 'a panel.', gas: 'a can of fuel.', scrap: 'scrap metal.', pills: 'an antivirus chip.', rag: 'some wire.', nails: 'a few bolts.', molo: 'a fire flask.', chip: 'a chip.', core: 'a power core. It is still warm.' }[o.type] || 'an old ' + STUFF[o.type][0].toLowerCase().replace(/^old /, '') + '. Worth ' + RELIC[o.type][2] + ' credits.', 'good'); if (RELIC[o.type]) num(p.x, p.y - 34, STUFF[o.type][0], '#f0cf6a'); }
    }
    for (const d of m.doors) {
      const cx = d.x * T + 12, cy = d.y * T + 12; let near = Math.abs(p.x - cx) < 20 && Math.abs(p.y - cy) < 20;
      if (!near) for (const z of G.zs) if (Math.abs(z.x - cx) < 20 && Math.abs(z.y - cy) < 20) { near = true; break; }
      if (d.board > 0) { d.hold = 0; d.open = Math.max(0, d.open - dt * 6); continue; }
      if (near) { if (d.hold <= 0 && d.open < 0.5) play('door', cx, cy, 0.6); d.hold = 1.1; } else d.hold -= dt;
      d.open = clamp(d.open + (d.hold > 0 ? dt * 6 : -dt * 4), 0, 1);
    }
  }

  /* ================= zombies ================= */
  function goTo(z, x, y, sp, dt) {
    const m = G.m; z.think -= dt;
    if (!z.path || z.think <= 0) { z.think = z.st === 'chase' ? 0.35 : 1.2; { const a = [m, Math.floor(z.x / T), Math.floor(z.y / T), Math.floor(x / T), Math.floor(y / T)]; let q = null; if (G.built.length) { q = findPath(...a, true); if (q && z.kind && q.length > 24 + 2 * hyp(a[3] - a[1], a[4] - a[2])) q = null; } z.path = q || findPath(...a) || []; } z.pi = 0; }
    let tx, ty; const d = hyp(x - z.x, y - z.y);
    while (z.pi < z.path.length && hyp(z.path[z.pi][0] * T + 12 - z.x, z.path[z.pi][1] * T + 12 - z.y) < 5) z.pi++;
    if (z.pi < z.path.length) { tx = z.path[z.pi][0] * T + 12; ty = z.path[z.pi][1] * T + 12; }
    else if (d < 30 && !solid(x, y)) { tx = x; ty = y; } else return true;
    if (d < 4) return true;
    const wall = z.kind && z.pi < z.path.length && boarded(z.path[z.pi][0], z.path[z.pi][1]);
    if (wall && hyp(tx - z.x, ty - z.y) < 30) { // pound on the boards, or give up if it was only wandering
      if (z.st === 'patrol' && !z.hunt) return true; z.a += angd(Math.atan2(ty - z.y, tx - z.x), z.a) * Math.min(1, dt * 9); if (z.cd > 0) return false;
      z.cd = 1.1; z.hit = 0.3; wall.hit = G.t; wall.board -= z.k.dmg * (z.kind === 'butcher' ? 1.6 : z.kind === 'hulk' ? 1.2 : 0.6); play('bang', tx, ty); if (wall.board <= 0) { wall.board = 0; wall.hold = 1; play('crack', tx, ty); if (wall.kind) { takeDown(wall, true); if (hyp(tx - G.p.x, ty - G.p.y) < 400) log('They broke your ' + BUILD[wall.kind].name.toLowerCase() + '!', 'bad'); return false; } if (hyp(tx - G.p.x, ty - G.p.y) < 260) log('The boards give way!', 'bad'); } return false;
    }
    const a = Math.atan2(ty - z.y, tx - z.x); z.a += angd(a, z.a) * Math.min(1, dt * 9);
    const ox = z.x, oy = z.y; push(z, Math.cos(a) * sp * dt, Math.sin(a) * sp * dt, Math.min(z.k.r, 8)); const w = hyp(z.x - ox, z.y - oy); z.step += w / 8;
    if (w < sp * dt * 0.2) { z.stuck = (z.stuck || 0) + dt; if (z.stuck > 0.6) { z.stuck = 0; z.think = 0; push(z, rand(-6, 6), rand(-6, 6), 5); } } else z.stuck = 0;
    return false;
  }
  function wander(z, r) { const m = G.m; for (let i = 0; i < 30; i++) { const x = Math.floor(z.x / T + rand(-r, r)), y = Math.floor(z.y / T + rand(-r, r)); if (x > 0 && y > 0 && x < m.W && y < m.H && walk(m, x, y)) return { x: x * T + 12, y: y * T + 12 }; } return { x: z.x, y: z.y }; }
  function drag(z) {
    const p = G.p; log('Dragged out!', 'bad'); p.x = p.back.x; p.y = p.back.y; p.hide = null; p.held = false; Sfx.play('scare'); p.inv = 0;
    hurtP(24, Math.atan2(p.y - z.y, p.x - z.x), 'Dragged out of hiding'); z.stun = 1; z.sawHide = false; p.inv = 1.1; chase(z); z.stun = 1;
  }
  const inCity = o => { o = o || G.p; return Logic.safe(G.m, o.x / T, o.y / T); };
  // People of the city, going about their evening. Only as many as you could meet.
  function folk(dt) {
    const p = G.p, m = G.m, L = G.folk || (G.folk = []); if (!m.world) return; const near = inCity() || Logic.safe(m, p.x / T, p.y / T - 14); for (let i = L.length - 1; i >= 0; i--) if (!near || hyp(L[i].x - p.x, L[i].y - p.y) > 23 * T) L.splice(i, 1); if (!near) return;
    const spot = (x, y, r0, r1) => { for (let i = 0; i < 14; i++) { const a = rand(0, TAU), d = rand(r0, r1), X = Math.floor(x + Math.cos(a) * d), Y = Math.floor(y + Math.sin(a) * d); if (Logic.safe(m, X, Y) && walk(m, X, Y) && (m.gt[Y * m.W + X] === 2 || m.gt[Y * m.W + X] === 1 && i > 8)) return [X, Y]; } return null; };
    if (L.length < 14) { const fresh = !L.length || G.t < (G.folkT || 0), s = spot(p.x / T, p.y / T, fresh ? 4 : 15, fresh ? 15 : 21); if (!G.folkT || !L.length) G.folkT = G.t + 1; if (s) L.push({ who: 'folk' + Math.floor(rand(0, 6)), k: { r: 6 }, x: s[0] * T + 12, y: s[1] * T + 12, a: rand(0, TAU), step: 0, ph: rand(0, 9), path: null, pi: 0, think: 0, wait: rand(0, 2), sp: rand(30, 42), say: '', sayT: 0, next: rand(6, 30), to: null }); }
    for (const s of L) { s.sayT -= dt; s.next -= dt; if (s.next < 0) { s.next = rand(18, 40); if (hyp(s.x - p.x, s.y - p.y) < 130 && !L.some(q => q.sayT > 0)) say(s, pickOf(FOLK)); } if (s.wait > 0) { s.wait -= dt; continue; } if (!s.to) { s.to = spot(s.x / T, s.y / T, 6, 15); s.path = null; s.late = 14; if (!s.to) s.wait = 1; continue; } s.late -= dt; if (goTo(s, s.to[0] * T + 12, s.to[1] * T + 12, s.sp, dt) || s.late < 0) { s.to = null; s.wait = rand(0.3, 4); } }
  }
  function updZ(z, dt) {
    const p = G.p, k = z.k, d = hyp(p.x - z.x, p.y - z.y), a = Math.atan2(p.y - z.y, p.x - z.x), D = G.D, see = !inCity() && los(G.m, z.x, z.y, p.x, p.y);
    z.flash -= dt; z.hurt = (z.hurt || 0) - dt; z.hit = (z.hit || 0) - dt; z.mark = Math.max(0, z.mark - dt * 0.8); z.groan -= dt; z.cd -= dt;
    if (z.groan < 0) { z.groan = rand(4, 11); play('groan', z.x, z.y, 0.8); }
    if (z.stun > 0) { z.stun -= dt; return; }
    const rate = noticeRate({ blind: k.blind, hidden: !!p.hide, los: see, crouch: p.crouch, light: p.light || G.power || p.drive || G.day > 0.4, grass: grassy(p), dist: d, angle: Math.abs(angd(a, z.a)) }) * D.sense * (wears('camo') ? 0.75 : 1) * (1 - gives('sense')) * (p.crouch ? 1 - lvl('sneak') * 0.08 : 1);
    if (rate && p.crouch && d < 130) p.xp.sneak += dt * 0.15; if (rate) z.see = Math.min(1, z.see + rate * dt); else z.see = Math.max(0, z.see - dt * 0.35);
    if (z.see >= 1 && z.st !== 'chase') chase(z);
    else if (z.see > 0.45 && z.st === 'patrol') { z.st = 'look'; z.sus = 3; z.last = { x: p.x, y: p.y }; z.mark = 1; z.path = null; }
    if (!p.hide && d < k.r + 12 && see && z.st !== 'chase' && (!k.blind || p.loud > 0 || d < k.r + 7)) chase(z);

    if (z.wind > 0) {
      z.wind -= dt;
      if (z.wind <= 0) {
        z.cd = z.kind === 'butcher' ? 1.3 : 0.7; z.hit = 0.3;
        if (z.kind === 'butcher') { Sfx.play('slam'); G.shake = calm ? 0 : 8; G.fx.push({ slam: 1, x: z.tx, y: z.ty, t: 0 }); if (!p.hide && hyp(p.x - z.tx, (p.y - z.ty) * 1.3) < 38) hurtP(k.dmg * (0.6 + grow() * 0.4), a, 'Butchered'); }
        else { push(z, Math.cos(z.a) * 6, Math.sin(z.a) * 6, k.r); play('swing', z.x, z.y); if (!p.hide && hyp(p.x - z.x, p.y - z.y) < (p.drive ? 50 : z.kind === 'hulk' ? 33 : 27) && see) { hurtP(k.dmg * (0.6 + grow() * 0.4), a, { walker: 'Torn open by a walker', runner: 'Run down', listener: 'The Listener heard you', hulk: 'Crushed by a hulk' }[z.kind]); { const q = gives('thorn'); if (q && !p.drive && z.hp > 0) { hurtZ(z, q, a + Math.PI, false); if (z.hp <= 0) return; } } if (Math.random() < (p.up.legs || 0) * 0.15 && !p.drive) { z.stun = 0.9; push(z, -Math.cos(a) * 14, -Math.sin(a) * 14, k.r); num(z.x, z.y - 30, 'Kicked', '#9fe8ee'); } } }
      }
      return;
    }
    if (z.st === 'chase') {
      const sense = k.blind ? p.loud > 0 && d < 130 || d < 26 : see && d < T * 11;
      if (p.hide && z.sawHide) { if (hyp(z.x - p.back.x, z.y - p.back.y) < 20 || d < 30) { drag(z); return; } goTo(z, p.back.x, p.back.y, k.fast, dt); return; }
      if (sense && !p.hide) { z.last = { x: p.x, y: p.y }; z.lost = 0; } else z.lost += dt;
      const reach = z.kind === 'butcher' ? 44 : p.drive ? 42 : z.kind === 'hulk' ? 26 : 22;
      if (!p.hide && d < reach && see && sense) { z.a = a; if (z.cd <= 0) { z.wind = k.wind; if (z.kind === 'butcher') { z.tx = p.x; z.ty = p.y; play('roar', z.x, z.y, 0.6); } } return; }
      const there = goTo(z, z.last.x, z.last.y, k.fast * (D.sense * 0.3 + 0.7), dt);
      if ((there && z.lost > 0.4) || z.lost > 6) { z.st = 'look'; z.sus = 7; z.see = 0.3; z.path = null; z.hop = 1; if (d < 220) log(pickOf(['It lost you. It is still looking.', 'It sniffs the air.'])); }
      return;
    }
    if (z.st === 'look') {
      z.sus -= dt;
      if (z.wait > 0) { z.wait -= dt; z.a += Math.sin(G.t * 2.3 + z.groan) * dt * 1.6; }
      else if (!z.last || goTo(z, z.last.x, z.last.y, k.slow * 1.7, dt)) {
        z.wait = rand(0.7, 1.5); z.path = null;
        // A searching zombie sometimes checks the nearest hiding place.
        const near = G.m.props.filter(o => o.hide && hyp((o.x + 0.5) * T - z.x, (o.y + 0.5) * T - z.y) < 110);
        z.last = near.length && Math.random() < 0.4 ? centre(pickOf(near)) : wander(z, 4);
      }
      if (p.hide && d < 62) {
        if (!p.held) { z.see = Math.min(1, z.see + dt * (0.3 + 0.35) * D.sense); z.found = (z.found || 0) + dt * (d < 40 ? 0.5 : 0.28) * D.sense; if (z.found > 1) { z.found = 0; if (d < 46) { drag(z); return; } z.last = { x: p.back.x, y: p.back.y }; z.path = null; z.wait = 0; z.found = 0.6; } }
      } else z.found = Math.max(0, (z.found || 0) - dt * 0.3);
      if (z.sus <= 0) { z.st = 'patrol'; z.path = null; z.goal = null; z.found = 0; }
      return;
    }
    if (z.wait > 0) { z.wait -= dt; if (Math.random() < dt * 0.5) z.a += rand(-1, 1); return; }
    if (!z.goal) {
      // Patrols drift toward the player's part of the map so it never goes quiet.
      z.goal = Math.random() < 0.3 ? wander({ x: p.x, y: p.y }, 10) : wander(z, 11); z.path = null;
    }
    if (goTo(z, z.goal.x, z.goal.y, k.slow * (G.power ? 1.5 : 1), dt)) { z.goal = null; z.wait = rand(0.5, 3.5); }
  }

  /* ================= home: building, growing, fishing, cooking ================= */
  // Everything you build fills one tile. m.shut marks it; the dead go round it if they can and through it if they cannot.
  const running = (x, y, r) => G.built.some(b => b.kind === 'gen' && b.fuel > 0 && hyp(b.x * T + 12 - x, b.y * T + 12 - y) < r), warmBy = () => byFire() || running(G.p.x, G.p.y, 90);
  const builtAt = (x, y) => G.built.find(b => b.x === x && b.y === y) || null, byFire = () => running(G.p.x, G.p.y, 46) || (G.m.fires || []).concat(G.m.fire || []).some(f => hyp(f.x * T + 12 - G.p.x, f.y * T + 12 - G.p.y) < 62), afford = k => Object.keys(BUILD[k].need).every(n => G.p[n] >= BUILD[k].need[n]);
  for (const q of COOK) q.fire = 1;
  function ill(chance) { const p = G.p; if (p.sick || has('gut') || Math.random() > chance) return; p.sick = 1; log('That was not clean. A virus warning lights up.', 'bad'); }
  function setUp(b) { const m = G.m, i = b.y * m.W + b.x; G.built.push(b); if (b.kind === 'gen') m.lamps.push({ x: b.x, y: b.y, ph: 0, gen: b }); m.shut[i] = 1; if (m.tall) m.tall[i] = 0; if (/wall|gate/.test(b.kind)) m.opq[i] = 1; if (b.kind === 'camp' && b.fuel > 0) light(b); return b; }
  function light(b) { const m = G.m; if (!m.fires || !m.fires.length) m.fires = [m.fire].filter(Boolean); m.fires.push({ x: b.x, y: b.y, w: 1, h: 1, b }); }
  function douse(b) { const m = G.m; m.fires = (m.fires || []).filter(f => f.b !== b); if (m.fire && m.fire.b === b) m.fire = m.fires[0]; }
  function takeDown(b, broken) {
    const m = G.m, i = b.y * m.W + b.x; G.built.splice(G.built.indexOf(b), 1); m.shut[i] = 0; if (/wall|gate/.test(b.kind)) m.opq[i] = 0; if (b.kind === 'camp') douse(b); if (b.kind === 'gen') m.lamps = m.lamps.filter(l => l.gen !== b);
    const out = (type, part) => G.items.push({ type, part, x: b.x * T + rand(3, 21), y: b.y * T + rand(3, 21), rest: 0.6 }); if (broken && b.store) { for (const k in b.store) for (let n = b.store[k]; n--;) out(k); for (const id of b.gear) out('gear', id); }
  }
  function startPlan(k) { const p = G.p; if (p.drive || p.hide || G.over) return; G.plan = k; G.spot = null; aimSpot(); if (!G.planned) { G.planned = true; log(touch ? 'Face a free spot and press the yellow button. The panel button stops.' : 'Point at a free spot and click, or press E. Right click or B stops.', 'good'); } hud(); }
  function stopPlan() { G.plan = null; G.spot = null; }
  // Where the next piece would stand: under the pointer if it is in reach, otherwise one step ahead.
  function aimSpot() {
    const p = G.p, m = G.m, k = G.plan; let x = p.x + Math.cos(p.a) * 27, y = p.y + Math.sin(p.a) * 27; if (usingMouse()) { const w = W3 ? WD.pick(mouse.x, mouse.y, 0.1) : [mouse.x + camX, mouse.y + camY], d = hyp(w[0] - p.x, w[1] - p.y), r = Math.min(d, 76); x = p.x + (w[0] - p.x) / (d || 1) * r; y = p.y + (w[1] - p.y) / (d || 1) * r; }
    x = Math.floor(x / T); y = Math.floor(y / T); G.spot = { kind: k, x, y, v: Math.abs(Math.cos(p.a)) > Math.abs(Math.sin(p.a)) ? 1 : 0, why: k === 'undo' ? (b => b ? b.store && inBox(b) + Object.keys(b.store).length ? 'Empty it first' : '' : 'Point at something you built')(builtAt(x, y)) : noSpot(k, x, y) };
  }
  function noSpot(k, x, y) {
    const m = G.m, i = y * m.W + x, cx = x * T + 12, cy = y * T + 12, inside = m.gt[i] === 4; if (!afford(k)) return 'Not enough to build with'; if (x < 3 || y < 3 || x > m.W - 4 || y > m.H - 4 || m.g[i] !== 1 || m.block[i] || m.shut[i]) return 'No room there';
    if (/camp|plot|barrel|gen/.test(k) && inside) return 'Only outdoors'; if (k === 'plot' && m.gt[i] !== 0 && m.gt[i] !== 3) return 'Needs soft ground'; if (k === 'plot' && G.snowAt(x, y)) return 'Too cold to grow here';
    if ((m.exits || []).some(e => Math.abs(e.x - x) < 3 && Math.abs(e.y - y) < 5)) return 'Keep the road open'; if (autos().some(c => hyp(c.x - cx, c.y - cy) < 52)) return 'A car is in the way'; if ([G.p].concat(G.zs, G.surv, G.camp).some(o => Math.abs(o.x - cx) < 18 && Math.abs(o.y - cy) < 16)) return 'Someone is in the way'; return '';
  }
  function place() { const p = G.p; aimSpot(); const q = G.spot; if (p.busy || !q) return; if (q.why) { Sfx.play('click'); num(p.x, p.y - 30, q.why, '#e0a860'); return; } p.a = Math.atan2(q.y * T + 12 - p.y, q.x * T + 12 - p.x); p.busy = { kind: G.plan === 'undo' ? 'undo' : 'raise', o: q, t: 0, need: G.plan === 'undo' ? 1.2 : 1.5, n: 0 }; }
  // What the nearest thing you built, or the nearest fire, offers.
  function homely(reach) {
    const p = G.p; let b = null, bd = reach; for (const o of G.built) { if (Math.abs(o.x * T + 12 - p.x) > 60 || Math.abs(o.y * T + 12 - p.y) > 60) continue; const d = hyp(clamp(p.x, o.x * T, o.x * T + T) - p.x, clamp(p.y, o.y * T, o.y * T + T) - p.y); if (d < 26 && d + (/wall|gate/.test(o.kind) ? 8 : 0) < bd && (!/wall|gate/.test(o.kind) || o.board < o.max * 0.7 && p.wood)) { bd = d; b = o; } }
    const drop = p.pondw ? 'pondw' : p.water ? 'water' : '';
    if (b) {
      if (b.kind === 'box') return { kind: 'open', o: b, label: 'Open box', icon: 'box' }; if (b.kind === 'roll') return { kind: 'sleep', o: b, label: 'Reboot', icon: 'roll', off: p.rest >= 70 || G.danger >= 0.3, say: p.rest >= 70 ? 'You do not need a reboot yet.' : 'Not with them so close.' };
      if (b.kind === 'camp') return b.fuel < 90 && p.wood ? { kind: 'feed', o: b, label: b.fuel > 0 ? 'Add a panel' : 'Light the fire', icon: 'wood' } : b.fuel > 0 ? { kind: 'cook', o: b, label: 'Cure', icon: 'camp' } : { kind: 'feed', o: b, label: 'Needs a panel', icon: 'wood', off: true, say: 'The fire is out. It needs a panel.' };
      if (b.kind === 'gen') return p.gas && b.fuel < 60 ? { kind: 'fuelup', o: b, label: b.fuel > 0 ? 'Add fuel' : 'Start it', icon: 'gas' } : b.fuel > 0 ? { kind: 'cook', o: b, label: 'Cure', icon: 'gen' } : { kind: 'fuelup', o: b, label: 'Needs fuel', icon: 'gas', off: true, say: 'It needs a can of fuel. Cars and garages have some.' };
      if (b.kind === 'barrel') return b.water < 1 ? { kind: 'tap', o: b, label: 'Barrel is empty', icon: 'barrel', off: true, say: 'It fills when it rains.' } : p.wet < 75 ? { kind: 'tap', o: b, label: 'Cool down', icon: 'water' } : p.bottle ? { kind: 'tap', o: b, fill: true, label: 'Fill a flask', icon: 'water' } : { kind: 'tap', o: b, label: Math.floor(b.water) + ' flasks left', icon: 'barrel', off: true, say: 'You have no empty flask.' };
      if (b.kind === 'plot') {
        if (!b.crop) { const k = p.potato >= p.onion ? 'potato' : 'onion'; return p[k] ? { kind: 'plant', o: b, crop: k, label: k === 'potato' ? 'Plant a glow root' : 'Plant a volt bulb', icon: k } : { kind: 'plant', o: b, label: 'Nothing to plant', icon: 'plot', off: true, say: 'Find a glow root or a volt bulb to plant. Fridges and the farm have them.' }; }
        if (b.g >= 1) return { kind: 'pick', o: b, label: 'Harvest', icon: b.crop }; if (b.wet < 0.4 && drop) return { kind: 'pour', o: b, label: 'Water it', icon: 'water' };
        return { kind: 'pour', o: b, label: Math.floor(b.g * 100) + '% grown' + (b.wet <= 0 ? ', dry' : ''), icon: b.crop, off: true, say: b.wet <= 0 ? 'The soil is dry. Bring a flask of water.' : 'It needs time. Keep the soil wet.' };
      }
      return { kind: 'patch', o: b, label: 'Mend ' + BUILD[b.kind].name.toLowerCase(), icon: 'wood' };
    }
    const f = G.m.fire; if (f && reach >= 34 && hyp(f.x * T + 12 - p.x, f.y * T + 12 - p.y) < 46 && COOK.some(q => canMake(q))) return { kind: 'cook', label: 'Cure', icon: 'camp' }; return null;
  }
  function woodcut() { const p = G.p; if (p.crouch || p.moving) return null; for (const o of G.m.props) if (o.type === 'tree' && Math.abs(o.x * T + 12 - p.x) < 34 && Math.abs(o.y * T + 12 - p.y) < 34 && !G.cut.includes(o.id)) return { kind: 'chop', o, label: 'Tear off panels', icon: 'wood' }; return null; }
  function homeDone(b) {
    const p = G.p, o = b.o; if (b.kind === 'raise') { if (noSpot(o.kind, o.x, o.y)) return true; const q = BUILD[o.kind]; for (const n in q.need) p[n] -= q.need[n]; const max = Math.round(q.hp * (1 + lvl('build') * 0.15)), n = { kind: o.kind, x: o.x, y: o.y, v: o.v, board: max, max }; if (o.kind === 'box') { n.store = {}; n.gear = []; } if (o.kind === 'camp') n.fuel = 200; if (o.kind === 'gen') n.fuel = 0; if (o.kind === 'barrel') n.water = 0; if (o.kind === 'plot') { n.crop = ''; n.g = 0; n.wet = 0.3; } setUp(n); learn('build', 5); Sfx.play('door'); if (!afford(o.kind)) { stopPlan(); log(q.name + ' built. You are out of materials.', 'good'); } return true; }
    if (b.kind === 'undo') { const d = builtAt(o.x, o.y); if (!d) return true; const q = BUILD[d.kind]; takeDown(d); for (const n in q.need) stow(n, Math.ceil(q.need[n] / 2)); Sfx.play('door'); if (!G.built.length) stopPlan(); return true; }
    if (b.kind === 'patch') { p.wood--; o.board = o.max; learn('build', 3); num(p.x, p.y - 30, 'Mended', '#9cc47e'); return true; }
    if (b.kind === 'chop') { G.cut.push(o.id); stow('wood', 2); log('Two rough panels. That was loud.', 'good'); return true; }
    if (b.kind === 'feed') { p.wood--; const was = o.fuel; o.fuel = Math.min(420, Math.max(0, o.fuel) + 130); if (was <= 0) light(o); return true; }
    if (b.kind === 'fuelup') { if (!p.gas) return true; p.gas--; o.fuel = Math.min(100, o.fuel + 50); Sfx.play('power'); log('It rattles to life. Light, heat, and a noise they will hear.', 'good'); return true; }
    if (b.kind === 'tap') { o.water--; if (p.wet < 75) { p.wet = Math.min(100, p.wet + 50); num(p.x, p.y - 30, 'Cooled', '#8fdcec'); } else { p.bottle--; stow('water', 1); log('You fill a flask with clean rain.', 'good'); } return true; }
    if (b.kind === 'plant') { const k = p.potato >= p.onion ? 'potato' : 'onion'; p[k]--; o.crop = k; o.g = 0; learn('farm', 3); log('Planted. Keep it watered.', 'good'); return true; }
    if (b.kind === 'pour') { const k = p.pondw ? 'pondw' : 'water'; if (!p[k]) return true; p[k]--; p.bottle++; o.wet = 1; learn('farm', 2); num(p.x, p.y - 30, 'Watered', '#8fc4dc'); return true; }
    if (b.kind === 'pick') { const n = 3 + Math.floor(Math.random() * 2) + Math.floor(lvl('farm') / 2); stow(o.crop, n); log('You dig up ' + n + (o.crop === 'potato' ? ' glow roots.' : ' volt bulbs.'), 'good'); Sfx.play('pick'); o.crop = ''; o.g = 0; learn('farm', 8); return true; }
    return false;
  }
  // Fishing: wait for the float to go under, then pull before it comes back up. A pond gives five a day.
  function cast(o) { const p = G.p; if ((G.caught[o.id] || 0) >= 5) { log('Nothing is biting here today. Try again tomorrow.'); return; } const c = centre(o); p.a = Math.atan2(c.y - p.y, c.x - p.x); p.crouch = false; p.busy = { kind: 'fish', o, t: 0, need: 1e9, n: 0, bite: rand(2.5, 7), on: false, left: 0 }; Sfx.play('swing'); if (!G.fished) { G.fished = true; log('Wait for the float to go under, then pull.', 'good'); } }
  function bites(b, dt) { if (b.on) { b.left -= dt; if (b.left < 0) { b.on = false; b.bite = rand(2.5, 7); num(G.p.x, G.p.y - 30, 'It got away', '#aaa'); } } else if ((b.bite -= dt) < 0) { b.on = true; b.left = 1.3 + lvl('fish') * 0.15; Sfx.play('gulp'); num(G.p.x, G.p.y - 30, 'Pull!', '#f0cc4a'); } }
  function reel() {
    const p = G.p, b = p.busy; p.busy = null; if (!b.on) return; G.caught[b.o.id] = (G.caught[b.o.id] || 0) + 1; const r = Math.random(); p.cond.rod -= 2; learn('fish', 5); Sfx.play('pick');
    if (r < 0.1) { stow('scrap', 1); log('You pull up a piece of scrap metal.'); } else { stow('fish', 1); log('An eel! Cure it on a fire.', 'good'); } if (p.cond.rod <= 0) { delete p.cond.rod; const i = p.gear.findIndex(k => GEAR[k].slot === 'hand'); p.wear.hand = i < 0 ? 'fists' : p.gear.splice(i, 1)[0]; log('The rod snaps.', 'bad'); }
  }
  // Rain fills barrels and waters the garden, fires burn down, gates swing for the living.
  function home(dt) {
    const p = G.p, m = G.m; if (G.plan) { if (p.drive || p.hide || p.sleep || G.over) stopPlan(); else if (!p.busy) aimSpot(); } if (!G.built.length) return;
    for (const b of G.built) {
      if (b.kind === 'camp') { if (b.fuel > 0 && (b.fuel -= dt) <= 0) { b.fuel = 0; douse(b); if (hyp(b.x * T - p.x, b.y * T - p.y) < 500) log('Your fire has burned out.'); } }
      else if (b.kind === 'gen') { if (b.fuel > 0) { b.fuel -= dt / 7; if (b.fuel <= 0) { b.fuel = 0; if (hyp(b.x * T - p.x, b.y * T - p.y) < 500) log('The generator runs dry.', 'bad'); } if ((b.n = (b.n || 0) - dt) < 0) { b.n = 0.9; play('engine', b.x * T, b.y * T, 0.35); if ((b.k = (b.k || 0) + 1) % 5 === 0) noise(b.x * T + 12, b.y * T + 12, 170, true); } } }
      else if (b.kind === 'barrel') { if (G.sky !== 'clear') b.water = Math.min(8, b.water + dt / (G.sky === 'rain' ? 25 : 60)); }
      else if (b.kind === 'plot') { b.wet = G.sky === 'rain' ? 1 : Math.max(0, b.wet - dt / 220); if (b.crop && b.g < 1) { b.g = Math.min(1, b.g + dt / 400 * (b.wet > 0 ? 1 : 0.12)); if (b.g >= 1) log('Something in your grow bed is ready.', 'good'); } }
      else if (b.kind === 'gate') { const cx = b.x * T + 12, cy = b.y * T + 12, near = [p].concat(G.surv).some(o => !o.hide && Math.abs(o.x - cx) < 23 && Math.abs(o.y - cy) < 23); if (near && !b.near) play('door', cx, cy, 0.6); b.near = near; b.open = clamp((b.open || 0) + (near ? dt * 6 : -dt * 4), 0, 1); }
    }
    let best = m.fire, d = best ? hyp(best.x * T - p.x, best.y * T - p.y) : 1e9; for (const f of m.fires || []) { const q = hyp(f.x * T - p.x, f.y * T - p.y); if (q < d) { d = q; best = f; } } m.fire = best;
  }
  // Something to plant and to build with, lying about from the first day. The farm has most of it.
  function pantry() {
    const m = G.m; if (!m.world) return; for (const z of m.zones) { const r = m.rooms.filter(q => Logic.zoneAt(m, q.cx, q.cy) === z.kind), n = z.kind === 'farm' ? 9 : 3; if (!r.length) continue; for (let i = 0; i < n; i++) { const q = pickOf(r), w = wander({ x: q.cx * T + 12, y: q.cy * T + 12 }, i % 3 ? 2 : 7); G.items.push({ type: i % 2 ? 'onion' : 'potato', x: w.x, y: w.y }); } for (let i = 0; i < 4; i++) { const q = pickOf(r), w = wander({ x: q.cx * T + 12, y: q.cy * T + 12 }, 2); G.items.push({ type: i % 2 ? 'nails' : 'wood', x: w.x, y: w.y }); } }
  }
  // The flat fallback view draws what you built with plain boxes.
  function flatHome() { for (const b of G.built.concat(G.spot && G.plan ? G.spot : [])) { const x = sx(b.x * T), y = sy(b.y * T), c = { wall: '#9a7446', gate: '#b08850', box: '#7a5a34', camp: '#c8702a', plot: '#4a3424', barrel: '#4f86a0', gen: '#b0402e', roll: '#6f8f62', undo: '#d0222f' }[b.kind]; ctx.globalAlpha = b === G.spot ? b.why ? 0.25 : 0.6 : 1; A.box(ctx, '#1a1410', x + 1, y + 1, 22, 22); A.box(ctx, c, x + 2, y + 2, 20, 18); if (b.crop) A.box(ctx, '#7fa04a', x + 6, y + 14 - b.g * 9, 12, 2 + b.g * 9); ctx.globalAlpha = 1; } }

  /* ================= step ================= */
  function update(dt) {
    G.t += dt; const p = G.p;
    if (G.over) { G.endT -= dt; if (G.endT <= 0) { end(); return; } }
    if (G.over !== 'dead') updP(dt); if (G.over === 'dead' && G.p.drive) G.p.drive = false; if (G.m.world && !G.over) { if ((G.streamT = (G.streamT || 0) - dt) < 0) { G.streamT = 0.8; stream(); } if ((G.saveT -= dt) < 0) { G.saveT = 20; save(); } } fires(dt); home(dt);
    if (G.over !== 'won') for (const z of G.zs.slice()) { updZ(z, dt); offCar(z, z.k.r); }
    for (let i = 0; i < G.zs.length; i++) for (let j = i + 1; j < G.zs.length; j++) { const a = G.zs[i], b = G.zs[j], dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy), r = a.k.r + b.k.r + 2; if (d < r && d > 0.01) { const f = (r - d) * 0.25 / d; push(a, -dx * f, -dy * f, 6); push(b, dx * f, dy * f, 6); } }
    let dng = 0; for (const z of G.zs) { const d = hyp(z.x - p.x, z.y - p.y); dng = Math.max(dng, clamp(1 - d / (z.st === 'chase' ? 300 : 130), 0, 1) * (z.st === 'chase' ? 1 : z.st === 'look' ? 0.75 : 0.5)); }
    G.danger += (dng - G.danger) * Math.min(1, dt * 4); Sfx.pulse(dt, G.over ? 0 : G.danger);
    for (let i = G.fx.length - 1; i >= 0; i--) {
      const f = G.fx[i]; f.t += dt;
      if (f.bottle) { const q = Math.min(1, f.t / f.dur); f.x = f.x0 + (f.x1 - f.x0) * q; f.y = f.y0 + (f.y1 - f.y0) * q; if (q >= 1) { if (f.hot) { G.fires.push({ x: f.x, y: f.y, t: 7, n: 0 }); play('bang', f.x, f.y); } play('glass', f.x, f.y); noise(f.x, f.y, 300 / G.D.sense, false); for (let j = 0; j < 9; j++) G.fx.push({ x: f.x, y: f.y, z: 3, vx: rand(-60, 60), vy: rand(-45, 45), vz: rand(20, 70), t: 0, c: '#7fb083', s: 1 }); G.fx.splice(i, 1); } }
      else if (f.surge) { if (f.t > 0.5) G.fx.splice(i, 1); } else if (f.wave) { if (f.t > 0.28) G.fx.splice(i, 1); } else if (f.slam) { if (f.t > 0.35) G.fx.splice(i, 1); }
      else { f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.vz -= 260 * dt; if (f.z <= 0 || f.t > 1.4) { if (!f.dry && G.m.g[Math.floor(f.y / T) * G.m.W + Math.floor(f.x / T)]) { G.fg.fillStyle = f.c; G.fg.fillRect(f.x | 0, f.y | 0, f.s + 1, f.s); G.floorDirty = true; } G.fx.splice(i, 1); } }
    }
    for (let i = G.falls.length - 1; i >= 0; i--) { const f = G.falls[i]; f.t += dt; if (f.t > 0.72) { if (W3) { A.splat(G.fg, f.x, f.y, 1.1, 0.9, G.m); G.floorDirty = true; G.falls.splice(i, 1); continue; } G.ground.each(f.x - 45, f.y - 60, 90, 90, g => A.frame(g, f.who, 'die', 5, f.dir, f.x, f.y)); G.fg.globalAlpha = 0.28; A.splat(G.fg, f.x, f.y - 2, 0.7, 0.8, G.m); G.fg.globalAlpha = 1; G.falls.splice(i, 1); } }
    for (const L of [G.nums, G.shots, G.rings]) for (let i = L.length - 1; i >= 0; i--) { L[i].t += dt; if (L[i].t > (L === G.nums ? 0.9 : L === G.shots ? L[i].volt ? 0.16 : 0.08 : 0.5)) L.splice(i, 1); }
    G.shake = Math.max(0, G.shake - dt * 14); G.flash = Math.max(0, G.flash - dt * 1.6); G.muzzle = (G.muzzle || 0) - dt;
    if (G.banner > 0) { G.banner -= dt; if (G.banner <= 0) $('#banner').style.opacity = 0; }
    {
      G.day = daylight(G.t); if (!G.over) calendar(dt); G.chirp = (G.chirp || 0) - dt; if (G.chirp < 0) { G.chirp = rand(0.5, 1.6); if (G.day < 0.45) Sfx.play('cricket'); }
      const in0 = (h => p.x > h.x * T && p.x < (h.x + h.w) * T && p.y > h.y * T && p.y < (h.y + h.h) * T - 4); for (const r of G.roofs) r.a = clamp(r.a + (in0(r.h) ? -dt : dt) * 4, 0, 1);
      if (!G.over) townLife(dt);
      if (G.power && !G.over) {
        const c = centre(G.m.truck); G.siren -= dt; if (G.siren < 0) { G.siren = 0.42; play('engine', c.x, c.y); }
        if (G.warm > 0) { G.warm -= dt; if (G.warm <= 0) { banner('Go!'); log('The engine is warm. Get in!', 'good'); } }
        G.wave -= dt; if (G.wave < 0) { G.wave = 4.5; if (G.zs.length < G.cap + 5) { const z = spawn(Math.random() < 0.3 ? 'runner' : 'walker', 14); if (z) { z.st = z.k.blind ? 'chase' : 'look'; z.sus = 20; z.last = { x: c.x, y: c.y + 30 }; } } }
      }
    }
    const look = p.hide ? 0 : p.drive ? 40 + Math.max(0, G.cur.v) * 0.35 : W3 ? 34 : 26; G.cam.x += (p.x + Math.cos(p.a) * look - G.cam.x) * Math.min(1, dt * 4); G.cam.y += (p.y - 8 + Math.sin(p.a) * look - G.cam.y) * Math.min(1, dt * 4);
    G.goalT -= dt; if (G.goalT < 0) { G.goalT = 0.25; goal(); }
    hud();
  }
  function say(n, s) { n.say = s; n.sayT = 3.4; }
  // When your partner speaks, the painted Corin says it: who is talking is never in doubt, even off the screen.
  const speaks = n => n.mate && Corin.ok && Corin.like(G.p.who); let faceT = 0;
  function voice(t) { const s = mate(), b = $('#talk'), on = !!s && mode === 'play' && s.sayT > 0 && speaks(s); if (b.hidden === on) b.hidden = !on; if (!on || t - faceT < 33) return; faceT = t; const x = $('#talk span'); if (x.textContent !== s.say) { x.textContent = s.say; $('#talk b').textContent = pal(); } b.style.opacity = Math.min(1, s.sayT * 3); Corin.bust($('#talk canvas'), t / 1000, s.sayT > 3.4 - Math.min(2.6, 0.5 + s.say.length * 0.055), MATE.hot.includes(s.say) ? -1 : MATE.up.includes(s.say) ? 1 : 0); }
  function poster(t) { if (t - faceT < 33) return; const a = !$('#menu').hidden, b = !$('#who').hidden; if (!a && !b) return; faceT = t; const c = $(a ? '#poster' : '#meFace'), on = Corin.like(who) && Corin.bust(c, t / 1000, false, 0); c.hidden = !on; }
  // Night brings a horde and then hunters, more of them each time. Dawn clears the stragglers and puts supplies back.
  function calendar(dt) {
    const p = G.p, c = G.t % DAY;
    if (!G.night && c > DUSK && c < DAWN) { G.night = true; G.hunt = 6; banner('Night ' + (G.nights + 1)); log(inCity() ? 'They hunt at night. Not in here: the gates hold.' : 'They hunt at night. Get inside and board the door.', inCity() ? 'good' : 'bad'); }
    if (G.night && !G.dark && G.m.world && G.nights + 1 >= G.off && c > DUSK + 14) blackout();
    if (G.night && !inCity() && c < DAWN && (G.hunt -= dt) < 0) { G.hunt = Math.max(4, 13 - G.nights * 2); if (G.zs.length < G.cap + 4 + G.nights * 3) { const z = spawn(Math.random() < 0.15 + G.nights * 0.07 ? 'runner' : G.nights && Math.random() < 0.05 + G.nights * 0.03 ? 'hulk' : 'walker', 14); if (z) { z.st = 'look'; z.sus = 25; z.wait = 0; z.last = { x: p.x, y: p.y }; } } }
    if (G.night && c >= DAWN) {
      G.night = false; G.nights++; spoil(); G.caught = {}; G.horde = 0; for (const z of G.zs.slice()) if (G.zs.length > G.base + G.nights && z.st !== 'chase' && hyp(z.x - p.x, z.y - p.y) > 330) G.zs.splice(G.zs.indexOf(z), 1);
      for (const k in G.left) G.left[k] = Math.min(Math.round(crowd(k) * 2.4), G.left[k] + Math.round(crowd(k) * 0.7)); if (G.m.world) { G.wx = Math.random() < 0.3 ? 'rain' : 'clear'; if (G.nights === 3) log('The taps have run dry. Ponds and bottles only now.', 'bad'); } for (const o of G.m.props) if (o.search && o.done && Math.random() < 0.5) o.done = false; let n = 3 + Math.round(G.m.houses.length / 2); while (n--) { const r = pickOf(G.m.rooms), q = wander({ x: r.cx * T + 12, y: r.cy * T + 12 }, 2); G.items.push({ type: pickOf(['food', 'food', 'water', 'water', 'wood', 'wood', 'bandage', 'rag', 'nails', 'nails', 'pills', 'scrap', 'potato', 'onion']), x: q.x, y: q.y }); }
      dropGear(1); relics(1); G.bought = {}; for (const q of G.camp) if (q.who === 'guardA') q.ammo = 10; banner('Day ' + (G.nights + 1)); log('You made it through the night. Time to look for supplies.', 'good'); save(); const k = 'wnights.' + level + '.' + diff; if (G.nights > store.get(k, 0)) store.set(k, G.nights);
    }
  }
  // One night the grid fails for good: no street lamps, no lit windows, and nothing keeps in the heat but what you fuel.
  function blackout() { G.dark = true; for (const h of G.m.houses) h.lit = 0; banner('The power is out'); log('Every light goes at once. Fridges are warming up. A generator would help.', 'bad'); Sfx.play('power'); }
  function spoil() {
    if (!G.dark) return; const p = G.p, cold = (x, y) => running(x, y, 170), rot = o => { let n = 0; for (const k of ['fish', 'grill', 'stew']) if (o[k]) { const q = Math.ceil(o[k] / 2); o[k] -= q; n += q; if (o !== p && !o[k]) delete o[k]; } return n; }; let n = cold(p.x, p.y) ? 0 : rot(p);
    for (const b of G.built) if (b.store && !cold(b.x * T + 12, b.y * T + 12)) n += rot(b.store); for (const c of autos()) if (!cold(c.x, c.y)) n += rot(c.store); if (n) log('Some of your eels and brew went bad overnight.', 'bad');
  }
  function townLife(dt) {
    const p = G.p, m = G.m, f = m.fire ? centre(m.fire) : { x: -1e4, y: -1e4 }, near = hyp(p.x - f.x, p.y - f.y);
    if (near < 75 && !p.hide && p.hp < 100 && !G.zs.some(z => z.st === 'chase')) { p.hp = Math.min(100, p.hp + dt * 3); if (!G.warmed) { G.warmed = true; log('Safe light and steady hands. Rest here to mend.', 'good'); } }
    for (const s of G.surv.slice()) updS(s, dt);
    for (const z of G.zs) { // the dead hunt the living, not only you
      if (z.stun > 0) continue; let b = null, bd = z.k.blind ? 50 : 110; for (const s of G.surv) { if (s.ride || s.hid || s.st === 'down' || s.st === 'off' || kin(s) && p.hide) continue; const d = hyp(s.x - z.x, s.y - z.y); if (kin(s) && p.crouch && d > 30) continue; if (d < bd && los(m, z.x, z.y, s.x, s.y)) { bd = d; b = s; } }
      if (!b) continue; const mine = z.st === 'chase' && hyp(p.x - z.x, p.y - z.y) < bd; if (mine) continue;
      if (bd < 24) { z.a = Math.atan2(b.y - z.y, b.x - z.x); z.nip = (z.nip || 0) - dt; if (z.nip <= 0 && z.cd <= 0) { z.nip = 1.2; z.hit = 0.3; play('swing', z.x, z.y); hurtS(b, z.k.dmg * G.D.dmg * (0.6 + grow() * 0.4), z.a); } } else if (z.st !== 'chase' && !z.horde) { if (z.st === 'patrol') z.path = null; z.st = 'look'; z.sus = 2.5; z.wait = 0; z.last = { x: b.x, y: b.y }; }
    }
    for (let i = G.turning.length - 1; i >= 0; i--) { const q = G.turning[i]; q.t -= dt; if (q.t < 0) { G.turning.splice(i, 1); const z = spawn('walker', 7); if (z) { z.x = q.x; z.y = q.y; z.wait = 2; } } }
    for (const h of m.houses) if (h.lit) for (const d of m.doors) if (d.x === h.doorAt.x && d.y === h.doorAt.y && !(d.board > 0)) d.hold = 9;
    folk(dt);
    for (const n of G.camp) {
      n.sayT -= dt; n.cool -= dt; n.next -= dt; let t = null, b = n.gate ? 235 : 150; if (!n.keeper) for (const z of G.zs) { const d = hyp(z.x - n.x, z.y - n.y); if (d < b && los(m, n.x, n.y, z.x, z.y)) { b = d; t = z; } }
      if (t && !G.alarm && !n.gate) { G.alarm = 14; say(n, pickOf(['On your feet! They found us!', 'Dead at the fire line!', 'Here they come!'])); }
      if (t && n.ammo > 0) { n.aim = Math.atan2(t.y - n.y, t.x - n.x); if (n.cool <= 0) { n.cool = n.gate ? 0.9 : 1.5; n.ammo--; play('shot', n.x, n.y); G.shots.push({ x: n.x, y: n.y, x2: t.x, y2: t.y, t: 0 }); hurtZ(t, n.gate ? 70 : 45, n.aim, false, n); if (!n.ammo) say(n, 'That was my last round!'); } }
      if (n.next < 0) { n.next = rand(9, 16); if (near < 170 && !t && !G.camp.some(q => q.sayT > 0)) say(n, pickOf(n.who === 'ferro' ? FERRO : n.gate ? SENTRY : n.keeper ? KEEPER : G.camp.lines)); }
    }
    if (G.alarm) G.alarm = Math.max(0, G.alarm - dt);
    // Every evening a whole crowd walks the main road from one end to the other.
    if (!G.horde && !inCity() && G.day < 0.28 && G.t % DAY < DAWN) {
      const px = p.x / T, py = p.y / T, rd = m.roads.filter(q => !Logic.safe(m, (q.x0 + q.x1) / 2, q.y) && px > q.x0 - 20 && px < q.x1 + 20).sort((a, b) => Math.abs(a.y - py) - Math.abs(b.y - py))[0] || m.roads[0], x0 = Math.round(Math.max(rd.x0, px - 42)), x1 = Math.round(Math.min(rd.x1, px + 42)), y = rd.y + 1, west = px > (x0 + x1) / 2;
      G.horde = 1; banner('A horde'); log('Dozens of feet on the road. Hide.', 'bad'); Sfx.play('roar');
      for (let i = 0; i < Math.min(16, 9 + G.nights * 2); i++) { const z = spawn('walker', 10); if (!z) continue; let gx = (west ? x0 : x1) + (west ? 1 : -1) * (i % 3), gy = y + (i * 2) % 4; if (!walk(m, gx, gy)) { gx += west ? 2 : -2; } z.x = gx * T + 12; z.y = gy * T + 12; z.wait = 0; z.horde = { x: (west ? x1 : x0) * T + 12, y: (y + i % 4) * T + 12 }; }
    }
    for (const z of G.zs.slice()) if (z.horde) { if (z.st === 'patrol') { z.goal = z.horde; z.wait = 0; } if (hyp(z.x - z.horde.x, z.y - z.horde.y) < 60 && !los(m, p.x, p.y, z.x, z.y)) G.zs.splice(G.zs.indexOf(z), 1); }
    if (G.sky === 'rain') { G.drip = (G.drip || 0) - dt; if (G.drip < 0) { G.drip = 0.5; Sfx.play('rain'); } G.bolt -= dt; G.boltT = (G.boltT === undefined ? 20 : G.boltT) - dt; if (G.boltT < 0) { G.boltT = rand(18, 40); if (!calm) G.bolt = 0.13; setTimeout(() => { if (mode === 'play') Sfx.play('thunder'); }, 700); } }
  }
  const WAY = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
  function goal() {
    const p = G.p; let t, s;
    if (G.found < G.L.need) { let b = 1e9; for (const o of G.items) if (o.type === 'part') { const d = hyp(o.x - p.x, o.y - p.y); if (d < b) { b = d; t = o; } } s = G.L.find + ' (' + G.found + ' of ' + G.L.need + ')'; }
    else if (!G.power && !G.car) { t = centre(G.m.truck); s = G.L.fix; } else if (G.car) { if (p.drive) { t = G.m.exits.map(e => ({ x: e.x * T + 12, y: e.y * T + 12 })).sort((a, b) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y))[0]; s = 'Drive out, or stay and survive'; } else { t = G.car; s = 'Your hauler: fuel ' + Math.round(G.car.fuel) + '%'; } } else { t = centre(G.m.truck); s = G.warm > 0 ? 'Survive while the engine warms: ' + Math.ceil(G.warm) : G.L.out; }
    const n = Math.round(hyp(t.x - p.x, t.y - p.y) / T), w = WAY[(Math.round(Math.atan2(t.y - p.y, t.x - p.x) / (TAU / 8)) + 8) % 8];
    $('#goal strong').textContent = s; $('#goal span').textContent = n < 3 ? 'Right here' : n + ' steps' + (W3 ? ' away' : ' ' + w); G.aimAt = t;
    const c = G.t % DAY, left = c < DUSK ? DUSK - c : c < DAWN ? DAWN - c : 0; $('#goal em').textContent = (c < DUSK ? 'Day ' + (G.nights + 1) + ', dark in ' : c < DAWN ? 'Night ' + (G.nights + 1) + ', dawn in ' : 'Dawn ') + (left ? clock(left) : '');
  }

  /* ================= drawing ================= */
  let camX = 0, camY = 0; const sx = x => x - camX, sy = y => y - camY;
  // The game is played lying down. A phone held upright gets the whole screen turned a quarter, so it only has to be tipped over.
  let turned = false; const lie = () => { turned = innerHeight > innerWidth && matchMedia('(pointer:coarse)').matches; document.body.classList.toggle('turned', turned); }, spot = e => turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
  function wideScreen() { if (!turned) return; const d = document.documentElement; if (d.requestFullscreen) d.requestFullscreen().then(() => screen.orientation.lock('landscape')).catch(() => {}); }
  function resize() {
    lie(); const q0 = $('#app'), r = { width: q0.clientWidth, height: q0.clientHeight }, s = Math.max(1, Math.min(r.width, r.height) / 250);
    VW = Math.max(200, Math.round(r.width / s)); VH = Math.max(200, Math.round(r.height / s));
    if (W3) { const q = Math.max(1, Math.min(r.width, r.height) / [440, 390, 330, 280, 230][slow.level]); VW = Math.round(r.width / q); VH = Math.round(r.height / q); let k = 1;
      // Smooth: labels keep their size, the picture under them is as sharp as the screen, up to what the phone keeps up with.
      if (WD.smooth) { const l = Math.min(r.width, r.height), b = l / 440; VW = Math.round(r.width / Math.max(1, b)); VH = Math.round(r.height / Math.max(1, b)); k = Math.max(1, Math.min(l * (window.devicePixelRatio || 1), [1080, 900, 720, 600, 480][slow.level]) / Math.min(VW, VH)); }
      WD.size(VW, VH, Math.round(VW * k), Math.round(VH * k)); view.width = Math.round(VW * k); view.height = Math.round(VH * k); dark.width = dark.height = 1; ctx.setTransform(view.width / VW, 0, 0, view.height / VH, 0, 0); ctx.imageSmoothingEnabled = false; return; }
    view.width = dark.width = VW; view.height = dark.height = VH; ctx.imageSmoothingEnabled = false;
  }
  const RAYS = 320, poly = new Float32Array(RAYS * 2);
  function scan() {
    const p = G.p, m = G.m, oy = p.y - 2, reach = Math.max(260, hyp(VW, VH) * 0.62), seen = G.seen, W = m.W;
    const lit = p.light && !p.hide ? T * 7.5 : 0;
    for (let i = 0; i < RAYS; i++) {
      const a = i / RAYS * TAU + 0.0007, inCone = Math.abs(angd(a, p.a)) < 0.62, lim = inCone ? Math.max(lit, T * 3.5) : T * 3.5;
      const t = ray(m, p.x, oy, a, reach, (x, y, d) => { if (x >= 0 && y >= 0 && x < W && y < m.H && (d < lim || G.power)) { const k = y * W + x; if (!seen[k]) { seen[k] = 1; G.fogI.data[k * 4 + 3] = 190; G.fogDirty = true; } } });
      const e = t < reach ? t + 19 : t; poly[i * 2] = p.x + Math.cos(a) * e; poly[i * 2 + 1] = oy + Math.sin(a) * e;
    }
    if (G.fogDirty !== false) { G.fogC[1].putImageData(G.fogI, 0, 0); G.fogDirty = false; }
  }
  function polyPath(g) { g.beginPath(); for (let i = 0; i < RAYS; i++) { const x = sx(poly[i * 2]), y = sy(poly[i * 2 + 1]); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); }
  function glow(g, x, y, r, a0, rgb) { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(' + rgb + ',' + a0 + ')'); q.addColorStop(0.55, 'rgba(' + rgb + ',' + a0 * 0.62 + ')'); q.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  function cone(g, x, y, a, half, r, a0, rgb) { const q = g.createRadialGradient(x, y, 4, x, y, r); q.addColorStop(0, 'rgba(' + rgb + ',' + a0 + ')'); q.addColorStop(0.6, 'rgba(' + rgb + ',' + a0 * 0.8 + ')'); q.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = q; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a - half, a + half); g.closePath(); g.fill(); }
  const shadow = (x, y, w) => { ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(sx(x), sy(y), w, w * 0.4, 0, 0, TAU); ctx.fill(); };
  function sunShadow(who, a, i, o) { if (G.day <= 0 || a === 'die' || G.m.gt[Math.floor(o.y / T) * G.m.W + Math.floor(o.x / T)] === 4) return; ctx.globalAlpha = 0.42 * Math.min(1, G.day * 1.6); A.frame(ctx, who, a, i, o.dir, sx(o.x), sy(o.y), false, true); ctx.globalAlpha = 1; }
  function drawZ(z) {
    let a = 'idle', i = Math.floor(G.t * 3 + z.ph) & 3; const moved = z.step !== z.was; z.was = z.step; z.mv = moved ? 0.12 : (z.mv || 0) - 1 / 60;
    if (z.hurt > 0) { a = 'hurt'; i = z.hurt > 0.14 ? 0 : 1; }
    else if (z.wind > 0) { a = 'bite'; i = Math.min(2, Math.floor((1 - z.wind / z.k.wind) * 3)); }
    else if (z.hit > 0) { a = 'bite'; i = z.hit > 0.14 ? 3 : 4; }
    else if (z.mv > 0) { a = 'walk'; i = Math.floor(z.step * (z.kind === 'butcher' ? 1.9 : z.kind === 'runner' ? 2 : 2.8)) & 7; }
    z.fr = a; z.fi = i; sunShadow(z.skin, a, i, z); shadow(z.x, z.y, z.kind === 'butcher' ? 15 : 9); A.frame(ctx, z.skin, a, i, z.dir, sx(z.x), sy(z.y)); if (z.flash > 0) { ctx.globalAlpha = 0.7; A.frame(ctx, z.skin, a, i, z.dir, sx(z.x), sy(z.y), true); ctx.globalAlpha = 1; }
  }
  function drawP(p) {
    let a = 'idle', i = Math.floor(G.t * 3) & 3;
    if (p.swing > -0.12 && p.swing < 0.2 && p.swung) { a = 'swing'; i = p.swing > 0.15 ? 0 : p.swing > 0.08 ? 1 : p.swing > 0 ? 2 : 3; } else if (p.aim > 0) { a = 'shoot'; i = p.aim > 0.26 ? 0 : 1; }
    else if (p.inv > 0.45) { a = 'hurt'; i = p.inv > 0.58 ? 0 : 1; } else if (p.busy) { a = 'use'; i = Math.floor(G.t * 8) & 3; }
    else if (p.crouch) { a = 'sneak'; i = p.moving ? Math.floor(p.step * 3.4) & 7 : 1; } else if (p.moving) { a = p.loud > 1 ? 'run' : 'walk'; i = Math.floor(p.step * (p.loud > 1 ? 1.9 : 2.8)) & 7; }
    sunShadow('player', a, i, p); shadow(p.x, p.y, 9); A.frame(ctx, 'player', a, i, p.dir, sx(p.x), sy(p.y));
  }
  /* ---------- the 3D town: World draws it, this lays the marks on top ---------- */
  const flakes = Array.from({ length: 150 }, () => [Math.random(), Math.random(), Math.random()]);
  let drawn = 0;
  function circle3(x, y, r) { ctx.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, q = WD.project(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.03); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } }
  const FONT = () => WD && WD.smooth ? 'Saira, sans-serif' : 'Jersey, monospace';
  function text3(s, x, y, c) { if (WD && WD.smooth) { ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,10,16,.8)'; ctx.strokeText(s, x, y); ctx.lineWidth = 1; ctx.fillStyle = c; ctx.fillText(s, x, y); return; } ctx.fillStyle = '#0a0809'; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) ctx.fillText(s, x + a, y + b); ctx.fillStyle = c; ctx.fillText(s, x, y); }
  function zig(a, b, s) { const n = 7, dx = b[0] - a[0], dy = b[1] - a[1], l = hyp(dx, dy) || 1; for (const [w, c] of [[3, 'rgba(70,190,255,.55)'], [1, '#f2ffff']]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); ctx.moveTo(a[0], a[1]); for (let i = 1; i < n; i++) { const k = Math.sin(s.ph * 7 + i * 5.1 + Math.floor(s.t * 40) * 2.3) * 6; ctx.lineTo(a[0] + dx * i / n - dy / l * k, a[1] + dy * i / n + dx / l * k); } ctx.lineTo(b[0], b[1]); ctx.stroke(); } ctx.lineWidth = 1; }
  function draw3() {
    const p = G.p, m = G.m, t = G.t, dt = clamp(t - drawn, 0, 0.1) || (mode === 'end' ? 0.016 : 0); drawn = t; scan3();
    const hz = (x, y) => m.gt[Math.floor(y / T) * m.W + Math.floor(x / T)] === 4, inP = hz(p.x, p.y);
    const heat = (p.up.eyes || 0) * 55 + gives('heat'); for (const z of G.zs) z.vis = los(m, p.x, p.y, z.x, z.y) || !inP && !hz(z.x, z.y) || heat > 0 && hyp(z.x - p.x, z.y - p.y) < heat + 30;
    WD.render(G, dt, calm ? 0 : G.shake); ctx.clearRect(0, 0, VW, VH); ctx.lineWidth = 1;
    for (const z of G.zs) if (z.kind === 'butcher' && z.wind > 0) { const q = 1 - z.wind / z.k.wind; ctx.fillStyle = 'rgba(200,25,35,.28)'; ctx.strokeStyle = '#ff4a50'; circle3(z.tx, z.ty, 36); ctx.fill(); ctx.stroke(); circle3(z.tx, z.ty, 36 * q); ctx.fill(); }
    for (const r of G.rings) { const q = r.t / 0.5; ctx.strokeStyle = 'rgba(240,232,210,' + 0.3 * (1 - q) + ')'; circle3(r.x, r.y, Math.min(r.r, 200) * q); ctx.stroke(); }
    for (const f of G.fx) if (f.slam) { const q = f.t / 0.35; ctx.strokeStyle = 'rgba(235,225,205,' + (1 - q) + ')'; circle3(f.x, f.y, 20 + q * 30); ctx.stroke(); }
    for (const f of G.fx) if (f.surge) { const q = f.t / 0.5; for (const [k, c] of [[1, '106,242,255'], [0.82, '255,88,216']]) { ctx.strokeStyle = 'rgba(' + c + ',' + (1 - q) + ')'; ctx.lineWidth = 3; circle3(f.x, f.y, 8 + f.surge * k * Math.sqrt(q)); ctx.stroke(); } ctx.lineWidth = 1; }
    for (const f of G.fx) if (f.wave) { const q = f.t / 0.28, d = 26 + (f.wave - 26) * q, arc = r => { ctx.beginPath(); for (let i = 0; i <= 10; i++) { const a = f.a + (i / 10 - 0.5) * 1.3, e = r - Math.pow((i / 5 - 1), 2) * 9, v = WD.project(f.x + Math.cos(a) * e, f.y + Math.sin(a) * e, 0.9); if (i) ctx.lineTo(v[0], v[1]); else ctx.moveTo(v[0], v[1]); } ctx.stroke(); }; for (const [w, c, o] of [[9, '60,190,255', 0.35], [5, '110,242,255', 0.7], [2, '240,255,255', 1]]) { ctx.lineWidth = w; ctx.strokeStyle = 'rgba(' + c + ',' + o * (1 - q * q) + ')'; arc(d); } ctx.lineWidth = 1; }
    if (p.over > 0 && !p.hide) { const n = calm ? 2 : 4; for (let i = 0; i < n; i++) { const s = Math.floor(t * 14) * 7 + i * 31, a = s * 2.4, b = a + 1.3, h = 0.3 + (s % 5) * 0.3, r = 11; zig(WD.project(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, h), WD.project(p.x + Math.cos(b) * r * 1.5, p.y + Math.sin(b) * r * 1.5, h + 0.5), { t: 0, x: s, y: i }); } }
    for (const s of G.shots) { if (s.volt) { zig(WD.project(s.x, s.y, 1.2), WD.project(s.x2, s.y2, 1.1), s); continue; } const a = WD.project(s.x, s.y + (s.y2 !== undefined ? 0 : 0), 1.3), b = WD.project(s.x2, s.y2, 1.1); ctx.strokeStyle = '#ffe9a0'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    if (!calm || G.sky !== 'rain') weather(t);
    for (const z of G.zs) if (z.vis) {
      const big = z.k.big, [x, y] = WD.project(z.x, z.y, big ? 2.85 : 2.05); if (x < -20 || y < -20 || x > VW + 20 || y > VH + 20) continue;
      if (z.hp < z.max) { const w = big ? 34 : 18; A.box(ctx, '#0a0809', x - w / 2 - 1, y + 2, w + 2, 4); A.box(ctx, '#ff3a6a', x - w / 2, y + 3, Math.max(1, w * z.hp / z.max), 2); }
      if (z.st === 'chase') { A.box(ctx, '#0a0809', x - 2, y - 10, 5, 10); A.box(ctx, '#ff3b30', x - 1, y - 9, 3, 5); A.box(ctx, '#ff3b30', x - 1, y - 3, 3, 2); }
      else if (z.see > 0.05 || z.st === 'look') { A.box(ctx, '#0a0809', x - 7, y - 4, 15, 4); A.box(ctx, '#f0cc4a', x - 6, y - 3, Math.max(1, 13 * Math.max(z.see, z.st === 'look' ? 0.12 : 0)), 2); }
    }
    if (mode !== 'menu') { ctx.font = '13px ' + FONT(); ctx.textAlign = 'center'; for (const s of G.surv) { const near = hyp(s.x - p.x, s.y - p.y) < 130; if (s.ride || kin(s) && s.hp >= 100 && s.st !== 'off' || s.st !== 'follow' && s.hp >= 100 && !near || s.sayT > 0) continue; if (!los(m, p.x, p.y, s.x, s.y)) continue; const [x, y] = WD.project(s.x, s.y, 2); text3(s.st === 'down' ? s.name + ' ' + Math.ceil(s.down) : s.name, x, y - 2, s.st === 'down' ? '#ff6a8a' : '#8fe8ee'); if (s.hp < 100) { A.box(ctx, '#0a0809', x - 10, y, 20, 4); A.box(ctx, '#8fbf6a', x - 9, y + 1, Math.max(1, 18 * s.hp / 100), 2); } } }
    if (p.sleep) { ctx.fillStyle = 'rgba(4,5,12,.72)'; ctx.fillRect(0, 0, VW, VH); ctx.font = '26px ' + FONT(); ctx.textAlign = 'center'; text3('Rebooting' + '.'.repeat(1 + Math.floor(t / 4) % 3), VW / 2, VH * 0.42, '#b9c8d6'); }
    if (p.hide) { const [x, y] = WD.project(p.x, p.y, 1.1), q = ctx.createRadialGradient(x, y, 40, x, y, Math.max(VW, VH) * 0.6); q.addColorStop(0, 'rgba(4,5,10,.12)'); q.addColorStop(0.45, 'rgba(4,5,10,.72)'); q.addColorStop(1, 'rgba(4,5,10,.9)'); ctx.fillStyle = q; ctx.fillRect(0, 0, VW, VH); }
    const [hx, hy] = WD.project(p.x, p.y, 2.05);
    if (p.busy && p.busy.kind === 'fish') line3(p, t); else if (p.busy) { const q = p.busy.t / p.busy.need; A.box(ctx, '#0a0809', hx - 17, hy - 6, 34, 6); A.box(ctx, '#d8a94a', hx - 16, hy - 5, 32 * q, 4); }
    ctx.font = '15px ' + FONT(); ctx.textAlign = 'center';
    for (const n of G.camp.concat(G.surv, G.folk || [])) if (n.sayT > 0 && !n.ride && !speaks(n) && mode !== 'menu' && (n.ammo !== undefined || los(m, p.x, p.y, n.x, n.y))) { const [x, y] = WD.project(n.x, n.y, n.sit ? 1.6 : 2.1); ctx.globalAlpha = Math.min(1, n.sayT * 2); text3(n.say, clamp(x, 90, VW - 90), y, '#f2cf7a'); ctx.globalAlpha = 1; }
    { const e = mate(); if (e && e.hid && mode !== 'menu') { const c = centre(e.hid), [x, y] = WD.project(c.x, c.y, 1.7); text3(e.name + ' hides here', clamp(x, 90, VW - 90), y, '#7fd8e0'); } }
    for (const n of G.nums) { const [x, y] = WD.project(n.x, n.y + 30, 1.8); ctx.globalAlpha = Math.min(1, (0.9 - n.t) * 3); text3(n.s, x, Math.round(y - n.t * 22), n.c); ctx.globalAlpha = 1; }
    const g = G.aimAt; if (g && !p.hide && hyp(g.x - p.x, g.y - p.y) > 80) { const a = WD.project(p.x, p.y, 0.05), d = hyp(g.x - p.x, g.y - p.y), b = WD.project(p.x + (g.x - p.x) / d * 46, p.y + (g.y - p.y) / d * 46, 0.05), an = Math.atan2(b[1] - a[1], b[0] - a[0]); ctx.save(); ctx.translate(b[0], b[1]); ctx.rotate(an); ctx.fillStyle = '#0a0809'; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-5, -6); ctx.lineTo(-5, 6); ctx.fill(); ctx.fillStyle = '#f0c050'; ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-3, -4); ctx.lineTo(-3, 4); ctx.fill(); ctx.restore(); }
    $('#hurt').style.opacity = Math.max(G.flash * 0.9, p.hp < 30 ? 0.35 + Math.sin(t * 4) * 0.1 : 0);
  }
  // The line runs from the rod to a float, which bobs, then goes under.
  function line3(p, t) { const b = p.busy, c = centre(b.o), a = Math.atan2(c.y - p.y, c.x - p.x), d = Math.min(64, hyp(c.x - p.x, c.y - p.y)), dip = b.on ? -0.08 + Math.sin(t * 30) * 0.05 : Math.sin(t * 2.4) * 0.025, A0 = WD.project(p.x + Math.cos(a) * 24, p.y + Math.sin(a) * 24, 1.75), B0 = WD.project(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 0.12 + dip); { const H = WD.project(p.x + Math.cos(a) * 7, p.y + Math.sin(a) * 7, 1.08); ctx.strokeStyle = '#8a6238'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(H[0], H[1]); ctx.lineTo(A0[0], A0[1]); ctx.stroke(); ctx.lineWidth = 1; } ctx.strokeStyle = 'rgba(232,236,230,.75)'; ctx.beginPath(); ctx.moveTo(A0[0], A0[1]); ctx.quadraticCurveTo((A0[0] + B0[0]) / 2, Math.max(A0[1], B0[1]) - 4, B0[0], B0[1]); ctx.stroke(); A.box(ctx, '#0a0809', B0[0] - 2, B0[1] - 3, 5, 6); A.box(ctx, '#e0483a', B0[0] - 1, B0[1] - 2, 3, 2); if (!b.on) A.box(ctx, '#f2ead8', B0[0] - 1, B0[1], 3, 2); if (b.on) { ctx.strokeStyle = '#dfeef0'; circle3(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 7 + Math.sin(t * 20) * 3); ctx.stroke(); } }
  function scan3() { if (G.seenAll) return; G.seenAll = true; G.seen.fill(1); }
  // What hangs in the air of each district when it is dry: embers, mast lights, fireflies and pollen, wisps off the water.
  const AIR = {
    town(t) { for (let i = 0; i < 34; i++) { const [a, b, c] = flakes[i], hot = i % 3 === 0, y = hot ? ((b + 2 - t * 0.05 * (1 + c)) % 1 + 1) % 1 * VH : ((b + Math.sin(t * 0.7 + c * 9) * 0.02) % 1) * VH, x = ((a + t * 0.05 * (1 + c)) % 1) * VW; ctx.fillStyle = hot ? ['#ff9a3c', '#ffc860'][i % 2] : '#c08a5c'; ctx.globalAlpha = hot ? 0.45 + 0.4 * Math.sin(t * 6 + i) : 0.28; ctx.fillRect(x | 0, y | 0, hot ? 1 : 2, 1); } },
    woods(t) { for (let i = 0; i < 22; i++) { const [a, b, c] = flakes[i], y = ((b + Math.sin(t * 0.3 + c * 9) * 0.03 + 1) % 1) * VH, x = ((a + t * 0.012 * (1 + c)) % 1) * VW; ctx.fillStyle = i % 5 ? '#8fa0ff' : '#ff5a6a'; ctx.globalAlpha = i % 5 ? 0.3 : Math.sin(t * 2.4 + i) > 0.4 ? 0.8 : 0.08; ctx.fillRect(x | 0, y | 0, 1, 1); } },
    farm(t) { for (let i = 0; i < 40; i++) { const [a, b, c] = flakes[i], fly = i % 2, x = ((a + Math.sin(t * 0.5 + c * 12) * 0.03 + (fly ? 0 : t * 0.02) + 1) % 1) * VW, y = ((b + Math.cos(t * 0.6 + a * 12) * 0.03 + 1) % 1) * VH; ctx.fillStyle = fly ? '#d4ff6a' : '#a8d890'; ctx.globalAlpha = fly ? clamp(Math.sin(t * 1.8 + c * 20), 0, 1) * (1 - G.day * 0.7) : 0.15 + G.day * 0.35; ctx.fillRect(x | 0, y | 0, fly ? 2 : 1, fly ? 2 : 1); } },
    lake(t) { ctx.fillStyle = '#a8f0ea'; for (let i = 0; i < 16; i++) { const [a, b, c] = flakes[i], w = 50 + c * 90, x = ((a + t * 0.014 * (0.5 + c)) % 1) * (VW + 2 * w) - w, y = b * VH; ctx.globalAlpha = 0.05; ctx.fillRect(x - w / 2 | 0, y | 0, w, 4); ctx.fillRect(x - w / 3 | 0, y - 2 | 0, w * 0.66, 8); } for (let i = 20; i < 34; i++) { const [a, b, c] = flakes[i]; ctx.globalAlpha = 0.5 * clamp(Math.sin(t * 2 + c * 20), 0, 1); ctx.fillRect(a * VW | 0, ((b + 2 - t * 0.02) % 1) * VH | 0, 1, 1); } },
  };
  function weather(t) {
    if (G.m.gt[Math.floor(G.p.y / T) * G.m.W + Math.floor(G.p.x / T)] === 4 && G.sky !== 'clear') ctx.globalAlpha = 0.35;
    if (G.sky === 'rain') { ctx.strokeStyle = 'rgba(190,210,235,.34)'; ctx.beginPath(); for (const [a, b, c] of flakes) { const y = ((b + t * (1.7 + c)) % 1) * (VH + 30) - 20, x = ((a + 1 - t * 0.12) % 1) * (VW + 60); ctx.moveTo(x | 0, y | 0); ctx.lineTo((x - 3 - c * 2) | 0, (y + 9 + c * 8) | 0); } ctx.stroke(); }
    else if (G.sky === 'snow') { ctx.fillStyle = '#f4f7ff'; for (const [a, b, c] of flakes) { const y = ((b + t * (0.06 + c * 0.1)) % 1) * VH, x = ((a + Math.sin(t * 0.6 + c * 9) * 0.02 + t * 0.02) % 1) * VW; ctx.fillRect(x | 0, y | 0, c > 0.6 ? 2 : 1, c > 0.6 ? 2 : 1); } }
    else if (G.sky === 'sleet') for (const [a, b, c] of flakes) { const y = ((b + t * (0.1 + c * 0.16)) % 1) * VH, x = ((a + 2 - t * (0.05 + c * 0.03) + Math.sin(t * 0.9 + c * 9) * 0.015) % 1) * VW; ctx.fillStyle = a < 0.12 ? '#ff9ae4' : a > 0.88 ? '#9af4ff' : '#e9e2f8'; ctx.fillRect(x | 0, y | 0, c > 0.7 ? 2 : 1, c > 0.7 ? 2 : 1); }
    else if (!calm && G.m.world && AIR[G.zone]) AIR[G.zone](t);
    else if (!calm) for (let i = 0; i < 16; i++) { const [a, b, c] = flakes[i], y = ((b + t * 0.05 * (1 + c)) % 1) * VH, x = ((a + 2 - t * 0.03 + Math.sin(t * 1.4 + c * 9) * 0.02) % 1) * VW; ctx.fillStyle = ['#c9822e', '#a8571c', '#d8a440'][i % 3]; ctx.globalAlpha = 0.25 + G.day * 0.6; ctx.fillRect(x | 0, y | 0, Math.sin(t * 5 + i) > 0 ? 3 : 2, 2); }
    ctx.globalAlpha = 1;
  }
  function draw() {
    if (W3) { draw3(); return; }
    const p = G.p, m = G.m, shx = G.shake ? rand(-G.shake, G.shake) * 0.5 : 0, shy = G.shake ? rand(-G.shake, G.shake) * 0.5 : 0;
    if (mode === 'menu') { camX = Math.round(G.cam.x - VW / 2); camY = Math.round(G.cam.y - VH / 2); } else {
    camX = Math.round(clamp(G.cam.x - VW / 2, Math.min(0, (m.W * T - VW) / 2), Math.max((m.W * T - VW) / 2, m.W * T - VW)) + shx); camY = Math.round(clamp(G.cam.y - VH / 2, Math.min(0, (m.H * T - VH) / 2), Math.max((m.H * T - VH) / 2, m.H * T - VH)) + shy); }
    scan();
    ctx.fillStyle = '#050507'; ctx.fillRect(0, 0, VW, VH); G.ground.near(camX + VW / 2, camY + VH / 2, Math.max(VW, VH) / 48 + 6, 0); G.ground.work(4); G.ground.blit(ctx, camX, camY, VW, VH);
    if (G.day > 0) { ctx.globalAlpha = 0.46 * Math.min(1, G.day * 1.6); G.ground.blit(ctx, camX, camY, VW, VH, true); ctx.globalAlpha = 1; }

    for (const z of G.zs) if (z.kind === 'butcher' && z.wind > 0) { const q = 1 - z.wind / z.k.wind; ctx.fillStyle = 'rgba(190,25,35,.28)'; ctx.strokeStyle = '#e0323c'; ctx.beginPath(); ctx.ellipse(sx(z.tx), sy(z.ty), 38, 29, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(sx(z.tx), sy(z.ty), 38 * q, 29 * q, 0, 0, TAU); ctx.fill(); }
    for (const r of G.rings) { const q = r.t / 0.5; ctx.strokeStyle = 'rgba(217,210,189,' + 0.16 * (1 - q) + ')'; ctx.beginPath(); ctx.ellipse(sx(r.x), sy(r.y), Math.min(r.r, 200) * q, Math.min(r.r, 200) * q * 0.8, 0, 0, TAU); ctx.stroke(); }

    const L = [], on = (x, y, w, h) => x + w > camX && y + h > camY && x < camX + VW && y < camY + VH;
    for (const r of G.roofs) if (r.a > 0 && on(r.h.x * T - 8, r.h.y * T - 20, r.c.width, r.c.height)) L.push([(r.h.y + r.h.h) * T - 1, 7, r]);
    if (m.tall) for (let y = Math.max(0, Math.floor(camY / T)); y <= Math.min(m.H - 1, Math.floor((camY + VH) / T) + 1); y++) for (let x = Math.max(0, Math.floor(camX / T) - 1); x <= Math.min(m.W - 1, Math.floor((camX + VW) / T)); x++) if (m.tall[y * m.W + x]) L.push([(y + 1) * T - 3, 6, x, y]);
    for (const o of m.props) if (on(o.x * T - 34, o.y * T - 90, o.w * T + 68, o.h * T + 90)) L.push([(o.y + o.h) * T - 3, 0, o]);
    for (const d of m.doors) if (on(d.x * T, d.y * T, T, T)) L.push([d.vert ? d.y * T + 6 : (d.y + 1) * T - 4, 3, d]);
    for (const o of G.items) if (on(o.x - 12, o.y - 12, 24, 24)) L.push([o.y - 4, 1, o]);
    for (const z of G.zs) if (on(z.x - 24, z.y - 50, 48, 60)) { z.vis = los(m, p.x, p.y, z.x, z.y); if (z.vis) L.push([z.y, 2, z]); } else z.vis = false;
    if (!p.hide && !p.drive && G.over !== 'dead') L.push([p.y, 4, p]); for (const c of autos()) L.push([c.y + 14, 8, c]); for (const f of G.fires) L.push([f.y, 9, f]);
    for (const f of G.falls) L.push([f.y, 5, f]);
    L.sort((a, b) => a[0] - b[0]);
    for (const [key, t, o, gy] of L) {
      if (t === 6) { const near = hyp(p.x - o * T - 12, p.y - gy * T - 12) < 20 && p.moving, f = near ? (Math.floor(G.t * 9) % 3) : Math.round(1 + Math.sin(G.t * 1.4 + o * 0.6 + gy * 0.35)), s = A.props.grass[(o * 7 + gy * 3) & 3]; ctx.drawImage(s, f * 32, 0, 32, 30, sx(o * T) - 4, sy((gy + 1) * T) - 28, 32, 30); continue; }
      if (t === 8) { const q = A.props.mycar[0]; ctx.save(); ctx.translate(Math.round(sx(o.x)), Math.round(sy(o.y))); if (Math.cos(o.a) < 0) ctx.scale(-1, 1); ctx.drawImage(q, -q.width / 2, 22 - q.height); ctx.restore(); continue; }
      if (t === 9) { for (let i = 0; i < 5; i++) { const q = A.props.fire[(Math.floor(G.t * 8) + i) & 3]; ctx.drawImage(q, Math.round(sx(o.x) + Math.cos(i * 1.7) * (i && 20)) - q.width / 2, Math.round(sy(o.y) + Math.sin(i * 1.7) * (i && 14)) - q.height + 6); } continue; }
      if (t === 7) { ctx.globalAlpha = o.a; ctx.drawImage(o.c, sx(o.h.x * T) - 8, sy(o.h.y * T) - 20); ctx.globalAlpha = 1; continue; }
      if (t === 0) {
        const V = A.props[o.type]; if (!V) { A.box(ctx, '#7f857f', sx(o.x * T) + 6, sy(o.y * T) + 4, 12, 18); continue; } const s = o.type === 'fire' ? V[Math.floor(G.t * 8) & 3] : V[o.id % V.length], hide = o.type === 'tree' && p.y < key && p.y > key - 96 && Math.abs(p.x - o.x * T - 12) < 40, wob = o === m.truck && G.power && !calm ? Math.floor(G.t * 20) % 2 : 0;
        if (hide) ctx.globalAlpha = 0.45; ctx.drawImage(s, Math.round(sx((o.x + o.w / 2) * T) - s.width / 2), sy((o.y + o.h) * T) - s.height + wob); ctx.globalAlpha = 1; continue;
      }
      if (t === 1) { const s = A.icons[o.part || o.type], b = Math.round(Math.sin(G.t * 3 + o.x) * 1.5); ctx.drawImage(s, Math.round(sx(o.x) - 8), Math.round(sy(o.y) - 10 + b)); }
      else if (t === 2) { o.dir = dirOf(o.a); drawZ(o); }
      else if (t === 3) drawDoor(o);
      else if (t === 5) { shadow(o.x, o.y, 11); A.frame(ctx, o.who, 'die', Math.min(5, Math.floor(o.t / 0.11)), o.dir, sx(o.x), sy(o.y)); }
      else {
        p.dir = dirOf(p.a); if (p.inv > 0 && p.inv < 0.45 && (G.t * 16 | 0) % 2) continue;
        drawP(p);
        weapon(p);
      }
    }
    for (const f of G.fx) {
      if (f.bottle) { const q = f.t / f.dur; ctx.save(); ctx.translate(sx(f.x), sy(f.y) - 12 - Math.sin(q * Math.PI) * 26); ctx.rotate(f.t * 14); ctx.drawImage(A.icons.bottle, -8, -8); ctx.restore(); }
      else if (f.surge) { const q = f.t / 0.5; ctx.strokeStyle = 'rgba(106,242,255,' + (1 - q) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx(f.x), sy(f.y), 8 + f.surge * Math.sqrt(q), 6 + f.surge * 0.75 * Math.sqrt(q), 0, 0, TAU); ctx.stroke(); ctx.lineWidth = 1; }
      else if (f.slam) { const q = f.t / 0.35; ctx.strokeStyle = 'rgba(235,225,205,' + (1 - q) + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(sx(f.x), sy(f.y), 20 + q * 30, 15 + q * 22, 0, 0, TAU); ctx.stroke(); ctx.lineWidth = 1; }
      else A.box(ctx, f.c, sx(f.x) | 0, sy(f.y - f.z) | 0, f.s, f.s);
    }
    lights();
    for (const s of G.shots) { ctx.strokeStyle = '#ffe9a0'; ctx.beginPath(); ctx.moveTo(sx(s.x), sy(s.y)); ctx.lineTo(sx(s.x2), sy(s.y2)); ctx.stroke(); }
    for (const z of G.zs) if (z.vis) {
      // Eyes catch the light: the warning you get before the torch reaches them.
      if (!z.k.blind && z.dir !== 1 && (z.fr === 'walk' || z.fr === 'idle')) { const big = z.kind === 'butcher', h = big ? 45 : 28, c = z.st === 'chase' ? '#ff3b30' : '#e6c34a', s = big ? 2 : 1, x = Math.round(sx(z.x)), y = Math.round(sy(z.y)) - h; if (z.dir === 0) { A.box(ctx, c, x - (big ? 3 : 2), y, s, s); A.box(ctx, c, x + (big ? 3 : 2), y, s, s); } else { const e = big ? 7 : z.kind === 'runner' ? 8 : 5; A.box(ctx, c, x + (z.dir === 2 ? e : -e), y, s, s); } }
      if (z.hp < z.k.hp) { const w = z.kind === 'butcher' ? 34 : 18, x = Math.round(sx(z.x) - w / 2), y = Math.round(sy(z.y)) - (z.kind === 'butcher' ? 60 : 38); A.box(ctx, '#0a0809', x - 1, y - 1, w + 2, 4); A.box(ctx, '#b81c28', x, y, Math.max(1, w * z.hp / z.k.hp), 2); }
      const y = Math.round(sy(z.y)) - (z.kind === 'butcher' ? 72 : 50), x = Math.round(sx(z.x));
      if (z.st === 'chase') { A.box(ctx, '#0a0809', x - 2, y - 1, 5, 10); A.box(ctx, '#ff3b30', x - 1, y, 3, 5); A.box(ctx, '#ff3b30', x - 1, y + 6, 3, 2); }
      else if (z.see > 0.05 || z.st === 'look') { A.box(ctx, '#0a0809', x - 7, y + 3, 15, 4); A.box(ctx, '#e6c34a', x - 6, y + 4, Math.max(1, 13 * Math.max(z.see, z.st === 'look' ? 0.12 : 0)), 2); }
    }
    if (p.hide) hideView();
    flatHome(); if (p.busy && p.busy.kind !== 'fish') { const q = p.busy.t / p.busy.need, x = Math.round(sx(p.x)) - 16, y = Math.round(sy(p.y)) - 38; A.box(ctx, '#0a0809', x - 1, y - 1, 34, 6); A.box(ctx, '#d8a94a', x, y, 32 * q, 4); }
    ctx.font = '12px Jersey, monospace'; ctx.textAlign = 'center';
    for (const n of G.nums) { ctx.globalAlpha = Math.min(1, (0.9 - n.t) * 3); const x = Math.round(sx(n.x)), y = Math.round(sy(n.y) - n.t * 20); ctx.fillStyle = '#000'; ctx.fillText(n.s, x + 1, y + 1); ctx.fillStyle = n.c; ctx.fillText(n.s, x, y); ctx.globalAlpha = 1; }
    const t = G.aimAt; if (t && !p.hide && hyp(t.x - p.x, t.y - p.y) > 70) { const a = Math.atan2(t.y - p.y, t.x - p.x), x = sx(p.x) + Math.cos(a) * 46, y = sy(p.y) - 10 + Math.sin(a) * 40; ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(a); ctx.globalAlpha = 0.55; A.box(ctx, '#d8a94a', -3, -1, 5, 2); A.box(ctx, '#d8a94a', 0, -3, 2, 6); A.box(ctx, '#d8a94a', 2, -2, 2, 4); A.box(ctx, '#d8a94a', 4, -1, 2, 2); ctx.restore(); }
    $('#hurt').style.opacity = Math.max(G.flash * 0.9, p.hp < 30 ? 0.35 + Math.sin(G.t * 4) * 0.1 : 0);
  }
  // The blade trail. The arm and pipe themselves are part of the rig.
  function weapon(p) {
    if (p.swing <= 0 || p.swing > 0.15) return;
    const q = 1 - p.swing / 0.15, x = Math.round(sx(p.x)), y = Math.round(sy(p.y)) - 14; ctx.lineWidth = 1;
    for (let r = 0; r < 6; r++) { ctx.strokeStyle = 'rgba(246,236,212,' + (0.9 - q * 0.8) * (r < 3 ? 1 : 0.45) + ')'; ctx.beginPath(); ctx.arc(x, y, 27 - r, p.swa - 1 + q * 0.9 + r * 0.06, p.swa - 0.6 + q * 1.8 - r * 0.1); ctx.stroke(); }
  }
  function drawDoor(d) {
    const x = sx(d.x * T), y = sy(d.y * T), o = d.open;
    if (!d.vert) { A.box(ctx, '#23211d', x, y, 2, 24); A.box(ctx, '#23211d', x + 22, y, 2, 24); A.box(ctx, '#2d2a26', x, y, 24, 3); const w = Math.round(20 * (1 - o * 0.85)); A.box(ctx, '#3f2d1f', x + 2, y + 3, w, 20); if (w > 6) { A.box(ctx, '#5e4630', x + 3, y + 4, w - 2, 18); A.box(ctx, '#1d2a2c', x + 6, y + 6, Math.max(0, w - 11), 6); A.box(ctx, '#4a686c', x + 6, y + 6, Math.max(0, w - 15), 2); A.box(ctx, '#c9b458', x + w - 2, y + 14, 2, 2); } }
    else { const h = Math.round(24 * (1 - o * 0.85)); A.box(ctx, '#0b0a0c', x + 8, y - 12, 8, h + 12); A.box(ctx, '#5e4630', x + 9, y - 11, 6, h); A.box(ctx, '#3f2d1f', x + 9, y - 11 + h, 6, 11); if (h > 12) A.box(ctx, '#c9b458', x + 13, y + h - 6, 2, 2); }
    if (d.board > 0) for (let i = 0; i < 1 + d.board / 34; i++) d.vert ? A.box(ctx, i % 2 ? '#9a7446' : '#b08850', x + 6, y - 8 + i * 9, 12, 5) : A.box(ctx, i % 2 ? '#9a7446' : '#b08850', x - 2, y + 3 + i * 6, 28, 4);
  }
  function lights() {
    const p = G.p, m = G.m, night = 1 - G.day, px = sx(p.x), py = sy(p.y) - 10, fl = calm ? 1 : 0.95 + Math.random() * 0.05, amb = 0.03 + night * night * 0.84, out = 0.17, torch = p.light && !p.hide;
    dg.globalCompositeOperation = 'copy'; dg.fillStyle = 'rgba(7,9,24,' + Math.min(0.97, amb + out) + ')'; dg.fillRect(0, 0, VW, VH); dg.globalCompositeOperation = 'destination-out';
    dg.save(); polyPath(dg); dg.clip(); dg.fillStyle = 'rgba(0,0,0,' + out / (amb + out) + ')'; dg.fillRect(0, 0, VW, VH); glow(dg, px, py, 88, 0.75, '0,0,0');
    if (torch) { cone(dg, px, py, p.a, 0.62, 205, 0.5 * fl, '0,0,0'); cone(dg, px, py, p.a, 0.46, 225, 0.95 * fl, '0,0,0'); }
    if (G.muzzle > 0) glow(dg, px, py, 230, 1, '0,0,0'); dg.restore();
    const lit = []; if (night > 0.3) for (const l of m.lamps) { if (l.ph > 6.8 || (l.gen ? l.gen.fuel <= 0 : G.dark)) continue; const x = sx(l.x * T + 12), y = sy(l.y * T + 10); if (x < -130 || y < -130 || x > VW + 130 || y > VH + 130) continue; const f = (!calm && l.ph > 4.5 && Math.sin(G.t * 23 + l.ph) > 0.7 ? 0.2 : 0.9) * clamp((night - 0.3) * 4, 0, 1); lit.push([x, y, 105, f, '255,206,130', l]); }
    if (m.fire) lit.push([sx(m.fire.x * T + 12), sy(m.fire.y * T + 12), 130 + Math.sin(G.t * 9) * 4, 0.95, '255,130,50']);
    for (const [x, y, r, f] of lit) glow(dg, x, y, r, f, '0,0,0');
    const car = G.power ? [sx((m.truck.x + 3) * T), sy((m.truck.y + 1.5) * T)] : null; if (car) cone(dg, car[0], car[1], 0.05, 0.4, 230, 0.95, '0,0,0');
    ctx.drawImage(dark, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = 'rgba(255,158,62,' + 0.3 * Math.min(1, G.day * 1.5) * (0.6 + night * 0.9) + ')'; ctx.fillRect(0, 0, VW, VH); if (night > 0.4) { ctx.fillStyle = 'rgba(36,58,150,' + (night - 0.4) * 0.4 + ')'; ctx.fillRect(0, 0, VW, VH); }
    ctx.globalCompositeOperation = 'lighter'; for (const [x, y, r, f, c, l] of lit) { glow(ctx, x, y, r, f * 0.26 * Math.max(0.25, night), c); if (l) glow(ctx, x, y - 62, 16, 0.8 * f, c); } if (car) cone(ctx, car[0], car[1], 0.05, 0.4, 230, 0.25, '255,232,170');
    polyPath(ctx); ctx.clip(); if (torch && night > 0.15) { ctx.globalCompositeOperation = 'overlay'; cone(ctx, px, py, p.a, 0.5, 220, 0.35 * night, '255,214,140'); ctx.globalCompositeOperation = 'lighter'; cone(ctx, px, py, p.a, 0.46, 205, 0.09 * night, '255,220,150'); }
    for (const o of G.items) if (o.type === 'part') { ctx.globalCompositeOperation = 'lighter'; glow(ctx, sx(o.x), sy(o.y), 26, 0.3 + Math.sin(G.t * 4) * 0.1, '230,170,60'); }
    ctx.restore();
  }
  function hideView() {
    ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fillRect(0, 0, VW, VH);
    if (G.p.hide.hide === 'bush') return;
    if (G.p.hide.hide === 'locker') { ctx.fillStyle = '#030303'; for (let y = 0; y < VH; y += 30) ctx.fillRect(0, y, VW, 11); }
    else { ctx.fillStyle = '#030303'; ctx.fillRect(0, 0, VW, VH * 0.2); ctx.fillRect(0, VH * 0.86, VW, VH); }
  }

  /* ================= HUD ================= */
  // Every small picture goes through here, so a change of look can draw them all again.
  function paint(c, id) { const s = WD && WD.smooth && A.smooth[id], k = id + !!s; if (c.dataset.k === k) return c; c.dataset.k = k; c.dataset.i = id; const q = s || A.icons[id]; if (!q) { c.width = c.height = 16; return c; } const n = s ? q.width : q.width > 20 ? 32 : q.width > 16 ? 18 : 16; c.width = c.height = n; c.getContext('2d').drawImage(q, (n - q.width) >> 1, (n - q.height) >> 1); return c; }
  const btn = {}; document.querySelectorAll('#bar button').forEach(b => { const a = b.dataset.a, ic = { melee: 'fists', shoot: 'pistol', throw: 'bottle', heal: 'bandage', crouch: 'crouch', light: 'torch', eat: 'food', drink: 'water', board: 'wood' }[a], c = paint(document.createElement('canvas'), ic); b.appendChild(c); const n = document.createElement('b'), k = document.createElement('u'); k.textContent = { melee: 'J', shoot: '1', throw: '2', heal: '3', crouch: 'C', light: 'F', eat: '4', drink: '5', board: 'B' }[a]; b.append(n, k); b.setAttribute('aria-label', { melee: 'Attack', shoot: 'Shoot pistol', throw: 'Throw flask', heal: 'Use repair kit', crouch: 'Crouch', light: 'Torch', eat: 'Use power cell', drink: 'Use coolant', board: 'Build, or board up a door' }[a]); btn[a] = { b, n }; });
function partIcons() { const f = $('#parts'); f.textContent = ''; for (const k of G.L.icons) { f.appendChild(paint(document.createElement('canvas'), k)); } }
  paint($('#bOver canvas'), 'edge');
  paint($('#bSurge canvas'), 'surge');
  let hudKey = '';
  function hud() {
    const p = G.p, t = p.busy ? p.busy.kind === 'fish' ? { label: p.busy.on ? 'Pull!' : 'Reel in', icon: 'rod' } : null : target(), eats = READY.reduce((n, k) => n + p[k], 0), key = [p.credits, p.rank, p.heat | 0, Math.ceil(p.over), Math.ceil(p.surge), G.danger > 0.4, mate() && mate().st, eats, p.pondw, G.plan, t && t.icon, t && t.off, p.hp | 0, p.st | 0, G.found, p.ammo, p.bottle, p.bandage, p.food, p.water, p.wood, p.fed | 0, p.wet | 0, p.crouch, p.light, p.wear.hand, p.cond[p.wear.hand] | 0, p.bleed > 0, p.sick | 0, p.rest < 25, p.cold, p.drive && G.cur.fuel | 0, p.drive && G.cur.hp | 0, Object.keys(LIMB).map(k => Math.ceil(sore(k) * 4)), G.dark, t && t.label, !!p.hide, p.tired].join(); if (key === hudKey) return; hudKey = key;
    $('.hp i').style.width = p.hp + '%'; $('.hp b').textContent = 'Hull ' + Math.ceil(p.hp);
    { const M = []; if (p.drive) M.push([G.cur.hp < 35, spec(G.cur).name.replace(/^./, c => c.toUpperCase()) + ' ' + Math.ceil(G.cur.hp) + '%']); for (const k in LIMB) if (sore(k) > 0.12) M.push([sore(k) > 0.5, LIMB[k][0] + ' hurt']); if (p.bleed > 0) M.push([1, 'Leaking']); if (p.sick > 0) M.push([p.sick >= 50, p.sick >= 50 ? 'Bad virus' : 'Virus']); if (p.rest < 25) M.push([p.rest < 8, 'Needs a reboot']); if (p.cold) M.push([0, 'Cold']); const w = GEAR[p.wear.hand]; if (w.wear && p.cond[p.wear.hand] <= 20) M.push([0, 'Weapon worn']); const e = $('#moods'); e.textContent = ''; for (const [bad, x] of M) { const q = document.createElement('span'); q.textContent = x; if (bad) q.className = 'bad'; e.appendChild(q); } } $('.st i').style.width = (p.drive ? G.cur.fuel : p.st) + '%'; $('.st b').textContent = p.drive ? 'Fuel ' + Math.ceil(G.cur.fuel) : p.hide ? 'Quiet ' + Math.ceil(p.st) : 'Boost ' + Math.ceil(p.st);
    for (const [c, v, n] of [['.fd', p.fed, 'Power'], ['.wt', p.wet, 'Cool']]) { $(c + ' i').style.width = v + '%'; $(c + ' b').textContent = n + ' ' + Math.ceil(v); $(c).classList.toggle('low', v < 25); }
    [...$('#parts').children].forEach((c, i) => c.classList.toggle('on', G.have.includes(G.L.icons[i])));
    { const b = $('#bOver'); b.hidden = !p.rank; b.classList.toggle('on', p.heat >= 100 || p.over > 0); b.style.setProperty('--h', (p.over > 0 ? p.over / overT() * 100 : p.heat | 0) + '%'); b.querySelector('b').textContent = p.over > 0 ? Math.ceil(p.over) : ''; }
    $('#cash').textContent = p.credits + ' cr'; $('#parts').title = ''; { const s = mate(), b = $('#bSurge'), w = Math.ceil(p.surge); b.hidden = !s; b.classList.toggle('off', w > 0 || !!s && s.st === 'down'); b.classList.toggle('on', w < 1 && !!s && s.st !== 'down' && G.danger > 0.4); b.querySelector('b').textContent = w || ''; }
    btn.shoot.n.textContent = p.ammo; btn.throw.n.textContent = p.bottle; btn.heal.n.textContent = p.bandage; btn.eat.n.textContent = eats; btn.drink.n.textContent = p.water + p.pondw; btn.board.n.textContent = p.wood;
    btn.shoot.b.classList.toggle('off', !p.ammo); btn.throw.b.classList.toggle('off', !p.bottle); btn.heal.b.classList.toggle('off', !p.bandage || p.hp >= 100 && !p.bleed && !worst()); btn.eat.b.classList.toggle('off', !eats || p.fed > 92); btn.drink.b.classList.toggle('off', !p.water && !p.pondw || p.wet > 92); btn.board.b.classList.toggle('on', !!G.plan);
    btn.crouch.b.classList.toggle('on', p.crouch); btn.light.b.classList.toggle('on', p.light); 
    paint(btn.melee.b.querySelector('canvas'), p.hide ? 'breath' : p.wear.hand); btn.melee.b.setAttribute('aria-label', p.hide ? 'Go quiet' : 'Attack'); btn.melee.b.querySelector('u').textContent = p.hide ? 'Q' : 'J'; btn.melee.b.classList.toggle('on', !!p.hide && !p.tired); { const w = p.cond[p.wear.hand], f = p.wear.hand === 'fists' || w === undefined ? 100 : w; btn.melee.b.style.setProperty('--w', f + '%'); btn.melee.b.classList.toggle('low', f <= 20); btn.melee.b.classList.toggle('off', !p.hide && p.st < GEAR[p.wear.hand].st); }
    const b = $('#bAct'); b.style.display = t ? 'flex' : 'none'; if (t) { b.querySelector('span').textContent = t.label; paint(b.querySelector('canvas'), t.icon); b.style.opacity = t.off ? 0.6 : 1; }
  }
  function setHud(on) { $('#hud').hidden = !on; hudKey = ''; }

  /* ================= screens ================= */
  function show(id) { for (const s of ['menu', 'who', 'how', 'pause', 'bag', 'end']) $('#' + s).hidden = s !== id; if (id) { const b = $('#' + id + ' .big'); if (b && !touch) b.focus(); } }
  const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  function menu() { mode = 'menu'; setHud(false); $('#hurt').style.opacity = 0; show('menu'); drawMenuUi(); attract(); }
  const bestKey = () => 'wbest.' + level + '.' + diff, nightsSaid = n => n + (n === 1 ? ' night' : ' nights');
  function drawMenuUi() {
    $('#lead').textContent = 'One city and no borders. You start as scrap in the Rust District, with one friend.'; $('#bPlay').textContent = 'New robot'; $('#bPlay').disabled = false; const o = saved(), c = $('#bCont'); c.hidden = !o; c.disabled = false; if (o) c.textContent = 'Continue: day ' + (o.g.nights + 1) + ', ' + LV[o.g.zone].name;
    const d = $('#diffs'); d.textContent = ''; for (const k in DIFF) { const b = document.createElement('button'); b.textContent = DIFF[k].name; b.className = k === diff ? 'on' : ''; b.setAttribute('aria-pressed', k === diff); b.onclick = () => { diff = k; store.set('diff', k); drawMenuUi(); }; d.appendChild(b); }
    const t = store.get(bestKey(), 0); $('#best').textContent = { quiet: 'Fewer dead, softer bites. ', hunted: 'They hear well and hit hard. ', rotten: 'Three bullets. Good luck. ' }[diff] + (store.get('wnights.' + level + '.' + diff, 0) ? 'Longest stay: ' + nightsSaid(store.get('wnights.' + level + '.' + diff, 0)) + '. ' : '') + (t ? 'Fastest escape: ' + clock(t) + '.' : 'No one has escaped yet.');
    for (const b of ['#bLook', '#bLook2']) { $(b).textContent = 'Graphics: ' + (WD && WD.full ? 'full' : 'lite'); $(b).hidden = !WD; }
    for (const b of ['#bStyle', '#bStyle2']) { $(b).textContent = 'Look: ' + (WD && WD.smooth ? 'smooth' : 'pixel'); $(b).hidden = !WD; }
    for (const b of ['#bMute', '#bMute2']) $(b).textContent = 'Sound: ' + (muted ? 'off' : 'on');
  }
  // The menu shows a live, harmless scene from a random map.
  function attract() { const k = diff; diff = 'quiet'; const keep = mode; newGame((Math.random() * 1e6) | 0, true); diff = k; mode = keep; tipTimers.forEach(clearTimeout); $('#banner').style.opacity = 0; $('#log').textContent = ''; G.p.x = G.m.fire.x * T + 50; G.p.y = G.m.fire.y * T + 34; G.day = W3 ? 0.3 : 0.45; setHud(false); show('menu'); if (W3) { partner(); const s = mate(), q = G.p; s.x = q.x + 30; s.y = q.y + 6; s.a = Math.PI * 0.6; } for (let i = 0; i < 4; i++) { const w = wander({ x: G.p.x, y: G.p.y }, 5); G.zs.push(Object.assign(spawn('walker', 7) || {}, {})); const z = G.zs.pop(); z.x = w.x; z.y = w.y; } }
  function end() {
    const won = G.over === 'won'; mode = 'end'; setHud(false); tipTimers.forEach(clearTimeout); store.set('runs', store.get('runs', 0) + 1);
    const k = bestKey(), old = store.get(k, 0), rec = won && (!old || G.t < old); if (rec) store.set(k, Math.round(G.t));
    $('#endT').textContent = won ? 'You got out' : 'Scrapped'; $('#endP').textContent = won ? (rec ? 'A new best escape.' : G.L.won) : Bot.title(G.p.up) + '. ' + G.why + '.';
    const s = [['Time', clock(G.t)], ['Nights survived', G.nights], ['Parts', G.found + ' of ' + G.L.need], ['Robot', Bot.title(G.p.up)], ['Credits', G.p.credits], ['Put down', G.kills], ['Times hidden', G.hides], ['Survivors saved', G.saved]], dl = $('#endS'); dl.textContent = ''; for (const [a, b] of s) { const x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = a; y.textContent = b; dl.append(x, y); }
    $('#bAgain').textContent = won ? 'Go back in' : 'Try again'; show('end');
  }
  // The ground as both maps draw it: streets, houses, walls and water.
  function terrain(g, m, s) {
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { const i = y * m.W + x; if (m.gt[i] !== 4) { A.box(g, m.g[i] === 0 ? '#0b111a' : ['#1e3a3c', '#4c6078', '#263546', '#33413f'][m.gt[i]], x * s, y * s, s, s); if (m.block[i]) A.box(g, '#2c4a50', x * s + 1, y * s + 1, s - 2, s - 2); continue; } A.box(g, m.g[i] === 0 ? '#5fe9f2' : m.g[i] === 2 ? '#ff58d8' : '#173a52', x * s, y * s, s, s); if (m.block[i]) A.box(g, '#2f5f7c', x * s + 1, y * s + 1, s - 2, s - 2); }
    for (const q of m.fence || []) A.box(g, Logic.THEME[q.zone].neon[0], q.x * s, q.y * s, s, s); for (const q of m.ponds) A.box(g, '#3f78d8', q.x * s, q.y * s, q.w * s, q.h * s);
  }
  // The small round map: what is near, turned the way you see it. It shows the dead only if you can see them or they are after you.
  const MR = 27; let plan = null, miniT = 0;
  function mini() {
    const m = G.m, p = G.p, c = $('#mini canvas'), g = c.getContext('2d'), N = c.width, fine = WD && WD.smooth, u = N / 120, h = N / 2, k = h / MR, S0 = fine ? 6 : 3, co = Math.cos(yaw), si = Math.sin(yaw);
    if (!plan || plan.m !== m) { const q = A.cv(m.W * S0, m.H * S0)[0]; terrain(q.getContext('2d'), m, S0); plan = { m, q }; }
    const at = (x, y) => { const a = (x - p.x) / T * k, b = (y - p.y) / T * k; return [h + a * co - b * si, h + a * si + b * co]; }, dot = (x, y, col, r, edge) => { r *= u; let [a, b] = at(x, y); const d = hyp(a - h, b - h), R = h - r - 3; if (d > R) { if (!edge) return false; a = h + (a - h) / d * R; b = h + (b - h) / d * R; } if (fine) { for (const [c, e] of [['rgba(5,8,13,.85)', 1.2 * u], [col, 0.2 * u]]) { g.fillStyle = c; g.beginPath(); g.arc(a, b, r + e, 0, TAU); g.fill(); } return true; } A.box(g, '#05080d', Math.round(a - r) - 1, Math.round(b - r) - 1, r * 2 + 2, r * 2 + 2); A.box(g, col, Math.round(a - r), Math.round(b - r), r * 2, r * 2); return true; };
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0b111a'; g.fillRect(0, 0, N, N); g.imageSmoothingEnabled = !!fine; g.translate(h, h); g.rotate(yaw); g.scale(k / S0, k / S0); g.drawImage(plan.q, -p.x / T * S0, -p.y / T * S0); g.setTransform(1, 0, 0, 1, 0, 0);
    let n = 0; for (const b of G.built) dot(b.x * T + 12, b.y * T + 12, '#b08850', 1); for (const f of m.fires || [m.fire]) if (f) dot(f.x * T + 12, f.y * T + 12, '#ff9a3a', 2); for (const q of m.stalls || []) dot((q.x + 1.5) * T, (q.y + 0.5) * T, '#f0cf6a', 2);
    for (const q of G.camp) dot(q.x, q.y, q.who === 'ferro' ? '#6af2ff' : '#8ef0a0', q.who === 'ferro' ? 2 : 1); for (const q of G.folk || []) dot(q.x, q.y, '#8ef0a0', 1); for (const q of G.surv) if (!q.ride) dot(q.x, q.y, kin(q) ? '#6af2ff' : '#8ef0a0', 2);
    for (const q of G.items) if (hyp(q.x - p.x, q.y - p.y) < 9 * T && los(m, p.x, p.y, q.x, q.y)) dot(q.x, q.y, '#ffffff', 1);
    { const t = carAt(); if (!p.drive) dot(t.x, t.y, '#d8403a', 3, true); } if (G.aimAt) dot(G.aimAt.x, G.aimAt.y, '#ffe27a', 2, true);
    for (const z of G.zs) if ((z.vis || z.st === 'chase') && dot(z.x, z.y, z.st === 'chase' ? '#ff3a4a' : '#ff8a5a', z.k.big ? 3 : 2)) n++;
    g.translate(h, h); g.scale(u, u); g.rotate(p.a + yaw); g.fillStyle = '#05080d'; g.beginPath(); g.moveTo(8, 0); g.lineTo(-6, 6); g.lineTo(-3, 0); g.lineTo(-6, -6); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, 4); g.lineTo(-2, 0); g.lineTo(-4, -4); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0); return n;
  }
  function pause() {
    if (mode !== 'play' || G.over) return; mode = 'pause'; letGo(); Sfx.suspend(); show('pause');
    const m = G.m, c = $('#map'), s = m.world ? 4 : 6; save(); c.width = m.W * s; c.height = m.H * s; const g = c.getContext('2d'); A.box(g, '#121b28', 0, 0, c.width, c.height);
    terrain(g, m, s); for (const q of G.built) A.box(g, /wall|gate/.test(q.kind) ? '#3a2a1a' : '#6f8f44', q.x * s, q.y * s, s, s); for (const f of m.fires || [m.fire]) A.box(g, '#c8702a', f.x * s - 2, f.y * s - 2, s + 4, s + 4); for (const q of m.stalls || []) { A.box(g, '#000', q.x * s - 3, q.y * s - 3, 20, 14); A.box(g, '#f0cf6a', q.x * s - 1, q.y * s - 1, 16, 10); } for (const c of G.lot) if (c.runs) A.box(g, '#4f6a8a', c.x / T * s - 7, c.y / T * s - 5, 14, 10); { const t = carAt(); A.box(g, '#b3262b', t.x / T * s - 9, t.y / T * s - 6, 18, 12); }
    for (const f of G.camp) if (f.who === 'ferro') { A.box(g, '#000', f.x / T * s - 6, f.y / T * s - 6, 12, 12); A.box(g, '#6af2ff', f.x / T * s - 4, f.y / T * s - 4, 8, 8); }
    const x = G.p.x / T * s, y = G.p.y / T * s; A.box(g, '#000', x - 5, y - 5, 10, 10); A.box(g, '#fff', x - 3, y - 3, 6, 6);
    if (yaw) { const src = A.cv(c.width, c.height)[0], co = Math.cos(yaw), si = Math.sin(yaw), w = c.width, h = c.height; src.getContext('2d').drawImage(c, 0, 0); c.width = Math.ceil(w * co + h * si); c.height = Math.ceil(w * si + h * co); g.imageSmoothingEnabled = WD.smooth; g.translate(c.width / 2, c.height / 2); g.rotate(yaw); g.drawImage(src, -w / 2, -h / 2); } if (m.world) { g.setTransform(1, 0, 0, 1, 0, 0); const co = Math.cos(yaw), si = Math.sin(yaw), w = m.W * s / 2, h = m.H * s / 2; g.font = '38px ' + FONT(); g.textAlign = 'center'; g.lineWidth = 7; g.strokeStyle = 'rgba(12,11,10,.85)'; for (const z of m.zones) { const a = (z.x + z.w / 2) * s - w, b = (z.y + z.h / 2) * s - h, X = c.width / 2 + a * co - b * si, Y = c.height / 2 + a * si + b * co; g.strokeText(LV[z.kind].name, X, Y); g.fillStyle = z.kind === G.zone ? '#f0c050' : '#efe6cc'; g.fillText(LV[z.kind].name, X, Y); } } c.style.background = yaw ? 'none' : ''; c.style.borderColor = yaw ? 'transparent' : ''; $('#mapKey').textContent = 'White: you. Red: the hauler. Dark blue: cars you fixed. Orange: fires. Blue: water. Brown and green: what you built.' + (m.world ? ' One hauler part lies in each of four places.' : ' Supplies and parts are inside the houses.');
  }
  /* ---------- the bag: time stops while you look through it ---------- */
  let held = null, tab = 'bag', chest = null, bootT = 0;
  const WHERE = { bag: '#tabBag', up: '#tabUp', make: '#tabMake', build: '#tabBuild', you: '#tabYou', mate: '#tabMate' };
  const pic = id => paint(document.createElement('canvas'), id);
  function openBag(to, box) { if (mode !== 'play' || G.over || G.p.hide || to && G.p.drive) return; mode = 'bag'; letGo(); stopPlan(); held = null; tab = to || 'bag'; chest = box || null; G.p.sleep = false; save(); drawBag(); show('bag'); }
  function shutBag() { if (mode !== 'bag') return; mode = 'play'; show(null); last = 0; hudKey = ''; hud(); }
  function drawBag() {
    const p = G.p, tile = (id, name, sub, key) => { const b = document.createElement('button'), t = document.createElement('span'); if (id) b.appendChild(pic(id)); t.textContent = name; b.appendChild(t); b.title = name; if (sub) { const n = document.createElement('b'); n.textContent = sub; b.appendChild(n); } const on = held && held.key === key; b.className = (on ? 'on ' : '') + (id ? '' : 'none'); b.setAttribute('aria-pressed', !!on); return b; };
    const e = mate(), inv = tab === 'bag', box = tab === 'box' || tab === 'mate' && !!e; if (tab === 'mate') chest = e; $('#tabMate').hidden = !e; $('#tabMate').textContent = pal(); $('#bag').className = 'screen' + (inv ? ' inv' : box ? ' box' : ''); if (!inv && use3d && WD) draw();
    for (const k in WHERE) { $(WHERE[k]).className = k === tab ? 'on' : ''; $(WHERE[k]).setAttribute('aria-pressed', k === tab); } $('#self').hidden = $('#pock').hidden = $('#pockN').hidden = $('#packN').hidden = !inv; $('#carry').hidden = $('#bagSay').hidden = !inv && !box; $('#store').hidden = !box; $('#sheet').hidden = inv || box; $('#bagAll').hidden = $('#bagSort').hidden = !inv; $('#stuff').textContent = $('#pock').textContent = $('#worn').textContent = $('#limbs').textContent = '';
    if (box) { boxes(tile); return; } if (!inv) { $('#bagGo').hidden = $('#bagDrop').hidden = true; sheet(); return; }
    // How worn a thing is shows as a bar up its left side.
    const worn = (b, id) => { const c = p.cond[id]; if (c !== undefined) { b.style.setProperty('--c', Math.ceil(c) + '%'); b.classList.add('wears'); if (c < 25) b.classList.add('low'); } return b; }, pick = (b, h) => { b.onclick = () => { held = held && held.key === h.key ? null : h; drawBag(); }; return b; };
    const L = $('#stuff'), K = $('#pock'), blank = E => { const d = document.createElement('div'); d.className = 'cell'; E.appendChild(d); }, free = Math.max(0, room() - used());
    $('#bagN').textContent = p.credits + ' credits'; $('#packN').textContent = 'Backpack ' + used() + ' of ' + room();
    for (const k in STUFF) if (p[k]) (SMALL[k] ? K : L).appendChild(pick(tile(k, STUFF[k][0], p[k] > 1 ? String(p[k]) : '', k), { key: k, k }));
    p.gear.forEach((id, i) => L.appendChild(worn(pick(tile(id, GEAR[id].name, '', 'g' + i), { key: 'g' + i, id, i }), id)));
    while (K.children.length < 5 || K.children.length % 5) blank(K); for (let i = 0; i < free; i++) blank(L); // every empty square is room for one more thing
    // You, and everything fitted to you. Tap a slot with a fitting thing in hand and it goes on.
    const slot = (E, s, label, none) => { const id = p.wear[s], b = worn(tile(id, id ? GEAR[id].name : label, '', 'w' + s), id), fits = held && held.i !== undefined && GEAR[held.id].slot === s; if (!id) { const t = document.createElement('em'); t.textContent = none; b.appendChild(t); } if (fits) { b.classList.add('fits'); b.classList.remove('none'); } if (fits) b.onclick = () => $('#bagGo').click(); else if (id) pick(b, { key: 'w' + s, id, slot: s }); else b.disabled = true; E.appendChild(b); };
    for (const s of ['hand', 'head', 'body', 'feet', 'back']) slot($('#worn'), s, SLOTS[s] + ', nothing', SLOTS[s]); for (const s in PSLOT) slot($('#limbs'), s, Bot.PLAIN[s], PSLOT[s].replace('Robot ', '').replace(/^./, c => c.toUpperCase()));
    { const q = tile('bandage', 'Use a repair kit', String(p.bandage), 'quick'); q.classList.add('quick'); q.disabled = !p.bandage || p.hp >= 100 && !p.bleed && !worst(); q.onclick = () => { shutBag(); fire('heal'); }; $('#limbs').appendChild(q); }
    $('#selfMark').textContent = ['I', 'II', 'III', 'IV', 'V'][Bot.mark(p.up)]; $('#selfName').textContent = Bot.title(p.up); $('#selfHp').style.width = clamp(p.hp, 0, 100) + '%'; $('#selfHpN').textContent = 'Hull ' + Math.ceil(p.hp); $('#selfPw').textContent = 'Power ' + Math.ceil(p.fed); $('#selfCl').textContent = 'Cool ' + Math.ceil(p.wet);
    { const S = $('#selfStat'), h = GEAR[p.wear.hand || 'fists'], pc = n => Math.round(n * 100) + '%'; S.textContent = ''; for (const [a, b] of [['Hit', Math.round((h.dmg[0] + h.dmg[1]) / 2 * hitting())], ['Swings', (1 / h.cd).toFixed(1) + '/s'], ['Speed', pc((1 + (p.up.legs || 0) * 0.06) * (1 + gives('speed')))], ['Guard', pc(1 - shield())], ['Shots', p.ammo]]) { const d = document.createElement('span'), n = document.createElement('b'); d.textContent = a; n.textContent = b; d.appendChild(n); S.appendChild(d); } }
    const h = held, say = $('#bagSay'), go = $('#bagGo'), drop = $('#bagDrop'), all = $('#bagAll'); go.hidden = drop.hidden = false; go.disabled = drop.disabled = all.disabled = true; go.textContent = 'Use'; drop.textContent = 'Drop'; $('#bagSort').disabled = p.gear.length < 2; all.onclick = null;
    if (!h) { say.textContent = 'Tap a thing to see what it does.'; return; }
    if (h.k) { const q = STUFF[h.k]; say.textContent = q[0] + '. ' + q[1]; drop.disabled = false; all.disabled = p[h.k] < 2; if (q[2]) { go.textContent = q[3]; go.disabled = { eat: p.fed > 92, drink: p.wet > 92, heal: p.hp >= 100 && !p.bleed && !worst(), pills: !p.sick, burn: false }[q[2]]; go.onclick = () => { shutBag(); if (q[2] === 'eat') eat(h.k); else if (q[2] === 'drink') drink(h.k); else fire(q[2]); }; } drop.onclick = () => { p[h.k]--; leave(h.k); if (!p[h.k]) held = null; drawBag(); }; all.onclick = () => { while (p[h.k]) { p[h.k]--; leave(h.k); } held = null; drawBag(); }; return; }
    const g = GEAR[h.id]; say.textContent = g.name + '. ' + g.say + (p.cond[h.id] === undefined ? '' : ' ' + Math.ceil(p.cond[h.id]) + '% left.');
    if (h.slot === 'hand') { go.textContent = 'Hold'; return; }
    if (h.slot) { go.disabled = false; go.textContent = 'Take off'; go.onclick = () => { if (used() >= room() - (h.id === 'hiker' ? 10 : g.room || 0)) { say.textContent = 'No room in the bag for it. Drop something first.'; return; } p.wear[h.slot] = undefined; p.gear.push(h.id); held = null; Sfx.play('locker'); drawBag(); }; return; }
    drop.disabled = false; go.disabled = false; go.textContent = g.slot === 'hand' ? 'Hold' : isPart(h.id) ? 'Fit' : 'Wear'; go.onclick = () => { const old = p.wear[g.slot]; p.gear.splice(h.i, 1); if (old && old !== 'fists') p.gear.push(old); p.wear[g.slot] = h.id; held = null; Sfx.play('locker'); drawBag(); };
    drop.onclick = () => { p.gear.splice(h.i, 1); leave('gear', h.id); held = null; drawBag(); };
  }
  $('#bagSort').onclick = () => { const o = ['hand', 'head', 'body', 'feet', 'back'].concat(Object.keys(PSLOT)), n = id => o.indexOf(GEAR[id].slot) * 10 - (GEAR[id].tier || 0); G.p.gear.sort((a, b) => n(a) - n(b) || GEAR[a].name.localeCompare(GEAR[b].name)); held = null; Sfx.play('pick'); drawBag(); };
  $('#selfSkill').onclick = () => { tab = 'you'; held = null; drawBag(); };
  const many = (n, k) => n + ' ' + (k === 'nails' && n === 1 ? 'bolt' : k === 'wood' && n > 1 ? 'panels' : k === 'chip' && n > 1 ? 'chips' : STUFF[k][0].toLowerCase());
  // The other two pages: what you can make, and the state you are in.
  function sheet() {
    const p = G.p, L = $('#sheet'); L.textContent = ''; const row = (a, b, c) => { const d = document.createElement(c ? 'button' : 'div'), x = document.createElement('strong'), y = document.createElement('span'); x.textContent = a; y.textContent = b; d.append(x, y); if (c) d.onclick = c; L.appendChild(d); return d; };
    if (tab === 'up') { robotPage(row); return; } if (tab === 'trade') { tradePage(row); return; } if (tab === 'ferro') { ferroPage(row); return; }
    if (tab === 'build') {
      $('#bagN').textContent = 'You carry ' + p.wood + (p.wood === 1 ? ' panel, ' : ' panels, ') + many(p.nails, 'nails') + ', ' + p.rag + ' wire.'; for (const k in BUILD) { const q = BUILD[k], b = row(q.name, Object.keys(q.need).map(n => many(q.need[n], n)).join(', ') + '. ' + q.say, () => { shutBag(); startPlan(k); }); b.disabled = !afford(k); b.prepend(pic(k)); }
      const b = row('Take apart', 'Gives back half of what it took.', () => { shutBag(); startPlan('undo'); }); b.disabled = !G.built.length; b.prepend(pic('undo')); return;
    }
    if (tab === 'make' || tab === 'cook') { const hot = byFire(); $('#bagN').textContent = tab === 'cook' ? 'What the fire can do for you.' : 'Making takes a moment and some noise.'; for (const q of tab === 'cook' ? COOK : MAKE.concat(COOK)) { const need = Object.keys(q.need).map(k => (GEAR[k] ? '1 ' + GEAR[k].name.toLowerCase() : many(q.need[k], k)) + ' (' + (GEAR[k] ? +(wears(k) || p.gear.includes(k)) : p[k]) + ')').join(', ') + (q.fire && !hot ? ', and a fire' : ''), b = row(q.name || (GEAR[q.id] ? GEAR[q.id].name : STUFF[q.id][0]), need + '. ' + q.say, () => { shutBag(); make(q); }); b.disabled = !canMake(q); if (q.id !== 'mendw') b.prepend(pic(q.id)); else b.prepend(pic('scrap')); } return; }
    $('#bagN').textContent = 'Skills grow as you use them.'; for (const k in SKILL) { const d = row(SKILL[k][0] + ' ' + lvl(k), SKILL[k][1]), i = document.createElement('i'), n = lvl(k); i.style.width = (n > 4 ? 100 : (p.xp[k] - 10 * n * n) / (10 * (2 * n + 1)) * 100) + '%'; d.appendChild(i); }
    row('Memory ' + Math.ceil(p.rest) + '%', p.rest < 25 ? 'You need a reboot. Use a bed in any house.' : 'Reboot in a bed when it drops below 70.'); row(p.sick ? 'Virus ' + Math.ceil(p.sick) + '%' : 'No virus', p.sick ? 'At 100% it destroys you. Antivirus brings it down.' : 'Some bites carry one.'); for (const k in LIMB) { const w = p.hurt[k]; if (w) { const d = row(LIMB[k][0] + (w.wrap ? ', patched' : ', not patched'), LIMB[k][1] + (w.wrap ? ' Mending.' : ' A repair kit makes it mend three times as fast.')), i = document.createElement('i'); i.className = 'bad'; i.style.width = w.v + '%'; d.appendChild(i); } } { const w = p.who; row(w.name + ', ' + JOB[w.job].name.toLowerCase(), w.traits.map(k => TRAIT[k].name).join(', ') || 'The robot has no special strengths or faults.'); } row(p.bleed > 0 ? 'Leaking' : 'No leaks', p.bleed > 0 ? 'A repair kit stops it at once.' : 'Bites and blows can open one.');
  }
  const wallet = () => { const p = G.p; return p.credits + ' credits, ' + p.scrap + ' scrap, ' + p.chip + (p.chip === 1 ? ' chip, ' : ' chips, ') + p.core + (p.core === 1 ? ' core.' : ' cores.'); };
  const title = (L, t) => { const h = document.createElement('h3'); h.textContent = t; L.appendChild(h); };
  // The machine itself: which head, body, arms and feet it has on, what is spare, and the six things that can be upgraded.
  function robotPage(row) {
    const p = G.p, L = $('#sheet'), say = t => { $('#bagN').textContent = t; }, n = Bot.next(p.up); say(Bot.title(p.up) + '. ' + (n ? n + (n === 1 ? ' upgrade' : ' upgrades') + ' to the next mark. ' : '') + wallet());
    const again = at => { const y = L.scrollTop; drawBag(); draw(); L.scrollTop = at === undefined ? y : at; };
    title(L, 'Parts it wears. Found ' + p.seen.length + ' of ' + Object.keys(Bot.PART).length); for (const k in PSLOT) { const id = p.wear[k], b = row(id ? GEAR[id].name : Bot.PLAIN[k], id ? GEAR[id].say + ' Tap to take it off.' : 'Find a better one in the ruins, or buy one.', () => { if (used() >= room() - (GEAR[id].room || 0)) { say('No room in the pack for it.'); return; } p.wear[k] = undefined; p.gear.push(id); Sfx.play('locker'); again(); }); b.disabled = !id; b.classList.toggle('on', !!id); b.prepend(pic(id || { mHead: 'scope', mBody: 'tank', mArms: 'fists', mLegs: 'tread' }[k])); }
    const spare = p.gear.map((id, i) => [id, i]).filter(q => isPart(q[0])); if (spare.length) title(L, 'Spare parts'); for (const [id, i] of spare) { const d = document.createElement('div'), g = GEAR[id]; d.className = 'pair'; const a = row(g.name, RARE[g.tier] + '. ' + PSLOT[g.slot].replace('Robot ', '').replace(/^./, c => c.toUpperCase()) + '. ' + g.say + ' Tap to fit it.', () => { swapPart(i); again(); }), b = document.createElement('button'); a.prepend(pic(id)); b.className = 'small'; b.textContent = 'Break up'; b.onclick = () => { breakUp(i); again(); }; d.append(a, b); L.appendChild(d); }
    title(L, 'Upgrades'); for (const k in Bot.MODS) { const q = Bot.MODS[k], v = p.up[k] || 0, c = Bot.cost(v), b = row(q.name + ' ' + v + ' of ' + Bot.MAX, (c ? 'Needs ' + c.scrap + ' scrap, ' + c.chip + (c.chip > 1 ? ' chips' : ' chip') + (c.core ? ', ' + c.core + (c.core > 1 ? ' cores' : ' core') : '') + '. ' : 'Finished. ') + q.say.join(' '), () => { shutBag(); fit(k); }); b.disabled = !canFit(k); const i = document.createElement('i'); i.style.width = v / Bot.MAX * 100 + '%'; b.appendChild(i); b.prepend(pic({ core: 'core', plate: 'tank', arms: 'fists', legs: 'spring', eyes: 'scope', link: 'surge' }[k])); }
  }
  function ferroPage(row) {
    const p = G.p, L = $('#sheet'); $('#bagN').textContent = p.rank < RANKS.length ? 'Ferro: Earn the rank and I teach you the trick that goes with it.' : 'Ferro: Nothing left to teach you. Go and frighten something.'; title(L, 'Ranks');
    RANKS.forEach((q, i) => { const now = i === p.rank, done = i < p.rank, b = row(q.name + (done ? ', earned' : now ? ', ' + Math.min(q.n, q.got()) + ' of ' + q.n : ''), (done ? '' : q.ask + ' ') + 'You get: ' + q.say, () => { if (rankUp()) drawBag(); }); b.disabled = !(now && rankReady()); if (now && rankReady()) b.classList.add('on'); b.prepend(pic(i === 0 ? 'edge' : i === 1 ? 'pistol' : i === 2 ? 'core' : i === 3 ? 'surge' : 'credit')); });
  }
  function tradePage(row) {
    const p = G.p, L = $('#sheet'), w = Bot.WANT[G.zone], say = t => { $('#bagN').textContent = t; }, again = t => { const y = L.scrollTop; drawBag(); L.scrollTop = y; if (t) say(t); }; say(Bot.MARKET[G.zone].name + ': ' + wallet() + ' ' + Bot.MARKET[G.zone].says + '. A ' + RELIC[w][0].toLowerCase() + ' pays extra.');
    { const M = Bot.MARKET[G.zone], on = offers(), mine = p.gear.map((id, i) => [id, i]).filter(q => isPart(q[0])), part = id => RARE[GEAR[id].tier] + '. ' + PSLOT[GEAR[id].slot].replace('Robot ', '').replace(/^./, c => c.toUpperCase()) + '. ';
      title(L, 'Buy parts'); for (const id of on) { const c = Bot.ask(id, G.zone), b = row(GEAR[id].name + ', ' + c + ' credits', part(id) + GEAR[id].say + (M.made(GEAR[id]) ? ' Cheap here.' : ''), () => { const t = buyPart(id); again(t && t + ' ' + wallet()); }); b.disabled = p.credits < c; b.prepend(pic(id)); } if (!on.length) row('Shelf empty', 'New parts come in at dawn. Other districts sell other parts.').disabled = true;
      if (mine.length) title(L, 'Sell parts'); for (const [id, i] of mine) { const c = Bot.bid(id, G.zone), b = row(GEAR[id].name, 'Sell it for ' + c + (M.made(GEAR[id]) ? ' credits. Made here, so it pays less.' : ' credits. Hard to get here, so it pays more.'), () => { sellPart(i); again('Sold for ' + c + ' credits. ' + wallet()); }); b.prepend(pic(id)); } }
    const old = Object.keys(RELIC).filter(k => p[k]); title(L, 'Sell old-world things'); if (old.length) { const t = old.reduce((n, k) => n + p[k] * pays(k), 0), b = row('Sell every old-world thing', 'For ' + t + ' credits.', () => { for (const k of old) sell(k, true); again('Sold for ' + t + ' credits. ' + wallet()); }); b.prepend(pic('credit')); b.classList.add('on'); }
    { const any = inCity() ? p.gear.map((id, i) => [id, i]).filter(q => !isPart(q[0])) : []; if (any.length) title(L, 'Sell gear'); for (const [id, i] of any) { const b = row(GEAR[id].name, 'Sell it for ' + gearBid(id) + ' credits.', () => { const c = sellGear(i); again('Sold for ' + c + ' credits. ' + wallet()); }); b.prepend(pic(id)); } if (inCity()) title(L, 'Sell anything'); }
    for (const k of old.concat(Object.keys(inCity() ? STUFF : Bot.BUY).concat(inCity() ? ['ammo'] : []).filter(k => p[k] && !RELIC[k]))) { const c = pays(k), b = row((k === 'ammo' ? 'Bullet' : STUFF[k][0]) + ' (' + p[k] + ')', 'Sell one for ' + c + (k === w ? ' credits. They want this.' : ' credits.'), () => { sell(k); again(); }); b.prepend(pic(k === 'ammo' ? 'pistol' : k)); }
    if (!L.querySelector('button')) row('Nothing to sell', 'Old-world things lie in the ruins. Search the houses.');
    title(L, 'Buy supplies');
    if (inCity()) for (const id in SHOP) { const b = row(GEAR[id].name + ', ' + SHOP[id] + ' credits', G.bought['gear' + id] ? 'Sold out until tomorrow.' : GEAR[id].say, () => { const t = buyGear(id); again(t && t + ' ' + wallet()); }); b.disabled = p.credits < SHOP[id] || !!G.bought['gear' + id]; b.prepend(pic(id)); }
    for (const k in goods()) { const b = row((k === 'ammo' ? 'Bullet' : STUFF[k][0]) + ', ' + goods()[k] + ' credits', left(k) > 0 ? 'You have ' + p[k] + '. ' + left(k) + ' left today.' : 'Sold out until tomorrow.', () => { const t = buy(k); again(t && t + ' ' + wallet()); }); b.disabled = p.credits < goods()[k] || left(k) < 1; b.prepend(pic(k === 'ammo' ? 'pistol' : k)); }
  }
  // A storage box: tap a thing to move it across.
  const spec0 = b => b.mate ? 10 + (G.p.up.link || 0) * 2 : b.kind === 'box' ? HOLD : spec(b).hold, inBox = b => b.gear.length + Object.keys(b.store).reduce((n, k) => n + (SMALL[k] ? 0 : b.store[k]), 0);
  function boxes(tile) {
    const p = G.p, b = chest, S = $('#store'), L = $('#stuff'), say = $('#bagSay'), put = k => { if (!near() || !SMALL[k] && inBox(b) >= spec0(b)) return false; p[k]--; b.store[k] = (b.store[k] || 0) + 1; return true; }, take = k => { if (!near() || !SMALL[k] && used() >= room()) return false; p[k]++; if (!--b.store[k]) delete b.store[k]; return true; }, cond = id => p.cond[id] === undefined ? '' : Math.ceil(p.cond[id]) + '%';
    const near = () => !b.mate || b.st !== 'down' && hyp(b.x - p.x, b.y - p.y) < 190, far = b.mate ? b.name + (b.st === 'down' ? ' is down. Help them up first.' : ' is too far away to hand things over.') : '', redo = ok => { Sfx.play(ok ? 'pick' : 'click'); drawBag(); if (!ok) say.textContent = near() ? 'No room for more.' : far; }, at = [S.scrollTop, L.scrollTop]; S.textContent = L.textContent = ''; $('#bagN').textContent = (b.mate ? b.name + ' carries: ' : b.kind === 'box' ? 'In the box: ' : 'In the ' + spec(b).name + ': ') + inBox(b) + ' of ' + spec0(b) + '. In your bag: ' + used() + ' of ' + room() + '.'; say.textContent = b.mate ? (near() ? b.name + '\'s bag comes first, then yours. Tap a thing to hand it over.' : far) : 'The box comes first, then your bag. Tap a thing to move one across.';
    for (const k in STUFF) { if (b.store[k]) { const q = tile(k, STUFF[k][0], 'x' + b.store[k]); q.onclick = () => redo(take(k)); S.appendChild(q); } if (p[k]) { const q = tile(k, STUFF[k][0], 'x' + p[k]); q.onclick = () => redo(put(k)); L.appendChild(q); } }
    b.gear.forEach((id, i) => { const q = tile(id, GEAR[id].name, cond(id)); q.onclick = () => { const ok = near() && used() < room(); if (ok) { b.gear.splice(i, 1); p.gear.push(id); } redo(ok); }; S.appendChild(q); }); p.gear.forEach((id, i) => { const q = tile(id, GEAR[id].name, cond(id)); q.onclick = () => { const ok = near() && inBox(b) < spec0(b); if (ok) { p.gear.splice(i, 1); b.gear.push(id); } redo(ok); }; L.appendChild(q); });
    if (!S.children.length) S.textContent = 'Nothing in here.'; if (!L.children.length) L.textContent = 'Your bag is empty.'; [S.scrollTop, L.scrollTop] = at; const go = $('#bagGo'), drop = $('#bagDrop'); go.hidden = drop.hidden = false; go.textContent = b.mate ? 'Give all' : 'Store all'; go.disabled = drop.disabled = !near(); drop.textContent = 'Take all';
    go.onclick = () => { let ok = true; for (const k in STUFF) while (p[k] && (ok = put(k))); while (near() && p.gear.length && inBox(b) < spec0(b)) b.gear.push(p.gear.pop()); redo(ok); }; drop.onclick = () => { let ok = true; for (const k of Object.keys(b.store)) while (b.store[k] && take(k)); while (near() && b.gear.length && used() < room()) p.gear.push(b.gear.pop()); ok = !b.gear.length && !Object.keys(b.store).length; redo(ok); };
  }
  for (const k in WHERE) $(WHERE[k]).onclick = () => { tab = k; held = null; drawBag(); };
  paint($('#bBag canvas'), 'bag');
  $('#bBag').onclick = () => openBag(); $('#bagShut').onclick = shutBag;
  function resume() { if (mode !== 'pause') return; Sfx.resume(); mode = 'play'; show(null); last = 0; }
  function letGo() { stick.id = null; $('#stick').style.display = 'none'; for (const k in keys) keys[k] = false; if (G) { G.holdBreath = false; G.hitId = null; } }
  // Full or lite graphics. Chosen by hand it stays; until then a slow device goes to lite by itself.
  function setLook(v, byHand) { WD.full = v; store.set('look', { full: v, hand: !!byHand }); drawMenuUi(); }
  function setMute() { muted = !muted; store.set('muted', muted); Sfx.mute(muted); drawMenuUi(); }

  /* ================= input ================= */
  const HOW = () => ['You are a scrap robot. Your partner, a technomancer, woke you in a scrapyard and never leaves your side. They mend you when it is calm and throw lightning when it is not. If they go down, help them up.', 'Your partner has a bag too. They pick up what lies near you; open your bag and tap their name to take it. When monsters come they hide, and still throw lightning if one is after you.',
    'A medic robot sits switched off by the fire in your district. Wake it, and it follows you, repairs your hull, seals leaks and fights viruses, even in a fight.',
    'A big guard robot, Rook, sits switched off by the fire of a district next to yours. Wake it too: it walks up to whatever hunts you and knocks it flat.',
    'Get better: open the bag, then Robot' + (touch ? '' : ' (or press U)') + '. Scrap and chips buy upgrades, and the best ones need a power core. Each mark changes how you look.',
    'Swap whole parts: heads, bodies, arms and feet. Each does something different. Find them in the ruins, take them from hulks, or buy one. Break up the ones you do not need for scrap and chips.',
    'Earn credits: search the ruins for old-world things such as music tapes, paper books and gold records, then sell them at a market. Every district has one, by the fire, shown in yellow on the map.',
    'Ruined high-rises stand in every district. Walk in through the door or the hole in the wall and search the stairs: the floors above hold better things.',
    'Prices depend on the district. Each market makes one kind of part, sells it cheap and pays little for it. Carry it to another district and it pays twice as much. New parts come in at dawn.',
    'Surge (' + (touch ? 'the lightning button' : 'R') + ') hits everything around you and stuns it. It needs your partner close, and time to come back.',
    'Your fists never break, and every third punch lets the current go. Hit one from behind before it notices and it dies silently.',
    'Zombies grow stronger every night, and hulks join them. Stronger ones leave chips and cores.',
    'Keep power and coolant up. When either runs out, your hull starts to fail. Cells are in fridges, coolant in sinks. Supplies come back at dawn.',
    'At night go inside, stand by the door and board it up (' + (touch ? 'the panel button' : 'B') + '). They will pound on it until it breaks.',
    'Leaks drain you until you use a repair kit. A bite can carry a virus: run antivirus before it reaches 100%. Reboot in a bed when your memory runs low.',
    'Everything hunts by sight and sound. Running is loud, crouching is silent. The yellow bar over a zombie is how close it is to noticing you. Red means run.',
    'Hide in lockers, under beds or in tall grass, but not while one is watching. Go quiet (' + (touch ? 'the first button' : 'Q or Space') + ') if it searches nearby.',
    'The red hauler needs a battery, fuel, keys and a wheel, each in a different place. Fix it, hold out while it warms up, then drive off either end of the main road, or stay. Other cars run again for some scrap.',
    'Build a home from panels and bolts: walls, a gate, a storage box, a grow bed, a fire. Tear panels off old masts and wrecks.',
    'After a few nights the city power fails for good. A generator gives light and heat, but it burns fuel and makes noise.',
    'The game saves by itself. Being scrapped ends that robot for good.'].concat(touch ? [] : ['WASD move, Shift run, C crouch, E use, left click or J hit, right click or 1 pistol, 2 flask, 3 repair, 4 power cell, 5 coolant, 6 fire flask, R surge, X Overdrive, U robot, B board a door, V build, I bag, F torch, Esc map.']);
  const begin = (b, f) => () => { Sfx.start(); Sfx.mute(muted); b.textContent = 'Building the land…'; b.disabled = true; setTimeout(() => { f(); b.disabled = false; }, 40); };
  /* ---------- who you are ---------- */
  function drawWho() {
    const L = $('#whoList'), at = L.scrollTop, left = points(who); L.textContent = ''; const head = t => { const h = document.createElement('h3'); h.textContent = t; L.appendChild(h); }, grid = c => { const d = document.createElement('div'); d.className = c; L.appendChild(d); return d; }, redo = () => { store.set('who', who); if (G) G.p.who = JSON.parse(JSON.stringify(who)); drawWho(); };
    head('Your partner'); const g0 = grid('looks'); for (const k in LOOKS) { const r = document.createElement('div'), t = document.createElement('span'); t.textContent = { body: 'Body', cut: 'Wears', skin: 'Skin', hair: 'Hair', coat: 'Coat' }[k]; r.appendChild(t); LOOKS[k].forEach((c, i) => { const b = document.createElement('button'), on = who.look[k] === i; if (k === 'body' || k === 'cut') b.textContent = c; else { b.style.background = c; b.className = 'dot'; b.setAttribute('aria-label', t.textContent + ' ' + (i + 1)); } if (on) b.classList.add('on'); b.setAttribute('aria-pressed', on); b.onclick = () => { who.look[k] = i; redo(); }; r.appendChild(b); }); g0.appendChild(r); }
    const card = (d, name, sub, tag, on, off, f) => { const b = document.createElement('button'), x = document.createElement('strong'), y = document.createElement('span'); x.textContent = name; y.textContent = sub; b.append(x, y); if (tag) { const n = document.createElement('b'); n.textContent = tag; b.appendChild(n); } b.className = on ? 'on' : ''; b.disabled = off; b.setAttribute('aria-pressed', on); b.onclick = f; d.appendChild(b); };
    head('What they did before'); const g1 = grid('cards'); for (const k in JOB) card(g1, JOB[k].name, JOB[k].say, '', who.job === k, false, () => { who.job = k; while (points(who) < 0) { const i = who.traits.findIndex(t => TRAIT[t].pts < 0); who.traits.splice(i, 1); } redo(); });
    for (const good of [true, false]) { head(good ? 'Robot strengths cost points' : 'Robot faults give points'); const g2 = grid('cards'); for (const k in TRAIT) { const t = TRAIT[k]; if (t.pts < 0 !== good) continue; const on = who.traits.includes(k), clash = who.traits.some(q => TRAIT[q].not === k || t.not === q); card(g2, t.name, t.say, (t.pts > 0 ? '+' : '') + t.pts, on, !on && (clash || good && left + t.pts < 0) || on && !good && left - t.pts < 0, () => { if (on) who.traits.splice(who.traits.indexOf(k), 1); else who.traits.push(k); redo(); }); } }
    $('#whoN').textContent = left + (left === 1 ? ' point left' : ' points left'); L.scrollTop = at;
  }
  $('#whoName').oninput = e => { who.name = e.target.value.trim() || 'Corin Vale'; store.set('who', who); };
  $('#bWhoBack').onclick = () => show('menu'); $('#bPlay').onclick = () => { wideScreen(); $('#whoName').value = who.name; drawWho(); show('who'); }; $('#bGo').onclick = begin($('#bGo'), () => { newGame(); $('#bGo').textContent = 'Begin'; }); $('#bAgain').onclick = begin($('#bAgain'), () => newGame()); $('#bCont').addEventListener('click', wideScreen); $('#bCont').onclick = begin($('#bCont'), () => { const o = saved(); if (!o) { menu(); return; } level = o.home; diff = o.diff; newGame(o.seed, false, o); });
  $('#bHow').onclick = () => { const u = $('#howList'); u.textContent = ''; for (const s of HOW()) { const l = document.createElement('li'); l.textContent = s; u.appendChild(l); } show('how'); };
  $('#bHowBack').onclick = () => show('menu'); $('#bMute').onclick = $('#bMute2').onclick = setMute; $('#bLook').onclick = $('#bLook2').onclick = () => { setLook(!WD.full, true); draw(); }; $('#bStyle').onclick = $('#bStyle2').onclick = () => { setStyle(WD.smooth ? 'pixel' : 'smooth'); drawMenuUi(); draw(); }; $('#bResume').onclick = resume; $('#bPause').onclick = $('#mini').onclick = pause;
  $('#bQuit').onclick = $('#bMenu').onclick = () => { if (mode === 'pause') save(); Sfx.resume(); menu(); };
  addEventListener('keydown', e => {
    if (e.repeat) { if (mode === 'play') e.preventDefault(); return; }
    if (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'Tab' && mode === 'play') { if (mode === 'play' && G.plan) { stopPlan(); hud(); e.preventDefault(); } else if (mode === 'play') { pause(); e.preventDefault(); } else if (mode === 'pause') resume(); else if (mode === 'bag') shutBag(); return; }
    if (e.code === 'KeyI' || e.code === 'KeyG' || e.code === 'Escape') { if (mode === 'bag') { shutBag(); return; } if (mode === 'play') { openBag(); e.preventDefault(); return; } }
    if (e.code === 'KeyV' && (mode === 'play' || mode === 'bag')) { if (mode === 'play') openBag('build'); else shutBag(); e.preventDefault(); return; }
    if (mode !== 'play') return;
    keys[e.code] = true; if (touch) { touch = false; document.body.classList.remove('nokeys'); }
    const a = { KeyE: 'act', Enter: 'act', KeyJ: 'melee', Space: 'melee', Digit1: 'shoot', KeyK: 'shoot', Digit2: 'throw', Digit3: 'heal', Digit4: 'eat', Digit5: 'drink', Digit6: 'burn', KeyR: 'surge', KeyX: 'over', KeyB: 'board', KeyC: 'crouch', ControlLeft: 'crouch', KeyF: 'light' }[e.code]; if (a) fire(a); if (e.code === 'KeyU') openBag('up');
    if (!e.metaKey && !e.ctrlKey) e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });
  const local = e => { const q = spot(e), c = $('#app'); return [q[0] / c.clientWidth * VW, q[1] / c.clientHeight * VH]; };
  const knob = $('#stick i'), ST = 46;
  const setTouch = b => { touch = b; document.body.classList.toggle('nokeys', b); }; setTouch(touch);
  view.addEventListener('pointerdown', e => {
    if (mode !== 'play') return; e.preventDefault();
    if (e.pointerType === 'mouse') { if (touch) setTouch(false); mouse.on = true; [mouse.x, mouse.y] = local(e); fire(e.button === 2 ? 'shoot' : 'melee'); return; }
    if (!touch) setTouch(true);
    const q = spot(e); if (stick.id !== null || q[0] > $('#app').clientWidth * 0.6) return;
    stick.id = e.pointerId; stick.x = q[0]; stick.y = q[1]; stick.dx = stick.dy = 0; stick.run = false; const s = $('#stick'); s.style.display = 'block'; s.style.left = q[0] + 'px'; s.style.top = q[1] + 'px'; knob.style.transform = ''; s.classList.remove('run');
  });
  addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { mouse.on = true; [mouse.x, mouse.y] = local(e); return; }
    if (e.pointerId !== stick.id) return; const q = spot(e); let x = (q[0] - stick.x) / ST, y = (q[1] - stick.y) / ST; const d = hyp(x, y); stick.run = d > (stick.run ? 1.25 : 1.5); if (d > 1) { x /= d; y /= d; } stick.dx = x; stick.dy = y; knob.style.transform = 'translate(' + x * ST + 'px,' + y * ST + 'px)'; $('#stick').classList.toggle('run', stick.run);
  });
  const up = e => { if (e.pointerId === stick.id) { stick.id = null; $('#stick').style.display = 'none'; } if (G && e.pointerId === G.breathId) G.holdBreath = false; if (G && e.pointerId === G.hitId) G.hitId = null; };
  addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('contextmenu', e => e.preventDefault());
  document.querySelectorAll('#pad button').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); if (e.pointerType !== 'mouse' && !touch) setTouch(true); const a = b.dataset.a; if (a === 'melee' && G && G.p.hide) { G.holdBreath = true; G.breathId = e.pointerId; return; } if (a === 'melee' && G) G.hitId = e.pointerId; fire(a); }); b.addEventListener('click', e => { if (e.detail === 0) fire(b.dataset.a); }); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'play') pause(); else Sfx.suspend(); } else if (mode !== 'pause') Sfx.resume(); });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; }); addEventListener('resize', resize);
  // Android back button: true means the game dealt with it.
  window.rotwardBack = () => { if (mode === 'play' && G.plan) { stopPlan(); hud(); return true; } if (mode === 'play') { pause(); return true; } if (mode === 'pause') { resume(); return true; } if (mode === 'bag') { shutBag(); return true; } if (mode === 'end' || !$('#how').hidden || !$('#who').hidden) { if (mode === 'end') menu(); else show('menu'); return true; } return false; };

  /* ================= loop ================= */
  let last = 0;
  function demo(dt) { const p = G.p; G.t += dt; p.a += dt * 0.35; p.dir = dirOf(p.a); for (const z of G.zs) { z.see = 0; z.st = 'patrol'; z.flash = 0; z.mark = 0; if (z.wait > 0) z.wait -= dt; else { if (!z.goal) z.goal = wander(hyp(z.x - p.x, z.y - p.y) > 150 ? { x: p.x, y: p.y } : z, 5); if (goTo(z, z.goal.x, z.goal.y, z.k.slow, dt)) { z.goal = null; z.wait = rand(0.3, 2); } } } const wide = VW > VH; if (W3) { const c = Math.cos(yaw), s = Math.sin(yaw), ox = wide ? -96 : 0, oy = wide ? 0 : 96; G.cam.x = p.x + ox * c + oy * s; G.cam.y = p.y + oy * c - ox * s; } else { G.cam.x = p.x - (wide ? VW * 0.22 : 0); G.cam.y = p.y + (wide ? 0 : VH * 0.24); } }
  // Watch the real frame rate and give up detail, a step at a time, if the device cannot keep up.
  // What it settles on is remembered, so the next visit starts smooth.
  let slow = { n: -30, sum: 0, level: 0, on: null };
  // Smooth or pixel. Each remembers for itself how much this device can take.
  const slowKey = () => WD && WD.smooth ? 'slow.smooth' : 'slow';
  function setStyle(v) { store.set('style', v); if (!WD) return; WD.smooth = v !== 'pixel'; document.body.classList.toggle('smooth', WD.smooth); document.querySelectorAll('canvas[data-i]').forEach(c => paint(c, c.dataset.i)); { const s = WD.smooth, set = (q, w, h) => { const c = $(q); c.width = w; c.height = h; }; set('#bot', s ? 400 : 200, s ? 540 : 270); set('#me', s ? 275 : 110, s ? 500 : 200); set('#mini canvas', s ? 300 : 120, s ? 300 : 120); plan = null; hudKey = ''; bootT = 0; } slow.level = clamp(store.get(slowKey(), 0) | 0, 0, 4); slow.n = -30; slow.sum = 0; resize(); }
  setStyle(store.get('style', 'smooth'));
  if (WD) WD.full = store.get('look', { full: slow.level === 0 || WD.smooth && slow.level < 3 }).full;
  const less = () => WD.smooth ? slow.level - 2 : slow.level; // smooth gives up sharpness first, and only then shadows and grass
  function pace(ms) {
    if (!W3 || mode !== 'play' && mode !== 'menu') { slow.n = slow.sum = 0; return; }
    if (slow.on !== G) { slow.on = G; draw(); for (let i = 1; i <= Math.min(3, less()); i++) WD.ease(i); slow.n = -30; slow.sum = 0; }
    if (ms > 250) return; if (++slow.n <= 0) return; slow.sum += ms; if (slow.n < 45) return; const a = slow.sum / slow.n; slow.n = slow.sum = 0;
    if (a > 23 && WD.smooth && slow.level < 2) { slow.level++; slow.n = -15; store.set(slowKey(), slow.level); resize(); return; }
    if (a > 23 && WD.full && !store.get('look', {}).hand) { slow.n = -15; setLook(false); return; }
    if (a > 23 && slow.level < 4) { slow.level++; slow.n = -15; store.set(slowKey(), slow.level); if (less() < 4) WD.ease(less()); resize(); }
  }
  function frame(t) {
    if (last) pace(t - last);
    requestAnimationFrame(frame); if (G) voice(t); let dt = last ? Math.min(0.1, (t - last) / 1000) : 0.016; last = t; if (!G) return;
    if (mode === 'play') { if (G.stop > 0) { G.stop -= dt; dt = 0; } if (G.p.sleep) for (let i = 0; i < 9 && G.p.sleep && mode === 'play'; i++) update(1 / 25); while (dt > 0 && mode === 'play') { const s = Math.min(dt, 1 / 40); update(s); dt -= s; } if (G.hitId !== undefined && G.hitId !== null && G.p.cd <= 0 && G.p.st >= GEAR[G.p.wear.hand].st && G.zs.some(z => hyp(z.x - G.p.x, z.y - G.p.y) < 80)) fire('melee'); draw(); if (t - miniT > 90) { miniT = t; mini(); } }
    else if (mode === 'menu') { demo(Math.min(dt, 0.05)); G.aimAt = null; if (W3 && !$('#who').hidden) WD.portrait($('#me'), who, t / 1000); poster(t); draw(); }
    else if (mode === 'bag') { const c = $('#bot'); c.hidden = !(W3 && use3d); if (tab === 'bag' && !c.hidden && t - bootT > 45) { bootT = t; WD.mirror(c, G.p, t / 1000); } }
    else if (mode === 'end') draw();
  }
  A.ready.then(() => { resize(); Sfx.mute(muted); menu(); requestAnimationFrame(frame); });
  window.Rotward = { mini, inCity, buyGear, sellGear, RANKS, rankUp, rankReady, overdrive, medicBot, rookBot, surge, breakUp, swapPart, offers, sellPart, buyPart, fit, fitted, sell, buy, mate, partner, KIND, who, JOB, TRAIT, hurtP, blackout, spoil, home, autos, getIn, heal, setLevel(k) { level = k; }, set solo(v) { solo = v; }, save, saved, GEAR, MAKE, COOK, BUILD, STUFF, make, getOut, eat, drink, startPlan, place, setUp, takeDown, target, openBag, shutBag, set yaw(v) { yaw = v; }, set flat(v) { use3d = !v; }, set sky(v) { forceSky = v; }, get G() { return G; }, get mode() { return mode; }, newGame, update, draw, fire, hurtZ, keys, spawn, DIFF };
})();
