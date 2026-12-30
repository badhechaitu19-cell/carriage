const { chromium } = require("playwright-core"),
  fs = require("fs"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    for (const fault of (process.argv[2] || "silent,close,post,stale").split(",")) {
      const p = await browser.newPage();
      let attempts = 0,
        posts = 0;
      await p.route("https://fault.invalid/**", async (r) => {
        if (r.request().url().endsWith("/poll")) {
          posts++;
          if (fault === "post" && posts === 1) return r.abort();
          return r.fulfill({ json: [{ op: "hello", code: "5678", id: "test" }] });
        }
        return r.fulfill({ contentType: "text/html", body: fs.readFileSync("public/index.html") });
      });
      await p.routeWebSocket("**/v2/socket", (ws) => {
        attempts++;
        ws.onMessage(() => {
          if (fault === "close") return ws.close();
          if (fault === "stale" && attempts === 1)
            ws.send(JSON.stringify({ op: "hello", id: "test", code: "1234" }));
        });
      });
      await p.addInitScript((fault) => {
        if (fault === "post") window.WebSocket = undefined;
        localStorage.setItem("carriage_welcome", "true");
      }, fault);
      await p.goto("https://fault.invalid/");
      if (fault === "stale") {
        await p.waitForFunction(() => window.relayReady);
        await p.evaluate(() => {
          lastSignal = Date.now() - 45000;
          heartbeat();
        });
      }
      const start = Date.now();
      try {
        await p.waitForFunction(
          () => window.relayReady && window.polling && window.myCode === "5678",
          null,
          { timeout: 15000 }
        );
      } finally {
        console.log(
          fault,
          Date.now() - start,
          "ms",
          attempts,
          "sockets",
          posts,
          "POSTs",
          await p.innerText("#status")
        );
      }
      assert(await p.isEnabled("#connect"));
      await p.context().close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
