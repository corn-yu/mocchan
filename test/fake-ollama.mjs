import http from 'node:http';import os from 'node:os';const T=os.tmpdir().replaceAll('\\','/');import fs from 'node:fs';let has=false;const seen=[];
http.createServer(async(q,r)=>{let b='';for await(const c of q)b+=c;const o=b?JSON.parse(b):{};const z=ms=>new Promise(r=>setTimeout(r,ms));
if(q.url==='/api/tags')return r.end(JSON.stringify({models:has?[{name:'qwen3.5:2b'}]:[]}));
if(q.url==='/api/pull'){for(let i=0;i<=5;i++){r.write(JSON.stringify({status:'pulling',digest:'a',total:100,completed:i*20})+'\n');await z(400)}has=true;return r.end(JSON.stringify({status:'success'})+'\n')}
if(q.url==='/api/generate'){fs.appendFileSync(T+'/wake.txt',o.keep_alive+' ');return r.end('{"done":true}')}
if(q.url.startsWith('/web/'))return 'id' in o?(r.setHeader('content-type','application/json'),r.end(JSON.stringify({jsonrpc:'2.0',id:o.id,result:o.method==='initialize'?{}:{content:[{type:'text',text:'Title: 黒曜石の作り方\nURL: https://mc.example/obsidian\nDescription: 火山岩みたいな石。溶岩に水をかける。'}]}}))):(r.statusCode=202,r.end());
if(q.url==='/api/chat'&&o.format?.properties?.need)return r.end(JSON.stringify({message:{content:JSON.stringify({need:o.messages.at(-1).content.includes('黒曜石'),q:'黒曜石'})}}));
if(q.url==='/api/chat'){const u=o.messages.at(-1);if(u.images)fs.writeFileSync(T+'/seen.jpg',Buffer.from(u.images[0],'base64'));seen.push({img:!!u.images,think:o.think,fmt:!!o.format,n:o.messages.length,prev:o.messages.slice(1,-1).map(m=>m.content.slice(0,30)),t:u.content.split('【相手の言葉】\n').pop().slice(0,40),n_img:(u.images||[]).length,see:!u.content.includes('見えていない'),notes:u.content.includes('城が出た'),wiki:u.content.includes('火山岩')});fs.writeFileSync(T+'/seen.json',JSON.stringify(seen));
 if(u.content.includes('のんびり'))await z(7000);
 if(u.content.includes('こわれた')){r.statusCode=500;return r.end('{"error":"error starting llama-server: llama-server binary not found (checked: C:)"}')}
 if(!has){r.statusCode=404;return r.end('{"error":"model not found"}')}
 if(o.format?.properties?.facts)return r.end(JSON.stringify({message:{content:JSON.stringify({facts:['StoneBlockで遊んでいる'],promises:[]})}}));
 if(o.format?.properties?.scene)return r.end(JSON.stringify({message:{content:JSON.stringify({scene:'城が出た',speak:true,say:'でっか！これ何日かかったんだろ',mood:'surprised'})}}));
 if(o.format)return r.end(JSON.stringify({message:{content:JSON.stringify({speak:true,say:'わあ、このお城すごいね！似たやつ、一緒に見てみない？',mood:'happy',like:'お城',curious:'屋根の作り方',invite:'マイクラ 城 建築',where:'youtube'})}}));
 const t=u.content.includes('誘ってくれた')?'ごめんね。私は動画を再生することができないよ。':u.content.includes('中国')&&o.options.temperature>.5?'本を读むの好き。':u.content.includes('長い')?'あ'.repeat(600):'それはね、たぶん水車だよ！近くに川があるから、回って動いてるんだと思うな。';for(const c of t.match(/.{1,4}/gu)){r.write(JSON.stringify({message:{content:c}})+'\n');await z(u.content.includes('遅い')?400:40)}return r.end(JSON.stringify({done:true})+'\n')}
r.statusCode=404;r.end()}).listen(11555);
