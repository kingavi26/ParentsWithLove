(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var L = window.LAB_LANG; // lang.js
  var topic = (location.pathname.match(/^\/lab\/(autism|adhd|down|anxiety|dyslexia|speech|social|depression|bullying|substance|confidence|adults|children)/) || [])[1] || "autism", API = "/api/lab/special/" + topic + "/";
  // clinic.html serves both doctor tools.
  document.querySelectorAll("[data-only]").forEach(function (n) { if (n.getAttribute("data-only") !== topic) n.remove(); });
  document.querySelectorAll("[data-page]").forEach(function (n) { if (n.getAttribute("data-page") === (topic === "adults" ? "2" : "3")) n.setAttribute("aria-current", "true"); });
  var clinic = topic === "adults" || topic === "children", self = topic === "confidence";
  var allSources = null, reviews = {};
  document.querySelectorAll(".au-switch a").forEach(function (a) { if (a.getAttribute("href") === "/lab/" + topic) a.setAttribute("aria-current", "page"); });
  if ($("au-csv")) $("au-csv").href = API + "reviews?format=csv";
  var log = $("au-log"), form = $("au-form"), input = $("au-input"), send = $("au-send");
  var history = [], round = 0, reviewer = "";
  try { reviewer = localStorage.getItem("pwl-special-reviewer") || ""; } catch (e) {}

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function mode() { var r = document.querySelector('input[name="mode"]:checked'); return r ? r.value : "doctor"; }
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
    var d = el("div", "mind-msg mind-" + role + (kind ? " mind-kind-" + kind : "")), words = el("div");
    d.dir = words.dir = "auto"; rich(words, text); d.appendChild(words); log.appendChild(d); d.words = words;
    d.scrollIntoView({ block: "nearest", behavior: "smooth" });
    return d;
  }

  function repaint(box) { return function (t) { box.textContent = ""; box.dir = "auto"; rich(box, t); }; }
  function sourceBox(list, title) {
    var box = el("div", "mind-sources"); box.dir = "ltr"; box.appendChild(el("div", "au-from", title));
    list.forEach(function (s, i) {
      var r = el("div"); r.appendChild(document.createTextNode("[" + (i + 1) + "] ")); r.appendChild(link(s));
      r.appendChild(document.createTextNode(" · " + s.org + " · " + s.level)); box.appendChild(r);
    });
    return box;
  }

  function reviewBox(q, m, data, done) {
    var box = el("div", "au-review"); box.dir = "ltr";
    box.appendChild(el("strong", null, "Doctor's check: is this answer correct?"));
    var name = el("input"); name.placeholder = "Your name"; name.setAttribute("aria-label", "Your name"); name.value = reviewer;
    var note = el("textarea"); note.rows = 3; note.dir = "auto"; note.placeholder = "What should change? (needed for “Needs a change”)"; note.setAttribute("aria-label", "What should change");
    var row = el("div", "mind-row"), ok = el("button", "au-ok", "Correct"), ch = el("button", "mind-ghost", "Needs a change"), msg = el("span", "mind-point");
    msg.setAttribute("role", "status"); ok.type = ch.type = "button";
    function save(verdict) {
      ok.disabled = ch.disabled = true; msg.textContent = "Saving…";
      reviewer = name.value.trim();
      try { localStorage.setItem("pwl-special-reviewer", reviewer); } catch (e) {}
      getJson(API + "review", { question: q, answer: data.reply, mode: m, sources: data.sources.map(function (s) { return s.id; }), verdict: verdict, reviewer: reviewer, note: note.value })
        .then(function (x) {
          if (x.ok) { box.textContent = ""; box.appendChild(el("strong", null, verdict === "correct" ? "Saved: marked correct by " + reviewer + "." : "Saved: change requested by " + reviewer + ".")); if (done) done(verdict); return; }
          msg.textContent = x.j.error || "Couldn't save."; ok.disabled = ch.disabled = false;
        }).catch(function () { msg.textContent = "Couldn't reach the server."; ok.disabled = ch.disabled = false; });
    }
    ok.addEventListener("click", function () { save("correct"); });
    ch.addEventListener("click", function () { save("change"); });
    row.appendChild(ok); row.appendChild(ch); row.appendChild(msg);
    if (clinic) box.appendChild(el("span", "mind-point", "Marking an answer saves this question and answer, so make sure it doesn't identify a patient."));
    box.appendChild(name); box.appendChild(note); box.appendChild(row);
    return box;
  }

  // `shown` is set when the signs list asks: the chatbot gets English, the page shows its own language.
  function ask(text, shown) {
    if (send.disabled) return;
    var m = mode(), mine = round, asked = L.code();
    bubble("user", shown || text); history.push({ role: "user", content: L.prefix() + text });
    send.disabled = true;
    var wait = bubble("assistant", L.t("reading", "Reading the sources…"));
    getJson(API + "chat", { history: history, mode: m }).then(function (x) {
      if (mine !== round) return;
      wait.remove();
      if (!x.ok) { history.pop(); if (!shown) input.value = input.value || text; bubble("assistant", x.status === 401 ? "Your login has ended. Please log in to the admin page again." : x.j.error || "Something went wrong.", "error"); return; }
      var b = bubble("assistant", x.j.reply, x.j.kind);
      if (x.j.kind === "answer" && !x.j.checked) b.insertBefore(el("div", "au-warn", L.t("warn", "The automatic check did not fully pass this answer. Please read it with extra care.") + ((x.j.problems || []).length ? " What it found: " + x.j.problems.join("; ") : "")), b.firstChild);
      if (x.j.sources.length) {
        b.appendChild(sourceBox(x.j.sources, x.j.kind === "demo" ? "It would read these sources first:" : L.t("from", "I took this answer from:")));
      } else if (x.j.kind === "answer") b.appendChild(el("div", "mind-sources", L.t("noSource", "No checked source was used: this is general knowledge from the AI.")));
      if (x.j.kind === "answer") { var now = x.j.reply, paint = repaint(b.words); b.appendChild(L.translate(x.j.reply, asked, function (t) { now = t; paint(t); }));
        var pr = clinic && window.LAB_CLINIC.printButton(rich, shown || text, function () { return now; }, !x.j.checked, x.j.sources); if (pr) b.appendChild(pr);
        if (!self) b.appendChild(reviewBox(text, m, x.j)); }
      history.push({ role: "assistant", content: x.j.reply });
    }).catch(function () {
      if (mine !== round) return;
      wait.remove(); history.pop(); if (!shown) input.value = input.value || text; bubble("assistant", L.t("error", "Couldn't reach the server. Please try again."), "error");
    }).then(function () { if (mine === round) send.disabled = false; });
  }
  form.addEventListener("submit", function (e) { e.preventDefault(); var t = input.value.trim(); if (!t || send.disabled) return; input.value = ""; ask(t); });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  function reset() { round++; history = []; log.textContent = ""; send.disabled = false; }
  $("au-clear").addEventListener("click", function () { reset(); input.focus(); });

  if (clinic) window.LAB_CLINIC.ask = function (text, shown) { reset(); ask(text, shown); };

  var loaded = {};
  function view(v) {
    document.querySelectorAll(".mind-tab").forEach(function (t) { t.classList.toggle("is-on", t.dataset.view === v); });
    ["chat", "practice", "kids", "rules", "questions", "daily", "sources", "reviews"].forEach(function (x) { if ($("v-" + x)) $("v-" + x).hidden = x !== v; });
    if (v === "questions" && !loaded.q) { loaded.q = true; loadQuestions(); }
    if (v === "practice" && window.LAB_PRACTICE) window.LAB_PRACTICE.load();
    if (v === "kids" && window.LAB_KIDS) window.LAB_KIDS.load();
    if (v === "rules" && window.LAB_RULES) window.LAB_RULES.load();
    if (v === "daily" && window.LAB_THIRTY) window.LAB_THIRTY.load();
    else if (v === "daily" && !loaded.d) { loaded.d = true; loadDaily(); }
    if (v === "reviews") loadReviews();
  }
  document.querySelectorAll(".mind-tab").forEach(function (t) { t.addEventListener("click", function () { view(t.dataset.view); }); });

  var ready = getJson(API + "sources").then(function (x) {
    allSources = x.j.entries;
    document.title = x.j.title + (x.j.clinic || self ? " (private)" : " · Special Needs Chatbot (private)");
    document.querySelectorAll(".au-title").forEach(function (n) { n.textContent = x.j.title; });
    return x.j.entries;
  });

  // Five minutes a day: ten small things, each with its source and a doctor's check.
  function loadDaily() {
    Promise.all([getJson("/lab/" + topic + "/daily.json"), getJson(API + "reviews")]).then(function (res) {
      var marks = {};
      res[1].j.reviews.slice().reverse().forEach(function (r) { marks[r.question + "\n" + r.answer] = r.verdict; });
      res[0].j.days.forEach(function (d, n) {
        var box = el("details", "mind-q"), sm = el("summary"), tag = el("span");
        var q = "Five minutes a day: " + d.title, a = d.do + "\nSay: \u201c" + d.say + "\u201d\nEasier: " + d.easier;
        function mark() { var v = marks[q + "\n" + a]; tag.className = v ? "au-tag is-" + v : ""; tag.textContent = v ? (v === "correct" ? "Correct" : "Needs a change") : ""; }
        mark(); sm.appendChild(tag); sm.appendChild(document.createTextNode("Day " + (n + 1) + ": " + d.title)); box.appendChild(sm);
        var words = el("p", "au-pre", a); box.appendChild(words); box.appendChild(L.translate(a, "en", repaint(words)));
        box.appendChild(sourceBox([d.source], "The idea comes from:"));
        box.appendChild(el("p", "mind-point", d.source.point));
        box.appendChild(reviewBox(q, "parent", { reply: a, sources: [d.source] }, function (v) { marks[q + "\n" + a] = v; mark(); }));
        $("au-daily").appendChild(box);
      });
    }).catch(function () { loaded.d = false; $("au-daily").textContent = "Couldn't load. Please try again."; });
  }

  // The written questions and answers, one subject at a time, each with its
  // sources and a doctor's check. The newest check of a question counts.
  function loadQuestions() {
    Promise.all([getJson("/lab/" + topic + "/library.json"), ready, getJson(API + "reviews")]).then(function (res) {
      var items = res[0].j.items, by = {}, topics = [];
      res[1].forEach(function (s) { by[s.id] = s; });
      res[2].j.reviews.slice().reverse().forEach(function (r) { reviews[r.question + "\n" + r.answer] = r.verdict; });
      items.forEach(function (i) { if (topics.indexOf(i.topic) === -1) topics.push(i.topic); });
      function verdict(i) { return reviews[i.q + "\n" + i.a]; }
      function progress() {
        var done = items.filter(verdict).length;
        $("au-progress").textContent = "Checked by a doctor so far: " + done + " of " + items.length + ".";
      }
      $("au-qcount").textContent = items.length + " questions with answers.";
      var shown = []; L.onChange(function () { shown.forEach(function (i) { i.paint(); }); });
      function show(t) {
        var box = $("au-questions"); box.textContent = ""; shown = [];
        Array.prototype.forEach.call($("au-topics").children, function (b) { b.classList.toggle("is-on", b.dataset.t === t); b.setAttribute("aria-pressed", String(b.dataset.t === t)); });
        items.filter(function (i) { return i.topic === t; }).forEach(function (i) {
          var d = el("details", "mind-q"), sm = el("summary"), tag = el("span"), src = i.refs.map(function (id) { return by[id]; });
          function mark() { var v = verdict(i); tag.className = v ? "au-tag is-" + v : ""; tag.textContent = v ? (v === "correct" ? "Correct" : "Needs a change") : ""; }
          if (!self || i.mode !== "parent") sm.appendChild(el("span", "au-tag" + (i.mode === "doctor" ? " is-doctor" : ""), i.mode === "doctor" ? (self ? "Psychologist" : "Doctor") : i.mode === "kid" ? "Children and teens" : "Parent"));
          sm.appendChild(tag); mark(); var qt = document.createElement("span"); qt.dir = "auto"; sm.appendChild(qt); d.appendChild(sm);
          var a = el("p", "au-pre"); d.appendChild(a); var trBox = el("div"); d.appendChild(trBox);
          // Persian is written for Life Coach; the other languages use the Translate button.
          i.paint = function () {
            var fa = L.code() === "fa" && i.a_fa; a.textContent = ""; trBox.textContent = ""; a.dir = "auto"; d.dir = fa ? "rtl" : ""; $("au-topics").dir = fa ? "rtl" : ""; qt.textContent = fa ? i.q_fa : i.q; rich(a, fa ? i.a_fa : i.a);
            if (!fa) trBox.appendChild(L.translate(i.q + "\n\n" + i.a, "en", repaint(a)));
          }; i.paint(); shown.push(i);
          d.appendChild(sourceBox(src, L.t("from", "I took this answer from:")));
          var live = el("button", "mind-ghost au-live", L.code() === "fa" && i.a_fa ? "همین را از چت‌بات بپرس" : "Ask the chatbot this question"); live.type = "button";
          live.addEventListener("click", function () { reset(); var r = document.querySelector('input[name="mode"][value="' + i.mode + '"]'); if (r) r.checked = true; view("chat"); ask(L.code() === "fa" && i.q_fa ? i.q_fa : i.q); });
          if (!self) d.appendChild(reviewBox(i.q, i.mode, { reply: i.a, sources: src }, function (v) { reviews[i.q + "\n" + i.a] = v; mark(); progress(); }));
          d.appendChild(live); box.appendChild(d);
        });
      }
      topics.forEach(function (t) { var b = el("button", "mind-chip", t), fa = (items.find(function (i) { return i.topic === t; }) || {}).topic_fa; b.type = "button"; b.dataset.t = t;
        if (fa) { var name = function () { b.textContent = L.code() === "fa" ? fa : t; }; name(); L.onChange(name); } b.addEventListener("click", function () { show(t); }); $("au-topics").appendChild(b); });
      progress(); show(topics[0]);
    }).catch(function () { loaded.q = false; $("au-questions").textContent = "Couldn't load the questions."; });
  }

  ready.then(function (all) {
    $("au-count").textContent = all.length + " checked";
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
    getJson(API + "reviews").then(function (x) {
      var box = $("au-reviews"); box.textContent = "";
      if (!x.j.reviews.length) { box.textContent = "No reviews yet."; return; }
      x.j.reviews.forEach(function (r) {
        var d = el("details", "mind-q"), sm = el("summary"); sm.dir = "auto";
        sm.appendChild(el("span", "au-tag is-" + r.verdict, r.verdict === "correct" ? "Correct" : "Needs a change")); sm.appendChild(document.createTextNode(r.question)); d.appendChild(sm);
        d.appendChild(el("p", "mind-point", r.reviewer + " · " + r.created_at.slice(0, 10) + " · for " + (self && r.mode !== "doctor" ? "the person" : "a " + r.mode)));
        if (r.note) { var n = el("p", "au-pre", "Doctor's note: " + r.note); n.dir = "auto"; d.appendChild(n); }
        var a = el("p", "au-pre"); a.dir = "auto"; rich(a, r.answer); d.appendChild(a); box.appendChild(d);
      });
    }).catch(function () { $("au-reviews").textContent = "Couldn't load the reviews."; });
  }
})();
