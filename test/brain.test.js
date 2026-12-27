const t = require('node:test'), a = require('node:assert'), B = require('../brain.js');
const S = B.cleanSettings(null), M = B.cleanMem(null);
t('settings from a broken or hostile file', () => {
  const o = B.cleanSettings({ name: '', color: '"><img onerror=1>', hat: '__proto__', size: 1e9, img: 'https://x/y.png', chat: 'constructor', model: '../x y', x: 'a' });
  a.equal(o.name, 'もっちゃん'); a.equal(o.color, '#ffffff'); a.equal(o.hat, ''); a.equal(o.size, 180); a.equal(o.img, ''); a.equal(o.model, ''); a.equal(o.x, null); a.equal(o.chat, 'normal');
});
t('model by memory', () => { a.equal(B.pickModel(0), 'qwen3.5:2b'); a.equal(B.pickModel(6144), 'gemma4:e4b'); a.equal(B.pickModel(8188), 'gemma4:e4b'); a.equal(B.fits(4.5, 6144), true); a.equal(B.pickModel(12282), 'qwen3.5:9b'); });
t('remember', () => {
  a.equal(B.asksToKeep('ぼくは猫が好きって覚えて'), 'ぼくは猫が好き'); a.equal(B.asksToKeep('StoneBlock 4をやってること、覚えておいて！'), 'StoneBlock 4をやってること');
  a.equal(B.asksToKeep('昨日のこと覚えてる？'), ''); a.equal(B.asksToKeep('パスワードはabcって覚えて'), ''); a.equal(B.asksToKeep('090-1234-5678って覚えて'), '');
});
t('a look', () => {
  const j = o => JSON.stringify({ speak: true, say: 'わあ', mood: 'happy', like: '城', curious: '', invite: '城 建築', where: 'youtube', ...o });
  a.deepEqual(B.readLook(j(), true).invite, { q: '城 建築', where: 'youtube' }); a.equal(B.readLook(j(), false).invite, null); a.equal(B.readLook(j({ where: 'file' }), true).invite, null);
  a.equal(B.readLook(j({ speak: false }), true).say, ''); a.equal(B.readLook('{"speak"', true), null); a.equal(B.readLook(j({ mood: 'x' }), true).mood, 'smile');
});
t('only two addresses', () => { a.ok(B.inviteUrl({ where: 'youtube', q: 'a&b=c#' }).endsWith('a%26b%3Dc%23')); a.ok(B.inviteUrl({ where: 'x', q: 'javascript:' }).startsWith('https://www.google.com/')); });
t('thoughts are cut off', () => { a.equal(B.tidy('<think>あ\nい</think>やあ**！**'), 'やあ！'); a.equal(B.tidy('<think>まだ'), ''); });
t('picture only when given', () => { const m = B.chatMessages(S, M, [], 'なに', 'AAA', 'x'); a.deepEqual(m.at(-1).images, ['AAA']); a.equal(B.chatMessages(S, M, [], 'なに').at(-1).images, undefined); });

t('each character keeps its own name and look', () => {
  let s = B.cleanSettings({ name: 'しろ', hat: 'leaf' }); s = B.change(s, 'robot'); a.equal(s.name, 'ピコ'); a.equal(s.hat, ''); s = B.cleanSettings(JSON.parse(JSON.stringify(s))); s = B.change(s, 'mochi'); a.equal(s.name, 'しろ'); a.equal(s.hat, 'leaf'); a.equal(B.change(s, '__proto__'), s);
});
t('points', () => {
  const f = B.cleanFriend(null), d = new Date(2026, 11, 27); a.equal(B.earn(f, 'hello', d), 20); a.equal(B.earn(f, 'hello', d), 0); for (let i = 0; i < 50; i++) B.earn(f, 'talk', d); a.equal(f.pt, 60); a.equal(B.earn(f, 'hello', new Date(2026, 11, 28)), 20);
  a.equal(B.buy(f, 'crown'), false); a.equal(B.buy(f, 'phones'), true); a.equal(f.pt, 40); a.equal(B.buy(f, 'phones'), false); a.equal(B.buy(f, 'constructor'), false); a.equal(f.all, 80);
});
t('the first name moves on, a chosen one stays', () => { a.equal(B.cleanSettings({ name: 'おもち' }).name, 'もっちゃん'); a.equal(B.cleanSettings({ name: 'しろ' }).name, 'しろ'); });
t('what is too big for the card is said so', () => { a.equal(B.fits(6.6, 6144), false); a.equal(B.fits(3.4, 6144), true); a.equal(B.fits(6.6, 8188), false); a.equal(B.fits(6.6, 12282), true); });
t('jokes', () => { const n = o => B.chatMessages(B.cleanSettings(o), M, [], 'x').length; const y = o => B.chatMessages(B.cleanSettings(o), M, [], 'x')[0].content.includes('見本'); a.equal(n({}), 2); a.equal(y({}), true); a.equal(y({ joke: 'calm' }), false); a.equal(y({ talk: '関西弁' }), false); a.ok(!B.persona(S, M).includes('undefined')); });
t('only Japanese', () => {
  for (const x of ['読書って楽しいもち！', '人々が〇をつけた', '了解', '鬱と髙橋さんと㈱', '東京都千代田区', 'OK！😀']) a.equal(B.foreign(x), false, x);
  for (const x of ['本を读むよ', '你好', '这个很有意思', '我觉得今天天气非常好', '안녕']) a.equal(B.foreign(x), true, x);
  a.equal(B.dropForeign('本を读むよ'), '本をむよ');
});
t('looking up', () => {
  a.equal(B.readFind('{"need":true,"q":"黒曜石"}'), '黒曜石'); a.equal(B.readFind('{"need":false,"q":"x"}'), ''); a.equal(B.readFind('{"need":true,"q":"090-12345678"}'), ''); a.equal(B.readFind('zz'), '');
  a.ok(B.wikiUrl('a&action=edit').includes('gsrsearch=a%26action%3Dedit')); a.deepEqual(B.readWiki(null), []); a.deepEqual(B.readWiki({ query: { pages: [{ title: 'b', index: 2, extract: 'B' }, { title: 'a', index: 1, extract: 'A' }, { title: 'c', index: 3 }] } }).map(p => p.title), ['a', 'b']);
  a.equal(B.pageUrl('A/B?C'), 'https://ja.wikipedia.org/wiki/A%2FB%3FC'); a.ok(B.chatMessages(S, M, [], 'x', null, '', [{ title: 'T', text: 'Z' }]).at(-1).content.includes('【T】Z'));
});
t('what somebody wants', () => {
  const w = { together: ['一緒に動画見よ！', 'これを一緒に見たいの', 'いっしょにこの動画みよう', '映画見ない？', 'YouTube見ようよ', '一緒に見て！'], seeing: ['じゃあ画面見えてる？', '画面見える？', '見えてる？', 'これ見える？'], show: ['画面見て', 'ちょっと画面みてよ'], this: ['これなに？', 'これって何', 'この人だれ？'.slice(0, 0) + 'これどう思う？'], find: ['この動画のこと調べて', '明日の天気を検索して'], '': ['やっほー', 'StoneBlock 4の最初って何すればいい？', '昨日一緒に見た映画おもしろかったね', '見たくない', '今日は一緒に遊ぼう', '黒曜石ってなに？'] };
  for (const [k, l] of Object.entries(w)) for (const x of l) a.equal(B.intent(x), k, x);
  for (const x of ['終わった！', 'もうおわりにしよ', 'ここまでにしよう', '見終わったよ']) a.equal(B.intent(x, true), 'end', x);
  for (const x of ['いつ終わるの？', 'まだ終わってない', 'おもしろいね']) a.notEqual(B.intent(x, true), 'end', x);
  a.equal(B.asks('これおもしろいね'), false); a.equal(B.asks('黒曜石ってなに？'), true);
  for (const x of ['ごめんね。私は動画を再生することができないよ', '一緒に見ることはできません']) a.equal(B.refuses(x), true, x);
  for (const x of ['わーい、見よう！', 'この敵、倒せるかな？', 'すごい！こんなのできるんだ']) a.equal(B.refuses(x), false, x);
});
t('says what is true now', () => {
  const c = (shot, o) => B.chatMessages(S, M, [], 'x', shot, 'T', null, o).at(-1).content;
  a.ok(c(null).includes('見えていない')); a.ok(!c('A').includes('見えていない')); a.ok(c('A', { movie: true, notes: ['城が出た'] }).includes('城が出た'));
  a.deepEqual(B.readScene('{"scene":"城","speak":true,"say":"でか！","mood":"happy"}'), { scene: '城', say: 'でか！', mood: 'happy' }); a.equal(B.readScene('{"scene":"城","speak":true,"say":"動画は再生できないよ","mood":"happy"}').say, ''); a.equal(B.readScene('x'), null);
});
t('remembers the talk', () => {
  const l = [{ me: true, t: 'うちの犬の名前はポチだよ', at: Date.now() - 3 * 864e5 }, { me: false, t: 'ポチ！かわいい名前！', at: Date.now() - 3 * 864e5 }, ...Array.from({ length: 60 }, (_, i) => ({ me: i % 2 === 0, t: 'ひまだなあ、なにしようかなあ ' + i, at: Date.now() - 6e4 }))];
  const m = B.chatMessages(S, M, l, '犬の名前なんだっけ？'); a.ok(m.length > 30 && m.length < 45); a.ok(m.at(-1).content.includes('3日前、相手：うちの犬の名前はポチだよ')); a.equal(m.at(-2).content, l.at(-1).t);
  a.deepEqual(B.recall(l, 'うん', 0), []); a.equal(B.cleanLog([{ t: 1 }, null, { me: 1, t: 'あ' }]).length, 1); a.deepEqual(B.cleanLog({}), []);
  a.ok(B.recent([{ t: 'あ'.repeat(900) }, ...Array.from({ length: 10 }, () => ({ t: 'い'.repeat(400) }))].map(e => ({ me: true, ...e }))).length < 9);
  a.deepEqual(B.readKeep('{"facts":["猫が好き","電話は090","这个"],"promises":["明日マイクラをする"]}'), ['猫が好き', '約束：明日マイクラをする']); a.deepEqual(B.readKeep('x'), []);
});
t('speech gets its question marks', () => { for (const [x, y] of [['画面見えてる', '画面見えてる？'], ['あしたの天気を教えて', 'あしたの天気を教えて？'], ['ストーンブロック四の最初って何すればいい', 'ストーンブロック四の最初って何すればいい？'], ['やっほー', 'やっほー'], ['これ一緒に見よう', 'これ一緒に見よう'], ['すごくいい', 'すごくいい']]) a.equal(B.spoken(x), y); });
t('answers what was said and not the picture', () => {
  const q = '一人称って何かわかる？'; a.equal(B.intent(q, false), ''); a.ok(!B.wantsPicture(q, '', null)); a.ok(!B.wantsPicture(q, '', {})); a.ok(!B.wantsPicture('ひまー', '', null)); a.ok(!B.wantsPicture('日本でいちばん高い山は？', 'find', null));
  for (const x of ['このボスどう倒すの？', '次はどうすればいい？', '左の人だれ？', 'これ何？', '画面見て']) a.ok(B.wantsPicture(x, B.intent(x, false), null), x);
  a.ok(B.wantsPicture('うわー！', '', {}));
  const c = B.chatMessages(S, M, [{ me: false, t: 'このページ真っ白だね', own: true }, { me: true, t: 'うん' }], q, null, 'メモ帳', null, { beside: true }), u = c.at(-1).content;
  a.ok(u.includes('画面の話はしない') && u.includes('質問の答えを最初に') && !c.some(m => m.content.includes('真っ白'))); a.equal(c.at(-1).images, undefined);
  a.equal(B.recent([{ me: false, t: '見てみる？', own: true }]).length, 1); a.equal(B.cleanLog([{ t: 'あ', own: true }])[0].own, true);
});
