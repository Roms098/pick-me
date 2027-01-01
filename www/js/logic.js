// Pure game rules: map generation, line of sight, pathfinding. No DOM, so it runs under node for tests.
(function (root) {
  'use strict';
  const T = 24, WALL = 0, FLOOR = 1, DOOR = 2;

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
        const f = flood(map, start.cx, start.cy); let n = 0;
        for (let i = 0; i < f.length; i++) if (f[i] >= 0) n++;
        const usable = q => beside(q).some(c => f[c] >= 0);
        if (n !== open - cells.length || !usable({ x, y, w: p.w, h: p.h }) || !map.props.every(q => !(q.hide || q.search || q.type === 'mycar' || q.drink) || usable(q))) { cells.forEach(c => { map.block[c] = 0; }); return null; }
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

  /* Five places, one grid and one set of rules. V and Y are where the roads may run; split cuts wide blocks in two. */
  const MAPS = {
    town: { W: 74, H: 56, V: [[20, 22], [48, 50]], Y: [[25, 27]], green: 62, wrecks: 8, style: n => n % 4, bins: 0.7 },
    woods: { W: 80, H: 60, V: [[37, 39]], Y: [[27, 29]], split: 1, track: 1, pond: 1, max: 5, green: 190, wrecks: 3, style: n => 1 + n % 3, bins: 0.2, wild: 0.35 },
    city: { W: 92, H: 70, V: [[18, 18], [41, 41], [64, 64]], Y: [[18, 19], [42, 43]], green: 44, wrecks: 17, style: n => n % 3 ? 0 : 3, bins: 1 },
    farm: { W: 84, H: 58, V: [[40, 42]], Y: [[26, 28]], split: 1, track: 1, pond: 1, max: 4, green: 46, wrecks: 3, style: n => [3, 1, 3, 2][n % 4], bins: 0, wild: 0.6 },
    pass: { W: 72, H: 64, V: [[22, 24], [46, 48]], Y: [[29, 31]], green: 100, wrecks: 9, style: n => [2, 1, 0][n % 3], bins: 0.5, sky: 'snow' },
  };
  const GRASS = 0, ROAD = 1, WALK = 2, DIRT = 3, INDOOR = 4;
  function buildTown(seed, kind) {
    const C = MAPS[kind] || MAPS.town;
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
    const wild = blocks.filter(b => !b.grave).sort(() => R() - 0.5).slice(C.max || 99); for (const b of wild) b.wild = 1;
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
    const map = { kind: kind || 'town', roads: HY, W, H, g, gt, win, tall, rooms, doors, houses, blocks, camp, props: [], block: new Uint8Array(W * H), opq: new Uint8Array(W * H), doorAt: new Int16Array(W * H).fill(-1), seed, lamps: [], items: [] };
    doors.forEach((d, i) => { map.doorAt[I(d.x, d.y)] = i; });
    const start = { cx: V[0] + 2, cy: H - 5, x: V[0], y: H - 6, w: 5, h: 3, id: -2, type: 'start' }; map.start = start;
    const d0 = flood(map, start.cx, start.cy); if (rooms.some(r => d0[I(r.cx, r.cy)] < 0)) return null;
    const { place, scatter, isFloor, taken } = placer(map, start, ri); for (let j = -6; j < 3; j++) for (let i = -2; i < 3; i++) taken[I(start.cx + i, start.cy + j)] = 1; // a clear stretch of road to start on
    map.truck = place('mycar', V[V.length - 1] + 1, ri(6, 12), null); if (!map.truck) return null;
    if (C.pond) { const b = wild[0] || yard; for (let k = 0; k < 40 && !map.pond; k++) map.pond = place('pond', ri(b.x, b.x + b.w - 7), ri(b.y + 1, b.y + b.h - 5), null); if (!map.pond) return null; }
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
    const hs = houses.slice().sort(() => R() - 0.5);
    for (const [i, part] of ['battery', 'fuel', 'keys', 'wheel'].entries()) if (!drop(rooms.filter(r => r.house === hs[i].id)[ri(0, 1)], 'part', part)) return null;
    for (const r of rooms) if (R() < 0.55) drop(r, R() < 0.6 ? 'bottle' : 'bandage');
    for (const r of rooms) if (R() < 0.45) drop(r, R() < 0.5 ? 'food' : 'water');
    for (let k = 0; k < 5; k++) drop(blocks[ri(0, blocks.length - 1)], 'bottle');
    return map;
  }
  function generateTown(seed, kind) { for (let i = 0; ; i++) { const m = buildTown((seed + i * 7919) >>> 0, kind); if (m) return m; } }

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
  function findPath(m, sx, sy, tx, ty) {
    const W = m.W, s = sy * W + sx, t = ty * W + tx;
    if (s === t) return [];
    const prev = new Int32Array(W * m.H).fill(-1), q = [s]; prev[s] = s;
    const trace = n => { const p = []; for (let i = n; i !== s; i = prev[i]) p.push([i % W, (i / W) | 0]); p.reverse(); if (!walk(m, tx, ty)) p.pop(); return p; };
    for (let h = 0; h < q.length; h++) {
      const c = q[h], x = c % W, y = (c / W) | 0;
      for (let k = 0; k < 8; k++) {
        const a = DIRS[k][0], b = DIRS[k][1], nx = x + a, ny = y + b, n = ny * W + nx;
        if (nx < 0 || ny < 0 || nx >= W || ny >= m.H || prev[n] >= 0) continue;
        if (n === t && k < 4) { prev[n] = c; return trace(n); }
        if (!walk(m, nx, ny)) continue;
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

  const api = { T, WALL, FLOOR, DOOR, PROPS, MAPS, rng, generateTown, GROUND: { GRASS, ROAD, WALK, DIRT, INDOOR }, flood, findPath, walk, opaque, los, ray, noticeRate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Logic = api;
})(typeof window !== 'undefined' ? window : globalThis);
