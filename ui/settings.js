'use strict';
const $ = s => document.querySelector(s);
const el = (t, x, c) => Object.assign(document.createElement(t), { textContent: x || '', className: c || '' });
const COLORS = { '#ffffff': '白', '#ffd9e2': '桜', '#cfe3b4': 'よもぎ', '#f0d9a8': 'きなこ', '#d9d0ee': 'むらさきいも', '#cfe7f5': 'ソーダ' },
  HAT = { '': 'なし', leaf: '葉っぱ', ribbon: 'リボン', cap: 'ぼうし', mikan: 'みかん' },
  VOICE = { none: '声なし', mochi: '「もち」だけ', win: 'ことばを話す' },
  KIND = { chibi: 'ちび', puni: 'ぷに', fuwa: 'ふわ', ko: 'こつぶ' },
  JOKE = { fun: 'ふざける', normal: 'ふつう', calm: 'まじめ' },
  CHAT = { never: '話しかけない', quiet: '静か', normal: 'ふつう', much: 'おしゃべり' };
let s = null,
  f = null,
  T = null;
const save = o => app.save(o);
const priced = (n, p) => {
  const b = el('button', n);
  b.append(el('span', p + 'pt', 'pr'));
  return b;
};
function pick(box, all, k, sw) {
  $(box).replaceChildren(
    ...Object.entries(all).map(([v, n]) => {
      const b = el('button', sw ? '' : n, (sw ? 'sw ' : '') + (s[k] === v ? 'on' : ''));
      if (sw) (b.style.background = v), (b.title = n), b.setAttribute('aria-label', n);
      b.setAttribute('aria-pressed', s[k] === v);
      b.onclick = () => save({ [k]: v });
      return b;
    }),
  );
}
const portrait = (box, o) => {
  if (o.img) {
    const i = new Image();
    i.src = o.img;
    i.alt = '';
    box.replaceChildren(i);
  } else box.innerHTML = mochi(o, 'smile');
};
let A = null; // the display and the place on it
function place() {
  if (!A) return;
  const w = $('#who').style,
    d = $('#desk');
  w.width = (s.size / A.w) * d.clientWidth + 'px';
  w.left = A.x * 100 + '%';
  w.top = Math.min(1, A.y) * 100 + '%';
}
function show(o) {
  const c0 = s?.char;
  s = o.s;
  f = o.f;
  portrait($('#who'), s);
  place();
  const h = o.ears,
    hk = h.ok ? 'ok' : h.err || h.pct;
  if ($('#ears').dataset.k !== String(hk)) {
    $('#ears').dataset.k = String(hk);
    if (h.ok) $('#ears').replaceChildren(el('p', '準備できています。', 'ok'));
    else if (h.pct != null) {
      const g = Object.assign(el('progress'), { max: 100, value: h.pct });
      $('#ears').replaceChildren(el('p', `耳をダウンロードしています… ${h.pct}%`), g);
    } else {
      const b = el('button', '耳をダウンロードする（170MB）', 'go');
      b.onclick = () => app.ears();
      $('#ears').replaceChildren(...(h.err ? [el('p', 'うまくダウンロードできませんでした。もう一度押すと、続きから始まります。')] : []), b);
    }
  }
  const u = o.upd;
  $('#upd').hidden = !u;
  if (u) {
    $('#upd b').textContent = u.err ? 'うまく更新できませんでした。ネットを確かめて、もう一度押してください。' : u.pct == null ? `新しい版 ${u.v} があります` : u.pct < 100 ? `ダウンロードしています… ${u.pct}%` : '入れ替えています。自動で開き直すまで、パソコンを切らないでください。';
    $('#upd button').hidden = u.pct != null && !u.err;
  }
  $('#ver').textContent = 'もっちゃん ' + o.ver;
  $('#nm').textContent = s.name;
  $('#fr').textContent = `なかよしLv.${f.lv}　${f.pt}pt`;
  $('#start').textContent = o.begun ? '閉じて戻る' : 'スタート';
  $('#chars').replaceChildren(
    ...Object.entries(T.chars).map(([id, c]) => {
      const b = el('button', '', s.char === id && !s.img ? 'on' : '');
      b.innerHTML = mochi({ char: id, color: c.color }, 'smile');
      b.append(c.label);
      b.setAttribute('aria-pressed', s.char === id);
      b.onclick = async () => (s.img && (await save({ img: '' })), save({ char: id }));
      return b;
    }),
  );
  pick('#colors', { [T.chars[s.char].color]: 'もとの色', ...COLORS }, 'color', true);
  pick('#hats', { ...HAT, ...Object.fromEntries(f.has.map(k => [k, T.shop[k].n])) }, 'hat');
  for (const [k, i] of Object.entries(T.shop)) {
    if (f.has.includes(k)) continue;
    const b = priced(i.n, i.p);
    b.classList.toggle('need', f.pt < i.p);
    b.disabled = f.pt < i.p;
    b.onclick = async () => (await app.buy(k)) && save({ hat: k });
    $('#hats').append(b);
  }
  $('#food').replaceChildren(
    ...Object.entries(T.food).map(([k, i]) => {
      const b = priced(i.n, i.p);
      b.classList.toggle('need', f.pt < i.p);
      b.disabled = !o.begun || f.pt < i.p;
      b.onclick = () => app.buy(k);
      return b;
    }),
  );
  pick('#voice', VOICE, 'voice');
  pick('#kind', KIND, 'kind');
  // hear at once what was chosen
  for (const b of $('#kind').children) b.addEventListener('click', () => sound({ ...s, kind: Object.keys(KIND).find(k => KIND[k] === b.textContent) }, 'やっほー！', 'happy'));
  pick('#chat', CHAT, 'chat');
  pick('#joke', JOKE, 'joke');
  $('#kindBox').hidden = s.voice !== 'mochi';
  $('#speedBox').hidden = s.voice !== 'win';
  $('#vx').hidden = s.voice === 'none';
  $('#wordsBox').hidden = s.voice !== 'mochi';
  $('#noimg').hidden = !s.img;
  for (const k of ['size', 'name', 'nature', 'talk', 'vol', 'pitch', 'speed']) if (c0 !== s.char || document.activeElement !== $('#' + k)) $('#' + k).value = s[k];
  $('#words').checked = s.words;
  for (const k of ['walk', 'find', 'deep', 'again']) $('#' + k).checked = s[k];
}
for (const k of ['name', 'nature', 'talk']) $('#' + k).onchange = e => save({ [k]: e.target.value });
for (const k of ['size', 'vol', 'pitch', 'speed']) $('#' + k).oninput = e => save({ [k]: +e.target.value });
for (const k of ['words', 'walk', 'find', 'deep', 'again']) $('#' + k).onchange = e => save({ [k]: e.target.checked });
$('#try').onclick = () => {
  $('#noV').hidden = s.voice !== 'win' || localVoices().length > 0;
  sound(s, 'やっほー！いっしょに遊ぼう！', 'happy');
};
$('#upd button').onclick = () => app.update();
$('#start').onclick = () => app.start();
{
  let on = false;
  const w = $('#who'),
    d = $('#desk');
  const put = async (x, y) => {
    A.x = Math.min(1, Math.max(0, x));
    A.y = Math.min(1, Math.max(0.1, y));
    place();
  };
  w.onpointerdown = e => (w.setPointerCapture(e.pointerId), (on = true));
  w.onpointermove = e => {
    if (!on) return;
    const r = d.getBoundingClientRect();
    put((e.clientX - r.left - d.clientLeft) / d.clientWidth, (e.clientY - r.top - d.clientTop + w.offsetHeight / 2) / d.clientHeight);
  };
  const done = async () => {
    on = false;
    await app.place(A.x, A.y);
    A = await app.area();
    place();
  };
  w.onpointerup = w.onpointercancel = () => on && done();
  w.onkeydown = e => {
    const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!m) return;
    e.preventDefault();
    put(A.x + m[0] * 0.02, A.y + m[1] * 0.03);
    done();
  };
}
$('#noimg').onclick = () => save({ img: '' });
$('#img').onclick = async () => {
  const r = await app.picture(),
    m = $('#imgMsg');
  m.hidden = r !== 'big';
  m.textContent = '画像が大きすぎます。4MBまでの画像を選んでください。';
  if (r && r !== 'big') save({ img: r });
};
const NAMES = { likes: '好きなもの', curious: '気になっていること', facts: 'あなたのこと' };
function mem(m) {
  const out = [];
  for (const [k, n] of Object.entries(NAMES)) {
    out.push(el('div', n, 'lab'));
    if (!m[k].length) out.push(el('p', 'まだありません', 'mute'));
    m[k].forEach((t, i) => {
      const d = el('div', '', 'it'),
        b = el('button', '忘れて');
      b.onclick = async () => mem(await app.forget(k, i));
      d.append(el('span', t), b);
      out.push(d);
    });
  }
  $('#mem').replaceChildren(...out);
}
$('#all').onclick = async () => confirm('覚えたことと、今までの会話を全部消します。いいですか？') && mem(await app.forget('all'));
/* ---------- what is still missing before it can talk ---------- */
async function prep(p) {
  if (document.hidden) return;
  const r = await app.ready(),
    q = p || r.pull,
    b = $('#steps'),
    out = [];
  out.push(el('p', r.gpu.name ? `グラボ：${r.gpu.name}（${Math.round(r.gpu.mb / 1024)}GB）` : 'NVIDIAのグラボは見つかりませんでした。返事が遅くなるかもしれません。', 'mute'));
  const l = el('div', '', 'row');
  for (const m of r.models) {
    const x = el('button', `${m.note}　${m.gb}GB${m.id === r.best ? '（おすすめ）' : m.fits ? '' : '（このパソコンでは遅い）'}`, r.want === m.id ? 'on' : '');
    x.disabled = !!q && !q.err && !q.done;
    x.onclick = async () => (await save({ model: m.id === r.best ? '' : m.id }), prep());
    l.append(x);
  }
  out.push(l);
  if (r.models.some(m => m.id === r.want && !m.fits)) out.push(el('p', '選んでいるAIは、グラボに入りきりません。返事に1分以上かかることがあります。「おすすめ」がいちばん快適です。', 'warn'));
  if (r.up && r.broken) {
    const x = el('button', 'Ollamaのページを開く', 'go');
    x.onclick = () => app.getAI();
    out.push(el('p', 'Ollamaの中のファイルがなくなっていて、AIが動きません。もう一度ダウンロードして、上から入れ直してください。AIや、覚えたことは消えません。入れ直したら、キャラに話しかけてみてください。', 'warn'), x);
  } else if (!r.up) {
    const x = el('button', '1. Ollamaのページを開く', 'go');
    x.onclick = () => app.getAI();
    out.push(el('p', 'Ollamaは、AIをパソコンの中で動かす無料のソフトです。ダウンロードして入れたら、この画面に戻ってください。自動で次に進みます。'), x);
  } else if (q && !q.err && !q.done) {
    const g = el('progress');
    g.max = 100;
    g.value = q.pct;
    out.push(el('p', `AIをダウンロードしています… ${q.pct}%　ほかのことをしていて大丈夫です。`), g);
  } else if (!r.has) {
    const x = el('button', '2. AIをダウンロードする', 'go');
    x.onclick = () => (app.pull(), prep({ pct: 0 }));
    if (q?.err) out.push(el('p', 'うまくダウンロードできませんでした。ネットと空き容量を確かめて、もう一度押してください。続きから始まります。'), el('p', q.err, 'mute'));
    out.push(el('p', '選んだAIを、1回だけダウンロードします。'), x);
  } else out.push(el('p', '準備できています。スタートしたら、キャラをクリックして話しかけてください。', 'ok'));
  const k = out.map(e => e.textContent + (e.value ?? '')).join('|') + r.want;
  if (b.dataset.k === k) return;
  b.dataset.k = k;
  b.replaceChildren(...out);
}
Promise.all([app.lists(), app.area(), app.state()]).then(([l, a, o]) => {
  T = l;
  A = a;
  show(o);
  app.on('state', show);
});
app.memory().then(mem);
prep();
setInterval(() => prep(), 2500);
addEventListener('focus', async () => {
  mem(await app.memory());
  A = await app.area();
  if (s) place();
});
