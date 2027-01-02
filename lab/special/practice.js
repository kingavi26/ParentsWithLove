// Practice on the self-confidence page (Shahrokh, 1 Jan 2027): ten situations
// from easy to hard; the AI plays the other person, then gives feedback.
// Uses the same routes as Practice in Minds With Love; nothing is stored.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, L = window.LAB_LANG;
  var scenarios = {}, group = "confidence", current = null, history = [], round = 0, lastVoice = null, before = null;
  var log = $("pr-log"), input = $("pr-input"), send = $("pr-send"), fb = $("pr-feedback");
  function msg(role, text, cls) {
    var d = document.createElement("div"); d.className = "mind-msg mind-" + role + (cls ? " " + cls : ""); d.dir = "auto"; d.textContent = text;
    log.appendChild(d); d.scrollIntoView({ block: "nearest", behavior: "smooth" }); return d;
  }
  function busy(b) { send.disabled = fb.disabled = b; }
  function reset() { round++; history = []; lastVoice = null; $("pr-voice").hidden = true; if (player) player.pause(); log.textContent = ""; busy(false); }
  function pick(s) {
    current = s; reset();
    Array.prototype.forEach.call($("pr-list").children, function (b) { var on = b.dataset.id === s.id; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", String(on)); });
    describe();
    $("pr-box").hidden = false;
  }
  function describe() {
    if (!current) return;
    $("pr-list").dir = L.code() === "fa" ? "rtl" : "ltr";
    var fa = L.code() === "fa" && current.fa, w = fa ? current.fa : current, box = $("pr-setup"), words = w.setup + "\n" + (fa ? "هدف شما: " : "Your goal: ") + w.goal;
    $("pr-title").textContent = w.title; $("pr-title").dir = box.dir = "auto"; box.textContent = words; $("pr-tr").textContent = "";
    if (!fa) $("pr-tr").appendChild(L.translate(words, "en", function (t) { box.textContent = t; }));
  }
  L.onChange(function () {
    Array.prototype.forEach.call($("pr-list").children, function (b, n) { var s = scenarios[group] && scenarios[group][n]; if (s) b.textContent = L.code() === "fa" && s.fa ? s.fa.title : s.title; });
    describe();
  });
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
      msg("assistant", j.reply, j.outOfRole ? "mind-kind-crisis" : "mind-role"); history.push({ role: "assistant", content: j.reply }); if (!j.outOfRole) speak(j.reply);
    });
  });
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("pr-form").requestSubmit(); } });
  fb.addEventListener("click", function () {
    if (!current || fb.disabled || !history.length) { input.focus(); return; }
    call({ scenarioId: current.id, history: history, mode: "feedback", voice: lastVoice }, function (err, j) { msg("assistant", err || j.feedback, err ? "mind-kind-error" : j.kind === "feedback" ? "mind-kind-feedback" : "mind-kind-crisis"); });
  });
  $("pr-restart").addEventListener("click", function () { reset(); input.focus(); });
  // ---------- Speaking instead of typing ----------
  var mic = $("pr-mic"), rec = null, chunks = [], player = null;
  var canRecord = Boolean(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  fetch("/api/lab/mind-voice/status", { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (j) {
    if (!j.available) return;
    $("pr-aloud-wrap").hidden = false; if (canRecord) { mic.hidden = false; $("pr-vnote").hidden = false; }
  }).catch(function () {});
  function speak(text) {
    if ($("pr-aloud-wrap").hidden || !$("pr-aloud").checked) return;
    var mine = round;
    fetch("/api/lab/mind-voice/speak", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ text: text }) })
      .then(function (r) { if (!r.ok) throw new Error(); return r.blob(); })
      .then(function (b) { if (mine !== round) return; if (player) player.pause(); player = new Audio(URL.createObjectURL(b)); player.playbackRate = 0.95; player.play().catch(function () {}); }).catch(function () {});
  }
  // Loudness every 50 ms: where someone speaks, where they pause, and whether the end gets quieter.
  function measure(samples, rate) {
    var size = Math.round(rate * 0.05), f = [], i, k, sum;
    for (i = 0; i + size <= samples.length; i += size) { sum = 0; for (k = i; k < i + size; k++) sum += samples[k] * samples[k]; f.push(Math.sqrt(sum / size)); }
    if (f.length < 10) return null;
    var sorted = f.slice().sort(function (a, b) { return a - b; }), room = Math.max(sorted[Math.floor(f.length * 0.1)], 0.0004), top = sorted[Math.floor(f.length * 0.95)];
    var line = Math.max(room * 2, top * 0.12), on = f.map(function (x) { return x > line; }), first = on.indexOf(true), last = on.lastIndexOf(true);
    if (first < 0 || last - first < 6) return null;
    var pauses = 0, gap = 0, loud = [];
    for (i = first; i <= last; i++) { if (on[i]) { if (gap * 0.05 > 0.7) pauses++; gap = 0; loud.push(f[i]); } else gap++; }
    var avg = function (a) { return a.reduce(function (x, y) { return x + y; }, 0) / a.length; }, n = Math.max(3, Math.round(loud.length * 0.2));
    return { seconds: (last - first + 1) * 0.05, pauses: pauses, quiet: avg(loud) < room * 3.2, fades: loud.length > 20 && avg(loud.slice(-n)) < avg(loud.slice(0, -n)) * 0.5 };
  }
  window.LAB_MEASURE = measure;
  function report(m, text) {
    var box = $("pr-voice"); if (!m) { lastVoice = null; box.hidden = true; return; }
    var words = /[\u4e00-\u9fff]/.test(text) ? 0 : text.split(/\s+/).filter(Boolean).length;
    var v = { pauses: m.pauses, quiet: m.quiet, fades: m.fades, wpm: words >= 6 && m.seconds >= 2 ? Math.round(words / m.seconds * 60) : null }, out = [];
    if (v.wpm) out.push(L.t("vPaceF", "Words a minute") + ": " + v.wpm + (before && before.wpm ? " (" + L.t("vLastF", "last time") + " " + before.wpm + ")" : ""));
    out.push(L.t("vPauseF", "Longer pauses") + ": " + v.pauses);
    var tip = v.quiet ? L.t("vQuietF", "Your voice was hardly louder than the room. Look at a point across the room and send the sentence there.")
      : v.wpm > 190 ? L.t("vFastF", "That was quick. Breathe out after each thought.")
      : v.fades ? L.t("vFadeF", "The end of your sentence got quieter. Say the last word as clearly as the first.")
      : L.t("vGoodF", "Clear and easy to hear. Well done for saying it out loud.");
    box.textContent = out.join(" · ") + ". " + tip; box.hidden = false; before = v; lastVoice = v;
  }
  function stopRec() { if (rec && rec.state === "recording") rec.stop(); }
  mic.addEventListener("click", function () {
    if (rec && rec.state === "recording") { stopRec(); return; }
    if (!current || send.disabled) return; if (player) player.pause();
    navigator.mediaDevices.getUserMedia({ audio: { autoGainControl: false, noiseSuppression: false, echoCancellation: true } }).then(function (stream) {
      var type = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : MediaRecorder.isTypeSupported("audio/mp4") ? "audio/mp4" : "", mine = round;
      rec = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream); chunks = [];
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        stream.getTracks().forEach(function (t) { t.stop(); }); mic.classList.remove("is-rec"); mic.textContent = "…"; mic.disabled = true;
        var blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" }), AC = window.AudioContext || window.webkitAudioContext, lang = L.code(), m = null;
        var measured = AC ? blob.arrayBuffer().then(function (b) { var ac = new AC(); return ac.decodeAudioData(b).then(function (a) { m = measure(a.getChannelData(0), a.sampleRate); ac.close(); }); }).catch(function () {}) : Promise.resolve();
        Promise.all([measured, fetch("/api/lab/mind-voice/transcribe?lang=" + lang, { method: "POST", headers: { "Content-Type": blob.type }, credentials: "same-origin", body: blob }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })])
          .then(function (a) { var x = a[1]; if (mine !== round) return; if (x.ok && x.j.text) { report(m, x.j.text); input.value = x.j.text; $("pr-form").requestSubmit(); } else input.placeholder = x.j.error || "Couldn't hear that. Please try again."; })
          .catch(function () { input.placeholder = L.t("error", "Couldn't reach the server. Please try again."); })
          .then(function () { mic.textContent = L.t("speak", "Speak"); mic.disabled = false; });
      };
      rec.start(); mic.textContent = L.t("vStopF", "Stop"); mic.classList.add("is-rec"); setTimeout(stopRec, 60000);
    }).catch(function () { input.placeholder = "Microphone not allowed. Please allow it in the browser, or type."; });
  });

  // ---------- Adults, or children and teens ----------
  function list() {
    var box = $("pr-list"); box.textContent = "";
    scenarios[group].forEach(function (s) { var b = document.createElement("button"); b.type = "button"; b.className = "mind-chip"; b.dataset.id = s.id; b.textContent = L.code() === "fa" && s.fa ? s.fa.title : s.title; b.addEventListener("click", function () { pick(s); }); box.appendChild(b); });
    pick(scenarios[group][0]);
  }
  function show(g) {
    group = g;
    Array.prototype.forEach.call(document.querySelectorAll("[data-group]"), function (b) { var on = b.dataset.group === g; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", String(on)); });
    if (scenarios[g]) { list(); return; }
    fetch("/api/lab/mind-practice/scenarios?group=" + g, { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (j) { scenarios[g] = j.scenarios; if (group === g) list(); })
      .catch(function () { $("pr-list").textContent = "Couldn't load the situations. Please reload the page."; });
  }
  Array.prototype.forEach.call(document.querySelectorAll("[data-group]"), function (b) { b.addEventListener("click", function () { if (group !== b.dataset.group || !scenarios[group]) show(b.dataset.group); }); });
  window.LAB_PRACTICE = { load: function () { if (!scenarios[group]) show(group); }, show: show };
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

// Children and teens: the friendship questions, and two doors into practice and chat.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, L = window.LAB_LANG, items = null;
  function tab(v) { document.querySelector('.mind-tab[data-view="' + v + '"]').click(); }
  $("ki-practice").addEventListener("click", function () { tab("practice"); window.LAB_PRACTICE.show("kids"); });
  $("ki-ask").addEventListener("click", function () { tab("chat"); document.querySelector('input[name="mode"][value="kid"]').checked = true; $("au-input").focus(); });
  function paint() {
    if (!items) return; var fa = L.code() === "fa", box = $("ki-list"); box.textContent = "";
    items.forEach(function (i) {
      var d = document.createElement("details"), s = document.createElement("summary"), p = document.createElement("div");
      d.className = "mind-q"; s.dir = p.dir = "auto"; p.className = "au-pre"; s.textContent = (fa && i.q_fa) || i.q; p.textContent = (fa && i.a_fa) || i.a;
      d.appendChild(s); d.appendChild(p);
      i.refs.forEach(function (r, n) { var x = i.src[n]; if (!x) return; var a = document.createElement("a"); a.href = x.url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.className = "mind-point"; a.style.display = "block"; a.dir = "ltr"; a.textContent = "[" + (n + 1) + "] " + x.org + ": " + x.title; d.appendChild(a); });
      if (!(fa && i.a_fa)) d.appendChild(L.translate(i.q + "\n\n" + i.a, "en", function (t) { p.textContent = t; }));
      box.appendChild(d);
    });
  }
  L.onChange(paint);
  window.LAB_KIDS = { load: function () {
    if (items) return;
    var get = function (u) { return fetch(u, { credentials: "same-origin" }).then(function (r) { return r.json(); }); };
    Promise.all([get("/lab/confidence/library.json"), get("/api/lab/special/confidence/sources")]).then(function (a) {
      var by = {}; a[1].entries.forEach(function (e) { by[e.id] = e; });
      items = a[0].items.filter(function (i) { return i.mode === "kid"; }); items.forEach(function (i) { i.src = i.refs.map(function (r) { return by[r]; }); }); paint();
    }).catch(function () { $("ki-list").textContent = "Couldn't load this. Please reload the page."; });
  } };
})();

// 30 days to confidence (Shahrokh, 1 Jan 2027): one exercise a day, the next day
// "How did it go?". Written in advance, so no AI call; progress stays in this browser.
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); }, L = window.LAB_LANG, KEY = "pwl-coach-30", days = null, memory = null;
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function get() {
    var s = memory; try { s = JSON.parse(localStorage.getItem(KEY)) || s; } catch (e) {}
    return s && s.n >= 1 && s.n <= 31 ? s : { n: 1, easy: false, doneOn: "", seen: "", last: "" };
  }
  function put(s) { memory = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; n.dir = "auto"; return n; }
  function words(d) { return L.code() === "fa" ? d.fa : d; }
  function button(text, cls, f) { var b = el("button", cls, text); b.type = "button"; b.addEventListener("click", f); return b; }
  function card() {
    var s = get(), box = $("th-card"), bar = $("th-bar"); box.textContent = "";
    bar.firstElementChild.style.width = Math.round((s.n - 1) / 30 * 100) + "%"; bar.setAttribute("aria-valuenow", String(s.n - 1));
    if (s.last) box.appendChild(el("p", "au-voice", s.last === "well" ? L.t("thWellMsgF", "Well done. You did it, and that's what counts.") : s.last === "hard" ? L.t("thHardMsgF", "Hard and done anyway: that's courage. Next time start with the easier version.") : L.t("thNotMsgF", "No problem. The exercise waits for you; try the easier version.")));
    if (s.n > 30) { box.appendChild(el("h2", null, L.t("thEndF", "Thirty days. Look back at day one, and keep the three exercises that did you most good."))); return; }
    if (s.doneOn === today()) { box.appendChild(el("p", null, L.t("thTomorrowF", "See you tomorrow with the next one."))); box.appendChild(button(L.t("thNowF", "Show it now"), "mind-ghost", function () { s.doneOn = ""; s.last = ""; put(s); card(); })); return; }
    var d = days[s.n - 1], w = words(d), yesterday = s.seen && s.seen !== today();
    box.appendChild(el("div", "mind-point", L.t("thDayF", "Day") + " " + s.n + " / 30")); box.appendChild(el("h2", null, w.title));
    var body = el("div", "au-pre"), text = s.easy ? [L.t("thEasierF", "Easier") + ": " + w.easier, w.do] : [w.do, L.t("thEasierF", "Easier") + ": " + w.easier];
    body.textContent = text[0] + "\n\n" + L.t("thSayF", "Say") + ": " + (L.code() === "fa" ? "«" + w.say + "»" : "\u201c" + w.say + "\u201d") + "\n\n" + text[1]; box.appendChild(body);
    if (L.code() !== "fa" && L.code() !== "en") box.appendChild(L.translate(d.title + "\n\n" + d.do + "\n\n\u201c" + d.say + "\u201d\n\n" + d.easier, "en", function (t) { body.textContent = t; }));
    var a = el("a", "mind-point", d.source.org + ": " + d.source.title); a.href = d.source.url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.dir = "ltr"; a.style.display = "block"; box.appendChild(a);
    box.appendChild(el("p", "au-ask", yesterday ? L.t("thAskF", "How did it go?") : L.t("thLaterF", "When you've tried it, or tomorrow: how did it go?")));
    var row = el("div", "mind-row au-groups");
    [["well", "thWellF", "It went well"], ["hard", "thHardF", "It was hard"], ["not", "thNotF", "I didn't do it"]].forEach(function (x) {
      row.appendChild(button(L.t(x[1], x[2]), x[0] === "well" ? "" : "mind-ghost", function () { put({ n: x[0] === "not" ? s.n : s.n + 1, easy: x[0] !== "well", doneOn: x[0] === "not" ? "" : today(), seen: today(), last: x[0] }); card(); $("th-card").scrollIntoView({ block: "nearest", behavior: "smooth" }); }));
    });
    box.appendChild(row); if (!s.seen || s.last) { var k = get(); if (!k.seen) { k.seen = today(); put(k); } }
  }
  function all() { var box = $("th-all"); box.textContent = ""; days.forEach(function (d) { var w = words(d), li = el("li"); li.appendChild(el("strong", null, w.title)); li.appendChild(document.createTextNode(". " + w.do)); box.appendChild(li); }); }
  function paint() { if (days) { card(); all(); } }
  L.onChange(paint);
  $("th-reset").addEventListener("click", function () { put({ n: 1, easy: false, doneOn: "", seen: "", last: "" }); paint(); });
  window.LAB_THIRTY = { load: function () {
    if (days) { card(); return; }
    fetch("/lab/confidence/daily.json", { credentials: "same-origin" }).then(function (r) { return r.json(); }).then(function (j) { days = j.days; paint(); }).catch(function () { $("th-card").textContent = "Couldn't load. Please reload the page."; });
  } };
})();
