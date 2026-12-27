'use strict';
/* Looks things up on the whole web. The first two are search services that may be used without an account or key (100 a day at You.com);
   they speak MCP, a small protocol of JSON messages. Wikipedia is asked when they have nothing. Only the search words are sent. */
const B = require('./brain.js');
const PLACES = {
  you: { url: 'https://api.you.com/mcp/free', tool: 'you-search', args: q => ({ query: q, count: 5, safesearch: 'strict' }) },
  parallel: { url: 'https://search.parallel.ai/mcp', tool: 'web_search', args: q => ({ objective: q, search_queries: [q] }) },
};
const UA = 'mocchan (personal desktop app)';

/* the answer comes either as plain JSON or as a stream of events */
async function reply(r, id) {
  if (!r.ok) throw new Error('http ' + r.status);
  const t = await r.text();
  if (t.length > 3e6) throw new Error('too long');
  const all = (r.headers.get('content-type') || '').includes('event-stream')
    ? t.split(/\r?\n\r?\n/).map(e => e.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).join('\n')).filter(Boolean)
    : [t];
  for (const x of all) {
    const o = JSON.parse(x);
    if (o.id !== id) continue;
    if (o.error || o.result?.isError) throw new Error('refused');
    return o.result;
  }
  throw new Error('no answer');
}
async function mcp(p, q, url = p.url) {
  const signal = AbortSignal.timeout(12e3),
    h = { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'User-Agent': UA };
  const send = (o, x = {}) => fetch(url, { method: 'POST', headers: { ...h, ...x }, body: JSON.stringify({ jsonrpc: '2.0', ...o }), signal, redirect: 'error' });
  const a = await send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'mocchan', version: '1' } } }),
    s = a.headers.get('mcp-session-id'),
    i = await reply(a, 1),
    x = { 'MCP-Protocol-Version': i.protocolVersion || '2025-06-18', ...(s ? { 'Mcp-Session-Id': s } : {}) };
  await (await send({ method: 'notifications/initialized' }, x)).arrayBuffer();
  return pages(await reply(await send({ id: 2, method: 'tools/call', params: { name: p.tool, arguments: p.args(q) } }, x), 2));
}

const ok = u => {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && !x.username ? x.href : '';
  } catch (e) {
    return '';
  }
};
const flat = v => (typeof v === 'string' ? v : Array.isArray(v) ? v.map(flat).join(' ') : v && typeof v === 'object' ? flat(v.text || v.markdown || v.content || '') : '');
/* Where the results lie in the answer is not written down anywhere, so everything that has an address and a title counts. */
function pages(r) {
  const out = [],
    add = (url, title, text) => {
      const u = ok(url);
      text = B.str(flat(text).replace(/<[^>]*>/g, '').replace(/\s+/g, ' '), 500);
      if (u && text && out.length < 5 && !out.some(p => p.url === u)) out.push({ url: u, title: B.str(title, 80) || new URL(u).hostname, text });
    };
  const walk = (o, n = 0) => {
    if (!o || typeof o !== 'object' || n > 6) return;
    if (typeof o.url === 'string') add(o.url, o.title || o.name, [o.excerpts, o.snippets, o.description, o.snippet, o.content, o.text].map(flat).find(t => t.trim()) || '');
    for (const v of Object.values(o)) walk(v, n + 1);
  };
  walk(r?.structuredContent);
  for (const c of Array.isArray(r?.content) ? r.content : []) {
    if (out.length || c?.type !== 'text' || typeof c.text !== 'string') continue;
    try {
      walk(JSON.parse(c.text));
    } catch (e) {
      // written out for reading: each part from one address to the next belongs to that address
      const m = [...c.text.matchAll(/https:\/\/[^\s)\]>"'<]+/g)];
      m.forEach((x, i) => {
        const before = c.text.slice(i ? m[i - 1].index + m[i - 1][0].length : 0, x.index),
          title = /(?:title:\s*|\[|^#+\s*|\*\*)([^\]\n*]{3,120})[^\n]*\n?[^\n]*$/im.exec(before)?.[1] || '';
        add(x[0], title, c.text.slice(x.index + x[0].length, m[i + 1]?.index ?? c.text.length).replace(/^[)\]\s]+/, ''));
      });
    }
  }
  return out;
}
async function wiki(q, url) {
  const r = await fetch(url || B.wikiUrl(q), { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8000) });
  return B.readWiki(r.ok ? await r.json() : null).map(p => ({ ...p, url: B.pageUrl(p.title) }));
}
/* test: another address for each, used only while developing */
async function search(q, test = null) {
  for (const [k, p] of Object.entries(PLACES)) {
    const l = await mcp(p, q, test ? test + '/' + k : p.url).catch(() => []);
    if (l.length) return { from: k, pages: l };
  }
  return { from: 'wiki', pages: await wiki(q, test && test + '/wiki').catch(() => []) };
}
module.exports = { search, pages, reply };
