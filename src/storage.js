var chunkStore = "carriage_chunk_buffer",
  checkpoint = "checkpoints",
  reserved = Object.create(null),
  locks = Object.create(null);
function database() {
  try {
    if (!window.indexedDB) return;
    var req = indexedDB.open("carriage_settings_db", 1);
    req.onerror = function () {
      say("Local checkpoints unavailable. Keep this tab open during transfers.");
    };
    req.onupgradeneeded = function () {
      var d = req.result;
      ["handles", checkpoint, chunkStore].forEach(function (n) {
        if (!d.objectStoreNames.contains(n)) d.createObjectStore(n);
      });
    };
    req.onsuccess = function () {
      db = req.result;
      if (base) choose(base);
      db.onversionchange = function () {
        db.close();
        db = null;
      };
      lookup(
        "handles",
        "base",
        function (h) {
          if (
            h &&
            typeof h.requestPermission === "function" &&
            !base &&
            window.showDirectoryPicker
          ) {
            savedHandle = h;
            refreshStorage();
            if (typeof h.queryPermission === "function" && !read("carriage_folder_off", false)) {
              try {
                h.queryPermission({ mode: "readwrite" }).then(
                  function (state) {
                    if (
                      state === "granted" &&
                      !base &&
                      savedHandle === h &&
                      !read("carriage_folder_off", false) &&
                      !previewMode()
                    )
                      choose(h);
                  },
                  function () {}
                );
              } catch (e) {}
            }
          }
        },
        error
      );
    };
  } catch (e) {
    error(e);
  }
}
function lookup(name, k, ok, fail) {
  try {
    var req = db.transaction(name).objectStore(name).get(k);
    req.onsuccess = function () {
      ok(req.result);
    };
    req.onerror = function () {
      fail(req.error);
    };
  } catch (e) {
    fail(e);
  }
}
function hasDirectoryPicker() {
  return typeof window.showDirectoryPicker === "function";
}
function refreshStorage() {
  var preview = previewMode(),
    folder = base && !preview;
  show("tvHint", preview);
  show("keepOptions", preview);
  $("tvHint").textContent =
    preview && $("keepLocal").checked
      ? "TV preview · Saving accepted previews in this browser. Check Saved files before closing the page."
      : "TV preview · Choose Keep in browser to reopen a file later on this site. Use Settings → Downloads for automatic saving.";
  if (!profile.tv)
    $("tvHint").textContent = $("tvHint").textContent.replace("TV preview", "Preview mode");
  show("choose", hasDirectoryPicker());
  show("reconnect", !!savedHandle && !folder);
  show("useDownloads", !!(folder || preview) && "download" in document.createElement("a"));
  show("bundleLabel", !preview && !folder);
  show("zipField", !preview && !folder && $("bundle").checked);
  $("mode").textContent = preview
    ? "Send files · Receive previews"
    : folder
      ? "Send files · Save to Carriage Share"
      : "Two-way sharing";
  if (preview) $("trust").checked = false;
  $("trust").disabled = preview;
  $("storageInfo").textContent = hasDirectoryPicker()
    ? "Choose a writable folder on this device or a connected USB drive if listed. Accepted files are saved in Carriage Share by type. Keep the drive connected until saving finishes. Access may need renewal."
    : "This browser controls the download location. Direct folder access is unavailable. Try Saved files in preview mode or choose a USB location in your browser’s save dialog if offered.";
  if (isIOS())
    $("storageInfo").textContent =
      "Choose Share / Save to Files on a supported preview, then Save to Files and a location. Check your download location in Files for ordinary downloads.";
  $("destination").textContent = preview
    ? $("keepLocal").checked
      ? "Saved files · This browser and website only"
      : "Temporary preview · Choose Keep in browser to save"
    : folder
      ? base.name +
        (base.name === "Carriage Share" ? "" : "/Carriage Share") +
        " · Sorted by category"
      : profile.tv || isIOS()
        ? "After receiving, select Download or Preview or keep. Your browser controls where downloads are saved."
        : "Browser downloads · Custom transfer names are preserved.";
}
function shareFolder(h) {
  return h.name === "Carriage Share"
    ? Promise.resolve(h)
    : h.getDirectoryHandle("Carriage Share", { create: true });
}
function choose(h) {
  base = h;
  savedHandle = h;
  store("carriage_folder_off", false);
  $("tvPreview").checked = false;
  store("carriage_preview_v1", false);
  refreshStorage();
  if (db)
    try {
      db.transaction("handles", "readwrite").objectStore("handles").put(h, "base").onerror =
        function () {
          say("Folder is connected for this visit only.");
        };
    } catch (e) {
      say("Folder is connected for this visit only.");
    }
}
$("useDownloads").onclick = function () {
  base = null;
  store("carriage_folder_off", true);
  $("tvPreview").checked = false;
  $("tvPreview").onchange();
};
function folderFailure(e) {
  if (e && e.name === "AbortError")
    return say("Folder selection cancelled. Your previous setting is unchanged.");
  say(
    "Folder access unavailable. Choose another writable folder, browser downloads or in-page preview."
  );
}
function requestFolder(done) {
  if (!hasDirectoryPicker()) return folderFailure();
  try {
    window
      .showDirectoryPicker({ mode: "readwrite", id: "carriage-share" })
      .then(function (h) {
        return shareFolder(h).then(function () {
          choose(h);
          if (done) done(h);
        });
      })
      .catch(folderFailure);
  } catch (e) {
    folderFailure(e);
  }
}
$("choose").onclick = function () {
  requestFolder();
};
$("reconnect").onclick = function () {
  try {
    savedHandle
      .requestPermission({ mode: "readwrite" })
      .then(function (p) {
        if (p !== "granted") return folderFailure();
        return shareFolder(savedHandle).then(function () {
          choose(savedHandle);
        });
      })
      .catch(folderFailure);
  } catch (e) {
    folderFailure(e);
  }
};
function uniqueHandle(dir, name, i) {
  var n = numbered(name, i),
    key = n.toLowerCase();
  while (reserved[key]) {
    i++;
    n = numbered(name, i);
    key = n.toLowerCase();
  }
  reserved[key] = true;
  return dir.getFileHandle(n).then(
    function () {
      return uniqueHandle(dir, name, i + 1);
    },
    function (e) {
      if (e.name !== "NotFoundError") throw e;
      return dir.getFileHandle(n, { create: true });
    }
  );
}
function openWriter(t, next) {
  if (!t.dir) return next();
  shareFolder(t.dir)
    .then(function (d) {
      return d.getDirectoryHandle(getCategoryFolderName(t.file.name), { create: true });
    })
    .then(function (d) {
      if (!alive(t)) throw Error("Cancelled");
      return uniqueHandle(d, t.file.name, 0);
    })
    .then(function (h) {
      if (!alive(t)) throw Error("Cancelled");
      t.savedPath = "Carriage Share/" + getCategoryFolderName(t.file.name) + "/" + h.name;
      return h.createWritable();
    })
    .then(function (w) {
      if (!alive(t)) return w.abort();
      t.writer = w;
      next();
    })
    .catch(function (e) {
      if (t.dir === base) {
        base = null;
        refreshStorage();
      }
      failFlow(
        t,
        "Unable to write to this folder. Reconnect it or change the receiving mode in Settings, then retry."
      );
    });
}
function remember(t, first, parts, next) {
  if (!t.db) return next();
  try {
    var tx = t.db.transaction([checkpoint, chunkStore], "readwrite"),
      s = tx.objectStore(chunkStore);
    parts.forEach(function (part, j) {
      s.put(part, t.key + "_" + (first + j));
    });
    tx.objectStore(checkpoint).put(
      {
        transferId: t.key,
        fileName: t.file.name,
        totalBytes: t.file.size,
        receivedChunksCount: first + parts.length,
        chunkSize: t.unit
      },
      t.key
    );
    tx.oncomplete = next;
    tx.onabort = function () {
      failFlow(t, tx.error || "Storage quota exceeded");
    };
  } catch (e) {
    failFlow(t, e);
  }
}
function purge(t) {
  if (!t.db) return;
  try {
    var tx = t.db.transaction([checkpoint, chunkStore], "readwrite");
    tx.objectStore(checkpoint).delete(t.key);
    tx.objectStore(chunkStore).delete(IDBKeyRange.bound(t.key + "_", t.key + "_\uffff"));
  } catch (e) {
    error(e);
  }
}
function replay(t, count, done) {
  var index = 0;
  function step() {
    if (!alive(t)) return;
    if (index === count) return done();
    try {
      var tx = t.db.transaction(chunkStore),
        s = tx.objectStore(chunkStore),
        parts = [],
        start = index;
      function fetchPart(j) {
        var r = s.get(t.key + "_" + j);
        r.onsuccess = function () {
          parts.push(r.result);
        };
      }
      while (index < count && index - start < 50) fetchPart(index++);
      tx.onabort = function () {
        failFlow(t, tx.error);
      };
      tx.oncomplete = function () {
        if (!alive(t)) return;
        for (var j = 0; j < parts.length; j++)
          if (
            !parts[j] ||
            parts[j].byteLength !== Math.min(t.unit, t.file.size - (start + j) * t.unit)
          )
            return failFlow(t, "Invalid checkpoint");
        // Each IndexedDB transaction already yields to the event loop.
        writeGroup(t, parts, step);
      };
    } catch (e) {
      failFlow(t, e);
    }
  }
  step();
}
function writeGroup(t, parts, next) {
  if (!alive(t)) return;
  try {
    parts.forEach(function (part) {
      t.hash.update(new Uint8Array(part));
    });
    var part = new Blob(parts);
    if (t.writer)
      t.writer.write(part).then(next, function (e) {
        failFlow(t, e);
      });
    else {
      t.parts.push(part);
      next();
    }
  } catch (e) {
    failFlow(t, e);
  }
}
function offerDownload(name, blob, fromViewer) {
  if (navigator.msSaveOrOpenBlob) {
    navigator.msSaveOrOpenBlob(blob, name);
    return;
  }
  var api = window.URL || window.webkitURL,
    url;
  try {
    url = api.createObjectURL(blob);
  } catch (e) {
    if (fromViewer) throw e;
    previewFile(name, blob, previewType(name), false, false);
    return;
  }
  var r = el("div", null, $("inbox"), "row item"),
    a = el("a", "Download " + name, r, "link");
  a.href = url;
  a.download = name;
  if (!profile.tv && !isIOS()) a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.setAttribute("data-nav", "true");
  var timer;
  function clear() {
    clearTimeout(timer);
    remove(r);
    api.revokeObjectURL(url);
  }
  if (!fromViewer)
    btn(r, "Preview or keep", function () {
      previewFile(name, blob, previewType(name), false, false);
      clear();
    });
  btn(r, "×", clear);
  el("small", "Check Downloads for the location. This link expires in five minutes.", r);
  if (!profile.tv && !isIOS()) {
    try {
      a.click();
    } catch (e) {
      say("Use Preview or keep, or select Download manually.");
    }
  } else {
    a.focus();
    window.scrollTo(0, 0);
    el("small", "Select Download to ask this browser to save the file.", r);
  }
  timer = setTimeout(clear, 300000);
}
