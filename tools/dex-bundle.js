// Puts dex/ into one HTML file with nothing to download: node tools/dex-bundle.js out.html
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '..', 'dex'), rd = f => fs.readFileSync(path.join(dir, f), 'utf8');
const css = rd('style.css').replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(dir, f)).toString('base64')})`);
const html = rd('index.html').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/, '').replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`).replace(/<script src="([^"]+)"><\/script>/g, (_, f) => `<script>${rd(f).replace(/<\/script/g, '<\\/script')}</script>`);
fs.writeFileSync(process.argv[2] || 'pydex.html', html);
