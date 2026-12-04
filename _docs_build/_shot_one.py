import json, re, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(r"D:\CURSOVOY\_docs_build\screens")
req = urllib.request.Request(
    "http://127.0.0.1:8787/api/login",
    data=json.dumps({"login": "cook", "password": "Horn123!"}).encode(),
    headers={"Content-Type": "application/json"},
)
tok = json.loads(urllib.request.urlopen(req, timeout=15).read())["token"]
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", headless=True)
    page = b.new_page(viewport={"width": 1440, "height": 900})
    page.goto("http://localhost:5173/login", wait_until="networkidle")
    page.evaluate("(t) => sessionStorage.setItem('myaso-token', t)", tok)
    page.goto("http://localhost:5173/cabinet", wait_until="networkidle")
    page.wait_for_timeout(600)
    page.get_by_role("button", name=re.compile(r"^Склад")).first.click()
    page.wait_for_timeout(500)
    page.screenshot(path=str(OUT / "15b-cook-stock.png"))
    b.close()
print("ok")
