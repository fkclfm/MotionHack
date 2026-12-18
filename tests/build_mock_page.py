"""index.html에서 Supabase CDN과 config.js를 목으로 바꾼 테스트 페이지를 만든다."""
import pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
CDN = '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js"></script>'
CFG = '<script src="config.js"></script>'

def build_mock_page(out_path, configured=True):
    html = (ROOT / 'index.html').read_text()
    assert CDN in html and CFG in html, 'index.html의 스크립트 태그가 바뀌었어요'
    mock = (ROOT / 'tests' / 'mock_supabase.js').read_text()
    html = html.replace(CDN, '<script>' + mock + '</script>')
    cfg = "<script>window.MH_CONFIG={url:'https://test.supabase.co',key:'test'}</script>" if configured else ''
    html = html.replace(CFG, cfg)
    pathlib.Path(out_path).write_text(html)
