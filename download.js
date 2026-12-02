const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const M = JSON.parse(fs.readFileSync('/root/nn/manifest.json', 'utf8'));
const ROOT = '/root/nn/site';
const BASE = 'https://nanningol.com/';
const CONC = 12;
const keys = Object.keys(M);
let done = 0, skipped = 0, failed = [];
let bytes = 0;

async function one(k) {
  const [sha, size] = M[k];
  const fp = path.join(ROOT, k);
  try {
    if (fs.existsSync(fp) && fs.statSync(fp).size === size) { skipped++; return; }
  } catch (e) {}
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(BASE + encodeURI(k), { redirect: 'follow' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length !== size) throw new Error('size ' + buf.length + ' != ' + size);
      fs.writeFileSync(fp, buf);
      bytes += buf.length; done++;
      if ((done + skipped) % 100 === 0) report();
      return;
    } catch (e) {
      if (attempt === 2) { failed.push(k + ' <- ' + e.message); }
      else await new Promise(r => setTimeout(r, 1000));
    }
  }
}
function report() {
  const pct = ((done + skipped) / keys.length * 100).toFixed(1);
  console.log(`[${pct}%] done=${done} skip=${skipped} fail=${failed.length} bytes=${(bytes / 1048576).toFixed(1)}MB`);
}

(async () => {
  let idx = 0;
  const workers = Array.from({ length: CONC }, async () => {
    while (idx < keys.length) { const k = keys[idx++]; await one(k); }
  });
  await Promise.all(workers);
  report();
  console.log('FAILED:', failed.length);
  failed.slice(0, 20).forEach(f => console.log('  ' + f));
  fs.writeFileSync('/root/nn/failed.txt', failed.join('\n'));
  console.log('ALL DONE');
  process.exit(0);
})();
