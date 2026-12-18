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

TESTS = [v for k, v in list(globals().items()) if k.startswith('test_')]

if __name__ == '__main__':
    only = sys.argv[1:]
    with sync_playwright() as p:
        _browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        failed = 0
        for t in TESTS:
            if only and t.__name__ not in only: continue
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
