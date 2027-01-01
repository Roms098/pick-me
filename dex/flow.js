/* Order flow from real swaps: how much was sold and bought at each price. Ported from the owner's ptesting project (app/orderflow.py).
   A DEX pool has no order book, so this is finished trades only. Nothing is estimated: a candle without trades stays empty. */
(function (root) {
  'use strict';
  const IMB = 3, IMB_MIN = 5, STACK = 3, BIG_N = 8;
  function tick(lo, hi, rows) { const span = hi - lo > 0 ? hi - lo : Math.abs(hi) * .02 || 1, raw = span / Math.max(1, rows), p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].map(m => m * p).find(v => v >= raw * (1 - 1e-9)) || 10 * p; }
  // trades: [{ at, buy, usd, mc }]. Bars come back oldest first, each with its price levels from high to low.
  function build(trades, sec, max = 12, rows = 16) {
    const ms = sec * 1000, by = new Map(); for (const t of trades) { if (!(t.usd > 0) || !(t.mc > 0)) continue; const k = Math.floor(t.at / ms) * ms; by.has(k) ? by.get(k).push(t) : by.set(k, [t]); }
    const last = Math.max(...by.keys()); if (!by.size) return { bars: [], step: 0 }; const keys = Array.from({ length: max }, (_, i) => last - (max - 1 - i) * ms).filter(k => k >= Math.min(...by.keys())), seen = keys.flatMap(k => by.get(k) || []), lo = Math.min(...seen.map(t => t.mc)), hi = Math.max(...seen.map(t => t.mc)), step = tick(lo, hi, rows);
    const bars = keys.map(k => {
      const l = (by.get(k) || []).slice().sort((a, b) => a.at - b.at), at = new Map(); let buy = 0, sell = 0;
      for (const t of l) { const i = Math.floor(t.mc / step + 1e-9), c = at.get(i) || { i, buy: 0, sell: 0 }; c[t.buy ? 'buy' : 'sell'] += t.usd; at.set(i, c); t.buy ? buy += t.usd : sell += t.usd; }
      const levels = []; if (l.length) for (let i = Math.max(...at.keys()); i >= Math.min(...at.keys()); i--) levels.push(at.get(i) || { i, buy: 0, sell: 0 });
      for (const c of levels) { c.B = c.buy >= IMB_MIN && c.buy >= IMB * (at.get(c.i - 1)?.sell || 0); c.S = c.sell >= IMB_MIN && c.sell >= IMB * (at.get(c.i + 1)?.buy || 0); } // one side at least 3 times the other side one level away
      const poc = levels.length ? levels.reduce((a, c) => c.buy + c.sell > a.buy + a.sell ? c : a).i : null, run = s => { let n = 0, m = 0; for (const c of levels) { n = c[s] ? n + 1 : 0; m = Math.max(m, n); } return m; };
      return { t: k, n: l.length, buy, sell, delta: buy - sell, total: buy + sell, levels, poc, stackB: run('B') >= STACK, stackS: run('S') >= STACK, ...(l.length ? { o: l[0].mc, c: l[l.length - 1].mc, h: Math.max(...l.map(t => t.mc)), l: Math.min(...l.map(t => t.mc)) } : {}) };
    });
    return { bars, step, lo, hi };
  }
  function big(trades) { // at least 3 times the usual trade and in the top tenth; nothing until there are 8 trades
    if (trades.length < BIG_N) return { min: null, l: [] }; const s = trades.map(t => t.usd).sort((a, b) => a - b), min = Math.max(3 * s[s.length >> 1], s[Math.ceil(.9 * s.length) - 1]); return { min, l: trades.filter(t => t.usd >= min).sort((a, b) => b.usd - a.usd).slice(0, 30) };
  }
  function sum(trades, since) { const l = trades.filter(t => t.at >= since), buy = l.reduce((a, t) => a + (t.buy ? t.usd : 0), 0), sell = l.reduce((a, t) => a + (t.buy ? 0 : t.usd), 0); return { n: l.length, buy, sell, net: buy - sell, share: buy + sell ? buy / (buy + sell) : null }; }
  const api = { build, big, sum, tick }; if (typeof module !== 'undefined') module.exports = api; else root.Flow = api;
})(typeof window === 'undefined' ? globalThis : window);
