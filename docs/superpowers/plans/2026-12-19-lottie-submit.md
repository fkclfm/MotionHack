# Lottie 제출 검증 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 문제 화면에서 에펙(Bodymovin) Lottie JSON을 제출하면 키프레임으로 채점하고, lottie-web으로 목표 옆에서 재생하며, 통과 시 해결+에펙 보너스를 준다.

**Architecture:** 순수 함수(Lottie 파싱·값 함수·채점·에펙 규칙 생성)를 `index.html` 스크립트에 추가하고 node로 단위 테스트한다. 테스트 픽스처는 정답 트랙에서 Lottie JSON을 만들어 쓴다. UI·보상·기록은 브라우저 테스트(가짜 Supabase)로 검증한다.

**Tech Stack:** 순수 JS, lottie-web 5.12.2 (cdnjs `lottie_light.min.js`), supabase-js 2.45.4, node, Playwright(Python)

**Spec:** `docs/superpowers/specs/2026-12-19-lottie-submit-design.md`

## Global Constraints
- 대상: 트랙 속성이 x, y, s, sx, sy, r, o만인 문제 (59개, 자동 판별). 나머지 10개는 "다음 업데이트에서" 안내
- 컴포지션 기준 400×250. 다른 크기면 가로 기준 비율 환산
- 위치·회전은 사용자 첫 값 기준 변화량, 크기·투명도는 절대값(%)
- 채점 끝 시점 = max(정답 끝, 사용자 마지막 키프레임). `op` 사용 금지
- 채점 정규화·배율·통과선은 기존 `grade`와 동일 (요소·속성별 변화 폭, 320, 90)
- `S` 기존 필드 변경 금지. 새 선택 필드 `S.ae`만 추가
- 정답 곡선·시간은 규칙 화면에 노출 금지 (고정 트랙만 전체 공개)
- 커밋 메시지 `[패치노트 0.02v]` + 빈 줄 + `- 요약`

## Review Focus
- JSON이 아니거나 Lottie가 아닌 파일(레이어 없음) → "Lottie 파일이 아니에요" 오류, 화면 안 깨짐 (Task 4 테스트)
- 필요한 레이어 이름이 없음 → 어떤 이름이 없는지 알려주는 오류 (Task 4 테스트)
- 60fps·컴포지션 800×500으로 만든 파일 → 400×250 30fps와 같은 점수 (Task 1 테스트)
- 위치 차원 분리(`p.s:true`)·홀드 키프레임(`h:1`) 파일 → 정상 채점 (Task 1 테스트)
- 같은 문제를 다시 제출해 낮은 점수 → 기존 에펙 인증 최고점 유지 (Task 4 테스트)

---

### Task 1: Lottie 파서·값 함수와 픽스처

**Files:**
- Modify: `index.html` (엔진 영역에 함수 추가)
- Create: `tests/lottie_fixture.js`, `tests/test_lottie.js`

**Interfaces:**
- Produces: `lottieEval(json) -> { dur:number(ms, 마지막 키프레임), layer(name) -> {x(t),y(t),s(t),sx(t),sy(t),r(t),o(t)} | null }` — t는 ms, 반환값은 무대 단위(x·y 400 기준, s·sx·sy 배율 1=100%, r 도, o 0~1). x·y·r은 첫 값 기준 변화량
- Produces (테스트 전용): `makeLottie(c, V, {fps=30, w=400, h=250, sepPos=false, hold=false, offset=[0,0], tail=0}) -> json` — 트랙을 레이어(요소 이름)·키프레임으로 변환

- [ ] **Step 1:** `tests/test_lottie.js` 작성 (index.html 스크립트에서 엔진·데이터 추출, `tests/test_challenges.js`와 같은 방식). 값 비교 허용 오차 0.5단위
  - `eval_end_value`: eo 정답 파일 `layer('a').x(600)` ≈ 280, `x(0)` ≈ 0
  - `eval_matches_tracks`: 59개 문제 정답 파일의 모든 (요소,속성) 값이 21개 시점에서 `valuesAt(정답트랙)`과 일치
  - `fps60_same`, `comp800_same`(800×500), `offset_lenient`(offset [37,-12]), `sep_pos`(arc), `hold`: 각각 `eval_matches_tracks`와 같은 비교로 일치
- [ ] **Step 2:** `node tests/test_lottie.js` → FAIL (`lottieEval is not defined`)
- [ ] **Step 3:** `lottieEval(json)` 구현. 키프레임 구간 i→i+1은 `k[i].o`(x,y), `k[i].i`(x,y)로 `bez()` 사용, `h:1`은 홀드, 시간 `(t-ip)/fr*1000`, 크기 비율 `400/w`, 분리 위치 `p.s`
- [ ] **Step 4:** `node tests/test_lottie.js` → PASS
- [ ] **Step 5:** 커밋

### Task 2: 채점 `gradeLottie`

**Files:**
- Modify: `index.html` (`grade` 분리)
- Test: `tests/test_lottie.js`, `tests/test_challenges.js`

**Interfaces:**
- Consumes: `lottieEval`
- Produces: `scoreTracks(T, userAt(t) -> {e:{p:v}}, E) -> 0~100`, `grade(c,V)`는 이를 호출하도록 변경(결과 동일), `gradeLottie(c, json) -> {score:number, missing:string[]}`, `lottieOK(c) -> boolean` (대상 문제 판별)
- 누락 속성은 정답 트랙의 from 값 고정, 누락 레이어 이름은 `missing`에 담음

- [ ] **Step 1:** 테스트 추가
  - `answer_100`: 59개 대상 문제 모두 `gradeLottie(c, makeLottie(c, ansV(c))).score` === 100
  - `start_below_90`: `makeLottie(c, startV(c))` < 90
  - `long_comp_no_dilution`: `{tail:5000}` 오답 점수 === tail 0 오답 점수
  - `missing_layer`: 레이어 `a` 이름을 `b`로 바꾼 파일 → `missing` = ['a']
  - `lottie_ok_count`: `CH.filter(lottieOK).length` === 59
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현. E = max(정답 endOf, json.dur)
- [ ] **Step 4:** `node tests/test_lottie.js && node tests/test_challenges.js` → 전부 PASS (기존 69문제 점수 불변)
- [ ] **Step 5:** 커밋

### Task 3: 에펙 규칙 생성 `aeRules`

**Files:**
- Modify: `index.html`
- Test: `tests/test_auth.py`에 브라우저 테스트 추가 (DOM 위치 필요)

**Interfaces:**
- Produces: `aeRules(c, stageEl) -> { comp:{w:400,h:250}, layers:[{name, anchor:[x,y], pos:[x,y], props:[{prop:'Position X'|'Scale'|..., from, to, fixed:bool, delay?, dur?, curve?}]}], sepDims:boolean }` — 위치·앵커는 무대에 그린 요소의 실제 사각형과 `transform-origin`에서 계산, 고정 트랙(곡선·시간이 V와 무관)만 delay·dur·curve 포함
- 고정 판별: 트랙을 ansV와 startV로 각각 만들어 delay·dur·b가 같으면 고정

- [ ] **Step 1:** `test_ae_rules_eo`: `#c-eo` 에펙 탭에 레이어 `a`, Position X 0→280 표시, 곡선 숫자 미표시. `test_ae_rules_btn_fixed`: 누름 구간 90ms·곡선 표시
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현
- [ ] **Step 4:** 실행 → PASS
- [ ] **Step 5:** 커밋

### Task 4: 에펙 탭 UI·재생·보상·기록

**Files:**
- Modify: `index.html` (문제 화면 탭, 업로드, lottie-web 재생, `S.ae`, 점수 합계, 배지), `tests/mock_supabase.js` (`from('submissions').insert` 기록)
- Test: `tests/test_auth.py`

**Interfaces:**
- Consumes: `gradeLottie`, `aeRules`, `lottieOK`
- Produces: `S.ae`, `myPts()` 변경(보너스 포함), `submissions` 테이블 insert `{challenge_id, score, method:'lottie', file_name}`

- [ ] **Step 1:** 브라우저 테스트
  - `test_ae_pass_counts_solved`: 픽스처 정답 파일 업로드 → 결과 100%, `S.solved.eo` 존재, `S.ae.eo.score`=100, 헤더 점수 15 (10+5)
  - `test_ae_not_json`: 텍스트 파일 → "Lottie 파일이 아니에요"
  - `test_ae_missing_layer`: 레이어 이름 틀림 → 오류에 `a` 포함
  - `test_ae_keep_best`: 100 → 60 순서로 제출 → `S.ae.eo.score`=100
  - `test_ae_unsupported`: `#c-check` → "다음 업데이트" 안내, 업로드 없음
  - `test_ae_submission_logged`: 로그인 상태 제출 → 목 log에 `insert submissions eo`
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현. lottie-web은 `<script src="https://cdnjs.cloudflare.com/ajax/libs/lottie-web/5.12.2/lottie_light.min.js">`, 재생은 목표 무대 옆 같은 크기 상자, "같이 재생"으로 동기화. `submissions` 테이블은 Supabase MCP로 생성(RLS: 본인만 select·insert, `to authenticated`, `(select auth.uid()) = user_id`, anon 권한 없음)
- [ ] **Step 4:** 전체 테스트 PASS (`node tests/test_challenges.js && node tests/test_lottie.js && python3 tests/test_auth.py`)
- [ ] **Step 5:** 패치 노트 한 줄, CLAUDE.md에 `tests/test_lottie.js`·`submissions` 추가, 커밋
