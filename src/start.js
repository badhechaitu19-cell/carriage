function parseCode(s) {
  var m = String(s).match(/(?:^|[?&#]join=)(\d{4})(?:$|[&#])/);
  return m ? m[1] : "";
}
$("scan").onclick = function () {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
    return say("Camera unavailable. Enter a code instead.");
  var detector = null;
  try {
    if (window.BarcodeDetector) detector = new window.BarcodeDetector({ formats: ["qr_code"] });
  } catch (e) {}
  if (!detector) loadScanner();
  if (!detector && typeof jsQR === "undefined")
    return say("Scanner unavailable. Enter the code manually.");
  var c = modal("Scan pairing QR"),
    v = el("video", null, c),
    canvas = el("canvas"),
    ctx = canvas.getContext("2d"),
    stopped = false,
    stream;
  v.setAttribute("playsinline", "");
  v.muted = true;
  function halt() {
    if (stream)
      stream.getTracks().forEach(function (track) {
        track.stop();
      });
  }
  stopCamera = function () {
    stopped = true;
    halt();
    stopCamera = null;
  };
  function again(value) {
    if (stopped) return;
    var code = parseCode(value);
    if (code) {
      closeModal();
      $("digits").value = code;
      connect(code);
    } else setTimeout(scan, smallDevice() ? 320 : 180);
  }
  function scan() {
    if (stopped) return;
    if (!v.videoWidth) return again("");
    if (detector)
      return detector.detect(v).then(
        function (result) {
          again(result.length ? result[0].rawValue : "");
        },
        function () {
          detector = null;
          loadScanner();
          again("");
        }
      );
    if (typeof jsQR === "undefined") {
      closeModal();
      return say("Scanner unavailable. Type the code.");
    }
    canvas.width = Math.min(smallDevice() ? 448 : 720, v.videoWidth);
    canvas.height = (canvas.width * v.videoHeight) / v.videoWidth;
    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    var image = ctx.getImageData(0, 0, canvas.width, canvas.height),
      found = jsQR(image.data, image.width, image.height);
    again(found ? found.data : "");
  }
  navigator.mediaDevices
    .getUserMedia({ video: { facingMode: "environment" } })
    .then(function (s) {
      stream = s;
      if (stopped) return halt();
      v.srcObject = s;
      return v.play();
    })
    .then(scan, function (e) {
      if (!stopped) {
        closeModal();
        error(e);
      }
    });
};
function init() {
  WORKER_URL = WORKER_URL.replace(/\/+$/, "");
  $("nickname").value = read("carriage_name", "") || suggestedName();
  if (
    !read("carriage_name", "") &&
    navigator.userAgentData &&
    navigator.userAgentData.getHighEntropyValues
  ) {
    var initial = $("nickname").value;
    navigator.userAgentData.getHighEntropyValues(["model"]).then(
      function (data) {
        if (
          data.model &&
          data.model.length > 1 &&
          $("nickname").value === initial &&
          !read("carriage_name", "")
        ) {
          $("nickname").value = data.model.slice(0, 50);
          updateIdentity();
        }
      },
      function () {}
    );
  }
  $("nickname").onchange = function () {
    if (!this.value.trim()) {
      store("carriage_name", "");
      this.value = suggestedName();
    } else store("carriage_name", nickname());
    updateIdentity();
  };
  switchTab(false);
  setupSteps();
  $("zipName").value = read("carriage_zip", "");
  $("archive").value = read("carriage_archive", "");
  $("zipName").oninput = function () {
    store("carriage_zip", this.value);
  };
  $("archive").oninput = function () {
    store("carriage_archive", this.value);
  };
  $("bundle").onchange = function () {
    show("zipField", this.checked);
  };
  $("packAll").onchange = function () {
    show("archiveField", this.checked);
  };
  $("trust").checked = read("carriage_trust", false) === true;
  $("trust").onchange = function () {
    store("carriage_trust", this.checked);
  };
  show("folder", "webkitdirectory" in $("folderInput") || "directory" in $("folderInput"));
  show("looseLabel", !$("folder").hidden);
  show("choose", typeof window.showDirectoryPicker === "function");
  show("nearPanel", !!WORKER_URL);
  hints();
  nav();
  draw();
  targets();
  database();
  renderCode();
  timer();
  pollGamepadLoop(0);

  joining = parseCode(location.hash) || parseCode(location.search);
  if (joining) {
    $("digits").value = joining;
    history.replaceState(history.state, "", location.pathname);
  }
  setupViewer();
  preferences();
  startPeer();
  updates();
}
function preferences() {
  ["private", "relayOnly", "reduce", "loose", "speed", "bundle", "packAll"].forEach(function (id) {
    var input = $(id),
      check = input.type === "checkbox",
      key = "carriage_" + id + "_v2",
      prop = check ? "checked" : "value";
    input[prop] = read(key, input[prop]);
    input.addEventListener("change", function () {
      store(key, input[prop]);
      if (id === "reduce") motion();
      else discover();
    });
  });
  function motion() {
    document.body.classList.toggle("reduce", $("reduce").checked);
  }
  motion();
  $("bundle").onchange();
  refreshStorage();
  $("packAll").onchange();
  $("renameSelf").onclick = $("editName").onclick;
  $("controlsHelp").onclick = controlsHelp;
  $("activity").onclick = function () {
    navigate(4);
  };
  $("backFlow").onclick = backStep;
  $("another").onclick = function () {
    navigate(recipients().length ? 2 : 0);
  };
  $("copyCode").onclick = function () {
    if (relayReady) copy(myCode);
  };
  $("rotate").onclick = function () {
    var m = helloData();
    m.rotate = true;
    if (relayReady) signal(m);
  };
  $("zoom").onclick = function () {
    if (relayReady)
      new QRCode(modal("Scan to pair"), {
        text: localUrl + "#join=" + myCode,
        width: 340,
        height: 340
      });
  };
  $("report").onclick = function () {
    copy(
      "Carriage " +
        document.documentElement.getAttribute("data-build") +
        " · " +
        profile.type +
        " · " +
        $("diag").textContent +
        "\nSender model, OS version, browser version\nReceiver model, OS version, browser version\nNetwork, pairing method, file type and size\nSteps to reproduce\nExpected result\nActual result and exact error\nFrequency\nAttach a redacted screenshot if possible."
    );
  };
  var help = {
    code: "Keep this private. Compare the sender’s code before pairing.",
    nickname: "Choose a recognizable name. Browsers may hide your system name.",
    digits: "Read the code from the other screen. Enter it here and press Connect.",
    scan: "Allow camera access to scan the other device’s QR.",
    near: "Only active Carriage users with a matching network can appear. Use a code if someone is missing.",
    targets: "Check each recipient, then choose Next. The × disconnects them.",
    pick: "Choose files, drop them here or paste a screenshot.",
    folder: "ZIP keeps subfolders. Individual mode sends files separately.",
    packAll: "Give the ZIP a name or leave it blank for the default.",
    note: "Paste text or a link. The receiving browser can download a public file after confirmation.",
    sendAll: "Keep both tabs awake until the receiver verifies the files.",
    flows: "Pause or resume each transfer. Retry unfinished files after pairing again.",
    private: "Others can still use your code to request pairing.",
    trust: "Only enable on a private network. This includes every device you approve.",
    speed: "Automatic adapts to the smaller device. Low resource uses smaller packets.",
    tvPreview: "Preview compatible files here when your browser cannot save downloads.",
    choose: "Select a folder to save directly where your browser permits.",
    bundle: "Bundle received files when browser download mode is active.",
    relayOnly: "Use when direct connections fail. Transfer data passes through the server.",
    diag: "Copy a report without codes, file names or addresses."
  };
  Object.keys(help).forEach(function (id) {
    var node = $(id),
      host =
        (node.closest
          ? node.closest("label")
          : node.parentNode.tagName === "LABEL"
            ? node.parentNode
            : null) || node,
      b = btn(host.parentNode, "?", function () {
        explain();
      });
    host.parentNode.insertBefore(b, host.nextSibling);
    if (id === "scan" || id === "digits") {
      var group = el("div", null, host.parentNode, "entryGroup");
      host.parentNode.insertBefore(group, host);
      group.appendChild(host);
      group.appendChild(b);
      group.hidden = host.hidden;
    }
    if (
      [
        "packAll",
        "sendAll",
        "note",
        "private",
        "trust",
        "speed",
        "tvPreview",
        "relayOnly",
        "targets",
        "flows",
        "bundle",
        "diag"
      ].indexOf(id) >= 0
    ) {
      var pair = el("div", null, host.parentNode, "withHelp");
      host.parentNode.insertBefore(pair, host);
      pair.appendChild(host);
      pair.appendChild(b);
    }
    if (id === "near") $("nearPanel").querySelector(".spread").appendChild(b);
    if (id === "pick" || id === "folder") {
      var wrap = el("div", null, host.parentNode, "pickGroup");
      wrap.appendChild(host);
      wrap.appendChild(b);
      wrap.hidden = host.hidden;
    }
    if (host.hidden || (profile.tv && id === "scan")) b.hidden = true;
    b.className = "question";
    b.setAttribute("aria-label", "Help · " + help[id]);
    b.setAttribute("aria-describedby", "tip");
    function explain() {
      $("tip").textContent = help[id];
      show("tip", true);
    }
    b.onfocus = b.onmouseenter = explain;
    b.onblur = b.onmouseleave = function () {
      show("tip", false);
    };
  });
  document.addEventListener("click", function (e) {
    if (e.target.className !== "question") show("tip", false);
  });
  document.addEventListener(
    "keydown",
    function (e) {
      if (e.keyCode === 27 && !$("tip").hidden) {
        show("tip", false);
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    },
    true
  );
  if (!profile.tv && !read("carriage_welcome", false) && !joining) {
    store("carriage_welcome", true);
    var c = modal("Welcome to Carriage"),
      input;
    el(
      "p",
      "Choose a name people will recognize. Open Carriage on both devices and compare codes before approving a request.",
      c
    );
    input = el("input", null, c, "full");
    input.value = nickname();
    input.maxLength = 50;
    input.setAttribute("aria-label", "Your device name");
    btn(c, "Continue", function () {
      $("nickname").value = input.value;
      $("nickname").onchange();
      closeModal();
    });
    btn(c, "Skip", closeModal);
  }
  nav();
}
function updates() {
  if (!("serviceWorker" in navigator)) return;
  var sw = navigator.serviceWorker,
    button = $("update"),
    build = "carriage-shell-" + document.documentElement.getAttribute("data-build");
  sw.register("./sw.js")
    .then(function (reg) {
      var candidate = null,
        known = "",
        applying = null,
        timer,
        watched = null,
        timeout,
        port;
      function release() {
        clearTimeout(timeout);
        if (port) port.close();
        port = null;
      }
      function busy() {
        return (
          savingFiles ||
          $("inbox").querySelector(".viewer") ||
          isTransferring ||
          packing ||
          stagedTransferQueue.length ||
          $("note").value ||
          Object.keys(connectedPeers).length
        );
      }
      function inspect() {
        clearTimeout(timer);
        var w = reg.waiting;
        if (!w || !sw.controller || w.state !== "installed") {
          release();
          candidate = null;
          known = "";
          show("update", false);
          return;
        }
        if (w !== candidate) {
          release();
          candidate = w;
          known = "";
          show("update", false);
          w.addEventListener("statechange", inspect);
          // Compare the waiting worker to the HTML already on screen after a network-first reload.
          var received = function (value) {
            if (w !== candidate || reg.waiting !== w) return;
            release();
            known = value;
            inspect();
          };
          try {
            var channel = new MessageChannel();
            port = channel.port1;
            port.onmessage = function (e) {
              received(e.data);
            };
            w.postMessage("carriage-version", [channel.port2]);
            timeout = setTimeout(function () {
              received("unknown");
            }, 5000);
          } catch (e) {
            received("unknown");
            return;
          }
        }
        if (!known) return;
        if (applying === w) {
          show("update", false);
          return;
        }
        if (known === build) {
          show("update", false);
          if (!busy()) w.postMessage("apply");
          else timer = setTimeout(inspect, 3000);
          return;
        }
        show("update", !busy());
        timer = setTimeout(inspect, 2000);
      }
      function watch() {
        if (reg.installing && watched !== reg.installing) {
          watched = reg.installing;
          watched.addEventListener("statechange", inspect);
        }
        inspect();
      }
      button.onclick = function () {
        if (!candidate || candidate !== reg.waiting || busy() || button.hidden) return inspect();
        applying = candidate;
        show("update", false);
        try {
          applying.postMessage("apply");
        } catch (e) {
          applying = null;
          inspect();
          return;
        }
        setTimeout(function () {
          if (applying && reg.waiting === applying) {
            applying = null;
            inspect();
          }
        }, 8000);
      };
      sw.addEventListener("controllerchange", function () {
        var requested = applying && sw.controller === applying;
        applying = null;
        show("update", false);
        if (requested && !busy()) {
          location.reload();
          return;
        }
        watch();
      });
      reg.addEventListener("updatefound", watch);
      window.addEventListener("pageshow", watch);
      window.addEventListener("focus", watch);
      document.addEventListener("visibilitychange", watch);
      watch();
    })
    .catch(function () {
      show("update", false);
    });
}
init();
