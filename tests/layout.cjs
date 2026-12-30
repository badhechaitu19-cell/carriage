const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  fs = require("node:fs");
(async () => {
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    let issues = new Set();
    for (const [width, height, ua] of [
      [320, 568, "Android Mobile"],
      [390, 844, "iPhone Mobile"],
      [768, 1024, "Android Tablet"],
      [820, 1180, "iPad"],
      [1024, 768, "Linux"],
      [1110, 900, "Macintosh"],
      [360, 800, "Android Mobile"],
      [769, 700, "Android TV"],
      [1440, 920, "Macintosh"],
      [1280, 900, "Windows"],
      [1280, 720, "PlayStation 4"],
      [1920, 1080, "Tizen SMART-TV"],
      [1920, 1080, "Xbox"]
    ]) {
      const p = await browser.newPage({
        viewport: { width, height },
        userAgent: "Mozilla/5.0 " + ua,
        hasTouch: width < 900
      });
      p.on("pageerror", (e) => issues.add(e.message));
      await p.route("https://layout.invalid/**", (route) =>
        route.request().url().endsWith("/icon.svg")
          ? route.fulfill({
              contentType: "image/svg+xml",
              body: fs.readFileSync("public/icon.svg")
            })
          : route.fulfill({ contentType: "text/html", body: fs.readFileSync("public/index.html") })
      );
      await p.routeWebSocket("**/v2/socket", (ws) =>
        ws.onMessage(() => ws.send(JSON.stringify({ op: "hello", code: "1234", id: "local" })))
      );
      await p.goto("https://layout.invalid/");
      assert.equal(await p.isVisible("#overlay"), !(await p.evaluate(() => profile.tv)));
      assert(
        await p.evaluate(
          () => typeof window.JSZip === "undefined" && typeof window.jsQR === "undefined"
        )
      );
      await p.evaluate(() => {
        loadScanner();
        if (typeof jsQR !== "function") throw Error("scanner unavailable");
        closeModal();
        foundDevices = [{ name: "Nearby device", id: "another" }];
        var x = makePeer("test", true);
        x.name = "Sample receiver";
        paired(x);
        add([new File(["1"], "Test.txt"), new File(["2"], "Second file.txt")]);
        Array.prototype.forEach.call(document.querySelectorAll("details"), function (d) {
          d.open = true;
        });
        $("packAll").click();
        $("bundle").click();
        newFlow(x, "out", "test", [{ name: "Sample", size: 40 }]);
      });
      if (process.env.SCREENSHOTS && [390, 1280].includes(width) && ua !== "PlayStation 4") {
        await p.evaluate(() => {
          renderStep(0, null);
          $("reduce").checked = true;
          hints();
          $("nickname").value = "Studio laptop";
          document.activeElement.blur();
        });
        await p.waitForFunction(() => document.querySelector(".brand img").naturalWidth > 0);
        await p.screenshot({
          path: width === 390 ? "../phone.png" : "screenshots/pair.png",
          fullPage: true
        });
        await p.evaluate(() => renderStep(2, null));
        await p.screenshot({
          path: width === 390 ? "../mobile-share.png" : "screenshots/share.png",
          fullPage: true
        });
      }
      for (const step of [0, 1, 2, 5, 3, 4, 6, 7, 8]) {
        const found = await p.evaluate((step) => {
          renderStep(step === 5 ? 2 : step > 5 ? 0 : step, null);
          if (step === 6) $("editName").click();
          if (step === 7) $("about").click();
          if (step === 8) {
            closeModal();
            authorize(
              { name: "Test device", id: "2222" },
              function () {},
              function () {}
            );
          }
          if (step === 5) switchTab(true);
          var nodes = Array.from(
              (step === 6 || step === 7 ? $("overlay") : document).querySelectorAll(
                "button,input,select,textarea,summary,a"
              )
            )
              .filter((x) => x.offsetWidth && x.offsetHeight)
              .map((x) => ({
                name: x.id || x.textContent.slice(0, 18) || x.type,
                box: x.getBoundingClientRect()
              })),
            bad = [];
          if (document.documentElement.scrollWidth > innerWidth + 1)
            bad.push("overflow " + document.documentElement.scrollWidth);
          nodes.forEach(({ name, box: a }, i) => {
            if (a.right > innerWidth + 1 || a.left < -1) bad.push("outside " + name);
            nodes.slice(i + 1).forEach(({ name: bname, box: b }) => {
              let space = Math.max(
                b.left - a.right,
                a.left - b.right,
                b.top - a.bottom,
                a.top - b.bottom
              );
              if (space < 5.9) bad.push(name + " / " + bname + " " + Math.round(space));
            });
          });
          return bad;
        }, step);
        for (const issue of found) issues.add(step + " " + issue);
      }
      console.log(width, ua);
      await p.context().close();
    }
    console.log([...issues]);
    assert.equal(issues.size, 0);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
