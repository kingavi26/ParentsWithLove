/* One-time agreement before a visitor's first question (hero box, chat
   box) or first practice talk. Loaded before the other landing scripts and
   listening in the capture phase, so it runs first: if the visitor hasn't
   agreed yet, the action waits, the "Before you ask" window opens, and
   after "I agree" + Continue the same action goes ahead. The choice is
   remembered in this browser (localStorage); if storage is blocked, the
   window simply shows again next time. */
(function () {
  "use strict";

  var KEY = "pwl-terms-agreed-v1";
  var gate = document.getElementById("terms-gate");
  if (!gate) return;
  var check = document.getElementById("terms-gate-check");
  var ok = document.getElementById("terms-gate-ok");
  var cancel = document.getElementById("terms-gate-cancel");
  var pending = null;
  var lastFocus = null;
  var agreedThisVisit = false;

  function agreed() {
    if (agreedThisVisit) return true;
    try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; }
  }
  function remember() {
    agreedThisVisit = true;
    try { localStorage.setItem(KEY, "1"); } catch (e) { /* private mode */ }
  }

  function open(resume) {
    pending = resume;
    lastFocus = document.activeElement;
    check.checked = false;
    ok.disabled = true;
    gate.hidden = false;
    check.focus();
  }
  function close() {
    gate.hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  check.addEventListener("change", function () { ok.disabled = !check.checked; });
  ok.addEventListener("click", function () {
    if (!check.checked) return;
    remember();
    close();
    var run = pending;
    pending = null;
    if (run) run();
  });
  cancel.addEventListener("click", function () { pending = null; close(); });
  gate.addEventListener("click", function (e) { if (e.target === gate) { pending = null; close(); } });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !gate.hidden) { pending = null; close(); }
  });

  var FORMS = ["hero-try-form", "try-form"];
  document.addEventListener("submit", function (e) {
    var form = e.target;
    if (!form || FORMS.indexOf(form.id) === -1 || agreed()) return;
    var box = form.querySelector("textarea");
    if (box && !box.value.trim()) return; // nothing to ask yet
    e.preventDefault();
    e.stopImmediatePropagation();
    open(function () {
      if (form.requestSubmit) form.requestSubmit();
      else form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    });
  }, true);

  // Practice talk: the first "Start practice".
  document.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest ? e.target.closest("#rp-go") : null;
    if (!btn || agreed()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    open(function () { btn.click(); });
  }, true);
})();
