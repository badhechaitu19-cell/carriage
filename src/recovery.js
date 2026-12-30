// Retain only an in-progress, approved download across a same-tab reload.
// The hub must still authorize both peers. A pairing code alone cannot restore it.
var restoreKey = "carriage.active.v2",
  resumeState = null;
try {
  var savedState = JSON.parse(sessionStorage.getItem(restoreKey) || "null");
  sessionStorage.removeItem(restoreKey);
  var navEntry = performance.getEntriesByType("navigation")[0];
  if (
    savedState &&
    navEntry &&
    navEntry.type === "reload" &&
    Date.now() - savedState.time < 40000
  ) {
    resumeState = savedState;
    owner = savedState.owner;
  }
} catch (e) {}
window.addEventListener("pagehide", function (e) {
  if (e.persisted) return;
  var active = {};
  Object.keys(connectedPeers).forEach(function (id) {
    var p = connectedPeers[id],
      t = p.inc;
    if (
      !t ||
      !t.accepted ||
      !t.receiving ||
      t.finalizing ||
      t.paused ||
      t.dir ||
      t.zip ||
      !t.db ||
      !t.file ||
      t.files.length !== 1
    )
      return;
    active[id] = {
      id: t.id,
      firstIndex: t.firstIndex,
      unit: t.unit,
      preview: t.preview,
      keep: t.keep,
      file: t.file,
      name: p.name,
      kind: p.kind
    };
  });
  try {
    if (Object.keys(active).length)
      sessionStorage.setItem(
        restoreKey,
        JSON.stringify({ time: Date.now(), owner: owner, id: ownId, active: active })
      );
  } catch (e) {}
});
function recoverSession() {
  Object.keys(connectedPeers).forEach(function (id) {
    var p = connectedPeers[id];
    if (p.relay) syncTransfer(p);
  });
  if (!resumeState) return;
  if (ownId !== resumeState.id) {
    resumeState = null;
    return say("The session expired. Pair again to resume.");
  }
  function request() {
    if (!resumeState) return;
    var ids = Object.keys(resumeState.active);
    if (!ids.length) {
      resumeState = null;
      return;
    }
    if (Date.now() - resumeState.time > 40000) {
      resumeState = null;
      return say("The sender did not respond. Pair again to resume.");
    }
    if (db && relayReady)
      ids.forEach(function (id) {
        var t = resumeState.active[id];
        signal({
          op: "control",
          to: id,
          data: { type: "restore", id: t.id, digest: t.file.digest }
        });
      });
    setTimeout(request, db ? 2500 : 250);
  }
  if (!resumeState.started) {
    resumeState.started = true;
    request();
  }
}
function acceptRecovery(id, m) {
  var entry = resumeState && resumeState.active[id];
  if (
    !entry ||
    Date.now() - resumeState.time > 40000 ||
    entry.id !== m.id ||
    entry.file.digest !== m.digest ||
    !db
  )
    return;
  delete resumeState.active[id];
  var p = makePeer(id, true);
  p.name = entry.name;
  p.kind = entry.kind;
  p.small = entry.unit === 16384;
  p.unit = entry.unit;
  paired(p);
  var t = newFlow(p, "inc", entry.id, [entry.file]);
  t.firstIndex = entry.firstIndex;
  t.preview = !!entry.preview || previewMode();
  t.keep = t.preview && entry.keep === true && $("keepLocal").checked;
  t.db = db;
  t.accepted = true;
  navigate(4);
  receiveFile(t);
}
function syncTransfer(p) {
  var t = p.out;
  if (!t || t.paused || !relayReady) return;
  t.lastProbe = Date.now();
  signal({ op: "control", to: p.id, data: { type: "sync", id: t.id, index: t.index } });
}
function recoverMessage(p, m) {
  var t = p.out,
    r = p.inc;
  if (m.type === "restore") {
    if (!t || t.paused || t.id !== m.id || t.files.length !== 1 || t.files[0].digest !== m.digest)
      return;
    if (!t.restoring) {
      t.restoring = true;
      p.relay = true;
      targets();
      if (p.conn) {
        p.conn.close();
        p.conn = null;
      }
      release(t);
      t.epoch = (t.epoch || 0) + 1;
      t.file = null;
      t.reading = false;
      t.unconfirmed = {};
    }
    signal({ op: "control", to: p.id, data: { type: "restore-ok", id: t.id, digest: m.digest } });
    return;
  }
  if (m.type === "missing") {
    if (t && t.id === m.id && t.offer && !t.restoring && !t.paused) control(p, t.offer);
    return;
  }
  if (m.type === "sync") {
    if (p.stopped && p.stopped.id === m.id) return control(p, p.stopped);
    if (!r && m.index === 0 && (!p.saved || p.saved.id !== m.id))
      return control(p, { type: "missing", id: m.id });
    if (p.saved && p.saved.id === m.id && p.saved.index === m.index) return control(p, p.saved);
    if (!r || r.id !== m.id || r.index !== m.index || !r.receiving || r.paused) return;
    if (r.selection && r.index === 0) control(p, r.selection);
    return control(p, { type: "repair", id: r.id, index: r.index, next: r.next, bundled: !!r.zip });
  }
  if (
    m.type !== "repair" ||
    !t ||
    t.paused ||
    t.id !== m.id ||
    t.index !== m.index ||
    typeof m.next !== "number" ||
    m.next % 1 !== 0 ||
    m.next < 0
  )
    return;
  if (!t.file) {
    t.bundled = !!m.bundled;
    return startSending(t, m.next);
  }
  if (m.next < t.acked || m.next > t.cursor) return;
  message(p, { type: "ack", id: t.id, index: t.index, next: m.next });
  // Resend just the gap at the head of the receiver's contiguous checkpoint.
  for (var i = m.next; i < Math.min(t.cursor, m.next + 4); i++) {
    if (!t.unconfirmed[i]) continue;
    var channel = p.channels[i % p.channels.length];
    if (!p.relay && channel && channel.readyState === "open") {
      try {
        channel.send(t.unconfirmed[i]);
        continue;
      } catch (e) {}
    }
    enqueue(p, t.unconfirmed[i]);
  }
}
