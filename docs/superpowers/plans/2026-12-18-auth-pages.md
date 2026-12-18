# 로그인·회원가입 페이지 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `#login`, `#signup` 해시 라우트 페이지를 추가하고 헤더·내 정보를 그에 맞게 정리한다.

**Architecture:** `index.html` 한 파일 구조 유지. 기존 `render()` 라우터에 `login`, `signup` 뷰 함수를 추가한다. 인증은 기존 `sb`(supabase-js 2.45.4) 클라이언트를 그대로 쓴다. 테스트는 Supabase를 흉내 내는 목 스크립트를 주입한 페이지를 Playwright로 돌린다.

**Tech Stack:** 순수 HTML/JS, supabase-js 2.45.4 (UMD), Playwright(Python) + Chrome으로 테스트

**Spec:** `docs/superpowers/specs/2026-12-18-auth-pages-design.md`

## Global Constraints
- 한국어 해요체, 토스 톤. 흰 바탕, 파란 포인트 `#3182f6`
- localStorage 키 `motionlab`과 `S` 구조는 바꾸지 않는다
- 사용자·DB 문자열은 `esc()` 또는 textContent로 출력
- 가입 허용 여부는 Supabase 설정으로만 제어한다. 사이트에서 따로 막거나 우회하지 않는다
- 커밋 메시지는 `[패치노트 0.02v]` + `- 요약` 줄 형식

## Review Focus
- 가입이 닫힌 상태에서 가입 시도 → "지금은 가입을 받지 않아요" (Task 3 테스트)
- 메일 인증 전 로그인 시도 (`Email not confirmed`) → "메일함에서 인증을 먼저 완료해 주세요" (Task 2 테스트)
- 이미 로그인한 상태로 `#login`·`#signup` 접근 → `#me`로 이동 (Task 2 테스트)
- Supabase 미설정 상태로 `#login` 접근 → 폼 대신 "이 브라우저에만 저장" 안내 (Task 2 테스트)
- 가입 시 비밀번호 확인 불일치·8자 미만 → 서버 호출 없이 오류 표시 (Task 3 테스트)

---

### Task 1: 목 Supabase 테스트 하네스

**Files:**
- Create: `tests/mock_supabase.js`
- Create: `tests/build_mock_page.py`
- Create: `tests/test_auth.py`

**Interfaces:**
- Produces: `window.__mock` = `{ log: string[], signupOpen: boolean, users: {email: {password, confirmed}}, emit(event, session) }`
- Produces: `build_mock_page(out_path, configured=True) -> None` — `index.html`의 supabase CDN 스크립트와 `config.js`를 목으로 바꾼 파일 생성
- Produces: `tests/test_auth.py`의 `page(hash)` 헬퍼 — 목 페이지를 열고 Playwright page 반환

목 동작: `signInWithPassword`는 users에 없거나 비번이 다르면 `Invalid login credentials`, `confirmed:false`면 `Email not confirmed`, 성공 시 `SIGNED_IN` 발생. `signUp`은 `signupOpen:false`면 `Signups not allowed for this instance`, 열려 있으면 `{user, session:null}` 반환. `resetPasswordForEmail`, `updateUser`, `signOut`은 log에 기록.

- [ ] **Step 1:** 하네스와 `test_harness_loads` 작성 (목 페이지가 에러 없이 `#home`을 그리는지)
- [ ] **Step 2:** `python3 tests/test_auth.py` → PASS 1개
- [ ] **Step 3:** 커밋

### Task 2: 로그인 페이지 `#login`과 헤더 버튼

**Files:**
- Modify: `index.html` (`vLogin()`, `render()` 라우팅, `chip()`)
- Test: `tests/test_auth.py`

**Interfaces:**
- Consumes: `sb`, `sbUser`, `esc`, `toast`, `pwModal`
- Produces: `vLogin()`; 전역 `afterLogin` (로그인 후 돌아갈 해시, 기본 `me`)

- [ ] **Step 1: 실패하는 테스트 작성**
  - `test_login_wrong_password`: 틀린 비번 → `#lerr` == "이메일이나 비밀번호가 맞지 않아요."
  - `test_login_unconfirmed`: confirmed:false → `#lerr` == "메일함에서 인증을 먼저 완료해 주세요."
  - `test_login_success_returns`: `#c-eo`에서 헤더 로그인 버튼 → 로그인 성공 → 해시가 `c-eo`
  - `test_login_when_logged_in_redirects`: 로그인 상태로 `#login` → 해시 `me`
  - `test_login_unconfigured`: configured=False로 `#login` → "이 브라우저에만 저장" 문구
  - `test_header_login_button`: 로그아웃 상태에서 `#hdrlogin` 존재, 로그인 후 없음
- [ ] **Step 2:** 테스트 실행 → FAIL
- [ ] **Step 3:** `vLogin()` 구현. 카드 하나 가운데 정렬: 제목 "로그인", 이메일·비밀번호, 로그인 버튼, "비밀번호를 잊었나요?", "계정이 없나요? 회원가입" 링크. 헤더 `chip()`은 `sb && !sbUser`일 때 `<a id="hdrlogin" class="pri-link" href="#login">로그인</a>`
- [ ] **Step 4:** 테스트 실행 → PASS
- [ ] **Step 5:** 커밋

### Task 3: 회원가입 페이지 `#signup`

**Files:**
- Modify: `index.html` (`vSignup()`, 라우팅)
- Test: `tests/test_auth.py`

**Interfaces:**
- Consumes: Task 2의 `afterLogin`, `sb`
- Produces: `vSignup()`

- [ ] **Step 1: 실패하는 테스트 작성**
  - `test_signup_closed`: signupOpen:false → `#serr` == "지금은 가입을 받지 않아요."
  - `test_signup_mismatch`: 확인 불일치 → "두 비밀번호가 달라요.", log에 signUp 없음
  - `test_signup_short`: 7자 → "비밀번호는 8자 이상이어야 해요.", log에 signUp 없음
  - `test_signup_ok`: signupOpen:true → 완료 화면에 "인증 메일을 보냈어요" 문구, 닉네임이 `S.name`에 저장
- [ ] **Step 2:** 테스트 실행 → FAIL
- [ ] **Step 3:** `vSignup()` 구현. 필드: 닉네임(12자), 이메일, 비밀번호, 확인. `sb.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}})`
- [ ] **Step 4:** 테스트 실행 → PASS
- [ ] **Step 5:** 커밋

### Task 4: 내 정보 정리와 마무리

**Files:**
- Modify: `index.html` (`drawAcct()`, 패치 노트)
- Modify: `CLAUDE.md` (검증 규칙, 테스트 실행 방법)
- Test: `tests/test_auth.py`

- [ ] **Step 1:** `test_me_logged_out_links`: 로그아웃 상태 내 정보에 로그인 폼(`#lf`) 없음, `#login` 링크 있음
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** `drawAcct()` 로그아웃 분기를 "로그인하면 기록이 이어져요" + 로그인·회원가입 링크로 교체. 패치 노트에 "로그인·회원가입 페이지 추가" 한 줄
- [ ] **Step 4:** 전체 테스트 + 기존 69문제 채점 검사 → 모두 PASS
- [ ] **Step 5:** `CLAUDE.md`에 "기능 변경 시 `python3 tests/test_auth.py` 실행, Superpowers 검증 절차 후 커밋" 추가, 커밋·푸시
