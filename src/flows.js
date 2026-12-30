var batch = null,
  wake = null,
  waking = false;
function alive(t) {
  return t && t.p[t.side] === t;
}
function wakeUp() {
  if (
    !wake &&
    !waking &&
    isTransferring &&
    navigator.wakeLock &&
    document.visibilityState !== "hidden"
  ) {
    waking = true;
    navigator.wakeLock.request("screen").then(
      function (lock) {
        waking = false;
        if (!isTransferring) return lock.release();
        wake = lock;
        lock.addEventListener("release", function () {
          wake = null;
        });
      },
      function () {
        waking = false;
      }
    );
  }
}
document.addEventListener("visibilitychange", wakeUp);
function guard() {
  isTransferring = Object.keys(connectedPeers).some(function (id) {
    var p = connectedPeers[id];
    return !!(p.out || p.inc);
  });
  window.onbeforeunload = isTransferring
    ? function (e) {
        var msg = "Transfer in progress. Leaving now will pause your file transfer.";
        e.returnValue = msg;
        return msg;
      }
    : null;
  document.body.classList.toggle("moving", isTransferring);
  if (isTransferring) wakeUp();
  else if (wake) {
    wake.release();
    wake = null;
  }
}
function newFlow(p, side, id, files) {
  var t = {
    p: p,
    side: side,
    id: id,
    files: files,
    index: 0,
    done: 0,
    bytes: 0,
    total: total(files),
    unit: p.unit,
    updated: Date.now()
  };
  p[side] = t;
  t.row = el("div", null, $("flows"), "item");
  t.label = el("span", null, t.row);
  t.bar = el("progress", null, t.row);
  t.bar.max = 1;
  t.speed = el("small", "Waiting for approval", t.row);
  t.meter = el("progress", null, t.row);
  t.meter.max = 1;
  t.pause = btn(t.row, "Pause", function () {
    pauseFlow(t, !t.paused);
    control(p, { type: "pause", id: t.id, value: t.paused });
  });
  btn(t.row, "Cancel", function () {
    endFlow(t, "Incomplete", true);
  });
  progress(t);
  guard();
  return t;
}
function pauseFlow(t, v) {
  t.paused = v;
  t.pause.textContent = v ? "Resume" : "Pause";
  t.tick = null;
  progress(t);
  if (!v && t.side === "out") pump(t);
}
function progress(t) {
  t.updated = Date.now();
  var amount = t.done + t.bytes;
  var now = t.updated;
  if (!t.tick) {
    t.tick = now;
    t.last = amount;
  }
  if (now - t.tick >= 500) {
    t.rate = ((amount - t.last) * 1000) / (now - t.tick);
    t.tick = now;
    t.last = amount;
  }
  if (t.file) {
    t.meter.value = t.bytes / (t.file.size || 1);
    t.speed.textContent =
      t.file.name +
      " · " +
      (t.index + 1) +
      "/" +
      t.files.length +
      (t.paused
        ? " · Paused"
        : t.rate > 0
          ? " · " + size(t.rate) + "/s · " + Math.ceil((t.total - amount) / t.rate) + "s left"
          : " · Measuring…");
  }
  t.bar.value = t.total ? amount / t.total : 0;
  t.label.textContent =
    (t.side === "inc" ? "From " : "To ") + t.p.name + " · " + size(amount) + " / " + size(t.total);
  if (t.side === "out" && batch) {
    batch.amounts[t.p.id] = amount;
    var n = 0;
    Object.keys(batch.amounts).forEach(function (k) {
      n += batch.amounts[k];
    });
    $("overall").value = n / (batch.total || 1);
  }
}
function cancelBoth(p) {
  if (p.inc) endFlow(p.inc, "Incomplete", true);
  if (p.out) endFlow(p.out, "Incomplete", true);
}
function release(t) {
  if (t.key && locks[t.key] === t && !(t.zip && alive(t))) delete locks[t.key];
  if (t.reader)
    try {
      t.reader.cancel().catch(function () {});
    } catch (e) {}
  t.reader = null;
  clearTimeout(t.timer);
}
function endFlow(t, status, notify) {
  if (!alive(t)) return;
  if (t.side === "inc" && status !== "Completed")
    t.p.stopped = { type: "stop", id: t.id, status: status };
  t.p[t.side] = null;
  if (t.cleanup)
    t.cleanup.forEach(function (entry) {
      if (locks[entry.key] === t) delete locks[entry.key];
    });
  release(t);
  remove(t.row);
  var log = el(
    "div",
    t.p.name + " · " + status + (status === "Completed" ? " · SHA-256 verified" : ""),
    $("results"),
    "item"
  );
  if (t.side === "out" && status === "Incomplete") {
    var rest = t.files.slice(t.bundled ? 0 : t.index);
    btn(log, "Retry unfinished", function () {
      if (batch || packing) return say("Finish the current batch first.");
      var ids = connectedPeers[t.p.id] ? [t.p.id] : recipients();
      if (ids.length !== 1) return say("Pair again and select one recipient.");
      if (ids[0] !== t.p.id && !confirm("Retry to " + connectedPeers[ids[0]].name + "?")) return;
      remove(log);
      startBatch(rest, [], ids);
    });
  }
  remove(t.prompt);
  if (t.writer)
    try {
      t.writer.abort().catch(function () {});
    } catch (e) {}
  if (notify) control(t.p, { type: "stop", id: t.id, status: status });
  if (status !== "Completed")
    t.files.slice(t.zip || t.bundled ? 0 : t.index).forEach(function (f) {
      record(f, t.side === "inc" ? "Received" : "Sent", t.p, status);
    });
  if (t.side === "out" && batch) {
    if (status !== "Completed") batch.failed = true;
    if (!--batch.left) {
      if (!batch.failed) {
        stagedTransferQueue = stagedTransferQueue.filter(function (f) {
          return batch.original.indexOf(f) < 0;
        });
      }
      batch = null;
      show("overall", false);
      draw();
    }
  }
  guard();
  say(t.p.name + " · " + status);
}
function failFlow(t, e) {
  if (alive(t)) {
    endFlow(t, "Incomplete", true);
    error(e || "Transfer interrupted");
  }
}
