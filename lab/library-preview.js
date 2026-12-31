(function () {
  var list = document.getElementById("lp-list"), search = document.getElementById("lp-search");
  var items = [];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function render() {
    var q = search.value.trim().toLowerCase();
    list.textContent = "";
    items.filter(function (i) { return !q || i.q.toLowerCase().indexOf(q) >= 0 || (i.topic || "").toLowerCase().indexOf(q) >= 0; }).forEach(function (i) {
      var d = el("details", "mind-q");
      d.appendChild(el("summary", null, i.id + " · " + i.q));
      var grid = el("div", "lp-grid");
      var left = el("div", "lp-col"); left.appendChild(el("div", "lp-h", i.grounded ? "What parents see now: rewritten from the sources" : "What parents see now: the old answer"));
      var rv = i.review;
      if (rv) {
        var stLabel = rv.status === "approved" ? "Approved by " + rv.reviewer : rv.status === "rejected" ? "Rejected" + (rv.reviewer ? " by " + rv.reviewer : "") + ": parents see the old answer" : "Published, not yet reviewed by a doctor";
        left.appendChild(el("div", "mind-point lp-review-state", stLabel + (rv.note ? " · Note: " + rv.note : "")));
        if (rv.status === "rejected") {
          left.appendChild(el("div", "lp-h", "The rejected answer (not on the site)"));
          left.appendChild(el("p", "lp-text", (rv.answer || "").replace(/\*\*/g, "")));
        }
        var box = el("div", "lp-review");
        var who = el("input", "mind-input"); who.placeholder = "Reviewing doctor's name (e.g. Dr. Jane Smith, MD)"; who.value = localStorage && (function () { try { return localStorage.getItem("lp-reviewer") || ""; } catch (e) { return ""; } })();
        var note = el("textarea", "mind-input"); note.placeholder = "Note (what's wrong, or what to change)"; note.rows = 2;
        var row = el("div", "mind-row");
        var ok = el("button", "mind-chip", "Approve"); ok.type = "button";
        var no = el("button", "mind-ghost", "Reject (take it off the site)"); no.type = "button";
        var msg = el("span", "mind-point");
        row.appendChild(ok); row.appendChild(no); row.appendChild(msg);
        box.appendChild(who); box.appendChild(note); box.appendChild(row);
        left.appendChild(box);
        function send(status) {
          try { localStorage.setItem("lp-reviewer", who.value.trim()); } catch (e) {}
          ok.disabled = no.disabled = true; msg.textContent = "Saving…";
          fetch("/api/lab/library-review", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
            body: JSON.stringify({ id: i.id, status: status, reviewer: who.value.trim(), note: note.value.trim() }) })
            .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
            .then(function (x) {
              ok.disabled = no.disabled = false;
              if (!x.ok) { msg.textContent = x.j.error || "Couldn't save."; return; }
              msg.textContent = status === "approved" ? "Approved: parents now see \u201cReviewed by " + who.value.trim() + "\u201d" : "Rejected: it's off the site now";
              rv.status = status; rv.reviewer = who.value.trim(); rv.note = note.value.trim();
            })
            .catch(function () { ok.disabled = no.disabled = false; msg.textContent = "Couldn't reach the server."; });
        }
        ok.addEventListener("click", function () { send("approved"); });
        no.addEventListener("click", function () { send("rejected"); });
      }
      left.appendChild(el("p", "lp-text", (i.a || "").replace(/\*\*/g, "")));
      var right = el("div", "lp-col"); right.appendChild(el("div", "lp-h", "Answer from sources (preview)"));
      var btn = el("button", "mind-chip", "Answer from sources"); btn.type = "button";
      var out = el("div", "lp-text");
      right.appendChild(btn); right.appendChild(out);
      btn.addEventListener("click", function () {
        btn.disabled = true; out.textContent = "Reading the sources and writing…";
        fetch("/api/lab/library-grounded", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
          body: JSON.stringify({ q: i.q, age: typeof i.age === "number" ? i.age : null }) })
          .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
          .then(function (x) {
            out.textContent = "";
            if (!x.ok) { out.textContent = x.j.error || "Something went wrong."; return; }
            if (x.j.demo) out.appendChild(el("div", "mind-point", "Demo mode: no OpenAI key here, so this is a scripted answer. On the live site it uses the real AI."));
            out.appendChild(el("p", null, x.j.reply.replace(/\*\*/g, "")));
            var src = el("div", "mind-sources");
            if (!x.j.studies.length) src.appendChild(el("div", "mind-point", "No source matched what the answer says, so it's general guidance."));
            x.j.studies.forEach(function (s) {
              var row = el("div");
              var a = el("a", null, s.title); a.href = s.url; a.target = "_blank"; a.rel = "noopener"; row.appendChild(a);
              if (s.levelLabel) row.appendChild(document.createTextNode(" · " + s.levelLabel));
              if (s.point) row.appendChild(el("div", "mind-point", s.point));
              src.appendChild(row);
            });
            out.appendChild(src);
          })
          .catch(function () { out.textContent = "Couldn't reach the server."; })
          .then(function () { btn.disabled = false; btn.textContent = "Write it again"; });
      });
      grid.appendChild(left); grid.appendChild(right); d.appendChild(grid); list.appendChild(d);
    });
  }
  fetch("/api/lab/library-review-list", { credentials: "same-origin" }).then(function (r) { return r.json(); })
    .then(function (d) { items = Array.isArray(d) ? d : (d.questions || []); render(); })
    .catch(function () { list.textContent = "Couldn't load the library."; });
  search.addEventListener("input", render);
  var st = document.getElementById("lp-status"), rw = document.getElementById("lp-rewrite"), timer = null;
  function showStatus(j) {
    if (j.running) st.textContent = "Rewriting… " + j.done + " of " + j.total + " done (" + j.saved + " published, " + j.kept + " kept old" + (j.failed ? ", " + j.failed + " failed" : "") + ")";
    else st.textContent = j.savedTotal + " of " + j.libraryTotal + " answers are now from the sources · " + j.approved + " approved by a doctor · " + j.rejected + " rejected" + (j.finishedAt ? " · last run finished " + new Date(j.finishedAt).toLocaleString() : "");
    rw.disabled = Boolean(j.running);
  }
  function poll() {
    fetch("/api/lab/library-rewrite-status", { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (j) {
      showStatus(j); clearTimeout(timer); if (j.running) timer = setTimeout(poll, 5000);
    }).catch(function () {});
  }
  rw.addEventListener("click", function () {
    rw.disabled = true; st.textContent = "Starting…";
    fetch("/api/lab/library-rewrite-all", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: "{}" })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) { if (!x.ok) { st.textContent = x.j.error || "Couldn't start."; rw.disabled = false; return; } poll(); })
      .catch(function () { st.textContent = "Couldn't reach the server."; rw.disabled = false; });
  });
  poll();
})();
