const fs = require('fs');
const PORT = process.argv[2] || '9226';
const URL_ = process.argv[3] || 'http://127.0.0.1:8081/';
const TOTAL = Number(process.argv[4] || 70);

(async () => {
  const list = await (await fetch('http://127.0.0.1:' + PORT + '/json/list')).json();
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pend = new Map(); const log = [];
  const call = (method, params) => new Promise((res) => { const i = ++id; pend.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); return; }
    if (m.method === 'Network.responseReceived') { const u = m.params.response.url; if (u.includes('/v1/')) log.push('RESP ' + m.params.response.status + ' ' + u); }
    if (m.method === 'Network.loadingFailed' && m.params.errorText !== 'net::ERR_ABORTED') log.push('FAIL ' + m.params.errorText + ' ' + m.params.type);
    if (m.method === 'Runtime.consoleAPICalled') log.push('CON ' + m.params.args.map(a => String(a.value ?? a.description ?? '')).join(' '));
    if (m.method === 'Runtime.exceptionThrown') log.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  };
  await new Promise(r => ws.onopen = r);
  await call('Network.enable'); await call('Runtime.enable'); await call('Page.enable');

  const probe = await call('Runtime.evaluate', { returnByValue: true, expression: `JSON.stringify({gl2:!!document.createElement('canvas').getContext('webgl2'), gpu:!!navigator.gpu})` });

  await call('Page.navigate', { url: URL_ });
  for (let t = 6; t <= TOTAL; t += 6) {
    await new Promise(r => setTimeout(r, 6000));
    if (t === 24) {
      const r = await call('Runtime.evaluate', { returnByValue: true, expression: `(()=>{const els=[...document.querySelectorAll('button,a,[role=button]')];const b=els.find(e=>/开始自由漫游|Start Exploring/.test(e.textContent||''));if(b){b.click();return 'clicked:'+b.textContent.trim().slice(0,20)}return 'notfound:'+els.length})()` });
      log.push('CLICK ' + (r.result?.value));
    }
    const r = await call('Runtime.evaluate', { returnByValue: true, expression: `JSON.stringify({t:${t},bodyText:(document.body.innerText||'').slice(0,300),canvas:!!document.querySelector('canvas'),bodyClass:document.body.className})` });
    log.push('SNAP ' + (r.result?.value || ''));
  }
  try { const shot = await call('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync('/root/nn/shot2.png', Buffer.from(shot.data, 'base64')); } catch (e) { log.push('SHOTFAIL ' + e); }
  fs.writeFileSync('/root/nn/crawl6.out', 'PROBE ' + JSON.stringify(probe.result?.value) + '\n' + log.join('\n'));
  ws.close(); process.exit(0);
})();
