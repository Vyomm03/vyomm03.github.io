"""Run from the project root with Python Playwright and Chromium installed."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser, base):
    errors = []
    page = browser.new_page(color_scheme="dark", reduced_motion="reduce")
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://**", lambda route: route.abort())
    root = page.locator("html")
    for path in [Path("index.html"), *Path(".").glob("*/*.html")]:
        page.goto(base + path.as_posix())
        expect(root).to_have_attribute("data-theme", "dark")
        page.click("#themeToggle")
        page.reload()
        expect(root).to_have_attribute("data-theme", "light")
        page.select_option("#themePreference", "system")
        expect(root).to_have_attribute("data-theme", "dark")
        page.emulate_media(color_scheme="light")
        expect(root).to_have_attribute("data-theme", "light")
        page.emulate_media(color_scheme="dark")
        for width in [320, 375, 768, 921, 1440]:
            page.set_viewport_size({"width": width, "height": 800})
            page.evaluate("new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))")
            assert page.evaluate("document.querySelector('main').scrollWidth <= innerWidth"), (path, width)

    page.goto(base)
    expect(page.locator(".case-link:visible")).to_have_count(3)
    page.click('[data-filter="ias32"]')
    expect(page.locator(".case-link:visible")).to_have_count(1)
    page.evaluate("solutionBtn.click(); resetBtn.click()")
    page.wait_for_timeout(200)  # Reduced-motion playback runs after 80 ms.
    expect(page.locator("#chessScore")).to_have_text("0")
    expect(page.locator("#nextBtn")).to_be_hidden()
    expect(page.locator('#chessBoard [tabindex="0"]')).to_have_count(1)
    rook = page.locator("#chessBoard [data-square=g5]")
    rook.press("Enter")
    expect(rook).to_be_focused()
    for _ in range(3):
        page.keyboard.press("ArrowUp")
    page.keyboard.press("Enter")
    expect(page.locator("#chessScore")).to_have_text("100")
    page.click("#nextBtn")
    page.evaluate("""() => {
        const move = sq => chessBoard.querySelector('[data-square=' + sq + ']').click();
        move('d5'); move('c7'); resetBtn.click();
    }""")
    page.wait_for_timeout(200)
    expect(page.locator("#chessBoard [data-square=d5]")).to_have_accessible_name("d5, white knight")

    # Simulate a successful engine load followed by failed inference.
    page.route("**/ort.min.js", lambda route: route.fulfill(
        content_type="application/javascript",
        body="""window.ort = {env:{wasm:{}}, Tensor: function(){},
            InferenceSession:{create: async () => ({run: async () => {throw Error('offline')}})}};"""
    ))
    page.click('[data-colour="b"]')
    page.click('[data-tc="1"]')
    expect(page.locator("#pvNewGame")).to_be_visible()
    clock = page.locator("#pvClockTop")
    stopped = clock.inner_text()
    page.wait_for_timeout(1200)
    assert clock.inner_text() == stopped
    assert not errors, errors

    static = browser.new_page(java_script_enabled=False)
    static.route("https://**", lambda route: route.abort())
    static.goto(base)
    expect(static.locator("h1")).to_have_css("opacity", "1")
    expect(static.locator(".count")).to_have_text(["30", "4", "8", "15"])
    expect(static.locator(".case-link:visible")).to_have_count(3)


if __name__ == "__main__":
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which("chromium"))
        try:
            check(browser, f"http://127.0.0.1:{server.server_port}/")
            print("Smoke tests passed")
        finally:
            browser.close()
            server.shutdown()
