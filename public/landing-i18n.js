// Language picker for the home page.
//
// The page is written in English. When a visitor picks another language,
// this script collects the visible English text on the page (text nodes,
// plus placeholder / aria-label / title / alt attributes), sends it in small
// batches to POST /api/translate, and swaps the translations in. The server
// caches every translation (src/translate.js), so only the very first
// visitor in a language waits for new text to be translated.
//
// - Content that appears later (question-library answers, chatbot
//   "Thinking…", Design Mode text overrides) is picked up by a
//   MutationObserver and translated too.
// - Text inside a closed <details> is only translated when it is opened.
// - Anything inside [data-i18n-skip] is left alone (the brand wordmark, the
//   language list itself, a parent's own chat messages and the chatbot's
//   replies, which the server already writes in the chosen language).
// - Picking English puts every original string back exactly.
// - Turning on Design Mode switches back to English first (see
//   public/landing-design.js), so an admin never saves a translation as the
//   site's English text.
// - Arabic and Persian set dir="rtl" on the page.
(function () {
  "use strict";

  var LANGS = {
    en: { name: "English", short: "EN" },
    es: { name: "Español", short: "ES" },
    zh: { name: "中文 (简体)", short: "中文" },
    vi: { name: "Tiếng Việt", short: "VI" },
    tl: { name: "Tagalog", short: "TL" },
    ar: { name: "العربية", short: "عربي", rtl: true },
    ko: { name: "한국어", short: "한국어" },
    ru: { name: "Русский", short: "RU" },
    fa: { name: "فارسی", short: "فارسی", rtl: true },
    fr: { name: "Français", short: "FR" },
    pt: { name: "Português", short: "PT" }
  };
  var STORAGE_KEY = "pwl-lang";
  var CACHE_PREFIX = "pwl-i18n-v1-";
  var ATTRS = ["placeholder", "aria-label", "title", "alt"];
  var BATCH_SIZE = 30;
  var BATCH_CHARS = 15000;
  var PARALLEL = 4;
  var SKIP_SELECTOR = "script, style, noscript, textarea, svg, [data-i18n-skip], [contenteditable='true']";
  var HAS_LETTER = /[A-Za-z]/;

  var select = document.getElementById("lang-select");
  var shortLabel = document.getElementById("lang-current");
  var statusEl = document.getElementById("lang-status");

  var current = "en";
  var memo = {}; // lang -> { english: translation }
  var reverse = {}; // lang -> { translation: english }
  var nodeState = new WeakMap(); // text node -> { orig, shown }
  var trackedNodes = new Set();
  var attrState = new WeakMap(); // element -> { attr: { orig, shown } }
  var trackedEls = new Set();
  var originalTitle = document.title;

  // ---------------- local cache (so repeat visits are instant) ----------------

  function loadMemo(lang) {
    if (memo[lang]) return memo[lang];
    var m = {};
    try {
      var raw = window.localStorage.getItem(CACHE_PREFIX + lang);
      if (raw) m = JSON.parse(raw) || {};
    } catch (e) { m = {}; }
    memo[lang] = m;
    reverse[lang] = {};
    Object.keys(m).forEach(function (k) { reverse[lang][m[k]] = k; });
    return m;
  }

  function remember(lang, english, t) {
    loadMemo(lang)[english] = t;
    reverse[lang][t] = english;
  }

  // Other scripts sometimes read a label we translated and write it back
  // later (e.g. a button's text restored after "Joining…"). Map such text
  // back to its English source so it isn't sent off as new "English".
  function toEnglish(text) {
    if (current === "en" || !reverse[current]) return text;
    var parts = splitSpace(text);
    var en = reverse[current][parts.core];
    return en ? parts.lead + en + parts.trail : text;
  }

  var saveTimers = {};
  function saveMemo(lang) {
    clearTimeout(saveTimers[lang]);
    saveTimers[lang] = setTimeout(function () {
      try {
        window.localStorage.setItem(CACHE_PREFIX + lang, JSON.stringify(memo[lang] || {}));
      } catch (e) {
        // Storage full or blocked: the server cache still makes this fast.
      }
    }, 400);
  }

  // ---------------- collecting text ----------------

  function isSkipped(el) {
    return !el || Boolean(el.closest(SKIP_SELECTOR));
  }

  // Text inside a closed <details> (other than its <summary>) waits until
  // the visitor opens it, so we never translate hundreds of hidden answers.
  function isHiddenInDetails(el) {
    var d = el.closest("details:not([open])");
    if (!d) return false;
    var summary = el.closest("summary");
    return !(summary && summary.parentElement === d);
  }

  function splitSpace(text) {
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
    return { lead: m[1], core: m[2], trail: m[3] };
  }

  // Returns the English source strings found under `root` that still need
  // translating into `lang`, and remembers which nodes use them.
  function collect(root, lang) {
    var wanted = [];
    var seen = {};
    var m = loadMemo(lang);
    function want(text) {
      if (!seen[text] && !m.hasOwnProperty(text)) {
        seen[text] = true;
        wanted.push(text);
      }
    }

    if (root.nodeType === 3) {
      handleTextNode(root, want);
      return wanted;
    }
    if (root.nodeType !== 1) return wanted;

    // A <textarea>'s own text is the visitor's typing, but its placeholder
    // still needs translating, so skipped elements still get attributes.
    var els = [root];
    if (!isSkipped(root)) {
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      var node;
      while ((node = walker.nextNode())) handleTextNode(node, want);
      els = els.concat(Array.prototype.slice.call(root.querySelectorAll("[placeholder], [aria-label], [title], img[alt]")));
    }
    els.forEach(function (el) {
      if (el.nodeType !== 1 || !el.hasAttribute) return;
      if (el.closest("[data-i18n-skip], [contenteditable='true']") || isHiddenInDetails(el)) return;
      ATTRS.forEach(function (attr) {
        if (!el.hasAttribute(attr)) return;
        var st = attrState.get(el) || {};
        var val = el.getAttribute(attr);
        if (!st[attr] || val !== st[attr].shown) st[attr] = { orig: toEnglish(val), shown: val };
        attrState.set(el, st);
        trackedEls.add(el);
        var core = splitSpace(st[attr].orig).core;
        if (core && HAS_LETTER.test(core)) want(core);
      });
    });
    return wanted;
  }

  function handleTextNode(node, want) {
    var parent = node.parentElement;
    if (!parent || isSkipped(parent) || isHiddenInDetails(parent)) return;
    var st = nodeState.get(node);
    // New node, or its text was changed by other code since we last wrote it.
    if (!st || node.nodeValue !== st.shown) {
      st = { orig: toEnglish(node.nodeValue), shown: node.nodeValue };
      nodeState.set(node, st);
    }
    trackedNodes.add(node);
    var core = splitSpace(st.orig).core;
    if (core && HAS_LETTER.test(core)) want(core);
  }

  // ---------------- applying ----------------

  function translated(lang, english) {
    if (lang === "en") return english;
    var m = loadMemo(lang);
    return m.hasOwnProperty(english) ? m[english] : null;
  }

  function applyAll(lang) {
    pauseObserver();
    trackedNodes.forEach(function (node) {
      if (!node.isConnected) { trackedNodes.delete(node); return; }
      var st = nodeState.get(node);
      if (!st) return;
      // Changed by other code since we last wrote it: that's the new source.
      if (node.nodeValue !== st.shown) st.orig = toEnglish(node.nodeValue);
      var parts = splitSpace(st.orig);
      var t = parts.core ? translated(lang, parts.core) : null;
      var next = t == null ? st.orig : parts.lead + t + parts.trail;
      if (node.nodeValue !== next) node.nodeValue = next;
      st.shown = next;
    });
    trackedEls.forEach(function (el) {
      if (!el.isConnected) { trackedEls.delete(el); return; }
      var st = attrState.get(el);
      if (!st) return;
      Object.keys(st).forEach(function (attr) {
        var now = el.getAttribute(attr);
        if (now !== null && now !== st[attr].shown) st[attr].orig = toEnglish(now);
        var parts = splitSpace(st[attr].orig);
        var t = parts.core ? translated(lang, parts.core) : null;
        var next = t == null ? st[attr].orig : parts.lead + t + parts.trail;
        if (el.getAttribute(attr) !== next) el.setAttribute(attr, next);
        st[attr].shown = next;
      });
    });
    var titleT = translated(lang, originalTitle);
    document.title = titleT == null ? originalTitle : titleT;
    resumeObserver();
  }

  // ---------------- talking to the server ----------------

  var inFlight = 0;
  function setBusy(delta) {
    inFlight += delta;
    if (statusEl) statusEl.hidden = inFlight <= 0;
    document.documentElement.classList.toggle("is-translating", inFlight > 0);
  }

  function batches(texts) {
    var out = [];
    var cur = [];
    var chars = 0;
    texts.forEach(function (t) {
      if (t.length > 6000) return; // longer than the server accepts; stays English
      if (cur.length && (cur.length >= BATCH_SIZE || chars + t.length > BATCH_CHARS)) {
        out.push(cur);
        cur = [];
        chars = 0;
      }
      cur.push(t);
      chars += t.length;
    });
    if (cur.length) out.push(cur);
    return out;
  }

  function requestBatch(lang, texts) {
    return fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lang: lang, texts: texts })
    })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (!data) return;
        if (data.available === false) showUnavailable();
        var any = false;
        (data.translations || []).forEach(function (t, i) {
          if (typeof t === "string" && t) { remember(lang, texts[i], t); any = true; }
        });
        if (any) saveMemo(lang);
      })
      .catch(function () { /* network error: that text stays in English */ });
  }

  // Translates the given English strings with a few requests in parallel,
  // re-applying to the page as each batch lands so the top of the page
  // changes first.
  function fetchAndApply(lang, texts) {
    var queue = batches(texts);
    if (!queue.length) { applyAll(lang); return Promise.resolve(); }
    setBusy(1);
    function worker() {
      var next = queue.shift();
      if (!next) return Promise.resolve();
      return requestBatch(lang, next).then(function () {
        if (current === lang) applyAll(lang);
        return worker();
      });
    }
    var workers = [];
    for (var i = 0; i < PARALLEL; i++) workers.push(worker());
    return Promise.all(workers).then(function () { setBusy(-1); });
  }

  // Demo mode (no OpenAI key on the server): nothing can be translated, so
  // go back to English and say so briefly instead of leaving a half-RTL page.
  var noteTimer = null;
  function showUnavailable() {
    if (current !== "en") setLang("en");
    var note = document.getElementById("lang-unavailable");
    if (!note) return;
    note.hidden = false;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { note.hidden = true; }, 6000);
  }

  // ---------------- switching language ----------------

  function setRootLang(lang) {
    var info = LANGS[lang] || LANGS.en;
    var root = document.documentElement;
    root.setAttribute("lang", lang);
    root.setAttribute("dir", info.rtl ? "rtl" : "ltr");
    if (shortLabel) shortLabel.textContent = info.short;
    if (select && select.value !== lang) select.value = lang;
  }

  function setLang(lang) {
    if (!LANGS[lang]) lang = "en";
    current = lang;
    try {
      if (lang === "en") window.localStorage.removeItem(STORAGE_KEY);
      else window.localStorage.setItem(STORAGE_KEY, lang);
    } catch (e) { /* private mode */ }
    setRootLang(lang);
    if (lang === "en") {
      applyAll("en");
      return Promise.resolve();
    }
    var wanted = collect(document.body, lang);
    if (HAS_LETTER.test(originalTitle) && !loadMemo(lang).hasOwnProperty(originalTitle)) wanted.unshift(originalTitle);
    applyAll(lang); // whatever is already cached shows at once
    return fetchAndApply(lang, wanted);
  }

  // ---------------- watching for new content ----------------

  var pending = [];
  var flushTimer = null;
  var observer = new MutationObserver(function (records) {
    if (current === "en") return;
    records.forEach(function (r) {
      if (r.type === "characterData") pending.push(r.target);
      else if (r.type === "attributes") pending.push(r.target);
      else r.addedNodes.forEach(function (n) { pending.push(n); });
    });
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flush, 60);
  });

  function flush() {
    var roots = pending;
    pending = [];
    if (current === "en") return;
    var lang = current;
    var wanted = [];
    var seen = {};
    roots.forEach(function (root) {
      if (!root.isConnected) return;
      collect(root, lang).forEach(function (t) {
        if (!seen[t]) { seen[t] = true; wanted.push(t); }
      });
    });
    applyAll(lang);
    if (wanted.length) fetchAndApply(lang, wanted);
  }

  var observing = false;
  function resumeObserver() {
    if (observing) return;
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "aria-label", "title", "alt"]
    });
    observing = true;
  }
  function pauseObserver() {
    if (!observing) return;
    // Hand anything already queued (from other code) to the next flush
    // before we stop listening, and drop our own writes.
    observer.takeRecords().forEach(function (r) {
      if (r.type === "childList") r.addedNodes.forEach(function (n) { pending.push(n); });
      else pending.push(r.target);
    });
    observer.disconnect();
    observing = false;
    if (pending.length) {
      clearTimeout(flushTimer);
      flushTimer = setTimeout(flush, 60);
    }
  }

  // Opening a <details> reveals text we deliberately skipped while closed.
  document.addEventListener(
    "toggle",
    function (e) {
      if (current === "en" || !e.target.open) return;
      pending.push(e.target);
      clearTimeout(flushTimer);
      flushTimer = setTimeout(flush, 30);
    },
    true
  );

  // ---------------- start ----------------

  if (select) {
    select.addEventListener("change", function () {
      setLang(select.value);
    });
  }

  window.PWLi18n = {
    get lang() { return current; },
    setLang: setLang
  };

  resumeObserver();

  var initial = "en";
  try {
    var fromUrl = new URLSearchParams(window.location.search).get("lang");
    initial = (fromUrl && LANGS[fromUrl]) ? fromUrl : (window.localStorage.getItem(STORAGE_KEY) || "en");
  } catch (e) { initial = "en"; }
  if (initial !== "en" && LANGS[initial]) setLang(initial);
})();
