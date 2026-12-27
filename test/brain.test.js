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
t('jokes', () => { const n = o => B.chatMessages(B.cleanSettings(o), M, [], 'x').length; a.equal(n({}), 10); a.equal(n({ joke: 'calm' }), 2); a.equal(n({ talk: '関西弁' }), 2); a.ok(!B.persona(S, M).includes('undefined')); });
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
