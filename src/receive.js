function acceptOffer(p, m) {
  if (
    p.inc ||
    !Array.isArray(m.files) ||
    !m.files.length ||
    !m.files.every(function (f) {
      return (
        f &&
        /^[a-f0-9]{64}$/.test(f.digest) &&
        typeof f.name === "string" &&
        typeof f.size === "number" &&
        f.size >= 0 &&
        f.size <= 9007199254740991 &&
        f.size % 1 === 0
      );
    })
  )
    return control(p, { type: "stop", id: m.id, status: "Declined" });
  if (
    typeof m.id !== "string" ||
    total(m.files) > 9007199254740991 ||
    m.files.some(function (f) {
      return Math.ceil(f.size / p.unit) > 4294967296;
    })
  )
    return control(p, { type: "stop", id: m.id, status: "Declined" });
  var names = Object.create(null);
  m.files.forEach(function (f) {
    f.name = unique(safeName(f.name), names);
    delete f.category;
    if (typeof f.modified !== "number" || !isFinite(f.modified)) f.modified = 0;
  });
  var t = newFlow(p, "inc", m.id, m.files);
  t.preview = previewMode();
  t.keep = t.preview && $("keepLocal").checked;
  t.dir = t.preview ? null : base;
  t.db = db;
  t.firstIndex = m.firstIndex >>> 0;
  function decline() {
    endFlow(t, "Declined", true);
  }
  function ready(est) {
    if (!alive(t)) return;

    var limit = t.preview ? 64 * 1048576 : (navigator.deviceMemory || 2) * 375 * 1048576,
      large =
        !t.dir &&
        t.files.some(function (f) {
          return f.size > limit;
        }),
      warn = large || (t.preview && t.total > limit),
      bundle =
        !t.dir &&
        !t.preview &&
        $("bundle").checked &&
        t.files.length > 1 &&
        typeof loadArchive === "function" &&
        typeof Promise !== "undefined";
    if (bundle && t.total > Math.min(limit, zipBudget())) {
      bundle = false;
      say("Batch too large to bundle safely. Saving separately.");
    }
    var choices = [],
      danger = t.files.some(function (f) {
        return /\.(exe|com|vbs|bat|cmd|msi|js|ps1|apk|scr|hta|lnk|sh|pkg|dmg|app|jar)$/i.test(
          f.name
        );
      });
    function accept() {
      if (!alive(t) || t.accepted) return;
      var indexes = [],
        names = Object.create(null);
      var picked = t.files.filter(function (f, i) {
        var c = choices[i];
        if (c && !c.check.checked) return false;
        indexes.push(i);
        if (c && c.input.value.trim() !== f.name) {
          f.name = unique(safeName(c.input.value), names);
          f.customName = true;
        } else f.name = unique(f.name, names);
        return true;
      });
      if (!picked.length) return say("Choose at least one file.");
      if (t.preview && total(picked) > limit && !t.allowLarge) {
        t.allowLarge = true;
        b.textContent = "Accept large preview";
        say("Large previews may exceed TV memory. Press again to confirm.");
        return;
      }
      if (
        est &&
        est.quota - est.usage < total(picked) &&
        !confirm("Storage may be insufficient. Try anyway?")
      )
        return;
      if (picked.length !== t.files.length)
        control(p, (t.selection = { type: "selection", id: t.id, picks: indexes }));
      t.files = picked;
      t.total = total(picked);
      t.keep = t.keep && t.preview && $("keepLocal").checked;
      t.accepted = true;
      navigate(4);
      remove(t.prompt);
      if (bundle) {
        try {
          loadArchive();
          t.zip = new JSZip();
          t.zipName = zipName(zipInput ? zipInput.value : $("zipName").value);
        } catch (e) {
          return failFlow(t, e);
        }
      }
      receiveFile(t);
    }
    if (!t.preview && $("trust").checked && p.trusted && !warn && !danger) return accept();
    var row = (t.prompt = el("div", null, $("offers"), "item"));
    el("h3", p.name + " offers " + t.files.length + " files · " + size(t.total), row);
    if (t.preview)
      el(
        "p",
        t.keep
          ? "Accepted files will be kept in this browser. Anyone using this profile can open them."
          : "Preview files temporarily. Choose Keep in browser after receipt to reopen them later.",
        row
      );
    if (danger)
      el("p", "Executable or script included. Verify the sender before opening.", row, "accent");
    t.files.forEach(function (f) {
      var label = el("label", null, row, "row"),
        check = el("input", null, label),
        input = el("input", null, label);
      check.type = "checkbox";
      var supported = !t.preview || !!previewType(f.name);
      check.checked = supported;
      check.disabled = !supported;
      if (t.preview) {
        input.hidden = true;
        input.disabled = true;
        el("span", f.name + (supported ? "" : " · Preview unavailable"), label);
      }
      check.setAttribute("aria-label", "Accept " + f.name);
      input.value = f.name;
      input.setAttribute("aria-label", "Save as " + f.name);
      choices.push({ check: check, input: input });
    });
    nav();

    if (warn)
      el(
        "p",
        t.preview
          ? "Large previews may exhaust TV memory. Choose fewer or smaller files."
          : "Large download may exhaust memory. Prefer a desktop, USB drive or smaller files.",
        row,
        "accent"
      );
    if (
      !t.preview &&
      !t.dir &&
      t.files.length > 1 &&
      typeof loadArchive === "function" &&
      typeof Promise !== "undefined" &&
      t.total <= Math.min(limit, zipBudget())
    ) {
      var zipChoice = el("label", null, row),
        check = el("input", null, zipChoice),
        zipInput = el("input", null, row, "full");
      check.type = "checkbox";
      check.checked = bundle;
      el("span", " Save together as ZIP", zipChoice);
      zipInput.placeholder = "Carriage_Batch.zip";
      zipInput.value = $("zipName").value;
      zipInput.hidden = !bundle;
      check.onchange = function () {
        bundle = check.checked;
        zipInput.hidden = !bundle;
      };
      nav();
    }
    var b = btn(row, "Accept", accept);
    if (
      t.preview &&
      !choices.some(function (c) {
        return !c.check.disabled;
      })
    ) {
      b.disabled = true;
      b.textContent = "No compatible files";
      el(
        "p",
        "Choose Allow files without preview to keep a copy, or select a save destination.",
        row
      );
    }
    b.className = "primary";
    var reject = btn(row, "Decline", decline);
    if (t.preview) {
      var options = el("div", null, row, "saveChoice");
      if (
        choices.some(function (c) {
          return c.check.disabled;
        })
      ) {
        btn(options, "Allow files without preview", function () {
          this.hidden = true;
          choices.forEach(function (c) {
            if (!c.check.disabled) return;
            c.check.disabled = false;
            c.input.parentNode.querySelector("span").textContent = c.input.value + " · Save only";
          });
          b.disabled = false;
          b.textContent = "Accept";
          el(
            "p",
            "Select save-only files individually. Never open an unexpected download.",
            options
          );
        });
      }
      function switchDestination(h) {
        if (!alive(t) || t.accepted) return;
        t.keep = false;
        t.preview = false;
        t.dir = h;
        bundle = false;
        choices.forEach(function (c) {
          if (c.check.disabled) c.check.checked = true;
          c.check.disabled = false;
          c.input.disabled = false;
          c.input.hidden = false;
          var name = c.input.parentNode.querySelector("span");
          if (name) remove(name);
        });
        b.disabled = false;
        b.textContent = "Accept";
        empty(options);
        el(
          "p",
          h
            ? "Save to Carriage Share · Sorted by category"
            : "Browser downloads require a compatible browser. On TV, select Download after receiving.",
          options
        );
        b.focus();
      }
      if (hasDirectoryPicker())
        btn(options, "Choose Save Folder", function () {
          requestFolder(switchDestination);
        });
      if ("download" in document.createElement("a"))
        btn(options, "Use browser downloads", function () {
          switchDestination(null);
        });
    }
    if ($("overlay").hidden) {
      (b.disabled ? reject : b).focus();
      window.scrollTo(0, 0);
    }
    say("Incoming files from " + p.name);
  }
  try {
    if (navigator.storage && navigator.storage.estimate)
      navigator.storage.estimate().then(ready, function () {
        ready(null);
      });
    else ready(null);
  } catch (e) {
    ready(null);
  }
}
function receiveFile(t) {
  if (!alive(t)) return;
  t.file = t.files[t.index];
  t.hash = sha256.create();
  t.key = JSON.stringify([t.file.digest, t.file.name, t.file.size, t.unit]);
  if (locks[t.key]) return failFlow(t, "This file is already being received");
  locks[t.key] = t;
  t.count = Math.ceil(t.file.size / t.unit);
  t.pending = Object.create(null);
  t.parts = [];
  t.next = 0;
  t.bytes = 0;
  t.busy = false;
  t.finalizing = false;
  t.receiving = false;
  function start(saved) {
    if (!alive(t)) return;
    var count = (saved && saved.receivedChunksCount) || 0;
    if (
      typeof count !== "number" ||
      count < 0 ||
      count > t.count ||
      count % 1 ||
      (saved &&
        (saved.chunkSize !== t.unit ||
          saved.fileName !== t.file.name ||
          saved.totalBytes !== t.file.size))
    )
      count = 0;
    openWriter(t, function () {
      function resume() {
        if (!alive(t)) return;
        t.receiving = true;
        t.next = count;
        t.bytes = Math.min(count * t.unit, t.file.size);
        progress(t);
        control(t.p, {
          type: "resume-ack",
          id: t.id,
          index: t.index,
          startChunk: count,
          bundled: !!t.zip
        });
        if (t.next === t.count) finalize(t);
      }
      if (count && t.writer) replay(t, count, resume);
      else resume();
    });
  }
  if (t.db)
    lookup(checkpoint, t.key, start, function (e) {
      failFlow(t, e);
    });
  else start(null);
}
// A file index belongs to a session-wide sequence. Ignore delayed frames from cancelled offers.
function wireIndex(t) {
  return (t.firstIndex + t.index) >>> 0;
}
function frame(p, data) {
  var t = p.inc;
  if (!t || !t.accepted || !t.file || !t.receiving || t.finalizing || !data || data.byteLength < 8)
    return;
  if (!(data instanceof ArrayBuffer)) return;
  p.seen = Date.now();
  var h = new DataView(data),
    i = h.getUint32(4);
  if (
    h.getUint32(0) !== wireIndex(t) ||
    i < t.next ||
    i >= t.count ||
    i >= t.next + 512 ||
    t.pending[i]
  )
    return;
  if (data.byteLength - 8 !== Math.min(t.unit, t.file.size - i * t.unit))
    return failFlow(t, "Incorrect packet length");
  t.pending[i] = data.slice(8);
  drain(t);
}
function drain(t) {
  if (!alive(t) || t.busy || !t.pending[t.next]) return;
  t.busy = true;
  var parts = [],
    i = t.next;
  while (parts.length < 50 && t.pending[i]) {
    parts.push(t.pending[i]);
    i++;
  }
  function committed() {
    if (!alive(t)) return;
    for (; t.next < i; t.next++) {
      t.bytes += t.pending[t.next].byteLength;
      delete t.pending[t.next];
    }
    progress(t);
    control(t.p, { type: "ack", id: t.id, index: t.index, next: i });
    t.busy = false;
    if (i === t.count) return finalize(t);
    if (i % 50 < parts.length) {
      t.busy = true;
      setTimeout(function () {
        t.busy = false;
        drain(t);
      }, 0);
    } else drain(t);
  }
  remember(t, t.next, parts, function () {
    if (!alive(t)) return;
    if (t.writer || !t.db) writeGroup(t, parts, committed);
    else committed();
  });
}
function finalize(t) {
  if (t.finalizing || !alive(t)) return;
  t.finalizing = true;
  if (t.bytes !== t.file.size) return failFlow(t, "Incomplete file");
  function failed(e) {
    failFlow(t, e);
  }
  function complete() {
    if (!alive(t)) return;
    if (t.zip) {
      if (t.index === t.files.length - 1)
        t.files.forEach(function (f) {
          record(f, "Received", t.p, "Completed");
        });
    } else
      record(
        t.file,
        "Received",
        t.p,
        t.preview
          ? "Received · See Saved files for retained copies"
          : t.writer
            ? "Saved · " + t.savedPath
            : "Received · Check browser downloads"
      );
    if (t.zip) {
      t.cleanup = t.cleanup || [];
      t.cleanup.push({ key: t.key, db: t.db });
      if (t.index === t.files.length - 1) t.cleanup.forEach(purge);
    } else purge(t);
    release(t);
    if (t.writer && t.savedPath) el("div", "Saved · " + t.savedPath, $("results"), "item");
    t.writer = null;
    t.done += t.file.size;
    t.bytes = 0;
    progress(t);
    control(t.p, (t.p.saved = { type: "saved", id: t.id, index: t.index }));
    t.index++;
    if (t.index === t.files.length) endFlow(t, "Completed", false);
    else
      setTimeout(function () {
        receiveFile(t);
      }, 0);
  }
  function assemble() {
    if (!alive(t)) return;
    try {
      var blob = new Blob(t.parts, { type: "application/octet-stream" }),
        category = getCategoryFolderName(t.file.name);
      if (t.hash.hex() !== t.file.digest) {
        purge(t);
        return failed("Integrity check failed");
      }
      if (blob.size !== t.file.size) return failed("Byte count mismatch");
      if (t.zip) {
        t.zip.file(category + "/" + t.file.name, blob);
        if (t.index === t.files.length - 1)
          return t.zip
            .generateAsync({ type: "blob", streamFiles: true })
            .then(function (z) {
              if (alive(t)) {
                offerDownload(t.zipName, z);
                complete();
              }
            })
            .catch(failed);
      } else if (t.preview) previewFile(t.file.name, blob, previewType(t.file.name), false, t.keep);
      else
        offerDownload(
          t.file.customName === true ? t.file.name : "Carriage_" + category + "_" + t.file.name,
          blob
        );
      complete();
    } catch (e) {
      failed(e);
    }
  }
  if (t.writer) {
    try {
      if (t.hash.hex() !== t.file.digest) {
        purge(t);
        return failed("Integrity check failed");
      }
      t.writer.close().then(complete, failed);
    } catch (e) {
      failed(e);
    }
  } else if (t.db) replay(t, t.count, assemble);
  else assemble();
}
