/* Live prices for the practice account. Reads public price feeds, never sends an order.
   DexScreener: prices, volume, trades per minute. GeckoTerminal: new and trending coins, holders, candles, trades. Binance: SOL price. Solana: who can still mint or freeze.
   RugCheck: holders, creator, locked liquidity, danger flags. PumpPortal: new Pump.fun coins the moment they are created. Both were first used in the owner's ptesting project. */
(function (root) {
  'use strict';
  const DS = 'https://api.dexscreener.com', GT = 'https://api.geckoterminal.com/api/v2/networks/solana', RPC = 'https://solana-rpc.publicnode.com', RC = 'https://api.rugcheck.xyz/v1/tokens', PP = 'wss://pumpportal.fun/api/data', BN = 'https://data-api.binance.vision/api/v3/ticker/24hr?symbol=SOLUSDT';
  const VENUE = { pumpfun: 'Pump.fun', pumpswap: 'PumpSwap', raydium: 'Raydium', launchlab: 'LetsBonk', moonshot: 'Moonshot', meteora: 'Meteora', meteoradbc: 'Believe', orca: 'Orca' }, CURVE = ['pumpfun', 'launchlab', 'moonshot', 'meteoradbc'];
  const num = x => { const n = Number(x); return Number.isFinite(n) ? n : 0; }, MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/, SOL = 'So11111111111111111111111111111111111111112';
  const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').trim().slice(0, n);

  /* DexScreener pairs to the fields the market needs. One entry per token: its deepest pool, or its curve. */
  function parsePairs(pairs, sol, now = Date.now()) {
    const best = new Map();
    for (const p of pairs || []) {
      const ca = p?.baseToken?.address; if (p?.chainId !== 'solana' || !MINT.test(ca) || ca === SOL || !(num(p.priceUsd) > 0)) continue;
      const o = best.get(ca); if (!o || num(p.liquidity?.usd) > num(o.liquidity?.usd)) best.set(ca, p);
    }
    return [...best].map(([ca, p]) => {
      const mc = num(p.marketCap) || num(p.fdv); if (mc < 100) return null; // broken or dead listing
      const curve = CURVE.includes(p.dexId), born = Math.min(now, num(p.pairCreatedAt) || now), x = Math.sqrt(32.19 * mc / sol), bond = curve ? Math.max(0, Math.min(99, Math.round((x - 30) / 0.85))) : 100; // pump.fun curve: 30 SOL virtual start, full at +85
      const ch = k => num(p.priceChange?.[k]) / 100, soc = [...new Set([...(p.info?.socials || []).map(s => ({ twitter: 'X', telegram: 'TG' })[s.type || s.platform]).filter(Boolean), ...((p.info?.websites || []).length ? ['WEB'] : [])])], img = String(p.info?.imageUrl || '');
      return { ca, pool: p.pairAddress, sym: clean(p.baseToken.symbol, 14) || '?', name: clean(p.baseToken.name, 40), img: /^https:\/\/[\w.-]*dexscreener\.com\//.test(img) ? img : '', price: num(p.priceUsd), mc, liq: curve && !num(p.liquidity?.usd) ? 2 * x * sol : num(p.liquidity?.usd), venue: VENUE[p.dexId] || clean(p.dexId, 14), born,
        stage: now - born > 864e5 ? 'old' : curve ? (bond >= 45 ? 'final' : 'new') : 'migrated', bond, soc, c5: ch('m5'), c60: ch('h1'), c360: ch('h6'), c1440: ch('h24'), v5: num(p.volume?.m5), v60: num(p.volume?.h1), v24: num(p.volume?.h24), b5: num(p.txns?.m5?.buys), s5: num(p.txns?.m5?.sells), b60: num(p.txns?.h1?.buys), s60: num(p.txns?.h1?.sells) };
    }).filter(Boolean);
  }
  const mintsOf = j => (j?.data || []).map(d => String(d.relationships?.base_token?.data?.id || '').replace(/^solana_/, '')).filter(m => MINT.test(m) && m !== SOL);
  function parseInfo(j) { // holder count, top-10 share, and whether more coins can be minted or wallets frozen
    const a = j?.data?.attributes || {}, h = a.holders || {}, d = h.distribution_percentage || {}, off = v => v === 'no' || v === false ? true : v === 'yes' || v === true ? false : null, top = d.top_10 == null ? null : num(d.top_10);
    return { holders: h.count == null ? null : num(h.count), top10: top, dev: a.developer_holding_percentage == null ? null : num(a.developer_holding_percentage), mint: off(a.mint_authority), freeze: off(a.freeze_authority), dist: top == null ? null : Object.entries(d).map(([k, v]) => [k.replace(/_/g, ' '), num(v)]) };
  }
  function parseReport(j, pool, curve) { // RugCheck's full report, cut down to what PYDEX shows. Pools and lockers are not holders
    if (!j || !j.token || !(num(j.token.supply) > 0)) return null; const kn = j.knownAccounts || {}, kind = h => (kn[h.owner] || kn[h.address] || {}), held = (j.topHolders || []).filter(h => !['AMM', 'LOCKER'].includes(kind(h).type)), mk = (j.markets || []).find(m => m.pubkey === pool), ext = j.token_extensions || {}, lp = mk?.lp?.lpLockedPct;
    const danger = (j.risks || []).filter(r => r.level === 'danger' && !(curve && /LP|liquidity/i.test(r.name))).map(r => clean(r.name, 50)); if (j.rugged) danger.unshift('RugCheck marked it as rugged'); if (ext.nonTransferable) danger.unshift('It cannot be sold'); if (ext.permanentDelegate) danger.unshift('Its maker can take coins from any wallet'); if (ext.defaultAccountState === 'frozen' || ext.defaultAccountState?.state === 'frozen') danger.unshift('New wallets start frozen'); if (num(j.transferFee?.pct) > 0) danger.unshift(`Every transfer costs ${num(j.transferFee.pct)}%`);
    return { holders: num(j.totalHolders) || null, top10: held.length || (j.topHolders || []).length ? held.slice(0, 10).reduce((a, h) => a + num(h.pct), 0) : null, dev: j.creator ? num(j.creatorBalance) / num(j.token.supply) * 100 : null, mint: j.token.mintAuthority == null, freeze: j.token.freezeAuthority == null, ...(lp == null || curve ? {} : { lp: Math.round(num(lp)) }),
      rc: { score: num(j.score_normalised), danger: [...new Set(danger)].slice(0, 6), warn: (j.risks || []).filter(r => r.level === 'warn').map(r => clean(r.name, 50)).slice(0, 6), made: Array.isArray(j.creatorTokens) ? j.creatorTokens.length : null, at: Date.now() }, who: (j.topHolders || []).slice(0, 20).map(h => ({ a: clean(h.owner || h.address, 44), pc: num(h.pct), tag: clean(h.owner === j.creator ? 'Creator' : kind(h).name || '', 24) })) };
  }
  function parseNew(d, sol, now = Date.now()) { // PumpPortal's "coin created" message: real first price and the creator's own first buy
    if (d?.txType !== 'create' || d.pool !== 'pump' || !MINT.test(d.mint) || !(num(d.vTokensInBondingCurve) > 0) || !(num(d.marketCapSol) > 0)) return null; const price = num(d.vSolInBondingCurve) / num(d.vTokensInBondingCurve) * sol, mc = num(d.marketCapSol) * sol, usd = num(d.solAmount) * sol;
    return { it: { ca: d.mint, pool: String(d.bondingCurveKey || ''), sym: clean(d.symbol, 14) || '?', name: clean(d.name, 40), img: '', price, mc, liq: 2 * num(d.vSolInBondingCurve) * sol, venue: 'Pump.fun', born: now, stage: 'new', bond: Math.max(0, Math.min(99, Math.round((num(d.vSolInBondingCurve) - 30) / .85))), soc: [], c5: 0, c60: 0, c360: 0, c1440: 0, v5: usd, v60: usd, v24: usd, b5: usd ? 1 : 0, s5: 0, b60: usd ? 1 : 0, s60: 0 }, dev: num(d.initialBuy) / (mc / price) * 100 };
  }
  const parseMints = (j, cas) => (j?.result?.value || []).map((a, i) => [cas[i], a?.data?.parsed?.info]).filter(x => x[1]).map(([ca, d]) => [ca, { mint: d.mintAuthority == null, freeze: d.freezeAuthority == null }]); // the chain itself: no authority means nobody can
  const parseCandles = (j, sup) => (j?.data?.attributes?.ohlcv_list || []).map(([t, o, h, l, c, v]) => ({ t: t * 1000, o: o * sup, h: h * sup, l: l * sup, c: c * sup, v })).sort((a, b) => a.t - b.t);
  const parseTrades = (j, sup, sol) => (j?.data || []).map(d => [d, d.attributes]).map(([d, a]) => ({ at: Date.parse(a.block_timestamp), buy: a.kind === 'buy', mc: num(a.kind === 'buy' ? a.price_to_in_usd : a.price_from_in_usd) * sup, usd: num(a.volume_in_usd), sol: num(a.volume_in_usd) / sol, id: d.id || a.tx_hash + a.kind + a.volume_in_usd, who: String(a.tx_from_address).replace(/^(.{4}).*(.{4})$/, '$1…$2') })).filter(x => x.at && x.mc > 0);

  /* ---------- fetching, kept under each site's free limit ---------- */
  const GAP = { DexScreener: 1000, GeckoTerminal: 6500, Binance: 1000, Solana: 3000, RugCheck: 2200, PumpPortal: 1000 };
  let Sim, on = false, gen = 0, want = new Map(), turn = 0, timers = [], get = (...a) => root.fetch(...a);
  const H = {}, reset = () => { for (const k in GAP) H[k] = { ms: [], ok: 0, err: '', next: 0, q: [], busy: false }; }; reset();
  function ask(host, url, first, body) { return new Promise((res, rej) => { const q = H[host].q; if (q.length > 12) return rej(Error('busy')); first ? q.unshift({ url, res, rej, body }) : q.push({ url, res, rej, body }); }); }
  async function pump(host) {
    const h = H[host]; if (h.busy || !h.q.length || Date.now() < h.next) return; h.busy = true; h.next = Date.now() + GAP[host]; const { url, res, rej, body } = h.q.shift(), t0 = performance.now(), ab = new AbortController(), to = setTimeout(() => ab.abort(), 9000);
    try { const r = await get(url, { signal: ab.signal, referrerPolicy: 'no-referrer', credentials: 'omit', ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) }); if (r.status === 429) { h.next = Date.now() + (host === 'GeckoTerminal' ? 0 : 20000); throw Error('too many requests, waiting'); } if (!r.ok) throw Error('error ' + r.status); const j = await r.json(); h.ms.unshift(Math.round(performance.now() - t0)); h.ms.length = Math.min(24, h.ms.length); h.ok = Date.now(); h.err = ''; h.bad = 0; res(j); } catch (e) { h.err = e.name === 'AbortError' ? 'no answer' : /fetch|network|load failed/i.test(e.message) ? 'cannot connect' : e.message; h.bad = (h.bad || 0) + 1; h.next = Math.max(h.next, Date.now() + Math.min(60000, (host === 'GeckoTerminal' ? 10000 : 2000) * h.bad)); // a refused request often carries no reason, so wait longer each time
      rej(e); } finally { clearTimeout(to); h.busy = false; }
  }
  const soft = (p, f, no) => { const g = gen; p.then(j => { if (on && g === gen) f(j); }).catch(() => { if (on && g === gen && no) no(); }); };
  const add = ms => { for (const m of ms) if (!want.has(m)) want.set(m, Date.now()); };
  function prices() { // tokens you hold or look at in every request, the others in turn
    const S = Sim.S; if (!S || !S.live || H.DexScreener.q.length > 1) return; Sim.pin(api.pins()); const first = new Set([...S.w.pos.map(p => p.tid), ...S.orders.map(o => o.tid), ...S.alerts.map(a => a.tid), ...(S.view ? [S.view] : [])].map(id => Sim.tok(id)?.ca).filter(Boolean)); for (const c of api.pins()) first.add(c); for (const [m, at] of hot) Date.now() - at > 90000 ? hot.delete(m) : first.add(m); const must = [...first].slice(0, 20);
    for (const [m, at] of want) if (!Sim.find(m) && Date.now() - at > 60000) want.delete(m);
    for (const t of S.tokens) if (!want.has(t.ca)) want.set(t.ca, Date.now());
    const rest = [...want.keys()].filter(m => !must.includes(m)), n = 30 - must.length, list = [...must, ...Array.from({ length: Math.min(n, rest.length) }, (_, i) => rest[(turn + i) % rest.length])]; turn = rest.length ? (turn + n) % rest.length : 0;
    if (list.length) soft(ask('DexScreener', `${DS}/tokens/v1/solana/${list.join(',')}`), j => { const l = parsePairs(Array.isArray(j) ? j : j.pairs, S.sol); const q = (Array.isArray(j) ? j : j.pairs || []).find(p => p.quoteToken?.address === SOL && num(p.priceNative) > 0 && num(p.liquidity?.usd) > 20000); if (q && Date.now() - H.Binance.ok > 30000) S.sol = num(q.priceUsd) / num(q.priceNative); Sim.feed(l, Date.now()); });
  }
  const finds = () => { soft(ask('GeckoTerminal', `${GT}/new_pools?page=1`), j => add(mintsOf(j))); };
  function powers() { const S = Sim.S; if (!S.live || H.Solana.q.length) return; const l = S.tokens.filter(t => t.mint == null && Date.now() - (t.mintAt || 0) > 60000).slice(0, 10); if (!l.length) return; l.forEach(t => { t.mintAt = Date.now(); }); const cas = l.map(t => t.ca); soft(ask('Solana', RPC, false, { jsonrpc: '2.0', id: 1, method: 'getMultipleAccounts', params: [cas, { encoding: 'jsonParsed', commitment: 'confirmed' }] }), j => parseMints(j, cas).forEach(([ca, d]) => Sim.info(ca, d))); }
  let li = 0; const lists = () => soft(ask('DexScreener', DS + ['/token-profiles/latest/v1', '/token-boosts/latest/v1', '/token-profiles/latest/v1', '/token-boosts/top/v1'][li++ % 4]), j => add((Array.isArray(j) ? j : []).filter(x => x.chainId === 'solana' && MINT.test(x.tokenAddress)).map(x => x.tokenAddress)));
  let sw = 0; const swaps = () => { const i = sw++ % 4; soft(ask('GeckoTerminal', `${GT}/dexes/pumpswap/pools?page=${1 + (i >> 1)}&sort=${i % 2 ? 'h24_tx_count_desc' : 'h24_volume_usd_desc'}`), j => add(mintsOf(j))); }; // the busiest PumpSwap coins
  let tr = 0; const trends = () => { soft(ask('GeckoTerminal', `${GT}/trending_pools?duration=${['5m', '1h', '6h'][tr++ % 3]}`), j => add(mintsOf(j))); };
  /* safety report, for the coin you look at, coins you hold, then the ones closest to being bought */
  function reports() {
    const S = Sim.S; if (!S || !S.live || H.RugCheck.q.length) return; const now = Date.now(), mine = new Set([S.view, ...S.w.pos.map(p => p.tid)]), due = t => now - (t.rcAt || 0) > (!t.rc ? 60000 : t.stage === 'old' ? 3600000 : mine.has(t.id) || t.rc.at < t.migratedAt ? 120000 : 600000), need = t => t.fails.filter(i => !Sim.unknown(t, i)).length;
    const t = S.tokens.filter(t => !t.rugged && due(t) && now - t.seen < 30000).sort((a, b) => (b.id === S.view) - (a.id === S.view) || mine.has(b.id) - mine.has(a.id) || !!a.rc - !!b.rc || need(a) - need(b) || b.v5 - a.v5)[0];
    if (t) report(t);
  }
  function report(t) { t.rcAt = Date.now(); const curve = t.stage === 'new' || t.stage === 'final', p = ask('RugCheck', `${RC}/${t.ca}/report`, true); soft(p, j => { const d = parseReport(j, t.pool, curve); if (!d) return; for (const k in d) if (d[k] == null) delete d[k]; Sim.info(t.ca, d); }); return p; }
  const look = t => Promise.race([report(t).catch(() => {}), new Promise(r => setTimeout(r, 6000))]); // now, for a real purchase; gives up after 6 s and the review says so
  let ws = null, wsN = 0, wsT = 0; const hot = new Map(); // coins that just left the curve, priced first
  function portal() {
    const W = root.WebSocket; if (!W) { H.PumpPortal.err = 'not available here'; return; } const g = gen, t0 = performance.now(), h = H.PumpPortal; let s; const again = () => { if (ws !== s || g !== gen || !on) return; ws = null; h.err = 'cannot connect'; wsT = setTimeout(portal, Math.min(120000, 3000 * 2 ** wsN++)); };
    try { s = ws = new W(PP); } catch { ws = s = undefined; return again(); }
    s.onopen = () => { if (ws !== s) return; h.ms.unshift(Math.round(performance.now() - t0)); h.ok = Date.now(); h.err = ''; for (const method of ['subscribeNewToken', 'subscribeMigration']) s.send(JSON.stringify({ method })); };
    s.onmessage = e => { if (ws !== s || g !== gen || !on) return; let d; try { d = JSON.parse(e.data); } catch { return; } if (!d || !MINT.test(d.mint)) return; wsN = 0; h.ok = Date.now(); h.err = ''; const S = Sim.S; if (d.txType === 'migrate') { add([d.mint]); hot.set(d.mint, Date.now()); if (hot.size > 8) hot.delete(hot.keys().next().value); return; } const n = parseNew(d, S.sol); if (n && !Sim.find(d.mint)) { add([d.mint]); Sim.feed([n.it], Date.now()); Sim.info(d.mint, { dev: n.dev, early: true }); } };
    s.onclose = again; s.onerror = () => { try { s.close(); } catch { /* already closed */ } };
  }
  function facts() { // GeckoTerminal fills in holders where RugCheck had nothing
    const S = Sim.S; if (!S || !S.live || H.GeckoTerminal.q.length > 0) return; const now = Date.now(), t = S.tokens.filter(t => !t.rugged && !t.rc && t.rcAt && now - t.rcAt > 8000 && now - t.infoAt > (t.top10 == null ? 90000 : 600000) && (t.id === S.view || (!t.off && t.fails.every(i => Sim.unknown(t, i))) || t.fails.length < 7)).sort((a, b) => (b.id === S.view) - (a.id === S.view) || a.fails.filter(i => !Sim.unknown(a, i)).length - b.fails.filter(i => !Sim.unknown(b, i)).length || b.score - a.score)[0];
    if (!t) return; t.infoAt = now; soft(ask('GeckoTerminal', `${GT}/tokens/${t.ca}/info`, true), j => { const d = parseInfo(j); if (d.mint == null) delete d.mint; if (d.freeze == null) delete d.freeze; Sim.info(t.ca, d); }, () => { t.infoAt = Date.now() - 75000; });
  }
  const sol = () => soft(ask('Binance', BN), j => { if (num(j.lastPrice) > 0) { Sim.S.sol = num(j.lastPrice); Sim.S.sol0 = num(j.openPrice) || Sim.S.sol; } });
  const charts = new Map(), TF = { '1m': ['minute', 1, 20], '5m': ['minute', 5, 60], '15m': ['minute', 15, 90], '1h': ['hour', 1, 120], '4h': ['hour', 4, 300], '1d': ['day', 1, 300] };
  function candles(t, tf) { // real history, refreshed while you look at it; null for 1s and 15s
    const f = TF[tf]; if (!f || !t.pool) return null; const k = t.pool + tf; let c = charts.get(k); if (!c) { if (charts.size > 40) charts.clear(); charts.set(k, c = { at: 0, l: null, err: 0 }); }
    if (Date.now() - c.at > f[2] * 1000) { c.at = Date.now(); const g = gen; ask('GeckoTerminal', `${GT}/pools/${t.pool}/ohlcv/${f[0]}?aggregate=${f[1]}&limit=240&currency=usd`, true).then(j => { if (g === gen) { c.l = parseCandles(j, t.sup); c.err = 0; } }).catch(() => { c.err++; c.at = Date.now() - f[2] * 1000 + 8000; }); }
    return c;
  }
  const tapes = new Map(), tape = t => tapes.get(t.pool) || [];
  function keepTape(pool, l) { // the site only returns the latest trades, so they are collected while you watch
    const m = new Map([...(tapes.get(pool) || []), ...l].map(x => [x.id, x])), cut = Date.now() - 216e5; tapes.delete(pool); tapes.set(pool, [...m.values()].filter(x => x.at > cut).sort((a, b) => b.at - a.at).slice(0, 4000)); if (tapes.size > 12) tapes.delete(tapes.keys().next().value);
  }
  let trAt = 0, trId = 0; function trades(t) { if (trId === t.id && Date.now() - trAt < 12000) return; trId = t.id; trAt = Date.now(); const pool = t.pool; soft(ask('GeckoTerminal', `${GT}/pools/${pool}/trades`, true), j => { const l = parseTrades(j, t.sup, Sim.S.sol); keepTape(pool, l); t.tr = l.slice(0, 80); }); }
  async function search(q) { const g = gen, j = await ask('DexScreener', `${DS}/latest/dex/search?q=${encodeURIComponent(q.slice(0, 60))}`, true); if (!on || g !== gen) return; const l = parsePairs(j.pairs, Sim.S.sol).filter(x => x.liq > 1000).slice(0, 8); add(l.map(x => x.ca)); Sim.feed(l, Date.now()); }
  function start(sim) {
    stop(); Sim = sim; on = true; reset(); want = new Map(); turn = 0; const every = (f, s) => { f(); timers.push(setInterval(f, s)); };
    timers.push(setInterval(() => { for (const k in H) pump(k); }, 120)); every(sol, 10000); every(finds, 45000); every(swaps, 60000); every(trends, 120000); every(lists, 15000); every(prices, 1000); every(powers, 3000); every(facts, 4000); every(reports, 1200); wsN = 0; portal();
  }
  function stop() { on = false; gen++; timers.forEach(clearInterval); timers = []; for (const k in H) H[k].q = []; clearTimeout(wsT); hot.clear(); const s = ws; ws = null; if (s) try { s.close(); } catch { /* not open yet */ } }
  const api = { pins: () => [], start, stop, search, candles, trades, look, tape, keepTape, parseReport, parseNew, parsePairs, parseInfo, parseMints, parseCandles, parseTrades, mintsOf, H, use: f => { get = f; }, get on() { return on; } };
  if (typeof module !== 'undefined') module.exports = api; else root.Live = api;
})(typeof window === 'undefined' ? globalThis : window);
