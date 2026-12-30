const { chromium } = require("playwright-core"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    headless: true
  });
  try {
    for (const ua of [
      "Windows",
      "Macintosh",
      "iPhone Mobile",
      "iPad",
      "Linux",
      "Android 11; TCL Google TV",
      "SMART-TV; Tizen 5.5",
      "LG Web0S 6",
      "VIDAA",
      "Amazon AFTMM",
      "Android 9; SHIELD ANDROID TV",
      "Android TV; Philips",
      "AppleTV",
      "Roku",
      "Xbox",
      "PlayStation 5",
      "Generic Tablet"
    ]) {
      const p = await browser.newPage({
        userAgent: "Mozilla/5.0 " + ua,
        viewport: { width: 1280, height: 800 }
      });
      p.setDefaultTimeout(6000);
      const asks = [],
        errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("https://input.invalid/**", (r) =>
        r.fulfill({ contentType: "text/html", body: fs.readFileSync("public/index.html") })
      );
      await p.routeWebSocket("**/v2/socket", (ws) =>
        ws.onMessage((data) => {
          const m = JSON.parse(data);
          if (m.op === "hello") ws.send(JSON.stringify({ op: "hello", code: "1234", id: "this" }));
          if (m.op === "ask") asks.push(m.code);
        })
      );
      await p.addInitScript(() => {
        localStorage.setItem("carriage_welcome", "true");
        window.showDirectoryPicker = undefined;
      });
      await p.goto("https://input.invalid/");
      await p.waitForFunction(() => relayReady);
      await p.mouse.move(44, 39);
      await p.waitForFunction(() => document.body.dataset.input === "mouse");
      const remote = (code) =>
        p.evaluate(
          (k) =>
            document.activeElement.dispatchEvent(
              new KeyboardEvent("keydown", { keyCode: k, bubbles: true, cancelable: true })
            ),
          code
        );
      await p.focus("#digits");
      await p.keyboard.insertText("９८٧6");
      assert.equal(await p.inputValue("#digits"), "9876");
      await p.fill("#digits", "");
      await p.focus("#connect");
      await remote(403);
      assert(await p.isVisible("#overlay"));
      await remote(461);
      assert(await p.isHidden("#overlay"));
      await remote(406);
      await p.waitForFunction(() => step === 3);
      await remote(10009);
      await p.waitForFunction(() => step === 0);
      await p.focus("#pad button");
      await p.keyboard.press("ArrowRight");
      await remote(23);
      assert.equal(await p.inputValue("#digits"), "2");
      await p.fill("#digits", "");
      await p.focus("#connect");
      await p.keyboard.type("8425");
      assert.equal(await p.inputValue("#digits"), "8425");
      await p.keyboard.press("Backspace");
      // Playwright defaults to NumLock off. Shift on the keypad emits the numeric event.
      await p.keyboard.press("Numpad6");
      assert.equal(await p.inputValue("#digits"), "842");
      await p.keyboard.press("Shift+Numpad6");
      assert.equal(await p.inputValue("#digits"), "8426");
      await p.keyboard.press("Control+a");
      await p.keyboard.type("98760");
      assert.equal(await p.inputValue("#digits"), "9876");
      await p.keyboard.press("Enter");
      await p.locator("#pad").getByText("Clear", { exact: true }).click();
      for (const d of "7654") await p.locator("#pad").getByText(d, { exact: true }).click();
      await p.click("#connect");
      await p.fill("#nickname", "");
      await p.keyboard.type("desk42");
      assert.equal(await p.inputValue("#nickname"), "desk42");
      assert.equal(await p.inputValue("#digits"), "7654");
      assert.deepEqual(asks, ["9876", "7654"]);
      await p.evaluate(() => {
        var peer = makePeer("peer", true);
        peer.name = "Test";
        paired(peer);
      });
      await p.click("#nextShare");
      await p.click("#textTab");
      await p.focus("#note");
      await p.keyboard.type("text 1234");
      assert.equal(await p.inputValue("#digits"), "7654");
      assert.equal(await p.inputValue("#note"), "text 1234");
      const mod = /iPhone|iPad|Macintosh/.test(ua) ? "⌘" : "Ctrl";
      assert((await p.innerText("#textHelp")).includes(mod));
      await p.keyboard.press("Control+a");
      await p.keyboard.press("Control+c");
      await p.keyboard.press("End");
      await p.keyboard.press("Control+v");
      assert.equal(await p.inputValue("#note"), "text 1234text 1234");
      await p.keyboard.press("Control+a");
      await p.keyboard.press("Control+x");
      assert.equal(await p.inputValue("#note"), "");
      await p.keyboard.press("Control+z");
      assert.equal(await p.inputValue("#note"), "text 1234text 1234");
      await p.keyboard.insertText("phone keyboard ✓");
      await p.evaluate(() => {
        var d = new DataTransfer();
        d.setData("text/plain", "URL");
        d.items.add(new File(["content"], "x.txt"));
        $("note").dispatchEvent(
          new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })
        );
        for (var code of [65, 67, 86, 88, 89, 90]) {
          if (
            !$("note").dispatchEvent(
              new KeyboardEvent("keydown", {
                metaKey: true,
                keyCode: code,
                bubbles: true,
                cancelable: true
              })
            )
          )
            throw Error("Command intercepted");
        }
        if (stagedTransferQueue.length || $("textPane").hidden)
          throw Error("unexpected file paste");
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: {
            writeText: (s) => Promise.resolve((window.sample = s)),
            readText: () => Promise.resolve("from phone")
          }
        });
      });
      await p.click("#selectNote");
      await p.click("#copyNote");
      assert.equal(await p.evaluate(() => window.sample), await p.inputValue("#note"));
      await p.click("#selectNote");
      await p.click("#pasteNote");
      assert.equal(await p.inputValue("#note"), "from phone");
      await remote(461);
      await p.evaluate(() => {
        function press(i) {
          var buttons = [];
          buttons[i] = { pressed: true };
          padAction({ buttons }, 1000);
          padAction({ buttons }, 1080);
          if (i === 15 && document.activeElement !== $("textTab")) throw Error("Short arrow press");
          padAction({ buttons }, 1900);
          padAction({}, 2000);
        }
        press(2);
        if ($("overlay").hidden) throw Error("X");
        press(1);
        if (!$("overlay").hidden) throw Error("B");
        press(4);
        if ($("filesPane").hidden) throw Error("LB");
        press(5);
        if ($("textPane").hidden) throw Error("RB");
        $("filesTab").focus();
        press(15);
        if (document.activeElement !== $("textTab")) throw Error("Held Right moved outside tabs");
        press(0);
        if (document.activeElement !== $("note")) throw Error("A");
        press(1);
        press(3);
      });
      await p.waitForFunction(() => step === 4);
      await remote(10009);
      await p.waitForFunction(() => step === 2);
      assert.equal(await p.inputValue("#note"), "from phone");
      await p.click("#filesTab");
      assert(await p.isVisible("#pick"));
      await p.click("#settingsBtn");
      assert(await p.isHidden("#choose"));
      assert((await p.innerText("#storageInfo")).includes("download location"));
      assert.deepEqual(errors, []);
      console.log("PASS", ua);
      await p.context().close();
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
