// Native inputs handle IME, phone remotes, accessibility tools and normal clipboard shortcuts.
var composingInput = false;
function editingField(a) {
  return !!(
    a &&
    (a.isContentEditable ||
      a.tagName === "TEXTAREA" ||
      (a.tagName === "INPUT" && !/^(checkbox|radio|button|file|submit)$/.test(a.type)))
  );
}
function normalizeCode(s) {
  return String(s)
    .replace(/[０-９٠-٩۰-۹०-९]/g, function (c) {
      var n = c.charCodeAt(0);
      return String(n - (n >= 65296 ? 65296 : n >= 2406 ? 2406 : n >= 1776 ? 1776 : 1632));
    })
    .replace(/[^0-9]/g, "")
    .slice(0, 4);
}
function cleanCode() {
  var field = $("digits"),
    s = normalizeCode(field.value);
  if (field.value !== s) field.value = s;
}
document.addEventListener(
  "compositionstart",
  function () {
    composingInput = true;
  },
  true
);
document.addEventListener(
  "compositionend",
  function (e) {
    composingInput = false;
    if (e.target === $("digits")) cleanCode();
  },
  true
);
document.addEventListener(
  "blur",
  function (e) {
    if (editingField(e.target)) composingInput = false;
  },
  true
);
$("digits").oninput = function (e) {
  if (!composingInput && !e.isComposing) cleanCode();
};
$("digits").onchange = cleanCode;
$("digits").onpaste = function (e) {
  if (!e.clipboardData) return;
  var raw = e.clipboardData.getData("text/plain").trim();
  if (!raw) return;
  var code = parseCode(raw) || normalizeCode(raw);
  if (code.length === 4 && (parseCode(raw) || /^[\d０-９٠-٩۰-۹०-९\s-]+$/.test(raw))) {
    e.preventDefault();
    this.value = code;
  }
};
function copy(value) {
  function manual() {
    var box = modal("Copy text"),
      field = el("textarea", null, box, "full");
    field.readOnly = true;
    field.value = value;
    field.setAttribute("aria-label", "Text to copy");
    field.setAttribute("data-nav", "true");
    el(
      "p",
      "Clipboard access is unavailable here. Use your browser’s Copy command if available.",
      box
    );
    field.focus();
    field.select();
  }
  try {
    if (navigator.clipboard && navigator.clipboard.writeText)
      return navigator.clipboard.writeText(value).then(function () {
        say("Copied");
      }, manual);
  } catch (e) {}
  manual();
}
function insertNote(text) {
  var n = $("note");
  if (!text || $("textPane").hidden || step !== 2) return;
  var from = typeof n.selectionStart === "number" ? n.selectionStart : n.value.length;
  var to = typeof n.selectionEnd === "number" ? n.selectionEnd : from;
  var room = n.maxLength - n.value.length + (to - from);
  if (text.length > room) return say("That text is too long. Shorten it before pasting.");
  n.focus();
  if (n.setRangeText) n.setRangeText(text, from, to, "end");
  else n.value = n.value.slice(0, from) + text + n.value.slice(to);
  updateSteps();
}
$("note").oninput = function () {
  updateSteps();
};
$("selectNote").onclick = function () {
  $("note").focus();
  $("note").select();
};
$("copyNote").onclick = function () {
  var n = $("note"),
    part = n.value.slice(n.selectionStart, n.selectionEnd);
  if (!n.value) return say("Enter text or a link to copy.");
  copy(part || n.value);
};
$("pasteNote").onclick = function () {
  var n = $("note"),
    original = n.value;
  function manual() {
    n.focus();
    say("Use Paste in your keyboard, phone remote or browser, or press Ctrl / ⌘ + V.");
  }
  try {
    if (navigator.clipboard && navigator.clipboard.readText)
      return navigator.clipboard.readText().then(function (s) {
        if (n.value !== original || step !== 2 || $("textPane").hidden) return;
        if (s) insertNote(s);
        else manual();
      }, manual);
  } catch (e) {}
  manual();
};
