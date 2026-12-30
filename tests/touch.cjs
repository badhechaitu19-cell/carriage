const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("fs");
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    for (const [width, agent] of [
      [320, "Android Mobile"],
      [390, "iPhone"],
      [768, "iPad"],
      [1024, "Macintosh"]
    ]) {
      const p = await browser.newPage({
        viewport: { width, height: 850 },
        hasTouch: true,
        isMobile: true,
        userAgent: "Mozilla/5.0 " + agent
      });
      p.setDefaultTimeout(9000);
      if (process.argv[2]) p.setDefaultNavigationTimeout(30000);
      await p.addInitScript(() => localStorage.setItem("carriage_welcome", "true"));
      if (!process.argv[2]) {
        await p.route("https://touch.invalid/**", (r) =>
          r.fulfill({ contentType: "text/html", body: fs.readFileSync("public/index.html") })
        );
        await p.routeWebSocket("**/v2/socket", (ws) =>
          ws.onMessage(() => ws.send(JSON.stringify({ op: "hello", code: "1234", id: "test" })))
        );
      }
      const started = Date.now();
      const resp = await p.goto(process.argv[2] || "https://touch.invalid/");
      console.log(agent, "navigation ms", Date.now() - started);
      assert((await resp.body()).equals(fs.readFileSync("public/index.html")));
      await p.waitForFunction(() => window.relayReady);
      assert(
        await p.evaluate(() =>
          Array.from(document.querySelectorAll("button"))
            .filter((b) => b.offsetWidth)
            .every((b) => getComputedStyle(b).webkitTapHighlightColor === "rgba(0, 0, 0, 0)")
        )
      );
      await p.tap("#controlsHelp");
      assert(await p.isVisible("#overlay"));
      await p.tap("#close");
      for (const d of "7032") await p.locator("#pad").getByText(d, { exact: true }).tap();
      assert.equal(await p.inputValue("#digits"), "7032");
      assert.equal(await p.getAttribute("body", "data-input"), "touch");
      await p.tap("#settingsBtn");
      await p.tap("#backSettings");
      await p.waitForFunction(() => step === 0);
      assert.equal(await p.inputValue("#digits"), "7032");
      await p.keyboard.press("Tab");
      assert(
        await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== "none")
      );
      await p.evaluate(() => {
        // Simulate host capabilities without opening a native share sheet or transmitting any data.
        Object.defineProperty(navigator, "canShare", {
          value: ({ files }) => !files[0].name.endsWith(".bin")
        });
        Object.defineProperty(navigator, "share", {
          value: async ({ files }) => {
            if (!window.cancelled) {
              window.cancelled = true;
              throw new DOMException("Cancelled", "AbortError");
            }
            window.shared = [files[0].name, files[0].type, await files[0].text()];
          }
        });
        previewFile("document.pdf", new Blob(["PDF test"]), previewType("document.pdf"));
      });
      const label = await p.evaluate(() => (isIOS() ? "Share / Save to Files" : "Share file"));
      const share = p.getByText(label, { exact: true });
      await share.tap();
      await p.getByText(/Share cancelled/).waitFor();
      await share.tap();
      await p.waitForFunction(() => window.shared);
      assert.deepEqual(await p.evaluate(() => window.shared), [
        "document.pdf",
        "application/pdf",
        "PDF test"
      ]);
      await p.getByText("Dismiss", { exact: true }).tap();
      await p.evaluate(() => {
        if (previewType("test.html") || previewType("test.exe") || previewType("test.zip"))
          throw Error("unsafe viewer");
        for (const [ext, type] of Object.entries({
          flac: "audio",
          ogg: "audio",
          wav: "audio",
          webm: "video",
          mov: "video",
          mkv: "video",
          heic: "image",
          avif: "image",
          png: "image",
          txt: "text",
          vtt: "text",
          csv: "text"
        }))
          if (previewType("test." + ext).split("/")[0] !== type) throw Error(ext);
        previewFile("test.bin", new Blob(["data"]), "");
        if (document.documentElement.scrollWidth > innerWidth) throw Error("viewer overflow");
      });
      assert((await share.count()) === 0);
      await p.getByText("Keep in browser", { exact: true }).tap();
      await p.getByText(/Saved in this browser/).waitFor();
      await p.getByText("Dismiss", { exact: true }).tap();
      await p.tap("#library");
      await p.getByRole("button", { name: "Open test.bin" }).tap();
      await p.getByText(/Preview unavailable/).waitFor();
      console.log("Share cancellation, PDF payload, save only passed", agent);
      console.log("Touch, retention and focus passed", agent, width);
      await p.context().close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
