"""Local backoffice smoke. Run against an explicitly started test instance."""
import os
from playwright.sync_api import sync_playwright
origin=os.environ.get('VERISCOPE_TEST_ORIGIN','http://127.0.0.1:3043')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('CHROME_BIN'),args=['--no-sandbox','--disable-gpu'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':900})
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(origin+'/sources-phase2.html')
  page.wait_for_selector('[data-id="natural-earth"]')
  assert page.locator('.source-card').count()==18
  page.locator('[data-id="natural-earth"]').click()
  page.locator('#source-query').fill('India')
  page.locator('#run-source').click()
  page.wait_for_function("document.querySelector('#result-status').textContent.includes('1 records')")
  assert 'India' in page.locator('#source-results').inner_text()
  page.locator('.local-toggle input').uncheck()
  assert page.locator('#source-search').is_hidden()
  page.reload()
  page.wait_for_selector('[data-id="natural-earth"]')
  page.locator('[data-id="natural-earth"]').click()
  assert page.locator('.local-toggle input').is_checked()==False
  assert page.locator('#source-search').is_hidden()
  page.locator('#reset-prefs').click()
  assert page.locator('#source-search').is_visible()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  assert not errors,errors
  page.close()
 browser.close()
 print('PASS: 18-source registry, India snapshot, browser-local disable persists, reset, mobile and desktop layout; no page errors.')
