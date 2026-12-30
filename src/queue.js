function safeName(n) {
  if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(n)) n = "_" + n;
  return (
    String(n)
      .replace(/[\\/:*?"<>|\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, "_")
      .replace(/[. ]+$/, "") || "file"
  );
}
function numbered(n, i) {
  var dot = n.lastIndexOf(".");
  if (!i) return n;
  if (dot < 1) dot = n.length;
  return n.slice(0, dot) + "_" + i + n.slice(dot);
}
var used = Object.create(null),
  icons = { Images: "▧", Audio: "♫", Documents: "▤", Videos: "▶", Packages: "◫", Other: "◇" };
function unique(n, set) {
  var i = 0;
  while (set[numbered(n, i).toLowerCase()]) i++;
  n = numbered(n, i);
  set[n.toLowerCase()] = true;
  return n;
}
function total(list) {
  return list.reduce(function (t, f) {
    return t + f.size;
  }, 0);
}
function renameTransfer(f) {
  var c = modal("Rename for receiver"),
    original = f.originalName || f.name,
    dot = original.lastIndexOf("."),
    ext = dot > 0 ? original.slice(dot) : "";
  el("p", "Only the copy sent to the receiver changes. Your original stays on this device.", c);
  var row = el("div", null, c, "row"),
    field = el("input", null, row);
  field.setAttribute("aria-label", "Transfer name");
  field.maxLength = 160;
  field.value = ext ? f.name.slice(0, -ext.length) : f.name;
  if (ext) el("strong", ext, row);
  function applyName(name) {
    f.originalName = original;
    f.name = name;
    f.customName = name !== original;
    delete f.assignedName;
    closeModal();
    draw();
  }
  var save = btn(c, "Use this name", function () {
    var n = field.value.trim();
    if (ext && n.slice(-ext.length).toLowerCase() === ext.toLowerCase())
      n = n.slice(0, -ext.length);
    if (!n.trim()) {
      field.focus();
      return;
    }
    applyName(safeName(n) + ext);
  });
  save.className = "primary full";
  btn(c, "Restore original name", function () {
    applyName(original);
  }).className = "quiet full";
  nav();
  field.select();
}
var removed = [];
function undoPoint() {
  removed = stagedTransferQueue.slice();
  show("undo", true);
}
$("undo").onclick = function () {
  removed.forEach(function (f, i) {
    if (stagedTransferQueue.indexOf(f) < 0) stagedTransferQueue.splice(i, 0, f);
  });
  removed = [];
  show("undo", false);
  draw();
};
function draw() {
  var q = empty($("queue"));
  stagedTransferQueue.forEach(function (f, i) {
    var r = el("div", null, q, "row item");
    el("span", icons[getCategoryFolderName(f.name)] + "  " + f.name, r);
    el("small", size(f.size), r);
    btn(r, "Rename", function () {
      renameTransfer(f);
    }).disabled = !!batch || packing;
    function move(delta) {
      var other = i + delta;
      stagedTransferQueue[i] = stagedTransferQueue[other];
      stagedTransferQueue[other] = f;
      draw();
    }
    if (i)
      btn(r, "↑", function () {
        move(-1);
      }).setAttribute("aria-label", "Move up " + f.name);
    if (i + 1 < stagedTransferQueue.length)
      btn(r, "↓", function () {
        move(1);
      }).setAttribute("aria-label", "Move down " + f.name);
    btn(r, "×", function () {
      undoPoint();
      stagedTransferQueue.splice(i, 1);
      draw();
    }).setAttribute("aria-label", "Remove " + f.name);
  });
  $("total").textContent =
    stagedTransferQueue.length +
    (stagedTransferQueue.length === 1 ? " file · " : " files · ") +
    size(total(stagedTransferQueue));
  $("pick").textContent = stagedTransferQueue.length
    ? "+ Add More Files"
    : isIOS()
      ? "Select Multiple Files"
      : "Select Files";
  $("sendAll").disabled = !stagedTransferQueue.length || !!batch || packing;
  $("clear").disabled = packing || !stagedTransferQueue.length;
  updateSteps();
}
function add(files) {
  if (!files || !files.length) return;
  show("pickerHelp", false);
  if (step === 2) switchTab(false);
  Array.prototype.forEach.call(files, function (f) {
    stagedTransferQueue.push({ name: safeName(f.name), size: f.size, file: f });
  });
  draw();
}
function zipBudget() {
  return smallDevice()
    ? Math.min(268435456, (navigator.deviceMemory || 1) * 134217728)
    : 1610612736;
}
function pack(list) {
  if (!list.length) return;
  var files = list.map(function (x) {
      return x.file;
    }),
    root = safeName(list[0].path.split("/")[0]);
  if ($("loose").checked) return add(files);
  loadArchive();
  if (
    total(files) > zipBudget() ||
    typeof JSZip === "undefined" ||
    typeof Promise === "undefined"
  ) {
    say(
      "Folder added as individual files. ZIP unavailable or folder exceeds this device’s ZIP memory budget."
    );
    return add(files);
  }
  try {
    var zip = new JSZip(),
      paths = Object.create(null);
    list.forEach(function (x) {
      var path = x.path.split("/").map(safeName),
        leaf = path.pop(),
        dir = path.join("/");
      if (!paths[dir]) paths[dir] = Object.create(null);
      zip.file((dir ? dir + "/" : "") + unique(leaf, paths[dir]), x.file);
    });
    say("Packing " + root + "…");
    zip.generateAsync({ type: "blob", streamFiles: true }).then(
      function (blob) {
        stagedTransferQueue.push({ name: root + ".zip", file: blob, size: blob.size });
        draw();
        say("Added " + root + ".zip");
      },
      function () {
        say("Could not pack folder. Added individual files.");
        add(files);
      }
    );
  } catch (e) {
    error(e);
    add(files);
  }
}
function chooseSource(folder) {
  var input = $(folder ? "folderInput" : "fileInput");
  var help = $("pickerHelp");
  function explain() {
    help.hidden = false;
    help.textContent =
      "If no file picker opens, this browser may not provide file access. Try a browser with uploads enabled, or use Text or link.";
  }
  if (input.type !== "file" || !("files" in input)) return explain();
  if (profile.limited) explain();
  try {
    if (typeof input.showPicker === "function") input.showPicker();
    else input.click();
  } catch (e) {
    try {
      input.click();
    } catch (err) {
      explain();
    }
  }
}
$("pick").onclick = function () {
  chooseSource(false);
};
$("folder").onclick = function () {
  chooseSource(true);
};
$("clear").onclick = function () {
  undoPoint();
  stagedTransferQueue = [];
  draw();
};
$("fileInput").onchange = function () {
  var files = Array.prototype.slice.call(this.files);
  this.value = "";
  add(files);
};
$("folderInput").onchange = function () {
  var files = Array.prototype.slice.call(this.files);
  this.value = "";
  pack(
    files.map(function (f) {
      return { file: f, path: f.webkitRelativePath || "Folder/" + f.name };
    })
  );
};
function walk(entry, path, list, done) {
  function fail(e) {
    error(e);
    done();
  }
  var name = path + entry.name;
  if (entry.isFile)
    return entry.file(function (f) {
      list.push({ file: f, path: name });
      done();
    }, fail);
  var reader = entry.createReader();
  function more() {
    reader.readEntries(function (entries) {
      var left = entries.length;
      if (!left) return done();
      entries.forEach(function (child) {
        walk(child, name + "/", list, function () {
          if (!--left) more();
        });
      });
    }, fail);
  }
  more();
}
window.ondragover = function (e) {
  if (!editingField(e.target)) e.preventDefault();
};
window.ondrop = function (e) {
  if (editingField(e.target) || (step === 2 && !$("textPane").hidden)) {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) e.preventDefault();
    return;
  }
  e.preventDefault();
  var dt = e.dataTransfer;
  if (!dt.items || !dt.items.length || !dt.items[0].webkitGetAsEntry) return add(dt.files);
  Array.prototype.forEach.call(dt.items, function (it) {
    var entry = it.webkitGetAsEntry(),
      list = [];
    if (entry && entry.isDirectory)
      walk(entry, "", list, function () {
        pack(list);
      });
    else if (it.kind === "file") {
      var f = it.getAsFile();
      if (f) add([f]);
    }
  });
};
document.onpaste = function (e) {
  if (e.defaultPrevented || !e.clipboardData || !$("overlay").hidden || editingField(e.target))
    return;
  if (step === 2 && !$("textPane").hidden) {
    var text = e.clipboardData.getData("text/plain");
    if (text) {
      e.preventDefault();
      insertNote(text);
    } else if (e.clipboardData.files && e.clipboardData.files.length)
      say("Choose Files to paste an image.");
    return;
  }
  var files = e.clipboardData.files;
  if (files && files.length) {
    e.preventDefault();
    add(files);
  }
};
