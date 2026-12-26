// 영상 찾기 선별 규칙 검사. 실행: node tests/test_find.js
const fs=require('fs');const src=fs.readFileSync(__dirname+'/../supabase/functions/find-videos/pick.js','utf8').replace(/^export /gm,'');
const P=new Function(src+'\nreturn {secs,junk,judge,choose,windowFor}')();let bad=0;
const t=(n,f)=>{try{f();console.log('PASS',n)}catch(e){bad++;console.log('FAIL',n,'-',e.message)}},ok=(c,m)=>{if(!c)throw new Error(m||'')};
const V=(o={})=>({id:o.id||'aaaaaaaaaaa',snippet:{title:o.t||'작품',channelId:o.ch||'C1',channelTitle:'채널',publishedAt:'2026-12-01T00:00:00Z',liveBroadcastContent:o.live||'none'},contentDetails:{duration:o.d||'PT40S'},statistics:{viewCount:o.v??'10000'},player:{embedWidth:o.w||'1280',embedHeight:'720'},status:{embeddable:o.e??true}});
const C=(o={})=>({id:'C1',snippet:{country:o.c},statistics:{subscriberCount:o.s||'1000'}}),Q={country:'KR',field:'motion'};
t('duration',()=>{ok(P.secs('PT1H2M3S')===3723);ok(P.secs('PT45S')===45);ok(P.secs('P0D')===0)});
t('junk_titles',()=>{for(const x of ['애프터이펙트 강좌 1편','After Effects Tutorial','FREE template pack','初心者向け 使い方','리액션 모음','Top 10 plugins','motion #shorts'])ok(P.junk(x),x);for(const x of ['NewJeans 키네틱 타이포그래피','VFX Breakdown','Showreel 2026','モーショングラフィックス 作品集'])ok(!P.junk(x),x)});
t('drops_vertical_long_live',()=>{ok(!P.judge(V({w:'405'}),C(),Q),'세로');ok(!P.judge(V({d:'PT25M'}),C(),Q),'긴 영상');ok(!P.judge(V({live:'live'}),C(),Q),'생방송');ok(!P.judge(V({e:false}),C(),Q),'외부 재생 불가');ok(P.judge(V(),C(),Q),'정상')});
t('country_from_channel',()=>{ok(P.judge(V(),C({c:'JP'}),Q).country==='JP');ok(P.judge(V(),C(),Q).country==='KR');ok(P.judge(V(),C({c:'FR'}),Q).country==='ETC')});
t('small_channel_big_views_first',()=>{const a=P.judge(V({v:'50000'}),C({s:'2000'}),Q),b=P.judge(V({v:'50000'}),C({s:'3000000'}),Q);ok(a.score>b.score)});
t('liked_channel_first',()=>{ok(P.judge(V({v:'500'}),C(),Q,new Set(['C1'])).score>P.judge(V({v:'500000'}),C(),Q).score)});
t('missing_numbers_ok',()=>{const v=V();delete v.statistics.viewCount;delete v.player;const r=P.judge(v,{id:'C1',snippet:{},statistics:{hiddenSubscriberCount:true}},Q);ok(r&&Number.isFinite(r.score))});
t('choose_limits_group_channel_and_dupes',()=>{const L=[];for(let i=0;i<30;i++)L.push({youtube_id:'v'+i,channel_id:'c'+(i%3),country:'KR',field:'motion',score:i});L.push({...L[29]});const r=P.choose(L,6);ok(r.length===6&&new Set(r.map(x=>x.youtube_id)).size===6);for(const c of ['c0','c1','c2'])ok(r.filter(x=>x.channel_id===c).length<=2);ok(r[0].score===29)});
t('search_window_rotates',()=>{const s=new Set([1,2,3,4].map(d=>JSON.stringify(P.windowFor(new Date(Date.UTC(2026,0,d))).order+P.windowFor(new Date(Date.UTC(2026,0,d))).days)));ok(s.size===4)});
console.log(bad?bad+' failed':'9/9 passed');process.exit(bad?1:0);
