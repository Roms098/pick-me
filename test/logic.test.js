const test = require('node:test'), assert = require('node:assert');
const L = require('../www/js/logic.js'), KINDS = Object.keys(L.MAPS);

for (const k of KINDS) test('40 random ' + k + ' maps can all be completed', () => {
  for (let s = 1; s <= 40; s++) {
    const m = L.generateTown(s * 101, k), d = L.flood(m, m.start.cx, m.start.cy), at = (x, y) => d[y * m.W + x], why = k + ' seed ' + s;
    assert.deepEqual(m.items.filter(i => i.type === 'part').map(i => i.part).sort(), ['battery', 'fuel', 'keys', 'wheel'], why);
    for (const i of m.items) { const x = Math.floor(i.x / 24), y = Math.floor(i.y / 24); assert.ok(at(x, y) >= 0, 'item reachable, ' + why); assert.ok(L.findPath(m, m.start.cx, m.start.cy, x, y), 'path to item, ' + why); }
    for (const p of m.props) if (p.hide || p.search || p.drink || p === m.truck) {
      let ok = false;
      for (let j = -1; j <= p.h; j++) for (let i = -1; i <= p.w; i++) if ((i < 0 || i >= p.w) !== (j < 0 || j >= p.h) && at(p.x + i, p.y + j) >= 0) ok = true;
      assert.ok(ok, p.type + ' reachable, ' + why);
    }
    assert.ok(m.props.filter(p => p.hide).length >= 8, 'enough hiding places, ' + why); assert.ok(m.houses.length >= 4, 'houses, ' + why); assert.ok(m.fire, 'camp, ' + why);
    for (let i = 0; i < m.g.length; i++) if (m.g[i] && !m.block[i]) assert.ok(d[i] >= 0, 'nothing sealed off, ' + why);
  }
});
test('the maps differ: ponds outdoors, most houses in the city', () => {
  const m = Object.fromEntries(KINDS.map(k => [k, L.generateTown(7, k)]));
  assert.ok(m.woods.pond && m.farm.pond && !m.city.pond); assert.ok(KINDS.every(k => k === 'city' || m.city.houses.length > m[k].houses.length));
  const trees = k => m[k].props.filter(p => p.type === 'tree').length; assert.ok(trees('woods') > trees('town') * 1.5);
});
test('same seed gives the same map', () => {
  for (const k of KINDS) { const a = L.generateTown(7, k), b = L.generateTown(7, k); assert.deepEqual(a.items, b.items); assert.deepEqual(a.props, b.props); }
});
test('paths are walkable and stop beside a solid goal', () => {
  const m = L.generateTown(5), h = m.props.find(p => p.type === 'wardrobe');
  const p = L.findPath(m, m.start.cx, m.start.cy, h.x, h.y);
  assert.ok(p.length);
  for (const [x, y] of p) assert.ok(L.walk(m, x, y));
  const e = p[p.length - 1]; assert.equal(Math.abs(e[0] - h.x) + Math.abs(e[1] - h.y), 1);
});
test('closed doors block sight, open doors do not', () => {
  const m = L.generateTown(9), d = m.doors[0], c = [d.x * 24 + 12, d.y * 24 + 12], o = d.vert ? [30, 0] : [0, 30];
  const see = () => L.los(m, c[0] - o[0], c[1] - o[1], c[0] + o[0], c[1] + o[1]);
  d.open = 0; assert.equal(see(), false); d.open = 1; assert.equal(see(), true);
});
test('noticing: hidden, behind, blind and crouched players are harder to see', () => {
  const b = { los: true, dist: 130, angle: 0, light: true };
  assert.ok(L.noticeRate(b) > 0);
  assert.equal(L.noticeRate({ ...b, hidden: true }), 0);
  assert.equal(L.noticeRate({ ...b, angle: 2 }), 0);
  assert.equal(L.noticeRate({ ...b, blind: true }), 0);
  assert.equal(L.noticeRate({ ...b, los: false }), 0);
  assert.ok(L.noticeRate({ ...b, crouch: true }) < L.noticeRate(b));
  assert.equal(L.noticeRate({ ...b, dist: 160, light: false }), 0);
});
