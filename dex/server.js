/* Runs PYDEX on this phone or computer: node dex/server.js
   Serves the page, and keeps the practice agent trading at live prices while no page is open.
   One account, one trader at a time: an open page holds the account and hands it back when it is closed or hidden.
   It holds no keys and cannot trade real SOL. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { execFile } = require('child_process');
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

const API = {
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
    const host = q.headers.host, mine = [`127.0.0.1:${PORT}`, `localhost:${PORT}`].includes(host), f = Object.hasOwn(API, url.slice(5)) && API[url.slice(5)];
    if (!mine || q.headers['x-pydex'] !== '1' || (q.headers.origin && q.headers.origin !== 'http://' + host)) return end(403, '{}'); if (!f || q.method !== 'POST') return end(404, '{}');
    const parts = []; let n = 0; q.on('data', c => { n += c.length; if (n > MAX) { end(413, '{}'); q.destroy(); } else parts.push(c); }); q.on('end', () => { if (n > MAX) return; let b; try { b = JSON.parse(Buffer.concat(parts).toString() || '{}'); } catch { return end(400, '{}'); } try { end(200, JSON.stringify(f(b || {}))); } catch (e) { say('Request failed: ' + e.message); end(500, '{}'); } }); return;
  }
  if (q.method !== 'GET' && q.method !== 'HEAD') return end(405, ''); const file = path.join(__dirname, url === '/' ? 'index.html' : url), type = TYPE[path.extname(file)];
  if (!type || !file.startsWith(__dirname + path.sep)) return end(404, 'Not found', 'text/plain'); fs.readFile(file, (e, d) => e ? end(404, 'Not found', 'text/plain') : end(200, d, type));
});
server.on('error', e => { console.log(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. PYDEX or the old Python server is still running: press Ctrl+C there first.` : e.message); process.exit(1); });
server.listen(PORT, '127.0.0.1', () => {
  console.log(`PYDEX is running. Open http://127.0.0.1:${PORT}\nKeep Termux open. Ctrl+C stops it.\n`); execFile('termux-wake-lock', () => {}); // keeps Android from putting Termux to sleep; does nothing elsewhere
  try { const s = fs.readFileSync(FILE, 'utf8'); if (valid(s)) { state = s; run(); } else { fs.renameSync(FILE, FILE + '.bad'); say('The saved account was damaged and set aside.'); } } catch { say('Open the page once with live prices on. After that, Termux keeps your agent trading when you close it.'); }
});
const quit = () => { halt(); if (state) write(); execFile('termux-wake-unlock', () => process.exit(0)); setTimeout(() => process.exit(0), 800).unref(); };
process.on('SIGINT', quit); process.on('SIGTERM', quit); process.on('SIGHUP', quit); process.on('unhandledRejection', e => say('Error: ' + (e?.message || e)));
