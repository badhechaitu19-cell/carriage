const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  http = require("node:http"),
  assert = require("node:assert/strict"),
  { chromium } = require("playwright-core");
(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "carriage-library-"));
  const server = http.createServer((req, res) => {
    const file = req.url.slice(1) || "index.html";
    if (!["index.html", "sw.js", "manifest.json", "icon.svg"].includes(file)) {
      res.writeHead(404);
      return res.end();
    }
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
    res.end(fs.readFileSync("public/" + file));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + server.address().port + "/";
  let ctx;
  async function start() {
    ctx = await chromium.launchPersistentContext(dir, {
      channel: "msedge",
      headless: true,
      viewport: { width: 390, height: 844 },
      userAgent: "Mozilla/5.0 SMART-TV Tizen 5.5"
    });
    await ctx.routeWebSocket("**/v2/socket", (ws) =>
      ws.onMessage(() => ws.send(JSON.stringify({ op: "hello", id: "test", code: "1234" })))
    );
    const p = ctx.pages()[0];
    p.setDefaultTimeout(10000);
    await p.goto(url);
    await p.waitForFunction(() => window.relayReady);
    return p;
  }
  try {
    let p = await start();
    const music = process.env.TV_MEDIA
      ? fs.readFileSync(path.join(process.env.TV_MEDIA, "test.mp3"))
      : null;
    await p.evaluate(
      (data) => {
        previewFile("demo.txt", new Blob(["hello <script>"]), "text/plain");
        if (data)
          previewFile("test.mp3", new Blob([new Uint8Array(data)]), "audio/mpeg", false, true);
      },
      music ? Array.from(music) : null
    );
    await p.locator(".viewer").filter({ hasText: "demo.txt" }).getByText("Keep in browser").click();
    await p.waitForFunction(() => savingFiles === 0);
    assert.equal(await p.getByText(/Saved in this browser ·/).count(), music ? 2 : 1);
    await ctx.close();
    p = await start();
    await p.click("#library");
    if (music) {
      await p.getByRole("button", { name: "Open test.mp3" }).click();
      await p.getByText("Play / Pause", { exact: true }).click();
      await p.waitForFunction(() => document.querySelector("audio").currentTime > 0);
      await p.getByText("Dismiss", { exact: true }).click();
      await p.click("#library");
      console.log("PASS MP3 after full browser restart");
    }
    await p.getByRole("button", { name: "Open demo.txt" }).click();
    await p.getByText("View", { exact: true }).click();
    assert.equal(await p.innerText(".viewer pre"), "hello <script>");
    await p.evaluate(
      () => (window.showDirectoryPicker = async () => navigator.storage.getDirectory())
    );
    const save = p.getByText("Save to folder / USB", { exact: true });
    await save.click();
    await p.waitForFunction(() => savingFiles === 0);
    await save.click();
    await p.waitForFunction(() => savingFiles === 0);
    const results = await p.evaluate(async () => {
      const root = await navigator.storage.getDirectory(),
        dir = await (
          await root.getDirectoryHandle("Carriage Share")
        ).getDirectoryHandle(getCategoryFolderName("demo.txt"));
      return Promise.all(
        ["demo.txt", "demo_1.txt"].map(async (n) =>
          (await (await dir.getFileHandle(n)).getFile()).text()
        )
      );
    });
    assert.deepEqual(results, ["hello <script>", "hello <script>"]);
    await p.evaluate(() => {
      window.showDirectoryPicker = async () => {
        throw new DOMException("Denied", "NotAllowedError");
      };
    });
    await save.click();
    await p
      .locator(".viewer")
      .getByText(/Not saved to drive/)
      .waitFor();
    await p.evaluate(() => {
      window.showDirectoryPicker = async () => ({
        name: "USB",
        getDirectoryHandle: async () => {
          throw new DOMException("Unplugged", "NotFoundError");
        }
      });
    });
    await save.click();
    await p.waitForFunction(() => !savingFiles);
    assert.equal(
      await p
        .locator(".viewer")
        .getByText(/Not saved to drive/)
        .count(),
      2
    );
    console.log("PASS duplicate handling, denied permission, removed drive");
    await p.click("#library");
    p.once("dialog", (d) => d.accept());
    await p.getByRole("button", { name: "Delete demo.txt" }).click();
    await p.getByText(/Browser copy deleted/).waitFor();
    await p.click("#close");
    await p.getByText("Keep in browser", { exact: true }).waitFor();
    await p.reload();
    await p.click("#library");
    await p.waitForFunction(
      () => !document.querySelector(".savedList").innerText.includes("Checking storage")
    );
    assert.equal(await p.getByRole("button", { name: "Open demo.txt" }).count(), 0);
    await p.click("#close");
    await p.evaluate(() => {
      window.originalOpen = indexedDB.open.bind(indexedDB);
      indexedDB.open = () => {
        throw new DOMException("Full", "QuotaExceededError");
      };
      previewFile("no-space.txt", new Blob(["test"]), "text/plain", false, true);
    });
    await p.getByText(/Not saved · Browser storage is full/).waitFor();
    await p.evaluate(() => {
      indexedDB.open = window.originalOpen;
    });
    await p.getByText("Keep in browser", { exact: true }).click();
    await p.getByText(/Saved in this browser ·/).waitFor();
    console.log("PASS delete, quota failure, retry");
  } finally {
    if (ctx) await ctx.close();
    server.close();
    if (path.dirname(dir) === os.tmpdir() && path.basename(dir).startsWith("carriage-library-"))
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 4 });
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
