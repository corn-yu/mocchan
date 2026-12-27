'use strict';
const { app, BrowserWindow, Tray, Menu, ipcMain, screen, shell, desktopCapturer, globalShortcut, dialog, nativeImage } = require('electron');
const fs = require('node:fs'),
  path = require('node:path'),
  { execFile } = require('node:child_process');
const B = require('./brain.js'),
  { search } = require('./search.js'),
  U = require('./update.js'),
  Ears = require('./hear.js');

const arg = k => process.argv.find(a => a.startsWith(k))?.slice(k.length) || '';
const TEST = app.isPackaged ? '' : arg('--test=');
const EARS = (!app.isPackaged && arg('--ears=')) || 'https://github.com/corn-yu/mocchan/releases/download/hearing-1/';
const WIKI = !app.isPackaged && arg('--wiki=');
const MIC = !app.isPackaged && arg('--mic=');
if (MIC) for (const [k, v] of [['use-fake-device-for-media-stream'], ['use-file-for-fake-audio-capture', MIC + '%noloop']]) app.commandLine.appendSwitch(k, v);
const API = (!app.isPackaged && arg('--api=')) || 'http://127.0.0.1:11434';
// a fixed place, whatever the app is called: what it remembers must outlive a new name
app.setPath('userData', TEST ? path.join(TEST, 'user') : path.join(app.getPath('appData'), 'おもち'));
if (!app.requestSingleInstanceLock()) app.quit();

const W = 380,
  H = 560;
let win, setWin, tray, quitting = false;
const file = n => path.join(app.getPath('userData'), n);
const load = n => {
  try {
    return JSON.parse(fs.readFileSync(file(n), 'utf8'));
  } catch (e) {
    return null;
  }
};
/* first beside it, then in its place: being switched off in the middle leaves the old one whole */
const store = (n, o) => {
  try {
    fs.writeFileSync(file(n + '.new'), JSON.stringify(o));
    fs.renameSync(file(n + '.new'), file(n));
  } catch (e) {}
};
let S, M, F, begun = false, log = [];
const L = { watch: false, hush: false, busy: null, last: 0, spoke: 0, noInvite: 0, small: null, gpu: null, pull: null };
const tell = (k, v) => win && !win.isDestroyed() && win.webContents.send(k, v);
const state = () => {
  const o = { s: S, watch: L.watch, movie: !!L.movie, hush: L.hush, busy: !!L.busy, ears: Ears.now(), upd: L.upd || null, ver: app.getVersion(), begun, f: { ...F, lv: B.level(F) } };
  tell('state', o);
  if (setWin && !setWin.isDestroyed()) setWin.webContents.send('state', o);
  tray?.setContextMenu(menu());
  return o;
};

/* ---------- the AI, which runs on this computer (Ollama) ---------- */
async function ask(p, body, ms, signal) {
  const c = new AbortController(),
    t = ms && setTimeout(() => c.abort(), ms);
  signal?.addEventListener('abort', () => c.abort());
  try {
    const r = await fetch(API + p, { method: body ? 'POST' : 'GET', body: body && JSON.stringify(body), signal: c.signal });
    if (!r.ok) throw Object.assign(new Error((await r.text().catch(() => '')).slice(0, 300) || r.status), { status: r.status });
    return r;
  } finally {
    if (!body?.stream) clearTimeout(t);
  }
}
function gpu() {
  return (L.gpu ||= new Promise(done => {
    execFile('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'], { timeout: 6000, windowsHide: true }, (e, out) => {
      const g = String(out || '')
        .split('\n')
        .map(l => /^(.*),\s*(\d+)\s*$/.exec(l.trim()))
        .filter(Boolean)
        .map(m => ({ name: m[1], mb: +m[2] }))
        .sort((a, b) => b.mb - a.mb)[0];
      done(!e && g ? g : { name: '', mb: 0 });
    });
  }));
}
async function ready() {
  const g = await gpu(),
    want = S.model || B.pickModel(g.mb);
  const o = { gpu: g, want, best: B.pickModel(g.mb), models: B.MODELS.map(m => ({ ...m, fits: B.fits(m.vram, g.mb) })), up: false, has: false, broken: !!L.broken, pull: L.pull };
  try {
    const r = await (await ask('/api/tags', null, 3000)).json();
    o.up = true;
    o.has = (r.models || []).some(m => m.name === want || m.model === want);
  } catch (e) {}
  return o;
}
async function lines(r, each) {
  const d = new TextDecoder();
  let rest = '';
  for await (const c of r.body) {
    rest += d.decode(c, { stream: true });
    const a = rest.split('\n');
    rest = a.pop();
    for (const l of a) if (l.trim()) each(JSON.parse(l));
  }
  if (rest.trim()) each(JSON.parse(rest));
}
async function pull() {
  if (L.pull && !L.pull.err) return;
  const model = (await ready()).want;
  const say = o => {
    L.pull = o;
    tell('pull', o);
  };
  say({ pct: 0 });
  try {
    const sz = {};
    await lines(await ask('/api/pull', { model, stream: true }), o => {
      if (o.error) throw new Error(o.error);
      if (o.digest && o.total) sz[o.digest] = [o.completed || 0, o.total];
      const a = Object.values(sz),
        t = a.reduce((n, x) => n + x[1], 0);
      if (t) say({ pct: Math.floor((a.reduce((n, x) => n + x[0], 0) / t) * 100) });
    });
    L.pull = null;
    tell('pull', { pct: 100, done: true });
  } catch (e) {
    say({ pct: 0, err: String(e.message).slice(0, 200) });
  }
}
const KEEP = '20m';
/* The model is fetched into the card before the first question, not during it. */
async function wake(on = true) {
  try {
    if (!on) await ask('/api/generate', { model: S.model || B.pickModel((await gpu()).mb), keep_alive: 0 }, 10e3);
    else if ((await ready()).has) {
      L.waking = true;
      await ask('/api/generate', { model: S.model || B.pickModel((await gpu()).mb), keep_alive: KEEP, options: { num_ctx: 8192 } }, 180e3);
    }
  } catch (e) {}
  L.waking = false;
}
async function think(messages, opt = {}) {
  const c = new AbortController();
  L.busy = c;
  state();
  const model = S.model || B.pickModel((await gpu()).mb);
  const body = { model, messages, think: !!opt.deep, stream: !!opt.each, keep_alive: KEEP, options: { num_ctx: 8192, temperature: opt.cool ? 0.4 : opt.mild ? 0.6 : S.joke === 'fun' ? 0.9 : 0.7, top_p: 0.9, repeat_penalty: 1.1, num_predict: opt.deep ? 1800 : opt.format ? 300 : 260 } };
  if (opt.format) body.format = opt.format;
  try {
    const r = await ask('/api/chat', body, opt.ms || 180e3, c.signal).catch(e => {
      if (!/think/i.test(e.message)) throw e;
      delete body.think; // an AI that cannot think first
      return ask('/api/chat', body, 180e3, c.signal);
    });
    let t = '';
    if (!opt.each) t = (await r.json()).message?.content || '';
    else
      await lines(r, o => {
        if (o.error) throw new Error(o.error);
        t += o.message?.content || '';
        opt.each(B.tidy(t));
      });
    L.broken = false;
    return c.signal.aborted ? null : t;
  } catch (e) {
    if (broken(e)) L.broken = true;
    throw e;
  } finally {
    if (L.busy === c) L.busy = null;
    state();
  }
}

/* ---------- looking at the screen ---------- */
async function look() {
  const at = screen.getDisplayMatching(win.getBounds()),
    k = Math.min(1, 1280 / at.size.width);
  // the character itself does not belong in the picture
  win.setContentProtection(true);
  try {
    await new Promise(r => setTimeout(r, 80));
    const l = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(at.size.width * k), height: Math.round(at.size.height * k) } });
    const s = l.find(x => x.display_id === String(at.id)) || l[0];
    if (!s || s.thumbnail.isEmpty()) return null;
    return { jpg: s.thumbnail.toJPEG(78).toString('base64'), small: grey(s.thumbnail) };
  } finally {
    if (!win.isDestroyed()) win.setContentProtection(false);
  }
}
const grey = i => {
  const b = i.resize({ width: 32, height: 18 }).toBitmap(),
    o = [];
  for (let n = 0; n < b.length; n += 4) o.push((b[n] + b[n + 1] + b[n + 2]) / 3);
  return o;
};
/* the windows come in the order they lie on the desktop */
async function title() {
  const own = new Set(BrowserWindow.getAllWindows().map(w => w.getMediaSourceId().split(':')[1]));
  const l = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } }).catch(() => []);
  return B.str(l.find(w => !own.has(w.id.split(':')[1]) && w.name)?.name, 100);
}

/* ---------- looking things up ---------- */
async function find(text, name) {
  const q = B.readFind(await think(B.findMessages(log, text, name), { format: B.FIND, cool: true, ms: 60e3 }));
  if (!q) return null;
  tell('say', { t: `「${q}」を調べてみるね…`, mood: 'think', plain: true, book: true });
  return (await search(q, WIKI)).pages;
}

/* ---------- talking ---------- */
const got = k => {
  const n = B.earn(F, k);
  if (n) store('friend.json', F), state(), tell('pt', n);
};
const keep = (me, t, own) => {
  log.push({ me, t, at: Date.now(), ...(own ? { own } : {}) });
  log = log.slice(-B.LOG);
  store('talk.json', log);
  if (me) L.fresh = (L.fresh || 0) + 1;
};
/* in a quiet moment after some talk: what of it is worth keeping for good? */
async function digest(now = false) {
  if (!begun || !L.fresh || L.busy || L.hush || L.pull || L.movie || (!now && Date.now() - L.spoke < 25e3)) return;
  const n = L.fresh;
  L.fresh = 0;
  try {
    const p = think(B.keepMessages(S, M, log.slice(-Math.min(24, n * 2 + 4))), { format: B.KEEP, cool: true }),
      mine = L.busy,
      l = B.readKeep(await p);
    if (mine.signal.aborted) return void (L.fresh += n); // somebody spoke: later
    if (l.filter(f => B.addTo(M.facts, f, 60)).length) store('memory.json', M);
  } catch (e) {}
}
/* Ollama answers, but parts of it are gone (seen once: llama-server.exe had vanished, nobody knows why) */
const broken = e => e.status === 500 && /binary not found|no such file|cannot find/i.test(e.message);
const why = e =>
  broken(e)
    ? { setup: true, t: 'Ollamaのファイルがなくなってるみたい。Ollamaを入れ直すと直るよ。設定の画面を見てね。' }
    : /memory|VRAM|allocat/i.test(e.message)
      ? { t: 'グラボがいっぱいで考えられないよ。ゲームやほかのアプリを閉じてから、もう一回聞いてくれる？' }
      : e.status === 404
    ? { setup: true, t: 'まだAIの準備ができてないみたい。準備の画面を見てね。' }
    : e.cause?.code === 'ECONNREFUSED' || /fetch failed/.test(e.message)
      ? { setup: true, t: '頭の中のAIが動いてないみたい。準備の画面を見てね。' }
      : e.name === 'AbortError'
        ? { t: '考えるのに時間がかかりすぎちゃった。もう一回聞いてくれる？' }
        : { t: 'うーん、うまく考えられなかった。もう一回聞いてくれる？' };
const startMovie = () => {
  if (L.movie) return false;
  if (L.hush) quiet(false);
  watch(true);
  L.movie = { notes: [], at: Date.now(), last: Date.now() };
  state();
  return true;
};
function invited(yes) {
  const i = L.invite;
  L.invite = null;
  if (!i) return;
  if (yes === true) return got('together'), void shell.openExternal(B.inviteUrl(i));
  L.noInvite = Date.now() + 40 * 60e3;
}
function eye(how) {
  const t = L.asked;
  L.asked = null;
  if (!t || (how !== 'once' && how !== 'on')) return;
  if (how === 'on') watch(true);
  log = log.slice(0, -2); // asked again right away, now with the picture
  return talk(t, true);
}
async function talk(text, withScreen) {
  text = B.str(text, 1000);
  if (!text) return;
  // an answer to its own question: may I look? shall we watch that?
  const yes = /^(うん|いいよ|いいね|はい|おっけ|オッケ|ok|どうぞ|見て|見る|見たい)/i.test(text) && text.length < 14,
    nope = /^(いや|ううん|だめ|ダメ|やだ|今はいい|いらない|やめ)/.test(text) && text.length < 14;
  if (L.asked && yes) return eye('once');
  if (L.asked && nope) L.asked = null;
  if (L.invite && (yes || nope)) {
    invited(yes);
    if (yes) return tell('say', { t: 'やった！開いたよ。いっしょに見よう！', mood: 'happy', done: true, plain: true });
  }
  const want = B.intent(text, !!L.movie),
    start = want === 'together' && startMovie(),
    end = want === 'end' && L.movie,
    movie = L.movie;
  if (want === 'show') withScreen = true;
  if (!withScreen && !L.watch && (want === 'seeing' || want === 'this')) {
    // it cannot see anything now: said by the program, since the AI would make something up
    L.busy?.abort();
    L.asked = text;
    const t = want === 'seeing' ? 'ううん、いまは画面を見てないよ。見せてくれる？' : 'どれどれ？画面を見てもいい？';
    keep(true, text);
    keep(false, t);
    L.spoke = Date.now();
    return tell('say', { t, mood: 'think', done: true, eye: true, plain: true });
  }
  L.busy?.abort();
  L.spoke = Date.now();
  const no = (L.no = (L.no || 0) + 1); // a newer question replaces this one
  const f = B.asksToKeep(text);
  if (f && B.addTo(M.facts, f, 60)) store('memory.json', M), got('keep');
  let mine,
    started = false;
  try {
    let shot = null,
      name = '';
    const see = withScreen || (L.watch && B.wantsPicture(text, want, movie)),
      beside = L.watch && !see;
    if (see || beside) [shot, name] = await Promise.all([see ? look().catch(() => null) : null, title()]);
    if (no !== L.no) return;
    L.busy?.abort();
    let found = null;
    if (S.find && !f && (want === 'find' || (!want && (!movie || beside) && text.length > 3 && B.asks(text)))) {
      const t = find(text, name).catch(() => null);
      mine = L.busy;
      tell('say', { t: '', mood: 'think' });
      found = await t;
      if (no !== L.no || mine.signal.aborted) return;
    }
    // a picture takes much of the room the AI has, so fewer pages go with it
    const m = B.chatMessages(S, M, log, text, shot?.jpg, name, found?.slice(0, shot ? 2 : 4), { beside, movie: !!movie && !beside, notes: beside ? null : movie?.notes, start, end: !!end, seeing: want === 'seeing' }),
      go = cool => {
        const p = think(m, { cool, mild: B.asks(text), deep: S.deep, each: t => ((started ||= !!t), L.busy === mine && t && !B.foreign(t) && !(movie && !beside && B.refuses(t)) && tell('say', { t })) });
        mine = L.busy;
        return p;
      },
      p = go(false);
    tell('say', { t: '', mood: 'think' });
    const t0 = Date.now(),
      slow = setInterval(() => {
        if (L.busy !== mine || started) return clearInterval(slow);
        const n = Math.round((Date.now() - t0) / 1000);
        if (n >= 5) tell('say', { t: `${L.waking ? 'AIを読み込んでるよ。最初だけ時間がかかるんだ' : '考え中だよ'}…（${n}秒）`, mood: 'think', plain: true });
      }, 1000);
    let a = B.tidy(await p);
    if (mine.signal.aborted) return;
    if (a && B.foreign(a)) a = B.tidy(await go(true)); // said again, more carefully
    if (B.foreign(a)) a = B.dropForeign(a);
    if ((start || (movie && !beside) || want === 'seeing') && B.refuses(a)) a = start ? 'やったー、見よう見よう！画面、ちゃんと見てるよ。' : end ? 'おもしろかったね！また一緒に見よう。' : 'ちゃんと見てるよ！つづき、つづき！';
    if (mine.signal.aborted) return;
    if (!a) throw new Error('empty');
    keep(true, text);
    got('talk');
    keep(false, a);
    L.pages = found || [];
    tell('say', { t: a, mood: B.moodOf(a), done: true, pages: L.pages.map(p => `${p.title}（${new URL(p.url).hostname.replace(/^www\./, '')}）`) });
  } catch (e) {
    if (mine?.signal.aborted) return;
    const w = why(e);
    tell('say', { t: w.t, mood: 'think', done: true, setup: w.setup });
  }
  L.spoke = Date.now();
  if (end) watch(false);
}
/* now and then, on its own: a thought about what is on the screen, or an invitation */
async function movieLook(now = false) {
  const m = L.movie,
    gap = { quiet: 90, normal: 45, much: 25, never: 90 }[S.chat] * 1000;
  if (L.hush || L.busy || L.pull || L.looking) return;
  if (!now && (Date.now() - m.last < gap || Date.now() - L.spoke < 15e3)) return;
  if (Date.now() - m.at > 4 * 3600e3) return watch(false); // forgotten
  L.looking = true;
  try {
    const shots = [];
    let small = null;
    for (let i = 0; i < 3; i++) {
      const s = await look().catch(() => null);
      if (L.movie !== m || L.busy) return;
      if (s) shots.push(s.jpg), (small = s.small);
      if (i < 2) await new Promise(r => setTimeout(r, now ? 50 : 2000));
    }
    m.last = Date.now();
    if (!shots.length || (B.differ(m.small, small) < 0.004 && !now)) return; // paused
    m.small = small;
    const p = think(B.sceneMessages(S, M, log, shots, await title(), m.notes), { format: B.SCENE }),
      mine = L.busy,
      r = B.readScene(await p);
    if (!r || mine.signal.aborted || L.movie !== m || L.hush) return;
    if (r.scene && r.scene !== m.notes.at(-1)) m.notes = [...m.notes, r.scene].slice(-30);
    if (!r.say || log.some(e => !e.me && e.t === r.say)) return tell('mood', r.mood);
    keep(false, r.say, true);
    L.spoke = Date.now();
    tell('say', { t: r.say, mood: r.mood, done: true, own: true });
  } catch (e) {
  } finally {
    L.looking = false;
  }
}
async function peek(now = false) {
  if (begun && L.movie) return movieLook(now);
  const every = B.EVERY[S.chat] * 1000;
  if (!begun || !L.watch || L.hush || L.busy || L.pull) return;
  if (!now && (Date.now() - L.last < every || Date.now() - L.spoke < Math.min(every, 60e3))) return;
  L.last = Date.now();
  let mine;
  try {
    const [shot, name] = await Promise.all([look(), title()]);
    if (!shot || L.busy || !L.watch || L.hush) return;
    // nothing has moved since the last look: nobody is there, or nothing is new
    const still = B.differ(L.small, shot.small) < 0.004;
    L.small = shot.small;
    if (still && !now) return tell('mood', 'sleepy');
    const may = Date.now() > L.noInvite,
      p = think(B.lookMessages(S, M, log, shot.jpg, name, may), { format: B.LOOK });
    mine = L.busy;
    const r = B.readLook(await p, may);
    if (!r || mine.signal.aborted || !L.watch || L.hush) return;
    const a = B.addTo(M.likes, r.like, 40),
      b = B.addTo(M.curious, r.curious, 20);
    if (a || b) store('memory.json', M);
    if (!r.say || log.some(e => !e.me && e.t === r.say)) return tell('mood', r.mood);
    keep(false, r.say, true);
    L.spoke = Date.now();
    if (r.invite) L.noInvite = Date.now() + 10 * 60e3;
    L.invite = r.invite;
    tell('say', { t: r.say, mood: r.mood, done: true, own: true, invite: r.invite });
  } catch (e) {}
}
const quiet = on => {
  L.hush = on;
  if (on) {
    L.movie = null;
    L.busy?.abort();
    tell('stop');
    wake(false); // the card is free for a game again
  } else if (begun) wake();
  state();
};
const watch = on => {
  L.watch = on;
  if (!on) L.movie = null;
  L.last = Number.isFinite(B.EVERY[S.chat]) ? Date.now() - B.EVERY[S.chat] * 1000 + 20e3 : 0; // the first look after 20 seconds
  L.small = null;
  if (!on) L.busy?.abort();
  state();
};

/* ---------- windows ---------- */
const inside = (x, y) => {
  const a = screen.getDisplayMatching({ x, y, width: W, height: H }).workArea,
    m = (W - S.size) / 2;
  return { x: Math.round(Math.min(a.x + a.width - W + m, Math.max(a.x - m, x))), y: Math.round(Math.min(a.y + a.height - H, Math.max(a.y - H + S.size + 90, y))) };
};
function make() {
  const p = inside(...spot());
  win = new BrowserWindow({
    ...p, width: W, height: H, transparent: true, frame: false, resizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: true, hasShadow: false, show: false, title: 'もっちゃん', icon: path.join(__dirname, 'assets/icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  if (process.platform === 'win32') win.setIgnoreMouseEvents(true, { forward: true });
  guard(win);
  win.loadFile(path.join(__dirname, 'ui/index.html'));
  win.on('close', e => !quitting && e.preventDefault());
}
function guard(w) {
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', e => e.preventDefault());
}
function openSet() {
  if (setWin && !setWin.isDestroyed()) return setWin.show(), setWin.focus();
  setWin = new BrowserWindow({
    width: 860, height: 740, minWidth: 560, title: 'もっちゃん', autoHideMenuBar: true, backgroundColor: '#fff9f0', icon: path.join(__dirname, 'assets/icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true },
  });
  setWin.setMenu(null);
  guard(setWin);
  // closed before the start: nothing would be left on the screen, so the app ends too
  setWin.on('closed', () => ((setWin = null), !begun && !quitting && app.quit()));
  setWin.loadFile(path.join(__dirname, 'ui/settings.html'));
}
const start = () => {
  begun = true;
  win.setBounds({ ...inside(...spot()), width: W, height: H });
  win.showInactive();
  setWin?.hide();
  state();
  tell('begin');
  wake();
  got('hello');
};
const spot = () => {
  const a = screen.getPrimaryDisplay().workArea;
  return [S.x ?? a.x + a.width - W + 40, S.y ?? a.y + a.height - H];
};
const showIt = () => {
  if (!begun) return openSet();
  win.showInactive();
  win.setBounds({ ...inside(...win.getPosition()), width: W, height: H });
};
const menu = () =>
  Menu.buildFromTemplate([
    { label: `${S.name}を出す`, click: showIt },
    { label: '画面を見ていい', enabled: begun, type: 'checkbox', checked: L.watch, click: () => watch(!L.watch) },
    { label: '静かにしてもらう', type: 'checkbox', checked: L.hush, click: () => quiet(!L.hush) },
    { type: 'separator' },
    { label: '設定・着せかえ', click: openSet },
    { label: 'しまう', click: () => (watch(false), win.hide()) },
    { label: '終了', click: () => app.quit() },
  ]);

/* for the test of the finished app: fetches the ears, lets them hear a recording and writes down what they heard */
async function hearTest(f) {
  let t;
  try {
    await Ears.get();
    const b = fs.readFileSync(f).subarray(44),
      p = Float32Array.from({ length: b.length >> 1 }, (_, i) => b.readInt16LE(i * 2) / 32768);
    t = await Ears.words(p.buffer);
  } catch (e) {
    t = 'error ' + e.message;
  }
  fs.writeFileSync(path.join(app.getPath('temp'), 'mocchan-heard.txt'), t + ' ' + JSON.stringify(Ears.now()));
  app.exit(0);
}
app.on('second-instance', () => win && openSet());
app.on('before-quit', () => (quitting = true));
app.on('window-all-closed', () => {});
app.whenReady().then(() => {
  S = B.cleanSettings(load('settings.json'));
  M = B.cleanMem(load('memory.json'));
  F = B.cleanFriend(load('friend.json'));
  log = B.cleanLog(load('talk.json'));
  Ears.start(path.join(app.getPath('userData'), 'hearing'), EARS, () => state());
  if (arg('--hear-test=')) return hearTest(arg('--hear-test='));
  // only the character itself may listen, and nothing here may ask for anything else
  require('electron').session.defaultSession.setPermissionRequestHandler((w, k, ok, d) => ok(k === 'media' && w === win?.webContents && !d.mediaTypes?.includes('video')));
  make();
  openSet();
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'assets/tray.png')));
  tray.setToolTip('もっちゃん');
  tray.on('click', showIt);
  state();
  globalShortcut.register('Control+Shift+M', () => {
    showIt();
    if (!begun) return;
    win.focus();
    tell('open');
  });
  globalShortcut.register('Control+Shift+Space', () => begun && (showIt(), tell('mic')));
  screen.on('display-metrics-changed', () => begun && win.isVisible() && showIt());
  setInterval(peek, 5000);
  setInterval(digest, 7000);
  if (app.isPackaged) U.start(o => {
    L.upd = o;
    state();
  }, process.argv.includes('--update-now'));
  if (TEST) require('./test/smoke.js')({ app, win, L, S: () => S, M: () => M, dir: TEST, peek, watch, quiet, start, digest, log: () => log, F: () => F, openSet, setWin: () => setWin });
});

/* only the app's own two pages may ask for anything */
const own = e => {
  const u = e.senderFrame?.url || '';
  return u.startsWith('file:') && (e.sender === win?.webContents || e.sender === setWin?.webContents);
};
const on = (k, f) => ipcMain.handle(k, (e, ...a) => (own(e) ? f(...a) : null));
on('state', state);
on('ready', ready);
on('pull', () => void pull());
on('getAI', () => shell.openExternal('https://ollama.com/download/windows'));
on('talk', (t, scr) => talk(t, scr === true));
on('movie', () => (L.movie ? talk('ここまでにしよう', true) : talk('一緒に動画見よう！', true)));
on('eye', how => eye(how));
on('ears', () => void Ears.get());
on('spoken', async pcm => {
  if (!(pcm instanceof ArrayBuffer) || pcm.byteLength % 4 || pcm.byteLength > 30 * 16000 * 4 || !Ears.has()) return '';
  return B.spoken(await Ears.words(pcm).catch(() => ''));
});
on('wakeEars', () => Ears.has() && void Ears.words(null).catch(() => {}));
on('stop', () => void L.busy?.abort());
on('watch', v => watch(v === true));
on('quiet', v => quiet(v === true));
on('settings', openSet);
on('invite', yes => invited(yes));
on('page', i => {
  const p = Number.isInteger(i) && L.pages?.[i];
  if (p) shell.openExternal(p.url); // https only, see search.js
});
on('save', o => {
  if (!o || typeof o !== 'object') return;
  if (typeof o.char === 'string') S = B.change(S, o.char);
  else S = B.cleanSettings({ ...S, ...o, kept: S.kept, char: S.char, x: S.x, y: S.y });
  if (!B.FREE.includes(S.hat) && !F.has.includes(S.hat)) S.hat = '';
  store('settings.json', S);
  state();
});
on('start', start);
on('update', () => U.now());
on('lists', () => ({ chars: B.CHARS, shop: B.SHOP, food: B.FOOD, free: B.FREE }));
on('buy', k => {
  if (!B.buy(F, k)) return false;
  store('friend.json', F);
  if (B.FOOD[k]) tell('eat', k);
  state();
  return true;
});
/* where it sits, as parts of the main display: 0…1 from left to right and from top to bottom */
on('area', () => {
  const a = screen.getPrimaryDisplay().workArea,
    [x, y] = spot();
  return { w: a.width, h: a.height, x: (x + W / 2 - a.x) / a.width, y: (y + H - a.y) / a.height };
});
on('place', (x, y) => {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const a = screen.getPrimaryDisplay().workArea,
    p = inside(Math.round(a.x + x * a.width - W / 2), Math.round(a.y + y * a.height - H));
  [S.x, S.y] = [p.x, p.y];
  store('settings.json', S);
  if (begun) win.setBounds({ ...p, width: W, height: H });
});
on('picture', async () => {
  const r = await dialog.showOpenDialog(setWin, { properties: ['openFile'], filters: [{ name: '画像', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }] });
  if (!r.filePaths[0]) return '';
  if (fs.statSync(r.filePaths[0]).size > 4e6) return 'big';
  const x = path.extname(r.filePaths[0]).slice(1).toLowerCase().replace('jpg', 'jpeg');
  return `data:image/${x};base64,${fs.readFileSync(r.filePaths[0]).toString('base64')}`;
});
on('memory', () => M);
on('forget', (k, i) => {
  if (k === 'all') {
    M = B.cleanMem(null);
    log = [];
    store('talk.json', log);
  } else if (Array.isArray(M[k]) && Number.isInteger(i)) M[k].splice(i, 1);
  store('memory.json', M);
  return M;
});
on('mouse', over => process.platform === 'win32' && win.setIgnoreMouseEvents(over !== true, { forward: true }));
on('move', (dx, dy) => {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
  const [x, y] = win.getPosition(),
    p = inside(x + dx, y + dy);
  // the size is given again each time: with a scaled display the window would otherwise grow bit by bit
  win.setBounds({ ...p, width: W, height: H });
  return p.x === Math.round(x + dx);
});
on('moved', () => {
  [S.x, S.y] = win.getPosition();
  store('settings.json', S);
});
