"""Actual offline map/graph browser smoke; needs Playwright and Chromium."""
import pathlib,threading,os,json
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw): super().__init__(*a,directory=root,**kw)
    def log_message(self,*args): pass
with ThreadingHTTPServer(("127.0.0.1",0),QuietHandler) as server:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{server.server_port}"
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("CHROME_BIN"),args=["--no-sandbox","--disable-gpu"])
        page=browser.new_page(viewport={"width":1280,"height":1000})
        errors=[]; external=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("request",lambda r:external.append(r.url) if not r.url.startswith(origin) else None)
        page.goto(origin+"/tools-phase2.html")
        page.locator("#map-input").fill('[{"name":"Mumbai","lat":19.076,"lon":72.8777}]')
        page.locator("#map-run").click()
        page.wait_for_function("document.querySelector('#map-status').textContent.includes('1 coordinate')")
        assert page.locator("#map svg path").count()>=128
        page.locator("#graph-input").fill('{"nodes":[{"id":"a","label":"Org A"},{"id":"b","label":"Org B"}],"edges":[{"source":"a","target":"b","label":"example"}]}')
        page.locator("#graph-run").click()
        assert "2 nodes, 1 edge" in page.locator("#graph-status").inner_text()
        assert page.locator("#graph canvas").count()>=1
        page.locator("#tesseract-input").fill(json.dumps({"tool":"tesseract","mode":"local-cli","inputSha256":"a"*64,"result":{"text":"VERISCOPE 2026"}}))
        page.locator("#tesseract-run").click()
        assert "VERISCOPE 2026" in page.locator("#tesseract-output").inner_text()
        page.evaluate("localStorage.setItem('veriscope.phase2.disabled',JSON.stringify(['leaflet','cytoscape','tesseract','duckdb']))")
        page.reload()
        for id in ["map-run","graph-run","tesseract-run","duckdb-run"]:
            assert page.locator("#"+id).is_disabled()
        assert not errors,errors
        assert not external,external
        print("PASS: Leaflet actual 127 land shapes + coordinate; Cytoscape canvas 2 nodes and 1 edge; CLI result rendered; four disabled controls, no external requests or page errors.")
        browser.close()
