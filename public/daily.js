// "Five Minutes a Day" (Shahrokh, 31 Dec 2026): one small thing per day by
// age, then "How did it go?" the next day. Cards come from /daily-plan.json.
// The age and answers stay in this browser (localStorage); nothing is sent.
(function () {
  "use strict";
  var KEY = "pwl-daily-v1";
  var ageSel = document.getElementById("daily-age");
  if (!ageSel) return;
  var card = document.getElementById("daily-card"), back = document.getElementById("daily-back");
  var backTitle = document.getElementById("daily-back-title"), msg = document.getElementById("daily-msg");
  var plan = null, state = load();

  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === "object" && !Array.isArray(s)) return s; } catch (e) { /* storage blocked */ }
    return {};
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage blocked */ } }
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; e.textContent = text; return e; }
  function group() { return plan.groups.filter(function (g) { return g.id === state.age; })[0]; }
  // Each age keeps its own place, for families with more than one child.
  function place() {
    state.ages = state.ages && typeof state.ages === "object" ? state.ages : {};
    var p = state.ages[state.age];
    if (!p || typeof p.i !== "number" || p.i < 0) p = state.ages[state.age] = { i: 0, day: "", easier: false };
    return p;
  }

  function showCard() {
    var g = group(), p = place(), c = g.days[p.i % g.days.length];
    back.hidden = true;
    card.textContent = "";
    card.append(el("p", "daily-eyebrow", "Today, about 5 minutes"), el("h2", "", c.title));
    card.append(el("p", "daily-do", p.easier ? c.easier : c.do));
    if (!p.easier) {
      card.append(el("p", "daily-say", "Say: \u201c" + c.say + "\u201d"));
      var more = el("details", "daily-easier", "");
      more.append(el("summary", "", "Hard day? An easier way"), el("p", "", c.easier));
      card.append(more);
    }
    var src = el("p", "daily-src", "Where the idea comes from: ");
    var a = el("a", "", c.source.name);
    a.href = c.source.url; a.target = "_blank"; a.rel = "noopener";
    src.append(a);
    card.append(src, el("p", "daily-point", c.source.point), el("p", "daily-tomorrow", "Come back tomorrow for the next one."));
    card.hidden = false;
    p.day = today();
    save();
  }
  function start() {
    msg.textContent = "";
    if (!plan || !state.age || !group()) { card.hidden = true; back.hidden = true; return; }
    var g = group(), p = place();
    if (p.day && p.day !== today()) {
      backTitle.textContent = "\u201c" + g.days[p.i % g.days.length].title + "\u201d";
      card.hidden = true;
      back.hidden = false;
    } else showCard();
  }
  back.addEventListener("click", function (e) {
    var b = e.target.closest("[data-rate]");
    if (!b || back.hidden) return;
    var p = place(), rate = b.getAttribute("data-rate");
    if (rate === "good") { msg.textContent = "Lovely. Those minutes count. Here is today's."; p.i++; p.easier = false; }
    else if (rate === "skip") { msg.textContent = "That's okay. Some days are like that. Here it is again."; }
    else if (!p.easier) { msg.textContent = "Thank you for being honest. It doesn't mean you did it wrong. Here is an easier way."; p.easier = true; }
    else { msg.textContent = "Two hard tries is enough. Let's leave that one and try something different."; p.i++; p.easier = false; }
    showCard();
  });
  ageSel.addEventListener("change", function () { state.age = ageSel.value; save(); start(); });

  fetch("/daily-plan.json").then(function (r) { if (!r.ok) throw new Error("bad"); return r.json(); }).then(function (j) {
    plan = j;
    var first = el("option", "", "Choose…"); first.value = "";
    ageSel.append(first);
    j.groups.forEach(function (g) { var o = el("option", "", g.label); o.value = g.id; ageSel.append(o); });
    if (!state.age || !group()) state.age = "";
    ageSel.value = state.age;
    start();
  }).catch(function () { msg.textContent = "Couldn't load today's idea. Please try again in a moment."; });
})();
