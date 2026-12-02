const fs = require('fs');
const URL_ = process.argv[2] || 'http://127.0.0.1:8080/';
const SECS = Number(process.argv[3] || 30);

(async () => {
  const list = await (await fetch('http://127.0.0.1:9226/json/list')).json();
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pend = new Map();
  const urls = new Map();
  const log = [];
  const call = (method, params) => new Promise((res) => {
    const i = ++id; pend.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); return; }
    if (m.method === 'Network.requestWillBeSent') urls.set(m.params.request.url, m.params.type);
    if (m.method === 'Network.responseReceived') {
      const u = m.params.response.url; if (u.includes('/v1/')) log.push('RESP ' + m.params.response.status + ' ' + u);
    }
    if (m.method === 'Network.loadingFailed') log.push('FAIL ' + m.params.errorText + ' ' + m.params.type);
    if (m.method === 'Runtime.consoleAPICalled') log.push('CON ' + m.params.args.map(a => String(a.value ?? a.description ?? '')).join(' '));
    if (m.method === 'Runtime.exceptionThrown') log.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  };
  await new Promise(r => ws.onopen = r);
  await call('Network.enable'); await call('Runtime.enable'); await call('Page.enable');
  await call('Page.navigate', { url: URL_ });
  for (let t = 0; t < SECS; t += 6) {
    await new Promise(r => setTimeout(r, 6000));
    const r = await call('Runtime.evaluate', { returnByValue: true, expression: `JSON.stringify({t:${t+6},url:location.href,title:document.title,bodyText:(document.body.innerText||'').slice(0,600),gpu:!!navigator.gpu,canvas:!!document.querySelector('canvas'),bodyClass:document.body.className})` });
    log.push('SNAP ' + (r.result?.value || r.exceptionDetails?.text));
  }
  try { const shot = await call('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync('/root/nn/shot.png', Buffer.from(shot.data, 'base64')); } catch (e) {}
  fs.writeFileSync('/root/nn/urls.txt', [...urls.entries()].map(([u, t]) => t + ' ' + u).join('\n'));
  fs.writeFileSync('/root/nn/console.log', log.join('\n'));
  console.log(log.join('\n')); ws.close(); process.exit(0);
})();
