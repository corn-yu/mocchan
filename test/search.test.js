const t = require('node:test'), a = require('node:assert'), http = require('node:http'), { search, pages } = require('../search.js');
const P = { url: 'https://a.jp/x', title: 'A', description: 'あ', snippets: ['い', 'う'] };
t('finds results wherever they lie', () => {
  a.deepEqual(pages({ structuredContent: { results: { web: [P] } } }), [{ url: 'https://a.jp/x', title: 'A', text: 'い う' }]);
  a.equal(pages({ content: [{ type: 'text', text: JSON.stringify({ results: [{ url: 'https://b.jp/', title: 'B', excerpts: ['え'] }] }) }] })[0].text, 'え');
  const m = pages({ content: [{ type: 'text', text: 'WEB RESULTS\n\nTitle: 城の作り方\nURL: https://c.jp/1\nDescription: 石を使う\n\nTitle: 屋根\nURL: https://c.jp/2\nSnippets:\n- 階段で作る' }] });
  a.equal(m.length, 2); a.equal(m[0].title, '城の作り方'); a.ok(m[0].text.includes('石を使う')); a.equal(m[1].title, '屋根'); a.ok(m[1].text.includes('階段'));
  a.equal(pages({ content: [{ type: 'text', text: '1. [黒曜石 - Wiki](https://d.jp/k)\n溶岩に水' }] })[0].title, '黒曜石 - Wiki');
  for (const u of ['javascript:alert(1)', 'file:///c:/x', 'http://e.jp', 'https://u:p@e.jp']) a.equal(pages({ structuredContent: { r: [{ url: u, title: 'x', text: 'y' }] } }).length, 0, u);
  a.deepEqual(pages(null), []); a.deepEqual(pages({ content: 'x' }), []);
});
t('talks the protocol, and falls back', async () => {
  let mode = 'sse', seen = [];
  const s = http.createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; const o = b ? JSON.parse(b) : {}; seen.push([q.url, o.method, q.headers['mcp-session-id']]);
    if (q.url === '/wiki') return r.end(JSON.stringify({ query: { pages: [{ title: 'W', index: 1, extract: 'w' }] } }));
    if (mode === 'down' || (mode === 'you' && q.url === '/you')) { r.statusCode = 429; return r.end('x'); }
    if (!('id' in o)) { r.statusCode = 202; return r.end(); }
    r.setHeader('mcp-session-id', 'S1'); const x = JSON.stringify({ jsonrpc: '2.0', id: o.id, result: o.method === 'initialize' ? { protocolVersion: '2025-06-18' } : { structuredContent: { results: { web: [P] } } } });
    if (mode === 'sse') { r.setHeader('content-type', 'text/event-stream'); r.end(`event: message\ndata: ${x}\n\n`); } else { r.setHeader('content-type', 'application/json'); r.end(x); } });
  await new Promise(d => s.listen(0, d)); const u = 'http://127.0.0.1:' + s.address().port;
  let g = await search('q', u); a.equal(g.from, 'you'); a.equal(g.pages.length, 1); a.deepEqual(seen.map(x => x[1]), ['initialize', 'notifications/initialized', 'tools/call']); a.equal(seen[2][2], 'S1');
  mode = 'you'; g = await search('q', u); a.equal(g.from, 'parallel'); mode = 'down'; g = await search('q', u); a.equal(g.from, 'wiki'); a.equal(g.pages[0].url, 'https://ja.wikipedia.org/wiki/W');
  s.close(); s.closeAllConnections();
});
