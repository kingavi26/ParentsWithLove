(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var log = $("au-log"), form = $("au-form"), input = $("au-input"), send = $("au-send");
  var history = [], round = 0, reviewer = "";
  try { reviewer = localStorage.getItem("pwl-autism-reviewer") || ""; } catch (e) {}

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function mode() { return document.querySelector('input[name="mode"]:checked').value; }
  function getJson(url, body) {
    return fetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) } : { credentials: "same-origin" })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); });
  }
  function link(s) { var a = el("a", null, s.title); a.href = s.url; a.target = "_blank"; a.rel = "noopener"; return a; }
  // "**bold**" and "## heading" from the AI, shown as bold; never as HTML.
  function rich(box, text) {
    String(text).replace(/^#{1,4}\s*(.+)$/gm, "**$1**").split(/(\*\*[^*\n]+\*\*)/).forEach(function (p) {
      if (/^\*\*[^*\n]+\*\*$/.test(p)) box.appendChild(el("strong", null, p.slice(2, -2)));
      else box.appendChild(document.createTextNode(p));
    });
  }
  function bubble(role, text, kind) {
    var d = el("div", "mind-msg mind-" + role + (kind ? " mind-kind-" + kind : ""));
    d.dir = "auto"; rich(d, text); log.appendChild(d);
    d.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return d;
  }

  function reviewBox(q, m, data) {
    var box = el("div", "au-review"); box.dir = "ltr";
    box.appendChild(el("strong", null, "Doctor's check: is this answer correct?"));
    var name = el("input"); name.placeholder = "Your name"; name.setAttribute("aria-label", "Your name"); name.value = reviewer;
    var note = el("textarea"); note.rows = 3; note.dir = "auto"; note.placeholder = "What should change? (needed for “Needs a change”)"; note.setAttribute("aria-label", "What should change");
    var row = el("div", "mind-row"), ok = el("button", "au-ok", "Correct"), ch = el("button", "mind-ghost", "Needs a change"), msg = el("span", "mind-point");
    msg.setAttribute("role", "status"); ok.type = ch.type = "button";
    function save(verdict) {
      ok.disabled = ch.disabled = true; msg.textContent = "Saving…";
      reviewer = name.value.trim();
      try { localStorage.setItem("pwl-autism-reviewer", reviewer); } catch (e) {}
      getJson("/api/lab/autism-review", { question: q, answer: data.reply, mode: m, sources: data.sources.map(function (s) { return s.id; }), verdict: verdict, reviewer: reviewer, note: note.value })
        .then(function (x) {
          if (x.ok) { box.textContent = ""; box.appendChild(el("strong", null, verdict === "correct" ? "Saved: marked correct by " + reviewer + "." : "Saved: change requested by " + reviewer + ".")); return; }
          msg.textContent = x.j.error || "Couldn't save."; ok.disabled = ch.disabled = false;
        }).catch(function () { msg.textContent = "Couldn't reach the server."; ok.disabled = ch.disabled = false; });
    }
    ok.addEventListener("click", function () { save("correct"); });
    ch.addEventListener("click", function () { save("change"); });
    row.appendChild(ok); row.appendChild(ch); row.appendChild(msg);
    box.appendChild(name); box.appendChild(note); box.appendChild(row);
    return box;
  }

  function ask(text) {
    if (send.disabled) return;
    var m = mode(), mine = round;
    bubble("user", text); history.push({ role: "user", content: text });
    send.disabled = true;
    var wait = bubble("assistant", "Reading the sources…");
    getJson("/api/lab/autism-chat", { history: history, mode: m }).then(function (x) {
      if (mine !== round) return;
      wait.remove();
      if (!x.ok) { history.pop(); input.value = input.value || text; bubble("assistant", x.status === 401 ? "Your login has ended. Please log in to the admin page again." : x.j.error || "Something went wrong.", "error"); return; }
      var b = bubble("assistant", x.j.reply, x.j.kind);
      if (x.j.kind === "answer" && !x.j.checked) b.insertBefore(el("div", "au-warn", "The automatic check did not fully pass this answer. Please read it with extra care."), b.firstChild);
      if (x.j.sources.length) {
        var box = el("div", "mind-sources"); box.dir = "ltr";
        x.j.sources.forEach(function (s, i) {
          var r = el("div"); r.appendChild(document.createTextNode("[" + (i + 1) + "] ")); r.appendChild(link(s));
          r.appendChild(document.createTextNode(" · " + s.org + " · " + s.level)); box.appendChild(r);
        });
        b.appendChild(box);
      } else if (x.j.kind === "answer") b.appendChild(el("div", "mind-sources", "No checked source was used: this is general knowledge from the AI."));
      if (x.j.kind === "answer") b.appendChild(reviewBox(text, m, x.j));
      history.push({ role: "assistant", content: x.j.reply });
    }).catch(function () {
      if (mine !== round) return;
      wait.remove(); history.pop(); input.value = input.value || text; bubble("assistant", "Couldn't reach the server. Please try again.", "error");
    }).then(function () { if (mine === round) send.disabled = false; });
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); var t = input.value.trim(); if (!t || send.disabled) return; input.value = ""; ask(t); });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  function reset() { round++; history = []; log.textContent = ""; send.disabled = false; }
  $("au-clear").addEventListener("click", function () { reset(); input.focus(); });

  var loaded = {};
  function view(v) {
    document.querySelectorAll(".mind-tab").forEach(function (t) { t.classList.toggle("is-on", t.dataset.view === v); });
    ["chat", "questions", "sources", "reviews"].forEach(function (x) { $("v-" + x).hidden = x !== v; });
    if (v === "questions" && !loaded.q) { loaded.q = true; loadQuestions(); }
    if (v === "reviews") loadReviews();
  }
  document.querySelectorAll(".mind-tab").forEach(function (t) { t.addEventListener("click", function () { view(t.dataset.view); }); });

  function loadQuestions() {
    getJson("/lab/autism/autism-questions.json").then(function (x) {
      x.j.topics.forEach(function (t) {
        $("au-questions").appendChild(el("h2", null, t.topic));
        t.items.forEach(function (i) {
          var b = el("button", "au-q"); b.type = "button";
          b.appendChild(el("span", "au-tag" + (i.mode === "doctor" ? " is-doctor" : ""), i.mode === "doctor" ? "Doctor" : "Parent"));
          b.appendChild(document.createTextNode(i.q));
          b.addEventListener("click", function () { reset(); document.querySelector('input[name="mode"][value="' + i.mode + '"]').checked = true; view("chat"); ask(i.q); });
          $("au-questions").appendChild(b);
        });
      });
    }).catch(function () { loaded.q = false; $("au-questions").textContent = "Couldn't load the questions."; });
  }

  getJson("/api/lab/autism-sources").then(function (x) {
    var all = x.j.entries; $("au-count").textContent = all.length + " checked";
    function draw() {
      var q = $("au-search").value.trim().toLowerCase(), box = $("au-sources"), topic = ""; box.textContent = "";
      all.filter(function (s) { return !q || JSON.stringify(s).toLowerCase().indexOf(q) !== -1; }).forEach(function (s) {
        if (s.topic !== topic) { topic = s.topic; box.appendChild(el("h2", null, topic)); }
        var d = el("div", "au-src"); d.appendChild(link(s)); d.appendChild(el("div", "mind-point", s.org + " · " + s.level));
        var ul = el("ul"); s.points.forEach(function (p) { ul.appendChild(el("li", null, p)); }); d.appendChild(ul); box.appendChild(d);
      });
      if (!box.children.length) box.textContent = "Nothing found.";
    }
    $("au-search").addEventListener("input", draw); draw();
  }).catch(function () { $("au-sources").textContent = "Couldn't load the sources."; });

  function loadReviews() {
    getJson("/api/lab/autism-reviews").then(function (x) {
      var box = $("au-reviews"); box.textContent = "";
      if (!x.j.reviews.length) { box.textContent = "No reviews yet."; return; }
      x.j.reviews.forEach(function (r) {
        var d = el("details", "mind-q"), sm = el("summary"); sm.dir = "auto";
        sm.appendChild(el("span", "au-tag is-" + r.verdict, r.verdict === "correct" ? "Correct" : "Needs a change")); sm.appendChild(document.createTextNode(r.question)); d.appendChild(sm);
        d.appendChild(el("p", "mind-point", r.reviewer + " · " + r.created_at.slice(0, 10) + " · for a " + r.mode));
        if (r.note) { var n = el("p", "au-pre", "Doctor's note: " + r.note); n.dir = "auto"; d.appendChild(n); }
        var a = el("p", "au-pre"); a.dir = "auto"; rich(a, r.answer); d.appendChild(a); box.appendChild(d);
      });
    }).catch(function () { $("au-reviews").textContent = "Couldn't load the reviews."; });
  }
})();
