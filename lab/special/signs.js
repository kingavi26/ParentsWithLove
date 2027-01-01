// The tick-box signs and the printed summary of the two doctor tools
// (Shahrokh, 31 Dec 2026). The doctor ticks signs instead of typing; the
// chatbot gets them in English, the page shows them in its own language.
// Nothing is stored. Loaded before special.js, which sets LAB_CLINIC.ask.
(function () {
  "use strict";
  var L = window.LAB_LANG, C = window.LAB_CLINIC = {};
  var topic = location.pathname.indexOf("/children") > 0 ? "children" : "adults";
  var host = document.getElementById("sg"), labels = [], rows = [], D = null;
  function el(tag, cls) { var n = document.createElement(tag); if (cls) n.className = cls; return n; }
  function word(o) { return o[L.code()] || o.en; }
  function say(node, o, attr) { function f() { if (attr) node.setAttribute(attr, word(o)); else if (node.textContent !== word(o)) node.textContent = word(o); } f(); labels.push(f); return node; }
  function picker(keys) {
    var s = el("select"), o = say(el("option"), D.ui.choose); o.value = ""; s.appendChild(o);
    keys.forEach(function (k) { var x = say(el("option"), D.ui[k]); x.value = k; s.appendChild(x); });
    return s;
  }
  function field(key, input) { var l = el("label", "sg-field"); l.appendChild(say(el("span"), D.ui[key])); l.appendChild(input); return l; }

  function build() {
    var ui = D.ui, top = el("div", "sg-top"), danger = el("p", "sg-danger"), msg = el("span", "mind-point"), byId = {};
    var age = el("input"); age.type = "number"; age.min = 0; age.max = 120; age.inputMode = "numeric";
    var sex = picker(["female", "male"]), since = picker(["d", "w", "m", "y"]), how = picker(["sudden", "gradual", "waves"]);
    host.appendChild(say(el("summary"), ui.title));
    host.appendChild(say(el("p", "mind-sub"), ui.intro));
    [["age", age], ["sex", sex], ["since", since], ["how", how]].forEach(function (f) { top.appendChild(field(f[0], f[1])); });
    host.appendChild(top);
    danger.setAttribute("role", "alert"); labels.push(check);
    D.groups.forEach(function (g) {
      var box = el("details", "sg-group"), sm = el("summary"), count = el("span", "au-tag"), grid = el("div", "sg-grid"), mine = [];
      box.open = g.id === "safety"; if (g.id === "safety") box.className += " is-safety";
      sm.appendChild(say(el("span"), g.name)); sm.appendChild(count); box.appendChild(sm);
      g.signs.forEach(function (s) {
        if (s.only && s.only !== topic) return;
        var line = el("div", "sg-sign"), l = el("label"), c = el("input"), how2 = null; c.type = "checkbox";
        l.appendChild(c); l.appendChild(say(el("span"), s.t)); line.appendChild(l);
        if (g.strength) { how2 = picker(["mild", "moderate", "severe"]); say(how2, ui.strength, "aria-label"); how2.hidden = true; line.appendChild(how2); }
        var row = { g: g, s: s, box: c, level: how2 }; rows.push(row); mine.push(row); byId[s.id] = row;
        c.addEventListener("input", function () {
          // "None reported" and a suicide sign can't both be true.
          if (c.checked && s.id === "asked") byId.suicidal.box.checked = byId.plan.box.checked = false;
          if (c.checked && (s.id === "suicidal" || s.id === "plan")) byId.asked.box.checked = false;
          check();
        });
        grid.appendChild(line);
      });
      labels.push(function () { var n = mine.filter(function (r) { return r.box.checked; }).length; count.hidden = !n; count.textContent = n; });
      box.appendChild(grid); host.appendChild(box);
      if (g.id === "safety") host.appendChild(danger);
    });
    function check() {
      var bad = rows.some(function (r) { return r.box.checked && r.g.id === "safety" && r.s.id !== "asked"; }), t = bad ? word(ui.safety) : "";
      danger.hidden = !bad; if (danger.textContent !== t) danger.textContent = t;
      rows.forEach(function (r) { if (r.level) { r.level.hidden = !r.box.checked; if (!r.box.checked) r.level.value = ""; } });
    }
    var extra = el("textarea"); extra.rows = 2; extra.dir = "auto"; extra.maxLength = 1000; extra.className = "sg-extra"; say(extra, ui.extra, "placeholder"); say(extra, ui.extra, "aria-label");
    host.appendChild(extra); host.appendChild(say(el("p", "mind-point"), ui.note));
    var line = el("div", "mind-row sg-row"), go = say(el("button"), ui.ask), clear = say(el("button", "mind-ghost"), ui.clear);
    go.type = clear.type = "button"; go.className = "sg-go"; msg.setAttribute("role", "status");
    line.appendChild(clear); line.appendChild(msg); line.appendChild(go); host.appendChild(line);

    // The same list in one language: English for the chatbot, the page's own for the screen.
    function text(w, english) {
      var picked = rows.filter(function (r) { return r.box.checked; }), out = [], facts = [], a = age.value.trim();
      if (english) out.push(topic === "children" ? "My patient is a child or teenager. These signs were ticked on the signs checklist." : "My patient is an adult. These signs were ticked on the signs checklist.");
      if (/^\d{1,3}$/.test(a) && Number(a) <= 120) facts.push(w(ui.age) + ": " + a);
      [["sex", sex], ["since", since], ["how", how]].forEach(function (f) { if (f[1].value) facts.push(w(ui[f[0]]) + ": " + w(ui[f[1].value])); });
      if (facts.length) out.push(facts.join(" · "));
      D.groups.forEach(function (g) {
        var x = picked.filter(function (r) { return r.g === g; }).map(function (r) { return w(r.s.t) + (r.level && r.level.value ? " (" + w(ui[r.level.value]).toLowerCase() + ")" : ""); });
        if (x.length) out.push((english && g.id === "safety" ? "Safety" : w(g.name)) + ": " + x.join("; "));
      });
      if (extra.value.trim()) out.push((english ? "Also noted: " : "+ ") + extra.value.trim());
      if (english) out.push("Signs not listed here were not recorded. What could this fit?");
      return out.join("\n");
    }
    go.addEventListener("click", function () {
      if (!extra.value.trim() && !rows.some(function (r) { return r.box.checked; })) { msg.textContent = word(ui.need); return; }
      msg.textContent = ""; host.open = false;
      // A new list is a new case: never mixed with the one before it.
      C.ask(text(function (o) { return o.en; }, true), text(word, false));
    });
    function wipe() { rows.forEach(function (r) { r.box.checked = false; }); [age, sex, since, how, extra].forEach(function (i) { i.value = ""; }); msg.textContent = ""; refresh(); }
    clear.addEventListener("click", wipe);
    document.getElementById("au-clear").addEventListener("click", wipe);
    // On "input", not "change": leaving the box by pressing the button must not move the button.
    host.addEventListener("input", function () { msg.textContent = ""; refresh(); });
    refresh(); L.onChange(refresh); host.hidden = false;
  }
  function refresh() { labels.forEach(function (f) { f(); }); }

  // The summary on paper (or "Save as PDF"): only this case, no name.
  C.printButton = function (rich, asked, answer, warned, sources) {
    if (!D) return null;
    var b = el("button", "mind-ghost au-live"); b.type = "button"; say(b, D.ui.print);
    b.addEventListener("click", function () {
      var old = document.getElementById("sg-print"), p = el("section"), a = answer(), t; if (old) old.remove();
      function add(tag, v, cls) { var n = el(tag, cls); n.dir = "auto"; n.textContent = v; p.appendChild(n); return n; }
      p.id = "sg-print"; p.dir = document.querySelector("main").dir;
      add("h1", word(D.ui.sumT)); add("p", new Date().toLocaleDateString() + " · " + topicName(), "sg-small");
      add("p", word(D.ui.sumFoot), "sg-small");
      if (warned) add("p", L.t("warn", "The automatic check did not fully pass this answer. Please read it with extra care."), "sg-warned");
      add("h2", word(D.ui.sumSigns)); add("p", asked); add("p", word(D.ui.note), "sg-small");
      t = add("p", "", "sg-answer"); rich(t, a);
      if (sources.length) { add("h2", L.t("from", "I took this answer from:")); sources.forEach(function (s, i) { var n = add("p", "[" + (i + 1) + "] " + s.title + " · " + s.org, "sg-small"); n.dir = "ltr"; }); }
      add("h2", word(D.ui.sumNotes)); add("div", "", "sg-notes");
      document.body.appendChild(p); window.print();
    });
    return b;
  };
  function topicName() { var n = document.querySelector("h2.au-now"); return n ? n.textContent : ""; }

  C.ready = fetch("/lab/" + topic + "/signs.json", { credentials: "same-origin" }).then(function (r) { if (!r.ok) throw new Error("signs"); return r.json(); })
    .then(function (j) { D = j; build(); }).catch(function () { host.hidden = true; });
})();
