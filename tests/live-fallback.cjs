// Only use with an authorized Carriage deployment. Simulate a proxy which
// accepts upgrades but never delivers WebSocket responses. HTTPS stays live.
const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const url = new URL(process.argv[2]);
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const page = await browser.newPage();
    let requests = 0;
    page.on("response", (r) => {
      if (new URL(r.url()).pathname === "/v2/poll" && r.ok()) requests++;
    });
    await page.routeWebSocket("**/v2/socket", (ws) => ws.onMessage(() => {}));
    await page.goto(url.href);
    await page.getByText("Skip", { exact: true }).click();
    for (let i = 0; i < 3; i++) {
      const before = requests;
      const started = Date.now();
      if (i) await page.reload();
      await page.waitForFunction(() => window.polling && window.relayReady, null, {
        timeout: 15000
      });
      assert(requests > before);
      assert(await page.isEnabled("#connect"));
      console.log("Ready via real HTTPS", i, Date.now() - started, "ms");
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
