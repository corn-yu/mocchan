/* run by hand and in tests only, never packed into the app */
const fs = require('node:fs'), T = require('node:os').tmpdir().replaceAll('\\', '/');
module.exports = async ({ app, win, L, S, M, dir, peek, watch, quiet, start, digest, log, F, openSet, setWin }) => {
  const zz = ms => new Promise(r => setTimeout(r, ms)), js = c => win.webContents.executeJavaScript(c, true), out = [];
  const ok = (n, c) => { out.push((c ? 'PASS ' : 'FAIL ') + n); console.log('>>', out.at(-1)); fs.writeFileSync(dir + '/report.json', JSON.stringify(out, null, 1)); };
  const shot = async (n, w = win) => { for (let i = 0; i < 5; i++) try { return void await shot0(n, w); } catch (e) { await zz(500); } console.log('>> no picture', n); };
  const shot0 = async (n, w) => fs.writeFileSync(`${dir}/${n}.png`, (await w.webContents.capturePage()).toPNG());
  const until = async (f, n = 60) => { for (let i = 0; i < n; i++) { if (await f()) return true; await zz(100); } return false; };
  const opened = []; require('electron').shell.openExternal = async u => void opened.push(u);
  setTimeout(() => { console.log('>> FAIL timeout'); app.exit(1); }, 300e3);
  try {
    await zz(2000); const sw = setWin(), sj = c => sw.webContents.executeJavaScript(c, true);
    ok('first the start screen, no character yet', sw.isVisible() && !win.isVisible());
    await shot('2-settings', sw); ok('offers the download', await sj("document.querySelector('#steps').textContent.includes('AIをダウンロードする')"));
    await sj("document.querySelector('#steps .go').click()"); await zz(1300); await shot('3-pulling', sw); ok('download shown', await sj("!!document.querySelector('#steps progress')"));
    ok('ready after it', await until(() => sj("document.querySelector('#steps').textContent.includes('準備できています')"), 80));
    await sj("scrollTo(0,350)"); await zz(300); await shot('3b-down', sw); await sj("scrollTo(0,900)"); await zz(300); await shot('3c-down', sw); await sj('scrollTo(0,0)');
    await sj("app.place(0.3,0.9)"); await sj("document.querySelector('#start').click()"); await zz(900); ok('start: screen gone, character there', !sw.isVisible() && win.isVisible()); await shot('1-hello');
    ok('put where it was set', await sj("app.area().then(a=>Math.abs(a.x-.3)<.02&&Math.abs(a.y-.9)<.02)")); ok('greeting points', F().pt === 20);
    await js("document.querySelector('#mo').click()"); await zz(600); ok('a press opens the box', !(await js("document.querySelector('#ask').hidden")));
    const say = async (t, e) => js(`document.querySelector('#eye').setAttribute('aria-pressed','${!!e}');document.querySelector('#q').value=${JSON.stringify(t)};document.querySelector('#ask').requestSubmit()`);
    const last = () => JSON.parse(fs.readFileSync(T + '/seen.json', 'utf8')).at(-1);
    await say('水車すきなんだ'); ok('answers', await until(() => js("document.querySelector('#txt').textContent.endsWith('思うな。')"))); ok('no picture unasked', last().img === false && last().think === false); await zz(200); await shot('4-answer');
    const txt = () => js("document.querySelector('#txt').textContent"), n9 = JSON.parse(fs.readFileSync(T + '/seen.json', 'utf8')).length;
    await say('じゃあ画面見えてる？'); await zz(500); ok('does not pretend to see', (await txt()).includes('いまは画面を見てない') && JSON.parse(fs.readFileSync(T + '/seen.json', 'utf8')).length === n9); await shot('4c-eye');
    await js("document.querySelector('#btns .go').click()"); await until(() => last().t.includes('見えてる')); await until(() => !L.busy); ok('shown once', last().img && last().see && !L.watch);
    await say('画面のこれは？', true); ok('picture when asked', await until(() => last().img && last().img)); await zz(1500);
    await say('ぼくは猫が好きって覚えて'); await zz(1500); ok('remembers', M().facts[0] === 'ぼくは猫が好き');
    await say('遅い'); await zz(900); await say('次の質問'); await until(() => !L.busy); await zz(300); ok('newer question wins', (await js("document.querySelector('#txt').textContent")).endsWith('思うな。'));
    await say('のんびり'); await zz(6300); ok('says why it takes long', /（[56]秒）/.test(await js("document.querySelector('#txt').textContent"))); await until(() => !L.busy); await zz(300); ok('then the answer', (await js("document.querySelector('#txt').textContent")).endsWith('思うな。')); ok('woken at the start', fs.readFileSync(T + '/wake.txt', 'utf8').startsWith('20m'));
    await js("window.__h=[];new MutationObserver(()=>__h.push(document.querySelector('#txt').textContent)).observe(document.querySelector('#txt'),{childList:true})"); await say('中国'); await zz(300); await until(() => !L.busy); await zz(1500); await until(() => !L.busy); await zz(300); ok('no Chinese, said again', (await js("document.querySelector('#txt').textContent")).endsWith('思うな。') && !(await js("__h.join('')")).includes('读'));
    await say('黒曜石ってなに？'); await until(() => js("!!document.querySelector('#btns button')"), 60); await zz(200); ok('looks it up', last().wiki === true); await shot('4b-wiki'); await js("document.querySelector('#btns button').click()"); await zz(200); ok('shows the page', opened.pop() === 'https://mc.example/obsidian');
    await say('長い'); await until(() => !L.busy, 90); await zz(200); await shot('5-long'); ok('long answer stays inside', await js("document.querySelector('#bub').getBoundingClientRect().top>=0"));
    await say('これを一緒に見たいの'); await until(() => L.movie && !L.busy && last().t.includes('一緒に')); await zz(400);
    ok('watches together, without refusing or searching', L.watch && last().img && !last().wiki && (await txt()).startsWith('やったー')); await peek(true); await zz(300); ok('says something about it', (await txt()).startsWith('でっか') && last().n_img === 3 && L.movie.notes[0] === '城が出た'); await shot('6b-movie');
    await say('これなに？'); await until(() => !L.busy && last().t.includes('これなに')); await zz(300); ok('knows what was seen, does not search', last().notes && !last().wiki);
    await say('終わった！'); await until(() => !L.movie, 60); ok('ends', !L.watch && !L.movie);
    // ears: fetched, then a recorded voice is played into a pretended microphone
    openSet(); await sj("app.save({again:false,voice:'none'})"); await sj("document.querySelector('#ears button').click()"); ok('ears fetched', await until(() => sj("!!document.querySelector('#ears .ok')"), 900)); await sj("document.querySelector('#ears').scrollIntoView({block:'center'})"); await zz(300); await shot('7c-ears', sw); sw.hide();
    await js("document.querySelector('#mic').click()"); await zz(700); ok('listens', await js("!!Mic.on")); await shot('6c-ear'); ok('heard right', await until(() => log().at(-2)?.t === '画面見えてる？' && log().at(-1).t.includes('いまは画面を見てない'), 300)); console.log('>>', JSON.stringify(log().at(-2))); ok('microphone is let go', await js("!Mic.on"));
    await say('いいよ'); await until(() => !L.busy && last().t.includes('見えてる')); ok('a spoken yes counts', last().img === true);
    ok('earlier words go along', last().prev.length > 8 && last().prev.includes('ぼくは猫が好きって覚えて')); ok('talk is kept in a file', JSON.parse(fs.readFileSync(dir + '/user/talk.json', 'utf8')).length > 10); await digest(true); ok('learns by itself', M().facts.includes('StoneBlockで遊んでいる'));
    const n0 = JSON.parse(fs.readFileSync(T + '/seen.json')).length; await peek(true); ok('never looks while off', JSON.parse(fs.readFileSync(T + '/seen.json')).length === n0);
    watch(true); await peek(true); await zz(500); await shot('6-invite'); ok('invites', await js("document.querySelectorAll('#btns button').length===2")); ok('nothing opened by itself', opened.length === 0); ok('likes grow', M().likes[0] === 'お城');
    await js("document.querySelector('#btns .go').click()"); await zz(200); ok('opens after yes', opened.length === 1 && opened[0].startsWith('https://www.youtube.com/results?search_query='));
    await js("app.invite(true)"); ok('only once', opened.length === 1);
    quiet(true); const n1 = JSON.parse(fs.readFileSync(T + '/seen.json')).length; await peek(true); ok('quiet means quiet', JSON.parse(fs.readFileSync(T + '/seen.json')).length === n1 && await js("document.querySelector('#bub').hidden")); quiet(false); watch(false);
    openSet(); await zz(500); ok('comes back', sw.isVisible());
    const heard = await sj(`(async()=>{const r=[];for(const k of ['chibi','puni','fuwa','ko'])for(const w of Object.keys(SPELT)){const a=new Audio('voice/'+k+'-'+w+'.mp3');await new Promise((y,n)=>{a.oncanplaythrough=y;a.onerror=()=>n(new Error(k+w))});r.push(a.duration)}return r.length+' '+(Math.min(...r)>.2)})()`); ok('all 40 sounds load', heard === '40 true');
    ok('one after another, and stops', await sj(`(async()=>{let n=0;const P=Audio.prototype.play||HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){n++;return P.call(this)};sound({...s,voice:'mochi',vol:50},'あ'.repeat(60),'happy');await new Promise(r=>setTimeout(r,2600));const a=n;sound({...s,voice:'mochi',vol:50},'あ'.repeat(90),'happy');await new Promise(r=>setTimeout(r,200));silence();await new Promise(r=>setTimeout(r,1200));return a===3&&n===4||a+'/'+n})()`) === true);
    await sj("document.querySelector('#voice').scrollIntoView({block:'center'})"); await zz(300); await shot('7b-voice', sw);
    await sj("document.querySelector('#hats button:nth-child(5)').click();document.querySelector('#colors button[title=桜]').click()"); await zz(400); await sj("scrollTo(0,300)"); await zz(200); await shot('7-dressed', sw);
    ok('dressed at once', S().hat === 'mikan' && await js("document.querySelector('#mo').dataset.k.includes('#ffd9e2mikan')")); await shot('8-dressed');
    const o0 = F().pt; await sj("app.buy('tea')"); ok('snack', F().pt === o0 - 3); await sj("document.querySelectorAll('#chars button')[1].click()"); await zz(400); ok('another character', S().name === 'にゃもち' && S().hat === ''); await sj('scrollTo(0,0)'); await zz(200); await shot('9-cat', sw); ok('not for free', await sj("app.save({hat:'crown'}).then(()=>app.state()).then(o=>o.s.hat===''||'got '+o.s.hat)") === true);
    const p0 = win.getPosition(); await js("app.move(-60,-40)"); const p1 = win.getPosition(); ok('can be carried', p1[0] === p0[0] - 60 && p1[1] === p0[1] - 40); await js("app.move(-99999,-99999)"); ok('never leaves the screen', win.getPosition()[0] > -300 && win.getPosition()[1] > -480); ok('size kept', win.getBounds().width === 380);
  } catch (e) { ok(String(e.stack), false); }
  ok('done', true);
  app.exit(out.some(l => l.startsWith('FAIL')) ? 1 : 0);
};
