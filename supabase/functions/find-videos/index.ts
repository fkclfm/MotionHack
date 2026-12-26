// 유튜브에서 모션그래픽·VFX·편집 영상을 찾아 video_finds에 넣는다.
// 부르는 쪽: 매일 도는 예약(x-find-key) 또는 관리자 페이지의 '지금 찾기'(로그인 토큰)
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { choose, judge, windowFor } from './pick.js';

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const env = (k: string) => Deno.env.get(k) ?? '';
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const db = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

  // 권한 확인: 예약 열쇠 또는 관리자 로그인
  const key = req.headers.get('x-find-key');
  let allowed = false;
  if (key) allowed = (await db.rpc('find_key_ok', { k: key })).data === true;
  else {
    const user = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { auth: { persistSession: false }, global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    allowed = (await user.rpc('is_admin')).data === true;
  }
  if (!allowed) return reply({ error: 'forbidden' }, 403);

  const yt = env('YOUTUBE_API_KEY');
  if (!yt) return reply({ error: 'no_key' }, 400);
  const day = new Date(Date.now() - 864e5).toISOString();
  const { count } = await db.from('find_runs').select('id', { count: 'exact', head: true }).gte('started_at', day).gt('searches', 0);
  if ((count ?? 0) >= 3) return reply({ error: 'too_many' }, 429); // 유튜브 검색은 하루 100번까지

  const errors: string[] = []; let searches = 0;
  const api = async (path: string, p: Record<string, string>) => {
    const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}?` + new URLSearchParams({ ...p, key: yt }));
    const j = await r.json();
    if (!r.ok) { errors.push(`${path} ${r.status} ${j?.error?.errors?.[0]?.reason ?? ''}`); return { items: [] }; }
    return j;
  };

  const [{ data: queries }, { data: known }, { data: refs }, { data: kept }] = await Promise.all([
    db.from('find_queries').select('country,field,q').eq('active', true).limit(30),
    db.from('video_finds').select('youtube_id').not('youtube_id', 'is', null).order('id', { ascending: false }).limit(5000),
    db.from('video_refs').select('youtube_id'),
    db.from('video_finds').select('channel_id,country,field').in('status', ['picked', 'done']).not('channel_id', 'is', null).order('id', { ascending: false }).limit(40),
  ]);
  const have = new Set([...(known ?? []), ...(refs ?? [])].map((x) => x.youtube_id));
  const liked = new Set((kept ?? []).map((x) => x.channel_id as string));
  const from = new Map<string, { country: string; field: string }>();

  for (const part of chunk(queries ?? [], 6)) await Promise.all(part.map(async (q) => {
    searches++;
    const lang = ({ KR: 'ko', JP: 'ja', US: 'en' } as Record<string, string>)[q.country] ?? 'en';
    const j = await api('search', { part: 'id', type: 'video', q: q.q, regionCode: q.country, relevanceLanguage: lang, order: q.field === 'edit' ? 'viewCount' : 'relevance', publishedAfter: new Date(Date.now() - windowFor(new Date(), q.field) * 864e5).toISOString(), videoEmbeddable: 'true', maxResults: '50' });
    for (const x of j.items ?? []) if (x.id?.videoId && !have.has(x.id.videoId) && !from.has(x.id.videoId)) from.set(x.id.videoId, q);
  }));
  // 전에 담은 영상의 채널에 새로 올라온 것
  await Promise.all([...new Map((kept ?? []).map((x) => [x.channel_id, x])).values()].slice(0, 20).map(async (c) => {
    if (!String(c.channel_id).startsWith('UC')) return;
    const j = await api('playlistItems', { part: 'contentDetails', playlistId: 'UU' + String(c.channel_id).slice(2), maxResults: '5' });
    for (const x of j.items ?? []) { const id = x.contentDetails?.videoId; if (id && !have.has(id) && !from.has(id)) from.set(id, c); }
  }));

  const videos = (await Promise.all(chunk([...from.keys()], 50).map((ids) => api('videos', { part: 'snippet,contentDetails,statistics,status,player', id: ids.join(','), maxHeight: '720' })))).flatMap((j) => j.items ?? []);
  const chans = (await Promise.all(chunk([...new Set(videos.map((v) => v.snippet.channelId))], 50).map((ids) => api('channels', { part: 'snippet,statistics', id: ids.join(','), maxResults: '50' })))).flatMap((j) => j.items ?? []);
  const byId = new Map(chans.map((c) => [c.id, c]));
  const rows = choose(videos.map((v) => judge(v, byId.get(v.snippet.channelId), from.get(v.id), liked)).filter(Boolean), 6);

  let added = 0;
  if (rows.length) {
    const { data, error } = await db.from('video_finds').upsert(rows, { onConflict: 'url', ignoreDuplicates: true }).select('id');
    if (error) errors.push('db ' + error.message); added = data?.length ?? 0;
  }
  // 두 달 넘게 안 고른 후보는 정리
  await db.from('video_finds').update({ status: 'skipped' }).eq('status', 'new').lt('found_at', new Date(Date.now() - 60 * 864e5).toISOString());
  const uniq = [...new Set(errors)].slice(0, 5);
  await db.from('find_runs').insert({ searches, seen: videos.length, added, errors: uniq });
  return reply({ added, seen: videos.length, errors: uniq });
});
