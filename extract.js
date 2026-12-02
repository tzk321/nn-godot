// 从 main.js 提取内联资源清单 bt={...}
const fs = require('fs');
const s = fs.readFileSync('/root/nn/site/assets/main-BnQxyL5n.js', 'utf8');
const start = s.indexOf('var bt={');
if (start < 0) { console.log('not found'); process.exit(1); }
let i = s.indexOf('{', start), depth = 0, inStr = false, esc = false, q = '';
for (; i < s.length; i++) {
  const c = s[i];
  if (inStr) {
    if (esc) { esc = false; continue; }
    if (c === '\\') { esc = true; continue; }
    if (c === q) inStr = false;
    continue;
  }
  if (c === '"' || c === "'") { inStr = true; q = c; continue; }
  if (c === '{') depth++;
  else if (c === '}') { depth--; if (depth === 0) { i++; break; } }
}
const json = s.slice(s.indexOf('{', start), i);
let bt;
try { bt = JSON.parse(json); } catch (e) {
  // 兜底：JS 对象字面量 → eval 受限
  bt = eval('(' + json + ')');
}
const keys = Object.keys(bt);
let total = 0;
for (const k of keys) total += bt[k][1] || 0;
const byTop = {};
for (const k of keys) { const t = k.split('/').slice(0, 2).join('/'); byTop[t] = (byTop[t] || 0) + (bt[k][1] || 0); }
console.log('files:', keys.length, 'total bytes:', total, '=', (total / 1048576).toFixed(1) + 'MB');
console.log(Object.entries(byTop).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([k, v]) => k + ' ' + (v / 1048576).toFixed(1) + 'MB').join('\n'));
fs.writeFileSync('/root/nn/manifest.json', JSON.stringify(bt));
console.log('saved manifest.json');
