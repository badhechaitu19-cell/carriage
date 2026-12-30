const fs = require("node:fs"),
  http = require("node:http"),
  assert = require("node:assert/strict"),
  { chromium } = require("playwright-core");
(async () => {
  const previous = process.argv[2];
  const html = fs.readFileSync("public/index.html", "utf8"),
    sw = fs.readFileSync("public/sw.js", "utf8");
  const version = fs.readFileSync("VERSION", "utf8").trim();
  let rev = "test-old",
    rewrite = "";
  const server = http.createServer((req, res) => {
    const file = req.url.split("?")[0].slice(1) || "index.html";
    if (!["index.html", "sw.js", "manifest.json", "icon.svg"].includes(file)) {
      res.writeHead(404);
      return res.end();
    }
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Type",
      file === "sw.js"
        ? "application/javascript"
        : file === "index.html"
          ? "text/html"
          : file === "icon.svg"
            ? "image/svg+xml"
            : "application/json"
    );
    if (previous && rev === "test-old")
      return res.end(fs.readFileSync(require("node:path").join(previous, file)));
    res.end(
      file === "sw.js"
        ? sw.replaceAll(version, rev) + rewrite
        : file === "index.html"
          ? html.replaceAll(version, rev)
          : fs.readFileSync("public/" + file)
    );
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const ctx = await browser.newContext(),
      url = "http://127.0.0.1:" + server.address().port + "/";
    await ctx.routeWebSocket("**/v2/socket", (ws) =>
      ws.onMessage(() => ws.send(JSON.stringify({ op: "hello", code: "1234", id: "test" })))
    );
    await ctx.addInitScript(() => localStorage.setItem("carriage_welcome", "true"));
    const p = await ctx.newPage(),
      q = await ctx.newPage();
    for (const tab of [p, q]) {
      tab.setDefaultTimeout(9000);
      await tab.goto(url);
      await tab.waitForFunction(() => navigator.serviceWorker.controller && window.relayReady);
      assert(await tab.isHidden("#update"));
    }
    async function change(v) {
      rev = v;
      await p.evaluate(async () => {
        const r = await navigator.serviceWorker.ready;
        await r.update();
      });
      await p.waitForFunction(async () => !!(await navigator.serviceWorker.ready).waiting);
    }
    const visible = (tab) => tab.locator("#update").waitFor({ state: "visible" });
    const settled = (tab) =>
      tab.waitForFunction(
        async () =>
          !(await navigator.serviceWorker.ready).waiting && document.getElementById("update").hidden
      );
    await change(version);
    await visible(p);
    await visible(q);
    await p.reload();
    await p.waitForFunction(() => window.relayReady);

    await settled(p);
    if (!previous) await settled(q);
    else {
      await q.reload();
      await settled(q);
    }
    console.log("PASS manual reload and stale second tab");
    await q.close();
    await p.reload();
    await settled(p);
    await p.evaluate(() => {
      $("note").value = "draft";
    });
    await change("test-next");
    await p.waitForTimeout(650);
    assert(await p.isHidden("#update"));
    await p.evaluate(() => {
      $("note").value = "";
      window.dispatchEvent(new Event("focus"));
    });
    await visible(p);
    await p.evaluate(() => {
      $("note").value = "new";
      $("update").click();
    });
    assert(await p.isHidden("#update"));
    assert.equal(await p.inputValue("#note"), "new");
    await p.evaluate(() => {
      $("note").value = "";
      window.dispatchEvent(new Event("focus"));
    });
    await visible(p);
    let loads = 0;
    p.on("request", (r) => {
      if (r.isNavigationRequest() && r.frame() === p.mainFrame()) loads++;
    });
    await Promise.all([p.waitForEvent("load"), p.click("#update")]);
    await settled(p);
    await p.waitForTimeout(600);
    assert.equal(loads, 1);
    assert.equal(await p.getAttribute("html", "data-build"), "test-next");
    console.log("PASS draft protection and one reload");
    rewrite = "\n// same page build";
    await p.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await p.waitForFunction(async () => {
      let r = await navigator.serviceWorker.ready;
      return !r.waiting && !r.installing && r.active.state === "activated";
    });
    await settled(p);
    assert.equal(loads, 1);
    console.log("PASS matching build, no reload loop");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
