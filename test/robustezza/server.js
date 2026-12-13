// Mini server statico di prova con "manopole": versione del service worker, ritardo e errore su index.html.
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.mp4': 'video/mp4', '.json': 'application/json', '.svg': 'image/svg+xml' };
function start(port = 0) {
  const knobs = { swVersion: null, delayIndex: 0, indexStatus: 200, hits: [] };
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html';
    knobs.hits.push(p);
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end('nf'); }
    let body = fs.readFileSync(file);
    const send = () => {
      if (p === '/index.html' && knobs.indexStatus !== 200) { res.writeHead(knobs.indexStatus, { 'content-type': 'text/html' }); return res.end('<h1>Errore del server</h1>'); }
      if (p === '/sw.js' && knobs.swVersion) body = Buffer.from(body.toString().replace(/const VERSION = "[^"]+"/, `const VERSION = "${knobs.swVersion}"`));
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(body);
    };
    if (p === '/index.html' && knobs.delayIndex) setTimeout(send, knobs.delayIndex); else send();
  });
  return new Promise((ok) => srv.listen(port, () => ok({ srv, knobs, port: srv.address().port, url: 'http://localhost:' + srv.address().port })));
}
module.exports = { start };
