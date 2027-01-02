// The ruined high-rises: enough of them, all reachable, nothing cut off, and the truck still gets out.
const test = require('node:test'), assert = require('node:assert'), L = require('../www/js/logic.js');
for (let s = 1; s <= 8; s++) test('high-rises can be entered, seed ' + s * 31, () => {
  const m = L.generateWorld(s * 31, 'town'), n = m.houses.length, items = JSON.stringify(m.items); L.highrise(m); const d = L.flood(m, m.start.cx, m.start.cy), I = (x, y) => y * m.W + x, up = m.houses.filter(h => h.spire); assert.ok(m.houses.length >= n + 8);
  assert.ok(up.length >= 8, 'only ' + up.length); assert.equal(JSON.stringify(m.items), items); for (const z of m.zones) assert.ok(up.some(h => L.zoneAt(m, h.x, h.y) === z.kind), 'none in ' + z.kind);
  for (let i = 0; i < m.g.length; i++) if (m.g[i] && !m.block[i]) assert.ok(d[i] >= 0, 'sealed off at ' + i % m.W + ',' + (i / m.W | 0));
  m.props.forEach((o, i) => { assert.equal(o.id, i); if (o.search) { let ok = false; for (let a = -1; a <= o.w; a++) for (let b = -1; b <= o.h; b++) if (d[I(o.x + a, o.y + b)] >= 0) ok = true; assert.ok(ok, o.type); } });
  m.doors.forEach((q, i) => { assert.equal(m.doorAt[I(q.x, q.y)], i); assert.equal(m.g[I(q.x, q.y)], 2); }); assert.ok(m.props.filter(o => o.type === 'stairs').length >= up.length * 0.8, 'stairs ' + m.props.filter(o => o.type === 'stairs').length + ' of ' + up.length);
  const wide = L.flood(L.roomy(m), m.truck.x + 1, m.truck.y + 1); for (const e of m.exits) assert.ok(wide[I(e.x, e.y)] >= 0);
});
