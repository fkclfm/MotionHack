// 유튜브 검색 결과에서 볼만한 작품만 고르는 규칙. 테스트: node tests/test_find.js
export const secs = (d) => { const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(d || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0; };
const JUNK = /tutorial|how to|course|lesson|template|free download|preset|plugin|reaction|gameplay|podcast|top \d+|#shorts|강좌|강의|튜토리얼|배우기|템플릿|무료 ?배포|리액션|브이로그|플러그인|チュートリアル|講座|使い方|やり方|作り方|初心者|テンプレート|解説/i;
export const junk = (t) => JUNK.test(t || '');
// 영상 하나를 후보로 바꾼다. 버릴 영상이면 null
export function judge(v, ch, q, liked = new Set()) {
  const s = v.snippet, len = secs(v.contentDetails?.duration), w = +v.player?.embedWidth || 0, h = +v.player?.embedHeight || 0;
  if (junk(s.title) || len < 8 || len > 600 || (w && h && w < h) || v.status?.embeddable === false || (s.liveBroadcastContent || 'none') !== 'none') return null;
  const views = +v.statistics?.viewCount || 0, subs = +ch?.statistics?.subscriberCount || 0, home = ch?.snippet?.country;
  // 구독자 수에 비해 많이 본 영상을 위로. 전에 담은 채널은 맨 위로
  const score = Math.log10(views + 1) - 0.6 * Math.log10(subs + 1000) + (liked.has(s.channelId) ? 10 : 0);
  return { url: 'https://www.youtube.com/watch?v=' + v.id, youtube_id: v.id, title: s.title, channel_id: s.channelId, channel: s.channelTitle, field: q.field,
    country: !home ? q.country : ['KR', 'JP', 'US'].includes(home) ? home : 'ETC', published_at: s.publishedAt, seconds: len, views, subs, score: Math.round(score * 100) / 100 };
}
// 나라와 분야마다 점수 높은 순으로 n개, 한 채널은 2개까지
export function choose(list, n) {
  const seen = new Set(), group = {}, chan = {}, out = [];
  for (const x of [...list].sort((a, b) => b.score - a.score)) {
    const g = x.country + x.field;
    if (seen.has(x.youtube_id) || (group[g] || 0) >= n || (chan[x.channel_id] || 0) >= 2) continue;
    seen.add(x.youtube_id); group[g] = (group[g] || 0) + 1; chan[x.channel_id] = (chan[x.channel_id] || 0) + 1; out.push(x);
  }
  return out;
}
// 매일 같은 결과가 나오지 않게 검색 기간과 순서를 돌린다
export const windowFor = (d) => [{ order: 'relevance', days: 30 }, { order: 'viewCount', days: 90 }, { order: 'viewCount', days: 365 }, { order: 'viewCount', days: 1460 }][Math.floor(d.getTime() / 864e5) % 4];
