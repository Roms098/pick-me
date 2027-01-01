/* Runs PYDEX on this phone or computer: node dex/server.js   With a temporary https address: bash dex/start.sh
   Serves the page, and keeps the practice agent trading at live prices while no page is open.
   One account, one trader at a time: an open page holds the account and hands it back when it is closed or hidden.
   It holds no keys and cannot trade real SOL. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { execFile, spawn } = require('child_process');
const Sim = require('./sim.js'), Live = require('./live.js');
const PORT = +process.env.PORT || 8791, DIR = process.env.PYDEX_DIR || path.join(os.homedir(), '.pydex'), FILE = path.join(DIR, 'live.json'), IDLE = +process.env.PYDEX_IDLE || 12000, MAX = 12e6;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
const clock = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), say = t => console.log(`${clock()}  ${t}`);
let state = null, since = 0, lease = 0, beat = 0, timer = null, last = 0, savedAt = 0, shownAt = 0; // state: the account as text while a page holds it

const valid = s => { try { const d = JSON.parse(s); return d.v === 1 && d.live === true && Array.isArray(d.tokens) && Array.isArray(d.hist) && Number.isFinite(d.w.cash) && Array.isArray(d.w.pos); } catch { return false; } };
function write() { const s = timer ? Sim.save() : state; if (!s) return; try { fs.mkdirSync(DIR, { recursive: true, mode: 0o700 }); fs.writeFileSync(FILE + '.new', s, { mode: 0o600 }); fs.renameSync(FILE + '.new', FILE); } catch (e) { say('Could not save: ' + e.message); } savedAt = Date.now(); }
function run() { // Termux takes over
  if (timer || !state) return; try { Sim.load(state); } catch (e) { say('The saved account could not be read: ' + e.message); return; }
  lease = 0; since = last = Date.now(); Live.start(Sim); const S = Sim.S; say(`Termux is trading. ${S.mode === 'run' ? 'Agent running' : 'Agent is paused, only exits are managed'}, ${S.w.pos.length} open, ${Sim.value().toFixed(3)} SOL practice.`); shownAt = last; if (S.w.cfg.ask) say('"Ask before each entry" is on, so nothing new is bought while the page is closed.');
  timer = setInterval(() => {
    const now = Date.now(); try { Sim.step({ now, sec: (now - last) / 1000 }); } catch (e) { say('Step failed: ' + e.message); } last = now; if (now - savedAt > 15000) write();
    if (now - shownAt > 600000) { shownAt = now; say(`${Sim.S.tokens.length} coins watched, ${Sim.S.w.pos.length} open, ${Sim.value().toFixed(3)} SOL practice${Live.H.DexScreener.ok < now - 60000 ? '. No prices: check the connection' : ''}`); }
  }, 500);
}
function halt() { if (!timer) return; state = Sim.save(); clearInterval(timer); timer = null; Live.stop(); write(); } // the page takes over
Sim.on((type, d) => { if (!timer) return; if (type === 'trade') { const h = d.h; say(`${h.type === 'Buy' ? 'BUY ' : 'SELL'} $${h.sym.replace(/[^\x20-\uffff]/g, '')}  ${h.sol.toFixed(3)} SOL${h.pnl == null ? '' : `  ${h.pnl >= 0 ? '+' : ''}${h.pnl.toFixed(3)}`}  ${h.why}`); setImmediate(write); } if (type === 'note' && d.bad) say(`${d.b}: ${d.t}`); });
setInterval(() => { if (lease && Date.now() - beat > IDLE) { say('The page stopped answering.'); run(); } }, 1000);

/* Phantom's browser needs an https address. On request, Cloudflare gives this server a temporary one.
   Through it anyone can load the page files. The account needs KEY as well, which only the private link carries. */
const KEY = crypto.randomBytes(16).toString('base64url'), sha = s => crypto.createHash('sha256').update(String(s)).digest(), keyOk = k => crypto.timingSafeEqual(sha(k), sha(KEY)); // new at every start, never written to a file
const SITE = process.argv[2] === 'site', WAIT = +process.env.PYDEX_RETRY || 20000, tun = { state: 'off', url: '', err: '', p: null }; let closing = false;
function tunnel(tries = SITE ? 5 : 3, n = 1) { // Cloudflare limits quick restarts, so it is asked again after a pause (as the ptesting project does)
  if (n === 1 && (tun.state === 'starting' || tun.state === 'ready')) return; Object.assign(tun, { state: 'starting', url: '', err: '' }); if (SITE) say(`Asking Cloudflare for a web address (try ${n} of ${tries})...`);
  let text = '', up = false; const p = tun.p = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--protocol', 'http2', '--url', `http://127.0.0.1:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  const fail = e => {
    if (tun.p !== p || closing) return; const was = tun.state === 'ready'; tun.p = null; clearTimeout(to); p.kill(); if (was) say(`The web address stopped working. ${SITE ? 'Getting a new one.' : 'Tap the button again for a new one.'}`);
    if (e !== 'missing' && (was ? SITE : n < tries)) { Object.assign(tun, { state: 'starting', url: '' }); setTimeout(() => { if (!closing) tunnel(tries, was ? 2 : n + 1); }, WAIT); return; }
    Object.assign(tun, { state: 'failed', url: '', err: e }); if (SITE) say(e === 'missing' ? 'cloudflared is not installed. Run: pkg install -y cloudflared' : `${e} PYDEX still works at http://127.0.0.1:${PORT}`);
  };
  const to = setTimeout(() => fail('Cloudflare did not answer in time. Try again.'), 45000);
  const read = d => { text = (text + d).slice(-8000); const m = text.match(/https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/); if (m) tun.url = m[0]; if (tun.url && !up && /Registered tunnel connection/.test(text)) { up = true; clearTimeout(to); setTimeout(() => { if (tun.p !== p) return; tun.state = 'ready'; console.log(`\nYOUR PRIVATE LINK, opens your own account. Do not share it:\n${tun.url}/#k=${KEY}\n\nLink for other people, they get their own practice account:\n${tun.url}\n\nBoth work until you stop PYDEX, and change each time you start it.\n`); }, +process.env.PYDEX_DNS || 5000); } }; // a brand-new name takes a few seconds to exist
  p.stdout.on('data', read); p.stderr.on('data', read); p.on('error', e => fail(e.code === 'ENOENT' ? 'missing' : e.message)); p.on('exit', () => fail('Cloudflare could not open an address. Check your connection and try again.'));
}
process.on('exit', () => tun.p?.kill());

const API = {
  phantom(b) { if (b.start) tunnel(); return { state: tun.state, url: tun.url, err: tun.err, key: KEY }; },
  take(b) { // a page opens. push: it kept trading while Termux was down, so its account is the newer one
    const was = timer ? since : 0; halt(); if (b.push && valid(b.state)) state = b.state; else if (!state && valid(b.state)) state = b.state; write(); lease = Math.floor(Math.random() * 1e15) + 1; beat = Date.now(); say('The page is trading.'); return { lease, since: was, state };
  },
  beat(b) { if (b.lease !== lease || !lease) return { gone: true, by: timer || !lease ? 'termux' : 'page' }; beat = Date.now(); if (valid(b.state)) { state = b.state; if (beat - savedAt > 15000) write(); } return {}; },
  give(b) { if (b.lease !== lease || !lease) return { gone: true }; if (valid(b.state)) state = b.state; write(); run(); return {}; },
};
const server = http.createServer((q, r) => {
  const end = (code, body, type = 'application/json') => { r.writeHead(code, { 'content-type': type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer' }); r.end(body); };
  let url; try { url = decodeURIComponent(q.url.split('?')[0]); } catch { return end(400, ''); }
  if (url.startsWith('/api/')) { // only a page from this same address may touch the account: other sites cannot send this header
    const host = q.headers.host, here = [`127.0.0.1:${PORT}`, `localhost:${PORT}`].includes(host) && !q.headers['cf-connecting-ip'], far = !here && !!tun.url && 'https://' + host === tun.url && url !== '/api/phantom' && keyOk(q.headers['x-pydex-key']), f = Object.hasOwn(API, url.slice(5)) && API[url.slice(5)];
    if (!(here || far) || q.headers['x-pydex'] !== '1' || (q.headers.origin && q.headers.origin !== (far ? 'https://' : 'http://') + host)) return end(403, '{}'); if (!f || q.method !== 'POST') return end(404, '{}');
    const parts = []; let n = 0; q.on('data', c => { n += c.length; if (n > MAX) { end(413, '{}'); q.destroy(); } else parts.push(c); }); q.on('end', () => { if (n > MAX) return; let b; try { b = JSON.parse(Buffer.concat(parts).toString() || '{}'); } catch { return end(400, '{}'); } try { end(200, JSON.stringify(f(b || {}))); } catch (e) { say('Request failed: ' + e.message); end(500, '{}'); } }); return;
  }
  if (q.method !== 'GET' && q.method !== 'HEAD') return end(405, ''); const file = path.join(__dirname, url === '/' ? 'index.html' : url), type = TYPE[path.extname(file)];
  if (!type || !file.startsWith(__dirname + path.sep)) return end(404, 'Not found', 'text/plain'); fs.readFile(file, (e, d) => e ? end(404, 'Not found', 'text/plain') : end(200, d, type));
});
server.on('error', e => { console.log(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. PYDEX or the old Python server is still running: press Ctrl+C there first.` : e.message); process.exit(1); });
server.listen(PORT, '127.0.0.1', () => {
  console.log(`PYDEX is running. Open http://127.0.0.1:${PORT}\nKeep Termux open. Ctrl+C stops it.\n`); execFile('termux-wake-lock', () => {}); // keeps Android from putting Termux to sleep; does nothing elsewhere
  if (SITE) tunnel();
  try { const s = fs.readFileSync(FILE, 'utf8'); if (valid(s)) { state = s; run(); } else { fs.renameSync(FILE, FILE + '.bad'); say('The saved account was damaged and set aside.'); } } catch { say('Open the page once with live prices on. After that, Termux keeps your agent trading when you close it.'); }
});
const quit = () => { closing = true; halt(); if (state) write(); execFile('termux-wake-unlock', () => process.exit(0)); setTimeout(() => process.exit(0), 800).unref(); };
process.on('SIGINT', quit); process.on('SIGTERM', quit); process.on('SIGHUP', quit); process.on('unhandledRejection', e => say('Error: ' + (e?.message || e)));
