"""Run with CHROME_BIN and Python Playwright. Executes four public company lookups."""
import json, os, subprocess, time, urllib.request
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
    cases={
      'Tata Motors':('335800ZFUZ3FBKQASV25','83,855','Historical SEC Form 25','Mumbai'),
      'HDFC Bank':('335800ZQ6I4E2JXENC50','2,327,345.3','20-F','Mumbai'),
      'Microsoft':('INR2EJN1ERAN0W5ZP974','331,839','10-K','Tumwater'),
      'Reliance Industries':('5493003UOETFYRONLG31','11,75,919','33,000','Jamnagar')
    }
    for name,(lei,amount,form,city) in cases.items():
        p.fill('#term',name)
        with p.expect_response('**/api/investigate',timeout=25000) as response:
            p.click('#run')
        assert response.value.ok, response.value.status
        data=response.value.json()['results']
        print(name,[(k,v['mode'],len(v['rows'])) for k,v in data.items()],flush=True)
        if os.getenv('CAPTURE'):
            Path('/tmp/'+name.split()[0]+'.json').write_text(json.dumps(data,ensure_ascii=False))
        p.wait_for_selector('#findings details')
        assert data['corporate']['rows'][0]['matched']
        assert all(name.lower() in row['title'].lower() for row in data['research']['rows'])
        if name=='Microsoft':
            assert [r['title'] for r in data['geospatial']['rows']]==['Tumwater, WA, US','Redmond, WA, US']
        for w in [1366,390,320,768]:
            p.set_viewport_size({'width':w,'height':900})
            for k,check in [('corporate',lei),('financial',amount),('government',form),('research',name),('geospatial',city)]:
                p.click('[data-module="'+k+'"]')
                assert check.lower() in p.inner_text('#findings').lower(), (name,k,p.inner_text('#findings'))
                assert p.locator('#findings details').count()==len(data[k]['rows'])>0
                assert p.evaluate('document.documentElement.scrollWidth')==w,(k,w)
                if os.getenv('CAPTURE') and w in [1366,390]:
                    p.evaluate('window.scrollTo(0,0)')
                    p.screenshot(path=f'/tmp/{name.split()[0]}-{w}-{k}.png',full_page=True)
        assert not errors,errors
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
