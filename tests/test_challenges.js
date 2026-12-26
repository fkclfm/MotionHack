// 69문제 채점 검사: 정답=100, 시작값<90, 장면 요소 존재. 실행: node tests/test_challenges.js
const fs=require('fs');const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()[1];
const cut=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b));
const src=cut('const VERSION','const BOTS=[')+"const P=(l,t,w,h)=>`left:${l}%;top:${t}%;width:${w}%;height:${h}%`;\n"+cut('const BGL','/* ---------- utils')+
'const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));\n'+cut('function bez','/* ---------- engine')+cut('/* ---------- engine','function applyV')+`
const bad=[];const ids=new Set();
for(const ch of CH){if(ids.has(ch.id))bad.push('dup '+ch.id);ids.add(ch.id);
 if(!SC[ch.sc]){bad.push('noscene '+ch.id);continue}
 const els=new Set([...SC[ch.sc].matchAll(/data-e="([^"]+)"/g)].map(m=>m[1]));
 for(const t of build(ch,ansV(ch)))if(!els.has(t.e))bad.push(ch.id+' missing '+t.e);
 const a=grade(ch,ansV(ch)),st=grade(ch,startV(ch));if(a!==100||st>=90)bad.push(ch.id+' ans='+a+' start='+st)}
for(const p of PATHS)for(const u of p.u)if(!CH.find(c=>c.id===u.demo))bad.push('baddemo '+u.demo);
console.log(bad.length?bad.join('\\n'):CH.length+'/'+CH.length+' challenges ok');process.exit(bad.length?1:0)`;
eval(src);
