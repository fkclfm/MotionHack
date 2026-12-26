# 모션핵 (MotionHack)

AI 라이벌들과 경쟁하며 실무 모션 감각을 키우는 개인 훈련 사이트. 드림핵식 워게임·랭킹 구조, 토스처럼 깔끔한 UI.

## 배포 흐름
- 빌드 단계 없음. 정적 파일 그대로 Netlify가 서빙한다.
- `main`에 push하면 Netlify가 1분 안에 자동 배포한다. 커밋 전에 반드시 동작을 확인할 것.
- 사이트: https://motionhacks00.netlify.app (이름을 바꿨다면 여기 갱신)

## 파일
- `index.html` — 사이트 전체 (HTML + CSS + JS 한 파일). 번들러·프레임워크 없음.
- `tests/` — 테스트 (가짜 Supabase `mock_supabase.js`, 페이지 빌더, 브라우저 테스트, 채점 검사, `engine.js` 엔진 로더, `lottie_fixture.js` 정답→Lottie 변환기)
- `config.js` — Supabase URL과 anon 키 (`window.MH_CONFIG`). anon 키는 공개용이라 커밋해도 됨. **service_role 키는 절대 넣지 말 것.**

## index.html 구조 (스크립트 안, 위에서부터)
- `DIFF` / `PTS` — 난이도 8단계(0 새싹 ~ 7 챌린저)와 점수 [10,30,60,100,160,250,400,600]. `UTIER`는 누적 점수 기준 모션 티어
- `CH` — 챌린지 배열. `C(id, 제목, 분야, 난이도0~7, 장면키, 설명, 조절값[], V=>트랙[], 배우는것)`. 분야(c)는 반드시 `PATHS`의 c 중 하나
  - 조절값: `cv(정답곡선, 라벨)`, `Dm(ms)` 시간, `Sg(ms)` 스태거, `Lg(ms)` 지연
  - 트랙: `tk(요소, 속성, from, to, delay, dur, 곡선)`. 속성은 x, y, s, sx, sy, r(도), o(투명도), c(클립 0~1), n(숫자), a(SVG 선/호 그리기 0~1, pathLength=1 필요), rad(모서리 둥글기)
  - 무대 좌표는 400×250 단위
- `PATHS` — 학습 경로와 강의. `st`는 단계(기초·실무·연출·심화·챌린저), 각 강의의 `demo`는 CH의 id
- `LESSONS` / `LG` — 에펙 만들기 강의와 카테고리. `LG`의 네 번째 값이 있으면 '다음에 열려요'에만 나온다. 강의의 `g`가 카테고리 키. `keys`(레이어, 속성, [프레임,값], 구간 곡선)에서 완성작·타임라인·그래프·키프레임 표를 모두 그린다. `steps` 글의 `{Ctrl+N}`은 단축키 표시, `ch`는 이어질 문제 id (에펙 제출이 안 되는 문제면 `noae:true`). 컴프 800×500, 30fps, 영문판 메뉴·Windows 단축키 기준
- `LSC` — 강의 완성작 그림 (canvas, 800×500 좌표). **스타일(사용자가 고름)**: 키네틱 타이포(`type`)만 Pretendard Bold 단색 글자 `T()`, 나머지는 모두 그라데이션 도형 그림(`PIC`). 그림은 `S(c, 도형, 색키, 변형, 그림자세기)`로 그리고 색은 `CO`, 도형은 `R` 사각 `O` 원 `L` 타원 `D` SVG 경로. 배경은 은은한 `bg(c,톤)`. 외곽선 없음, 강의 사이트 예제는 베끼지 않는다. 홀드 키프레임은 곡선 자리에 `HD`. `trackAt`은 프레임→값, `aeVel`은 cubic-bezier→Influence·Speed
- `VERSION` — 사이트 버전. 패치할 때 올리고 내 정보의 패치 노트에 한 줄 추가
- `VREFS` — 작품 갤러리 기본값 (`video_refs`가 비었거나 연결이 안 될 때). `vidCard`가 목록, `vVideo`가 분석 페이지(`#v-<YouTube id>.<장면 번호>`)
- 레퍼런스 안에 모션그래픽(`#refs`)·VFX(`#vfx`)·편집(`#edit`), 모두 `vRefs(tab)`. 분야는 영상이 아니라 **기법**(`TECH.f`: 없음=모션, `vfx`, `edit`)으로 정한다. `video_refs.kind`가 `FILM`(뮤직비디오, 광고, 영상)이면 편집에 나오고, VFX 장면이 있으면 VFX에도 나온다
- 만드는 방법의 프로그램 (사용자 작업 방식): 컷 편집·색보정·마스터링은 **프리미어 프로**, 모션과 VFX(실사 위 합성)는 **애프터이펙트**. 편집 기법은 강의 id를 비워도 된다
- `vAdmin` — 관리자 페이지(`#admin`). DB 함수 `is_admin()`이 참일 때만 메뉴가 보이고, 실제 보호는 RLS가 한다
- 챌린지 탭 안에 문제·AI 배틀·랭킹 (`subnav`)
- `BREAK` — 작품 분석. YouTube id별 `sum`(한 줄 소개), `sc`(장면: 초, 기술, 이름, 보이는 것, 에펙 순서, 강의 id), `first`(먼저 해 볼 장면 번호). 화면을 직접 보고 쓴 것만 넣고, 가사는 옮겨 적지 않는다. DB에만 있는 영상은 `note`가 대신 나온다
- `IREFS` — 인스타그램 작품. `youtube_id` 자리에 게시물 코드(11자), `ig:true`. DB가 아니라 여기에만 넣는다. `kind`가 `FILM`이면 VFX 탭, 아니면 모션그래픽 탭. 장면(`BREAK`의 `sc`)은 끝에 몇 번째 영상인지 숫자를 하나 더 적는다. 화면은 저장하지 않고 인스타 공식 embed로만 보여 준다. 목록은 embed를 잘라 실제 화면을 보여 주고(`igFit`, `ar`은 첫 화면의 세로÷가로, 없으면 16:9), 막히면 대표 기법(`first` 장면)의 예시 그림이 보인다
- `TECH` — 기법 설명 (`#t-<id>`, `vTech`). `BREAK`에 나온 기술 이름(`tag`)마다 반드시 하나씩 있어야 한다. 새 영상에 새 기술을 붙이면 여기도 추가. `demo`는 강의 id 또는 직접 만든 장면(`LSC`의 `t_*`). 에펙 기준 쉬운 말로만 쓴다 (앱 화면 용어, 디자인 시스템 용어 금지)
- `SC` — 장면(무대) HTML. 움직이는 요소에는 `data-e="이름"`
- 엔진: `valuesAt`, `scoreTracks`(공통 채점), `grade`(일치율 0~100, 90 이상 통과), `player`, `bench`, `curveEd`
- Lottie: `lottieEval`(Bodymovin 키프레임→값 함수, 위치·회전은 첫 값 기준 변화량), `gradeLottie`, `lottieOK`(x,y,s,sx,sy,r,o만 쓰는 문제), `aeRules`·`aePanel`·`aeUpload`(문제 화면 에펙 탭). `S.ae`에 에펙 인증 기록, 보너스는 점수 × 0.5
- lottie-web 5.12.2는 jsDelivr npm 경로에서 불러옴 (미리보기 전용, 채점과 무관)
- 상태 `S`는 localStorage `motionlab` 키 + Supabase `progress` 테이블에 동기화. **키 이름과 필드 구조는 바꾸지 말 것** (기존 기록이 깨짐)
- `S.les[강의id]`에 체크한 단계 번호를 저장
- 라우팅은 location.hash (`#home`, `#vfx`, `#edit`, `#c-<id>`, `#l-<강의id>`, `#p-<n>`, `#refs`, `#login`, `#signup` 등)
- 회원가입 허용 여부는 Supabase 대시보드의 Allow new users to sign up으로만 제어 (현재 꺼짐)

## Supabase
- 프로젝트 ref: `nltoixooglaqudmhieof`
- `progress` — 사용자별 기록 (RLS: 본인만)
- `motion_refs` — 예전 패턴 DB. 0.06부터 사이트에서 읽지 않는다
- `video_refs` — 작품 갤러리 (YouTube id, 볼 점 `note`, 관련 강의 id 배열 `lessons`). 누구나 읽기, 관리자 이메일만 쓰기
- `video_finds` — 영상 찾기 후보 (관리자만). `status`: new 새 영상, picked 담음, skipped 넘김, done 올림. `find_queries` 검색어, `find_runs` 실행 기록
- Edge Function `find-videos` (`supabase/functions/find-videos`) — 매일 21:10 UTC(한국 06:10) `pg_cron`이 부른다. YouTube 검색은 하루 100번 한도라 하루 3회까지만 실행. 비밀값 `YOUTUBE_API_KEY`는 Supabase에만 둔다
- **사용자가 "골라놨어"라고 하면**: `select * from video_finds where status='picked'`를 읽고 → 영상을 분석해 `VREFS`/`BREAK`/`TECH`와 `video_refs`에 추가 → 배포까지 확인한 뒤 해당 행을 `done`으로 바꾼다
- `submissions` — Lottie 제출 기록 (RLS: 본인만 읽기·저장, anon 권한 없음)
- Supabase MCP 커넥터가 연결돼 있으면 테이블 변경은 MCP로 직접 하고 `get_advisors`로 보안 점검. 없으면 SQL을 사용자에게 안내

## 새 챌린지 추가 체크리스트
1. 필요하면 `SC`에 장면 추가
2. `CH`에 항목 추가 (id는 고유, 기존 id 변경 금지)
3. 정답값으로 채점하면 100, 시작값(startV)으로는 90 미만인지 확인 (node로 grade 함수 돌려서 확인)
4. 관련 `PATHS` 강의에 연결
5. 브라우저에서 해당 `#c-<id>` 페이지를 열어 목표/내 답안 무대가 정상인지 확인

## 검증 규칙 (매 패치 필수)
- 기능을 만들거나 고칠 때는 Superpowers 절차를 따른다: brainstorming → writing-plans → 테스트 먼저(TDD) → verification-before-completion
- 커밋 전에 반드시 모두 실행해서 통과를 확인한다
  - `node tests/test_challenges.js` — 모든 챌린지 채점 검사
  - `node tests/test_lessons.js` — 강의 데이터 검사 (글에 적힌 프레임·값이 키프레임과 같은지)
  - `node tests/test_lottie.js` — Lottie 읽기·채점 테스트 (59문제 정답 100점, 오답 90 미만, fps·크기·위치 차이 무관)
  - `node tests/test_find.js` — 영상 찾기 선별 규칙
  - `python3 tests/test_auth.py` — 로그인·회원가입·에펙 제출 브라우저 테스트 (가짜 Supabase 사용, 실제 계정 안 건드림)
- 새 화면·흐름을 만들면 `tests/test_auth.py`처럼 브라우저 테스트를 먼저 추가한다

## 커밋 메시지 규칙
- 첫 줄: `[패치노트 0.02v]` 형식 (`VERSION` 값 + v)
- 첫 줄 다음은 반드시 빈 줄 한 줄 (없으면 GitHub에서 전체가 한 줄 제목으로 보임)
- 본문: 한 줄에 하나씩 `- `로 시작하는 짧은 요약체 (예: `- 문제 69개로 확장`, `- 결과 팝업 버그 수정`)
- 같은 버전 안에서 여러 번 커밋해도 첫 줄은 같은 버전 표기를 쓴다

## 스타일
- 문구 (사용자가 'AI스럽다'고 지적): 제목과 버튼은 짧은 명사, 이름은 실무 용어(오버슈트, 매치컷). 구호·의태어(톡톡, 둥실)·감성 문구 금지. 제목 밑 안내문은 없으면 못 쓰는 경우에만 한 문장. 문장이 필요하면 담백한 해요체
- 흰 바탕, 파란 포인트 `#3182f6`, Pretendard 글꼴
- 사용자 입력이나 DB에서 온 문자열은 `esc()`로 이스케이프
