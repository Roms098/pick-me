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
    locker:   { w: 1, h: 1, solid: 1, opaque: 1, hide: 'locker', wall: 1 },
    bed:      { w: 1, h: 2, solid: 1, hide: 'bed', wall: 1 },
    gurney:   { w: 2, h: 1, solid: 1, hide: 'gurney' },
    cabinet:  { w: 1, h: 1, solid: 1, search: 1, wall: 1 },
    shelf:    { w: 2, h: 1, solid: 1, opaque: 1, wall: 1 },
    sink:     { w: 1, h: 1, solid: 1, wall: 1 },
    desk:     { w: 2, h: 1, solid: 1, search: 1 },
    slab:     { w: 1, h: 2, solid: 1 },
    optable:  { w: 1, h: 2, solid: 1, hide: 'bed' },
    drawers:  { w: 2, h: 1, solid: 1, opaque: 1, wall: 1 },
    iv:       { w: 1, h: 1 },
    chair:    { w: 1, h: 1 },
    generator:{ w: 2, h: 1, solid: 1, wall: 1 },
    shutter:  { w: 2, h: 1, solid: 1, wall: 1 },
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
    tent:     { w: 2, h: 2, solid: 1, hide: 'bush' },
  };
  const SETS = {
    ward:    ['bed', 'bed', 'bed', 'bed', 'iv', 'iv', 'cabinet', 'locker', 'chair'],
    surgery: ['optable', 'iv', 'cabinet', 'cabinet', 'sink', 'sink', 'locker', 'gurney'],
    morgue:  ['drawers', 'drawers', 'drawers', 'slab', 'slab', 'locker', 'gurney'],
    office:  ['desk', 'desk', 'shelf', 'locker', 'cabinet', 'chair', 'chair'],
    storage: ['shelf', 'shelf', 'shelf', 'locker', 'locker', 'cabinet', 'cabinet'],
    power:   ['shelf', 'locker', 'locker', 'cabinet'],
    exit:    ['locker', 'gurney', 'cabinet', 'chair'],
    start:   ['bed', 'bed', 'locker', 'cabinet', 'iv'],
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
      if (p.solid) {
        cells.forEach(c => { map.block[c] = 1; });
        const f = flood(map, start.cx, start.cy); let n = 0;
        for (let i = 0; i < f.length; i++) if (f[i] >= 0) n++;
        const usable = q => beside(q).some(c => f[c] >= 0);
        if (n !== open - cells.length || !usable({ x, y, w: p.w, h: p.h }) || !map.props.every(q => !(q.hide || q.search || q.type === 'generator' || q.type === 'shutter') || usable(q))) { cells.forEach(c => { map.block[c] = 0; }); return null; }
        open -= cells.length;
        if (p.opaque) cells.forEach(c => { map.opq[c] = 1; });
      }
      cells.forEach(c => { taken[c] = 1; });
      const o = { type, x, y, w: p.w, h: p.h, hide: p.hide || null, search: p.search ? 1 : 0, room: room ? room.id : -1, id: map.props.length };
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

  function build(seed) {
    const R = rng(seed), ri = (a, b) => a + Math.floor(R() * (b - a + 1));
    const W = 60, H = 44, g = new Uint8Array(W * H), leaves = [], I = (x, y) => y * W + x;
    const carve = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) g[I(i, j)] = FLOOR; };
    (function split(x, y, w, h, depth) {
      const cw = depth === 0 ? 3 : 2, canV = w >= 14 + cw, canH = h >= 14 + cw;
      if (!canV && !canH) { leaves.push({ x, y, w, h }); return; }
      if (canV && (!canH || w * 0.8 > h * (0.7 + R() * 0.6))) {
        const c = ri(7, w - 7 - cw); carve(x + c, y, cw, h);
        split(x, y, c, h, depth + 1); split(x + c + cw, y, w - c - cw, h, depth + 1);
      } else {
        const c = ri(7, h - 7 - cw); carve(x, y + c, w, cw);
        split(x, y, w, c, depth + 1); split(x, y + c + cw, w, h - c - cw, depth + 1);
      }
    })(1, 1, W - 2, H - 2, 0);

    const corridor = g.slice(), rooms = [], doors = [];
    for (const l of leaves) {
      const r = { x: l.x + 1, y: l.y + 1, w: l.w - 2, h: l.h - 2, id: rooms.length };
      r.cx = r.x + (r.w >> 1); r.cy = r.y + (r.h >> 1);
      rooms.push(r); carve(r.x, r.y, r.w, r.h);
    }
    for (const r of rooms) {
      const sides = [[], [], [], []];
      for (let i = r.x + 1; i < r.x + r.w - 1; i++) {
        if (r.y >= 2 && corridor[I(i, r.y - 2)]) sides[0].push([i, r.y - 1]);
        if (r.y + r.h + 1 < H && corridor[I(i, r.y + r.h + 1)]) sides[1].push([i, r.y + r.h]);
      }
      for (let j = r.y + 1; j < r.y + r.h - 1; j++) {
        if (r.x >= 2 && corridor[I(r.x - 2, j)]) sides[2].push([r.x - 1, j]);
        if (r.x + r.w + 1 < W && corridor[I(r.x + r.w + 1, j)]) sides[3].push([r.x + r.w, j]);
      }
      const ok = sides.filter(s => s.length).sort(() => R() - 0.5).slice(0, 3);
      for (const s of ok) {
        const [x, y] = s[ri(0, s.length - 1)];
        g[I(x, y)] = DOOR; doors.push({ x, y, open: 0, vert: g[I(x - 1, y)] !== WALL, hold: 0 });
      }
    }

    const map = { W, H, g, rooms, doors, props: [], block: new Uint8Array(W * H), opq: new Uint8Array(W * H), doorAt: new Int16Array(W * H).fill(-1), seed };
    doors.forEach((d, i) => { map.doorAt[I(d.x, d.y)] = i; });
    if (rooms.length < 9) return null;

    // Roles: start somewhere, exit farthest away, power in between, fuses spread out.
    const start = rooms[ri(0, rooms.length - 1)];
    const dist = flood(map, start.cx, start.cy), d = r => dist[I(r.cx, r.cy)];
    if (rooms.some(r => d(r) < 0)) return null;
    const rest = rooms.filter(r => r !== start).sort((a, b) => d(a) - d(b));
    const exit = rest.pop(), power = rest.splice(rest.length >> 1, 1)[0];
    start.type = 'start'; exit.type = 'exit'; power.type = 'power';
    const pool = ['ward', 'surgery', 'morgue', 'office', 'storage', 'ward'];
    rest.forEach((r, i) => { r.type = pool[(i + seed) % pool.length]; });

    const { place, scatter, isFloor, taken } = placer(map, start, ri);
    // Keep the spawn point clear, and check every key object fits.
    taken[I(start.cx, start.cy)] = 1;
    map.generator = scatter('generator', power, 80); map.shutter = scatter('shutter', exit, 80);
    if (!map.generator || !map.shutter) return null;
    for (const r of rooms) for (const t of SETS[r.type]) if (r.w * r.h > 30 || R() < 0.8) scatter(t, r);
    const FILL = { ward: ['gurney', 'iv', 'chair'], surgery: ['slab', 'iv', 'gurney'], morgue: ['slab', 'slab', 'gurney'], office: ['desk', 'chair', 'desk'], storage: ['gurney', 'desk', 'slab'], power: ['desk', 'gurney'], exit: ['gurney', 'chair', 'iv'], start: ['gurney', 'chair', 'iv'] };
    for (const r of rooms) for (let n = (r.w * r.h - 30) / 14; n > 0; n--) scatter(FILL[r.type][ri(0, FILL[r.type].length - 1)], r, 12);
    for (let k = 0; k < 60; k++) {
      const x = ri(2, W - 4), y = ri(2, H - 3);
      if (corridor[I(x, y)] && R() < 0.5) place(R() < 0.45 ? 'locker' : R() < 0.6 ? 'gurney' : 'chair', x, y, null);
    }

    const freeIn = r => { const a = []; for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) if (isFloor(i, j) && !taken[I(i, j)]) a.push([i, j]); return a; };
    const pick = a => a.splice(ri(0, a.length - 1), 1)[0];
    const chosen = [];
    while (chosen.length < 5) {
      const far = rest.filter(r => !chosen.includes(r)).map(r => ({ r, s: Math.min(d(r), ...chosen.map(c => Math.abs(c.cx - r.cx) + Math.abs(c.cy - r.cy))) + R() * 12 })).sort((a, b) => b.s - a.s);
      chosen.push(far[0].r);
    }
    map.items = [];
    for (const r of chosen) { const f = freeIn(r); if (!f.length) return null; const [x, y] = pick(f); map.items.push({ type: 'fuse', x: x * T + 12, y: y * T + 12 }); }
    for (const r of rooms) if (R() < 0.6) { const f = freeIn(r); if (f.length) { const [x, y] = pick(f); map.items.push({ type: R() < 0.75 ? 'bottle' : 'bandage', x: x * T + 12, y: y * T + 12 }); } }
    map.lamps = [];
    for (let k = 0; k < 400 && map.lamps.length < 14; k++) {
      const x = ri(2, W - 3), y = ri(2, H - 3);
      if (g[I(x, y)] === FLOOR && g[I(x, y - 1)] === WALL && map.lamps.every(l => Math.hypot(l.x - x, l.y - y) > 8)) map.lamps.push({ x, y, red: R() < 0.4, ph: R() * 9 });
    }
    map.start = start; map.exit = exit; map.power = power; map.corridor = corridor; map.dist = dist;
    return map;
  }

  /* ---- chapter two: a small town. Same grid and rules, so sight, sound and paths all still apply. ---- */
  const GRASS = 0, ROAD = 1, WALK = 2, DIRT = 3, INDOOR = 4;
  function buildTown(seed) {
    const R = rng(seed), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), W = 74, H = 56, I = (x, y) => y * W + x;
    const g = new Uint8Array(W * H).fill(FLOOR), gt = new Uint8Array(W * H), win = new Uint8Array(W * H), tall = new Uint8Array(W * H), rooms = [], doors = [], houses = [];
    for (let x = 0; x < W; x++) for (const y of [0, 1, H - 2, H - 1]) g[I(x, y)] = WALL;
    for (let y = 0; y < H; y++) for (const x of [0, 1, W - 2, W - 1]) g[I(x, y)] = WALL;
    const V = [ri(20, 22), ri(48, 50)], hy = ri(25, 27), set = (x, y, t) => { if (x > 1 && y > 1 && x < W - 2 && y < H - 2) gt[I(x, y)] = Math.max(gt[I(x, y)] === ROAD ? 9 : 0, 0) ? ROAD : t; };
    for (const pass of [0, 1]) {
      for (const v of V) for (let y = 2; y < H - 2; y++) for (let k = -2; k < 7; k++) { const road = k >= 0 && k < 5; if (road === !pass) set(v + k, y, road ? ROAD : WALK); }
      for (let x = 2; x < W - 2; x++) for (let k = -2; k < 7; k++) { const road = k >= 0 && k < 5; if (road === !pass) set(x, hy + k, road ? ROAD : WALK); }
    }
    const xs = [[3, V[0] - 3], [V[0] + 7, V[1] - 3], [V[1] + 7, W - 4]], ys = [[4, hy - 3], [hy + 7, H - 4]], blocks = [];
    for (const [x0, x1] of xs) for (const [y0, y1] of ys) blocks.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
    const camp = blocks.splice(ri(0, blocks.length - 1), 1)[0];
    const yard = blocks[ri(0, blocks.length - 1)]; yard.grave = 1;
    for (const b of blocks) {
      if (b.grave) continue;
      const w = Math.min(ri(11, 14), b.w - 3), h = ri(8, 10), x = b.x + ri(1, b.w - w - 1), y = b.y + ri(1, Math.max(1, b.h - h - 4)), ho = { x, y, w, h, id: houses.length, style: (houses.length + seed) % 4 };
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
    const map = { town: 1, W, H, g, gt, win, tall, rooms, doors, houses, blocks, camp, props: [], block: new Uint8Array(W * H), opq: new Uint8Array(W * H), doorAt: new Int16Array(W * H).fill(-1), seed, lamps: [], items: [] };
    doors.forEach((d, i) => { map.doorAt[I(d.x, d.y)] = i; });
    const start = { cx: V[0] + 2, cy: H - 5, x: V[0], y: H - 6, w: 5, h: 3, id: -2, type: 'start' }; map.start = start;
    const d0 = flood(map, start.cx, start.cy); if (rooms.some(r => d0[I(r.cx, r.cy)] < 0)) return null;
    const { place, scatter, isFloor, taken } = placer(map, start, ri); for (let j = -6; j < 3; j++) for (let i = -2; i < 3; i++) taken[I(start.cx + i, start.cy + j)] = 1; // a clear stretch of road to start on
    map.generator = map.shutter = place('mycar', V[1] + 1, ri(6, 12), null); if (!map.generator) return null;
    const KIT = [['homebed', 'wardrobe', 'table', 'homebed', 'shelf'], ['fridge', 'sink', 'table', 'sofa', 'cabinet', 'wardrobe']];
    for (const r of rooms) for (const t of KIT[r.id % 2]) scatter(t, r, 40);
    const fx = camp.x + (camp.w >> 1), fy = camp.y + (camp.h >> 1); for (let j = -4; j < 5; j++) for (let i = -5; i < 6; i++) if (Math.hypot(i * 0.8, j) < 4.2 + R()) gt[I(fx + i, fy + j)] = DIRT;
    map.fire = place('fire', fx, fy, null); place('tent', fx - 4, fy - 3, null); place('tent', fx + 3, fy - 2, null); place('tent', fx + 2, fy + 2, null);
    for (let y = yard.y + 2; y < yard.y + yard.h - 2; y += 3) for (let x = yard.x + 2; x < yard.x + yard.w - 1; x += 2) if (R() < 0.85) place('grave', x, y, null);
    const lit = houses[ri(0, houses.length - 1)]; lit.lit = 1;
    for (const v of V) for (const y of [8, 18, 38, 48]) { const o = place('lamp', v + (y % 4 ? 6 : -2), y, null); if (o) map.lamps.push({ x: o.x, y: o.y, post: 1, ph: R() * 9 }); }
    for (const x of [10, 36, 64]) { const o = place('lamp', x, hy - 2, null); if (o) map.lamps.push({ x: o.x, y: o.y, post: 1, ph: R() * 9 }); }
    for (let k = 0, n = 0; k < 200 && n < 8; k++) { const onV = R() < 0.5, v = V[ri(0, 1)], o = onV ? place('wreck', v + ri(0, 2), ri(4, H - 7), null) : place('wreck', ri(4, W - 8), hy + ri(0, 3), null); if (o) n++; }
    for (const h of houses) { if (R() < 0.7) place('dumpster', h.x + ri(0, h.w - 2), h.y - 1, null); }
    for (let k = 0, n = 0; k < 900 && n < 62; k++) { const x = ri(2, W - 3), y = ri(2, H - 3); if (gt[I(x, y)] === GRASS && place(R() < 0.68 ? 'tree' : 'bush', x, y, null)) n++; }
    const s1 = R() * 99, s2 = R() * 99;
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) if (gt[I(x, y)] === GRASS && !map.block[I(x, y)] && Math.sin(x * 0.45 + s1) + Math.sin(y * 0.52 + s2) + Math.sin((x + y) * 0.31 + s1) + R() * 0.8 > 0.75) tall[I(x, y)] = 1;
    const free = r => { const a = []; for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) if (isFloor(i, j) && !taken[I(i, j)]) a.push([i, j]); return a; };
    const drop = (r, type, part) => { const f = free(r); if (!f.length) return false; const [x, y] = f[ri(0, f.length - 1)]; taken[I(x, y)] = 1; map.items.push({ type, part, x: x * T + 12, y: y * T + 12 }); return true; };
    const hs = houses.slice().sort(() => R() - 0.5);
    for (const [i, part] of ['battery', 'fuel', 'keys', 'wheel'].entries()) if (!drop(rooms.filter(r => r.house === hs[i].id)[ri(0, 1)], 'fuse', part)) return null;
    for (const r of rooms) if (R() < 0.55) drop(r, R() < 0.6 ? 'bottle' : 'bandage');
    for (let k = 0; k < 5; k++) drop(blocks[ri(0, blocks.length - 1)], 'bottle');
    return map;
  }
  function generateTown(seed) { for (let i = 0; ; i++) { const m = buildTown((seed + i * 7919) >>> 0); if (m) return m; } }

  function generate(seed) { for (let i = 0; ; i++) { const m = build((seed + i * 7919) >>> 0); if (m) return m; } }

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

  const api = { T, WALL, FLOOR, DOOR, PROPS, rng, generate, generateTown, GROUND: { GRASS, ROAD, WALK, DIRT, INDOOR }, flood, findPath, walk, opaque, los, ray, noticeRate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Logic = api;
})(typeof window !== 'undefined' ? window : globalThis);
