-- 영상 찾기: 후보, 검색어, 실행 기록
create or replace function public.is_admin() returns boolean language sql stable security invoker set search_path = '' as
$$ select coalesce((select auth.jwt() ->> 'email') = 'qorwhddhks28@gmail.com', false) $$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create table public.video_finds (
  id bigint generated always as identity primary key,
  url text not null unique check (url ~ '^https://(www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}|www\.instagram\.com/p/[A-Za-z0-9_-]+/)$'),
  youtube_id text, title text not null default '', channel_id text, channel text not null default '',
  country text not null default 'ETC' check (country in ('KR','JP','US','ETC')),
  field text not null check (field in ('motion','vfx','edit')),
  status text not null default 'new' check (status in ('new','picked','skipped','done')),
  memo text not null default '' check (char_length(memo) <= 500),
  published_at timestamptz, seconds int, views bigint, subs bigint, score real not null default 0,
  found_at timestamptz not null default now()
);
create index video_finds_list on public.video_finds (status, score desc);
create table public.find_queries (
  id bigint generated always as identity primary key,
  country text not null check (country in ('KR','JP','US')), field text not null check (field in ('motion','vfx','edit')),
  q text not null, active boolean not null default true, unique (country, q)
);
create table public.find_runs (
  id bigint generated always as identity primary key, started_at timestamptz not null default now(),
  searches int not null default 0, seen int not null default 0, added int not null default 0, errors text[] not null default '{}'
);
alter table public.video_finds enable row level security;
alter table public.find_queries enable row level security;
alter table public.find_runs enable row level security;
revoke all on public.video_finds, public.find_queries, public.find_runs from anon, authenticated;
grant select on public.video_finds, public.find_runs to authenticated;
grant insert (url, youtube_id, field, status, memo), update (url, youtube_id, field, status, memo) on public.video_finds to authenticated;
grant select, insert, update on public.video_finds, public.find_queries, public.find_runs to service_role;
create policy "후보 관리자 읽기" on public.video_finds for select to authenticated using ((select public.is_admin()));
create policy "후보 관리자 추가" on public.video_finds for insert to authenticated with check ((select public.is_admin()));
create policy "후보 관리자 수정" on public.video_finds for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "기록 관리자 읽기" on public.find_runs for select to authenticated using ((select public.is_admin()));
create policy "검색어 관리자 읽기" on public.find_queries for select to authenticated using ((select public.is_admin()));

insert into public.find_queries (country, field, q) values
('KR','motion','모션그래픽 쇼릴'),('KR','motion','키네틱 타이포그래피'),('KR','motion','모션그래픽 브랜드 필름'),
('KR','vfx','VFX 메이킹 필름 영화 드라마'),('KR','vfx','CG 브레이크다운 시각효과 스튜디오'),('KR','vfx','뮤직비디오 VFX 브레이크다운'),
('KR','edit','Official MV'),('KR','edit','TVCF 광고 풀버전'),('KR','edit','인디 뮤직비디오 감독'),
('JP','motion','モーショングラフィックス showreel'),('JP','motion','キネティックタイポグラフィ'),('JP','motion','リリックビデオ モーショングラフィックス'),
('JP','vfx','VFXメイキング 映像'),('JP','vfx','CGメイキング ブレイクダウン'),('JP','vfx','VFX ブレイクダウン デモリール'),
('JP','edit','ミュージックビデオ Official Music Video'),('JP','edit','CM フルバージョン'),('JP','edit','MV 監督 映像作家'),
('US','motion','motion design showreel'),('US','motion','kinetic typography'),('US','motion','title sequence motion design'),
('US','vfx','VFX breakdown studio'),('US','vfx','compositing breakdown reel'),('US','vfx','music video VFX breakdown'),
('US','edit','official music video directed by'),('US','edit','spec commercial directed by'),('US','edit','award winning commercial');

-- 예약 실행용 열쇠: 값은 DB 안에서만 만들어지고 밖으로 나오지 않는다
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'find_key');
create or replace function public.find_key_ok(k text) returns boolean language sql stable security definer set search_path = '' as
$$ select coalesce((select decrypted_secret = k from vault.decrypted_secrets where name = 'find_key'), false) $$;
revoke all on function public.find_key_ok(text) from public, anon, authenticated;
grant execute on function public.find_key_ok(text) to service_role;

-- 매일 한국 시간 06:10에 실행
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
select cron.schedule('find-videos-daily', '10 21 * * *', $c$ select net.http_post(url:='https://nltoixooglaqudmhieof.supabase.co/functions/v1/find-videos', headers:=jsonb_build_object('Content-Type','application/json','x-find-key',(select decrypted_secret from vault.decrypted_secrets where name='find_key')), body:='{}'::jsonb, timeout_milliseconds:=120000) $c$);
