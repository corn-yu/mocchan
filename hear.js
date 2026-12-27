'use strict';
/* The ears: fetched once (170 MB), then everything happens on this computer. */
const { utilityProcess } = require('electron');
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto');
const FILES = {
  'tokens.txt': [45754, '2c3ac659818a48a0c04010e0593bbc4d7c8a24a054340b01131499c05fd52def'],
  'joiner.onnx': [2696970, '49cc7ea1d3d35a40a27442db5e89996da64bf0e683a903dce76e99e57a12e4de'],
  'decoder.onnx': [11767836, '58b18211ae06265466bfa17172dab574df94f76c8bcb61a3640c28ba860e4124'],
  'encoder.onnx': [154670139, '2c7bd08a8a99f9ddd0d9e458456577b1f6279214e51426f114f9eced44c54e1d'],
};
const ALL = Object.values(FILES).reduce((n, f) => n + f[0], 0);
let dir,
  url,
  tell = () => {},
  state = null,
  proc = null,
  n = 0,
  idle;
const wait = new Map();
const has = () => Object.entries(FILES).every(([f, [size]]) => fs.statSync(path.join(dir, f), { throwIfNoEntry: false })?.size === size);
function start(d, u, t) {
  dir = d;
  url = u;
  tell = t;
}
const now = () => state || { ok: has() };
const say = s => tell((state = s) || now());
async function get() {
  if (state && !state.err) return;
  let got = 0;
  say({ pct: 0 });
  try {
    fs.mkdirSync(dir, { recursive: true });
    for (const [f, [size, sum]] of Object.entries(FILES)) {
      const to = path.join(dir, f);
      if (fs.statSync(to, { throwIfNoEntry: false })?.size !== size) {
        const r = await fetch(url + f);
        if (!r.ok) throw new Error('http ' + r.status);
        const h = crypto.createHash('sha256'),
          fd = fs.openSync(to + '.new', 'w');
        let seen = 0;
        try {
          for await (const c of r.body) {
            if ((seen += c.length) > size) throw new Error('size');
            h.update(c);
            fs.writeSync(fd, c);
            const pct = Math.floor(((got + seen) / ALL) * 100);
            if (pct !== state.pct) say({ pct });
          }
        } finally {
          fs.closeSync(fd);
        }
        if (h.digest('hex') !== sum) throw new Error('checksum');
        fs.renameSync(to + '.new', to);
      }
      got += size;
    }
    say(null);
    words(null).catch(() => {}); // warm up
  } catch (e) {
    say({ err: String(e.message).slice(0, 100) });
  }
}
function stop() {
  const p = proc;
  proc = null;
  p?.kill();
  for (const w of wait.values()) w.no(new Error('stopped'));
  wait.clear();
}
/* pcm: 16 kHz mono; null only gets it ready */
function words(pcm) {
  if (!proc) {
    const p = (proc = utilityProcess.fork(path.join(__dirname, 'hear-worker.js'), [dir], { serviceName: 'mocchan-ears' }));
    p.on('message', m => {
      const w = wait.get(m.id);
      wait.delete(m.id);
      m.err ? w?.no(new Error(m.err)) : w?.yes(m.text);
    });
    p.on('exit', () => p === proc && stop());
  }
  clearTimeout(idle);
  idle = setTimeout(stop, 15 * 60e3); // gives its 600 MB of memory back
  return new Promise((yes, no) => {
    const id = ++n,
      t = setTimeout(() => (wait.delete(id), no(new Error('late'))), 40e3);
    wait.set(id, { yes: v => (clearTimeout(t), yes(v)), no: e => (clearTimeout(t), no(e)) });
    proc.postMessage({ id, pcm });
  });
}
module.exports = { start, now, get, words, stop, has };
