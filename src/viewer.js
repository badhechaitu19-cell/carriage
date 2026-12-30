// Keep file handling inside the page on browsers without a download manager.
var previewTypes = {
  jpg: "image/jpeg",
  jpe: "image/jpeg",
  jfif: "image/jpeg",
  pjpeg: "image/jpeg",
  pjp: "image/jpeg",
  heic: "image/heic",
  heif: "image/heif",
  apng: "image/apng",
  ico: "image/x-icon",
  tiff: "image/tiff",
  tif: "image/tiff",
  jxl: "image/jxl",
  aif: "audio/aiff",
  aiff: "audio/aiff",
  aifc: "audio/aiff",
  m4b: "audio/mp4",
  m4p: "audio/mp4",
  mp2: "audio/mpeg",
  mpa: "audio/mpeg",
  amr: "audio/amr",
  caf: "audio/x-caf",
  au: "audio/basic",
  wma: "audio/x-ms-wma",
  mid: "audio/midi",
  midi: "audio/midi",
  avi: "video/x-msvideo",
  wmv: "video/x-ms-wmv",
  "3gp": "video/3gpp",
  "3g2": "video/3gpp2",
  mpeg: "video/mpeg",
  mpg: "video/mpeg",
  mpe: "video/mpeg",
  mts: "video/mp2t",
  m2ts: "video/mp2t",
  qt: "video/quicktime",
  ogm: "video/ogg",
  mp4v: "video/mp4",
  ssa: "text/plain",
  ass: "text/plain",
  ndjson: "text/plain",
  toml: "text/plain",
  markdown: "text/plain",
  ics: "text/plain",
  vcf: "text/plain",
  rst: "text/plain",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  bmp: "image/bmp",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  wav: "audio/wav",
  flac: "audio/flac",
  aac: "audio/aac",
  mp4: "video/mp4",
  m4v: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  mkv: "video/x-matroska",
  txt: "text/plain",
  csv: "text/plain",
  md: "text/plain",
  json: "text/plain",
  srt: "text/plain",
  log: "text/plain",
  yaml: "text/plain",
  yml: "text/plain",
  xml: "text/plain",
  tsv: "text/plain",
  ini: "text/plain",
  css: "text/plain",
  opus: "audio/ogg",
  weba: "audio/webm",
  ogv: "video/ogg",
  vtt: "text/plain"
};
function previewType(name) {
  var ext = String(name).toLowerCase().split(".").pop();
  if (ext === "pdf" && navigator.pdfViewerEnabled === true && !profile.limited)
    return "application/pdf";
  return Object.prototype.hasOwnProperty.call(previewTypes, ext) ? previewTypes[ext] : "";
}
function shareFileButton(row, name, blob, state) {
  if (
    typeof navigator.share !== "function" ||
    typeof navigator.canShare !== "function" ||
    typeof File !== "function"
  )
    return;
  var ext = name.toLowerCase().split(".").pop(),
    types = {
      pdf: "application/pdf",
      doc: "application/msword",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      xls: "application/vnd.ms-excel",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ppt: "application/vnd.ms-powerpoint",
      pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      odt: "application/vnd.oasis.opendocument.text",
      ods: "application/vnd.oasis.opendocument.spreadsheet",
      odp: "application/vnd.oasis.opendocument.presentation",
      rtf: "application/rtf",
      zip: "application/zip",
      epub: "application/epub+zip",
      csv: "text/csv",
      json: "application/json",
      md: "text/markdown"
    };
  var mime = Object.prototype.hasOwnProperty.call(types, ext)
    ? types[ext]
    : previewType(name) || "application/octet-stream";
  try {
    var payload = { files: [new File([blob], safeName(name), { type: mime })] };
    if (!navigator.canShare(payload)) return;
    var share = btn(row, isIOS() ? "Share / Save to Files" : "Share file", function () {
      function fail(err) {
        share.disabled = false;
        state.textContent =
          err && err.name === "AbortError"
            ? "Share cancelled. Your file is still here."
            : "Sharing unavailable. Keep a browser copy or try Download.";
      }
      share.disabled = true;
      try {
        navigator.share(payload).then(function () {
          share.disabled = false;
          state.textContent = "Check the destination you selected before dismissing this copy.";
        }, fail);
      } catch (e) {
        fail(e);
      }
    });
  } catch (e) {}
}
function previewMode() {
  return $("tvPreview").checked;
}
function setupViewer() {
  $("keepLocal").checked = read("carriage_keep_local", false) === true;
  $("keepLocal").onchange = function () {
    store("carriage_keep_local", this.checked);
    refreshStorage();
  };
  var check = $("tvPreview");
  check.checked = read(
    "carriage_preview_v1",
    profile.tv || isIOS() || !("download" in document.createElement("a"))
  );
  check.onchange = function () {
    store("carriage_preview_v1", check.checked);
    refreshStorage();
  };
  if (profile.tv) {
    ["scan"].forEach(function (id) {
      show(id, false);
    });
  }
  refreshStorage();
}
function previewFile(name, blob, mime, saved, autoKeep) {
  var area = $("inbox"),
    row = el("div", null, area, "item viewer"),
    kind = mime ? mime.split("/")[0] : "file";
  area.insertBefore(row, area.firstChild);
  area.classList.add("hasViewer");
  el("strong", name + " · " + size(blob.size), row);
  var place = el(
    "p",
    saved
      ? "Saved files · This browser only"
      : "Temporary · Closing this tab discards unsaved files.",
    row
  );
  place.setAttribute("role", "status");
  var state = el(
      "p",
      mime ? "" : "Preview unavailable for this format. Save a copy to open with another app.",
      row
    ),
    surface = el("div", null, row);
  var api = window.URL || window.webkitURL,
    url,
    reader,
    media,
    closed = false,
    triedData = false;
  function reset() {
    if (media) {
      media.onerror = media.onload = media.onplaying = null;
      if (media.pause) media.pause();
      media.removeAttribute("src");
      empty(surface);
      media = null;
    }
    if (url) {
      try {
        api.revokeObjectURL(url);
      } catch (e) {}
      url = null;
    }
  }
  function failed() {
    if (closed) return;
    reset();
    state.textContent =
      "This browser cannot display this file. Try JPEG, MP3 or MP4 with H.264/AAC, or open it on your phone or computer.";
  }
  function present(src) {
    if (closed) return;
    var player = (media = el(kind === "image" ? "img" : kind, null, surface));
    player.onerror = function () {
      if (player === media) fallback();
    };
    if (kind === "image") {
      player.alt = name;
      player.onload = function () {
        state.textContent = "Photo";
      };
    } else {
      player.controls = true;
      player.setAttribute("playsinline", "");
      player.setAttribute("data-nav", "true");
      player.tabIndex = 0;
      player.onplaying = function () {
        state.textContent = "Playing";
      };
    }
    player.src = src;
    if (kind !== "image") play(player);
  }
  function play(player) {
    Array.prototype.forEach.call(area.querySelectorAll("video,audio"), function (other) {
      if (player !== other) other.pause();
    });
    try {
      var playing = player.play();
      if (playing && playing.catch)
        playing.catch(function (e) {
          if (player !== media) return;
          if (e.name === "NotSupportedError") fallback();
          else state.textContent = "Press Play on the media controls to start.";
        });
    } catch (e) {
      fallback();
    }
  }
  function fallback() {
    if (closed) return;
    reset();
    if (triedData || blob.size > 4 * 1048576 || !window.FileReader) return failed();
    triedData = true;
    reader = new FileReader();
    reader.onerror = failed;
    reader.onload = function () {
      if (!closed) present(reader.result);
    };
    try {
      reader.readAsDataURL(blob.slice(0, blob.size, mime));
    } catch (e) {
      failed();
    }
  }
  function open() {
    if (mime === "application/pdf") {
      try {
        if (!url) url = api.createObjectURL(blob.slice(0, blob.size, mime));
        var link = el("a", null, row);
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.click();
        remove(link);
        state.textContent =
          "Requested the browser PDF viewer. If it did not open, use a local copy.";
      } catch (e) {
        failed();
      }
      return;
    }
    if (media) {
      if (media.play) {
        if (media.paused) play(media);
        else media.pause();
      }
      return;
    }
    if (reader && reader.readyState === 1) return;
    state.textContent = "Opening…";
    area.scrollTop = row.offsetTop - area.offsetTop;
    try {
      if (kind === "text") {
        reader = new FileReader();
        reader.onerror = failed;
        reader.onload = function () {
          if (closed) return;
          empty(surface);
          var pre = el("pre", reader.result, surface);
          pre.tabIndex = 0;
          pre.setAttribute("data-nav", "true");
          state.textContent =
            blob.size > 65536
              ? "Showing the first 64 KiB. Receive on a computer to read the whole file."
              : "Text";
        };
        reader.readAsText(blob.slice(0, 65536));
        return;
      }
      url = api.createObjectURL(blob.slice(0, blob.size, mime));
      present(url);
    } catch (e) {
      fallback();
    }
  }
  var action = mime
    ? btn(row, kind === "audio" || kind === "video" ? "Play / Pause" : "View", open)
    : null;
  if (action) {
    action.className = "primary";
    action.setAttribute("aria-label", action.textContent + " " + name);
  }
  if (mime === "application/pdf" && action) {
    action.textContent = "Open PDF";
    action.setAttribute("aria-label", "Open PDF " + name);
  }
  shareFileButton(row, name, blob, state);
  var keep;
  row.savedId = saved;
  keep = btn(row, "Keep in browser", function () {
    if (keep.disabled) return;
    keep.disabled = true;
    dismiss.disabled = true;
    place.textContent = "Saving in this browser… Keep this page open.";
    keepBlob(name, blob, function (err, id) {
      dismiss.disabled = false;
      if (err) {
        keep.disabled = false;
        place.textContent = "Not saved · " + err + " Keep this page open or try another location.";
        return;
      }
      row.savedId = id;
      if (document.activeElement === keep || document.activeElement === document.body)
        dismiss.focus();
      keep.hidden = true;
      place.textContent = "Saved in this browser · Reopen from Saved files.";
    });
  });
  keep.hidden = !!saved;
  row.forgetCopy = function () {
    row.savedId = null;
    keep.hidden = false;
    place.textContent = "Deleted from Saved files · This tab still has a temporary preview.";
  };
  if (typeof File === "function")
    btn(row, "Add to send queue", function () {
      if (packing || isTransferring) return say("Wait for the active transfer to finish.");
      try {
        add([new File([blob], name, { type: mime || "application/octet-stream" })]);
        updateSteps();
        say("Added to Files. Select a recipient to send it.");
      } catch (e) {
        say("This browser cannot add a saved copy to the queue.");
      }
    });
  if (hasDirectoryPicker())
    btn(row, "Save to folder / USB", function () {
      exportBlob(this, name, blob, row);
    });
  if ("download" in document.createElement("a") && !/Tizen|Web0S|webOS/i.test(ua))
    btn(row, "Download copy", function () {
      try {
        offerDownload(name, blob, true);
      } catch (e) {
        say("Download unavailable. Keep the browser copy.");
      }
    });
  var dismiss = btn(row, "Dismiss", function () {
    closed = true;
    if (reader && reader.readyState === 1) reader.abort();
    reset();
    remove(row);
    blob = null;
    if (!area.querySelector(".viewer")) area.classList.remove("hasViewer");
    var next = area.querySelector("button");
    (next || $("activity")).focus();
  });
  if (autoKeep && keep) keep.click();
  if ($("overlay").hidden) {
    (
      action ||
      (!keep.hidden && !keep.disabled
        ? keep
        : row.querySelector("button:not([hidden]):not([disabled])")) ||
      $("library")
    ).focus();
    window.scrollTo(0, 0);
  }
}
