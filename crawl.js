// CDP 抓网络请求
const fs = require('fs');
const URL_ = process.argv[2] || 'http://127.0.0.1:8080/';
const SECS = Number(process.argv[3] || 30);

(async () => {
  const list = await (await fetch('http://127.0.0.1:9222/json/list')).json();
  const page = list.find(t => t.type === 'page');
  if (!page) { console.error('no page'); process.exit(1); }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pend = new Map();
  const urls = new Set();
  const logs = [];
  const call = (method, params) => new Promise((res, rej) => {
    const i = ++id; pend.set(i, { res, rej });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id).res(m.result); pend.delete(m.id); return; }
    if (m.method === 'Network.requestWillBeSent') urls.add(m.params.request.url);
    if (m.method === 'Network.loadingFailed') logs.push('FAIL ' + m.params.errorText + ' ' + m.params.requestId);
    if (m.method === 'Runtime.consoleAPICalled') logs.push('CON ' + m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' '));
    if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  };
  await new Promise(r => ws.onopen = r);
  await call('Network.enable');
  await call('Runtime.enable');
  await call('Page.enable');
  await call('Page.navigate', { url: URL_ });
  await new Promise(r => setTimeout(r, SECS * 1000));
  // 截图
  try {
    const shot = await call('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync('/root/nn/shot.png', Buffer.from(shot.data, 'base64'));
  } catch (e) { logs.push('SHOT ' + e.message); }
  fs.writeFileSync('/root/nn/urls.txt', [...urls].join('\n'));
  fs.writeFileSync('/root/nn/console.log', logs.join('\n'));
  console.log('urls:', urls.size);
  console.log(logs.slice(-40).join('\n'));
  ws.close(); process.exit(0);
})();
