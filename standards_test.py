"""Run with Python Playwright and CHROME_BIN. Targeted checks, not a full WCAG audit."""
import functools
import http.server
import os
from pathlib import Path
import re
import threading

from playwright.sync_api import sync_playwright


def luminance(rgb):
    values = [int(n)/255 for n in re.findall(r'\d+', rgb)[:3]]
    linear = [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in values]
    return sum(a*b for a,b in zip(linear, (.2126,.7152,.0722)))


def check_contrast(page):
    for selector in ('#query','#cat','#region'):
        border, fill = page.locator(selector).evaluate("""e => {
            const box = getComputedStyle(e).borderTopWidth === '0px' ? e.parentElement : e
            let bg = e
            while (getComputedStyle(bg).backgroundColor === 'rgba(0, 0, 0, 0)') bg = bg.parentElement
            return [getComputedStyle(box).borderTopColor, getComputedStyle(bg).backgroundColor]
        }""")
        a,b = sorted(map(luminance, (border,fill)))
        ratio = (b+.05)/(a+.05)
        assert ratio >= 3, (selector, border, fill, ratio)


def check_layout(page, width, mode):
    assert page.evaluate('document.documentElement.scrollWidth') <= width, (width,mode,'overflow')
    brand, export = [page.locator(s).first.bounding_box() for s in ('header strong','#download')]
    assert (brand['x']+brand['width'] <= export['x'] or
            brand['y']+brand['height'] <= export['y']), (width,mode,brand,export)
    for button in page.locator('#tabs button').all():
        assert button.evaluate('e => e.scrollHeight <= e.clientHeight+1'), (width,mode,button.inner_text())


def test(browser, url, width):
    page = browser.new_page(viewport={'width':width, 'height':844}, color_scheme='light')
    page.set_default_timeout(4000)
    page.goto(url)
    page.click('#sources')
    page.wait_for_selector('.card')
    check_layout(page,width,'normal')
    check_contrast(page)
    page.focus('#query')
    page.keyboard.press('Tab')
    assert page.locator('#cat:focus-visible').count() == 1
    assert page.locator('#cat').evaluate("""e => [e,e.parentElement].some(el =>
        parseFloat(getComputedStyle(el).outlineWidth) > 0)""")
    page.click('#theme')
    page.reload()
    page.wait_for_selector('html[data-theme=dark] .card')
    check_contrast(page)
    spacing = page.add_style_tag(content="""
        * { line-height:1.5!important; letter-spacing:.12em!important; word-spacing:.16em!important }
        p { margin-bottom:2em!important }
    """)
    check_layout(page,width,'spacing')
    spacing.evaluate('el => el.remove()')
    # Freeze original values before scaling to avoid compounding inherited sizes.
    page.evaluate("""Array.from(document.querySelectorAll('body *'),
        e => [e, parseFloat(getComputedStyle(e).fontSize)])
        .forEach(([e,n]) => e.style.fontSize = 2*n+'px')""")
    check_layout(page,width,'200% text')
    page.close()
    print(width,'passed')


handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=Path(__file__).resolve().parent)
with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN'), args=['--disable-gpu'])
    for width in (320,390,768,1366):
        test(browser, f'http://127.0.0.1:{server.server_port}', width)
    browser.close()
    server.shutdown()
