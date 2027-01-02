// A wall round every district, with open gates: everything that could be reached still can, on foot and by truck.
const test = require('node:test'), assert = require('node:assert'), L = require('../www/js/logic.js');
for (let s = 1; s <= 8; s++) test('districts are walled and joined, seed ' + s * 7, () => {
  const m = L.highrise(L.generateWorld(s * 7, 'town')), d0 = L.flood(m, m.start.cx, m.start.cy), items = JSON.stringify(m.items); L.fence(m); const d = L.flood(m, m.start.cx, m.start.cy), wide = L.flood(L.roomy(m), m.truck.x + 1, m.truck.y + 1);
  assert.equal(JSON.stringify(m.items), items); for (let i = 0; i < d.length; i++) if (d0[i] >= 0 && !m.wallAt[i]) assert.ok(d[i] >= 0, 'cut off at ' + i % m.W + ',' + (i / m.W | 0));
  for (const z of m.zones) {
    const g = m.gates.filter(q => q.zone === z.kind), n = m.fence.filter(q => q.zone === z.kind).length, sides = (z.x > 0) + (z.x + z.w < m.W - 1), inner = z.w + sides * z.h, open = g.reduce((a, q) => a + q.b - q.a, 0);
    assert.ok(g.length >= 2, z.kind + ' gates ' + g.length); assert.ok(n > (inner - open) * 0.7, z.kind + ' wall ' + n + ' of ' + (inner - open));
    assert.ok(g.some(q => { for (let i = q.a; i < q.b; i++) if (wide[q.v ? i * m.W + q.at : q.at * m.W + i] >= 0) return true; }), 'no truck gate in ' + z.kind);
    for (const q of g) { let f = 0; for (let i = q.a; i < q.b; i++) if (d[q.v ? i * m.W + q.at : q.at * m.W + i] >= 0) f++; assert.ok(f >= 2, z.kind + ' gate shut'); }
  }
  for (const e of m.exits) assert.ok(wide[e.y * m.W + e.x] >= 0);
});
