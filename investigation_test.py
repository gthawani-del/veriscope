"""Run with CHROME_BIN and Python Playwright. Executes one live public company lookup."""
import os, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright
from pathlib import Path
base='http://127.0.0.1:3041'
proc=subprocess.Popen(['node','serve.mjs'],cwd=Path(__file__).parent,env=dict(os.environ,PORT='3041'))
try:
 for _ in range(50):
    try:
        urllib.request.urlopen(base).close()
        break
    except OSError: time.sleep(.1)
 with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN'),args=['--disable-gpu'])
    p=b.new_page(viewport={'width':1366,'height':900})
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.set_default_timeout(3000)
    p.goto(base)
    p.click('#investigate')
    p.fill('#term','Reliance Industries')
    with p.expect_response('**/api/investigate',timeout=25000) as response:
        p.click('#run')
    data=response.value.json()['results']
    print([(k,v['mode'],len(v['rows'])) for k,v in data.items()])
    p.wait_for_selector('#findings details')
    assert not errors,errors
    for w in [1366,390,320,768]:
        p.set_viewport_size({'width':w,'height':900})
        for k,check in [('corporate','5493003UOETFYRONLG31'),('financial','11,75,919'),('government','33,000'),('research','10.'),('geospatial','19.07283')]:
            p.click('[data-module="'+k+'"]')
            assert check in p.inner_text('#findings'), (k,p.inner_text('#findings'))
            assert p.evaluate('document.documentElement.scrollWidth')==w,(k,w)
            p.evaluate('window.scrollTo(0,0)')
            if os.getenv('CAPTURE'):p.screenshot(path=f'/tmp/phase{w}{k}.png')
    p.click('#sources')
    p.go_back()
    assert p.input_value('#term')=='Reliance Industries'
    p.fill('#term','https://example.org')
    p.click('#run')
    p.wait_for_selector('#lookupStatus:text("Enter a company")')
    assert not errors,errors
    b.close()
finally:
 proc.terminate()
 proc.wait()
