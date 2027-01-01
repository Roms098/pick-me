const test = require('node:test'), assert = require('node:assert');
const L = require('../www/js/logic.js'), KINDS = Object.keys(L.MAPS);

for (const k of KINDS) test('the whole land is joined up, starting in ' + k, () => {
  for (let s = 1; s <= 5; s++) {
    const m = L.generateWorld(s * 97, k), d = L.flood(m, m.start.cx, m.start.cy), why = k + ' seed ' + s, at = o => L.zoneAt(m, Math.floor(o.x / 24), Math.floor(o.y / 24));
    for (let i = 0; i < m.g.length; i++) if (m.g[i] && !m.block[i]) assert.ok(d[i] >= 0, 'nothing sealed off, ' + why + ' at ' + i % m.W + ',' + (i / m.W | 0));
    const parts = m.items.filter(i => i.type === 'part'); assert.deepEqual(parts.map(i => i.part).sort(), ['battery', 'fuel', 'keys', 'wheel'], why);
    const where = parts.map(at); assert.equal(new Set(where).size, 4, 'one part per place, ' + why); assert.ok(where.includes(k), 'one close to home, ' + why);
    assert.equal(L.zoneAt(m, m.start.cx, m.start.cy), k); assert.equal(L.zoneAt(m, m.truck.x, m.truck.y), k); assert.equal(m.props.filter(o => o.type === 'mycar').length, 1);
    assert.equal(new Set(m.items.filter(i => i.type === 'pills').map(at)).size, 6, 'pills in every place, ' + why);
    m.props.forEach((o, i) => { assert.equal(o.id, i); assert.ok(m.block[o.y * m.W + o.x], 'prop stands on its tile'); }); m.doors.forEach((q, i) => { assert.equal(m.doorAt[q.y * m.W + q.x], i); assert.equal(m.g[q.y * m.W + q.x], L.DOOR); });
    for (const h of m.houses) assert.ok(m.rooms.filter(r => r.house === h.id).length === 2); for (const e of m.exits) assert.ok(d[e.y * m.W + e.x] >= 0, 'way out, ' + why); const wide = L.flood(L.roomy(m), m.truck.x + 1, m.truck.y + 1); for (const e of m.exits) assert.ok(wide[e.y * m.W + e.x] >= 0, 'the truck fits all the way, ' + why);
  }
});
test('all six places are in it and the same seed gives the same land', () => {
  const a = L.generateWorld(7, 'town'), b = L.generateWorld(7, 'town'); assert.deepEqual(a.zones.map(z => z.kind).sort(), KINDS.slice().sort()); assert.ok(a.houses.length >= 28); assert.deepEqual(a.items, b.items); assert.deepEqual(a.props, b.props);
});
