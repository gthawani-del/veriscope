"""Optional QA: python -m pip install playwright, then set CHROME_BIN to local Chromium."""
import os, threading, http.server, functools, pathlib
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(root)))
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN'), args=['--disable-gpu'])
    for width in [320, 390, 768, 1366]:
        p = browser.new_page(has_touch=width<740, viewport={'width':width, 'height':844})
        p.set_default_timeout(3000)
        errors = []
        p.on('pageerror', lambda error: errors.append(str(error)))
        p.goto(f'http://127.0.0.1:{server.server_port}')
        p.click('#sources')
        p.wait_for_selector('.card')
        assert p.locator('.card').count() == 10
        assert p.locator('.domain').first.inner_text() == 'gleif.org'
        p.click('#theme')
        assert p.locator('html').get_attribute('data-theme') == 'dark'
        p.reload()
        p.wait_for_selector('.card')
        assert p.locator('html').get_attribute('data-theme') == 'dark'
        p.click('#theme')
        for selector in ['.save','.details','#download','#cat','#region']:
            box = p.locator(selector).first.bounding_box()
            assert min(box['width'],box['height']) >= 44, (width,selector,box)
        assert p.evaluate('document.documentElement.scrollWidth') == width
        p.fill('#query','zzzz-no-match')
        assert p.locator('.empty').is_visible()
        if width<740:
            p.tap('#reset')
        else:
            p.click('#reset')
        assert p.locator('.card').count() == 10
        p.select_option('#region','India')
        p.fill('#query','India')
        p.locator('.save').press('Enter')
        assert p.locator('.save:focus').count() == 1
        p.get_by_role('button', name='View source', exact=False).click()
        assert p.get_by_role('dialog',name='Open Government Data India').is_visible()
        p.keyboard.press('Escape')
        assert p.locator('.details:focus').count() == 1
        p.click('#tabs button:nth-child(3)')
        assert p.locator('#tabs [aria-current]').count() == 1
        p.go_back()
        assert p.input_value('#region') == 'India' and p.input_value('#query') == 'India'
        p.reload()
        p.wait_for_selector('.card')
        assert p.input_value('#region') == 'India' and p.input_value('#query') == 'India'
        with p.expect_download() as dl:
            p.click('#download')
        assert 'Open Government Data India' in dl.value.path().read_text()
        p.click('#reset')
        assert p.locator('.card').count() == 10
        p.click('#tabs button:nth-child(3)')
        p.locator('.save').press('Enter')
        assert p.evaluate("document.activeElement.tagName") != 'BODY'
        p.click('#tabs button:last-child')
        for i in range(2):
            p.locator('#lab form input').nth(i).set_input_files(dict(name='file.json',mimeType='application/json',buffer=('{"status":"%s"}'%['Pending','Published'][i]).encode()))
        p.click('#lab form button')
        p.wait_for_function('document.querySelector("pre").textContent.includes("Published")')
        assert p.evaluate('document.documentElement.scrollWidth') == width
        assert not errors, errors
        p.close()
        print(width,'passed')
    browser.close()
server.shutdown()
