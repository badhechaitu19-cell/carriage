var WORKER_URL = "/v2";
var stagedTransferQueue = [],
  connectedPeers = {},
  isTransferring = false;
function $(id) {
  return document.getElementById(id);
}
function el(tag, txt, parent, cls) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (txt !== null) e.textContent = txt;
  if (parent) parent.appendChild(e);
  return e;
}
function btn(parent, txt, fn) {
  var b = el("button", txt, parent);
  b.setAttribute("data-nav", "true");
  b.onclick = fn;
  return b;
}
function empty(e) {
  e.textContent = "";
  return e;
}
function remove(e) {
  if (e && e.parentNode) e.parentNode.removeChild(e);
}
function show(id, on) {
  $(id).hidden = !on;
}
var noticeTimer,
  step = 0,
  previousStep = 0,
  navSession = token(),
  managedHistory = false,
  packing = false;
function say(s) {
  $("notice").textContent = s;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(function () {
    $("notice").textContent = "";
  }, 7000);
}
function error(e) {
  say(String((e && e.message) || e));
}
function read(k, d) {
  try {
    var v = localStorage.getItem(k);
    return v === null ? d : JSON.parse(v);
  } catch (e) {
    return d;
  }
}
function store(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch (e) {
    say("Local storage unavailable. Changes will only last this visit.");
  }
}
function size(n) {
  var i = 0;
  while (n >= 1024 && i < 4) {
    n /= 1024;
    i++;
  }
  return n.toFixed(i ? 1 : 0) + " " + ["B", "KB", "MB", "GB", "TB"][i];
}
function token() {
  var a = new Uint8Array(16),
    s = "",
    i;
  if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(a);
  else throw Error("A secure browser is required");
  for (i = 0; i < a.length; i++) s += ("0" + a[i].toString(16)).slice(-2);
  return s;
}
var ua = navigator.userAgent,
  profile = detectDeviceProfile(),
  base = null,
  savedHandle = null,
  db = null,
  historyRows = read("carriage_history_v1", []),
  lastFocus,
  stopCamera;
function isIOS() {
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
function detectDeviceProfile() {
  var tv =
      /Tizen|Web0S|webOS|BRAVIA|SMART[- _]?TV|SamsungBrowser.*TV|VIDAA|\bAFT[A-Z0-9]+|Silk\/.*TV|\bTCL(?:TV|[- _]TV)|MiTV|MiBOX|SHIELD ANDROID TV|NVIDIA SHIELD|PuffinTV|BrowseHere|TV Bro|JioTV|\bOTTBOX|\bTV Box|\bSet[- ]Top Box|Android.*(?:\bTV\b|AndroidTV|\bATV\b)|AndroidTV|Fire[- ]?TV|Roku|AppleTV|TVOS|Chromecast|CrKey|DTV|NETTV|CE-HTML|\bTV Safari|SmartCast|Vewd|Opera TV|HbbTV|NetCast|Saphi|GoogleTV|Google TV|VIZIO|Titan OS|Hisense|Panasonic.*TV|Philips.*TV/i.test(
        ua
      ),
    ps = /PlayStation/i.test(ua),
    consoleMode = ps || /Xbox/i.test(ua),
    touch = "ontouchstart" in window && window.innerWidth <= 1024,
    limited = tv || consoleMode,
    mobile = isIOS() || /Android|Mobile|Tablet|Quest|Pico/i.test(ua) || touch;
  return {
    tv: tv && !consoleMode,
    limited: limited,
    ps: ps,
    touch: touch && !limited,
    small: mobile || limited,
    game: consoleMode || /Steam Deck|ROG Ally|Legion Go/i.test(ua),
    type: consoleMode ? "Console" : tv ? "Smart TV" : mobile ? "Mobile" : "Computer"
  };
}
function isMobileOrTV() {
  return profile.small;
}
function nav() {
  var list = document.querySelectorAll("button,input:not([type=file]),textarea,a,select,summary");
  for (var i = 0; i < list.length; i++) list[i].setAttribute("data-nav", "true");
}
function modal(title) {
  if ($("overlay").hidden) lastFocus = document.activeElement;
  $("title").textContent = title;
  show("overlay", true);
  $("close").focus();
  return empty($("content"));
}
function closeModal() {
  if (stopCamera) stopCamera();
  show("overlay", false);
  empty($("content"));
  if (lastFocus && lastFocus.offsetWidth) lastFocus.focus();
  else if (profile.limited || profile.game) focusStep();
}
$("close").onclick = closeModal;
function moveSpatialFocus(direction) {
  var focusables = ($("overlay").hidden ? document : $("overlay")).querySelectorAll(
    '[data-nav="true"]:not([disabled])'
  );
  if (!focusables || focusables.length === 0) {
    return;
  }
  var active = document.activeElement;
  var currentRect =
    active && active.getAttribute("data-nav") === "true" ? active.getBoundingClientRect() : null;
  if (!currentRect) {
    for (var j = 0; j < focusables.length; j++) {
      if (focusables[j].offsetWidth) {
        focusables[j].focus();
        break;
      }
    }
    return;
  }
  var cx = currentRect.left + currentRect.width / 2;
  var cy = currentRect.top + currentRect.height / 2;
  var bestEl = null;
  var bestScore = Infinity;
  var i, rect, tx, ty, dx, dy, dist, aligned;
  for (i = 0; i < focusables.length; i++) {
    if (focusables[i] === active) {
      continue;
    }
    rect = focusables[i].getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      continue;
    }
    tx = rect.left + rect.width / 2;
    ty = rect.top + rect.height / 2;
    dx = tx - cx;
    dy = ty - cy;
    aligned = false;
    if (direction === "UP" && dy < -10) {
      aligned = true;
    }
    if (direction === "DOWN" && dy > 10) {
      aligned = true;
    }
    if (direction === "LEFT" && dx < -10) {
      aligned = true;
    }
    if (direction === "RIGHT" && dx > 10) {
      aligned = true;
    }
    if (aligned) {
      dist =
        direction === "UP" || direction === "DOWN"
          ? Math.abs(dy) + Math.abs(dx) * 2.5
          : Math.abs(dx) +
            Math.abs(dy) * 2.5 +
            (rect.top >= currentRect.bottom || rect.bottom <= currentRect.top ? 900 : 0);
      if (dist < bestScore) {
        bestScore = dist;
        bestEl = focusables[i];
      }
    }
  }
  if (bestEl) bestEl.focus();
  else if (direction === "DOWN" || direction === "UP") {
    var scroll = $("overlay").hidden ? window : $("overlay").querySelector("article");
    if (scroll === window) window.scrollBy(0, direction === "DOWN" ? 180 : -180);
    else scroll.scrollTop += direction === "DOWN" ? 180 : -180;
  }
}

function getCategoryFolderName(filename) {
  var dot = filename.lastIndexOf(".");
  var ext = dot !== -1 ? filename.slice(dot + 1).toLowerCase() : "";
  var map = {
    jpg: "Images",
    jpeg: "Images",
    png: "Images",
    gif: "Images",
    webp: "Images",
    svg: "Images",
    bmp: "Images",
    heic: "Images",
    heif: "Images",
    ico: "Images",
    raw: "Images",
    mp4: "Videos",
    mkv: "Videos",
    mov: "Videos",
    avi: "Videos",
    webm: "Videos",
    flv: "Videos",
    wmv: "Videos",
    m4v: "Videos",
    "3gp": "Videos",
    mp3: "Audio",
    wav: "Audio",
    flac: "Audio",
    aac: "Audio",
    ogg: "Audio",
    m4a: "Audio",
    wma: "Audio",
    opus: "Audio",
    pdf: "Documents",
    doc: "Documents",
    docx: "Documents",
    xls: "Documents",
    xlsx: "Documents",
    ppt: "Documents",
    pptx: "Documents",
    txt: "Documents",
    md: "Documents",
    csv: "Documents",
    rtf: "Documents",
    epub: "Documents",
    apk: "Packages",
    pkg: "Packages",
    exe: "Packages",
    msi: "Packages",
    dmg: "Packages",
    deb: "Packages",
    rpm: "Packages",
    iso: "Packages",
    zip: "Packages",
    rar: "Packages",
    "7z": "Packages",
    tar: "Packages",
    gz: "Packages"
  };
  if (Object.prototype.hasOwnProperty.call(map, ext)) return map[ext];
  if (/^(odt|odp|ods|pages|key|numbers|yaml|yml|xml|json|tsv|log|vtt|srt|rtf)$/.test(ext))
    return "Documents";
  var kind = previewType(filename).split("/")[0];
  return { image: "Images", video: "Videos", audio: "Audio", text: "Documents" }[kind] || "Other";
}

function saveBlobToOrganizedFolder(baseDirHandle, filename, blob, onDone, onError) {
  var category = getCategoryFolderName(filename);
  shareFolder(baseDirHandle)
    .then(function (carriageDir) {
      return carriageDir.getDirectoryHandle(category, { create: true });
    })
    .then(function (catDir) {
      return uniqueHandle(catDir, filename, 0).then(function (h) {
        filename = h.name;
        return h;
      });
    })
    .then(function (fileHandle) {
      return fileHandle.createWritable();
    })
    .then(function (writable) {
      return writable
        .write(blob)
        .then(function () {
          return writable.close();
        })
        .catch(function (err) {
          if (writable.abort)
            try {
              writable.abort().catch(function () {});
            } catch (ignore) {}
          throw err;
        });
    })
    .then(function () {
      if (onDone) {
        onDone("Carriage Share/" + category + "/" + filename);
      }
    })
    .catch(function (err) {
      if (onError) {
        onError(err);
      }
    });
}

function shortcutKey() {
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform + " " + navigator.userAgent)
    ? "⌘"
    : "Ctrl";
}
function hints() {
  $("textHelp").textContent = "Type or paste a message. " + shortcutKey() + " + Enter sends it.";
  document.body.className =
    ($("reduce").checked ? "reduce " : "") +
    (profile.touch && !profile.game ? "touch " : "") +
    (profile.limited ? "limited" : "");
  var probe = el("div", null, document.body);
  probe.style.cssText =
    "display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden";
  el("div", null, probe);
  el("div", null, probe);
  if (probe.scrollHeight !== 1) document.body.classList.add("noFlexGap");
  remove(probe);
  $("hint").textContent = profile.game
    ? "D-pad / stick · A / Cross selects · B / Circle goes back · X / Square shows controls"
    : profile.limited
      ? "D-pad moves · OK selects · Back returns · Red shows controls"
      : "WASD / Arrows: Move  •  Enter: Select  •  0-9: Type Code  •  " +
        shortcutKey() +
        "+O: Pick Files";
  $("mode").textContent = "Two-way sharing";
}
function focusPanel(id) {
  if (!$("overlay").hidden) return;
  if (step === 4) {
    $("backFlow").focus();
    return;
  }
  if (step === 3) {
    $("backSettings").focus();
    return;
  }
  if (step === 2) {
    $(id === "send" ? "filesTab" : "backDevices").focus();
    return;
  }
  if (step === 1) {
    $(id === "send" ? "nextShare" : "more").focus();
    return;
  }
  $(id === "send" ? "connect" : "copyCode").focus();
}
var lastInput = "",
  lastTouch = 0;
function inputHint(kind) {
  if (lastInput === kind) return;
  lastInput = kind;
  document.body.setAttribute("data-input", kind);
  $("pairHelp").textContent =
    kind === "keyboard"
      ? "Type the four-digit code and press Enter. Backspace edits it."
      : kind === "mouse"
        ? "Click the keypad or type the four-digit code, then choose Connect."
        : kind === "remote"
          ? "Use the arrows and OK to enter the code or type it with a keyboard."
          : "Enter the other device’s four-digit code.";
}
document.addEventListener(
  "touchstart",
  function () {
    lastTouch = Date.now();
    inputHint("touch");
  },
  true
);
function mouseInput(e) {
  if (Date.now() - lastTouch > 800 && (!e.pointerType || e.pointerType === "mouse"))
    inputHint("mouse");
}
document.addEventListener(window.PointerEvent ? "pointermove" : "mousemove", mouseInput, true);
document.addEventListener(window.PointerEvent ? "pointerdown" : "mousedown", mouseInput, true);
function digit(d) {
  var field = $("digits");
  if (d === "⌫") field.value = field.value.slice(0, -1);
  else if (d === "Clear") field.value = "";
  else if (field.value.length < 4) field.value += d;
}
"1 2 3 4 5 6 7 8 9 Clear 0 ⌫".split(" ").forEach(function (d) {
  btn($("pad"), d, function () {
    digit(d);
  });
});
document.onkeydown = function (e) {
  if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || composingInput) return;
  var k =
      e.keyCode ||
      e.which ||
      {
        Enter: 13,
        Backspace: 8,
        Escape: 27,
        ArrowUp: 38,
        ArrowDown: 40,
        ArrowLeft: 37,
        ArrowRight: 39
      }[e.key],
    a = document.activeElement,
    typing = editingField(a),
    dir = {
      38: "UP",
      87: "UP",
      40: "DOWN",
      83: "DOWN",
      37: "LEFT",
      65: "LEFT",
      39: "RIGHT",
      68: "RIGHT"
    }[k];
  var padAlias = k === 13 ? "ok" : k === 27 || k === 461 || k === 10009 ? "back" : dir;
  if (padAlias && padAlias === lastPadAction && Date.now() - lastPadTime < 100) {
    e.preventDefault();
    return;
  }
  if (dedicatedKey(e, k)) {
    e.preventDefault();
    return;
  }
  var field = $("digits"),
    raw = e.key;
  var number = /^[0-9]$/.test(raw)
    ? raw
    : (!raw || raw === "Unidentified") &&
        !e.shiftKey &&
        ((k >= 48 && k <= 57) || (k >= 96 && k <= 105))
      ? String(k >= 96 ? k - 96 : k - 48)
      : "";
  if (
    step === 2 &&
    !$("textPane").hidden &&
    $("overlay").hidden &&
    (e.ctrlKey || e.metaKey) &&
    !e.altKey &&
    !e.shiftKey
  ) {
    if (k === 13 && a === $("note")) {
      e.preventDefault();
      if (!e.repeat) $("beam").click();
      return;
    }
    if (!typing && [65, 67, 86, 88, 89, 90].indexOf(k) >= 0) {
      if (k === 67 && window.getSelection && String(window.getSelection())) return;
      $("note").focus();
    }
    return;
  }
  var pairing = step === 0 && $("overlay").hidden && !e.ctrlKey && !e.altKey && !e.metaKey;
  if (pairing && (!typing || a === field) && a.tagName !== "SELECT") {
    if (number !== "" || k === 8 || (k === 13 && a === field)) inputHint("keyboard");
    else if (profile.limited && (dir || k === 13)) inputHint("remote");
    if (number !== "") {
      if (a === field && raw === number && !e.repeat) return;
      e.preventDefault();
      if (e.repeat) return;
      var start =
        a === field && typeof field.selectionStart === "number"
          ? field.selectionStart
          : field.value.length;
      var end = a === field && typeof field.selectionEnd === "number" ? field.selectionEnd : start;
      if (a !== field) field.focus();
      if (field.value.length < 4 || start !== end) {
        field.value = field.value.slice(0, start) + number + field.value.slice(end);
        try {
          field.setSelectionRange(start + 1, start + 1);
        } catch (err) {}
      }
      return;
    }
    if (k === 8 && a !== field && field.value) {
      e.preventDefault();
      digit("⌫");
      field.focus();
      return;
    }
    if (k === 13 && a === field) {
      e.preventDefault();
      if (!e.repeat) $("connect").click();
      return;
    }
  }
  if (/^(VIDEO|AUDIO)$/.test(a.tagName) && (k === 13 || k === 37 || k === 39)) return;
  if (a.tagName === "PRE" && (k === 38 || k === 40)) {
    if (
      (k === 38 && a.scrollTop > 0) ||
      (k === 40 && a.scrollTop + a.clientHeight < a.scrollHeight - 1)
    )
      return;
  }
  if (a.tagName === "SELECT" && k !== 27) return;
  if (k === 9 && !$("overlay").hidden) {
    var nodes = $("overlay").querySelectorAll("button,a,input,textarea"),
      first = nodes[0],
      last = nodes[nodes.length - 1];
    if (e.shiftKey && a === first) {
      last.focus();
      e.preventDefault();
    } else if (!e.shiftKey && a === last) {
      first.focus();
      e.preventDefault();
    }
    return;
  }
  if (k === 8 && !typing) {
    if (!e.repeat) remoteBack();
  } else if (
    !typing &&
    (e.ctrlKey || e.metaKey) &&
    k === 79 &&
    $("overlay").hidden &&
    !(step === 2 && !$("textPane").hidden)
  )
    $("pick").click();
  else if (
    typing &&
    !((profile.limited || profile.game) && a.tagName === "INPUT" && (k === 38 || k === 40))
  )
    return;
  else if (e.ctrlKey || e.metaKey || e.altKey) return;
  else if (dir) remoteAction(dir);
  else if (k === 13) {
    if (!e.repeat) remoteAction("ok");
  } else return;
  e.preventDefault();
};
function persistHistory() {
  store("carriage_history_v1", historyRows);
}
function record(file, direction, p, status) {
  historyRows.unshift({
    id: token(),
    timestamp: Date.now(),
    filename: file.name,
    category: file.category || getCategoryFolderName(file.name),
    size: file.size,
    direction: direction,
    peerName: p.name,
    status: status
  });
  persistHistory();
}
$("historyBtn").onclick = function render() {
  var c = modal("Transfer history");
  el("p", "History lists transfers. Saved files holds browser copies separately.", c);
  btn(c, "Saved files", libraryList);
  btn(c, "Clear All History", function () {
    if (confirm("Clear all transfer history?")) {
      historyRows = [];
      persistHistory();
      render();
    }
  });
  if (!historyRows.length) el("p", "No transfers yet.", c);
  historyRows.forEach(function (r) {
    var row = el("div", null, c, "row item");
    el(
      "span",
      r.filename +
        " · " +
        r.status +
        "\n" +
        r.direction +
        " · " +
        r.peerName +
        " · " +
        r.category +
        " · " +
        size(r.size) +
        "\n" +
        new Date(r.timestamp).toLocaleString(),
      row
    );
    btn(row, "×", function () {
      historyRows.splice(historyRows.indexOf(r), 1);
      persistHistory();
      remove(row);
    }).setAttribute("aria-label", "Delete " + r.filename);
  });
};
var legal = [
  [
    "About Carriage",
    "Carriage Public Alpha 0.2.0 shares files and text without an account. Created by Chaitanya under the MIT License."
  ],
  [
    "Open-Source Dependencies",
    "Native WebRTC, QRCode.js (MIT), JSZip (MIT), jsQR (Apache 2.0) and js-sha256 (MIT). Cloudflare provides signaling, discovery and fallback transfers."
  ],
  [
    "Privacy Policy",
    "Direct WebRTC uses DTLS. The fallback service can read relayed content. Nearby shares your chosen name and coarse device hints with active browsers on a matching public network. Pairing codes are private to you and recipients of your requests. Hosting and STUN providers see connection metadata. This browser stores preferences, history, partial downloads and files you choose to keep. Anyone using this profile can open Saved files. Clear site data to remove them. Only pair with people you trust."
  ],
  [
    "Terms of Use",
    "Share only files you are authorized to distribute. Verify senders before accepting and inspect downloads before opening. Browser limits and network policies apply. MIT software is provided as is, without warranty. The author accepts no liability for claims, damages or other liability arising from use."
  ]
];
$("about").onclick = function () {
  var c = modal("About & Legal"),
    tabs = el("div", null, c, "row"),
    body = el("div", null, c);
  tabs.setAttribute("role", "tablist");
  body.setAttribute("role", "tabpanel");
  legal.forEach(function (tab, i) {
    var b = btn(tabs, tab[0], function () {
      empty(body);
      el("h3", tab[0], body);
      el("p", tab[1], body);
      for (var j = 0; j < tabs.children.length; j++) {
        tabs.children[j].setAttribute("aria-selected", String(j === i));
        tabs.children[j].className = j === i ? "primary" : "";
      }
    });
    b.setAttribute("role", "tab");
    if (i === 0) b.click();
  });
};
var helpText = [
  "TV preview opens compatible photos, text, audio and video on this page. Press View or Play with your remote. Choose Keep in browser to reopen files under Saved files. For permanent storage choose a writable folder in Settings, including a USB drive if listed.",
  "Open www.carriageshare.pages.dev on both screens. Scan a QR or enter the other code. Verify the pairing request before accepting. Add files, folders or a note and choose Send All or Send Text / Link. Keep both tabs open. To resume, pair again and resend the same unchanged file.",
  "In Settings, choose a writable parent folder to create Carriage Share and sort files by category. Some browsers require permission again after a reload. Browser downloads may require a second click.",
  "Nearby is an estimate. Devices need Carriage open. Use the code if a VPN or mobile network separates your devices.",
  "Relay transfers are readable by the service. Use direct connections for sensitive content. Keep tabs awake and allow browser downloads.",
  "TVs and consoles can send files if the browser opens a file picker. Choose Controls for remote buttons and shortcuts. If downloads are unavailable, turn on in-page preview in Settings."
];
$("help").onclick = function () {
  var c = modal("Help");
  helpText.forEach(function (t) {
    el("p", t, c);
  });
};
