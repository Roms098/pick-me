// Pure game rules: map generation, line of sight, pathfinding. No DOM, so it runs under node for tests.
(function (root) {
  'use strict';
  const T = 24, WALL = 0, FLOOR = 1, DOOR = 2;

  // Mix a short list. Written out because a browser's own sort may ask its questions in another order once it warms up,
  // and then the same seed would give another land. The steps are those of the sort the first saved games were made with.
  function shuffle(a, R) {
    const n = a.length; if (n < 2) return a; let run = 2; const down = R() < 0.5; while (run < n && R() < 0.5 === down) run++; if (down) a.splice(0, run, ...a.slice(0, run).reverse());
    for (let i = run; i < n; i++) { const v = a[i]; let lo = 0, hi = i; while (lo < hi) { const m = (lo + hi) >> 1; if (R() < 0.5) hi = m; else lo = m + 1; } a.splice(i, 1); a.splice(lo, 0, v); } return a;
  }
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const PROPS = {
    cabinet:  { w: 1, h: 1, solid: 1, search: 1, wall: 1 },
    shelf:    { w: 2, h: 1, solid: 1, opaque: 1, wall: 1 },
    sink:     { w: 1, h: 1, solid: 1, search: 1, wall: 1 },
    wardrobe: { w: 1, h: 1, solid: 1, opaque: 1, hide: 'locker', wall: 1 },
    fridge:   { w: 1, h: 1, solid: 1, search: 1, wall: 1 },
    sofa:     { w: 2, h: 1, solid: 1 },
    table:    { w: 2, h: 1, solid: 1, search: 1 },
    homebed:  { w: 1, h: 2, solid: 1, hide: 'bed', wall: 1 },
    tree:     { w: 1, h: 1, solid: 1, out: 1 },
    bush:     { w: 1, h: 1, solid: 1, hide: 'bush', out: 1 },
    wreck:    { w: 3, h: 2, solid: 1, hide: 'car' },
    mycar:    { w: 3, h: 2, solid: 1 },
    dumpster: { w: 2, h: 1, solid: 1, hide: 'locker' },
    lamp:     { w: 1, h: 1, solid: 1 },
    fire:     { w: 1, h: 1, solid: 1 },
    grave:    { w: 1, h: 1, solid: 1, out: 1 },
    pond:     { w: 7, h: 4, solid: 1, drink: 1, out: 1 },
    tent:     { w: 2, h: 2, solid: 1, hide: 'bush' },
    stairs:   { w: 2, h: 1, solid: 1, search: 1, wall: 1 },
  };
  function placer(map, start, ri) {
    const g = map.g, W = map.W, H = map.H, I = (x, y) => y * W + x;
    // Props never seal anything off: each placement must keep every open tile reachable.
    let open = 0; for (let i = 0; i < g.length; i++) if (g[i]) open++;
    const isFloor = (x, y) => g[I(x, y)] === FLOOR && !map.block[I(x, y)];
    const nearDoor = (x, y) => [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => g[I(x + a, y + b)] === DOOR);
    const taken = new Uint8Array(W * H);
    const beside = o => {
      const a = [];
      for (let i = 0; i < o.w; i++) a.push(I(o.x + i, o.y - 1), I(o.x + i, o.y + o.h));
      for (let j = 0; j < o.h; j++) a.push(I(o.x - 1, o.y + j), I(o.x + o.w, o.y + j));
      return a;
    };
    // True when the open tiles round a footprint still meet each other right there, so nothing can have been cut off. False means "look properly".
    const needs = q => q.hide || q.search || q.type === 'mycar' || q.drink, free = c => g[c] !== WALL && !map.block[c];
    function joined(x, y, w, h) {
      const ring = []; for (let i = -1; i <= w; i++) ring.push(I(x + i, y - 1)); for (let j = 0; j < h; j++) ring.push(I(x + w, y + j)); for (let i = w; i >= -1; i--) ring.push(I(x + i, y + h)); for (let j = h - 1; j >= 0; j--) ring.push(I(x - 1, y + j));
      const n = ring.length; let runs = 0, any = false; const corner = new Set([0, w + 1, w + h + 2, 2 * w + h + 3]);
      for (let i = 0; i < n; i++) if (free(ring[i]) && !free(ring[(i + n - 1) % n])) { let side = false; for (let k = i; k < i + n && free(ring[k % n]); k++) if (!corner.has(k % n)) side = true; if (side) runs++; }
      for (let i = 0; i < n; i++) if (free(ring[i]) && !corner.has(i)) any = true;
      return any && runs < 2;
    }
    function place(type, x, y, room) {
      const p = PROPS[type];
      for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) {
        if (!isFloor(x + i, y + j) || taken[I(x + i, y + j)] || nearDoor(x + i, y + j)) return null;
        if (p.wall && j === 0 && g[I(x + i, y - 1)] !== WALL) return null;
      }
      const cells = []; for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) cells.push(I(x + i, y + j));
      // A small thing with nothing around it can be walked round, so the slow check can be skipped.
      let clear = p.w === 1 && p.h === 1; for (let j = -1; clear && j < 2; j++) for (let i = -1; i < 2; i++) { const c = I(x + i, y + j); if (g[c] !== FLOOR || map.block[c]) clear = false; }
      if (p.solid && clear) { map.block[cells[0]] = 1; open--; if (p.opaque) map.opq[cells[0]] = 1; }
      else if (p.solid) {
        cells.forEach(c => { map.block[c] = 1; });
        if (joined(x, y, p.w, p.h)) { if (!map.props.every(q => q.x > x + p.w || q.y > y + p.h || q.x + q.w < x || q.y + q.h < y || !needs(q) || beside(q).some(free))) { cells.forEach(c => { map.block[c] = 0; }); return null; } }
        else { const f = flood(map, start.cx, start.cy); let n = 0;
        for (let i = 0; i < f.length; i++) if (f[i] >= 0) n++;
        const usable = q => beside(q).some(c => f[c] >= 0);
        if (n !== open - cells.length || !usable({ x, y, w: p.w, h: p.h }) || !map.props.every(q => !needs(q) || usable(q))) { cells.forEach(c => { map.block[c] = 0; }); return null; } }
        open -= cells.length;
        if (p.opaque) cells.forEach(c => { map.opq[c] = 1; });
      }
      cells.forEach(c => { taken[c] = 1; });
      const o = { type, x, y, w: p.w, h: p.h, hide: p.hide || null, search: p.search ? 1 : 0, drink: p.drink || 0, room: room ? room.id : -1, id: map.props.length };
      map.props.push(o); return o;
    }
    function scatter(type, r, tries) {
      const p = PROPS[type];
      for (let k = 0; k < (tries || 30); k++) {
        const o = place(type, ri(r.x, r.x + r.w - p.w), p.wall ? r.y : ri(r.y + 1, r.y + r.h - p.h), r);
        if (o) return o;
      }
      return null;
    }
    return { place, scatter, isFloor, taken };
  }

  /* Six places, one grid and one set of rules. V and Y are where the roads may run; split cuts wide blocks in two. */
  const MAPS = {
    town: { W: 74, H: 56, V: [[20, 22], [48, 50]], Y: [[25, 27]], green: 62, wrecks: 8, style: n => n % 4, bins: 0.7 },
    woods: { W: 80, H: 60, V: [[37, 39]], Y: [[27, 29]], split: 1, track: 1, pond: 1, max: 5, green: 190, wrecks: 3, style: n => 1 + n % 3, bins: 0.2, wild: 0.35 },
    city: { W: 92, H: 70, V: [[18, 18], [41, 41], [64, 64]], Y: [[18, 19], [42, 43]], green: 44, wrecks: 17, style: n => n % 3 ? 0 : 3, bins: 1 },
    farm: { W: 84, H: 58, V: [[40, 42]], Y: [[26, 28]], split: 1, track: 1, pond: 1, max: 4, green: 46, wrecks: 3, style: n => [3, 1, 3, 2][n % 4], bins: 0, wild: 0.6 },
    pass: { W: 72, H: 64, V: [[22, 24], [46, 48]], Y: [[29, 31]], green: 100, wrecks: 9, style: n => [2, 1, 0][n % 3], bins: 0.5, sky: 'snow' },
    lake: { W: 86, H: 58, V: [[40, 42]], Y: [[27, 29]], split: 1, pond: 3, max: 5, green: 90, wrecks: 5, style: n => 1 + n % 3, bins: 0.3, wild: 0.2 },
  };
  const GRASS = 0, ROAD = 1, WALK = 2, DIRT = 3, INDOOR = 4;
  function buildTown(seed, kind, size) {
    const C = Object.assign({}, MAPS[kind] || MAPS.town, size);
    const R = rng(seed), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), W = C.W, H = C.H, I = (x, y) => y * W + x;
    const g = new Uint8Array(W * H).fill(FLOOR), gt = new Uint8Array(W * H), win = new Uint8Array(W * H), tall = new Uint8Array(W * H), rooms = [], doors = [], houses = [];
    for (let x = 0; x < W; x++) for (const y of [0, 1, H - 2, H - 1]) g[I(x, y)] = WALL;
    for (let y = 0; y < H; y++) for (const x of [0, 1, W - 2, W - 1]) g[I(x, y)] = WALL;
    const V = C.V.map(r => ri(...r)), HY = C.Y.map(r => ri(...r)), RT = C.track ? DIRT : ROAD, set = (x, y, t) => { if (x > 1 && y > 1 && x < W - 2 && y < H - 2) gt[I(x, y)] = gt[I(x, y)] === RT ? RT : t; };
    for (const pass of C.track ? [0] : [0, 1]) {
      for (const v of V) for (let y = 2; y < H - 2; y++) for (let k = -2; k < 7; k++) { const road = k >= 0 && k < 5; if (road === !pass) set(v + k, y, road ? RT : WALK); }
      for (const hy of HY) for (let x = 2; x < W - 2; x++) for (let k = -2; k < 7; k++) { const road = k >= 0 && k < 5; if (road === !pass) set(x, hy + k, road ? RT : WALK); }
    }
    const strips = (roads, lo, hi) => { const a = []; let from = lo; for (const r of roads) { a.push([from, r - 3]); from = r + 7; } a.push([from, hi]); return a; };
    let xs = strips(V, 3, W - 4); const ys = strips(HY, 4, H - 4), blocks = [];
    if (C.split) xs = xs.flatMap(([a, b]) => { const c = (a + b) >> 1; return [[a, c - 1], [c + 2, b]]; });
    for (const [x0, x1] of xs) for (const [y0, y1] of ys) blocks.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
    const camp = blocks.splice(ri(0, blocks.length - 1), 1)[0];
    const yard = blocks[ri(0, blocks.length - 1)]; yard.grave = 1;
    const wild = shuffle(blocks.filter(b => !b.grave), R).slice(C.max || 99); for (const b of wild) b.wild = 1;
    for (const b of blocks) {
      if (b.grave || b.wild) continue;
      const w = Math.min(ri(11, 14), b.w - 3), h = ri(8, 10), x = b.x + ri(1, b.w - w - 1), y = b.y + ri(1, Math.max(1, b.h - h - 4)), ho = { x, y, w, h, id: houses.length, style: C.style(houses.length + seed) };
      houses.push(ho);
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const edge = i === x || j === y || i === x + w - 1 || j === y + h - 1; g[I(i, j)] = edge ? WALL : FLOOR; gt[I(i, j)] = INDOOR; }
      const cut = x + ri(4, w - 5); for (let j = y + 1; j < y + h - 1; j++) g[I(cut, j)] = WALL;
      const door = (dx, dy) => { g[I(dx, dy)] = DOOR; doors.push({ x: dx, y: dy, open: 0, vert: dx === x || dx === x + w - 1 || dx === cut, hold: 0 }); };
      door(cut, y + ri(2, h - 3));
      const front = ri(x + 1, x + w - 2) === cut ? cut + 1 : ri(x + 2, x + w - 3); door(front === cut ? cut + 1 : front, y + h - 1); ho.doorAt = { x: front === cut ? cut + 1 : front, y: y + h - 1 };
      if (R() < 0.5) door(x, y + ri(2, h - 3)); else door(x + w - 1, y + ri(2, h - 3));
      for (let i = x + 2; i < x + w - 2; i += 3) if (i !== cut && g[I(i, y + h - 1)] === WALL && g[I(i, y + h - 2)] === FLOOR) win[I(i, y + h - 1)] = 1;
      for (const sx of [x, x + w - 1]) { const j = y + (h >> 1); if (g[I(sx, j)] === WALL) win[I(sx, j)] = 1; }
      for (let j = y + h; j < b.y + b.h + 2; j++) if (gt[I(front === cut ? cut + 1 : front, j)] === GRASS) gt[I(front === cut ? cut + 1 : front, j)] = DIRT;
      for (const [rx, rw] of [[x + 1, cut - x - 1], [cut + 1, x + w - 2 - cut]]) { const r = { x: rx, y: y + 1, w: rw, h: h - 2, id: rooms.length, house: ho.id, type: 'house' }; r.cx = r.x + (r.w >> 1); r.cy = r.y + (r.h >> 1); rooms.push(r); }
    }
    const map = { kind: kind || 'town', roads: HY.map(y => ({ y, x0: 4, x1: W - 5 })), ponds: [], W, H, g, gt, win, tall, rooms, doors, houses, blocks, camp, props: [], block: new Uint8Array(W * H), opq: new Uint8Array(W * H), doorAt: new Int16Array(W * H).fill(-1), seed, lamps: [], items: [] };
    doors.forEach((d, i) => { map.doorAt[I(d.x, d.y)] = i; });
    const start = { cx: V[0] + 2, cy: H - 5, x: V[0], y: H - 6, w: 5, h: 3, id: -2, type: 'start' }; map.start = start;
    const d0 = flood(map, start.cx, start.cy); if (rooms.some(r => d0[I(r.cx, r.cy)] < 0)) return null;
    const { place, scatter, isFloor, taken } = placer(map, start, ri); for (let j = -6; j < 3; j++) for (let i = -2; i < 3; i++) taken[I(start.cx + i, start.cy + j)] = 1; // a clear stretch of road to start on
    map.truck = place('mycar', V[V.length - 1] + 1, ri(6, 12), null); if (!map.truck) return null;
    for (let n = 0; n < (C.pond || 0); n++) { const b = wild[n] || yard; let o = null; for (let k = 0; k < 40 && !o; k++) o = place('pond', ri(b.x, b.x + b.w - 7), ri(b.y + 1, b.y + b.h - 5), null); if (o) map.ponds.push(o); } map.pond = map.ponds[0]; if (C.pond && !map.pond) return null;
    const KIT = [['homebed', 'wardrobe', 'table', 'homebed', 'shelf'], ['fridge', 'sink', 'table', 'sofa', 'cabinet', 'wardrobe']];
    for (const r of rooms) for (const t of KIT[r.id % 2]) scatter(t, r, 40);
    const fx = camp.x + (camp.w >> 1), fy = camp.y + (camp.h >> 1); for (let j = -4; j < 5; j++) for (let i = -5; i < 6; i++) if (Math.hypot(i * 0.8, j) < 4.2 + R()) gt[I(fx + i, fy + j)] = DIRT;
    map.fire = place('fire', fx, fy, null); place('tent', fx - 4, fy - 3, null); place('tent', fx + 3, fy - 2, null); place('tent', fx + 2, fy + 2, null);
    for (let y = yard.y + 2; y < yard.y + yard.h - 2; y += 3) for (let x = yard.x + 2; x < yard.x + yard.w - 1; x += 2) if (R() < 0.85) place('grave', x, y, null);
    const lit = houses[ri(0, houses.length - 1)]; lit.lit = 1;
    const post = (x, y) => { if (gt[I(x, y)] !== WALK && !C.track) return; const o = place('lamp', x, y, null); if (o) map.lamps.push({ x: o.x, y: o.y, post: 1, ph: R() * 9 }); };
    for (const v of V) for (let y = 8, n = 0; y < H - 5; y += C.track ? 22 : 10, n++) post(v + (n % 2 ? 6 : -2), y);
    for (const hy of HY) for (let x = 10; x < W - 5; x += C.track ? 50 : 26) post(x, hy - 2);
    for (let k = 0, n = 0; k < 400 && n < C.wrecks; k++) { const onV = R() < 0.5, v = V[ri(0, V.length - 1)], hy = HY[ri(0, HY.length - 1)], o = onV ? place('wreck', v + ri(0, 2), ri(4, H - 7), null) : place('wreck', ri(4, W - 8), hy + ri(0, 3), null); if (o) n++; }
    for (const h of houses) { if (R() < C.bins) place('dumpster', h.x + ri(0, h.w - 2), h.y - 1, null); }
    for (let k = 0, n = 0; k < 3000 && n < C.green; k++) { const x = ri(2, W - 3), y = ri(2, H - 3); if (gt[I(x, y)] === GRASS && place(R() < 0.68 ? 'tree' : 'bush', x, y, null)) n++; }
    const s1 = R() * 99, s2 = R() * 99;
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) if (gt[I(x, y)] === GRASS && !map.block[I(x, y)] && Math.sin(x * 0.45 + s1) + Math.sin(y * 0.52 + s2) + Math.sin((x + y) * 0.31 + s1) + R() * 0.8 > 0.75 - (C.wild || 0) * 2) tall[I(x, y)] = 1;
    const free = r => { const a = []; for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) if (isFloor(i, j) && !taken[I(i, j)]) a.push([i, j]); return a; };
    const drop = (r, type, part) => { const f = free(r); if (!f.length) return false; const [x, y] = f[ri(0, f.length - 1)]; taken[I(x, y)] = 1; map.items.push({ type, part, x: x * T + 12, y: y * T + 12 }); return true; };
    const hs = shuffle(houses.slice(), R);
    for (const [i, part] of ['battery', 'fuel', 'keys', 'wheel'].entries()) if (!drop(rooms.filter(r => r.house === hs[i].id)[ri(0, 1)], 'part', part)) return null;
    for (const r of rooms) if (R() < 0.55) drop(r, R() < 0.6 ? 'bottle' : 'bandage');
    for (const r of rooms) if (R() < 0.45) drop(r, R() < 0.5 ? 'food' : 'water');
    for (let k = 0; k < 5; k++) drop(blocks[ri(0, blocks.length - 1)], 'bottle');
    return map;
  }
  function generateTown(seed, kind, size) { for (let i = 0; ; i++) { const m = buildTown((seed + i * 7919) >>> 0, kind, size); if (m) return m; } }

  /* One land: all six places side by side, three above the main road and three below, with a road between each.
     You start in `home`. Its truck is the one that runs; the four parts lie in four different places. */
  const LAND = [['woods', 'city', 'pass'], ['town', 'farm', 'lake']], DEEP = [70, 58], GAP = 9;
  function generateWorld(seed, home) { for (let i = 0; ; i++) { const w = joinWorld((seed + i * 104729) >>> 0, home); if (clearWay(w)) { w.seed = seed; return w; } } }
  // The truck is three tiles long and needs some air around it: both ends of the main road must be open to it.
  function roomy(w) { const b = new Uint8Array(w.block.length), t = w.truck, mine = (x, y) => x >= t.x && x < t.x + t.w && y >= t.y && y < t.y + t.h; for (let y = 1; y < w.H - 1; y++) for (let x = 1; x < w.W - 1; x++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const c = (y + j) * w.W + x + i; if ((w.block[c] && !mine(x + i, y + j)) || w.g[c] === WALL) b[y * w.W + x] = 1; } return Object.assign({}, w, { block: b }); }
  // Takes away the few wrecks that stand in its way. False if something else does.
  function clearWay(w) {
    const junk = w.props.filter(o => o.type === 'wreck'), fill = (o, v) => { for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) w.block[(o.y + j) * w.W + o.x + i] = v; }, gone = new Set(); let m = roomy(w); const sx = w.truck.x + 1, sy = w.truck.y + 1, d = flood(m, sx, sy);
    if (w.exits.every(e => d[e.y * w.W + e.x] >= 0)) return true;
    for (const o of junk) fill(o, 0); m = roomy(w); for (const e of w.exits) { const p = findPath(m, sx, sy, e.x, e.y); if (!p) return false; for (const [x, y] of p) for (const o of junk) if (x >= o.x - 1 && x <= o.x + o.w && y >= o.y - 1 && y <= o.y + o.h) gone.add(o); }
    for (const o of junk) if (!gone.has(o)) fill(o, 1); w.props = w.props.filter(o => !gone.has(o)); w.props.forEach((o, i) => { o.id = i; }); return true;
  }
  /* Ruined high-rises you can walk into. They stand where trees and weeds were, after the land is made, with dice of their own, so a seed still gives the same land.
     Every one keeps a clear ring round it, so nothing is ever cut off. Trees it replaces stay in the list as 'gone' to keep the numbering. */
  function highrise(w) {
    const R = rng(w.seed + 4021), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), W = w.W, I = (x, y) => y * W + x, soft = new Map(), made = [], lie = new Set(w.items.map(o => I(Math.floor(o.x / T), Math.floor(o.y / T))));
    for (const o of w.props) if (o.type === 'tree' || o.type === 'bush') soft.set(I(o.x, o.y), o);
    const fits = (x, y, bw, bh) => { for (let j = -1; j <= bh; j++) for (let i = -1; i <= bw; i++) { const c = I(x + i, y + j), ring = i < 0 || j < 0 || i === bw || j === bh; if (w.g[c] !== FLOOR || w.gt[c] === INDOOR || w.block[c] && !soft.has(c) || lie.has(c)) return false; if (!ring && w.gt[c] !== GRASS && !(w.gt[c] === WALK && Math.abs(y + j - w.roads[0].y) > 9)) return false; } return Math.hypot(x + bw / 2 - w.start.cx, y + bh / 2 - w.start.cy) > 9 && !made.some(b => x < b.x + b.w + 3 && b.x < x + bw + 3 && y < b.y + b.h + 3 && b.y < y + bh + 3); };
    // The open fields keep most of their room, for anyone who wants to build there.
    { const z = w.zones.find(q => q.kind === 'farm'); let done = false; for (let y = z.y + 3; y < z.y + z.h - 16 && !done; y++) for (let x = Math.max(4, z.x); x < z.x + z.w - 16 && !done; x++) { let ok = true; for (let j = 0; j < 13 && ok; j++) for (let i = 0; i < 13; i++) { const c = I(x + i, y + j); if (w.gt[c] !== GRASS || w.block[c] || w.g[c] !== FLOOR) { ok = false; break; } } for (let j = -2; j < 15 && ok; j++) for (let i = -2; i < 15; i++) if (w.gt[I(x + i, y + j)] === DIRT || w.gt[I(x + i, y + j)] === INDOOR) { ok = false; break; } if (ok) { done = true; for (let j = -2; j < 15; j++) for (let i = -2; i < 15; i++) lie.add(I(x + i, y + j)); } } }
    for (const z of w.zones) { let n = 0; for (let k = 0; k < 900 && n < (z.kind === 'farm' ? 2 : 4); k++) { const bw = k < 500 ? ri(9, 12) : 9, bh = k < 500 ? ri(7, 9) : 7, x = ri(z.x + 3, z.x + z.w - bw - 4), y = ri(z.y + 3, z.y + z.h - bh - 4); if (fits(x, y, bw, bh)) { made.push({ x, y, w: bw, h: bh }); n++; } } }
    // None may stand where the truck has to pass.
    const ways = () => { const d = flood(roomy(w), w.truck.x + 1, w.truck.y + 1); return w.exits.every(e => d[I(e.x, e.y)] >= 0); }, fill = (b, v) => { for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) w.g[I(x, y)] = v; };
    made.forEach(b => fill(b, WALL)); if (!ways()) { made.forEach(b => fill(b, FLOOR)); for (let i = 0; i < made.length; i++) { fill(made[i], WALL); if (!ways()) { fill(made[i], FLOOR); made.splice(i--, 1); } } }
    w.gap = new Uint8Array(w.g.length);
    // The crowded districts have no room for new ones, so some of their own buildings become high-rises: stairs take the place of a shelf or a sofa.
    const open = (x, y) => w.g[I(x, y)] !== WALL && !w.block[I(x, y)], counted = {}; for (const ho of w.houses) {
      const k = zoneAt(w, ho.x, ho.y), most = k === 'city' ? 5 : k === 'town' ? 2 : 1; if ((counted[k] || 0) >= most) continue;
      const spot = t => w.props.find(q => q.type === t && q.y > ho.y && q.y < ho.y + ho.h && q.x > ho.x && q.x < ho.x + ho.w && (open(q.x, q.y + 1) || open(q.x + 1, q.y + 1))), o = spot('shelf') || spot('sofa'); if (!o) continue;
      o.type = 'stairs'; o.search = 1; w.opq[I(o.x, o.y)] = w.opq[I(o.x + 1, o.y)] = 0; ho.spire = ri(4, 7); counted[k] = (counted[k] || 0) + 1;
    }
    for (const b of made) {
      const { x, y, h } = b, bw = b.w, ho = { x, y, w: bw, h, id: w.houses.length, style: 0, spire: ri(4, 7) }; w.houses.push(ho);
      for (let j = -1; j <= h; j++) for (let i = -1; i <= bw; i++) { const c = I(x + i, y + j), o = soft.get(c), ring = i < 0 || j < 0 || i === bw || j === h; if (o) { o.type = 'gone'; o.hide = null; w.block[c] = w.opq[c] = 0; soft.delete(c); } w.tall[c] = 0; if (ring) { if (w.gt[c] === GRASS) w.gt[c] = WALK; continue; } w.gt[c] = INDOOR; w.g[c] = i === 0 || j === 0 || i === bw - 1 || j === h - 1 ? WALL : FLOOR; }
      const cut = x + ri(4, bw - 5); for (let j = y + 1; j < y + h - 1; j++) w.g[I(cut, j)] = WALL;
      const door = (dx, dy) => { w.g[I(dx, dy)] = DOOR; w.doorAt[I(dx, dy)] = w.doors.length; w.doors.push({ x: dx, y: dy, open: 0, vert: dx === x || dx === x + bw - 1 || dx === cut, hold: 0 }); };
      const way = y + ri(3, h - 2); door(cut, way); let front = ri(x + 2, x + bw - 3); if (front === cut) front++; door(front, y + h - 1); ho.doorAt = { x: front, y: y + h - 1 };
      for (let i = x + 1; i < x + bw - 1; i += 2) if (i !== cut && w.g[I(i, y + h - 1)] === WALL) w.win[I(i, y + h - 1)] = 1; for (const sx of [x, x + bw - 1]) w.win[I(sx, y + (h >> 1))] = 1;
      // A wall has come down: one hole the size of a door that nobody can shut.
      const side = R() < 0.5 ? x : x + bw - 1, hole = y + (way === h + y - 2 ? 3 : h - 2); w.g[I(side, hole)] = FLOOR; w.win[I(side, hole)] = 0; w.gap[I(side, hole)] = 1;
      const near = (px, py) => [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, c]) => w.g[I(px + a, py + c)] === DOOR || w.gap[I(px + a, py + c)]);
      const put = (type, px, room) => { const p = PROPS[type]; for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const c = I(px + i, y + 1 + j); if (w.g[c] !== FLOOR || w.block[c] || near(px + i, y + 1 + j)) return false; } for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const c = I(px + i, y + 1 + j); w.block[c] = 1; if (p.opaque) w.opq[c] = 1; } w.props.push({ type, x: px, y: y + 1, w: p.w, h: p.h, hide: p.hide || null, search: p.search ? 1 : 0, drink: 0, room, id: w.props.length }); return true; };
      const kits = R() < 0.5 ? [['stairs', 'cabinet', 'wardrobe'], ['homebed', 'cabinet', 'shelf', 'fridge']] : [['shelf', 'cabinet', 'fridge'], ['stairs', 'wardrobe', 'cabinet', 'homebed']];
      [[x + 1, cut - x - 1], [cut + 1, x + bw - 2 - cut]].forEach(([rx, rw], k) => { const q = { x: rx, y: y + 1, w: rw, h: h - 2, id: w.rooms.length, house: ho.id, type: 'house' }; q.cx = q.x + (q.w >> 1); q.cy = q.y + (q.h >> 1); w.rooms.push(q); let at = rx; for (const t of kits[k]) { if (at + PROPS[t].w > rx + rw) continue; if (put(t, at, q.id)) at += PROPS[t].w; } });
    }
    return w;
  }
  function joinWorld(seed, home) {
    const R = rng(seed + 77), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), rows = LAND.map((ks, r) => ks.map((k, i) => generateTown(seed + (r * 3 + i) * 1013, k, { H: DEEP[r] })));
    const W = Math.max(...rows.map(q => q.reduce((n, m) => n + m.W + GAP, -GAP))), H = DEEP[0] + GAP + DEEP[1], N = W * H, I = (x, y) => y * W + x, HW = DEEP[0];
    const w = { kind: home, world: 1, W, H, seed, g: new Uint8Array(N).fill(FLOOR), gt: new Uint8Array(N), win: new Uint8Array(N), tall: new Uint8Array(N), block: new Uint8Array(N), opq: new Uint8Array(N), doorAt: new Int16Array(N).fill(-1), rooms: [], doors: [], houses: [], blocks: [], props: [], lamps: [], items: [], ponds: [], fires: [], zones: [], roads: [{ y: HW + 2, x0: 4, x1: W - 5 }], exits: [{ x: 3, y: HW + 4 }, { x: W - 4, y: HW + 4 }] };
    const names = ['battery', 'fuel', 'keys', 'wheel'], others = LAND.flat().filter(k => k !== home), part = { [home]: names.splice(ri(0, 3), 1)[0] }; for (const n of names) part[others.splice(ri(0, others.length - 1), 1)[0]] = n;
    rows.forEach((row, r) => { let ox = 0; const oy = r ? HW + GAP : 0; for (const m of row) {
      const clampTo = (v, n) => Math.max(2, Math.min(n - 3, v)), dn = w.doors.length, rn = w.rooms.length, hn = w.houses.length, pn = w.props.length, mv = o => { o.x += ox; o.y += oy; return o; };
      for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { const a = y * m.W + x, b = I(x + ox, y + oy), edge = x < 2 || y < 2 || x > m.W - 3 || y > m.H - 3; w.gt[b] = edge ? m.gt[clampTo(y, m.H) * m.W + clampTo(x, m.W)] : m.gt[a]; if (edge) continue; for (const k of ['g', 'win', 'tall', 'block', 'opq']) w[k][b] = m[k][a]; if (m.doorAt[a] >= 0) w.doorAt[b] = m.doorAt[a] + dn; }
      for (const d of m.doors) w.doors.push(mv(d)); for (const b of m.blocks) w.blocks.push(mv(b)); for (const l of m.lamps) w.lamps.push(mv(l));
      for (const q of m.rooms) { mv(q); q.cx += ox; q.cy += oy; q.id += rn; q.house += hn; w.rooms.push(q); } for (const h of m.houses) { mv(h); mv(h.doorAt); h.id += hn; w.houses.push(h); }
      for (const o of m.props) { mv(o); o.id += pn; if (o.room >= 0) o.room += rn; w.props.push(o); }
      for (const o of m.items) if (o.type !== 'part' || o.part === part[m.kind]) { o.x += ox * T; o.y += oy * T; w.items.push(o); }
      for (const q of m.roads) w.roads.push({ y: q.y + oy, x0: ox + 4, x1: ox + m.W - 5 }); w.ponds.push(...m.ponds); w.fires.push(m.fire); w.zones.push({ kind: m.kind, x: ox, y: oy, w: m.W, h: m.H });
      if (m.kind === home) { w.truck = m.truck; w.fire = m.fire; w.start = Object.assign(mv(m.start), { cx: m.start.cx + ox, cy: m.start.cy + oy }); w.pond = m.pond; } else { m.truck.type = 'wreck'; m.truck.hide = 'car'; }
      if (ox + m.W < W) for (let y = oy; y < oy + m.H; y++) for (let k = 0; k < GAP; k++) w.gt[I(ox + m.W + k, y)] = k > 1 && k < 7 ? ROAD : WALK;
      ox += m.W + GAP; } });
    for (let x = 0; x < W; x++) for (let k = 0; k < GAP; k++) w.gt[I(x, HW + k)] = k > 1 && k < 7 ? ROAD : WALK;
    // Side roads run on over the pavement to meet the road they join.
    const road = (x, y) => x >= 0 && x < W && (w.gt[I(x, y)] === ROAD || w.gt[I(x, y)] === DIRT);
    for (let x = 0; x < W; x++) { if (road(x, HW - 1)) w.gt[I(x, HW)] = w.gt[I(x, HW + 1)] = w.gt[I(x, HW - 1)]; if (road(x, HW + GAP)) w.gt[I(x, HW + 7)] = w.gt[I(x, HW + 8)] = w.gt[I(x, HW + GAP)]; }
    w.zones.forEach(z => { const a = z.x + z.w; if (a < W) for (let y = z.y; y < z.y + z.h; y++) { if (road(a - 1, y)) w.gt[I(a, y)] = w.gt[I(a + 1, y)] = w.gt[I(a - 1, y)]; if (road(a + GAP, y)) w.gt[I(a + 7, y)] = w.gt[I(a + 8, y)] = w.gt[I(a + GAP, y)]; } });
    for (let x = 0; x < W; x++) for (const y of [0, 1, H - 2, H - 1]) w.g[I(x, y)] = WALL; for (let y = 0; y < H; y++) for (const x of [0, 1, W - 2, W - 1]) w.g[I(x, y)] = WALL;
    const put = (type, x, y) => { const p = PROPS[type]; for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) if (w.block[I(x + i, y + j)]) return null; for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) w.block[I(x + i, y + j)] = 1; const o = { type, x, y, w: p.w, h: p.h, hide: p.hide || null, search: 0, drink: 0, room: -1, id: w.props.length }; w.props.push(o); return o; };
    for (let x = 12; x < W - 10; x += 14) { const o = put('lamp', x, HW + (x % 4 ? 0 : 8)); if (o) w.lamps.push({ x: o.x, y: o.y, post: 1, ph: R() * 9 }); if (R() < 0.55) put('wreck', x + ri(2, 8), HW + (R() < 0.5 ? 2 : 5)); }
    // Petrol and scrap by the wrecks, and one box of pills in every place.
    const spot = (x, y) => x > 2 && y > 2 && x < W - 3 && y < H - 3 && w.g[I(x, y)] === FLOOR && !w.block[I(x, y)];
    for (const o of w.props) if (o.type === 'wreck' && R() < 0.5) { const x = o.x + ri(0, 2), y = o.y + 2; if (spot(x, y)) w.items.push({ type: R() < 0.5 ? 'gas' : 'scrap', x: x * T + 12, y: y * T + 12 }); }
    for (const z of w.zones) { const r = w.rooms.filter(q => q.x >= z.x && q.x < z.x + z.w && q.y >= z.y && q.y < z.y + z.h); for (let k = 0; k < 90; k++) { const q = r[ri(0, r.length - 1)], x = ri(q.x, q.x + q.w - 1), y = ri(q.y, q.y + q.h - 1); if (spot(x, y)) { w.items.push({ type: 'pills', x: x * T + 12, y: y * T + 12 }); break; } } }
    return w;
  }
  const zoneAt = (m, x, y) => { if (!m.zones) return m.kind; const top = y < DEEP[0] + GAP / 2; for (const z of m.zones) if (top === (z.y === 0) && x < z.x + z.w + GAP / 2) return z.kind; return m.zones[m.zones.length - 1].kind; };

  // What sets the districts apart: neon, tint of the ground, paint of the walls, colour of the air, how misty and wet it is, how much of the open ground is paved over.
  const THEME = {
    town:  { name: 'RUST',  neon: ['#ffb02e', '#ff7a3a', '#ff4a5a'], ground: [1.5, 1.04, 0.7],   wall: ['#7a4a30', '#8c5a38', '#63402f'], dark: ['#2e211d', '#372720', '#2a2322'], air: '#8a5a40', sky: '#ffb488', mist: 0.8, wet: 0.35, pave: 0.5 },
    woods: { name: 'MAST',  neon: ['#8a7bff', '#5f8cff', '#ff4a5a'], ground: [0.74, 0.84, 1.24], wall: ['#4c5470', '#57607e', '#434a66'], dark: ['#1c2038', '#232746', '#1e2230'], air: '#39407c', sky: '#7f86ff', mist: 1.7, wet: 0.5, pave: 0.42 },
    farm:  { name: 'GREEN', neon: ['#7dff8a', '#c8f060', '#46e8c0'], ground: [0.86, 1.34, 0.74], wall: ['#4f6450', '#5c7058', '#43564a'], dark: ['#1d2c26', '#22352a', '#1f2b2c'], air: '#4a7a58', sky: '#b4f0a0', mist: 0.9, wet: 0.4, pave: 0 },
    pass:  { name: 'FROST', neon: ['#9ff0ff', '#e8fbff', '#58b8ff'], ground: [0.96, 1.06, 1.2],  wall: ['#7f9db4', '#8fb0c6', '#6e8ca6'], dark: ['#2b3a4a', '#324456', '#283442'], air: '#8fb0d0', sky: '#c4e4ff', mist: 1, wet: 0, pave: 0.64 },
    city:  { name: 'NEON',  neon: ['#ff58d8', '#46e8f0', '#b05cff'], ground: [0.94, 0.74, 1.3],  wall: ['#2c2746', '#352c54', '#252240'], dark: ['#1b1832', '#241a38', '#161d34'], air: '#5a3a86', sky: '#d08cff', mist: 0.8, wet: 1, pave: 0.64 },
    lake:  { name: 'WATER', neon: ['#2ee6c8', '#46b8f0', '#9ff0d8'], ground: [0.62, 1.1, 1.14],  wall: ['#3f6a70', '#4a7a80', '#355a62'], dark: ['#15303a', '#1a3a42', '#172a34'], air: '#2f7480', sky: '#7ce8e4', mist: 2.1, wet: 0.95, pave: 0.5 },
  };
  // The tint of the ground at a place; one district fades into the next between their walls.
  function hue(m, x, y) {
    if (!m.zones) return [1, 1, 1]; let n = 0; const c = [0, 0, 0];
    for (const z of m.zones) { const d = Math.max(z.x - x, x - z.x - z.w, z.y - y, y - z.y - z.h, 0), w = Math.pow(Math.max(0, 1 - d / (GAP + 1)), 2); if (w <= 0) continue; n += w; for (let i = 0; i < 3; i++) c[i] += THEME[z.kind].ground[i] * w; }
    return n ? c.map(v => v / n) : [1, 1, 1];
  }
  // Inside the walls of the Neon District no dead thing gets.
  function safe(m, x, y) { const z = m.zones && (m.haven || (m.haven = m.zones.find(k => k.kind === 'city'))); return !!z && x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h; }
  // A wall round every district. Every street keeps a wide open gate, long stretches have a gap someone blew through, and nothing that could be reached before is cut off.
  function fence(m) {
    const W = m.W, H = m.H, I = (x, y) => y * W + x, R = rng(m.seed + 9091), lie = new Set(m.items.map(o => I(Math.floor(o.x / T), Math.floor(o.y / T)))), before = flood(m, m.start.cx, m.start.cy), { x: tx, y: ty, w: tw, h: th } = m.truck; m.fence = []; m.gates = []; m.wallAt = new Uint8Array(W * H);
    const street = c => m.gt[c] === ROAD || m.gt[c] === DIRT;
    for (const z of m.zones) for (const [v, at, a, b] of [[1, z.x, z.y, z.y + z.h], [1, z.x + z.w - 1, z.y, z.y + z.h], [0, z.y, z.x, z.x + z.w], [0, z.y + z.h - 1, z.x, z.x + z.w]]) {
      if (at < 2 || at > (v ? W : H) - 3) continue; const cell = i => v ? I(at, i) : I(i, at), open = new Uint8Array((v ? H : W) + 4), lo = Math.max(a, 2), hi = Math.min(b, (v ? H : W) - 2);
      for (let i = lo; i < hi; i++) if (street(cell(i))) { let j = i; while (j < hi && street(cell(j))) j++; const g0 = Math.max(lo, i - 1), g1 = Math.min(hi, j + 1), last = m.gates[m.gates.length - 1]; if (j - i < 2) { i = j; continue; } if (last && last.zone === z.kind && last.v === v && last.at === at && g0 - last.b < 4) last.b = g1; else m.gates.push({ zone: z.kind, v, at, a: g0, b: g1 }); i = j; }
      const mine = m.gates.filter(g => g.zone === z.kind && g.v === v && g.at === at); for (const g of mine) for (let i = g.a; i < g.b; i++) open[i] = 1;
      for (let i = lo, run = 0; i <= hi; i++) { if (i < hi && !open[i]) { run++; continue; } if (run > 24 && z.kind !== 'city') { const k = i - run + 8 + Math.floor(R() * (run - 17)); open[k] = open[k + 1] = 1; } run = 0; }
      for (let i = lo; i < hi; i++) { const c = cell(i), x = v ? at : i, y = v ? i : at; if (open[i] || m.g[c] !== FLOOR || m.gt[c] === INDOOR || m.block[c] || lie.has(c) || Math.hypot(x - m.start.cx, y - m.start.cy) < 3 || x >= tx - 2 && x < tx + tw + 2 && y >= ty - 2 && y < ty + th + 2 || [1, -1, W, -W].some(d => m.g[c + d] === DOOR)) continue; if (m.wallAt[c]) continue; m.wallAt[c] = 1; m.g[c] = WALL; m.fence.push({ x, y, v, zone: z.kind }); }
    }
    // Whatever the walls closed off opens again, one breach at a time.
    for (let guard = 0; guard < 400; guard++) { const d = flood(m, m.start.cx, m.start.cy), near = o => { const c = I(o.x, o.y); let on = false, off = false; for (const k of [1, -1, W, -W]) if (m.g[c + k] !== WALL && !m.block[c + k]) { if (d[c + k] >= 0) on = true; else if (before[c + k] >= 0) off = true; } return on && off; }, k = m.fence.findIndex(near); if (k < 0) break; const o = m.fence[k]; m.g[I(o.x, o.y)] = FLOOR; m.wallAt[I(o.x, o.y)] = 0; m.fence.splice(k, 1); }
    return m;
  }

  const walk = (m, x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && m.g[y * m.W + x] !== WALL && !m.block[y * m.W + x];
  function flood(m, sx, sy) {
    const d = new Int16Array(m.W * m.H).fill(-1), q = [sy * m.W + sx]; d[q[0]] = 0;
    for (let h = 0; h < q.length; h++) {
      const c = q[h], x = c % m.W, y = (c / m.W) | 0;
      if (walk(m, x + 1, y) && d[c + 1] < 0) { d[c + 1] = d[c] + 1; q.push(c + 1); }
      if (walk(m, x - 1, y) && d[c - 1] < 0) { d[c - 1] = d[c] + 1; q.push(c - 1); }
      if (walk(m, x, y + 1) && d[c + m.W] < 0) { d[c + m.W] = d[c] + 1; q.push(c + m.W); }
      if (walk(m, x, y - 1) && d[c - m.W] < 0) { d[c - m.W] = d[c] + 1; q.push(c - m.W); }
    }
    return d;
  }
  // Breadth-first path in tiles. A solid goal (a locker, say) is allowed: the path ends beside it.
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function findPath(m, sx, sy, tx, ty, around) { // around: keep clear of what the player built, and give up sooner
    const shut = m.shut, full = around ? 3000 : 1e9;
    const W = m.W, s = sy * W + sx, t = ty * W + tx;
    if (s === t) return [];
    const prev = new Int32Array(W * m.H).fill(-1), q = [s]; prev[s] = s;
    const trace = n => { const p = []; for (let i = n; i !== s; i = prev[i]) p.push([i % W, (i / W) | 0]); p.reverse(); if (!walk(m, tx, ty)) p.pop(); return p; };
    for (let h = 0; h < q.length && h < full; h++) {
      const c = q[h], x = c % W, y = (c / W) | 0;
      for (let k = 0; k < 8; k++) {
        const a = DIRS[k][0], b = DIRS[k][1], nx = x + a, ny = y + b, n = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= m.H || prev[n] >= 0) continue;
        if (n === t && k < 4) { prev[n] = c; return trace(n); }
        if (!walk(m, nx, ny) || around && shut && shut[n]) continue;
        if (k > 3 && shut && (shut[y * W + nx] || shut[ny * W + x] || shut[n] || shut[c])) continue;
        if (k > 3 && (!walk(m, nx, y) || !walk(m, x, ny) || m.g[n] === DOOR || m.g[c] === DOOR)) continue;
        prev[n] = c; q.push(n);
        if (n === t) return trace(n);
      }
    }
    return null;
  }

  function opaque(m, x, y) {
    if (x < 0 || y < 0 || x >= m.W || y >= m.H) return true;
    const i = y * m.W + x, c = m.g[i];
    if (m.win && m.win[i]) return false;
    if (c === WALL || m.opq[i]) return true;
    return c === DOOR && m.doors[m.doorAt[i]].open < 0.5;
  }
  function los(m, x0, y0, x1, y1) {
    const ax = Math.floor(x0 / T), ay = Math.floor(y0 / T), bx = Math.floor(x1 / T), by = Math.floor(y1 / T);
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5);
    for (let i = 1; i < n; i++) {
      const x = Math.floor((x0 + (x1 - x0) * i / n) / T), y = Math.floor((y0 + (y1 - y0) * i / n) / T);
      if ((x === ax && y === ay) || (x === bx && y === by)) continue;
      if (opaque(m, x, y)) return false;
    }
    return true;
  }
  // Distance a ray travels before something blocks it. onTile gets every tile it passes, the blocker included.
  function ray(m, x, y, a, max, onTile) {
    const dx = Math.cos(a), dy = Math.sin(a); let tx = Math.floor(x / T), ty = Math.floor(y / T);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, ddx = Math.abs(T / dx), ddy = Math.abs(T / dy);
    let nx = Math.abs(((dx > 0 ? tx + 1 : tx) * T - x) / dx), ny = Math.abs(((dy > 0 ? ty + 1 : ty) * T - y) / dy), t = 0;
    while (t < max) {
      if (nx < ny) { t = nx; nx += ddx; tx += sx; } else { t = ny; ny += ddy; ty += sy; }
      if (t >= max) return max;
      if (onTile) onTile(tx, ty, t);
      if (opaque(m, tx, ty)) return t;
    }
    return max;
  }

  // How fast a zombie notices you, per second. 0 means it cannot.
  function noticeRate(o) {
    if (o.blind || o.hidden || !o.los) return 0;
    const range = T * (o.crouch ? 4.2 : 7) * (o.light ? 1.3 : 0.85) * (o.grass ? (o.crouch ? 0.3 : 0.75) : 1);
    if (o.dist > range) return 0;
    if (o.angle > 1.05 && o.dist > 20) return 0;
    return (1 - o.dist / range) * 3 + 0.5;
  }

  const api = { highrise, fence, safe, hue, THEME, T, WALL, FLOOR, DOOR, PROPS, MAPS, rng, generateTown, generateWorld, roomy, zoneAt, GROUND: { GRASS, ROAD, WALK, DIRT, INDOOR }, flood, findPath, walk, opaque, los, ray, noticeRate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Logic = api;
})(typeof window !== 'undefined' ? window : globalThis);
