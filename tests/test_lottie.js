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
const only=process.argv.slice(2);
for(const [n,f] of Object.entries(tests)){if(only.length&&!only.includes(n))continue;try{f();console.log('PASS',n)}catch(e){failed++;console.log('FAIL',n,'-',e.message.slice(0,200))}}
const n=Object.keys(tests).filter(k=>!only.length||only.includes(k)).length;console.log(`${n-failed}/${n} passed`);process.exit(failed?1:0);
