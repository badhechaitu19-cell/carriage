// Local benchmark for sender preflight only. No external peers.
const { chromium } = require("playwright-core"),
  fs = require("node:fs"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
(async () => {
  const b = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const p = await b.newPage();
    await p.route("https://bench.invalid/**", (r) =>
      r.fulfill({ contentType: "text/html", body: fs.readFileSync("public/index.html") })
    );
    await p.routeWebSocket("**/v2/socket", (ws) =>
      ws.onMessage(() => ws.send(JSON.stringify({ op: "hello", code: "1234", id: "test" })))
    );
    await p.goto("https://bench.invalid/" + (process.argv[2] ? "?fallback" : ""));
    const bytes = 4 * 1024 * 1024;
    const rows = await p.evaluate(async (bytes) => {
      closeModal();
      if (location.search.includes("fallback"))
        Object.defineProperty(crypto, "subtle", {
          value: { digest: () => Promise.reject(Error("Unsupported")) }
        });
      $("speed").value = "max";
      const src = new File([new Uint8Array(bytes)], "test.bin"),
        times = [];
      for (let i = 0; i < 6; i++) {
        const item = { file: src, size: src.size, name: src.name };
        const start = performance.now();
        startBatch([item], [], []);
        while (packing) await new Promise((r) => setTimeout(r, 1));
        times.push([performance.now() - start, item.digest]);
      }
      return times;
    }, bytes);
    const expected = crypto.createHash("sha256").update(Buffer.alloc(bytes)).digest("hex");
    rows.forEach((row) => assert.equal(row[1], expected));
    console.log(
      "4 MiB preparation, median ms",
      rows
        .slice(1)
        .map((r) => r[0])
        .sort((a, b) => a - b)[2],
      rows.map((r) => Math.round(r[0]))
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
