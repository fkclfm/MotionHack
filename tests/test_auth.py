import json
"""로그인·회원가입 브라우저 테스트. 실행: python3 tests/test_auth.py"""
import sys, tempfile, os, traceback
sys.path.insert(0, os.path.dirname(__file__))
from build_mock_page import build_mock_page
from playwright.sync_api import sync_playwright

TMP = tempfile.mkdtemp()
_pw = _browser = None
ERRORS = []

def page(hash='home', configured=True, setup=''):
    path = os.path.join(TMP, f'p{configured}.html')
    build_mock_page(path, configured)
    pg = _browser.new_page(viewport={'width': 1100, 'height': 900})
    pg.set_default_timeout(4000)
    pg.on('pageerror', lambda e: ERRORS.append(str(e)))
    pg.route('**/*', lambda r: r.abort() if ('jsdelivr' in r.request.url or 'google' in r.request.url) else r.continue_())
    if setup: pg.add_init_script(f"window.addEventListener('DOMContentLoaded',()=>{{ {setup} }})")
    pg.goto('file://' + path + '#' + hash)
    pg.wait_for_timeout(400)
    return pg

def click(pg, sel):
    pg.evaluate(f"document.querySelector({sel!r}).click()")
    pg.wait_for_timeout(300)

def h(pg): return pg.evaluate('location.hash.slice(1)')

# ---------- tests ----------
def test_harness_loads():
    pg = page('home')
    assert pg.query_selector('#app h1'), 'home did not render'


USER = "window.__mock.users['me@x.com']={password:'goodpass1',confirmed:true};"

def fill_login(pg, email, pw):
    pg.fill('#lem', email); pg.fill('#lpw', pw); click(pg, '#lgb')

def test_login_wrong_password():
    pg = page('login', setup=USER); fill_login(pg, 'me@x.com', 'nope1234')
    assert pg.inner_text('#lerr') == '이메일이나 비밀번호가 맞지 않아요.', pg.inner_text('#lerr')

def test_login_unconfirmed():
    pg = page('login', setup="window.__mock.users['me@x.com']={password:'goodpass1',confirmed:false};")
    fill_login(pg, 'me@x.com', 'goodpass1')
    assert pg.inner_text('#lerr') == '메일함에서 인증을 먼저 완료해 주세요.', pg.inner_text('#lerr')

def test_login_success_returns():
    pg = page('c-eo', setup=USER)
    click(pg, '#hdrlogin'); assert h(pg) == 'login', h(pg)
    fill_login(pg, 'me@x.com', 'goodpass1'); pg.wait_for_timeout(300)
    assert h(pg) == 'c-eo', h(pg)

def test_login_when_logged_in_redirects():
    pg = page('home', setup=USER); pg.evaluate("__login('me@x.com')"); pg.wait_for_timeout(300)
    pg.evaluate("location.hash='login'"); pg.wait_for_timeout(300)
    assert h(pg) == 'me', h(pg)

def test_login_unconfigured():
    pg = page('login', configured=False)
    assert '이 브라우저에만 저장' in pg.inner_text('#app')
    assert not pg.query_selector('#lem')

def test_header_login_button():
    pg = page('home', setup=USER)
    assert pg.query_selector('#hdrlogin'), 'no header login button'
    pg.evaluate("__login('me@x.com')"); pg.wait_for_timeout(300)
    assert not pg.query_selector('#hdrlogin'), 'button still shown after login'

def fill_signup(pg, name, email, pw, pw2):
    pg.fill('#snm', name); pg.fill('#sem', email); pg.fill('#spw', pw); pg.fill('#spw2', pw2); click(pg, '#sgb')

def test_signup_closed():
    pg = page('signup'); fill_signup(pg, '종완', 'new@x.com', 'goodpass1', 'goodpass1')
    assert pg.inner_text('#serr') == '지금은 가입을 받지 않아요.', pg.inner_text('#serr')

def test_signup_mismatch():
    pg = page('signup', setup="window.__mock.signupOpen=true;"); fill_signup(pg, '종완', 'new@x.com', 'goodpass1', 'goodpass2')
    assert pg.inner_text('#serr') == '두 비밀번호가 달라요.', pg.inner_text('#serr')
    assert not any(l.startswith('signUp') for l in pg.evaluate('__mock.log'))

def test_signup_short():
    pg = page('signup', setup="window.__mock.signupOpen=true;"); fill_signup(pg, '종완', 'new@x.com', 'short12', 'short12')
    assert pg.inner_text('#serr') == '비밀번호는 8자 이상이어야 해요.', pg.inner_text('#serr')
    assert not any(l.startswith('signUp') for l in pg.evaluate('__mock.log'))

def test_signup_ok():
    pg = page('signup', setup="window.__mock.signupOpen=true;"); fill_signup(pg, '종완', 'new@x.com', 'goodpass1', 'goodpass1')
    assert '인증 메일을 보냈어요' in pg.inner_text('#app'), pg.inner_text('#app')[:200]
    assert pg.evaluate("JSON.parse(localStorage.getItem('motionlab')).name") == '종완'

def test_me_logged_out_links():
    pg = page('me')
    assert not pg.query_selector('#acct #lf'), 'login form still inside 내 정보'
    assert pg.query_selector('#acct a[href="#login"]'), 'no login link'
    assert pg.query_selector('#acct a[href="#signup"]'), 'no signup link'

def test_login_back_button_not_stuck():
    pg = page('c-eo', setup=USER)
    click(pg, '#hdrlogin'); fill_login(pg, 'me@x.com', 'goodpass1'); pg.wait_for_timeout(300)
    pg.go_back(); pg.wait_for_timeout(400)
    assert h(pg) != 'login' and h(pg) != 'me', 'back went to ' + h(pg)

def test_signup_existing_email():
    pg = page('signup', setup="window.__mock.signupOpen=true;window.__mock.users['me@x.com']={password:'goodpass1',confirmed:true};")
    fill_signup(pg, '종완', 'me@x.com', 'goodpass1', 'goodpass1')
    assert pg.inner_text('#serr') == '이미 가입된 이메일이에요. 로그인해 주세요.', pg.inner_text('#serr')

def test_ae_rules_eo():
    pg = page('c-eo'); t = pg.inner_text('#ae')
    assert '에펙으로 풀기' in t and 'Position X' in t and '+280' in t, t[:300]
    assert '레이어 이름' in t and ' a' in t, t[:300]
    assert '0.58' not in t, 'answer curve leaked'

def test_ae_rules_btn_fixed():
    pg = page('c-btn'); t = pg.inner_text('#ae')
    assert '90ms' in t and '0.2, 0, 0, 1' in t, t[:400]
    assert '1.56' not in t, 'answer curve leaked'

def test_ae_unsupported():
    pg = page('c-check'); t = pg.inner_text('#ae')
    assert '다음 업데이트' in t, t
    assert not pg.query_selector('#aefile')

import subprocess, json as _json
def fixture(cid, which='answer', rename=None):
    out = os.path.join(TMP, f'{cid}-{which}-{rename or ""}.json'.replace(':','_'))
    args = ['node', os.path.join(os.path.dirname(__file__), 'lottie_fixture.js'), cid, which] + ([rename] if rename else [])
    open(out, 'w').write(subprocess.check_output(args).decode()); return out

def upload(pg, path):
    pg.set_input_files('#aefile', path); pg.wait_for_timeout(700)

def state(pg): return pg.evaluate("JSON.parse(localStorage.getItem('motionlab')||'{}')")

def test_ae_pass_counts_solved():
    pg = page('c-eo'); upload(pg, fixture('eo'))
    st = state(pg)
    assert st.get('solved', {}).get('eo'), st
    assert st.get('ae', {}).get('eo', {}).get('score') == 100, st.get('ae')
    assert '15점' in pg.inner_text('#mechip'), pg.inner_text('#mechip')

def test_ae_not_json():
    pg = page('c-eo'); bad = os.path.join(TMP, 'bad.json'); open(bad, 'w').write('hello')
    upload(pg, bad); assert 'Lottie 파일이 아니에요' in pg.inner_text('#aeerr'), pg.inner_text('#aeerr')

def test_ae_missing_layer():
    pg = page('c-eo'); upload(pg, fixture('eo', 'answer', 'a:b'))
    t = pg.inner_text('#aeerr'); assert '레이어 이름' in t and 'a' in t, t


def tweak(cid, fn_js, name):
    """fixture를 node로 고쳐서 저장. fn_js는 j(Lottie JSON)를 바꾸는 JS 문장."""
    out = os.path.join(TMP, f'{cid}-{name}.json')
    js = ("const E=require('./tests/engine');const {makeLottie}=require('./tests/lottie_fixture');"
          f"const c=E.CH.find(x=>x.id==='{cid}');const j=makeLottie(c,E.ansV(c));{fn_js};process.stdout.write(JSON.stringify(j))")
    open(out, 'w').write(subprocess.check_output(['node', '-e', js], cwd=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))).decode()); return out

def test_ae_curved_path_explained():
    pg = page('c-bounce'); upload(pg, tweak('bounce', "j.layers[0].ks.p.k.forEach(k=>{k.to=[0,-30,0];k.ti=[0,30,0]})", 'curved'))
    t = pg.inner_text('#aeerr'); assert '공간 보간' in t and 'b' in t, t
    assert not state(pg).get('solved', {}).get('bounce'), 'should not be solved'

def test_ae_parent_explained():
    pg = page('c-eo'); upload(pg, tweak('eo', "j.layers[0].parent=9;j.layers.push({ty:3,nm:'Null 1',ind:9,ip:0,op:30,st:0,ks:{}})", 'parent'))
    t = pg.inner_text('#aeerr'); assert '부모' in t, t

def test_ae_precomp_explained():
    pg = page('c-eo'); upload(pg, tweak('eo', "j.assets=[{id:'comp_0',layers:j.layers}];j.layers=[{ty:0,nm:'Pre-comp 1',refId:'comp_0',ip:0,op:30,st:0,ks:{}}]", 'precomp'))
    t = pg.inner_text('#aeerr'); assert '프리컴' in t, t

def test_ae_keep_best():
    pg = page('c-eo'); upload(pg, fixture('eo')); pg.evaluate("document.querySelector('#mc')&&document.querySelector('#mc').click()")
    pg.evaluate("location.hash='c-eo'"); pg.wait_for_timeout(400)
    upload(pg, fixture('eo', 'start'))
    assert state(pg)['ae']['eo']['score'] == 100, state(pg)['ae']

def test_ae_submission_logged():
    pg = page('c-eo', setup=USER); pg.evaluate("__login('me@x.com')"); pg.wait_for_timeout(300)
    pg.evaluate("location.hash='c-eo'"); pg.wait_for_timeout(400)
    upload(pg, fixture('eo'))
    assert any(l.startswith('insert submissions eo') for l in pg.evaluate('__mock.log')), pg.evaluate('__mock.log')

def test_ae_preview_kept_after_close():
    pg = page('c-eo'); upload(pg, fixture('eo'))
    click(pg, '#mc')
    assert pg.is_visible('#aeprevw'), 'preview gone after closing result'
    assert 'eo-answer' in pg.inner_text('#aename'), pg.inner_text('#aename')


def test_home_video_hero():
    pg = page('home')
    assert pg.is_visible('.vhero canvas'), 'no video hero canvas'
    assert '모션핵' in pg.inner_text('.vhero h1'), pg.inner_text('.vhero h1')
    assert pg.evaluate("[...document.querySelectorAll('link[rel=stylesheet]')].some(l=>l.href.includes('cdn.jsdelivr.net/npm/pretendard'))"), 'pretendard not loaded'
    click(pg, '.vhero-cta button.pri'); assert pg.evaluate('location.hash').startswith('#c-'), pg.evaluate('location.hash')


def test_auth_pages_video_side():
    for h, t in (('login', '로그인'), ('signup', '회원가입')):
        pg = page(h)
        assert pg.is_visible('.authv canvas'), h + ' no video side'
        assert pg.is_visible('.authv .card.auth'), h + ' no form card'
        assert t in pg.inner_text('.authv .card.auth h1'), pg.inner_text('.authv .card.auth h1')


def test_learn_lists_ae_lessons():
    pg = page('learn')
    assert pg.locator('.les').count() == 56, pg.locator('.les').count()
    assert pg.locator('a[href="#p-0"]').count() == 1, 'theory path link lost'
    pg.locator('.les').first.click(); pg.wait_for_timeout(300)
    assert h(pg).startswith('l-'), h(pg)

def test_learn_category_filter():
    pg = page('learn')
    names = pg.locator('.lcat button').all_inner_texts(); assert names[0].startswith('전체') and any('키네틱' in n for n in names), names
    click(pg, '.lcat [data-g=type]')
    assert pg.locator('.les:visible').count() == 7, pg.locator('.les:visible').count()
    pg.locator('.les:visible').first.click(); pg.wait_for_timeout(200); pg.go_back(); pg.wait_for_timeout(300)
    assert pg.get_attribute('.lcat [data-g=type]', 'aria-pressed') == 'true', 'filter lost on back'
    click(pg, '.lcat [data-g=all]'); assert pg.locator('.les:visible').count() == 56

def test_every_lesson_opens():
    pg = page('learn')
    for hr in pg.evaluate("[...document.querySelectorAll('.les')].map(a=>a.getAttribute('href').slice(1))"):
        pg.evaluate(f"location.hash='{hr}'"); pg.wait_for_timeout(250)
        assert pg.locator('.step').count() >= 5, hr
        assert pg.locator('.ktab tbody tr').count() >= 1, hr
        assert '{' not in pg.inner_text('.lsteps'), hr + ' raw shortcut marker'
        assert pg.evaluate("(()=>{const c=document.querySelector('#lcv');const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;const s=new Set();for(let i=0;i<d.length;i+=397*4)s.add(d[i]+','+d[i+1]+','+d[i+2]);return s.size})()") > 2, hr + ' blank canvas'

def test_lesson_steps_saved():
    pg = page('l-pop'); click(pg, '.step input'); 
    assert state(pg)['les']['pop'] == [0], state(pg).get('les')
    pg.reload(); pg.wait_for_timeout(400)
    assert pg.evaluate("document.querySelector('.step input').checked"), 'check lost after reload'

def test_lesson_timeline_scrub_and_graph():
    pg = page('l-pop'); click(pg, '.ktab [data-f]')
    a = pg.inner_text('#ltc'); click(pg, '#lnext'); b = pg.inner_text('#ltc')
    assert a != b, (a, b)
    click(pg, '[data-gm=speed]'); assert pg.is_visible('#lgraph path.gl'), 'no speed graph'

def test_lesson_to_challenge():
    pg = page('l-pop'); click(pg, '#lgo'); assert h(pg) == 'c-back', h(pg)
    assert pg.locator('#ae a[href="#l-pop"]').count() == 1, 'no lesson link in ae panel'

def test_learn_mobile_no_overflow():
    for hs in ('learn', 'l-velocity', 'refs', 'vfx', 'edit', 'challenges', 'v-E8DCYeKyJEk', 't-matte'):
        pg = page(hs); pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(300)
        assert pg.evaluate("document.documentElement.scrollWidth") <= 391, hs


def test_video_gallery():
    pg = page('refs')
    assert pg.locator('.vid:not([data-ig])').count() == 15, pg.locator('.vid').count()
    pg.locator('.vid:not([data-ig])').first.click(); pg.wait_for_timeout(300)
    assert h(pg).startswith('v-'), h(pg)
    assert pg.get_attribute('#vf0', 'src').startswith('https://www.youtube-nocookie.com/embed/')

def test_nav_tabs():
    pg = page('home'); assert pg.locator('#nav a:visible').all_inner_texts() == ['홈', '강의', '챌린지', '레퍼런스', '내 정보'], pg.locator('#nav a:visible').all_inner_texts()
    for r in ('challenges', 'battle', 'ranking'):
        pg.evaluate(f"location.hash='{r}'"); pg.wait_for_timeout(120)
        assert pg.inner_text('#nav a.on') == '챌린지', r
        assert pg.locator('.subnav a').count() == 3 and pg.get_attribute('.subnav a[aria-current]', 'href') == '#' + r, r

def test_tabs_easy_to_press():
    for w in (1100, 390):
        pg = page('refs'); pg.set_viewport_size({'width': w, 'height': 844}); pg.wait_for_timeout(150)
        for r in ('refs', 'challenges'):
            pg.evaluate(f"location.hash='{r}'"); pg.wait_for_timeout(150)
            bx = [pg.locator('.subnav a').nth(i).bounding_box() for i in range(3)]
            assert all(b['height'] >= 48 and b['width'] >= 100 for b in bx), (w, bx)
            bg = pg.evaluate("[...document.querySelectorAll('.subnav a')].map(a=>getComputedStyle(a).backgroundColor)"); assert bg[0] != bg[1], bg
        assert all(b['height'] >= 42 for b in [pg.locator('#nav a').nth(i).bounding_box() for i in range(5)])

def test_mobile_active_tab_visible():
    pg = page('home'); pg.set_viewport_size({'width': 390, 'height': 844}); pg.evaluate("location.hash='me'"); pg.wait_for_timeout(300)
    n, a = pg.locator('#nav').bounding_box(), pg.locator('#nav a.on').bounding_box()
    assert a['x'] >= n['x'] - 1 and a['x'] + a['width'] <= n['x'] + n['width'] + 1, (n, a)

def film_page(hash):
    """뮤비 두 편(하나는 분석 있음)이 들어 있고 '겹치기'가 VFX로 분류된 가짜 사이트"""
    path = os.path.join(TMP, 'film.html'); build_mock_page(path, True); t = open(path, encoding='utf-8').read()
    assert "tag:'겹치기'," in t; t = t.replace("tag:'겹치기',", "tag:'겹치기',f:'vfx',", 1)
    rows = [{'youtube_id': 'E8DCYeKyJEk', 'title': 'A', 'creator': 'a', 'seconds': 54, 'kind': '뮤직비디오'}, {'youtube_id': 'aaaaaaaaaaa', 'title': 'B', 'creator': 'b', 'seconds': 30, 'kind': '광고'},
            {'youtube_id': 'P1dXp9oCNtk', 'title': 'C', 'creator': 'c', 'seconds': 38, 'kind': '모션그래픽'}]
    t = t.replace('<script>', '<script>window.__rows={video_refs:' + json.dumps(rows) + '}</script><script>', 1); open(path, 'w', encoding='utf-8').write(t)
    pg = _browser.new_page(viewport={'width': 1100, 'height': 900}); pg.set_default_timeout(4000); pg.on('pageerror', lambda e: ERRORS.append(str(e)))
    pg.route('**/*', lambda r: r.abort() if r.request.url.startswith('http') else r.continue_()); pg.goto('file://' + path + '#' + hash); pg.wait_for_timeout(400); return pg

def titles(pg): return pg.locator('.vid:not([data-ig]) b').all_inner_texts()

def test_reference_fields():
    pg = film_page('refs'); assert titles(pg) == ['C'], titles(pg)
    assert pg.locator('.subnav a').all_inner_texts() == ['모션그래픽', 'VFX', '편집']
    pg.click('.subnav a[href="#vfx"]'); pg.wait_for_timeout(200); assert titles(pg) == ['A'] and pg.locator('.tec').count() == 5, titles(pg)
    assert pg.inner_text('#nav a.on') == '레퍼런스'
    pg.click('.subnav a[href="#edit"]'); pg.wait_for_timeout(200); assert titles(pg) == ['A', 'B'], titles(pg)
    pg.locator('#vf button', has_text='광고').click(); assert titles(pg) == ['B']
    pg.evaluate("location.hash='t-occlusion'"); pg.wait_for_timeout(200); assert pg.get_attribute('.tpg > a', 'href') == '#vfx' and 'VFX' in pg.inner_text('.thero')

def test_empty_fields_and_old_link():
    pg = page('edit'); assert pg.is_visible('.empty') and pg.locator('.vid').count() == 0
    pg = page('films'); assert h(pg) == 'edit', h(pg)
    pg.evaluate("__login('qorwhddhks28@gmail.com')"); pg.wait_for_timeout(500); click(pg, '#vadd'); assert pg.input_value('#v_kind') == '뮤직비디오'

FINDS = [{'id': 1, 'url': 'https://www.youtube.com/watch?v=aaaaaaaaaa1', 'youtube_id': 'aaaaaaaaaa1', 'title': '<img src=x onerror=window.__xss=1>한국 모션', 'channel': 'A', 'country': 'KR', 'field': 'motion', 'status': 'new', 'memo': '', 'views': 12000, 'seconds': 40, 'published_at': '2026-12-01T00:00:00Z'},
         {'id': 2, 'url': 'https://www.youtube.com/watch?v=aaaaaaaaaa2', 'youtube_id': 'aaaaaaaaaa2', 'title': '일본 VFX', 'channel': 'B', 'country': 'JP', 'field': 'vfx', 'status': 'new', 'memo': '', 'views': 900, 'seconds': 90, 'published_at': '2026-11-01T00:00:00Z'},
         {'id': 3, 'url': 'https://www.youtube.com/watch?v=aaaaaaaaaa3', 'youtube_id': 'aaaaaaaaaa3', 'title': '담아 둔 것', 'channel': 'C', 'country': 'US', 'field': 'edit', 'status': 'picked', 'memo': '', 'views': 5, 'seconds': 30, 'published_at': None}]

def admin_page():
    pg = page('home'); pg.evaluate("r=>{__mock.rows.video_finds=r}", FINDS); pg.evaluate("__login('qorwhddhks28@gmail.com')"); pg.wait_for_timeout(500)
    click(pg, '#nav a[data-r="admin"]'); pg.wait_for_timeout(300); return pg

def test_admin_hidden_from_others():
    pg = page('admin'); assert pg.locator('.fnd').count() == 0 and not pg.is_visible('#nav a[data-r="admin"]')
    pg.evaluate("__login('someone@example.com')"); pg.wait_for_timeout(500); pg.evaluate("location.hash='admin'"); pg.wait_for_timeout(200)
    assert not pg.is_visible('#nav a[data-r="admin"]') and pg.locator('.fnd').count() == 0 and pg.locator('#fgo').count() == 0

def test_admin_pick_and_skip():
    pg = admin_page(); assert pg.locator('.fnd').count() == 2, pg.locator('.fnd').count()
    assert not pg.evaluate('window.__xss'), 'title not escaped'
    pg.locator('#fc button', has_text='일본').click(); assert pg.locator('.fnd').count() == 1 and '일본 VFX' in pg.inner_text('.fnd')
    pg.locator('#fc button', has_text='전체').click(); pg.locator('.fnd', has_text='한국 모션').locator('[data-act="picked"]').click(); pg.wait_for_timeout(150)
    assert pg.locator('.fnd').count() == 1 and pg.evaluate("__mock.rows.video_finds[0].status") == 'picked'
    pg.locator('.fnd [data-act="skipped"]').click(); pg.wait_for_timeout(150); assert pg.is_visible('.empty')
    pg.locator('#ft button', has_text='담은 영상').click(); assert pg.locator('.fnd').count() == 2
    pg.locator('.fnd [data-act="new"]').first.click(); pg.wait_for_timeout(150); assert pg.locator('.fnd').count() == 1

def test_admin_paste_links():
    pg = admin_page(); pg.locator('#ft button', has_text='링크로 담기').click()
    pg.fill('#flk', 'https://youtu.be/bbbbbbbbbbb?si=x 1:20 회전 전환\nhttps://www.instagram.com/zzoon.motion/reel/Dfb9xcuqqPP/?igsh=1\nhello'); pg.locator('#flf button', has_text='VFX').click(); click(pg, '#fadd'); pg.wait_for_timeout(300)
    r = pg.evaluate("__mock.rows.video_finds.slice(3)"); assert [x['url'] for x in r] == ['https://www.youtube.com/watch?v=bbbbbbbbbbb', 'https://www.instagram.com/p/Dfb9xcuqqPP/'], r
    assert all(x['field'] == 'vfx' and x['status'] == 'picked' for x in r) and r[0]['memo'] == '1:20 회전 전환', r
    assert pg.input_value('#flk').strip() == 'hello', 'unreadable line should stay'

def test_admin_run_messages():
    pg = admin_page(); pg.evaluate("__mock.invoke={data:null,error:{context:{json:async()=>({error:'no_key'})}}}"); click(pg, '#fgo'); pg.wait_for_timeout(200); assert 'API 키' in pg.inner_text('#fmsg'), pg.inner_text('#fmsg')
    pg.evaluate("__mock.invoke={data:{added:7,errors:[]},error:null}"); click(pg, '#fgo'); pg.wait_for_timeout(300); assert '7' in pg.inner_text('#fmsg'), pg.inner_text('#fmsg')

def test_no_leftover_slogans():
    pg = page('home')
    bad = ['움직임을 보는 눈', '나님의', '오늘부터 쌓아요', '반가워요', '등장를', '한 프레임씩 봐요', '손맛']
    for r in ('home', 'learn', 'challenges', 'battle', 'refs', 'vfx', 'edit', 'me', 'login', 'signup'):
        pg.evaluate(f"location.hash='{r}'"); pg.wait_for_timeout(150); t = pg.inner_text('body')
        for b in bad: assert b not in t, (r, b)

def test_technique_cards():
    pg = page('refs'); assert pg.locator('.pat').count() == 0 and pg.locator('.tk').count() == 0, 'old dictionary left'
    assert pg.locator('.tec').count() == 19, pg.locator('.tec').count()
    pg.locator('.tec canvas').first.scroll_into_view_if_needed(); g = "document.querySelector('.tec canvas').toDataURL()"
    seen = set()
    for _ in range(10): seen.add(pg.evaluate(g)); pg.wait_for_timeout(200)
    assert len(seen) > 1, 'demo is still'

def test_every_technique_opens():
    pg = page('refs')
    for hr in pg.evaluate("[...document.querySelectorAll('.tec')].map(a=>a.getAttribute('href').slice(1))"):
        pg.evaluate(f"location.hash='{hr}'"); pg.wait_for_timeout(120)
        assert pg.locator('.tpg ol li').count() >= 4 and pg.locator('.tpg .vid').count() >= 1, hr
        assert '{' not in pg.inner_text('#app'), hr
    pg.locator('.tpg .vid').first.click(); pg.wait_for_timeout(300); assert h(pg).startswith('v-') and pg.locator('.vsc.on').count() == 1, h(pg)
    pg.locator('.vsc.on a[href^="#t-"]').first.click(); pg.wait_for_timeout(200); assert h(pg).startswith('t-'), h(pg)

def test_video_lists_techniques():
    pg = page('v-E8DCYeKyJEk'); assert pg.locator('.vtec a').count() >= 4
    b = pg.locator('.vleft').bounding_box(); assert b['height'] < 900 - 88, ('left column taller than the screen', b)
    pg.locator('.vtec a').first.click(); pg.wait_for_timeout(200); assert h(pg).startswith('t-'), h(pg)

def test_unknown_technique_route():
    pg = page('t-nope'); assert h(pg) == 'refs', h(pg)

def test_every_breakdown_opens():
    pg = page('refs')
    for hr in pg.evaluate("[...document.querySelectorAll('.vid')].map(a=>a.getAttribute('href').slice(1))"):
        pg.evaluate(f"location.hash='{hr}'"); pg.wait_for_timeout(120)
        n = pg.locator('.vsc').count(); assert n >= (4 if pg.locator('#vf0').count() else 2), (hr, n)
        assert pg.locator('.vsc ol li').count() >= n * 3, hr
        assert '{' not in pg.inner_text('#app'), hr

def test_instagram_references():
    pg = page('vfx'); assert pg.locator('.vid[data-ig]').count() == 3 and pg.locator('.tec').count() == 4, pg.locator('.vid').count()
    assert not pg.is_visible('.empty') and 'Zeus' in pg.inner_text('#vl')
    assert pg.evaluate("[...document.querySelectorAll('.vid canvas')].every(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;return c.width>100&&new Set(d).size>20})"), 'blank card'
    pg.locator('.vid[data-ig]').first.click(); pg.wait_for_timeout(250)
    assert 'instagram.com/p/DgUxVGLGMeQ/embed' in pg.get_attribute('.vplay iframe', 'src'); assert pg.locator('.vsc').count() >= 2 and pg.locator('[data-t]').count() == 0
    assert pg.get_attribute('.vbtn', 'href') == 'https://www.instagram.com/p/DgUxVGLGMeQ/' and '1번 영상' in pg.inner_text('.vsc >> nth=0')
    pg.go_back(); pg.wait_for_timeout(250); assert h(pg) == 'vfx'
    pg = page('refs'); assert pg.locator('.vid[data-ig]').count() == 8
    pg.locator('#vf button', has_text='하프톤').click(); assert pg.locator('.vid[data-ig]').count() >= 1
    pg = page('t-bolt'); assert pg.get_attribute('.tpg > a', 'href') == '#vfx' and pg.locator('#tuse .vid').count() >= 1
    pg.set_viewport_size({'width': 390, 'height': 844})
    for r in ('vfx', 'refs', 'v-DgUxVGLGMeQ', 't-bolt'):
        pg.evaluate(f"location.hash='{r}'"); pg.wait_for_timeout(200); assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), r

def test_instagram_real_covers():
    pg = page('vfx'); f = pg.locator('.vid[data-ig] iframe'); assert f.count() == 3, f.count()
    assert f.first.get_attribute('src') == 'https://www.instagram.com/p/DgUxVGLGMeQ/embed/' and f.first.get_attribute('loading') == 'lazy'
    assert f.first.evaluate("e=>getComputedStyle(e).pointerEvents") == 'none' and f.first.get_attribute('tabindex') == '-1'
    for w in (1100, 390):
        pg.set_viewport_size({'width': w, 'height': 844}); pg.wait_for_timeout(250)
        a = pg.evaluate("[...document.querySelectorAll('.vid[data-ig]')].map(v=>{const c=v.querySelector('.vt').getBoundingClientRect(),i=v.querySelector('iframe').getBoundingClientRect(),k=i.width/400;return [i.width-c.width,(i.top+54*k)-c.top,c.height/k]})")
        for dw, gap, hh in a: assert abs(dw) < 1.5 and gap < 1 and hh > 220, (w, a)
        assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), w
    pg = page('refs'); assert pg.locator('.vid[data-ig] iframe').count() == 8
    pg.locator('.vid[data-ig]').first.click(); pg.wait_for_timeout(250); assert h(pg).startswith('v-Dfb9'), h(pg)

def test_breakdown_time_jump():
    pg = page('v-E8DCYeKyJEk'); pg.locator('.vsc [data-t]').nth(1).click(); pg.wait_for_timeout(100)
    t = pg.locator('.vsc [data-t]').nth(1).get_attribute('data-t'); assert f'start={t}&' in pg.get_attribute('#vf0', 'src'), pg.get_attribute('#vf0', 'src')
    pg.evaluate("location.hash='refs'"); pg.wait_for_timeout(200); assert pg.locator('iframe:not([data-ar])').count() == 0, 'still playing'

def test_technique_filter():
    pg = page('refs'); n = pg.locator('.vid').count()
    pg.locator('#vf button', has_text='겹치기').click(); pg.wait_for_timeout(150); m = pg.locator('.vid').count(); assert 0 < m < n, (m, n)
    pg.locator('.vid').first.click(); pg.wait_for_timeout(200); pg.go_back(); pg.wait_for_timeout(300); assert pg.locator('.vid').count() == m, 'filter lost'

def test_mobile_video_stays():
    pg = page('v-SP2ygyxTPp4')
    pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(100)
    pg.locator('[data-j]').nth(3).click()
    pg.wait_for_function("(y=>y>=0&&y<innerHeight)(document.querySelector('#vs3').getBoundingClientRect().top)&&window.__y===scrollY||(window.__y=scrollY,false)", polling=200, timeout=15000)
    v, c = pg.locator('.vplay').bounding_box(), pg.locator('#vs3').bounding_box()
    assert v['y'] >= 0 and v['y'] + v['height'] <= c['y'] < 844, (v, c)

def test_unknown_video_route():
    pg = page('v-xxxxxxxxxxx'); assert h(pg) == 'refs', h(pg)

def test_lesson_shows_videos():
    pg = page('l-tiles'); assert pg.locator('.vid').count() >= 1
    pg.locator('.vid').first.click(); pg.wait_for_timeout(200); assert h(pg).startswith('v-'), h(pg)

def test_video_admin_only():
    pg = page('refs'); assert pg.locator('#vadd').count() == 0, 'add button shown when logged out'
    pg.evaluate("__login('qorwhddhks28@gmail.com')"); pg.wait_for_timeout(500)
    click(pg, '#vadd'); pg.fill('#v_url', 'https://example.com/x'); pg.fill('#v_title', 'x'); pg.fill('#v_creator', 'y'); click(pg, '#vform button.pri')
    assert pg.is_visible('#verr'), 'bad link accepted'
    pg.fill('#v_url', 'https://youtu.be/gD4cLR-5tXg?si=abc'); click(pg, '#vform button.pri')
    assert any('insert video_refs' in x for x in pg.evaluate('__mock.log')), pg.evaluate('__mock.log')

TESTS = [v for k, v in list(globals().items()) if k.startswith('test_')]

if __name__ == '__main__':
    only = sys.argv[1:]
    with sync_playwright() as p:
        _browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        failed = 0
        for t in TESTS:
            if only and t.__name__ not in only: continue
            for c in list(_browser.contexts): c.close()
            ERRORS.clear()
            try:
                t()
                if ERRORS: raise AssertionError('page errors: ' + '; '.join(ERRORS))
                print('PASS', t.__name__)
            except Exception as e:
                failed += 1; print('FAIL', t.__name__, '-', e)
        n = len([t for t in TESTS if not only or t.__name__ in only])
        print(f'{n - failed}/{n} passed'); _browser.close()
        sys.exit(1 if failed else 0)
