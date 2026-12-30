// Separate from the transfer checkpoint database. Service worker cache cleanup never deletes these stores.
var savingFiles = 0;
// Do not leave the tab during an unfinished save when the host allows unload prompts.
window.addEventListener("beforeunload", function (e) {
  if (savingFiles) {
    e.preventDefault();
    e.returnValue = "Saving files. Please wait.";
  }
});
function libraryError(err) {
  return err && err.name === "QuotaExceededError"
    ? "Browser storage is full. Remove saved copies or free space."
    : "Browser storage is unavailable or restricted.";
}
function libraryTransaction(mode, run, done) {
  var ended = false,
    req,
    conn,
    tx,
    result;
  function finish(err) {
    if (conn) conn.close();
    if (ended) return;
    ended = true;
    done(err, result);
  }
  try {
    req = window.indexedDB.open("carriage_saved_files", 1);
    req.onupgradeneeded = function () {
      req.result.createObjectStore("items");
      req.result.createObjectStore("bytes");
    };
    req.onblocked = req.onerror = function () {
      finish("Cannot open saved files. Check browser storage permissions.");
    };
    req.onsuccess = function () {
      conn = req.result;
      if (ended) return conn.close();
      try {
        tx = conn.transaction(["items", "bytes"], mode);
        tx.onabort = function () {
          finish(libraryError(tx.error));
        };
        tx.oncomplete = function () {
          finish(null);
        };
        run(tx.objectStore("items"), tx.objectStore("bytes"), function (value) {
          result = value;
        });
      } catch (err) {
        if (tx)
          try {
            tx.abort();
          } catch (ignore) {}
        finish(libraryError(err));
      }
    };
  } catch (err) {
    finish(libraryError(err));
  }
}
function keepBlob(name, blob, done) {
  var now = Date.now(),
    id = String(now) + "-" + token();
  savingFiles++;
  libraryTransaction(
    "readwrite",
    function (items, bytes) {
      bytes.add(blob, id);
      items.add({ name: safeName(name), size: blob.size, date: now }, id);
    },
    function (err) {
      savingFiles--;
      done(err, id);
    }
  );
}
function exportBlob(button, name, blob, row) {
  var status = el("p", "Choose a writable folder. USB drives appear only when supported.", row);
  status.setAttribute("role", "status");
  button.disabled = true;
  savingFiles++;
  function finish(err, path) {
    button.disabled = false;
    savingFiles--;
    status.textContent = err
      ? err.name === "AbortError"
        ? "Folder selection cancelled."
        : "Not saved to drive. Check permission, free space and the drive connection."
      : "Saved · " + path;
    say(status.textContent);
  }
  try {
    window
      .showDirectoryPicker({ mode: "readwrite", id: "carriage-share" })
      .then(function (h) {
        saveBlobToOrganizedFolder(
          h,
          safeName(name),
          blob,
          function (path) {
            finish(null, h.name && h.name !== "Carriage Share" ? h.name + "/" + path : path);
          },
          finish
        );
      })
      .catch(finish);
  } catch (err) {
    finish(err);
  }
}
function libraryList() {
  var c = modal("Saved files"),
    box = el("div", null, c, "savedList");
  el(
    "p",
    "Only in this browser at " +
      location.host +
      ". Other users of this profile can open these files. Private mode, low space or clearing site data can erase them. Keep a separate copy.",
    box
  );
  var protection = el("p", "", box);
  if (
    navigator.storage &&
    typeof navigator.storage.persist === "function" &&
    typeof navigator.storage.persisted === "function"
  ) {
    var protect = btn(box, "Request persistent storage", function () {
      protect.disabled = true;
      try {
        navigator.storage.persist().then(showResult, denied);
      } catch (e) {
        denied();
      }
    });
    protect.hidden = true;
    var denied = function () {
      showResult(false);
      protection.textContent = "Persistence unavailable. Export important files separately.";
    };
    var showResult = function (granted) {
      if (!box.parentNode) return;
      protect.disabled = false;
      protect.hidden = !!granted;
      protection.textContent = granted
        ? "Persistent storage granted. Clearing site data still removes saved files."
        : "The browser may remove files when storage runs low. You can request additional protection.";
    };
    try {
      navigator.storage.persisted().then(showResult, function () {});
    } catch (e) {}
  }
  var state = el("p", "Checking storage…", box),
    list = el("div", null, box),
    more = btn(box, "Show more", function () {
      page(last);
    }),
    last;
  state.setAttribute("role", "status");
  more.hidden = true;
  function page(before) {
    more.disabled = true;
    libraryTransaction(
      "readonly",
      function (items, bytes, send) {
        var group = [],
          cursor = items.openCursor(before ? IDBKeyRange.upperBound(before, true) : null, "prev");
        cursor.onsuccess = function () {
          var cur = cursor.result;
          if (!cur || group.length === 25) return send({ files: group, more: !!cur });
          group.push({ id: cur.key, meta: cur.value });
          cur.continue();
        };
      },
      function (err, data) {
        if (!box.parentNode) return;
        more.disabled = false;
        if (err) {
          state.textContent = err;
          return;
        }
        data.files.forEach(function (item) {
          last = item.id;
          entry(item.id, item.meta);
        });
        state.textContent = list.children.length
          ? "Open a saved copy to preview, send or export it."
          : "No saved files yet. In Settings → Downloads, turn on preview. Receive a file and choose Keep in browser.";
        more.hidden = !data.more;
      }
    );
  }
  function entry(id, meta) {
    var row = el("div", null, list, "libraryEntry");
    el("strong", meta.name, row);
    el(
      "small",
      size(meta.size) +
        " · " +
        new Date(meta.date).toLocaleString() +
        (previewType(meta.name) ? "" : " · Save only"),
      row
    );
    var open = btn(row, "Open", function () {
      open.disabled = true;
      libraryTransaction(
        "readonly",
        function (items, bytes, send) {
          var r = bytes.get(id);
          r.onsuccess = function () {
            send(r.result);
          };
        },
        function (err, blob) {
          open.disabled = false;
          if (!box.parentNode) return;
          if (err || !blob || blob.size !== meta.size) {
            state.textContent =
              err || "This copy is missing or incomplete. Request the original again.";
            return;
          }
          closeModal();
          previewFile(meta.name, blob, previewType(meta.name), id, false);
        }
      );
    });
    open.setAttribute("aria-label", "Open " + meta.name);
    var del = btn(row, "Delete", function () {
      if (!confirm("Delete the browser copy of " + meta.name + "? This cannot be undone.")) return;
      del.disabled = true;
      libraryTransaction(
        "readwrite",
        function (items, bytes) {
          items.delete(id);
          bytes.delete(id);
        },
        function (err) {
          del.disabled = false;
          if (err) {
            state.textContent = err;
            return;
          }
          Array.prototype.forEach.call(document.querySelectorAll(".viewer"), function (v) {
            if (v.savedId === id && v.forgetCopy) v.forgetCopy();
          });
          if (box.parentNode) {
            remove(row);
            state.textContent = "Browser copy deleted. Separately exported files are unchanged.";
            $("close").focus();
          }
        }
      );
    });
    del.setAttribute("aria-label", "Delete " + meta.name);
  }
  page(null);
}
$("library").onclick = libraryList;
