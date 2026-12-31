"""The pages under the security headers they are published with (dist/_headers), which the preview server does not send:
nothing the site itself does is refused, and a script or picture from elsewhere is.

usage: npm run build, then: python tests/e2e/csp_check.py   (needs Playwright and Google Chrome; runs its own server)
"""
import functools
import http.server
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

DIST = Path(__file__).resolve().parents[2] / "dist"
failures = 0


def say(ok, what):
    global failures
    failures += not ok
    print(("ok   " if ok else "FAIL ") + what, flush=True)


def headers_for_all():
    out, inside = [], False
    for line in (DIST / "_headers").read_text(encoding="utf-8").splitlines():
        if line and not line[0].isspace() and not line.startswith("#"):
            inside = line.strip() == "/*"
        elif inside and line.strip() and not line.strip().startswith("#"):
            name, value = line.strip().split(":", 1)
            out.append((name, value.strip()))
    return out


class Handler(http.server.SimpleHTTPRequestHandler):
    extra = []

    def translate_path(self, path):
        file = Path(super().translate_path(path))
        # a page's address has no .html, as on Cloudflare (/books is books.html, not the books/ folder)
        page = file.with_name(file.name + ".html")
        return str(page if page.is_file() else file)

    def end_headers(self):
        for name, value in self.extra:
            self.send_header(name, value)
        super().end_headers()

    def log_message(self, *args):
        pass


Handler.extra = headers_for_all()
Handler.extensions_map = {**Handler.extensions_map, ".js": "text/javascript", ".webmanifest": "application/manifest+json"}
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Handler, directory=str(DIST)))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_address[1]}/"

WATCH = "window.__refused = []; addEventListener('securitypolicyviolation', (e) => __refused.push(e.effectiveDirective + ' ' + e.blockedURI))"
say(any(name == "Content-Security-Policy" and "'sha256-" in value for name, value in Handler.extra), "the policy names the inline scripts")
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome", headless=True)
    context = browser.new_context(viewport={"width": 1366, "height": 850})
    context.add_init_script(WATCH)
    for path in ["", "books", "genres", "faq", "reading", "start", "privacy", "book-pride-and-prejudice",
                 "read?book=dracula", "404?lost=heap", "404?lost=machine", "404?lost=popup", "404?lost=worm"]:
        page = context.new_page()
        page.goto(base + path, wait_until="load")
        page.keyboard.press("Escape")
        page.wait_for_timeout(5000 if path.startswith("read?") else 2000)
        refused = page.evaluate("window.__refused")
        refused += [r for frame in page.frames[1:] for r in (frame.evaluate("window.__refused || []") if not frame.is_detached() else [])]
        say(not refused, f"/{path}: nothing refused {sorted(set(refused))[:4]}")
        say(page.locator("main").count() == 1, f"/{path}: it is the site's own page")
        if path == "":
            say(page.evaluate("document.documentElement.classList.contains('js') && !!window.bookshelfReady"), "the scripts run")
            # what an injection would try
            page.evaluate("""() => { const s = document.createElement('script'); s.textContent = 'window.__ran = 1'; document.body.append(s);
              document.body.insertAdjacentHTML('beforeend', '<img src="x" onerror="window.__ran = 2"><img src="https://example.invalid/beacon.png">'); }""")
            page.wait_for_timeout(800)
            say(page.evaluate("window.__ran === undefined"), "an injected script does not run")
            say(any(r.startswith("img-src") for r in page.evaluate("window.__refused")), "a picture from elsewhere is not fetched")
        page.close()
    browser.close()
server.shutdown()
print(f"failures: {failures}")
sys.exit(1 if failures else 0)
