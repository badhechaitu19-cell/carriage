function downloadLink(row, address) {
  var link = document.createElement("a");
  link.href = address;
  if (link.protocol !== "https:" || !link.hostname || link.username || link.password) return;
  if (previewMode()) {
    el(
      "p",
      "Open this link only if you trust the source. To preview a file, ask the sender to send it through Files.",
      row
    );
    return;
  }
  var state = el("p", "Download on this device from " + link.hostname, row),
    request = null;
  var action = btn(row, "Download file", function () {
    if (request) {
      request.abort();
      return;
    }
    var x = (request = new XMLHttpRequest()),
      limit = (isMobileOrTV() ? 64 : 256) * 1048576;
    function reset(s) {
      state.textContent = s;
      action.textContent = "Download file";
      request = null;
    }
    function unavailable() {
      reset(
        "The source did not allow a direct download. Use Open original to sign in or download there."
      );
    }
    function big() {
      x.abort();
      reset("Large file. Use Open original for your browser’s download manager.");
    }
    try {
      x.open("GET", address, true);
      x.responseType = "blob";
      x.timeout = 120000;
      x.onerror = x.ontimeout = unavailable;
      x.onabort = function () {
        reset("Download cancelled");
      };
      x.onreadystatechange = function () {
        if (x.readyState === 2 && Number(x.getResponseHeader("Content-Length")) > limit) big();
      };
      x.onprogress = function (e) {
        if (e.loaded > limit) return big();
        state.textContent = "Downloading " + size(e.loaded);
      };
      x.onload = function () {
        if (
          x.status !== 200 ||
          !x.response ||
          /^(text\/html|application\/xhtml)/i.test(x.response.type)
        )
          return unavailable();
        if (x.response.size > limit) return big();
        var name = link.pathname.split("/").pop() || "download",
          header =
            (x.getAllResponseHeaders().match(/^content-disposition:\s*([^\r\n]+)/im) || [])[1] ||
            "",
          match = /filename\*?=(?:UTF-8''|")?([^";]+)/i.exec(header);
        if (match) name = match[1];
        try {
          name = decodeURIComponent(name);
        } catch (e) {}
        try {
          offerDownload(
            safeName(name),
            new Blob([x.response], { type: "application/octet-stream" })
          );
          reset("File sent to your browser’s downloads.");
        } catch (e) {
          unavailable();
        }
      };
      action.textContent = "Cancel download";
      state.textContent = "Contacting " + link.hostname;
      x.send();
    } catch (e) {
      unavailable();
    }
  });
  return function () {
    if (request) request.abort();
  };
}
function message(p, m) {
  if (!m || !m.type || connectedPeers[p.id] !== p) return;
  p.seen = Date.now();
  if (m.type === "restore" || m.type === "missing" || m.type === "sync" || m.type === "repair")
    return recoverMessage(p, m);
  if (m.type === "pause") {
    [p.inc, p.out].forEach(function (t) {
      if (t && t.id === m.id) pauseFlow(t, !!m.value);
    });
    return;
  }
  if (
    m.type === "selection" &&
    p.out &&
    p.out.id === m.id &&
    !p.out.file &&
    !p.out.selectedOnce &&
    p.out.index === 0 &&
    Array.isArray(m.picks)
  ) {
    var out = p.out,
      selected = out.files.filter(function (f, i) {
        return m.picks.indexOf(i) >= 0;
      });
    if (!selected.length) return;
    if (batch) {
      batch.total -= out.total - total(selected);
      batch.failed = true;
    }
    out.selectedOnce = true;
    out.files = selected;
    out.total = total(selected);
    return;
  }
  if (m.type === "name" && typeof m.name === "string" && m.name.trim()) {
    p.name = m.name.trim().slice(0, 50);
    targets();
    return;
  }
  if (m.type === "ping") return control(p, { type: "pong" });
  if (m.type === "text" && typeof m.text === "string" && m.text.length <= 3000) {
    var row = el("div", null, $("inbox"), "item");
    el("strong", p.name + (m.download ? " sent a download link" : ""), row);
    el("p", m.text, row).style.whiteSpace = "pre-wrap";
    btn(row, "Copy", function () {
      copy(m.text);
    });
    if (/^https?:\/\/[^\s]+$/i.test(m.text)) {
      var cancelLink = downloadLink(row, m.text);
      var link = el("a", "Open original", row, "link");
      link.href = m.text;
      if (!profile.tv && !previewMode()) link.target = "_blank";
      else
        link.onclick = function () {
          if (isTransferring) {
            say("Finish the transfer before leaving Carriage.");
            return false;
          }
        };
      link.rel = "noopener noreferrer";
      link.referrerPolicy = "no-referrer";
      link.setAttribute("data-nav", "true");
    }
    btn(row, "×", function () {
      if (cancelLink) cancelLink();
      remove(row);
    });
    if (m.download) window.scrollTo(0, 0);
    noteRecord(p, m.text, "Received");
    control(p, { type: "text-ok", id: m.id });
    say("Message from " + p.name);
    return;
  }
  if (m.type === "text-ok" && p.notes[m.id]) {
    noteRecord(p, p.notes[m.id], "Sent");
    delete p.notes[m.id];
    say("Delivered to " + p.name);
    return;
  }
  if (m.type === "offer" && typeof m.id === "string" && /^[a-f0-9]{32}$/.test(m.id)) {
    if (p.inc && p.inc.id === m.id) return;
    if (p.stopped && p.stopped.id === m.id) return control(p, p.stopped);
    if (p.saved && p.saved.id === m.id) return control(p, p.saved);
    return acceptOffer(p, m);
  }
  if (m.type === "stop") {
    [p.inc, p.out].forEach(function (t) {
      if (t && t.id === m.id)
        endFlow(t, m.status === "Declined" ? "Declined" : "Incomplete", false);
    });
    return;
  }
  var t = p.out;
  if (!t || t.id !== m.id || m.index !== t.index) return;
  if (m.type === "resume-ack") {
    if (t.index === 0 && !t.file) t.bundled = m.bundled === true;
    if (typeof m.startChunk !== "number" || !isFinite(m.startChunk))
      return failFlow(t, "Invalid checkpoint");
    return startSending(t, m.startChunk);
  }
  if (!t.file) return;
  if (
    m.type === "ack" &&
    typeof m.next === "number" &&
    m.next % 1 === 0 &&
    m.next > t.acked &&
    m.next <= t.cursor
  ) {
    for (var chunk = t.acked; chunk < m.next; chunk++) delete t.unconfirmed[chunk];
    t.acked = m.next;
    t.bytes = Math.min(t.file.size, t.acked * t.unit);
    progress(t);
    pump(t);
  }
  if (m.type === "saved" && t.cursor === t.count) {
    used[t.file.name.toLowerCase()] = true;
    if (!t.bundled) record(t.file, "Sent", p, "Completed");
    else if (t.index === t.files.length - 1)
      t.files.forEach(function (f) {
        record(f, "Sent", p, "Completed");
      });
    release(t);
    t.done += t.file.size;
    t.index++;
    t.file = null;
    t.bytes = 0;
    progress(t);
    if (t.index === t.files.length) endFlow(t, "Completed", false);
  }
}
function noteRecord(p, s, dir, status) {
  record(
    {
      name: /^https?:\/\//i.test(s) ? "Link" : "Text",
      category: "Text",
      size: new Blob([s]).size
    },
    dir,
    p,
    status || "Completed"
  );
}
$("beam").onclick = function () {
  sendNote(false);
};
$("sendDownload").onclick = function () {
  sendNote(true);
};
function sendNote(download) {
  var s = $("note").value,
    ids = recipients();
  if (download) {
    s = s.trim();
    var a = document.createElement("a");
    a.href = s;
    if (!/^https:\/\/[^\s]+$/i.test(s) || !a.hostname || a.username || a.password)
      return say("Use a direct HTTPS file link without embedded credentials.");
  }
  if (!s.trim() || !ids.length) return say("Enter text and connect a target first.");
  ids.forEach(function (id) {
    var p = connectedPeers[id],
      key = token();
    p.notes[key] = s;
    control(p, { type: "text", id: key, text: s, download: download });
  });
  $("note").value = "";
}
