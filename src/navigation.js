var myCode = "••••",
  owner = token(),
  relayReady = false,
  attempts = {},
  localUrl = location.href.split(/[?#]/)[0],
  pending = {};
function suggestedName() {
  if (profile.ps) return /PlayStation 5/i.test(ua) ? "PlayStation 5" : "PlayStation";
  if (/Xbox/i.test(ua)) return "Xbox";
  if (isIOS()) return /iPhone/.test(ua) ? "iPhone" : "iPad";
  if (profile.limited)
    return /Tizen/i.test(ua) ? "Samsung TV" : /webos|web0s/i.test(ua) ? "LG TV" : "Smart TV";
  if (/Windows/i.test(ua)) return "Windows · " + group.slice(0, 4).toUpperCase();
  if (/Android/i.test(ua)) {
    var model = ua.match(/Android [^;]+;\s*([^;)]+?)(?: Build\/|\))/i);
    return model && model[1].length > 2 ? model[1] : "Android device";
  }
  if (/Macintosh/i.test(ua)) return "Mac";
  if (/CrOS/.test(ua)) return "Chromebook";
  if (/Linux/.test(ua)) return "Linux PC";
  return "Browser device";
}
function updateIdentity() {
  $("myIdentity").textContent = nickname() + " · " + myCode;
  Object.keys(connectedPeers).forEach(function (id) {
    control(connectedPeers[id], { type: "name", name: nickname() });
  });
  if (WORKER_URL) discover();
}
$("editName").onclick = function () {
  var c = modal("Device name"),
    field = el("input", null, c, "full");
  field.setAttribute("aria-label", "New device name");
  field.value = nickname();
  field.maxLength = 50;
  var save = btn(c, "Save name", function () {
    $("nickname").value = field.value.trim() || suggestedName();
    $("nickname").onchange();
    closeModal();
  });
  save.className = "primary full";
  nav();
  field.select();
};
function nickname() {
  return $("nickname").value.trim().slice(0, 50) || suggestedName();
}
function renderCode() {
  $("code").textContent = myCode;
  var qr = empty($("qr")),
    w = profile.limited ? 236 : 172;
  if (!relayReady) return;
  try {
    if (typeof QRCode !== "undefined") {
      new QRCode(qr, {
        text: localUrl + "#join=" + myCode,
        width: w,
        height: w,
        colorDark: "#000000",
        colorLight: "#ffffff",
        correctLevel: QRCode.CorrectLevel.M
      });
      return;
    }
  } catch (e) {}
  qr.textContent = myCode;
}
$("share").onclick = function () {
  if (relayReady) copy(localUrl + "#join=" + myCode);
};
function switchTab(text) {
  text = !!text;
  show("filesPane", !text);
  show("textPane", text);
  $("filesTab").setAttribute("aria-pressed", String(!text));
  $("textTab").setAttribute("aria-pressed", String(text));
}
$("filesTab").onclick = function () {
  switchTab(false);
};
$("textTab").onclick = function () {
  switchTab(true);
  $("note").focus();
};
// Keep one live connection and the same form/file nodes while navigating.
function updateSteps() {
  var ids = recipients(),
    any = Object.keys(connectedPeers).length;
  show("pairNav", step === 0 && !!(any || stagedTransferQueue.length || $("note").value));
  $("nextShare").disabled = !ids.length && !stagedTransferQueue.length && !$("note").value;
  $("recap").textContent = ids.length
    ? "To " +
      ids
        .map(function (id) {
          return connectedPeers[id].name;
        })
        .join(", ")
    : "No recipient selected. Go back to choose a device.";
  if (!any) $("targets").textContent = "No one is connected. Add a device to send your files.";
}
function renderStep(next, back) {
  step = next;
  show("receive", next === 0);
  show("send", next === 0);
  show("board", next === 1);
  show("compose", next === 2);
  show("settings", next === 3);
  show("transfers", next === 4);
  $(next === 1 ? "nearHome" : "nearStart").appendChild($("nearPanel"));
  updateSteps();
  var page = $("main");
  page.className = next ? "single" : "";
  if (back !== null) {
    void page.offsetWidth;
    page.className += back ? " back" : " forward";
    if ($("overlay").hidden) {
      window.scrollTo(0, 0);
      if (profile.game || profile.limited) focusStep();
      else page.focus();
    }
  }
}
function navigate(next) {
  if (next === step) return;
  previousStep = step;
  if (managedHistory)
    try {
      history.pushState({ carriage: navSession, step: next, from: step }, "", location.href);
    } catch (e) {
      managedHistory = false;
    }
  renderStep(next, false);
}
function backStep() {
  if (!step) return;
  if (
    managedHistory &&
    history.state &&
    history.state.carriage === navSession &&
    typeof history.state.from === "number"
  ) {
    history.back();
    return;
  }
  renderStep(step >= 3 ? previousStep : step - 1, true);
}
function setupSteps() {
  try {
    history.replaceState({ carriage: navSession, step: 0 }, "", location.href);
    managedHistory = true;
  } catch (e) {}
  window.addEventListener("popstate", function (e) {
    if (!e.state || e.state.carriage !== navSession) return;
    if (!$("overlay").hidden) closeModal();
    var next = e.state.step;
    previousStep = e.state.from || 0;
    renderStep(next, next < step || step === 3);
  });
  renderStep(0, null);
}
$("settingsBtn").onclick = function () {
  if (step === 3) backStep();
  else navigate(3);
};
$("backSettings").onclick = $("backDevices").onclick = $("backPair").onclick = backStep;
$("more").onclick = function () {
  navigate(0);
  setTimeout(function () {
    if (step === 0) $("digits").select();
  }, 300);
};
$("returnBoard").onclick = function () {
  navigate(1);
};
$("nextShare").onclick = function () {
  navigate(2);
};
function recipients() {
  return Object.keys(connectedPeers).filter(function (id) {
    return connectedPeers[id].selected !== false;
  });
}
function zipName(value) {
  return (
    safeName(
      value
        .trim()
        .replace(/(\.zip)+$/i, "")
        .trim() || "Carriage_Batch"
    ) + ".zip"
  );
}
function targets() {
  $("myIdentity").textContent = nickname() + " · " + myCode;
  var current = document.activeElement,
    restore = current && current.getAttribute("data-peer-focus");
  var area = empty($("targets"));
  Object.keys(connectedPeers).forEach(function (id) {
    var p = connectedPeers[id],
      row = el("div", null, area, "device"),
      label = el("label", null, row),
      check = el("input", null, label);
    check.setAttribute("data-peer-focus", "select" + id);
    check.type = "checkbox";
    check.setAttribute("data-nav", "true");
    check.checked = p.selected !== false;
    check.onchange = function () {
      p.selected = this.checked;
      updateSteps();
    };
    el("span", (p.kind === "tv" ? "TV · " : p.kind === "mobile" ? "▯ " : "▣ ") + p.name, label);
    el(
      "small",
      p.relay ? (polling ? "HTTPS relay" : "WebSocket relay") : p.channels.length + " ch · Direct",
      label
    );
    btn(row, "×", function () {
      if (!(p.inc || p.out) || confirm("Cancel active transfer?")) {
        control(p, { type: "bye" });
        disconnect(p);
      }
    }).setAttribute("aria-label", "Disconnect " + p.name);
    row.lastChild.setAttribute("data-peer-focus", "disconnect" + id);
    if (restore === "select" + id) check.focus();
    else if (restore === "disconnect" + id) row.lastChild.focus();
  });
  online();
  listNearby();
  updateSteps();
}
function disconnect(p) {
  if (connectedPeers[p.id] !== p) return;
  signal({ op: "leave", to: p.id });
  if (p.inc) endFlow(p.inc, "Incomplete", false);
  if (p.out) endFlow(p.out, "Incomplete", false);
  Object.keys(p.notes).forEach(function (k) {
    noteRecord(p, p.notes[k], "Sent", "Incomplete");
  });
  delete connectedPeers[p.id];
  p.dead = true;
  if (p.conn) p.conn.close();
  targets();
  guard();
  say(p.name + " disconnected. Pair again and resend unchanged files to resume.");
}
function paired(p) {
  if (connectedPeers[p.id] || p.dead) return;
  delete attempts[p.id];
  delete pending[p.id];
  p.trusted = true;
  p.notes = Object.create(null);
  p.seen = Date.now();
  if (step === 2 && Object.keys(connectedPeers).length) p.selected = false;
  connectedPeers[p.id] = p;
  if (step === 0) navigate(1);
  targets();
  say("Connected to " + p.name);
}
function makePeer(id, relay) {
  return {
    id: id,
    relay: relay,
    channels: [],
    queue: [],
    key: token(),
    small: isMobileOrTV(),
    unit: isMobileOrTV() ? 16384 : 65536
  };
}
