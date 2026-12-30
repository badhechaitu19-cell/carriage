const { chromium } = require("playwright-core"),
  http = require("node:http"),
  fs = require("node:fs"),
  { WebSocketServer } = require("ws"),
  assert = require("node:assert/strict");
(async () => {
  const { CarriageHub } = await import("../relay/hub.mjs");
  const hub = new CarriageHub({ getWebSockets: () => [] });
  let server = http.createServer(async (req, res) => {
    const path = req.url.split("?")[0];
    if (path === "/v2/poll") {
      let raw = "";
      for await (const part of req) raw += part;
      const r = await hub.fetch(
        new Request("http://localhost/v2/poll", {
          method: "POST",
          body: raw,
          headers: { "X-Carriage-IP": "127.0.0.1" }
        })
      );
      return res.end(await r.text());
    }
    const f = path === "/" ? "index.html" : path.slice(1);
    if (!/^(index.html|icon.svg|manifest.json|sw.js)$/.test(f)) {
      res.statusCode = 404;
      return res.end();
    }
    res.setHeader(
      "Content-Type",
      f.endsWith(".js")
        ? "application/javascript"
        : f.endsWith("html")
          ? "text/html"
          : f.endsWith("svg")
            ? "image/svg+xml"
            : "application/json"
    );
    res.end(fs.readFileSync("public/" + f));
  });
  const wss = new WebSocketServer({ server });
  wss.on("connection", (ws) => {
    ws.serializeAttachment = () => {};
    hub.sockets.set(ws, { ws, net: "test" });
    ws.on("message", (d) => hub.webSocketMessage(ws, d.toString()));
    ws.on("close", () => hub.webSocketClose(ws));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = process.argv[2] || "http://127.0.0.1:" + server.address().port + "/",
    browser = await chromium.launch({ channel: "msedge", headless: true });
  let errors = [];
  try {
    for (const mode of (
      process.argv[3] || "direct,relay,poll,reload,drop,lostOffer,route404"
    ).split(",")) {
      console.log(mode, url);
      const tvAgents = {
        tizen: "SMART-TV; Linux; Tizen 5.5; SamsungBrowser/2.2",
        tizen6: "SMART-TV; Linux; Tizen 6.0",
        lg: "Web0S; Linux/SmartTV",
        android: "Linux; Android 11; BRAVIA 4K",
        fire: "Linux; Android 9; AFTMM Build/PS",
        vidaa: "VIDAA/5.0 Hisense",
        cast: "CrKey/1.55",
        iphone: "iPhone; CPU iPhone OS",
        ipad: "iPad; CPU OS",
        mac: "Macintosh; Intel Mac OS X",
        generic: "Linux; Generic"
      };
      const tv = tvAgents[mode],
        apple = ["iphone", "ipad", "mac"].includes(mode);
      const pages = [];
      for (let i = 0; i < 2; i++) {
        const context = await browser.newContext({
          userAgent: i && tv ? "Mozilla/5.0 (" + tv + ") AppleWebKit/537.36" : undefined,
          viewport:
            i && tv
              ? mode === "iphone"
                ? { width: 390, height: 844 }
                : mode === "ipad"
                  ? { width: 820, height: 1180 }
                  : { width: 1280, height: 720 }
              : i
                ? { width: 390, height: 844 }
                : { width: 1280, height: 900 }
        });
        const p = await context.newPage();
        pages.push(p);
        p.on("pageerror", (e) => {
          errors.push(e.message);
          console.error(e.stack);
        });
        p.on("console", (m) => {
          if (m.type() === "error") console.error(m.text().slice(0, 200));
        });
        p.on("response", async (r) => {
          if (r.status() >= 400 && r.url().endsWith("/poll"))
            console.log(
              "Polling error",
              r.status(),
              r.headers()["cf-ray"],
              (await r.text().catch(() => "")).slice(0, 90)
            );
        });
        p.setDefaultTimeout(15000);
        await p.addInitScript((m) => {
          localStorage.setItem("carriage_welcome", "true");
          if (m !== "direct" && m !== "reload" && m !== "route404")
            localStorage.setItem("carriage_relayOnly_v2", "true");
          if (m === "relay") localStorage.setItem("carriage_speed_v2", JSON.stringify("low"));
          if (m === "poll" || m === "route404") window.WebSocket = undefined;
        }, mode);
        if (tv && i) {
          p.on("download", () => errors.push("Unexpected TV download"));
          p.on("popup", () => errors.push("Unexpected TV popup"));
          await p.addInitScript((mode) => {
            if (mode === "lg") URL.createObjectURL = undefined;
            if (mode === "tizen") Element.prototype.closest = undefined;
            if (mode === "generic" || mode === "mac")
              localStorage.setItem("carriage_preview_v1", "true");
          }, mode);
        }
        if (mode === "route404") {
          const failed = new Set();
          await p.route("**/v2/poll", async (route) => {
            const items = route.request().postDataJSON().items;
            const first = items.find(
              (m) => ["ask", "answer", "rtc"].includes(m.op) && !failed.has(m.op)
            );
            if (!first) return route.continue();
            failed.add(first.op);
            console.log("simulated route failure", first.op);
            return route.fulfill({ status: 404, body: "Missing route" });
          });
        }
        await p.goto(url);
        await p.waitForFunction(() => window.relayReady);
        await p.reload();
        await p.waitForFunction(() => window.relayReady);
        await p.fill("#nickname", i ? "Test phone" : "Test laptop");
        await p.locator("#nickname").blur();
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      const [a, b] = pages;
      await a.waitForFunction(() => foundDevices.some((d) => d.name === "Test phone"));
      assert(await a.evaluate(() => foundDevices.every((d) => !d.code && d.id !== ownId)));
      const cards = await a.evaluate(() =>
        ["receive", "send"].map((id) =>
          document.getElementById(id).getBoundingClientRect().toJSON()
        )
      );
      assert.equal(cards[0].bottom, cards[1].bottom);
      assert.equal(cards[0].height, cards[1].height);
      assert(cards[0].right < cards[1].left);
      console.log("cards", cards[0].height, "gap", cards[1].left - cards[0].right);
      if (process.env.CAPTURE && mode === "direct")
        await a.screenshot({
          path: "screenshots/pair.png",
          fullPage: true,
          animations: "disabled"
        });
      await a.fill("#digits", await b.innerText("#code"));
      await a.click("#connect");
      await b.getByRole("button", { name: "Pair", exact: true }).click();
      await a.waitForSelector("#targets .device");
      if (mode === "direct" || mode === "reload" || mode === "route404")
        await a.waitForFunction(
          () => !!document.querySelector("#targets").innerText.match(/Direct/)
        );
      if (mode === "relay")
        assert(
          await a.evaluate(() => connectedPeers[Object.keys(connectedPeers)[0]].unit === 16384)
        );
      console.log("paired", await a.innerText("#targets"));
      await a.click("#nextShare");
      await a.click("#textTab");
      await a.fill("#note", "A test note");
      await a.click("#beam");
      await b.waitForSelector("#inbox .item");
      await a.click("#filesTab");
      if (tv) {
        assert(await b.isVisible("#tvHint"));
        if (mode === "android")
          await b.evaluate(() => {
            $("keepLocal").click();
          });
        const png = Buffer.from(
          await a.evaluate(() => document.createElement("canvas").toDataURL().split(",")[1]),
          "base64"
        );
        const wav = Buffer.alloc(16044);
        wav.write("RIFF");
        wav.writeUInt32LE(wav.length - 8, 4);
        wav.write("WAVEfmt ", 8);
        wav.writeUInt32LE(16, 16);
        wav.writeUInt16LE(1, 20);
        wav.writeUInt16LE(1, 22);
        wav.writeUInt32LE(8000, 24);
        wav.writeUInt32LE(16000, 28);
        wav.writeUInt16LE(2, 32);
        wav.writeUInt16LE(16, 34);
        wav.write("data", 36);
        wav.writeUInt32LE(wav.length - 44, 40);
        const extras = [];
        if (process.env.TV_MEDIA) {
          for (const [name, mimeType] of [
            ["test.mp4", "video/mp4"],
            ["test.mp3", "audio/mpeg"]
          ])
            extras.push({
              name,
              mimeType,
              buffer: fs.readFileSync(require("path").join(process.env.TV_MEDIA, name))
            });
        }
        await a.setInputFiles("#fileInput", [
          ...extras,
          { name: "photo.png", mimeType: "image/png", buffer: png },
          { name: "message.txt", mimeType: "text/plain", buffer: Buffer.from("<b>TV test</b>") },
          { name: "silence.wav", mimeType: "audio/wav", buffer: wav },
          { name: "unknown.zip", mimeType: "application/zip", buffer: Buffer.from("unused") }
        ]);
        await a.click("#sendAll");
        await b.waitForSelector("#offers .item");
        assert.equal(await b.locator("#offers input[type=checkbox]:disabled").count(), 1);
        if (apple) {
          await b.getByText("Allow files without preview").click();
          await b.getByRole("checkbox", { name: "Accept unknown.zip", exact: true }).check();
        }
        await b.getByRole("button", { name: "Accept", exact: true }).click();
        await b.waitForFunction(
          (count) => document.querySelectorAll(".viewer").length === count,
          3 + extras.length + (apple ? 1 : 0)
        );
        if (apple) {
          const panel = b.locator(".viewer").filter({ hasText: "unknown.zip" });
          await panel.getByText("Keep in browser").click();
          await panel.getByText(/Saved in this browser/).waitFor();
          await panel.getByText("Dismiss").click();
        }
        await a.waitForFunction(() => !batch);
        const photo = b.locator(".viewer").filter({ hasText: "photo.png" });
        await photo.getByText("View", { exact: true }).focus();
        await b.keyboard.press("Enter");
        await b.waitForFunction(() => document.querySelector(".viewer img")?.naturalWidth === 300);
        await b
          .locator(".viewer")
          .filter({ hasText: "message.txt" })
          .getByText("View", { exact: true })
          .click();
        assert.equal(await b.innerText(".viewer pre"), "<b>TV test</b>");
        await b
          .locator(".viewer")
          .filter({ hasText: "silence.wav" })
          .getByText("Play / Pause", { exact: true })
          .click();
        await b.waitForFunction(() => document.querySelector(".viewer audio")?.currentTime > 0);
        await b.evaluate(() => {
          const player = document.querySelector(".viewer audio");
          function key(code) {
            document.dispatchEvent(
              new KeyboardEvent("keydown", { keyCode: code, bubbles: true, cancelable: true })
            );
          }
          player.focus();
          key(19);
          if (!player.paused) throw Error("Remote pause");
          key(415);
          if (player.paused) throw Error("Remote play");
          key(413);
          if (!player.paused || player.currentTime !== 0) throw Error("Remote stop");
        });
        assert.equal(await b.locator("a[download]").count(), 0);
        for (const extra of extras) {
          const panel = b.locator(".viewer").filter({ hasText: extra.name });
          await panel.getByText("Play / Pause", { exact: true }).click();
          await b.waitForFunction(
            (name) =>
              Array.from(document.querySelectorAll(".viewer")).some(
                (v) =>
                  v.textContent.includes(name) && v.querySelector("video,audio")?.currentTime > 0
              ),
            extra.name
          );
          console.log("played", extra.name);
        }
        const sound = extras.length ? "test.mp3" : "silence.wav";
        const track = b.locator(".viewer").filter({ hasText: sound });
        if (mode !== "android") await track.getByText("Keep in browser", { exact: true }).click();
        await track.getByText(/Saved in this browser/).waitFor();
        await b.waitForFunction(() => !savingFiles);
        for (let j = 0; j < 3 + extras.length; j++)
          await b.getByText("Dismiss", { exact: true }).first().click();
        assert.equal(await b.locator(".viewer").count(), 0);
        console.log("TV previews passed", mode);
        await b.click("#another");
        await b.click("#filesTab");
        const choose = b.waitForEvent("filechooser");
        await b.focus("#pick");
        await b.keyboard.press("Enter");
        const chooser = await choose;
        await chooser.setFiles({
          name: "from-tv.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("sent from TV")
        });
        await b.click("#sendAll");
        await a.waitForSelector("#offers .item");
        const received = a.waitForEvent("download");
        await a.getByRole("button", { name: "Accept", exact: true }).click();
        assert.equal(fs.readFileSync(await (await received).path(), "utf8"), "sent from TV");
        console.log("TV sending passed", mode);
        if (mode === "android" || mode === "tizen") {
          // Simulate a directory grant with a real isolated browser filesystem.
          await b.evaluate(() => {
            window.showDirectoryPicker = async () => navigator.storage.getDirectory();
          });
          await a.click("#another");
          await a.click("#clear");
          await a.setInputFiles("#fileInput", {
            name: "test.txt",
            mimeType: "text/plain",
            buffer: Buffer.from("folder save")
          });
          await a.click("#sendAll");
          await b.locator("#offers").getByText("Choose Save Folder", { exact: true }).click();
          await b.waitForFunction(() => !!base);
          await b.getByRole("button", { name: "Accept", exact: true }).click();
          await b.waitForFunction(() =>
            document.querySelector("#results").innerText.includes("Saved · Carriage Share/")
          );
          assert.equal(
            await b.evaluate(async () => {
              const root = await navigator.storage.getDirectory();
              const parent = await root.getDirectoryHandle("Carriage Share");
              const sub = await parent.getDirectoryHandle(getCategoryFolderName("test.txt"));
              return (await (await sub.getFileHandle("test.txt")).getFile()).text();
            }),
            "folder save"
          );
          console.log("Verified organized file bytes", mode);
        }
        const ctx = b.context();
        await b.close();
        const again = await ctx.newPage();
        again.setDefaultTimeout(12000);
        await again.goto(url);
        await again.click("#library");
        await again.getByRole("button", { name: "Open " + sound, exact: true }).click();
        await again.getByText("Play / Pause", { exact: true }).click();
        await again.waitForFunction(() => document.querySelector(".viewer audio")?.currentTime > 0);
        await again.getByText("Add to send queue", { exact: true }).click();
        const expected = extras.length ? extras.find((x) => x.name === sound).buffer : wav;
        assert.deepEqual(
          Buffer.from(
            await again.evaluate(async () =>
              Array.from(new Uint8Array(await stagedTransferQueue[0].file.arrayBuffer()))
            )
          ),
          expected
        );
        if (apple) {
          await again.click("#library");
          await again.getByRole("button", { name: "Open unknown.zip" }).click();
          await again.getByText(/Preview unavailable/).waitFor();
          console.log("PASS save-only ZIP", mode);
        }
        console.log("Reopened, played and compared original audio bytes", mode);
        await ctx.close();
        await a.context().close();
        continue;
      }
      const data = Buffer.alloc(mode === "reload" ? 1500000 : 320000, 57);
      await a.setInputFiles("#fileInput", [
        { name: "first.txt", mimeType: "text/plain", buffer: Buffer.from("ignore") },
        { name: "sample.bin", mimeType: "application/octet-stream", buffer: data }
      ]);
      await a.click("#backDevices");
      await a.click("#nextShare");
      assert.equal(await a.locator("#queue .item").count(), 2);
      if (process.env.CAPTURE && mode === "direct")
        await a.screenshot({
          path: "screenshots/share.png",
          fullPage: true,
          animations: "disabled"
        });
      if (mode === "lostOffer")
        await a.evaluate(() => {
          var original = control;
          window.control = function (p, m) {
            if (m.type === "offer" && !window.skipped) {
              window.skipped = true;
              return;
            }
            original(p, m);
          };
        });
      if (mode === "drop")
        await b.evaluate(() => {
          var original = frame;
          window.frame = function (p, data) {
            if (!window.dropped) {
              window.dropped = true;
              sock.close();
              return;
            }
            original(p, data);
          };
        });
      if (mode === "reload") {
        await b.addInitScript(() => {
          window.addEventListener("DOMContentLoaded", function () {
            var original = control;
            window.control = function (p, m) {
              if (m.type === "resume-ack") window.startOffset = m.startChunk;
              return original(p, m);
            };
          });
        });
        await b.evaluate(() => {
          var orig = drain;
          window.drain = function (t) {
            if (t.next > 0) {
              window.frozen = true;
              return;
            }
            orig(t);
          };
        });
      }
      await a.click("#sendAll");
      await b.locator("#offers input[type=checkbox]").first().uncheck();
      await b.locator("#offers input:not([type=checkbox])").nth(1).fill("received.bin");
      const dl = b.waitForEvent("download", { timeout: 45000 });
      await b.getByRole("button", { name: "Accept", exact: true }).click();
      if (mode === "reload") {
        await b.waitForFunction(() => window.frozen);
        const id = await b.evaluate(() => ownId);
        await b.reload();
        await b.waitForFunction(() => window.relayReady);
        assert.equal(await b.evaluate(() => ownId), id);
        await b.waitForFunction(() => window.startOffset > 0);
        console.log("automatic recovery offset", await b.evaluate(() => window.startOffset));
      }
      const file = await dl;
      assert.equal(file.suggestedFilename(), "received.bin");
      assert.deepEqual(fs.readFileSync(await file.path()), data);
      await a.waitForFunction(() =>
        document.querySelector("#results").innerText.includes("verified")
      );
      console.log("verified", mode);
      if (mode === "direct") {
        await a.click("#another");
        await a.click("#clear");
        await a.setInputFiles("#fileInput", {
          name: "checkpoint.bin",
          mimeType: "application/octet-stream",
          buffer: Buffer.alloc(4000000, 91)
        });
        await a.click("#sendAll");
        await b.evaluate(() => {
          var orig = drain;
          window.drain = function (t) {
            if (t.next > 0 && !window.interrupted) {
              window.interrupted = true;
              pauseFlow(t, true);
              control(t.p, { type: "pause", id: t.id, value: true });
              return;
            }
            if (!window.interrupted) orig(t);
          };
        });
        await b.getByRole("button", { name: "Accept", exact: true }).click();
        await a.waitForSelector("#flows button:text('Resume')");
        await b.evaluate(() => {
          window.drain = function (t) {
            if (!window.interrupted) return;
          };
          var t = connectedPeers[Object.keys(connectedPeers)[0]].inc;
          window.saved = t.next;
          endFlow(t, "Incomplete", true);
        });
        await a.waitForSelector("#results button");
        await b.reload();
        await b.waitForFunction(() => window.relayReady);
        await a.evaluate(() =>
          Object.keys(connectedPeers).forEach((k) => disconnect(connectedPeers[k]))
        );
        await a.evaluate(() => navigate(0));
        await a.fill("#digits", await b.innerText("#code"));
        await a.click("#connect");
        await b.getByRole("button", { name: "Pair", exact: true }).click();
        await a.waitForSelector("#targets .device");
        await a.click("#activity");
        a.once("dialog", (d) => d.accept());
        await a.getByText("Retry unfinished").last().click();
        await b.evaluate(() => {
          var orig = control;
          window.control = function (p, m) {
            if (m.type === "resume-ack") window.offset = m.startChunk;
            return orig(p, m);
          };
        });
        await b.waitForSelector("#offers .item");
        const again = b.waitForEvent("download", { timeout: 45000 });
        await b.getByRole("button", { name: "Accept", exact: true }).click();
        const resumed = await again;
        assert.deepEqual(fs.readFileSync(await resumed.path()), Buffer.alloc(4000000, 91));
        assert(await b.evaluate(() => window.offset > 0));
        console.log("verified pause and reload resume");
        await a.waitForFunction(() => !batch);
        await a.click("#another");
        if (await a.isEnabled("#clear")) await a.click("#clear");
        await a.setInputFiles("#fileInput", [
          { name: "empty.txt", mimeType: "text/plain", buffer: Buffer.alloc(0) },
          { name: "test.txt", mimeType: "text/plain", buffer: Buffer.from("Hello") }
        ]);
        await a.click("#queue .item:first-child button[aria-label^='Remove']");
        await a.click("#undo");
        assert.equal(await a.locator("#queue .item").count(), 2);
        await a.check("#packAll");
        await a.fill("#archive", "Sample");
        await a.click("#sendAll");
        await b.waitForSelector("#offers .item");
        const archive = b.waitForEvent("download");
        await b.getByRole("button", { name: "Accept", exact: true }).click();
        const zipped = await archive;
        assert.equal(zipped.suggestedFilename(), "Sample.zip");
        const zipData = await require("jszip").loadAsync(fs.readFileSync(await zipped.path()));
        assert.equal(await zipData.file("test.txt").async("string"), "Hello");
        assert.equal(zipData.file("empty.txt").name, "empty.txt");
        console.log("verified undo and named ZIP");
        await a.waitForFunction(() => !batch);
        await a.click("#another");
        await a.uncheck("#packAll");
        await a.setInputFiles("#fileInput", {
          name: "integrity-test.bin",
          mimeType: "application/octet-stream",
          buffer: data
        });
        await b.evaluate(() => {
          var original = frame;
          window.frame = function (p, data) {
            new Uint8Array(data)[8] ^= 1;
            original(p, data);
          };
        });
        await a.click("#sendAll");
        await b.getByRole("button", { name: "Accept", exact: true }).click();
        await b.waitForFunction(() =>
          document.querySelector("#notice").textContent.includes("Integrity")
        );
        assert.equal(await b.locator("#inbox a[download*='integrity-test']").count(), 0);
        console.log("verified rejection of changed bytes");
      }
      for (const p of pages) await p.context().close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    server.close();
    wss.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
