// 테스트용: 문제의 트랙을 Bodymovin 형식 Lottie JSON으로 바꾼다.
// CLI: node tests/lottie_fixture.js <challengeId> [answer|start] [rename=a:b]
const E=require('./engine');
const POS=new Set(['x','y']);
function kfs(tracks,toVal,fps,hold){ // 한 속성의 트랙 목록 → 키프레임
  const f=ms=>ms/1000*fps,out=[];
  const t0=tracks[0];
  if(t0.delay>0)out.push(hold?{t:0,s:toVal(t0.from),h:1}:{t:0,s:toVal(t0.from),o:{x:[0],y:[0]},i:{x:[1],y:[1]}});
  tracks.forEach((k,i)=>{
    const last=out[out.length-1];
    const start={t:f(k.delay),s:toVal(k.from),o:{x:[k.b[0]],y:[k.b[1]]},i:{x:[k.b[2]],y:[k.b[3]]}};
    if(last&&Math.abs(last.t-start.t)<1e-9){Object.assign(last,start);delete last.h}else{
      if(last&&hold){last.h=1;delete last.o;delete last.i}
      else if(last){last.o={x:[0],y:[0]};last.i={x:[1],y:[1]}}
      out.push(start)}
    out.push({t:f(k.delay+k.dur),s:toVal(k.to)});
  });
  return out;
}
const anim=(k)=>({a:1,k}),stat=(v)=>({a:0,k:v});
function makeLottie(c,V,o={}){
  const fps=o.fps||30,w=o.w||400,h=o.h||250,K=w/400,off=o.offset||[0,0];
  const T=c.tr(V);const els=[...new Set(T.map(t=>t.e))];const end=Math.max(...T.map(t=>t.delay+t.dur));
  const layers=els.map(e=>{
    const by=p=>T.filter(t=>t.e===e&&t.p===p);
    const ks={a:stat([0,0,0]),p:stat([200*K+off[0]*K,125*K+off[1]*K,0]),s:stat([100,100,100]),r:stat(0),o:stat(100)};
    const xs=by('x'),ys=by('y'),base=[200*K+off[0]*K,125*K+off[1]*K];
    if(xs.length||ys.length){
      if(o.sepPos||(xs.length&&ys.length)){
        ks.p={s:true,x:xs.length?anim(kfs(xs,v=>[base[0]+v*K],fps,o.hold)):stat(base[0]),y:ys.length?anim(kfs(ys,v=>[base[1]+v*K],fps,o.hold)):stat(base[1])};
      }else{
        const d=xs.length?0:1,tr=xs.length?xs:ys;
        ks.p=anim(kfs(tr,v=>{const p=[...base,0];p[d]+=v*K;return p},fps,o.hold).map(k=>{if(k.o)k.o={x:k.o.x[0],y:k.o.y[0]},k.i={x:k.i.x[0],y:k.i.y[0]};return k}));
      }}
    const ss=by('s'),sx=by('sx'),sy=by('sy');
    if(ss.length)ks.s=anim(kfs(ss,v=>[v*100,v*100,100],fps,o.hold));
    else if(sx.length||sy.length){
      const a=sx.length?sx:sy,b=sx.length&&sy.length?sy:null;
      if(b&&JSON.stringify(a.map(t=>[t.delay,t.dur]))!==JSON.stringify(b.map(t=>[t.delay,t.dur])))throw new Error('sx/sy 시간이 달라요: '+c.id);
      ks.s=anim(kfs(a,(v,i)=>v,fps,o.hold).map((k,i,arr)=>k));
      // 값 다시 채우기: 같은 시간축에서 두 차원
      const va=kfs(a,v=>v,fps,o.hold),vb=b?kfs(b,v=>v,fps,o.hold):null;
      ks.s.k=va.map((k,i)=>({...k,s:sx.length?[k.s*100,vb?vb[i].s*100:100,100]:[100,k.s*100,100]}));
    }
    const rs=by('r');if(rs.length)ks.r=anim(kfs(rs,v=>[v],fps,o.hold));
    const os=by('o');if(os.length)ks.o=anim(kfs(os,v=>[v*100],fps,o.hold));
    return {ty:4,nm:(o.rename&&o.rename[e])||e,ip:0,op:(end+(o.tail||0))/1000*fps,st:0,ks,shapes:[]};
  });
  return {v:'5.12.2',fr:fps,ip:0,op:(end+(o.tail||0))/1000*fps,w,h,nm:c.id,layers};
}
module.exports={makeLottie};
if(require.main===module){const [id,which='answer',ren]=process.argv.slice(2);const c=E.CH.find(x=>x.id===id);
  const rename=ren?Object.fromEntries([ren.split(':')]):null;
  process.stdout.write(JSON.stringify(makeLottie(c,which==='start'?E.startV(c):E.ansV(c),{rename})))}
