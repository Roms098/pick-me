const test = require('node:test'), assert = require('node:assert');
const L = require('../www/js/logic.js');

test('100 random towns can all be completed', () => {
  for (let s = 1; s <= 100; s++) {
    const m = L.generateTown(s * 53), d = L.flood(m, m.start.cx, m.start.cy), c = m.generator;
    assert.deepEqual(m.items.filter(i => i.type === 'fuse').map(i => i.part).sort(), ['battery', 'fuel', 'keys', 'wheel']);
    for (const i of m.items) assert.ok(d[Math.floor(i.y / 24) * m.W + Math.floor(i.x / 24)] >= 0, 'item reachable, seed ' + s);
    assert.ok(L.findPath(m, m.start.cx, m.start.cy, c.x, c.y), 'car reachable, seed ' + s);
    assert.ok(m.props.filter(p => p.hide).length >= 15, 'hiding places, seed ' + s);
  }
});
test('crouching in tall grass hides you at a distance', () => {
  const b = { los: true, dist: 60, angle: 0, light: true, crouch: true };
  assert.ok(L.noticeRate(b) > 0); assert.equal(L.noticeRate({ ...b, grass: true }), 0);
});
test('every town has a graveyard, one lit house and four houses to search', () => {
  for (let s = 1; s <= 30; s++) { const m = L.generateTown(s * 7); assert.equal(m.houses.length, 4); assert.ok(m.props.filter(p => p.type === 'grave').length > 5); assert.equal(m.houses.filter(h => h.lit).length, 1); }
});
