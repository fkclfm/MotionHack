// Lottie 파서·채점 테스트. 실행: node tests/test_lottie.js
const E=require('./engine');const {makeLottie}=require('./lottie_fixture');
const OK=new Set(['x','y','s','sx','sy','r','o']);
const elig=E.CH.filter(c=>E.build(c,E.ansV(c)).every(t=>OK.has(t.p)));
const near=(a,b,tol=.5)=>Math.abs(a-b)<=tol;
const tests={};let failed=0;
function matches(c,json){ // lottieEval 값(+정답 시작값)이 valuesAt과 같은가
  const ev=E.lottieEval(json),T=E.build(c,E.ansV(c)),base=E.valuesAt(T,0),E2=E.endOf(T);
  for(let i=0;i<=20;i++){const t=E2*i/20,v=E.valuesAt(T,t);
    for(const e in v)for(const p in v[e]){const L=ev.layer(e);if(!L)return `${c.id} no layer ${e}`;
      let u=L[p](t);if(p==='x'||p==='y'||p==='r')u+=base[e][p];
      const scale=(p==='o'||p[0]==='s')?100:1;
      if(!near(u*scale,v[e][p]*scale))return `${c.id} ${e}.${p} t=${t|0} got ${u} want ${v[e][p]}`}}
  return null}
const all=(opts,list=elig)=>{const bad=list.map(c=>matches(c,makeLottie(c,E.ansV(c),opts))).filter(Boolean);if(bad.length)throw new Error(bad.slice(0,3).join(' | '))};
const pick=ids=>E.CH.filter(c=>ids.includes(c.id));
tests.eval_end_value=()=>{const c=pick(['eo'])[0];const L=E.lottieEval(makeLottie(c,E.ansV(c))).layer('a');if(!near(L.x(600),280)||!near(L.x(0),0))throw new Error(L.x(600)+' '+L.x(0))};
tests.eval_matches_tracks=()=>all({});
tests.fps60_same=()=>all({fps:60});
tests.comp800_same=()=>all({w:800,h:500});
tests.offset_lenient=()=>all({offset:[37,-12]});
tests.sep_pos=()=>all({sepPos:true},pick(['arc','eo','toast']));
tests.hold=()=>all({hold:true});
tests.answer_100=()=>{const bad=elig.map(c=>[c.id,E.gradeLottie(c,makeLottie(c,E.ansV(c))).score]).filter(x=>x[1]!==100);if(bad.length)throw new Error(JSON.stringify(bad.slice(0,5)))};
tests.start_below_90=()=>{const bad=elig.map(c=>[c.id,E.gradeLottie(c,makeLottie(c,E.startV(c))).score]).filter(x=>x[1]>=90);if(bad.length)throw new Error(JSON.stringify(bad.slice(0,5)))};
tests.long_comp_no_dilution=()=>{for(const c of pick(['eo','toast','list2'])){const a=E.gradeLottie(c,makeLottie(c,E.startV(c))).score,b=E.gradeLottie(c,makeLottie(c,E.startV(c),{tail:5000})).score;if(a!==b)throw new Error(c.id+' '+a+' vs '+b)}};
tests.missing_layer=()=>{const c=pick(['eo'])[0];const r=E.gradeLottie(c,makeLottie(c,E.ansV(c),{rename:{a:'b'}}));if(JSON.stringify(r.missing)!=='["a"]')throw new Error(JSON.stringify(r))};
tests.lottie_ok_count=()=>{const n=E.CH.filter(E.lottieOK).length;if(n!==59)throw new Error(n)};
const SNAP={"eo":0,"ei":21,"eio":40,"lin":44,"dur1":24,"dur2":64,"press":0,"expo":0,"fade":0,"fadeout":0,"m3std":0,"exitfast":0,"rot90":3,"updown":0,"hover":0,"squash":28,"bounce":0,"antic":0,"follow":3,"arc":0,"toggle":0,"tab":0,"fab":0,"skeleton":0,"accordion":0,"btn":0,"like":42,"check":14,"badge":29,"toast":0,"modal":33,"dismiss":0,"sheet":33,"page":0,"expand":0,"counter":87,"progress":0,"chart":1,"donut":65,"linechart":4,"list":21,"list2":0,"dots":0,"grid":0,"back":0,"ib":19,"popup":0,"jelly":0,"spin":5,"drop":2,"typing":3,"letters":24,"wipe":40,"tracking":67,"scaletext":75,"wordswap":19,"pingpong":0,"square":0,"kf3":0,"morph":0,"seq3":12,"tiles":0,"logomask":63,"slidename":44,"logospin":57,"drawlogo":31,"ch_title":56,"ch_app":0,"ch_logo":48};
tests.grade_unchanged=()=>{const bad=E.CH.filter(c=>E.grade(c,E.startV(c))!==SNAP[c.id]||E.grade(c,E.ansV(c))!==100).map(c=>c.id);if(bad.length)throw new Error(bad.join(','))};

// --- 최종 리뷰 반영 ---
const clone=o=>JSON.parse(JSON.stringify(o));
const farLayer=()=>({ty:4,nm:'zz',ip:0,op:1,st:0,ks:{p:{a:0,k:[200,125,0]},s:{a:0,k:[100,100,100]},r:{a:0,k:0},o:{a:1,k:[{t:0,s:[100],o:{x:[0],y:[0]},i:{x:[1],y:[1]}},{t:300000,s:[0]}]}}});
tests.far_key_other_layer=()=>{const bad=elig.map(c=>{const j=makeLottie(c,E.startV(c));j.layers.push(farLayer());return [c.id,E.gradeLottie(c,j).score]}).filter(x=>x[1]>=90);if(bad.length)throw new Error(bad.length+' passed: '+JSON.stringify(bad.slice(0,4)))};
tests.far_key_same_layer=()=>{const bad=elig.map(c=>{const j=makeLottie(c,E.startV(c));const ks=j.layers[0].ks;
  if(ks.o.a)ks.o.k.push({t:300000,s:ks.o.k[ks.o.k.length-1].s});else ks.o={a:1,k:[{t:0,s:[100],o:{x:[0],y:[0]},i:{x:[1],y:[1]}},{t:300000,s:[100]}]};
  return [c.id,E.gradeLottie(c,j).score]}).filter(x=>x[1]>=90);if(bad.length)throw new Error(bad.length+' passed: '+JSON.stringify(bad.slice(0,4)))};
tests.spatial_tangent_flagged=()=>{const c=pick(['bounce'])[0],j=makeLottie(c,E.ansV(c));const p=j.layers[0].ks.p;if(!p.a)throw new Error('fixture');
  p.k.forEach(k=>{k.to=[0,-30,0];k.ti=[0,30,0]});const r=E.gradeLottie(c,j);
  if(!(r.problems||[]).some(x=>x.kind==='curved'&&x.layer==='b'))throw new Error(JSON.stringify(r))};
tests.zero_tangent_ok=()=>{const c=pick(['bounce'])[0],j=makeLottie(c,E.ansV(c));j.layers[0].ks.p.k.forEach(k=>{k.to=[0,0,0];k.ti=[0,0,0]});
  const r=E.gradeLottie(c,j);if(r.score!==100||(r.problems||[]).length)throw new Error(JSON.stringify(r))};
const shiftKeys=(j,fn)=>{const walk=pr=>{if(pr&&pr.a&&Array.isArray(pr.k))pr.k.forEach(k=>k.t=fn(k.t))};
  for(const l of j.layers){const ks=l.ks;[ks.p,ks.p&&ks.p.x,ks.p&&ks.p.y,ks.s,ks.r,ks.o].forEach(walk)}};
tests.layer_start_time=()=>{for(const c of pick(['eo','toast','list2','rot90'])){const j=makeLottie(c,E.ansV(c));shiftKeys(j,t=>t+15);j.layers.forEach(l=>l.st=-15);
  const s=E.gradeLottie(c,j).score;if(s!==100)throw new Error(c.id+' '+s)}};
tests.layer_stretch=()=>{for(const c of pick(['eo','toast'])){const j=makeLottie(c,E.ansV(c));shiftKeys(j,t=>t/2);j.layers.forEach(l=>l.sr=2);
  const s=E.gradeLottie(c,j).score;if(s!==100)throw new Error(c.id+' '+s)}};
tests.ddd_rotation=()=>{const c=pick(['rot90'])[0],j=makeLottie(c,E.ansV(c));j.layers.forEach(l=>{l.ddd=1;l.ks.rz=l.ks.r;delete l.ks.r;l.ks.rx={a:0,k:0};l.ks.ry={a:0,k:0}});
  const s=E.gradeLottie(c,j).score;if(s!==100)throw new Error(s)};
tests.parent_flagged=()=>{const c=pick(['eo'])[0],j=makeLottie(c,E.ansV(c));j.layers[0].parent=9;j.layers.push({ty:3,nm:'Null 1',ind:9,ip:0,op:30,st:0,ks:{}});
  const r=E.gradeLottie(c,j);if(!(r.problems||[]).some(x=>x.kind==='parent'&&x.layer==='a'))throw new Error(JSON.stringify(r))};
tests.precomp_flagged=()=>{const c=pick(['eo'])[0],j=makeLottie(c,E.ansV(c));j.assets=[{id:'comp_0',layers:j.layers}];j.layers=[{ty:0,nm:'Pre-comp 1',refId:'comp_0',ip:0,op:30,st:0,ks:{}}];
  const r=E.gradeLottie(c,j);if(r.missing.length||!(r.problems||[]).some(x=>x.kind==='precomp'&&x.layer==='a'))throw new Error(JSON.stringify(r))};
tests.no_a_flag=()=>{const c=pick(['eo'])[0],j=makeLottie(c,E.ansV(c));delete j.layers[0].ks.p.a;
  const s=E.gradeLottie(c,j).score;if(s!==100)throw new Error(String(s))};
tests.score_always_finite=()=>{const c=pick(['eo'])[0],j=makeLottie(c,E.ansV(c));j.layers[0].ks.p.k[0].s=['x','y'];
  let s;try{s=E.gradeLottie(c,j).score}catch(e){return}if(!Number.isFinite(s))throw new Error('score '+s)};
const only=process.argv.slice(2);
for(const [n,f] of Object.entries(tests)){if(only.length&&!only.includes(n))continue;try{f();console.log('PASS',n)}catch(e){failed++;console.log('FAIL',n,'-',e.message.slice(0,200))}}
const n=Object.keys(tests).filter(k=>!only.length||only.includes(k)).length;console.log(`${n-failed}/${n} passed`);process.exit(failed?1:0);
