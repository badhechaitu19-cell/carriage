function startBatch(files, original, ids) {
  packing = true;
  draw();
  navigate(4);
  var status = el("p", "Preparing checksums…", $("flows")),
    i = 0;
  function failed(e) {
    packing = false;
    remove(status);
    draw();
    error(e);
  }
  function next() {
    if (i === files.length) {
      packing = false;
      remove(status);
      ids = ids.filter(function (id) {
        return !!connectedPeers[id];
      });
      draw();
      if (!ids.length) return say("Reconnect a device before sending.");
      batch = {
        files: files,
        original: original,
        left: ids.length,
        total: total(files) * ids.length,
        amounts: {}
      };
      draw();
      show("overall", true);
      ids.forEach(sendQueueToPeer);

      return;
    }
    var f = files[i++],
      r = new FileReader(),
      h = sha256.create(),
      pos = 0;
    function readNext() {
      status.textContent =
        "Checking " + f.name + " · " + Math.floor((pos * 100) / (f.size || 1)) + "%";
      if (pos >= f.size) {
        f.digest = h.hex();
        return setTimeout(next, 0);
      }
      try {
        r.readAsArrayBuffer(f.file.slice(pos, pos + (smallDevice() ? 262144 : 1048576)));
      } catch (e) {
        failed(e);
      }
    }
    r.onload = function () {
      h.update(new Uint8Array(r.result));
      pos += r.result.byteLength;
      readNext();
    };
    r.onerror = function () {
      failed(r.error);
    };
    // Use a bounded native digest for small files. Large transfers keep the streaming reader.
    if (
      f.size > 0 &&
      f.size <= (smallDevice() ? 1048576 : 8388608) &&
      window.crypto &&
      crypto.subtle &&
      typeof crypto.subtle.digest === "function" &&
      typeof f.file.arrayBuffer === "function"
    ) {
      try {
        status.textContent = "Checking " + f.name + "…";
        f.file
          .arrayBuffer()
          .then(function (buf) {
            if (buf.byteLength !== f.size) throw Error("File size changed");
            return crypto.subtle.digest("SHA-256", buf);
          })
          .then(function (result) {
            var bytes = new Uint8Array(result),
              hex = "";
            if (bytes.length !== 32) return readNext();
            for (var j = 0; j < bytes.length; j++) hex += ("0" + bytes[j].toString(16)).slice(-2);
            f.digest = hex;
            next();
          }, readNext);
        return;
      } catch (ignore) {}
    }
    readNext();
  }
  next();
}
function broadcastToAllConnectedPeers() {
  var ids = recipients();
  if (!ids.length) return say("Choose at least one connected device.");
  if (batch || packing || !stagedTransferQueue.length) return;
  var names = Object.create(null);
  Object.keys(used).forEach(function (n) {
    names[n] = true;
  });
  stagedTransferQueue.forEach(function (f) {
    if (f.assignedName) names[f.assignedName.toLowerCase()] = true;
  });
  var files = stagedTransferQueue.map(function (f) {
    return {
      name: f.assignedName || (f.assignedName = unique(f.name, names)),
      customName: !!f.customName,
      size: f.size,
      modified: f.file.lastModified || 0,
      file: f.file
    };
  });
  var original = stagedTransferQueue.slice();
  function begin(files) {
    startBatch(files, original, ids);
  }
  if (!$("packAll").checked) return begin(files);
  loadArchive();
  if (typeof JSZip === "undefined" || typeof Promise === "undefined")
    return say("ZIP support is unavailable. Turn off Send as one ZIP to send files separately.");
  if (total(files) > zipBudget())
    return say("ZIP memory budget exceeded. Turn off Send as one ZIP to send separately.");
  var archiveName = unique(zipName($("archive").value), Object.create(used)),
    zip = new JSZip();
  function failed(e) {
    packing = false;
    draw();
    error(e);
  }
  try {
    files.forEach(function (f) {
      zip.file(f.name, f.file);
    });
    packing = true;
    draw();
    say("Preparing " + archiveName);
    zip.generateAsync({ type: "blob", streamFiles: true }).then(function (blob) {
      packing = false;
      draw();
      begin([{ name: archiveName, customName: true, file: blob, size: blob.size, modified: 0 }]);
    }, failed);
  } catch (e) {
    failed(e);
  }
}
$("sendAll").onclick = broadcastToAllConnectedPeers;
function sendQueueToPeer(peerId) {
  var p = connectedPeers[peerId],
    t = newFlow(p, "out", token(), batch.files);
  t.firstIndex = p.sequence || 0;
  p.sequence = (t.firstIndex + t.files.length) >>> 0;
  control(
    p,
    (t.offer = {
      type: "offer",
      id: t.id,
      firstIndex: t.firstIndex,
      files: t.files.map(function (f) {
        return {
          digest: f.digest,
          name: f.name,
          size: f.size,
          modified: f.modified,
          customName: !!f.customName
        };
      })
    })
  );
}
function startSending(t, start) {
  if (!alive(t) || t.file) return;
  t.offer = null;
  t.restoring = false;
  t.file = t.files[t.index];
  t.count = Math.ceil(t.file.size / t.unit);
  if (start < 0 || start > t.count || start % 1 !== 0) return failFlow(t, "Bad resume offset");
  t.unconfirmed = {};
  t.cursor = t.acked = start;
  t.bytes = Math.min(t.file.size, start * t.unit);
  t.reading = false;
  t.tail = null;
  progress(t);
  try {
    if (typeof t.file.file.stream === "function")
      t.reader = t.file.file.slice(t.bytes).stream().getReader();
  } catch (e) {
    t.reader = null;
  }
  pump(t);
}
function readChunk(t, index, done) {
  var epoch = t.epoch;
  var offset = index * t.unit,
    n = Math.min(t.unit, t.file.size - offset),
    packet = new ArrayBuffer(n + 8),
    h = new DataView(packet),
    dest = new Uint8Array(packet, 8),
    pos = 0;
  h.setUint32(0, wireIndex(t));
  h.setUint32(4, index);
  function fallback() {
    if (!alive(t) || t.epoch !== epoch) return;
    t.reader = null;
    t.tail = null;
    try {
      var r = new FileReader();
      r.onerror = function () {
        failFlow(t, r.error);
      };
      r.onload = function () {
        if (r.result.byteLength !== n) return failFlow(t, "File changed while reading");
        dest.set(new Uint8Array(r.result));
        done(packet);
      };
      r.readAsArrayBuffer(t.file.file.slice(offset, offset + n));
    } catch (e) {
      failFlow(t, e);
    }
  }
  function fill() {
    if (!alive(t) || t.epoch !== epoch) return;
    if (t.tail && t.tail.length) {
      var k = Math.min(n - pos, t.tail.length);
      dest.set(t.tail.subarray(0, k), pos);
      pos += k;
      t.tail = t.tail.subarray(k);
      if (pos === n) return done(packet);
    }
    t.reader.read().then(function (r) {
      if (t.epoch !== epoch) return;
      if (r.done) return fallback();
      t.tail = r.value;
      fill();
    }, fallback);
  }
  if (t.reader) fill();
  else fallback();
}
function pump(t) {
  if (
    !alive(t) ||
    !t.file ||
    t.paused ||
    t.reading ||
    t.cursor >= t.count ||
    t.cursor - t.acked >= (t.p.relay ? 4 : t.p.small ? 32 : 256)
  )
    return;
  clearTimeout(t.timer);
  var p = t.p,
    dc = p.channels[t.cursor % p.channels.length];
  if (!p.relay && (!dc || dc.readyState !== "open" || dc.bufferedAmount + 8 + t.unit > 1048576)) {
    t.timer = setTimeout(function () {
      pump(t);
    }, 20);
    return;
  }
  t.reading = true;
  var epoch = t.epoch;
  readChunk(t, t.cursor, function (packet) {
    if (!alive(t) || t.epoch !== epoch) return;
    try {
      t.unconfirmed[t.cursor] = packet;
      if (p.relay) enqueue(p, packet, true, t);
      else dc.send(packet);
      t.cursor++;
      t.reading = false;
      if (t.cursor % 50 === 0)
        t.timer = setTimeout(function () {
          pump(t);
        }, 0);
      else pump(t);
    } catch (e) {
      failFlow(t, e);
    }
  });
}
// File bytes travel from the source to the recipient only after their click.
