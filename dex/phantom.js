/* Phantom, view only. Asks for the public address and reads its SOL balance. Nothing here can sign or send. */
(function (root) {
  'use strict';
  const RPC = ['https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com'], P = { address: '', watch: false, sol: null, at: 0, err: '', busy: false };
  let changed = () => {}, wired = false;
  const provider = () => root.phantom?.solana?.isPhantom ? root.phantom.solana : root.solana?.isPhantom ? root.solana : null;
  function set(key, watch) { P.watch = !!watch; P.address = key ? key.toString() : ''; P.sol = null; P.at = 0; P.err = ''; changed(); if (P.address) balance(); }
  async function connect(quiet) {
    const p = provider(); if (!p) return false;
    if (!wired) { wired = true; p.on?.('disconnect', () => { if (!P.watch) set(null); }); p.on?.('accountChanged', k => { if (!P.watch) set(k); }); }
    P.busy = !quiet; P.err = ''; changed();
    try { const r = await p.connect(quiet ? { onlyIfTrusted: true } : undefined); P.busy = false; set(r?.publicKey || p.publicKey); return true; }
    catch (e) { P.busy = false; if (!quiet) P.err = e?.code === 4001 ? 'You said no in Phantom. Nothing was connected.' : 'Phantom did not connect. Unlock it and try again.'; changed(); return false; }
  }
  const MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
  function watch(text) { // a pasted public address. Anything else, a recovery phrase above all, is refused and not kept
    const a = String(text).trim(); if (!MINT.test(a)) { P.err = /\s/.test(a) || a.length > 44 ? 'That is not a public address. Never paste a recovery phrase or private key anywhere.' : 'That is not a Solana address. It should be 32 to 44 letters and numbers.'; changed(); return false; }
    set(a, true); return true;
  }
  async function disconnect() { try { if (!P.watch) await provider()?.disconnect(); } catch { /* already gone */ } set(null); }
  async function balance() {
    const who = P.address; if (!who) return;
    for (const url of RPC) {
      const ab = new AbortController(), to = setTimeout(() => ab.abort(), 9000);
      try { const r = await root.fetch(url, { method: 'POST', signal: ab.signal, credentials: 'omit', referrerPolicy: 'no-referrer', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getBalance', params: [who, { commitment: 'confirmed' }] }) }), v = (await r.json())?.result?.value; if (who !== P.address) return; if (!Number.isFinite(v)) throw 0; P.sol = v / 1e9; P.at = Date.now(); P.err = ''; changed(); return; } catch { /* try the next server */ } finally { clearTimeout(to); }
    }
    if (who === P.address) { P.err = 'Connected, but the balance could not be read right now.'; changed(); }
  }
  root.Phantom = { P, connect, watch, disconnect, balance, get here() { return !!provider(); }, link: () => `https://phantom.app/ul/browse/${encodeURIComponent(location.href)}?ref=${encodeURIComponent(location.origin)}`, on: f => { changed = f; } };
})(window);
