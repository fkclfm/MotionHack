// 에펙 강의 데이터 검사. 실행: node tests/test_lessons.js
const E=require('./engine');const L=E.LESSONS||[];let bad=0;
const t=(n,f)=>{try{f();console.log('PASS',n)}catch(e){bad++;console.log('FAIL',n,'-',e.message)}};
const ok=(c,m)=>{if(!c)throw new Error(m)};
t('count_56',()=>ok(L.length===56,L.length+'개'));
t('every_group_known',()=>{const g=E.LG.filter(x=>!x[3]).map(x=>x[0]);for(const l of L)ok(g.includes(l.g),l.id+' '+l.g);for(const x of g)ok(L.some(l=>l.g===x),x+' 비어 있음')});
t('unique_ids',()=>ok(new Set(L.map(l=>l.id)).size===L.length&&L.length>0,'중복 id'));
t('complete',()=>{ok(L.length>0,'강의 없음');for(const l of L){ok(l.t&&l.make&&l.goal&&l.g,l.id+' 제목');ok(l.steps.length>=5,l.id+' 단계 '+l.steps.length);ok(l.miss.length>=2,l.id+' 실수');ok(l.steps.some(s=>/\{[^}]+\}/.test(s[1])),l.id+' 단축키 없음')}});
t('challenge_submittable',()=>{ok(L.length>0,'강의 없음');for(const l of L){const c=E.CH.find(x=>x.id===l.ch);ok(c&&(E.lottieOK(c)||l.noae),l.id+' → '+l.ch);ok(!(l.noae&&E.lottieOK(c)),l.id+' noae 불필요')}});
t('keys_ordered_inside_comp',()=>{ok(L.length>0,'강의 없음');for(const l of L)for(const k of l.keys){ok(k.k.length>=2&&k.b.length===k.k.length-1,l.id+' '+k.L+' 구간 수');
  k.k.forEach((q,i)=>ok(q[0]>=0&&q[0]<=l.len&&(!i||q[0]>k.k[i-1][0]),l.id+' '+k.L+' 프레임 순서'))}});
// 설명 글이 데이터와 맞는지: 첫 트랙의 모든 키프레임 프레임·값이 단계 글에 나와야 한다
t('steps_match_keys',()=>{ok(L.length>0,'강의 없음');for(const l of L){const txt=l.steps.map(s=>s[1]).join(' ');for(const [f,v] of l.keys[0].k){ok(new RegExp('(^|[^0-9])'+f+'프레임').test(txt),l.id+' '+f+'프레임 없음');ok(l.keys[0].p==='m'||txt.includes(String(v)),l.id+' 값 '+v+' 없음')}}});
t('value_hits_keys',()=>{ok(L.length>0,'강의 없음');for(const l of L)for(const k of l.keys)for(const [f,v] of k.k)ok(Math.abs(E.trackAt(k,f)-v)<.01,l.id+' '+k.L+' '+f+'f')});
t('ae_velocity',()=>{const a=E.aeVel([.7,0,.15,1],100,1);ok(a.oi===70&&a.os===0&&a.ii===85&&a.is===0,JSON.stringify(a));
  const b=E.aeVel([.16,1,.3,1],280,.7);ok(b.oi===16&&Math.round(b.os)===2500&&b.ii===70&&b.is===0,JSON.stringify(b));
  ok(E.aeVel([0,0,.58,1],100,1).ol===true,'x1=0,y1=0은 Linear');});
t('breakdowns',()=>{const B=E.BREAK||{};for(const v of E.VREFS){const b=B[v.youtube_id];ok(b,v.title+' 분석 없음');ok(b.sum&&b.sc.length>=4&&b.sc[b.first],v.title);let p=-1;for(const [t,tag,n,what,how,les] of b.sc){ok(Number.isInteger(t)&&t>=p&&t<v.seconds,v.title+' '+t+'초');p=t;ok(tag&&n&&what&&how.length>=3,v.title+' '+n);ok(les?L.some(l=>l.id===les):(E.TECH.find(x=>x.tag===tag)||{}).f,v.title+' 강의 '+les)}}});
t('videos',()=>{const V=E.VREFS||[];ok(V.length>=15,V.length+'개');ok(new Set(V.map(v=>v.youtube_id)).size===V.length,'중복');for(const v of V){ok(/^[\w-]{11}$/.test(v.youtube_id)&&v.title&&v.creator&&v.kind,v.title)}});
t('instagram',()=>{const I=E.IREFS||[];ok(I.length>=11,I.length+'개');ok(new Set(I.map(v=>v.youtube_id)).size===I.length,'중복');for(const v of I){ok(/^[\w-]{11}$/.test(v.youtube_id)&&v.ig===true&&v.title&&v.creator&&v.kind,v.title);const b=E.BREAK[v.youtube_id];ok(b&&b.sum&&b.sc.length>=2&&b.sc[b.first],v.title+' 분석 없음');let p=0;for(const [t,tag,n,what,how,les,sl] of b.sc){ok(Number.isInteger(t)&&t>=0&&Number.isInteger(sl)&&sl>=p&&sl>0,v.title+' '+n);p=sl;ok(tag&&n&&what&&how.length>=3,v.title+' '+n);ok(les?L.some(l=>l.id===les):E.TECH.some(x=>x.tag===tag),n);ok(!['뮤직비디오','광고','영상'].includes(v.kind)||(E.TECH.find(x=>x.tag===tag)||{}).f==='vfx',n+' 분야')}}});
t('techniques',()=>{const T=E.TECH||[],tags=new Set(Object.values(E.BREAK).flatMap(b=>b.sc.map(x=>x[1])));ok(T.length===tags.size,T.length+'개, 태그 '+tags.size);ok(new Set(T.map(x=>x.id)).size===T.length,'중복');
  for(const g of tags)ok(T.some(x=>x.tag===g),g+' 설명 없음');
  for(const x of T){ok(tags.has(x.tag)&&x.n&&x.en&&x.one,x.id+' 이름');ok(x.what.length>=2&&x.what.join('').length>=140,x.id+' 설명이 짧음 '+x.what.join('').length);ok(x.see.length>=2&&x.why.length>=2&&x.how.length>=4&&x.vary.length>=3&&x.miss.length>=2,x.id+' 항목');ok([undefined,'vfx','edit'].includes(x.f),x.id+' 분야');ok((x.les.length||x.f)&&x.les.every(i=>L.some(l=>l.id===i)),x.id+' 강의');
  const d=typeof x.demo==='string'?L.find(l=>l.id===x.demo):x.demo;ok(d&&d.len&&E.LSC[d.sc],x.id+' 그림')}});
console.log(bad?bad+' failed':'13/13 passed');process.exit(bad?1:0);
