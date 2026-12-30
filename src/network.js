function deviceHint() {
  var family = isIOS()
    ? "ios"
    : /Windows/i.test(ua)
      ? "win"
      : /Android/i.test(ua)
        ? "and"
        : /Mac/i.test(ua)
          ? "mac"
          : /Linux/i.test(ua)
            ? "linux"
            : profile.type;
  var screen = window.screen || {},
    a = Math.round((screen.width || 0) / 16),
    b = Math.round((screen.height || 0) / 16);
  return family + "-" + Math.min(a, b) + "x" + Math.max(a, b);
}
var foundDevices = [];
function authorize(p, yes, no) {
  var row = el("div", null, $("offers"), "item");
  p.prompt = row;
  el("h3", "Pair with " + p.name + " (" + p.id + ")?", row);
  el("p", "Check that this code matches the other screen.", row);
  var timer = setTimeout(reject, 60000);
  function reject() {
    clearTimeout(timer);
    remove(row);
    no();
  }
  var b = btn(row, "Pair", function () {
    clearTimeout(timer);
    remove(row);
    yes();
  });
  b.className = "primary";
  btn(row, "Decline", reject);
  btn(row, "Block", function () {
    p.block = true;
    reject();
  });
  say("Pairing request from " + p.name);
  if ($("overlay").hidden) {
    b.focus();
    window.scrollTo(0, 0);
  }
}
$("connect").onclick = function () {
  connect($("digits").value);
};

var group = read("carriage_browser", null) || token(),
  sock,
  mail = [],
  polling = false,
  lastSignal = 0,
  retries = 0,
  retryTimer,
  ownId,
  joining,
  nearKey;
store("carriage_browser", group);
function smallDevice() {
  return (
    $("speed").value === "low" ||
    ($("speed").value !== "max" &&
      (isMobileOrTV() ||
        navigator.deviceMemory <= 2 ||
        navigator.hardwareConcurrency <= 2 ||
        (navigator.connection && navigator.connection.saveData) ||
        false))
  );
}
function helloData() {
  return {
    op: "hello",
    group: group,
    secret: owner,
    name: nickname(),
    small: smallDevice(),
    kind: profile.tv ? "tv" : isMobileOrTV() ? "mobile" : "computer",
    hint: deviceHint(),
    visible: !$("private").checked
  };
}
function discover() {
  if (relayReady) signal(helloData());
}
function online() {
  var n = Object.keys(connectedPeers).length,
    status = $("status");
  var recovering =
    !relayReady &&
    Object.keys(connectedPeers).some(function (id) {
      return connectedPeers[id].relay;
    });
  status.textContent = recovering
    ? "Restoring connection…"
    : n
      ? n + " device" + (n === 1 ? "" : "s") + " connected"
      : relayReady
        ? "Ready to pair"
        : retries >= 3
          ? "Reconnecting…"
          : "Connecting…";
  status.className = !recovering && (n || relayReady) ? "ok" : "";
  $("diag").textContent =
    (relayReady ? (polling ? "HTTPS polling" : "WebSocket") : "Waiting for server") +
    " · " +
    n +
    " connected · " +
    (window.RTCPeerConnection ? "WebRTC available" : "Relay only") +
    " · " +
    (db ? "Checkpoints enabled" : "Memory only");
  $("connect").disabled = !relayReady;
}
function listNearby() {
  var same = false,
    devices = foundDevices.filter(function (d) {
      if (connectedPeers[d.id] || d.id === ownId) return false;
      if (d.hint === deviceHint()) {
        same = true;
        return $("similar").checked;
      }
      return true;
    });
  show("similarRow", same);
  var next = JSON.stringify(devices);
  if (nearKey === next) return;
  nearKey = next;
  var area = empty($("near"));
  if (!devices.length) el("small", "Open Carriage on both screens or enter a code.", area);
  devices.forEach(function (d) {
    btn(
      area,
      (d.kind === "tv" ? "TV · " : d.kind === "mobile" ? "▯ " : "▣ ") + d.name,
      function () {
        connect(null, d.id);
      }
    );
  });
}
$("similar").onchange = listNearby;
function connect(code, id) {
  if (!relayReady) return say("Waiting for the connection…");
  if (!id && (!/^\d{4}$/.test(code) || code === myCode))
    return say("Enter the other device’s code.");
  signal({ op: "ask", code: code, to: id });
  say("Waiting for approval on the other screen…");
}
function signal(m) {
  if (polling) {
    if (!relayReady && mail.length >= 64) return;
    mail.push(m);
    pollSoon(0);
    return;
  }
  if (relayReady && sock && sock.readyState === 1) {
    sock.send(JSON.stringify(m));
    return;
  }
  if (mail.length < 64) mail.push(m);
}
var greetingTimer,
  activePoll,
  waiting = false,
  pollTimer;
function pollSoon(delay) {
  if (!waiting) {
    clearTimeout(pollTimer);
    pollTimer = setTimeout(poll, delay);
  }
}
function poll() {
  if (!polling || waiting) return;
  waiting = true;
  var x = new XMLHttpRequest(),
    items = mail.splice(0, 8);
  x.open("POST", "/v2/poll");
  activePoll = x;
  x.timeout = relayReady ? 10000 : 4500;
  x.setRequestHeader("Content-Type", "application/json");
  x.onloadend = function () {
    if (activePoll !== x) return;
    activePoll = null;
    waiting = false;
    if (x.status === 200) {
      try {
        var replies = JSON.parse(x.responseText);
        replies.forEach(dispatch);
        if (
          !relayReady &&
          !replies.some(function (m) {
            return m.op === "reset";
          })
        )
          throw Error("No greeting");
        retries = 0;
        return pollSoon(mail.length ? 0 : isTransferring ? 80 : 1800);
      } catch (e) {}
    }
    // Neither Carriage handler emits a 404. An edge route miss did not
    // deliver this batch. Preserve order, including pairing and SDP/ICE.
    if (x.status === 404) {
      retries++;
      mail = items.concat(mail).slice(0, 64);
      if (retries >= 2) {
        relayReady = false;
        online();
      }
      if (
        !relayReady &&
        !mail.some(function (item) {
          return item.op === "hello";
        })
      )
        mail.unshift(helloData());
      pollSoon(Math.min(5000, 250 * Math.pow(2, Math.min(5, retries - 1))) + Math.random() * 150);
      return;
    }
    relayReady = false;
    retries++;
    online();
    // A POST may have reached the server. Replay only idempotent messages.
    mail = items
      .filter(function (m) {
        return (
          m.op === "chunk" ||
          (m.op === "control" && /^(ack|saved|resume-ack|sync|restore)$/.test(m.data.type))
        );
      })
      .concat(mail)
      .slice(0, 64);
    mail.unshift(helloData());
    pollSoon(Math.min(8000, 500 * retries));
  };
  x.send(JSON.stringify({ secret: owner, items: items }));
}
// One transport owns the session. A stalled close must never delay fallback.
function abandonSocket(w, immediate) {
  if (!w || sock !== w) return;
  clearTimeout(greetingTimer);
  clearTimeout(retryTimer);
  sock = null;
  w.onclose = w.onmessage = w.onopen = w.onerror = null;
  try {
    w.close();
  } catch (e) {}
  foundDevices = [];
  listNearby();
  relayReady = false;
  retries++;
  online();
  if (immediate || retries >= 2) return usePolling();
  retryTimer = setTimeout(startPeer, 350 + Math.random() * 200);
}
function usePolling() {
  if (polling) return;
  polling = true;
  mail.unshift(helloData());
  pollSoon(0);
}
function startPeer() {
  clearTimeout(retryTimer);
  if (polling || sock) return;
  if (!window.WebSocket) return usePolling();
  var w;
  try {
    w = sock = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/v2/socket"
    );
  } catch (e) {
    return usePolling();
  }
  greetingTimer = setTimeout(function () {
    abandonSocket(w, true);
  }, 3500);
  w.onopen = function () {
    if (w === sock) w.send(JSON.stringify(helloData()));
  };
  w.onmessage = function (e) {
    if (w !== sock) return;
    var m;
    try {
      m = JSON.parse(e.data);
    } catch (err) {
      return abandonSocket(w, true);
    }
    if (m.op === "hello") clearTimeout(greetingTimer);
    dispatch(m);
  };
  w.onclose = w.onerror = function () {
    abandonSocket(w, false);
  };
}
function dispatch(m) {
  lastSignal = Date.now();
  if (m.op === "hello") {
    if (ownId && ownId !== m.id)
      Object.keys(connectedPeers).forEach(function (k) {
        if (connectedPeers[k].relay) disconnect(connectedPeers[k]);
      });
    var rejoined = !relayReady;
    ownId = m.id;
    relayReady = true;
    retries = 0;
    myCode = m.code;
    renderCode();
    targets();
    if (!polling) mail.splice(0).forEach(signal);
    if (rejoined) recoverSession();
    if (joining) {
      var c = joining;
      joining = null;
      connect(c);
    }
    return;
  }
  if (m.op === "reset") {
    relayReady = false;
    online();
    mail.unshift(helloData());
    return;
  }
  if (m.op === "list") {
    foundDevices = m.devices;
    return listNearby();
  }
  if (m.op === "request") {
    var req = { id: m.code, name: m.name };
    return authorize(
      req,
      function () {
        signal({ op: "answer", to: m.from, ok: true });
      },
      function () {
        signal({ op: "answer", to: m.from, block: req.block });
      }
    );
  }
  var p = connectedPeers[m.from];
  if (m.op === "paired" && !p) {
    p = makePeer(m.from, true);
    p.name = m.name;
    p.kind = m.kind;
    p.initiator = m.initiator;
    p.small = m.low;
    p.unit = p.small ? 16384 : 61440;
    paired(p);
    openDirect(p);
    return;
  }
  if (!p && m.op === "control" && m.data && m.data.type === "restore-ok")
    return acceptRecovery(m.from, m.data);
  if (!p) {
    var reason = {
      slow: "Please wait before trying again.",
      declined: "Pairing declined.",
      busy: "Busy. Try again shortly.",
      unavailable: "Device unavailable. Check the code."
    };
    if (reason[m.op]) say(reason[m.op]);
    return;
  }
  p.seen = Date.now();
  if (m.op === "left") return disconnect(p);
  if (m.op === "rtc") return rtc(p, m.data);
  if (m.op === "control") return message(p, m.data);
  if (m.op === "chunk") {
    var str = atob(m.data),
      bytes = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i);
    frame(p, bytes.buffer);
  }
}
function control(p, m) {
  if (!p.relay && p.ctrl && p.ctrl.readyState === "open") {
    try {
      p.ctrl.send(JSON.stringify(m));
      return;
    } catch (e) {}
  }
  signal({ op: "control", to: p.id, data: m });
}
function enqueue(p, packet) {
  var a = new Uint8Array(packet),
    s = "";
  for (var i = 0; i < a.length; i += 4096)
    s += String.fromCharCode.apply(null, a.subarray(i, i + 4096));
  signal({ op: "chunk", to: p.id, data: btoa(s) });
}
function wakeConnection() {
  if (polling) {
    if (
      !relayReady &&
      !waiting &&
      !mail.some(function (m) {
        return m.op === "hello";
      })
    )
      mail.unshift(helloData());
    pollSoon(0);
  } else if (!sock) startPeer();
  else if (sock.readyState >= 2) abandonSocket(sock, false);
  else if (relayReady) {
    var stamp = lastSignal,
      current = sock;
    signal({ op: "pulse" });
    setTimeout(function () {
      if (lastSignal === stamp && current === sock) abandonSocket(current, false);
    }, 3500);
  }
}
window.addEventListener("online", wakeConnection);
window.addEventListener("pageshow", function (e) {
  if (e.persisted) wakeConnection();
});
document.addEventListener("visibilitychange", function () {
  if (!document.hidden) wakeConnection();
});
