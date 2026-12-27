'use strict';
const $ = s => document.querySelector(s),
  mo = $('#mo');
let st = null,
  mood = 'smile',
  hideT,
  over = null,
  busy = false,
  lastTouch = Date.now();
const draw = () => {
  const s = st.s,
    k = [s.img ? 'i' + s.img.length + s.img.slice(-40) : s.char + s.color + s.hat + mood].join();
  $('#me').style.setProperty('--s', s.size + 'px');
  if (mo.dataset.k === k) return;
  mo.dataset.k = k;
  if (s.img) {
    const i = new Image();
    i.src = s.img;
    i.alt = '';
    mo.replaceChildren(i);
  } else mo.innerHTML = mochi(s, mood); // colour and hat are checked against fixed lists before they get here
};
const feel = (m, back) => {
  mood = m || 'smile';
  if (st) draw();
  clearTimeout(feel.t);
  if (back) feel.t = setTimeout(() => feel('smile'), back);
};
function setState(o) {
  if (o.upd && !st?.upd && o.begun && !o.hush && $('#bub').hidden) setTimeout(() => $('#bub').hidden && say({ t: '新しいもっちゃんが出たみたい！設定の画面から更新できるよ。', mood: 'happy', done: true, setup: true, plain: true }), 500);
  st = o;
  busy = o.busy;
  $('#badge').hidden = !o.watch || o.hush;
  $('#badge').textContent = o.movie ? 'いっしょに見てる' : '見てるよ';
  $('[data-a=movie]').textContent = o.movie ? '見おわる' : '一緒に見る';
  $('[data-a=movie]').setAttribute('aria-pressed', o.movie);
  const w = $('[data-a=watch]'),
    q = $('[data-a=quiet]');
  w.textContent = o.watch ? '画面を見てる' : '画面を見ていい';
  w.setAttribute('aria-pressed', o.watch);
  q.textContent = o.hush ? '静かにしてる' : '静かに';
  q.setAttribute('aria-pressed', o.hush);
  $('#eye').hidden = o.watch;
  mo.title = `${o.s.name}（クリックで話す・ドラッグで動かす）`;
  draw();
}
const speak = (t, m) => (st.hush ? silence() : sound(st.s, t, m));
function button(t, f, go) {
  const b = document.createElement('button');
  b.textContent = t;
  if (go) b.className = 'go';
  b.onclick = f;
  $('#btns').append(b);
}
/* on: still reading. Afterwards it is kept as long as the pages can be opened */
function hold(yes, on) {
  const b = $('#book');
  if (yes && b.hidden) b.innerHTML = book(st.s.color);
  b.hidden = !yes;
  b.classList.toggle('low', st.s.char !== 'mochi' || !!st.s.img); // their faces sit lower
  b.classList.toggle('on', !!on);
}
const shut = () => {
  hold(false);
  $('#bub').hidden = true;
  mo.classList.remove('talk');
};
function say(o) {
  $('#lis').hidden = true;
  clearTimeout(hideT);
  $('#btns').replaceChildren();
  $('#txt').textContent = (o.plain ? o.t : shown(st.s, o.t, o.mood || mood)) || '…';
  $('#txt').scrollTop = 1e6;
  $('#bub').hidden = false;
  if (o.mood) feel(o.mood);
  if (o.book) hold(true, true);
  else if (o.done) hold(!!o.pages?.length);
  mo.classList.toggle('talk', !!o.t && !o.done);
  if (!o.done) return;
  const heard = speak(o.t, o.mood);
  if (o.own) byVoice = false;
  else if (byVoice && st.s.again && !o.setup) Promise.resolve(heard).then(() => byVoice && !Mic.on && $('#bub').hidden === false && talkIn(Math.min(20, 6 + o.t.length * 0.12), true));
  if (o.setup) button('設定を開く', () => app.settings(), true);
  o.pages?.slice(0, 2).forEach((p, i) => {
    button('', () => app.page(i));
    const b = $('#btns').lastChild,
      t = document.createElement('span');
    b.className = 'link';
    b.title = `ひらく：${p}`;
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${LINK}</svg>`;
    t.textContent = p;
    b.append(t);
  });
  if (o.eye) {
    button('1回だけ見せる', () => app.eye('once'), true);
    button('ずっと見てていい', () => app.eye('on'));
  }
  if (o.invite) {
    button(o.invite.where === 'youtube' ? `YouTubeで見る：${o.invite.q}` : `調べる：${o.invite.q}`, () => (app.invite(true), feel('happy', 4000), shut()), true);
    button('今はいい', () => (app.invite(false), shut()));
  }
  hideT = setTimeout(() => (shut(), feel('smile'), o.invite && app.invite(false)), (o.invite || o.eye || o.setup || o.pages?.length ? 25e3 : 7e3) + o.t.length * 130);
}
app.on('state', setState);
app.on('say', say);
app.on('mood', m => $('#bub').hidden && feel(m, m === 'sleepy' ? 60e3 : 8000));
app.on('stop', () => ((byVoice = false), Mic.on?.stop?.(false), silence(), clearTimeout(hideT), shut(), feel('smile')));
app.on('open', () => ask(true));
/* ---------- by voice ---------- */
let byVoice = false;
/* after: an answer still stands in the bubble. It stays there to be read until somebody really speaks */
async function talkIn(wait, after = false) {
  if (Mic.on) return Mic.on.stop?.(true); // pressed again: that was all
  if (!st.ears.ok) return say({ t: st.ears.pct != null ? `耳をダウンロード中だよ。あと少し待ってね（${st.ears.pct}%）` : '声を聞くには、耳の準備がいるんだ。設定の「声で話しかける」でできるよ。', mood: 'think', done: true, setup: true, plain: true });
  silence();
  walk = 0;
  byVoice = true;
  app.wakeEars();
  const m = $('#mic');
  m.setAttribute('aria-pressed', 'true');
  clearTimeout(hideT);
  const lis = $('#lis');
  if (!after) {
    $('#btns').replaceChildren();
    $('#txt').textContent = '聞いてるよ…';
    feel('smile');
  } else lis.textContent = '続けて話せるよ…';
  lis.hidden = !after;
  $('#bub').hidden = false;
  mo.classList.add('ear');
  let pcm = null,
    err = '';
  try {
    pcm = await listen(wait, (v, on) => {
      mo.style.setProperty('--v', v);
      if (on) (after ? lis : $('#txt')).textContent = 'うんうん…';
    });
  } catch (e) {
    err = e.name === 'NotAllowedError' ? 'マイクが使えないみたい。Windowsの設定の「プライバシー」→「マイク」を見てね。' : 'マイクが見つからないよ。つながってるか見てね。';
  }
  m.setAttribute('aria-pressed', 'false');
  mo.classList.remove('ear');
  lis.hidden = true;
  if (err) return (byVoice = false), say({ t: err, mood: 'think', done: true, plain: true });
  const t = pcm && (await app.spoken(pcm.buffer));
  if (!t) {
    byVoice = false;
    if (!after) return say({ t: 'あれ、聞こえなかったよ。もう一回言って？', mood: 'think', done: true, plain: true });
    hideT = setTimeout(() => (shut(), feel('smile')), 5000);
    return;
  }
  hold(false);
  $('#btns').replaceChildren();
  $('#txt').textContent = `「${t}」`;
  app.talk(t, $('#eye').getAttribute('aria-pressed') === 'true');
}
$('#mic').onclick = () => talkIn(8);
app.on('mic', () => talkIn(8));
app.on('pt', n => {
  const e = document.createElement('div');
  e.className = 'pt';
  e.textContent = `+${n}`;
  $('#me').append(e);
  setTimeout(() => e.remove(), 1800);
});
app.on('eat', () => {
  feel('happy', 5000);
  mo.classList.add('talk');
  setTimeout(() => mo.classList.remove('talk'), 2200);
  if ($('#bub').hidden) say({ t: 'もぐもぐ…おいしい！ありがとう！', mood: 'happy', done: true });
});
app.on('begin', () =>
  app.ready().then(r => {
    if (!r.up || !r.has) say({ t: `${st.s.name}だよ！おしゃべりするには、AIの準備がいるんだ。設定の画面でできるよ。`, mood: 'happy', done: true, setup: true, plain: true });
    else say({ t: 'やっほー！クリックしたら話せるよ。', mood: 'happy', done: true });
  }),
);
app.state().then(setState);

/* ---------- asking ---------- */
function ask(on) {
  $('#ask').hidden = $('#bar').hidden = !on;
  if (on) $('#q').focus();
}
$('#ask').onsubmit = e => {
  e.preventDefault();
  const t = $('#q').value.trim();
  if (!t) return;
  hold(false);
  $('#q').value = '';
  silence();
  byVoice = false;
  app.talk(t, $('#eye').getAttribute('aria-pressed') === 'true');
};
$('#eye').onclick = e => e.target.setAttribute('aria-pressed', e.target.getAttribute('aria-pressed') !== 'true');
$('#bar').onclick = e => {
  const a = e.target.dataset?.a;
  if (a === 'watch') app.watch(!st.watch);
  else if (a === 'movie') app.movie();
  else if (a === 'quiet') app.quiet(!st.hush);
  else if (a) app.settings();
};
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  byVoice = false;
  if (Mic.on) Mic.on.stop?.(false);
  else if (busy) app.stop(), shut(), feel('smile');
  else if (!$('#bub').hidden) shut(), silence();
  else ask(false);
});

/* ---------- touching: a press talks, pulling carries it ---------- */
let g = null,
  carried = 0;
mo.onpointerdown = e => {
  if (e.button) return;
  mo.setPointerCapture(e.pointerId);
  g = { x: e.screenX, y: e.screenY, far: false };
  walk = 0;
};
mo.onpointermove = e => {
  if (!g) return;
  const dx = e.screenX - g.x,
    dy = e.screenY - g.y;
  if (!g.far && Math.hypot(dx, dy) < 5) return;
  if (!g.far) mo.classList.add('drag'), feel('surprised');
  g.far = true;
  g.x = e.screenX;
  g.y = e.screenY;
  app.move(dx, dy);
};
mo.onpointerup = mo.onpointercancel = () => {
  if (!g) return;
  const far = g.far;
  g = null;
  mo.classList.remove('drag');
  bounce();
  if (far) (carried = Date.now()), app.moved(), feel('happy', 2500);
};
mo.onclick = () => {
  if (Date.now() - carried < 300) return; // the end of a pull, not a press
  ask($('#ask').hidden);
};
function bounce() {
  mo.classList.remove('poke');
  void mo.offsetWidth;
  mo.classList.add('poke');
  setTimeout(() => mo.classList.remove('poke'), 520);
}

/* everything but the character and its bubble lets the mouse through to what lies behind */
addEventListener('mousemove', e => {
  lastTouch = Date.now();
  const v = !!g || !!document.elementFromPoint(e.clientX, e.clientY)?.closest('.hit');
  if (v !== over) app.mouse((over = v));
});

/* ---------- a life of its own ---------- */
let walk = 0;
async function stroll() {
  let d = Math.random() < 0.5 ? -1 : 1;
  walk = 1;
  mo.classList.add('hop');
  for (let i = 0; i < 60 + Math.random() * 80 && walk; i++) {
    if ((await app.move(d * 2, 0)) === false) d = -d;
    await new Promise(r => setTimeout(r, 33));
  }
  walk = 0;
  mo.classList.remove('hop');
}
setInterval(() => {
  if (!st?.begun || g || walk || busy || st.hush || !$('#bub').hidden || !$('#ask').hidden || over) return;
  const r = Math.random();
  if (Date.now() - lastTouch > 10 * 60e3) return feel('sleepy');
  if (r < 0.1 && st.s.walk) stroll();
  else if (r < 0.2) feel('happy', 3000), bounce();
  else if (r < 0.26) feel('sleepy', 15e3);
}, 12e3);
