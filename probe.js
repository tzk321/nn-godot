const P = process.argv[2] || '9228';
(async () => {
  const list = await (await fetch('http://127.0.0.1:' + P + '/json/list')).json();
  const page = list.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pend = new Map();
  const call = (m, p) => new Promise(r => { pend.set(++id, r); ws.send(JSON.stringify({ id, method: m, params: p })); });
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } };
  await new Promise(r => ws.onopen = r);
  const r = await call('Runtime.evaluate', { returnByValue: true, expression: `JSON.stringify({url:location.href,text:(document.body.innerText||'').slice(0,400),canvas:!!document.querySelector('canvas'),storage:Object.keys(localStorage)})` });
  console.log(r.result?.value || JSON.stringify(r));
  ws.close(); process.exit(0);
})();
