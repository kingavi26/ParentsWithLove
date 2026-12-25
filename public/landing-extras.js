/* Homepage extras (17 Dec 2026):
   1. Tap-to-try example questions under the hero question box: a tap puts
      the question in the box and sends it (through the one-time terms
      agreement, like a typed question).
   2. "A bedtime story for a hard moment": fixed topic + age, the story
      comes from POST /api/tools/help-story and is shown as plain text. */
(function () {
  "use strict";

  // 1. Example questions
  var heroForm = document.getElementById("hero-try-form");
  var heroBox = document.getElementById("hero-try-text");
  document.querySelectorAll(".try-chip[data-try-q]").forEach(function (chip) {
    chip.addEventListener("click", function () {
      if (!heroForm || !heroBox) return;
      heroBox.value = chip.getAttribute("data-try-q");
      heroBox.dispatchEvent(new Event("input", { bubbles: true }));
      if (heroForm.requestSubmit) heroForm.requestSubmit();
      else heroForm.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    });
  });

  // 2. Bedtime story
  var form = document.getElementById("story-form");
  var out = document.getElementById("story-out");
  if (!form || !out) return;
  var btn = form.querySelector("button[type=submit]");
  var busy = false;

  // Start at the child's age if the parent saved one on the Home or chatbot page.
  try {
    var ageSel = document.getElementById("story-age");
    var savedChildAge = localStorage.getItem("pwl-child-age");
    if (ageSel && savedChildAge && /^[2-8]$/.test(savedChildAge)) ageSel.value = savedChildAge;
  } catch (e) {}

  function lang() {
    var sel = document.getElementById("lang-select");
    return (sel && sel.value) || "en";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;
    busy = true;
    btn.disabled = true;
    out.hidden = false;
    out.className = "story-out is-loading";
    out.textContent = "Writing your story…";
    fetch("/api/tools/help-story", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        topic: document.getElementById("story-topic").value,
        age: Number(document.getElementById("story-age").value),
        lang: lang()
      })
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, d: d }; });
      })
      .then(function (r) {
        if (!r.ok || !r.d.text) {
          out.className = "story-out is-error";
          out.textContent = (r.d && r.d.error) || "Sorry, the story didn't work this time. Please try again in a moment.";
          return;
        }
        out.className = "story-out";
        out.textContent = "";
        var lines = String(r.d.text).trim().split("\n");
        var title = document.createElement("h3");
        title.className = "story-title";
        title.textContent = lines.shift();
        out.appendChild(title);
        var body = document.createElement("div");
        body.className = "story-body";
        body.textContent = lines.join("\n").trim();
        out.appendChild(body);
        out.scrollIntoView({ behavior: "smooth", block: "nearest" });
      })
      .catch(function () {
        out.className = "story-out is-error";
        out.textContent = "Couldn't reach the server. Please try again in a moment.";
      })
      .then(function () { busy = false; btn.disabled = false; });
  });
})();

/* "Is this normal?" age tabs (17 Dec 2026) */
(function () {
  "use strict";
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".stage-btn"));
  if (!tabs.length) return;
  function show(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false");
      var panel = document.getElementById(t.getAttribute("aria-controls"));
      if (panel) panel.hidden = !on;
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { show(t); });
    t.addEventListener("keydown", function (e) {
      var d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var next = tabs[(i + d + tabs.length) % tabs.length];
      next.focus(); show(next);
    });
  });
  // "See questions for this age": filter the library by age.
  document.querySelectorAll(".stage-link[data-stage-age]").forEach(function (a) {
    a.addEventListener("click", function () {
      var sel = document.getElementById("library-age");
      if (!sel) return;
      var want = a.getAttribute("data-stage-age");
      var apply = function () {
        if (![].some.call(sel.options, function (o) { return o.value === want; })) return false;
        sel.value = want;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      };
      if (!apply()) setTimeout(apply, 800);
    });
  });
})();
