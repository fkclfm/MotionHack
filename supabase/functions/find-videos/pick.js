// 유튜브 검색 결과에서 볼만한 작품만 고르는 규칙. 테스트: node tests/test_find.js
export const secs = (d) => { const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(d || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0; };
const JUNK = /tutorial|how to|course|lesson|template|free download|preset|plugin|reaction|reacts|gameplay|podcast|top \d+|#shorts|#fyp|#viral|roblox|minecraft|fortnite montage|cocomelon|claude|chat ?gpt|\bgpt\b|gemini|better than|explained|decoding|i tried|i gave|every .* effect|vfx artist|teach you|step by step|강좌|강의|튜토리얼|배우기|템플릿|무료 ?배포|리액션|브이로그|플러그인|만드는 ?법|チュートリアル|講座|使い方|やり方|作り方|初心者|テンプレート|解説|【無料】|プラグイン|\d+種|ラグビー|AIで|AI動画/i;
export const junk = (t) => JUNK.test(t || '');
// 분야마다 제목에 이런 말이 하나는 있어야 한다
const WANT = {
  motion: /motion|모션|モーション|kinetic|키네틱|キネティック|typograph|타이포|タイポ|show ?reel|design film|title sequence|리릭|リリック|visuali[sz]er|비주얼라이저/i,
  vfx: /vfx|breakdown|브레이크다운|ブレイクダウン|\bcgi?\b|ＣＧ|CG|composit|합성|合成|시각 ?효과|특수 ?효과|視覚効果/i,
  edit: /\bm\/?v\b|music video|official video|뮤직 ?비디오|ミュージックビデオ|\bcm\b|광고|tvcf|commercial|brand(ing)? film|브랜드 ?필름|ブランド|spec ad|short film|단편|短編/i,
};
const HANGUL = /[가-힣]/, KANA = /[ぁ-んァ-ヶ]/, OTHER = /[\u0400-\u06ff\u0900-\u0eff]/; // OTHER: 키릴·아랍·인도·태국 문자
// 영상 하나를 후보로 바꾼다. 버릴 영상이면 null
export function judge(v, ch, q, liked = new Set()) {
  const s = v.snippet, t = s.title || '', len = secs(v.contentDetails?.duration), w = +v.player?.embedWidth || 0, h = +v.player?.embedHeight || 0, fav = liked.has(s.channelId);
  const views = +v.statistics?.viewCount || 0, subs = +ch?.statistics?.subscriberCount || 0, home = ch?.snippet?.country, edit = q.field === 'edit';
  if (junk(t) || len < (edit ? 20 : 8) || len > 600 || (w && h && w < h) || v.status?.embeddable === false || (s.liveBroadcastContent || 'none') !== 'none') return null;
  if (!fav && (!WANT[q.field].test(t) || (v.statistics?.viewCount != null && views < 300))) return null;
  // 채널에 나라가 없으면 글자로 짐작한다
  const text = t + (s.channelTitle || ''), guess = HANGUL.test(text) ? 'KR' : KANA.test(text) ? 'JP' : !OTHER.test(text) && q.country === 'US' ? 'US' : 'ETC';
  // 구독자 수에 비해 많이 본 영상을 위로. 단, 구독자보다 100배 넘게 본 홍보 영상은 광고비로 늘어난 조회수로 본다
  const paid = edit && !/m\/?v|music video|official video|뮤직|ミュージック/i.test(t) && views > 100 * (subs + 1000);
  const score = Math.log10(views + 1) - 0.6 * Math.log10(subs + 1000) - (paid ? 3 : 0) + (fav ? 10 : 0);
  return { url: 'https://www.youtube.com/watch?v=' + v.id, youtube_id: v.id, title: t, channel_id: s.channelId, channel: s.channelTitle, field: q.field,
    country: !home ? guess : ['KR', 'JP', 'US'].includes(home) ? home : 'ETC', published_at: s.publishedAt, seconds: len, views, subs, score: Math.round(score * 100) / 100 };
}
// 나라와 분야마다 점수 높은 순으로 n개, 한 채널은 2개까지, 세 나라 밖은 절반만
export function choose(list, n) {
  const seen = new Set(), group = {}, chan = {}, out = [];
  for (const x of [...list].sort((a, b) => b.score - a.score)) {
    const g = x.country + x.field;
    if (seen.has(x.youtube_id) || (group[g] || 0) >= (x.country === 'ETC' ? Math.ceil(n / 2) : n) || (chan[x.channel_id] || 0) >= 2) continue;
    seen.add(x.youtube_id); group[g] = (group[g] || 0) + 1; chan[x.channel_id] = (chan[x.channel_id] || 0) + 1; out.push(x);
  }
  return out;
}
// 매일 같은 결과가 나오지 않게 검색 기간을 돌린다. 모션과 VFX는 작품이 적어서 더 길게 본다
export const windowFor = (d, field) => (field === 'edit' ? [30, 90, 180, 365] : [1460, 365, 180, 3650])[Math.floor(d.getTime() / 864e5) % 4];
