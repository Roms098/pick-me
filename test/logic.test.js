const test = require('node:test'), assert = require('node:assert');
const L = require('../www/js/logic.js');

test('200 random hospitals can all be completed', () => {
  for (let s = 1; s <= 200; s++) {
    const m = L.generate(s * 101), d = L.flood(m, m.start.cx, m.start.cy), at = (x, y) => d[y * m.W + x];
    const fuses = m.items.filter(i => i.type === 'fuse');
    assert.equal(fuses.length, 5);
    for (const i of m.items) assert.ok(at(Math.floor(i.x / 24), Math.floor(i.y / 24)) >= 0, 'item reachable, seed ' + s);
    for (const p of m.props) if (p.hide || p.search || p === m.generator || p === m.shutter) {
      let ok = false;
      for (let j = -1; j <= p.h; j++) for (let i = -1; i <= p.w; i++) if ((i < 0 || i >= p.w) !== (j < 0 || j >= p.h) && at(p.x + i, p.y + j) >= 0) ok = true;
      assert.ok(ok, p.type + ' reachable, seed ' + s);
    }
    assert.ok(m.props.filter(p => p.hide).length >= 8, 'enough hiding places, seed ' + s);
    for (let i = 0; i < m.g.length; i++) if (m.g[i] && !m.block[i]) assert.ok(d[i] >= 0);
  }
});
test('same seed gives the same hospital', () => {
  assert.deepEqual(L.generate(7).items, L.generate(7).items);
});
test('paths are walkable and stop beside a solid goal', () => {
  const m = L.generate(5), h = m.props.find(p => p.hide === 'locker');
  const p = L.findPath(m, m.start.cx, m.start.cy, h.x, h.y);
  assert.ok(p.length);
  for (const [x, y] of p) assert.ok(L.walk(m, x, y));
  const e = p[p.length - 1]; assert.equal(Math.abs(e[0] - h.x) + Math.abs(e[1] - h.y), 1);
});
test('closed doors block sight, open doors do not', () => {
  const m = L.generate(9), d = m.doors[0], c = [d.x * 24 + 12, d.y * 24 + 12], o = d.vert ? [30, 0] : [0, 30];
  const see = () => L.los(m, c[0] - o[0], c[1] - o[1], c[0] + o[0], c[1] + o[1]);
  assert.equal(see(), false); d.open = 1; assert.equal(see(), true);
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
test('a path exists to every item in 40 hospitals, diagonal last steps included', () => {
  for (let s = 1; s <= 40; s++) { const m = L.generate(s * 13); for (const i of m.items) assert.ok(L.findPath(m, m.start.cx, m.start.cy, Math.floor(i.x / 24), Math.floor(i.y / 24)), 'seed ' + s); }
});
