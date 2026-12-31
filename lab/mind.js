(function () {
  var log = document.getElementById("mind-log");
  var form = document.getElementById("mind-form");
  var input = document.getElementById("mind-input");
  var send = document.getElementById("mind-send");
  var history = [], L = window.LAB_LANG; // lang.js

  function add(role, text, kind) {
    var div = document.createElement("div");
    div.className = "mind-msg mind-" + role + (kind ? " mind-kind-" + kind : "");
    div.setAttribute("dir", "auto");
    div.words = document.createElement("div"); div.words.setAttribute("dir", "auto"); div.words.textContent = text; div.appendChild(div.words);
    log.appendChild(div);
    div.scrollIntoView({ block: "end", behavior: "smooth" });
    return div;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    add("user", text);
    history.push({ role: "user", content: L.prefix() + text });
    input.value = "";
    send.disabled = true;
    var wait = add("assistant", "…"), asked = L.code();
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
          note.textContent = L.t("ai", "The practical steps were written by our AI, guided by sources like these.");
          if (x.j.kind !== "crisis") src.appendChild(note);
          box.appendChild(src);
        }
        if (x.j.kind === "answer") box.appendChild(L.translate(x.j.reply, asked, function (t) { box.words.textContent = t; }));
        history.push({ role: "assistant", content: x.j.reply });
      })
      .catch(function () { wait.remove(); history.pop(); add("assistant", L.t("error", "Couldn't reach the server. Please try again."), "error"); })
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
  var prac = document.getElementById("mind-practice");
  var loaded = false;
  tabs.forEach(function (t) {
    t.addEventListener("click", function () {
      tabs.forEach(function (x) { x.classList.toggle("is-on", x === t); });
      var v = t.getAttribute("data-view");
      lib.hidden = v !== "library"; chat.hidden = v !== "chat"; prac.hidden = v !== "practice";
      if (v === "library" && !loaded) { loaded = true; load(); }
      if (v === "practice") window.mindPracticeLoad();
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
          d.appendChild(window.LAB_LANG.translate(i.q + "\n\n" + i.a, "en", function (t) { a.textContent = t; a.dir = "auto"; }));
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

(function () {
  var list = document.getElementById("pr-list"), box = document.getElementById("pr-box");
  var log = document.getElementById("pr-log"), form = document.getElementById("pr-form");
  var input = document.getElementById("pr-input"), send = document.getElementById("pr-send");
  var fb = document.getElementById("pr-feedback");
  var scenarios = null, current = null, history = [];
  function msg(role, text, cls) {
    var d = document.createElement("div");
    d.className = "mind-msg mind-" + role + (cls ? " " + cls : "");
    d.setAttribute("dir", "auto"); d.textContent = text; log.appendChild(d);
    d.scrollIntoView({ block: "end", behavior: "smooth" }); return d;
  }
  function pick(s) {
    current = s; history = []; log.textContent = "";
    Array.prototype.forEach.call(list.children, function (b) { b.classList.toggle("is-on", b.dataset.id === s.id); });
    document.getElementById("pr-title").textContent = s.title;
    document.getElementById("pr-setup").textContent = s.setup;
    document.getElementById("pr-goal").textContent = s.goal;
    box.hidden = false; input.focus();
  }
  function post(body) {
    return fetch("/api/lab/mind-practice", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); });
  }
  window.mindPracticeLoad = function () {
    if (scenarios) return;
    fetch("/api/lab/mind-practice/scenarios", { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (j) {
      scenarios = j.scenarios;
      scenarios.forEach(function (s) {
        var b = document.createElement("button"); b.type = "button"; b.className = "mind-chip"; b.dataset.id = s.id;
        b.textContent = s.title; b.addEventListener("click", function () { pick(s); }); list.appendChild(b);
      });
      if (scenarios.length) pick(scenarios[0]);
    }).catch(function () { list.textContent = "Couldn't load the situations. Please reload the page."; });
  };
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var t = input.value.trim(); if (!t || !current) return;
    msg("user", t); history.push({ role: "user", content: window.LAB_LANG.prefix() + t }); input.value = ""; send.disabled = true;
    var w = msg("assistant", "…");
    post({ scenarioId: current.id, history: history }).then(function (x) {
      w.remove();
      if (!x.ok) { history.pop(); msg("assistant", x.j.error || "Something went wrong.", "mind-kind-error"); return; }
      msg("assistant", x.j.reply, x.j.outOfRole ? "mind-kind-crisis" : "mind-role");
      history.push({ role: "assistant", content: x.j.reply });
      if (window.mindSpeak && !x.j.outOfRole) window.mindSpeak(x.j.reply);
    }).catch(function () { w.remove(); history.pop(); msg("assistant", "Couldn't reach the server.", "mind-kind-error"); })
      .then(function () { send.disabled = false; input.focus(); });
  });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  fb.addEventListener("click", function () {
    if (!current || !history.length) return;
    fb.disabled = true; var w = msg("assistant", "…");
    post({ scenarioId: current.id, history: history, mode: "feedback" }).then(function (x) {
      w.remove(); msg("assistant", x.ok ? x.j.feedback : (x.j.error || "Something went wrong."), "mind-feedback");
    }).catch(function () { w.remove(); msg("assistant", "Couldn't reach the server.", "mind-kind-error"); })
      .then(function () { fb.disabled = false; });
  });
  document.getElementById("pr-restart").addEventListener("click", function () { if (current) pick(current); });
})();

// Voice for Practice: record with the mic, transcribe, send; read replies aloud.
(function () {
  var mic = document.getElementById("pr-mic"), aloudWrap = document.getElementById("pr-aloud-wrap");
  var aloud = document.getElementById("pr-aloud"), input = document.getElementById("pr-input"), form = document.getElementById("pr-form");
  var canRecord = Boolean(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  var rec = null, chunks = [], player = null;
  fetch("/api/lab/mind-voice/status", { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (j) {
    if (!j.available) return;
    aloudWrap.hidden = false;
    if (canRecord) mic.hidden = false;
  }).catch(function () {});
  function lang() { var c = window.LAB_LANG.code(); return c === "en" && /[\u0600-\u06FF]/.test(input.value) ? "fa" : c; }
  window.mindSpeak = function (text) {
    if (aloudWrap.hidden || !aloud.checked) return;
    fetch("/api/lab/mind-voice/speak", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ text: text }) })
      .then(function (r) { if (!r.ok) throw new Error(); return r.blob(); })
      .then(function (b) {
        if (player) { try { player.pause(); } catch (e) {} }
        player = new Audio(URL.createObjectURL(b));
        try { player.preservesPitch = true; player.playbackRate = 0.95; } catch (e) {}
        player.play().catch(function () {});
      }).catch(function () {});
  };
  function stopRec() { if (rec && rec.state === "recording") rec.stop(); }
  mic.addEventListener("click", function () {
    if (rec && rec.state === "recording") { stopRec(); return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var type = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : (MediaRecorder.isTypeSupported("audio/mp4") ? "audio/mp4" : "");
      rec = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
      chunks = [];
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        mic.textContent = "Listening…"; mic.disabled = true;
        var blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        fetch("/api/lab/mind-voice/transcribe?lang=" + lang(), { method: "POST", headers: { "Content-Type": blob.type }, credentials: "same-origin", body: blob })
          .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
          .then(function (x) {
            if (x.ok && x.j.text) { input.value = x.j.text; form.requestSubmit(); }
            else { input.placeholder = (x.j && x.j.error) || "Couldn't hear that. Please try again."; }
          }).catch(function () { input.placeholder = "Couldn't reach the server."; })
          .then(function () { mic.textContent = window.LAB_LANG.t("speak", "Speak"); mic.disabled = false; mic.classList.remove("is-rec"); });
      };
      rec.start(); mic.textContent = "Stop"; mic.classList.add("is-rec");
      setTimeout(stopRec, 60000);
    }).catch(function () { input.placeholder = "Microphone not allowed. Please allow it in the browser, or type."; });
  });
})();
