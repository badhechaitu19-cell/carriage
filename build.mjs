import { readFileSync, writeFileSync, copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const read = (f) => readFileSync("src/" + f, "utf8");
mkdirSync("public", { recursive: true });
const scripts = [
  "vendor/qrcode.min",
  "vendor/jsQR",
  "vendor/jszip.min",
  "vendor/sha256.min",
  "core",
  "input",
  "controls",
  "queue",
  "storage",
  "library",
  "viewer",
  "flows",
  "receive",
  "send",
  "messages",
  "navigation",
  "network",
  "direct",
  "recovery",
  "start"
];
// Postpone initialization of optional libraries until a user needs them.
function browserScript(f) {
  const js = read(f + ".js").replace(/<\/script/gi, "<\\/script");
  if (f === "vendor/jsQR") return "function loadScanner(){if(window.jsQR)return;\n" + js + "\n}";
  if (f === "vendor/jszip.min")
    return "function loadArchive(){if(window.JSZip)return;\n" + js + "\n}";
  return js;
}
const build = readFileSync("VERSION", "utf8").trim();
if (!read("sw.js").includes("carriage-shell-" + build + '"'))
  throw Error("Service worker version mismatch");
const html = read("index.html")
  .replaceAll("__BUILD__", build)
  .replace(
    '<link rel="stylesheet" href="style.css" />',
    () => "<style>" + read("style.css") + "</style>"
  )
  .replace("<!-- scripts -->", () =>
    scripts.map((f) => "<script>\n" + browserScript(f) + "\n</script>").join("\n")
  );
if (!html.includes("<style>") || !html.includes("<script>")) throw Error("Missing assets");
writeFileSync("public/index.html", html);
for (const file of ["manifest.json", "icon.svg", "sw.js"])
  copyFileSync("src/" + file, "public/" + file);
writeFileSync(
  "public/NOTICE.txt",
  readdirSync("src/vendor")
    .filter((f) => f.endsWith(".txt"))
    .map((f) => f + "\n" + read("vendor/" + f))
    .join("\n\n")
);
