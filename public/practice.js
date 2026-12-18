/* "Practice a hard talk with your child, before the real one".
   The purple hero button opens this practice window directly. The AI plays
   the child (POST /api/practice/turn); "Finish and get feedback" asks an AI
   child-development research agent for a rating and better words
   (POST /api/practice/feedback). Everything shown is set with textContent.
   Nothing is saved. Replies follow the language picker (landing-i18n.js). */
(function () {
  "use strict";

  var dlg = document.getElementById("rp-dialog");
  var openBtn = document.getElementById("rp-open");
  if (!dlg || !openBtn) return;

  var sitEl = document.getElementById("rp-sit");
  var ageEl = document.getElementById("rp-age");
  var needEl = document.getElementById("rp-need");
  var otherEl = document.getElementById("rp-other");
  var resList = document.getElementById("rp-res-list");
  var logEl = document.getElementById("rp-log");
  var inEl = document.getElementById("rp-in");
  var goBtn = document.getElementById("rp-go");
  var goLabel = goBtn.querySelector("span");
  var fbBtn = document.getElementById("rp-fb");
  var closeBtn = document.getElementById("rp-close");

  var opts = null;
  var turns = [];
  var busy = false;
  var lastFocus = null;
  var startText = goLabel ? goLabel.textContent : "Start practice";

  function lang() {
    var sel = document.getElementById("lang-select");
    return (sel && sel.value) || "en";
  }

  function line(cls, text) {
    var d = document.createElement("div");
    d.className = "rp-line " + cls;
    d.textContent = text;
    logEl.appendChild(d);
    d.scrollIntoView({ block: "nearest" });
    return d;
  }

  function fill(select, items, value) {
    select.textContent = "";
    items.forEach(function (it) {
      var o = document.createElement("option");
      o.value = it.id != null ? it.id : it;
      o.textContent = it.label != null ? it.label : it;
      select.appendChild(o);
    });
    if (value != null) select.value = value;
  }

  function renderRefs() {
    resList.textContent = "";
    if (!opts) return;
    (opts.refs[needEl.value] || []).forEach(function (r) {
      if (!r || !/^https:\/\//.test(r[1])) return;
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = r[1];
      a.textContent = r[0];
      a.target = "_blank";
      a.rel = "noopener";
      li.appendChild(a);
      resList.appendChild(li);
    });
  }

  function loadOptions() {
    if (opts) return Promise.resolve(opts);
    return fetch("/api/practice/options", { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        opts = data;
        fill(sitEl, data.situations, "s_div");
        fill(ageEl, data.ages, "6");
        fill(needEl, data.needs, "none");
        renderRefs();
        return data;
      });
  }

  function payload() {
    return {
      situation: sitEl.value,
      other: otherEl.value,
      age: Number(ageEl.value),
      need: needEl.value,
      lang: lang(),
      turns: turns
    };
  }

  function post(url, body) {
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) throw new Error(data.error || "Sorry, that didn't work this time. Please try again in a moment.");
        return data;
      });
    });
  }

  function reset() {
    turns = [];
    logEl.textContent = "";
    inEl.hidden = true;
    inEl.value = "";
    fbBtn.hidden = true;
    if (goLabel) goLabel.textContent = startText;
  }

  function setBusy(on) {
    busy = on;
    goBtn.disabled = on;
    fbBtn.disabled = on;
  }

  function childTurn() {
    setBusy(true);
    var out = line("rp-kid", "…");
    post("/api/practice/turn", payload())
      .then(function (data) {
        out.textContent = data.reply;
        turns.push({ role: "child", text: data.reply });
        document.dispatchEvent(new CustomEvent("pwl:practice-reply", { detail: { text: data.reply } }));
        inEl.hidden = false;
        if (goLabel) goLabel.textContent = "➤ Send";
        fbBtn.hidden = turns.filter(function (t) { return t.role === "parent"; }).length < 1;
        inEl.focus();
      })
      .catch(function (err) { out.textContent = err.message; out.className = "rp-line rp-err"; })
      .then(function () { setBusy(false); });
  }

  goBtn.addEventListener("click", function () {
    if (busy) return;
    if (sitEl.value === "s_other" && !otherEl.value.trim()) { otherEl.focus(); return; }
    if (!turns.length) { logEl.textContent = ""; childTurn(); return; }
    var t = inEl.value.trim();
    if (!t) { inEl.focus(); return; }
    inEl.value = "";
    turns.push({ role: "parent", text: t });
    line("rp-me", t);
    childTurn();
  });

  inEl.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); goBtn.click(); }
  });

  fbBtn.addEventListener("click", function () {
    if (busy) return;
    setBusy(true);
    var out = line("rp-fbk", "Thinking…");
    post("/api/practice/feedback", payload())
      .then(function (data) {
        out.textContent = data.feedback;
        document.dispatchEvent(new CustomEvent("pwl:practice-feedback", { detail: { text: data.feedback } }));
        turns = [];
        inEl.hidden = true;
        fbBtn.hidden = true;
        if (goLabel) goLabel.textContent = "🔁 Practice again or try a different approach";
      })
      .catch(function (err) { out.textContent = err.message; out.className = "rp-line rp-err"; })
      .then(function () { setBusy(false); });
  });

  // Changing the setup starts a fresh practice.
  [sitEl, ageEl, needEl].forEach(function (el) {
    el.addEventListener("change", function () {
      otherEl.hidden = sitEl.value !== "s_other";
      renderRefs();
      if (turns.length) reset();
    });
  });

  function open() {
    lastFocus = document.activeElement;
    dlg.hidden = false;
    document.body.classList.add("rp-open");
    loadOptions()
      .then(function () { goBtn.focus(); })
      .catch(function () { line("rp-err", "Sorry, the practice couldn't load. Please try again in a moment."); });
  }

  function close() {
    dlg.hidden = true;
    document.body.classList.remove("rp-open");
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  openBtn.addEventListener("click", open);
  window.PWL_PRACTICE = { open: open };
  closeBtn.addEventListener("click", close);
  dlg.addEventListener("click", function (e) { if (e.target === dlg) close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !dlg.hidden) close(); });

  // Links to /#practice open it directly too.
  if (location.hash === "#practice") open();
})();
