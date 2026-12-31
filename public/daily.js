// "Five Minutes a Day" (Shahrokh, 31 Dec 2026): one small thing per day by
// age, then "How did it go?" the next day. Cards come from /daily-plan.json.
// The age and answers stay in this browser (localStorage); nothing is sent.
// The page's 10 languages (31 Dec 2026): /daily-i18n/<lang>.json holds the
// page's words and all 50 cards, in the same order as daily-plan.json. English
// stays in the page, so Design Mode edits there keep working. Source names and
// key points stay in English.
(function () {
  "use strict";
  var KEY = "pwl-daily-v1";
  var ageSel = document.getElementById("daily-age");
  if (!ageSel) return;
  var card = document.getElementById("daily-card"), back = document.getElementById("daily-back");
  var backTitle = document.getElementById("daily-back-title"), msg = document.getElementById("daily-msg");
  var plan = null, state = load();
  var LANGS = ["fa", "es", "ar", "fr", "pt", "zh", "hi", "ru", "tr"], RTL = { fa: 1, ar: 1 };
  var lang = "en", tr = null, wanted = "en", cache = {}, english = {}, msgKey = "";
  var EN = {
    today: "Today, about 5 minutes", say: "Say:", easy: "Hard day? An easier way", from: "Where the idea comes from:",
    tomorrow: "Come back tomorrow for the next one.", choose: "Choose\u2026", fail: "Couldn't load today's idea. Please try again in a moment.",
    mGood: "Lovely. Those minutes count. Here is today's.", mSkip: "That's okay. Some days are like that. Here it is again.",
    mHard: "Thank you for being honest. It doesn't mean you did it wrong. Here is an easier way.",
    mTwo: "Two hard tries is enough. Let's leave that one and try something different."
  };
  function t(k) { return (tr && tr.ui[k]) || EN[k]; }
  function quote(x) { return /^(fa|es|ar|ru)$/.test(lang) ? "\u00ab" + x + "\u00bb" : lang === "fr" ? "\u00ab\u00a0" + x + "\u00a0\u00bb" : "\u201c" + x + "\u201d"; }
  function say(k) { msgKey = k; msg.textContent = k ? t(k) : ""; }
  // The card in the page's language: title, do, say, easier.
  function words(g, i) {
    var c = g.days[i], r = tr && tr.cards[g.id][i];
    return r ? { title: r[0], do: r[1], say: r[2], easier: r[3] } : c;
  }
  function ages() {
    ageSel.options[0].textContent = t("choose");
    plan.groups.forEach(function (g, i) { ageSel.options[i + 1].textContent = tr ? tr.ages[g.id] : g.label; });
  }
  function show(l, d) {
    lang = d ? l : "en"; tr = d || null;
    var dir = RTL[lang] ? "rtl" : "ltr";
    document.querySelectorAll('[data-editable^="daily-"], [data-editable^="ph-daily-"]').forEach(function (e) {
      var id = e.getAttribute("data-editable");
      if (tr) {
        if (!(id in english)) english[id] = e.textContent;
        if (tr.ui[id]) e.textContent = tr.ui[id];
        e.setAttribute("lang", lang); e.setAttribute("dir", dir);
      } else if (id in english) { e.textContent = english[id]; delete english[id]; e.removeAttribute("lang"); e.removeAttribute("dir"); }
    });
    [card, back, msg, document.getElementById("daily-form")].forEach(function (e) { e.dir = dir; e.lang = lang; });
    if (!plan) return;
    ages(); say(msgKey);
    if (!card.hidden) showCard(); else if (!back.hidden) askBack();
  }
  function setLang(l) {
    wanted = LANGS.indexOf(l) === -1 ? "en" : l;
    if (wanted === "en" || cache[wanted]) { show(wanted, cache[wanted]); return; }
    fetch("/daily-i18n/" + wanted + ".json").then(function (r) { if (!r.ok) throw new Error("bad"); return r.json(); })
      .then(function (d) { cache[l] = d; if (wanted === l) show(l, d); }).catch(function () { /* stays as it is */ });
  }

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
    var g = group(), p = place(), i = p.i % g.days.length, c = words(g, i), source = g.days[i].source;
    back.hidden = true;
    card.textContent = "";
    card.append(el("p", "daily-eyebrow", t("today")), el("h2", "", c.title));
    card.append(el("p", "daily-do", p.easier ? c.easier : c.do));
    if (!p.easier) {
      card.append(el("p", "daily-say", t("say") + " " + quote(c.say)));
      var more = el("details", "daily-easier", "");
      more.append(el("summary", "", t("easy")), el("p", "", c.easier));
      card.append(more);
    }
    var src = el("p", "daily-src", t("from") + " ");
    var a = el("a", "", source.name);
    a.href = source.url; a.target = "_blank"; a.rel = "noopener";
    src.append(a);
    a.dir = "ltr";
    card.append(src);
    if (tr) card.append(el("p", "daily-src", t("point")));
    var point = el("p", "daily-point", source.point); point.dir = "ltr"; point.lang = "en";
    card.append(point, el("p", "daily-tomorrow", t("tomorrow")));
    card.hidden = false;
    p.day = today();
    save();
  }
  function askBack() {
    var g = group();
    backTitle.textContent = quote(words(g, place().i % g.days.length).title);
    card.hidden = true;
    back.hidden = false;
  }
  function start() {
    say("");
    if (!plan || !state.age || !group()) { card.hidden = true; back.hidden = true; return; }
    var p = place();
    if (p.day && p.day !== today()) askBack(); else showCard();
  }
  back.addEventListener("click", function (e) {
    var b = e.target.closest("[data-rate]");
    if (!b || back.hidden) return;
    var p = place(), rate = b.getAttribute("data-rate");
    if (rate === "good") { say("mGood"); p.i++; p.easier = false; }
    else if (rate === "skip") { say("mSkip"); }
    else if (!p.easier) { say("mHard"); p.easier = true; }
    else { say("mTwo"); p.i++; p.easier = false; }
    showCard();
  });
  ageSel.addEventListener("change", function () { state.age = ageSel.value; save(); start(); });

  fetch("/daily-plan.json").then(function (r) { if (!r.ok) throw new Error("bad"); return r.json(); }).then(function (j) {
    plan = j;
    var first = el("option", "", EN.choose); first.value = "";
    ageSel.append(first);
    j.groups.forEach(function (g) { var o = el("option", "", g.label); o.value = g.id; ageSel.append(o); });
    if (!state.age || !group()) state.age = "";
    ages();
    ageSel.value = state.age;
    start();
  }).catch(function () { say("fail"); });

  // The language picker at the top of the page (landing-i18n.js).
  var picker = document.getElementById("lang-select");
  if (picker) picker.addEventListener("change", function () { setLang(document.body.classList.contains("design-mode-active") ? "en" : picker.value); });
  var saved = "en";
  try { saved = localStorage.getItem("pwl-landing-lang") || "en"; } catch (e) { /* storage blocked */ }
  // As in landing-i18n.js: Design Mode's saved English loads first.
  if (saved !== "en") setTimeout(function () { setLang(saved); }, 650);
  new MutationObserver(function () {
    if (lang !== "en" && document.body.classList.contains("design-mode-active")) setLang("en");
  }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
})();
