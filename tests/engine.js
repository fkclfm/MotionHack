// index.html 스크립트에서 데이터·장면·엔진 부분만 꺼내 node에서 쓰게 해 준다.
const fs=require('fs');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].pop()[1];
const cut=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b));
const src=cut('const VERSION','const BOTS=[')+"const P=(l,t,w,h)=>`left:${l}%;top:${t}%;width:${w}%;height:${h}%`;\n"+cut('const BGL','/* ---------- utils')+
'const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));\nconst fmtB=b=>b.map(v=>+v.toFixed(3)).join(", ");\n'+cut('function bez','/* ---------- engine')+cut('/* ---------- engine','function applyV');
const names=['CH','DIFF','PTS','SC','bez','ansV','startV','build','endOf','valuesAt','grade','lottieEval','gradeLottie','lottieOK','scoreTracks','LESSONS','LG','VREFS','IREFS','BREAK','TECH','LSC','trackAt','aeVel'];
module.exports=new Function(src+'\nreturn {'+names.map(n=>`${n}:typeof ${n}!=='undefined'?${n}:undefined`).join(',')+'};')();
