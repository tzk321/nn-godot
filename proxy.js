// 本地优先 + 回源缓存的反向代理
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = '/root/nn/site';
const UP = 'https://nanningol.com';
const PORT = 8081;
const hits = [];
const MIME = { '.js': 'application/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.ktx2': 'image/ktx2' };

http.createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const fp = path.join(ROOT, p);
  hits.push(req.url);
  if (fs.existsSync(fp) && fs.statSync(fp).isFile()) {
    res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    return res.end(fs.readFileSync(fp));
  }
  // 回源
  try {
    const r = await fetch(UP + req.url, { redirect: 'follow' });
    const buf = Buffer.from(await r.arrayBuffer());
    const ct = r.headers.get('content-type') || MIME[path.extname(p)] || 'application/octet-stream';
    res.writeHead(r.status, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
    res.end(buf);
    if (r.ok && !ct.includes('text/html')) {
      try { fs.mkdirSync(path.dirname(fp), { recursive: true }); fs.writeFileSync(fp, buf); console.log('CACHE', buf.length, p); } catch (e) {}
    } else { console.log('MISS', r.status, p); }
  } catch (e) {
    res.writeHead(502); res.end('upstream fail');
  }
}).listen(PORT, '127.0.0.1', () => console.log('proxy on', PORT));
process.on('SIGTERM', () => { fs.writeFileSync('/root/nn/requests.log', hits.join('\n')); process.exit(0); });
setInterval(() => fs.writeFileSync('/root/nn/requests.log', hits.join('\n')), 5000);
