// Browsers forward different subsets of remote keys. Avoid system keys like Home and Volume.
var padHeld = "",
  padRepeatAt = 0,
  lastPadAction = "",
  lastPadTime = 0;
function focusStep() {
  var id = ["digits", "nextShare", "filesTab", "backSettings", "backFlow"][step];
  if (step === 0 && profile.limited) id = "connect";
  if (step === 1 && $("nextShare").disabled) id = "more";
  if (step === 2 && !$("textPane").hidden) id = "textTab";
  if (step === 4 && $("flows").querySelector("button"))
    return $("flows").querySelector("button").focus();
  if ($(id) && !$(id).disabled) $(id).focus();
  else $("help").focus();
}
function controlsHelp() {
  if (!$("overlay").hidden) {
    closeModal();
    return;
  }
  var c = modal("Remote & controller");
  [
    "Move with arrows, D-pad or left stick. Select with OK, Enter, A or Cross. Back, Escape, B or Circle returns to the previous screen.",
    "Use " +
      shortcutKey() +
      " with C to copy, V to paste, X to cut, A to select all or Z to undo. On touchscreens, press and hold text for editing options.",
    "Use a connected keyboard or focus a field and type with your phone remote. In a text field, Back leaves editing first. Ctrl or Command + Enter sends a note.",
    "L1 / LB and R1 / RB move between panels. On Share they switch Files and Text. Square / X opens these controls. Triangle / Y shows transfers. The right stick scrolls.",
    "If the TV browser forwards colour keys, Red opens these controls, Green goes to Devices, Yellow to Transfers and Blue to Settings.",
    "Play, Pause, Stop and skip keys control open media. Rewind and Fast Forward move 10 seconds. Some TV browsers keep these keys for the system.",
    "Use the on-screen controls if a key is unavailable. OS file pickers and clipboard prompts may require a remote click or keyboard."
  ].forEach(function (s) {
    el("p", s, c);
  });
}
function mediaAction(action) {
  var all = document.querySelectorAll(".viewer audio,.viewer video"),
    player = all[0];
  for (var i = 0; i < all.length; i++)
    if (!all[i].paused || all[i] === document.activeElement) {
      player = all[i];
      break;
    }
  if (!player) return false;
  try {
    if (action === "toggle") action = player.paused ? "play" : "pause";
    if (action === "play") {
      var run = player.play();
      if (run && run.catch)
        run.catch(function () {
          say("Select Play in the viewer.");
        });
    } else if (action === "pause") player.pause();
    else if (action === "stop") {
      player.pause();
      player.currentTime = 0;
    } else if (isFinite(player.duration))
      player.currentTime = Math.max(
        0,
        Math.min(player.duration, player.currentTime + (action === "forward" ? 10 : -10))
      );
  } catch (e) {
    say("Use the player controls for this file.");
  }
  return true;
}
function remoteBack() {
  if (!$("tip").hidden) {
    show("tip", false);
    return;
  }
  if (editingField(document.activeElement)) {
    var a = document.activeElement;
    a.blur();
    if (!$("overlay").hidden) $("close").focus();
    else if (a === $("note")) $("textTab").focus();
    else if (a === $("digits")) $("connect").focus();
    else if (a === $("nickname")) $("rotate").focus();
    else focusStep();
    return;
  }
  if (!$("overlay").hidden) return closeModal();
  if (step !== 0) return backStep();
  if (document.activeElement !== document.body) document.activeElement.blur();
  else say("Use your browser menu to leave Carriage.");
}
function remoteAction(action) {
  var active = document.activeElement,
    overlay = !$("overlay").hidden;
  if (action === "back") {
    remoteBack();
    return;
  }
  if (action === "help") {
    if ($("overlay").hidden || $("title").textContent === "Remote & controller") controlsHelp();
    return;
  }
  if (action === "ok") {
    if (active === document.body || active === $("main")) {
      if (overlay) $("close").focus();
      else focusStep();
      return;
    }
    if (active === $("digits") && active.value.length === 4) {
      $("connect").click();
      return;
    }
    if (active.tagName === "VIDEO" || active.tagName === "AUDIO") return mediaAction("toggle");
    if (active.click && !active.disabled) active.click();
    return;
  }
  if (/^(UP|DOWN|LEFT|RIGHT)$/.test(action)) {
    if (!overlay && (active === document.body || active === $("main"))) {
      focusStep();
      return;
    }
    if (active.tagName === "SELECT" && (action === "UP" || action === "DOWN")) {
      active.selectedIndex = Math.max(
        0,
        Math.min(active.options.length - 1, active.selectedIndex + (action === "DOWN" ? 1 : -1))
      );
      active.dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
    if (active === $("filesTab") && action === "RIGHT") return $("textTab").focus();
    if (active === $("textTab") && action === "LEFT") return $("filesTab").focus();
    if (
      (active === $("textTab") && action === "RIGHT") ||
      (active === $("filesTab") && action === "LEFT")
    )
      return;
    moveSpatialFocus(action);
    return;
  }
  if (overlay) return;
  if (action === "leftPanel" || action === "rightPanel") {
    if (step === 2) {
      switchTab(action === "rightPanel");
      $(action === "rightPanel" ? "textTab" : "filesTab").focus();
    } else focusPanel(action === "leftPanel" ? "receive" : "send");
  } else if (action === "transfers" || action === "settings" || action === "devices") {
    var target = action === "transfers" ? 4 : action === "settings" ? 3 : 1;
    if (step === target) backStep();
    else navigate(target);
  }
}
function dedicatedKey(e, k) {
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
  var key = e.key || "",
    active = document.activeElement;
  var back =
    /^(BrowserBack|GoBack|Back|XF86Back|Escape|ReturnBack)$/.test(key) ||
    k === 461 ||
    k === 10009 ||
    k === 166 ||
    k === 27;
  if (back) {
    if (!step && $("overlay").hidden && !editingField(active) && !profile.limited && k !== 27)
      return false;
    if (!e.repeat) remoteBack();
    return true;
  }
  if (editingField(active)) return false;
  var media =
    {
      MediaPlayPause: "toggle",
      MediaPlay: "play",
      MediaPause: "pause",
      MediaStop: "stop",
      MediaFastForward: "forward",
      MediaRewind: "rewind",
      MediaTrackNext: "forward",
      MediaTrackPrevious: "rewind"
    }[key] ||
    {
      10252: "toggle",
      179: "toggle",
      415: "play",
      19: "pause",
      413: "stop",
      178: "stop",
      417: "forward",
      412: "rewind"
    }[k];
  if (media && $("overlay").hidden) return mediaAction(media);
  var act =
    {
      ColorF0Red: "help",
      ColorF1Green: "devices",
      ColorF2Yellow: "transfers",
      ColorF3Blue: "settings",
      Select: "ok",
      OK: "ok",
      Accept: "ok",
      DPAD_CENTER: "ok",
      GamepadA: "ok",
      GamepadB: "back",
      GamepadX: "help",
      GamepadY: "transfers"
    }[key] || { 403: "help", 404: "devices", 405: "transfers", 406: "settings", 23: "ok" }[k];
  if (!act) return false;
  if (!e.repeat) remoteAction(act);
  return true;
}
function padAction(pad, now) {
  var buttons = pad.buttons || [],
    axes = pad.axes || [];
  function down(i) {
    return !!(buttons[i] && (buttons[i].pressed || buttons[i].value > 0.55 || buttons[i] === 1));
  }
  var act = down(1)
    ? "back"
    : down(0)
      ? "ok"
      : down(2)
        ? "help"
        : down(3)
          ? "transfers"
          : down(4)
            ? "leftPanel"
            : down(5)
              ? "rightPanel"
              : down(12) || axes[1] < -0.6
                ? "UP"
                : down(13) || axes[1] > 0.6
                  ? "DOWN"
                  : down(14) || axes[0] < -0.6
                    ? "LEFT"
                    : down(15) || axes[0] > 0.6
                      ? "RIGHT"
                      : "";
  if (!act && Math.abs(axes[3]) > 0.35) {
    var scroller = $("overlay").hidden ? window : $("overlay").querySelector("article");
    if (scroller === window) window.scrollBy(0, Math.round(axes[3] * 46));
    else scroller.scrollTop += Math.round(axes[3] * 46);
  }
  if (!act) {
    padHeld = "";
    return;
  }
  if (act === padHeld && (!/^(UP|DOWN|LEFT|RIGHT)$/.test(act) || now < padRepeatAt)) return;
  padRepeatAt = now + (act === padHeld ? 150 : 390);
  padHeld = act;
  if (!profile.game) {
    profile.game = true;
    hints();
    refreshStorage();
  }
  lastPadTime = Date.now();
  lastPadAction = act;
  inputHint("remote");
  remoteAction(act);
}
function pollGamepadLoop() {
  if (typeof navigator.getGamepads !== "function") return;
  var pad = null;
  if (!document.hidden)
    try {
      var pads = navigator.getGamepads();
      for (var i = 0; pads && i < pads.length; i++)
        if (pads[i] && pads[i].connected !== false) {
          pad = pads[i];
          break;
        }
      if (pad) padAction(pad, Date.now());
      else padHeld = "";
    } catch (e) {}
  setTimeout(pollGamepadLoop, document.hidden ? 1000 : pad ? 40 : 350);
}
