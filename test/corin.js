// The partner: painted on the first screens and while talking, sculpted in 3D after the same painting where they walk.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 915, height: 412 } }), bad = []; p.on('pageerror', e => bad.push(e.stack)); await p.goto('file://' + path.join(__dirname, '../www/index.html')); await p.waitForFunction(() => window.Rotward && Rotward.G && Corin.ok); await p.waitForTimeout(500);
  const seen = s => p.evaluate(s => { const c = document.querySelector(s); if (!c || c.hidden || !c.offsetWidth) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 200; return n / (d.length / 4) > 0.3; }, s), ok = {};
  ok.poster = await seen('#poster'); await p.click('#bPlay'); await p.waitForTimeout(500); ok.choosing = await seen('#meFace') && await seen('#me');
  const pick = k => p.evaluate(k => { const r = [...document.querySelectorAll('.looks>div')][3].querySelectorAll('button'); r[k].click(); }, k); await pick(1); await p.waitForTimeout(400); ok.otherHairIsModelled = !(await seen('#meFace')) && await seen('#me'); await pick(0); await p.waitForTimeout(300); ok.back = await seen('#meFace');
  await p.click('#bGo'); await p.waitForFunction(() => Rotward.mode === 'play', { timeout: 60000 }); await p.waitForTimeout(500);
  Object.assign(ok, await p.evaluate(async () => {
    const R = Rotward, G = R.G, s = R.mate(), o = {}, wait = ms => new Promise(f => setTimeout(f, ms)), me = (hair, cut) => ({ look: { body: 1, cut, skin: 0, hair, coat: 2 } });
    s.x = G.p.x + 30; s.y = G.p.y; R.draw(); const v = World.mate(); o.walksIn3D = v.shown && v.drawn && !World.leaf; const k = World.skinCheck('mate', me(0, 2)); o.everyPointOnBones = k.bad === 0 && k.points > 8000 && k.points < 65000; o.footUnderHip = k.foot > 0.05 && k.foot < 0.11; o.otherHairSculptedToo = World.skinCheck('mate', me(3, 2)).points === k.points; o.coatStillWorks = World.skinCheck('mate', me(0, 0)).bad === 0; console.log(k.points);
    s.say = 'Your left knee squeaks. I like it.'; s.sayT = 3; await wait(300); const t = document.querySelector('#talk'); o.talks = !t.hidden && t.textContent.includes('knee') && t.textContent.includes('Corin'); s.sayT = 0; await wait(300); o.quiet = t.hidden; return o;
  })); await b.close(); const no = Object.keys(ok).filter(k => !ok[k]); console.log(JSON.stringify(ok), bad.join('\n')); process.exit(no.length || bad.length ? 1 : 0);
})();
