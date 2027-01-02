// Practice on the self-confidence page (Shahrokh, 1 Jan 2027): ten situations
// from easy to hard; the AI plays the other person, then gives feedback.
// Uses the same routes as Practice in Minds With Love; nothing is stored.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, L = window.LAB_LANG;
  var scenarios = null, current = null, history = [], round = 0;
  var log = $("pr-log"), input = $("pr-input"), send = $("pr-send"), fb = $("pr-feedback");
  function msg(role, text, cls) {
    var d = document.createElement("div"); d.className = "mind-msg mind-" + role + (cls ? " " + cls : ""); d.dir = "auto"; d.textContent = text;
    log.appendChild(d); d.scrollIntoView({ block: "nearest", behavior: "smooth" }); return d;
  }
  function busy(b) { send.disabled = fb.disabled = b; }
  function reset() { round++; history = []; log.textContent = ""; busy(false); }
  function pick(s) {
    current = s; reset();
    Array.prototype.forEach.call($("pr-list").children, function (b) { var on = b.dataset.id === s.id; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", String(on)); });
    $("pr-title").textContent = s.title;
    var box = $("pr-setup"), words = s.setup + "\nYour goal: " + s.goal;
    box.dir = "auto"; box.textContent = words;
    $("pr-tr").textContent = ""; $("pr-tr").appendChild(L.translate(words, "en", function (t) { box.textContent = t; }));
    $("pr-box").hidden = false;
  }
  function call(body, done) {
    var mine = round, wait = msg("assistant", "…"); busy(true);
    fetch("/api/lab/mind-practice", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
      .then(function (x) { if (mine !== round) return; wait.remove(); busy(false); done(x.ok ? null : x.status === 401 ? "Your login has ended. Please log in to the admin page again." : x.j.error || "Something went wrong.", x.j); })
      .catch(function () { if (mine !== round) return; wait.remove(); busy(false); done(L.t("error", "Couldn't reach the server. Please try again.")); });
  }
  $("pr-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var t = input.value.trim(); if (!t || !current || send.disabled) return;
    input.value = ""; msg("user", t); history.push({ role: "user", content: L.prefix() + t });
    call({ scenarioId: current.id, history: history }, function (err, j) {
      if (err) { history.pop(); input.value = input.value || t; msg("assistant", err, "mind-kind-error"); return; }
      msg("assistant", j.reply, j.outOfRole ? "mind-kind-crisis" : "mind-role"); history.push({ role: "assistant", content: j.reply });
    });
  });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("pr-form").requestSubmit(); } });
  fb.addEventListener("click", function () {
    if (!current || fb.disabled || !history.length) { input.focus(); return; }
    call({ scenarioId: current.id, history: history, mode: "feedback" }, function (err, j) { msg("assistant", err || j.feedback, err ? "mind-kind-error" : j.kind === "feedback" ? "mind-kind-feedback" : "mind-kind-crisis"); });
  });
  $("pr-restart").addEventListener("click", function () { reset(); input.focus(); });
  window.LAB_PRACTICE = { load: function () {
    if (scenarios) return; scenarios = [];
    fetch("/api/lab/mind-practice/scenarios?group=confidence", { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (j) {
      scenarios = j.scenarios;
      scenarios.forEach(function (s) { var b = document.createElement("button"); b.type = "button"; b.className = "mind-chip"; b.dataset.id = s.id; b.textContent = s.title; b.addEventListener("click", function () { pick(s); }); $("pr-list").appendChild(b); });
      pick(scenarios[0]);
    }).catch(function () { scenarios = null; $("pr-list").textContent = "Couldn't load the situations. Please reload the page."; });
  } };
})();

// The 50 do's and don'ts for couples: English and Persian are written, the
// other languages use the Translate button.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, L = window.LAB_LANG, items = null;
  function draw(lines) {
    var fa = L.code() === "fa", list = $("ru-list"); list.textContent = "";
    items.forEach(function (r, i) {
      var li = document.createElement("li"), b = document.createElement("strong"), t = document.createElement("span");
      li.dir = "auto"; li.className = r.do ? "au-do" : "au-dont";
      b.textContent = (r.do ? "\u2713 " + L.t("doF", "Do") : "\u2717 " + L.t("dontF", "Don't")) + ": ";
      t.textContent = lines ? lines[i] : fa ? r.fa : r.en; li.appendChild(b); li.appendChild(t);
      if (r.source) { var a = document.createElement("a"); a.href = r.source.url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.className = "mind-point"; a.dir = "ltr"; a.style.unicodeBidi = "isolate"; a.textContent = r.source.org.replace(/\s*\(.*\)$/, ""); li.appendChild(document.createTextNode(" ")); li.appendChild(a); }
      list.appendChild(li);
    });
  }
  function paint() {
    if (!items) return;
    draw(); var box = $("ru-tr"); box.textContent = "";
    if (L.code() === "fa") return;
    box.appendChild(L.translate(items.map(function (r, i) { return i + 1 + ". " + r.en; }).join("\n"), "en", function (text) {
      var lines = String(text).split(/\n+/).map(function (x) { return x.replace(/^\s*[\d\u0660-\u0669\u06f0-\u06f9\u0966-\u096f]+\s*[.)\u3001:-]?\s*/, "").trim(); }).filter(Boolean);
      draw(lines.length === items.length ? lines : null);
    }));
  }
  L.onChange(paint);
  window.LAB_RULES = { load: function () {
    if (items) return;
    fetch("/lab/confidence/rules.json", { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (j) { items = j.items; paint(); })
      .catch(function () { $("ru-list").textContent = "Couldn't load the list. Please reload the page."; });
  } };
})();
