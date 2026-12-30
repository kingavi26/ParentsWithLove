(function () {
  var log = document.getElementById("mind-log");
  var form = document.getElementById("mind-form");
  var input = document.getElementById("mind-input");
  var send = document.getElementById("mind-send");
  var history = [];

  function add(role, text, kind) {
    var div = document.createElement("div");
    div.className = "mind-msg mind-" + role + (kind ? " mind-kind-" + kind : "");
    div.setAttribute("dir", "auto");
    div.textContent = text;
    log.appendChild(div);
    div.scrollIntoView({ block: "end", behavior: "smooth" });
    return div;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    add("user", text);
    history.push({ role: "user", content: text });
    input.value = "";
    send.disabled = true;
    var wait = add("assistant", "…");
    fetch("/api/lab/mind-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ history: history })
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        wait.remove();
        if (!x.ok) { add("assistant", x.j.error || "Something went wrong.", "error"); history.pop(); return; }
        var box = add("assistant", x.j.reply, x.j.kind);
        if (x.j.sources && x.j.sources.length) {
          var src = document.createElement("div");
          src.className = "mind-sources";
          src.setAttribute("dir", "ltr");
          x.j.sources.forEach(function (s) {
            var row = document.createElement("div");
            var a = document.createElement("a");
            a.href = s.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = s.title;
            row.appendChild(a);
            row.appendChild(document.createTextNode(" · " + s.org + " · " + s.level));
            var pt = document.createElement("div"); pt.className = "mind-point"; pt.textContent = s.point;
            row.appendChild(pt);
            src.appendChild(row);
          });
          var note = document.createElement("div"); note.className = "mind-point";
          note.textContent = "The practical steps were written by our AI, guided by sources like these.";
          if (x.j.kind !== "crisis") src.appendChild(note);
          box.appendChild(src);
        }
        history.push({ role: "assistant", content: x.j.reply });
      })
      .catch(function () { wait.remove(); history.pop(); add("assistant", "Couldn't reach the server. Please try again.", "error"); })
      .then(function () { send.disabled = false; input.focus(); });
  });

  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  });
  document.getElementById("mind-clear").addEventListener("click", function () {
    history = []; log.textContent = ""; input.focus();
  });
})();

(function () {
  var tabs = document.querySelectorAll(".mind-tab");
  var lib = document.getElementById("mind-library");
  var chat = document.getElementById("mind-chat-view");
  var loaded = false;
  tabs.forEach(function (t) {
    t.addEventListener("click", function () {
      tabs.forEach(function (x) { x.classList.toggle("is-on", x === t); });
      var showLib = t.getAttribute("data-view") === "library";
      lib.hidden = !showLib; chat.hidden = showLib;
      if (showLib && !loaded) { loaded = true; load(); }
    });
  });
  function load() {
    Promise.all([
      fetch("/lab/mind/mind-library.json", { credentials: "same-origin" }).then(function (r) { return r.json(); }),
      fetch("/api/lab/mind-sources", { credentials: "same-origin" }).then(function (r) { return r.json(); })
    ]).then(function (res) {
      var items = res[0].items, src = {};
      res[1].entries.forEach(function (e) { src[e.id] = e; });
      var topics = [];
      items.forEach(function (i) { if (topics.indexOf(i.topic) < 0) topics.push(i.topic); });
      var bar = document.getElementById("mind-topics");
      function show(topic) {
        Array.prototype.forEach.call(bar.children, function (b) { b.classList.toggle("is-on", b.textContent === topic); });
        var box = document.getElementById("mind-items"); box.textContent = "";
        items.filter(function (i) { return i.topic === topic; }).forEach(function (i) {
          var d = document.createElement("details"); d.className = "mind-q";
          var sm = document.createElement("summary"); sm.textContent = i.q; d.appendChild(sm);
          var a = document.createElement("p"); a.textContent = i.a; d.appendChild(a);
          var ss = document.createElement("div"); ss.className = "mind-sources";
          i.refs.forEach(function (id) {
            var e = src[id]; if (!e) return;
            var row = document.createElement("div");
            var l = document.createElement("a"); l.href = e.url; l.target = "_blank"; l.rel = "noopener"; l.textContent = e.title;
            row.appendChild(l); row.appendChild(document.createTextNode(" · " + e.org + " · " + e.level));
            var pt = document.createElement("div"); pt.className = "mind-point"; pt.textContent = e.points[0]; row.appendChild(pt);
            ss.appendChild(row);
          });
          d.appendChild(ss); box.appendChild(d);
        });
      }
      topics.forEach(function (tp) {
        var b = document.createElement("button"); b.type = "button"; b.className = "mind-chip"; b.textContent = tp;
        b.addEventListener("click", function () { show(tp); }); bar.appendChild(b);
      });
      show(topics[0]);
    }).catch(function () { document.getElementById("mind-items").textContent = "Couldn't load the library."; });
  }
})();
