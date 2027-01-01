/* Real swaps, one at a time. Jupiter prepares the swap, this file checks and rehearses it, the user approves it in Phantom.
   Nothing here holds a key, and nothing is sent without a signature from Phantom. */
(function (root) {
  'use strict';
  const JUP = 'https://api.jup.ag/swap/v2', RPC = 'https://solana-rpc.publicnode.com', WSOL = 'So11111111111111111111111111111111111111112', KEY = 'pydex.real', DAY = 864e5;
  const TOKEN = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'], EXTRA = 6000000n; // most that fees and account rent may add: 0.006 SOL
  const CAP = { max: [0.005, 1], day: [0.005, 3], slip: [1, 25], tp: [5, 1000], sl: [5, 95] }, FRESH = 30000;
  const D = { max: 0.02, day: 0.1, slip: 5, tp: 50, sl: 25, sug: true, hist: [] };
  const X = { fetch: (...a) => root.fetch(...a), store: null, now: () => Date.now(), wait: ms => new Promise(r => setTimeout(r, ms)), P: null, sign: null, sim: null, changed() {}, tell() {} };
  const R = { on: false, plan: null, tip: null, ...D }; let chain = new Map(), sending = '', turn = 0, checking = false;

  /* ---------- storage: amounts are kept as text because they can be bigger than a JS number holds ---------- */
  function load() { try { const d = JSON.parse(X.store.getItem(KEY) || '{}'); for (const k in D) if (d[k] !== undefined) R[k] = d[k]; if (!Array.isArray(R.hist)) R.hist = []; for (const k in CAP) R[k] = Math.max(CAP[k][0], Math.min(CAP[k][1], Number(R[k]) || D[k])); } catch { /* unreadable */ } }
  function save() { const d = {}; for (const k in D) d[k] = R[k]; const s = JSON.stringify(d); X.store.setItem(KEY, s); if (X.store.getItem(KEY) !== s) throw Error('not saved'); }
  function set(k, v) { if (k === 'sug') R.sug = !!v; else if (Number.isFinite(v)) R[k] = Math.max(CAP[k][0], Math.min(CAP[k][1], v)); if (R.day < R.max) R[k === 'day' ? 'max' : 'day'] = R[k]; try { save(); } catch { /* shown when trading */ } }

  /* ---------- reading the transaction itself ---------- */
  const AL = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  function b58(b) { let n = 0n, s = ''; for (const x of b) n = n * 256n + BigInt(x); while (n > 0n) { s = AL[Number(n % 58n)] + s; n /= 58n; } for (const x of b) { if (x) break; s = '1' + s; } return s; }
  const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), to64 = b => { let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s); };
  function unpack(b) { // throws on anything that is not a plain one-signer transaction
    let i = 0; const need = n => { if (i + n > b.length) throw Error('cut short'); }, u8 = () => { need(1); return b[i++]; }, take = n => { need(n); i += n; return b.slice(i - n, i); }, len = () => { let n = 0, s = 0, x; do { x = u8(); n |= (x & 127) << s; s += 7; } while (x & 128 && s < 21); return n; };
    const sigs = len(); if (sigs !== 1) throw Error('needs other signers'); const sig = take(64); if (b[i] & 128) { if ((b[i] & 127) !== 0) throw Error('unknown version'); i++; }
    if (u8() !== 1) throw Error('needs other signers'); i += 2; const keys = Array.from({ length: len() }, () => b58(take(32))); take(32);
    const ins = Array.from({ length: len() }, () => { const p = u8(); take(len()); return { program: keys[p], data: take(len()) }; });
    return { sig, keys, ins };
  }
  /* A swap also unwraps any wrapped SOL the wallet already had, so both kinds are counted together. */
  /* What the rehearsal says would happen to this wallet. Returns a reason to stop, or '' */
  function judge(v, tx, p) {
    if (v.err) return 'The rehearsal failed, so this trade would fail too. Nothing was sent.';
    const keys = [...tx.keys, ...(v.loadedAddresses?.writable || []), ...(v.loadedAddresses?.readonly || [])], own = {}, add = (l, sgn) => { for (const t of l || []) if (t.owner === p.owner) { own[t.mint] = (own[t.mint] || 0n) + sgn * BigInt(t.uiTokenAmount.amount); if (t.mint === p.ca) { p.ata = keys[t.accountIndex]; p.dec = t.uiTokenAmount.decimals; } } };
    if (!Array.isArray(v.preBalances) || !Array.isArray(v.postBalances)) return 'The rehearsal gave no answer. Try again.';
    add(v.postTokenBalances, 1n); add(v.preTokenBalances, -1n); const out = BigInt(v.preBalances[0]) - BigInt(v.postBalances[0]) - (own[WSOL] || 0n), got = own[p.ca] || 0n;
    for (const m in own) if (m !== p.ca && m !== WSOL && own[m] < 0n) return 'This trade would also take another coin from your wallet. Stopped.';
    if (p.side === 'buy') { if (out > BigInt(p.amount) + EXTRA) return 'This trade would take more SOL than you chose. Stopped.'; if (got < BigInt(p.min)) return 'You would get fewer coins than promised. Stopped.'; }
    else { if (-got > BigInt(p.amount)) return 'This trade would sell more coins than you chose. Stopped.'; if (-out < BigInt(p.min) - EXTRA) return 'You would get less SOL than promised. Stopped.'; }
    p.net = Number(p.side === 'buy' ? out : -out) / 1e9; return '';
  }

  /* ---------- talking to Jupiter and Solana ---------- */
  async function http(url, body, ms = 12000) {
    const ab = new AbortController(), to = setTimeout(() => ab.abort(), ms);
    try { const r = await X.fetch(url, { signal: ab.signal, credentials: 'omit', referrerPolicy: 'no-referrer', ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}) }); let j = null; try { j = await r.json(); } catch { /* not JSON */ } if (r.status === 429) throw Error('Too many requests. Wait a few seconds.'); if (!j) throw Error('No clear answer'); return { ok: r.ok, j }; } finally { clearTimeout(to); }
  }
  async function rpc(method, params) { for (let i = 0; ; i++) { try { const { j } = await http(RPC, { jsonrpc: '2.0', id: 1, method, params }); if (j.error) throw Error(j.error.message || 'refused'); return j.result; } catch (e) { if (i >= 2) throw e; await X.wait(1300 * (i + 1)); } } }
  async function coins(atas) { const v = (await rpc('getMultipleAccounts', [atas.slice(0, 10), { encoding: 'jsonParsed', commitment: 'confirmed' }])).value; return atas.slice(0, 10).map((a, i) => { const d = v[i]?.data?.parsed?.info; return d && d.owner === X.P.address ? BigInt(d.tokenAmount.amount) : 0n; }); }

  /* ---------- what you own through PYDEX ---------- */
  const mine = () => R.hist.filter(h => h.owner === X.P.address);
  const spent = () => mine().reduce((s, h) => s + (h.side === 'buy' && h.status !== 'failed' && X.now() - h.at < DAY ? Number(h.amount) / 1e9 : 0), 0);
  const waiting = () => mine().find(h => h.status === 'sent');
  function holdings() {
    const m = new Map(); let won = 0;
    for (const h of mine().slice().reverse()) { if (h.status !== 'ok') continue; let p = m.get(h.ca); if (!p) m.set(h.ca, p = { ca: h.ca, sym: h.sym, pic: h.pic, bg: h.bg, img: h.img, dec: h.dec, ata: h.ata, raw: 0n, cost: 0, at: h.at }); if (h.ata) p.ata = h.ata; if (h.side === 'buy') { if (p.raw === 0n) p.at = h.at; p.raw += BigInt(h.out); p.cost += h.sol; } else { const q = BigInt(h.amount), f = p.raw > 0n ? Math.min(1, Number(q) / Number(p.raw)) : 1; won += h.sol - p.cost * f; p.cost *= 1 - f; p.raw = p.raw > q ? p.raw - q : 0n; } }
    const list = [...m.values()].filter(p => p.raw > 0n).map(p => { const c = chain.get(p.ata); if (c != null && c < p.raw) { p.cost *= Number(c) / Number(p.raw); p.raw = c; } const t = X.sim?.find(p.ca), q = Number(p.raw) / 10 ** p.dec, S = X.sim?.S; p.qty = q; p.now = t && X.sim.fresh(t) ? q * t.price / S.sol : null; p.pc = p.now == null || !(p.cost > 0) ? null : (p.now / p.cost - 1) * 100; return p; }).filter(p => p.raw > 0n);
    return { list, won };
  }
  const pins = () => X.P?.address && !X.P.watch ? [...new Set([...holdings().list.map(p => p.ca), ...(R.plan ? [R.plan.ca] : [])])] : [];

  /* ---------- rules before any money moves ---------- */
  function block(side, t, lam) { // first reason this trade may not go ahead, or ''
    const sol = Number(lam) / 1e9; if (!R.on) return 'Real trading is off'; if (!X.P.address || X.P.watch) return 'Connect Phantom first'; if (waiting() || sending) return 'Wait for your last real trade to finish'; if (!t || !X.sim.fresh(t)) return 'No fresh price for this coin'; if (side !== 'buy') return '';
    if (!(sol > 0)) return 'Enter an amount'; if (sol > R.max + 1e-9) return `Over your limit of ${R.max} SOL per trade`; if (spent() + sol > R.day + 1e-9) return `Over your limit of ${R.day} SOL in 24 hours`; if (X.P.sol == null) return 'Your balance is still loading'; if (X.P.sol < sol + 0.008) return 'Not enough SOL. Keep 0.008 SOL spare for fees'; if (t.rugged) return 'This coin has already collapsed'; if (t.freeze == null || t.mint == null) return 'Still checking this coin'; if (t.freeze === false) return 'Its maker can freeze your coins, so you might not be able to sell'; return '';
  }
  function warns(p, t) {
    const w = []; if (p.side === 'buy') { if (t.mint === false) w.push('Its maker can still create more coins'); if (X.sim.isScam(t)) w.push(...X.sim.scamWhy(t)); if (t.top10 == null) w.push('Not known yet who holds it'); else if (t.top10 > 30) w.push(`The top 10 wallets hold ${t.top10.toFixed(0)}%`); if (t.age < 86400) w.push('Less than a day old'); if (!t.rc) w.push('RugCheck has not checked it yet'); else { w.push(...t.rc.warn.map(x => 'RugCheck: ' + x.toLowerCase())); if (t.rc.made > 2) w.push(`Its creator has made ${t.rc.made} other coins`); } if (t.lp != null && t.lp < 90) w.push(`Only ${t.lp}% of its liquidity is locked, so the rest can be pulled out`); w.push('Snipers and bundlers are unknown'); }
    if (p.impact > 5) w.push(`Your trade alone moves the price ${p.impact.toFixed(1)}%`); return [...new Set(w)];
  }
  const fail = (p, m) => { p.state = 'bad'; p.err = m; p.tx = null; X.changed(); return p; };
  async function prepare(side, t, amt) { // amt: SOL for a buy, percent for a sell
    if (sending) return R.plan; load(); const id = ++turn, p = R.plan = { id, side, amt, ca: t.ca, tid: t.id, sym: t.sym, pic: t.pic, bg: t.bg, img: t.img, owner: X.P.address, state: 'loading', warn: [], slip: R.slip }; const live = () => R.plan === p && turn === id; X.changed();
    try {
      let lam = side === 'buy' ? BigInt(Math.round(amt * 1e9)) : 0n; const no = block(side, t, lam); if (no) return fail(p, no);
      if (side === 'sell') { const h = holdings().list.find(h => h.ca === t.ca); if (!h) return fail(p, 'You have none of this coin bought through PYDEX'); const have = (await coins([h.ata]))[0]; chain.set(h.ata, have); if (!(have > 0n)) return fail(p, 'This coin is no longer in your wallet'); lam = amt >= 100 ? have : have * BigInt(Math.round(amt * 100)) / 10000n; p.dec = h.dec; p.cost = h.cost * Math.min(1, Number(lam) / Number(h.raw)); if (lam <= 0n) return fail(p, 'That is too little to sell'); }
      p.amount = lam.toString(); const q = new URLSearchParams({ inputMint: side === 'buy' ? WSOL : t.ca, outputMint: side === 'buy' ? t.ca : WSOL, amount: p.amount, taker: p.owner, slippageBps: String(Math.round(R.slip * 100)), excludeRouters: 'jupiterz', maxSupportedTransactionVersion: '0' });
      const seen = side === 'buy' && !t.rc && X.look ? X.look(t) : null, { j } = await http(`${JUP}/order?${q}`); await seen; if (!live()) return p; // real money waits for the safety report
      if (!j.transaction) return fail(p, { 1: side === 'buy' ? 'Not enough SOL in your wallet' : 'Not enough of this coin in your wallet', 2: 'Not enough SOL for the network fee' }[j.errorCode] || 'Jupiter found no way to make this trade right now');
      if (j.inputMint !== q.get('inputMint') || j.outputMint !== q.get('outputMint') || j.inAmount !== p.amount || !/^\d+$/.test(j.otherAmountThreshold) || !/^\d+$/.test(j.outAmount) || Number(j.slippageBps) > R.slip * 100 + 1) return fail(p, 'Jupiter answered with a different trade. Stopped.');
      const bytes = un64(j.transaction); let tx; try { tx = unpack(bytes); } catch { return fail(p, 'The prepared trade could not be read. Stopped.'); }
      if (tx.keys[0] !== p.owner) return fail(p, 'The prepared trade is for another wallet. Stopped.'); if (tx.ins.some(x => TOKEN.includes(x.program) && [4, 6, 13].includes(x.data[0]))) return fail(p, 'This trade asks for control of your coins. Stopped.');
      Object.assign(p, { tx: bytes, req: j.requestId, out: j.outAmount, min: j.otherAmountThreshold, fee: Number(j.feeBps) / 100, last: Number(j.lastValidBlockHeight) || 0, impact: Math.max(0, -Number(j.priceImpact) || 0) });
      let v; try { v = (await rpc('simulateTransaction', [j.transaction, { encoding: 'base64', sigVerify: false, replaceRecentBlockhash: true, commitment: 'confirmed' }])).value; } catch { return live() ? fail(p, 'The trade could not be rehearsed just now. Try again in a few seconds.') : p; }
      if (!live()) return p; const stop = judge(v, tx, p); if (stop) return fail(p, stop); if (p.dec == null || !p.ata) return fail(p, 'The rehearsal gave no answer. Try again.');
      const S = X.sim.S, coinsN = Number(side === 'buy' ? p.out : p.amount) / 10 ** p.dec, solN = Number(side === 'buy' ? p.amount : p.out) / 1e9, fair = coinsN * t.price / S.sol; p.coins = coinsN; p.off = side === 'buy' ? (1 - fair / solN) * 100 : (1 - solN / fair) * 100; // how much worse than the price on screen
      if (side === 'buy' && p.impact > 15) return fail(p, `Your buy alone would push the price up ${p.impact.toFixed(0)}%. Stopped.`); if (side === 'buy' && p.off > 15) return fail(p, `The real price is ${p.off.toFixed(0)}% worse than the one on screen. It is moving too fast. Stopped.`);
      p.warn = warns(p, t); if (p.off > 5) p.warn.unshift(`${p.off.toFixed(0)}% worse than the price on screen`); p.at = X.now(); p.state = 'ready'; X.changed(); return p;
    } catch (e) { return live() ? fail(p, e.name === 'AbortError' ? 'Jupiter did not answer. Try again.' : /Too many/.test(e.message) ? e.message : 'The trade could not be prepared. Check your connection.') : p; }
  }

  /* ---------- your approval, then sending ---------- */
  async function approve() {
    const p = R.plan; if (!p || p.state !== 'ready' || sending) return; const t = X.sim.find(p.ca);
    if (X.now() - p.at > FRESH) { X.tell('Price was old, so it was refreshed', 'Check the numbers and approve again'); return prepare(p.side, t || p, p.amt); }
    load(); const no = block(p.side, t, BigInt(p.amount)) || (X.P.address !== p.owner ? 'You switched wallets. Start again.' : ''); if (no) return fail(p, no);
    try { save(); } catch { return fail(p, 'This browser is not saving data, so your trade could not be recorded. Nothing was sent.'); }
    sending = p.req; p.state = 'signing'; X.changed(); let h = null;
    try {
      let signed; try { signed = await X.sign(p.tx, p.owner); } catch (e) { return fail(p, e.message || 'Phantom did not sign. Nothing was sent.'); }
      let tx; try { tx = unpack(signed); } catch { return fail(p, 'Phantom returned something unexpected. Nothing was sent.'); }
      if (tx.keys[0] !== p.owner || tx.sig.every(x => !x)) return fail(p, 'Phantom did not sign. Nothing was sent.'); if (!R.on) return fail(p, 'You turned real trading off. Nothing was sent.');
      h = { id: b58(tx.sig), status: 'sent', at: X.now(), side: p.side, ca: p.ca, sym: p.sym, pic: p.pic, bg: p.bg, img: p.img, owner: p.owner, amount: p.amount, out: p.out, dec: p.dec, ata: p.ata, last: p.last, net: p.net, quote: p.out, sol: 0, note: '' }; R.hist.unshift(h); if (R.hist.length > 500) R.hist.length = 500;
      try { save(); } catch { R.hist.shift(); h = null; return fail(p, 'Your trade could not be recorded. Nothing was sent.'); }
      p.state = 'sending'; p.sig = h.id; X.changed();
      let j; try { j = (await http(`${JUP}/execute`, { signedTransaction: to64(signed), requestId: p.req }, 45000)).j; } catch { return; } // no answer is not a no: settle() finds out from the chain
      if (j.status === 'Success' && j.code === 0) { if (/^\d+$/.test(j.totalOutputAmount)) h.out = j.totalOutputAmount; if (p.side === 'sell' && /^\d+$/.test(j.totalInputAmount)) h.amount = j.totalInputAmount; finish(h, 'ok'); }
      else if ([-1, -2, -3].includes(j.code)) finish(h, 'failed', 'Jupiter refused it. Nothing was spent.');
    } finally { sending = ''; X.changed(); if (h && h.status === 'sent') settle(); }
  }
  function finish(h, status, note = '') {
    h.status = status; h.note = note; h.sol = status === 'ok' ? Math.max(0, h.net + (h.side === 'sell' ? (Number(h.out) - Number(h.quote)) / 1e9 : 0)) /* rehearsed cost with fees, corrected for what the sale really brought */ : 0; try { save(); } catch { /* kept in memory */ }
    const p = R.plan; if (p && p.sig === h.id) { p.state = status === 'ok' ? 'done' : status === 'failed' ? 'bad' : 'unsure'; p.err = note; p.done = h.sol; }
    X.tell(status === 'ok' ? `Real ${h.side} done: $${h.sym}` : status === 'failed' ? `Real ${h.side} did not go through` : `Check $${h.sym} in Phantom`, status === 'ok' ? `${h.sol.toFixed(4)} SOL ${h.side === 'buy' ? 'spent' : 'received'}` : note, status !== 'ok'); X.P.refresh?.(); setTimeout(sync, 2500); X.changed();
  }
  async function settle() { // ask the chain about any trade with no final answer
    const h = waiting(); if (!h || sending || checking) return; checking = true;
    try {
      const s = (await rpc('getSignatureStatuses', [[h.id], { searchTransactionHistory: true }])).value[0];
      if (s?.err) finish(h, 'failed', 'The price moved past your limit, so Solana cancelled it. Only the network fee was spent.'); else if (s && /confirmed|finalized/.test(s.confirmationStatus)) finish(h, 'ok');
      else if (!s && X.now() - h.at > 600000) { const c = h.side === 'buy' ? (await coins([h.ata]))[0] : 0n; if (c >= BigInt(h.out) * 9n / 10n) finish(h, 'ok'); else finish(h, 'unsure', 'PYDEX could not confirm this one. Check it in Phantom.'); }
      else if (!s && h.last && await rpc('getBlockHeight', [{ commitment: 'finalized' }]) > h.last + 5) { const z = (await rpc('getSignatureStatuses', [[h.id]])).value[0]; if (!z) finish(h, 'failed', 'It took too long and expired. Nothing was spent.'); }
    } catch { /* asked again in a few seconds */ } finally { checking = false; }
  }
  async function sync() { const l = [...new Set(mine().filter(h => h.status === 'ok' && h.ata).map(h => h.ata))].slice(0, 10); if (!l.length || sending) return; try { (await coins(l)).forEach((c, i) => chain.set(l[i], c)); X.changed(); } catch { /* next time */ } }

  /* ---------- the agent suggests, you decide ---------- */
  const quietUntil = new Map();
  function suggest(side, t, why) { if (!R.on || !R.sug || sending || waiting() || R.tip && R.tip.until > X.now() && !(side === 'sell' && R.tip.side === 'buy') || (quietUntil.get(side + t.ca) || 0) > X.now()) return; const amt = side === 'buy' ? Math.min(R.max, Math.floor((R.day - spent()) * 1e4) / 1e4) : 100; if (side === 'buy' && (!(amt >= 0.005) || block('buy', t, BigInt(Math.round(amt * 1e9))))) return; quietUntil.set(side + t.ca, X.now() + 300000); R.tip = { side, ca: t.ca, sym: t.sym, amt, why, until: X.now() + (side === 'buy' ? 45000 : 180000) }; X.tell(`Agent suggests: ${side} $${t.sym}`, 'Real SOL. You decide.'); X.changed(); }
  function watch() { if (!R.on || !X.P.address || X.P.watch) return; if (R.tip && R.tip.until < X.now()) R.tip = null; for (const p of holdings().list) { const t = X.sim.find(p.ca); if (p.pc == null || !t) continue; if (p.pc <= -R.sl) suggest('sell', t, `down ${(-p.pc).toFixed(0)}% from what you paid`); else if (p.pc >= R.tp) suggest('sell', t, `up ${p.pc.toFixed(0)}% from what you paid`); } }
  function start(o) { Object.assign(X, o); R.on = false; load(); let n = 0; setInterval(() => { if (!X.P.address || X.P.watch) { R.on = false; return; } settle(); if (X.sim.S?.live) watch(); if (n++ % 8 === 0) sync(); }, 4000); }
  const api = { R, CAP, FRESH, start, use: o => Object.assign(X, o), set, load, prepare, approve, settle, sync, block, holdings, spent, waiting, mine, pins, suggest, watch, unpack, judge, b58, to64, get busy() { return !!sending; }, off() { R.on = false; R.tip = null; }, clear() { if (!sending) { R.plan = null; turn++; } } };
  if (typeof module !== 'undefined') module.exports = api; else root.Real = api;
})(typeof window === 'undefined' ? globalThis : window);
