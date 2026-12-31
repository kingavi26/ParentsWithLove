// Home page: the "Try it now" chatbot and the question library, both ported
// from the ParentsWithLove.com artifact.
//
// - Try it now posts to /api/other-issue, the public, rate-limited endpoint
//   the "Other" card already uses (src/routes/other-issue.js). It runs the
//   same reply pipeline as the app, including the sexual-content guard, with
//   no family memory. Each question is answered on its own.
// - The library loads /question-library.json only when the section comes
//   near the screen, so visitors who never scroll that far don't download it.
//
// All text from the server or the JSON file is escaped before the small
// Markdown subset below (paragraphs, **bold**, numbered and bulleted lists)
// is applied, so nothing in an answer can run as code on the page.
(function () {
  "use strict";

  var A = window.PWL_ANSWER; // answer-i18n.js: the words around an answer, in its language

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function inline(text) {
    return escapeHtml(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  }

  // "Did this help?" thumbs + "last updated" line (17 Dec 2026). Votes are
  // anonymous (POST /api/answer-feedback); no question text is sent.
  var LIBRARY_UPDATED = "December 2026";
  function editableText(id, fallback) {
    var el = document.querySelector('[data-editable="' + id + '"]');
    return el && el.textContent.trim() ? el.textContent.trim() : fallback;
  }
  // "Share this answer" (17 Dec 2026): the phone's share sheet where the
  // browser has one, otherwise copies a short version plus the link.
  function shareButton(title, text, url, lang) {
    var label = "\u2934\uFE0F " + A.t(lang, "share", "Share this answer");
    var b = document.createElement("button");
    b.type = "button";
    b.className = "share-btn";
    b.textContent = label;
    b.addEventListener("click", function () {
      var short = String(text || "").replace(/[*_#>`]/g, "").replace(/\s+/g, " ").trim();
      if (short.length > 280) short = short.slice(0, 277).replace(/\s+\S*$/, "") + "…";
      var msg = title + "\n\n" + short + "\n\n" + A.t(lang, "shareMore", "Read more and ask your own question (free):");
      if (navigator.share) {
        navigator.share({ title: "Parents with Love", text: msg, url: url }).catch(function () {});
        return;
      }
      var all = msg + " " + url;
      var done = function () { b.textContent = "\u2705 " + A.t(lang, "copied", "Copied! Paste it to share"); setTimeout(function () { b.textContent = label; }, 2500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(all).then(done, function () { window.prompt(A.t(lang, "copyPrompt", "Copy this to share:"), all); });
      else window.prompt(A.t(lang, "copyPrompt", "Copy this to share:"), all);
    });
    return b;
  }

  function feedbackRow(kind, ref, lang) {
    var row = document.createElement("div");
    row.className = "answer-fb";
    var q = document.createElement("span");
    q.textContent = A.t(lang, "help", editableText("fb-question", "Did this help?"));
    row.appendChild(q);
    [[true, "\uD83D\uDC4D", A.t(lang, "yes", "Yes, this helped")], [false, "\uD83D\uDC4E", A.t(lang, "no", "No, this didn't help")]].forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = o[1];
      b.setAttribute("aria-label", o[2]);
      b.addEventListener("click", function () {
        row.querySelectorAll("button").forEach(function (x) { x.disabled = true; });
        b.setAttribute("aria-pressed", "true");
        fetch("/api/answer-feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: kind, ref: ref == null ? null : String(ref), helpful: o[0] })
        }).catch(function () {});
        var t = document.createElement("span");
        t.className = "answer-fb-thanks";
        t.textContent = A.t(lang, "thanks", editableText("fb-thanks", "Thank you! This helps us improve the answers."));
        row.appendChild(t);
      });
      row.appendChild(b);
    });
    return row;
  }

  function renderMarkdown(md) {
    var out = [];
    var list = null;
    String(md || "").split("\n").forEach(function (line) {
      var s = line.trim();
      var num = s.match(/^\d+\.\s+(.*)/);
      var bul = s.match(/^[-*]\s+(.*)/);
      if (num || bul) {
        var tag = num ? "ol" : "ul";
        if (list !== tag) {
          if (list) out.push("</" + list + ">");
          out.push("<" + tag + ">");
          list = tag;
        }
        out.push("<li>" + inline((num || bul)[1]) + "</li>");
        return;
      }
      if (list) { out.push("</" + list + ">"); list = null; }
      if (s) out.push("<p>" + inline(s) + "</p>");
    });
    if (list) out.push("</" + list + ">");
    return out.join("");
  }

  // ---------------- Try it now ----------------

  // Home page (no chat box on the page): the hero box, the example
  // questions and "Continue the Conversation" go to the chatbot page and the
  // question is asked there, in the same conversation.
  if (!document.getElementById("try-form")) {
    var hf = document.getElementById("hero-try-form");
    // "Continue the Conversation" only makes sense if there is one
    // (24 Dec 2026): show it when this visit has a saved conversation.
    var returning = document.querySelector(".keep-going-returning");
    if (returning) {
      try {
        var savedChat = JSON.parse(sessionStorage.getItem("pwl-chat-v1") || "null");
        if (savedChat && savedChat.turns && savedChat.turns.length) returning.hidden = false;
      } catch (e) {}
    }
    // Home page age box: same saved age as the chatbot page's box, so the
    // parent only chooses it once.
    var heroAge = document.getElementById("hero-age");
    if (heroAge) {
      try { var hs = localStorage.getItem("pwl-child-age"); if (hs !== null) heroAge.value = hs; } catch (e) {}
      heroAge.addEventListener("change", function () {
        try { if (heroAge.value === "") localStorage.removeItem("pwl-child-age"); else localStorage.setItem("pwl-child-age", heroAge.value); } catch (e) {}
      });
    }
    if (hf) {
      var ht = document.getElementById("hero-try-text");
      ht.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
          e.preventDefault();
          if (hf.requestSubmit) hf.requestSubmit(); else hf.querySelector("button[type=submit]").click();
        }
      });
      hf.addEventListener("submit", function (e) {
        e.preventDefault();
        var q = (ht.value || "").trim();
        if (!q) { ht.focus(); return; }
        try {
          sessionStorage.setItem("pwl-pending-q", q);
          if (ht.dataset.spoken === "1") sessionStorage.setItem("pwl-pending-spoken", "1");
          else sessionStorage.removeItem("pwl-pending-spoken");
        } catch (err) {}
        location.href = "/chat" + (window.sessionStorage ? "" : "?q=" + encodeURIComponent(q));
      });
    }
  }

  var tryForm = document.getElementById("try-form");
  if (tryForm) {
    var tryText = document.getElementById("try-text");
    var tryBtn = tryForm.querySelector(".try-send");
    var tryLog = document.getElementById("try-log");
    var tryFeedback = tryForm.parentElement.querySelector(".try-feedback");
    // Set when a question comes from the hero box: keep the question and
    // its answer on screen even if the library loads above and shifts the
    // page while the answer is on its way.
    var scrollToAnswer = false;

    document.querySelectorAll(".try-example").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (document.body.classList.contains("design-mode-active")) return;
        tryText.value = btn.textContent.trim();
        tryText.focus();
      });
    });

    // "Understand what your child might be thinking right now" mode, based on
    // Part 4 of the Shahrokh method ("My Child Brain"): the parent describes
    // what happened, and the question sent to the same reply pipeline asks
    // for possibilities rooted in child development, never a diagnosis.
    var BRAIN_PREFIX =
      "Help me understand what my child might be thinking and feeling right now, based on child development. " +
      "Give 2-4 possible explanations (no diagnosis), what my child may need, what to do, and exact words to say. " +
      "What happened: ";
    var BRAIN_MAX = 1000 - BRAIN_PREFIX.length;
    var brainMode = false;
    var brainBox = document.getElementById("brain-mode");
    var normalPlaceholder = tryText.getAttribute("placeholder");
    function setBrainMode(on) {
      brainMode = on;
      if (brainBox) brainBox.hidden = !on;
      tryForm.classList.toggle("is-brain", on);
      tryText.setAttribute("placeholder", on ? "What did your child do or say? How old are they?" : normalPlaceholder);
      tryText.setAttribute("maxlength", on ? String(BRAIN_MAX) : "1000");
      document.querySelectorAll(".chat-mode[data-brain-mode]").forEach(function (b) {
        b.setAttribute("aria-pressed", (b.getAttribute("data-brain-mode") === "on") === on ? "true" : "false");
      });
    }
    document.querySelectorAll("[data-brain-mode]").forEach(function (a) {
      a.addEventListener("click", function () {
        if (document.body.classList.contains("design-mode-active")) return;
        setBrainMode(a.getAttribute("data-brain-mode") === "on");
      });
    });
    if (new URLSearchParams(location.search).get("mode") === "understand") setBrainMode(true);
    var brainOff = document.getElementById("brain-mode-off");
    if (brainOff) brainOff.addEventListener("click", function () {
      if (document.body.classList.contains("design-mode-active")) return;
      setBrainMode(false);
      tryText.focus();
    });

    // Any link to the chatbot (hero "Ask" button, "Keep the conversation
    // going" button…) scrolls there and puts the cursor in the box, so it
    // feels like opening a chat.
    document.querySelectorAll('a[href="#try-it"]').forEach(function (a) {
      a.addEventListener("click", function () {
        if (document.body.classList.contains("design-mode-active")) return;
        setTimeout(function () { tryText.focus({ preventScroll: true }); }, 450);
      });
    });

    // The small "Ask about your child" box in the hero hands its question to
    // the chat box section and sends it there, so the answer shows up in the
    // same conversation area.
    var heroForm = document.getElementById("hero-try-form");
    if (heroForm) {
      var heroText = document.getElementById("hero-try-text");
      heroText.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
          e.preventDefault();
          if (heroForm.requestSubmit) heroForm.requestSubmit();
          else heroForm.querySelector("button").click();
        }
      });
      heroForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var q = (heroText.value || "").trim();
        if (!q || tryBtn.disabled) return;
        heroText.value = "";
        setBrainMode(false);
        tryText.value = q;
        scrollToAnswer = true;
        if (tryForm.requestSubmit) tryForm.requestSubmit();
        else tryBtn.click();
      });
    }

    tryText.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        if (tryForm.requestSubmit) tryForm.requestSubmit();
        else tryBtn.click();
      }
    });

    var tryHistory = []; // this visit only; lets an out-loud conversation go back and forth
    // Reference ids shown with the last answer, sent with the next question
    // so "where did that come from?" gets the exact sources.
    var lastRefs = [];
    // Child's age box (24 Dec 2026): optional, kept on this device only
    // (localStorage), and sent with every question so answers fit the age
    // without the parent typing it each time.
    var AGE_KEY = "pwl-child-age";
    var ageBox = document.getElementById("try-age");
    function childAge() {
      if (!ageBox || ageBox.value === "") return null;
      var n = parseInt(ageBox.value, 10);
      return n >= 0 && n <= 17 ? n : null;
    }
    if (ageBox) {
      try { var savedAge = localStorage.getItem(AGE_KEY); if (savedAge !== null) ageBox.value = savedAge; } catch (e) {}
      ageBox.addEventListener("change", function () {
        try { if (ageBox.value === "") localStorage.removeItem(AGE_KEY); else localStorage.setItem(AGE_KEY, ageBox.value); } catch (e) {}
      });
    }
    // Shows one chatbot answer with its Listen, sources, research, feedback
    // and share rows. Used for new answers and for answers restored when
    // the visitor comes back to the chatbot page in the same visit.
    function fillAnswer(bot, text, data) {
      var lang = A.lang(data.reply);
      bot.lang = lang;
      bot.dir = A.rtl(lang) ? "rtl" : "ltr";
      bot.innerHTML = renderMarkdown(A.phones(data.reply))
        .replace(/\u2066([^\u2069]*)\u2069/g, '<bdi dir="ltr" class="phone-num">$1</bdi>'); // never split or reversed
      // "Listen" (speaker) button: switched off for now at Shahrokh's request
      // (18 Dec 2026, it confused parents). Set SHOW_LISTEN to true to bring it back.
      var SHOW_LISTEN = false;
      if (SHOW_LISTEN && window.PWL_VOICE && window.PWL_VOICE.available) {
        var lb = document.createElement("button");
        lb.type = "button";
        lb.className = "listen-btn";
        lb.textContent = "\uD83D\uDD0A Listen";
        lb.setAttribute("aria-label", "Listen to this answer");
        var replyText = String(data.reply);
        lb.addEventListener("click", function () { window.PWL_VOICE.speak(replyText, lb); });
        bot.appendChild(lb);
      }
      // "This answer is based on guidance from ...": real organization
      // links picked by the server from a fixed, hand-checked list
      // (src/research-sources.js), never written by the AI, so a parent
      // is never shown a made-up study.
      var sources = data.sources || [];
      var p = document.createElement("p");
      p.className = "try-sources";
      var seen = {};
      var uniq = sources.filter(function (s) {
        if (!s || !s.org || !/^https:\/\//.test(s.url || "") || seen[s.org]) return false;
        seen[s.org] = true; return true;
      });
      p.appendChild(document.createTextNode(uniq.length
        ? "\uD83D\uDCDA " + A.t(lang, "based", "This answer is based on guidance from: ")
        : "\uD83D\uDCDA " + A.t(lang, "general", "This answer is based on general child-development research. ")));
      uniq.forEach(function (s, i) {
        if (i) p.appendChild(document.createTextNode(", "));
        var a = document.createElement("a");
        a.href = s.url; a.target = "_blank"; a.rel = "noopener";
        a.textContent = s.org; a.dir = "ltr"; a.lang = "en";
        p.appendChild(a);
      });
      if (uniq.length) p.appendChild(document.createTextNode(". "));
      var all = document.createElement("a");
      all.href = "/sources.html"; all.target = "_blank"; all.rel = "noopener";
      all.textContent = A.t(lang, "all", "See all our sources");
      p.appendChild(all);
      // A "call the doctor" reply isn't based on research, so it shows no source line.
      if (data.kind !== "health") bot.appendChild(p);
      var studies = (data.studies || []).filter(function (st) { return st && st.title && /^https:\/\//.test(st.url || ""); });
      if (studies.length) {
        var sp = document.createElement("div");
        sp.className = "try-sources try-studies";
        var lab = document.createElement("strong");
        lab.textContent = "\uD83D\uDD2C " + A.t(lang, "research", "Research behind this kind of advice:");
        sp.appendChild(lab);
        var ul = document.createElement("ul");
        studies.forEach(function (st) {
          var li = document.createElement("li");
          var a = document.createElement("a");
          a.href = st.url; a.target = "_blank"; a.rel = "noopener";
          a.textContent = st.title; a.dir = "ltr"; a.lang = "en";
          li.appendChild(a);
          // What kind of evidence it is, and the checked key point (Dec 2026).
          if (st.levelLabel) {
            var lv = document.createElement("span");
            lv.className = "study-level";
            lv.textContent = " \u00B7 " + A.t(lang, st.levelLabel, st.levelLabel);
            li.appendChild(lv);
          }
          if (st.point) {
            var pt = document.createElement("div");
            pt.className = "study-point";
            // In Persian for a Persian answer when there is a translation.
            var fa = lang === "fa" && st.pointFa;
            pt.textContent = fa || st.point; pt.dir = fa ? "rtl" : "ltr"; pt.lang = fa ? "fa" : "en";
            li.appendChild(pt);
          }
          ul.appendChild(li);
        });
        sp.appendChild(ul);
        var ai = document.createElement("div");
        ai.className = "study-ai-note";
        ai.textContent = A.t(lang, "ai", "The practical steps and words to say were written by our AI, guided by sources like these.");
        sp.appendChild(ai);
        bot.appendChild(sp);
      }
      bot.appendChild(feedbackRow("chat", null, lang));
      bot.appendChild(shareButton(A.t(lang, "shareTitle", "A parenting question: ") + text, data.reply, location.origin + "/", lang));
    }

    // Keep this visit's conversation when moving between pages
    // ("Continue the Conversation"). Session storage only: it's gone when
    // the browser tab closes, and nothing extra is sent anywhere.
    var CHAT_KEY = "pwl-chat-v1";
    function readChat() {
      try { return JSON.parse(sessionStorage.getItem(CHAT_KEY) || "null") || { turns: [], history: [] }; }
      catch (e) { return { turns: [], history: [] }; }
    }
    function saveChat(text, data) {
      try {
        var c = readChat();
        c.turns.push({ q: text, data: { reply: data.reply, sources: data.sources || [], studies: data.studies || [], kind: data.kind } });
        c.turns = c.turns.slice(-10);
        c.history = tryHistory.slice(-12);
        sessionStorage.setItem(CHAT_KEY, JSON.stringify(c));
      } catch (e) { /* storage blocked: the conversation just isn't carried over */ }
    }

    // Restore an earlier conversation from this visit, then send any
    // question handed over from the home page's box.
    (function restore() {
      var c = readChat();
      tryHistory = (c.history || []).slice(-12);
      var lastTurn = (c.turns || [])[(c.turns || []).length - 1];
      lastRefs = lastTurn && lastTurn.data && lastTurn.data.studies
        ? lastTurn.data.studies.map(function (st) { return st && st.id; }).filter(Boolean) : [];
      (c.turns || []).forEach(function (t) {
        var me = document.createElement("div");
        me.className = "try-msg from-parent";
      me.dir = "auto";
        me.textContent = t.q;
        tryLog.appendChild(me);
        var bot = document.createElement("div");
        bot.className = "try-msg from-app";
        fillAnswer(bot, t.q, t.data);
        tryLog.appendChild(bot);
      });
      var pending = null;
      try {
        pending = sessionStorage.getItem("pwl-pending-q"); sessionStorage.removeItem("pwl-pending-q");
        if (sessionStorage.getItem("pwl-pending-spoken") === "1") tryText.dataset.spoken = "1";
        sessionStorage.removeItem("pwl-pending-spoken");
      } catch (e) {}
      if (pending) {
        tryText.value = pending;
        scrollToAnswer = true;
        setTimeout(function () { if (tryForm.requestSubmit) tryForm.requestSubmit(); else tryBtn.click(); }, 300);
      } else if (c.turns && c.turns.length) {
        setTimeout(function () { var last = tryLog.lastElementChild; if (last) last.scrollIntoView({ block: "start" }); }, 300);
      }
    })();
    // "+ New Conversation" (chatbot page): clears the questions and answers
    // on screen, the context sent with the next question and this visit's
    // saved copy, so the next question starts fresh. An answer still on its
    // way from before the click is dropped (chatGen). The chosen chatbot
    // (Ask a Question / Understand My Child) stays as it is.
    var chatGen = 0;
    var newBtn = document.getElementById("chat-new");
    if (newBtn) newBtn.addEventListener("click", function () {
      if (document.body.classList.contains("design-mode-active")) return;
      chatGen++;
      tryHistory = [];
      lastRefs = [];
      tryLog.innerHTML = "";
      try { sessionStorage.removeItem(CHAT_KEY); } catch (e) {}
      tryText.value = "";
      tryBtn.disabled = false;
      if (tryFeedback) { tryFeedback.textContent = ""; tryFeedback.className = "try-feedback"; }
      tryText.focus();
    });

    tryForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = (tryText.value || "").trim();
      if (!text || tryBtn.disabled) return;
      var gen = chatGen;
      // Asked with the microphone? Then the answer is read aloud (26 Dec 2026).
      var spoken = tryText.dataset.spoken === "1";
      delete tryText.dataset.spoken;

      var me = document.createElement("div");
      me.className = "try-msg from-parent";
      me.dir = "auto";
      me.textContent = text;
      tryLog.appendChild(me);

      var bot = document.createElement("div");
      bot.className = "try-msg from-app is-thinking";
      bot.textContent = A.t(A.lang(text), "thinking", "Thinking…");
      bot.dir = "auto";
      tryLog.appendChild(bot);
      var follow = scrollToAnswer;
      scrollToAnswer = false;
      if (follow) me.scrollIntoView({ block: "center" });

      tryBtn.disabled = true;
      tryText.value = "";
      if (tryFeedback) { tryFeedback.textContent = ""; tryFeedback.className = "try-feedback"; }

      fetch("/api/other-issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: ((window.PWL_LANG_PREFIX ? window.PWL_LANG_PREFIX() : "") + (brainMode ? BRAIN_PREFIX + text : text)).slice(0, 1000),
          history: tryHistory.slice(-10),
          refs: lastRefs,
          age: childAge()
        })
      })
        .then(function (res) {
          return res.json().then(function (data) { return { ok: res.ok, data: data }; });
        })
        .then(function (result) {
          if (gen !== chatGen) return; // a new conversation was started meanwhile
          tryBtn.disabled = false;
          bot.classList.remove("is-thinking");
          if (!result.ok || !result.data || !result.data.reply) {
            bot.remove();
            me.remove();
            tryText.value = text;
            document.dispatchEvent(new CustomEvent("pwl:answer-failed"));
            if (tryFeedback) {
              tryFeedback.textContent = (result.data && result.data.error) ||
                A.t(A.lang(text), "sorry", "Sorry, we couldn't answer that right now. Please try again in a little while.");
              tryFeedback.className = "try-feedback is-error";
            }
            return;
          }
          tryHistory.push({ role: "user", content: text }, { role: "assistant", content: String(result.data.reply).slice(0, 1500) });
          lastRefs = (result.data.studies || []).map(function (st) { return st && st.id; }).filter(Boolean);
          if (tryHistory.length > 12) tryHistory = tryHistory.slice(-12);
          fillAnswer(bot, text, result.data);
          saveChat(text, result.data);
          document.dispatchEvent(new CustomEvent("pwl:answer", { detail: { text: String(result.data.reply), spoken: spoken } }));
          if (follow) me.scrollIntoView({ block: "start" });
        })
        .catch(function () {
          if (gen !== chatGen) return;
          tryBtn.disabled = false;
          bot.remove();
          me.remove();
          tryText.value = text;
          if (tryFeedback) {
            tryFeedback.textContent = A.t(A.lang(text), "wrong", "Something went wrong. Please try again.");
            tryFeedback.className = "try-feedback is-error";
          }
        });
    });
  }

  // ---------------- Question library ----------------

  var librarySection = document.getElementById("library");
  if (!librarySection) return;

  var TOPICS = [
    ["emotions", "Feelings and anxiety"],
    ["behavior", "Behavior and discipline"],
    ["sleep", "Sleep"],
    ["feeding", "Feeding and eating"],
    ["toileting", "Potty and bedwetting"],
    ["health", "Health and illness"],
    ["development", "Development and milestones"],
    ["safety", "Safety"],
    ["social", "Friends and social skills"],
    ["school", "School and learning"],
    ["screens", "Screens and online life"],
    ["family_changes", "Family changes"],
    ["teens", "Teens"],
    ["adhd", "ADHD"],
    ["autism", "Autism"]
  ];
  var AGES = [
    ["", "All ages"],
    ["baby", "Babies"],
    ["toddler", "Toddlers"],
    ["preschool", "Preschool"],
    ["school_age", "School age"],
    ["teen", "Teens"],
    ["all_ages", "Any age"]
  ];
  var AGE_LABEL = {};
  AGES.forEach(function (a) { if (a[0]) AGE_LABEL[a[0]] = a[1]; });

  // Research and expert guidance behind each topic, as in the artifact.
  var REFS = {
    aasm: ["American Academy of Sleep Medicine: sleep hours by age (Paruthi et al., 2016)", "https://jcsm.aasm.org/doi/10.5664/jcsm.5866", "Clinical guideline"],
    safesleep: ["AAP (2022): safe sleep recommendations", "https://pubmed.ncbi.nlm.nih.gov/35726558/", "Clinical guideline"],
    melatonin: ["American Academy of Sleep Medicine: melatonin in children", "https://aasm.org/advocacy/position-statements/melatonin-use-in-children-and-adolescents-health-advisory/", "Clinical guideline"],
    gottman: ["Emotion coaching, based on John Gottman's research (Greater Good Science Center)", "https://greatergood.berkeley.edu/article/item/emotion_coaching_one_of_the_most_important_parenting_practices_in_the_histo", "Expert guidance for parents"],
    bigemo: ["American Academy of Pediatrics: helping children with big emotions", "https://www.aap.org/en/patient-care/media-and-children/center-of-excellence-on-social-media-and-youth-mental-health/qa-portal/qa-portal-library/qa-portal-library-questions/handling-big-emotions", "Expert guidance for parents"],
    naming: ["Lieberman et al. (2007): putting feelings into words", "https://www.psychologicalscience.org/journals/psychological-science/j.1467-9280.2007.01916.x/", "Research study"],
    abct: ["Evidence-based parenting programs: PCIT, Triple P, Incredible Years (ABCT)", "https://www.abct.org/fact-sheets/parenting-programs/", "Expert guidance for parents"],
    discipline: ["AAP (2018): effective discipline to raise healthy children", "https://pubmed.ncbi.nlm.nih.gov/30397164/", "Clinical guideline"],
    tantrum: ["American Academy of Child and Adolescent Psychiatry: temper tantrums", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/Temper_Tantrums.aspx", "Expert guidance for parents"],
    adhd: ["AAP (2019): clinical practice guideline for ADHD", "https://pubmed.ncbi.nlm.nih.gov/31570648/", "Clinical guideline"],
    autism: ["CDC: about autism spectrum disorder", "https://www.cdc.gov/autism/about/index.html", "Expert guidance for parents"],
    ndbi: ["Schreibman et al. (2015): play-based, child-led support for autistic children", "https://pubmed.ncbi.nlm.nih.gov/25737021/", "Research study"],
    actearly: ["CDC: Learn the Signs. Act Early.", "https://cdc.gov/act-early/families/concerned.html", "Expert guidance for parents"],
    serve: ["Harvard Center on the Developing Child: serve and return", "https://developingchild.harvard.edu/resources/5-steps-for-brain-building-serve-and-return", "Expert guidance for parents"],
    cdctips: ["CDC: positive parenting tips", "https://www.cdc.gov/child-development/positive-parenting-tips/preschooler-3-5-years.html", "Expert guidance for parents"],
    picky: ["American Academy of Pediatrics: picky eaters", "https://www.healthychildren.org/English/ages-stages/toddler/nutrition/Pages/Picky-Eaters.aspx", "Expert guidance for parents"],
    potty: ["American Academy of Pediatrics: the right age to toilet train", "https://www.healthychildren.org/English/ages-stages/toddler/toilet-training/Pages/The-Right-Age-to-Toilet-Train.aspx", "Expert guidance for parents"],
    media: ["American Academy of Pediatrics: digital media guidance (2026)", "https://www.aap.org/en/news-room/news-releases/aap/2026/american-academy-of-pediatrics-calls-for-creating-a-child-friendly-digital-world/", "Expert guidance for parents"],
    space: ["NIH: supportive parenting for anxious children (SPACE)", "https://www.nih.gov/news-events/nih-research-matters/supportive-parenting-can-reduce-childs-anxiety", "Research study"],
    dweck: ["Mueller & Dweck (1998): praise for effort", "https://www.columbia.edu/cu/psychology/courses/3615/Readings/Mueller_Dweck.pdf", "Research study"],
    fever: ["American Academy of Pediatrics: when to call the pediatrician for fever", "https://www.healthychildren.org/English/health-issues/conditions/fever/Pages/When-to-Call-the-Pediatrician.aspx", "Expert guidance for parents"],
    dd: ["American Academy of Pediatrics: developmental disabilities (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/developmental-disabilities/Pages/default.aspx", "Expert guidance for parents"],
    ndss: ["National Down Syndrome Society: resources for families", "https://ndss.org/resources", "Expert guidance for parents"],
    iep: ["Center for Parent Information and Resources: IEP overview", "https://www.parentcenterhub.org/iep-overview/", "Expert guidance for parents"],
    hearing: ["CDC: hearing loss in children", "https://www.cdc.gov/hearing-loss-children/about/index.html", "Expert guidance for parents"],
    bully: ["StopBullying.gov (U.S. Department of Health and Human Services)", "https://www.stopbullying.gov/", "Expert guidance for parents"],
    bedwetting: ["American Academy of Pediatrics: bedwetting (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/toddler/toilet-training/Pages/Bedwetting.aspx", "Expert guidance for parents"],
    separation: ["American Academy of Pediatrics: easing separation anxiety (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/toddler/Pages/Soothing-Your-Childs-Separation-Anxiety.aspx", "Expert guidance for parents"],
    divorce: ["American Academy of Child and Adolescent Psychiatry: children and divorce", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/Children-and-Divorce-001.aspx", "Expert guidance for parents"],
    grief: ["American Academy of Child and Adolescent Psychiatry: grief and children", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/Children-And-Grief-008.aspx", "Expert guidance for parents"],
    lying: ["American Academy of Child and Adolescent Psychiatry: lying and children", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/Children-And-Lying-044.aspx", "Expert guidance for parents"],
    depression: ["American Academy of Child and Adolescent Psychiatry: depression in children and teens", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/The-Depressed-Child-004.aspx", "Expert guidance for parents"],
    stuttering: ["American Speech-Language-Hearing Association: stuttering", "https://www.asha.org/public/speech/disorders/stuttering/", "Expert guidance for parents"],
    vaping: ["CDC: protecting youth from the harms of vaping", "https://www.cdc.gov/tobacco/e-cigarettes/protecting-youth.html", "Expert guidance for parents"],
    carseat: ["American Academy of Pediatrics: car seats (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/on-the-go/Pages/Car-Safety-Seats-Information-for-Families.aspx", "Expert guidance for parents"],
    water: ["American Academy of Pediatrics: drowning prevention for toddlers (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/at-play/Pages/Water-Safety-And-Young-Children.aspx", "Expert guidance for parents"],
    anxiety: ["American Academy of Child and Adolescent Psychiatry: anxiety and children", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/The-Anxious-Child-047.aspx", "Expert guidance for parents"],
    formula: ["CDC: preparing and storing infant formula", "https://www.cdc.gov/infant-toddler-nutrition/formula-feeding/preparation-and-storage.html", "Expert guidance for parents"],
    teeth: ["American Academy of Pediatrics: baby's first tooth (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/teething-tooth-care/Pages/Babys-First-Tooth-Facts-Parents-Should-Know.aspx", "Expert guidance for parents"],
    talkthey: ["SAMHSA: talking with kids about alcohol and drugs", "https://www.samhsa.gov/substance-use/prevention/talk-they-hear-you", "Expert guidance for parents"],
    newbaby: ["American Academy of Pediatrics: preparing an older child for a new baby (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/prenatal/Pages/Preparing-Your-Family-for-a-New-Baby.aspx", "Expert guidance for parents"],
    eating: ["American Academy of Pediatrics: eating disorders (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/emotional-problems/Pages/Eating-Disorders-Anorexia.aspx", "Expert guidance for parents"],
    evalrights: ["Understood.org: your child's evaluation rights (IDEA)", "https://www.understood.org/en/articles/evaluation-rights-what-you-need-to-know", "Expert guidance for parents"],
    earlystart: ["California DDS: Early Start early intervention (birth to 3)", "https://www.dds.ca.gov/services/early-start/", "Expert guidance for parents"],
    ssikids: ["Social Security: SSI for children with disabilities", "https://www.ssa.gov/faqs/en/questions/KA-10055.html", "Expert guidance for parents"],
    downsyndrome: ["American Academy of Pediatrics (2022): care of children with Down syndrome", "https://www.healthychildren.org/English/news/Pages/aap-updates-recommendations-for-care-of-children-with-down-syndrome.aspx", "Clinical guideline"],
    cdcdown: ["CDC: about Down syndrome", "https://www.cdc.gov/birth-defects/about/down-syndrome.html", "Expert guidance for parents"],
    selfharm: ["American Academy of Child and Adolescent Psychiatry: self-injury in teens", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/Self-Injury-In-Adolescents-073.aspx", "Expert guidance for parents"],
    crisis988: ["988 Suicide & Crisis Lifeline: call or text 988", "https://988lifeline.org/", "Expert guidance for parents"],
    postpartum: ["American Academy of Pediatrics: depression during and after pregnancy (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/prenatal/delivery-beyond/Pages/Understanding-Motherhood-and-Mood-Baby-Blues-and-Beyond.aspx", "Expert guidance for parents"],
    vaccines: ["American Academy of Pediatrics: vaccine safety, examine the evidence (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/immunizations/Pages/Vaccine-Studies-Examine-the-Evidence.aspx", "Expert guidance for parents"],
    colic: ["American Academy of Pediatrics: colic relief tips (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/crying-colic/Pages/Colic.aspx", "Expert guidance for parents"],
    solids: ["American Academy of Pediatrics: starting solid foods (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/feeding-nutrition/Pages/Starting-Solid-Foods.aspx", "Expert guidance for parents"],
    foodallergy: ["American Academy of Pediatrics: food allergies in children (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/nutrition/Pages/Food-Allergies-in-Children.aspx", "Expert guidance for parents"],
    choking: ["American Academy of Pediatrics: choking prevention (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/injuries-emergencies/Pages/Choking-Prevention.aspx", "Expert guidance for parents"],
    poison: ["Poison Control (National Capital Poison Center): 1-800-222-1222", "https://www.poison.org/", "Expert guidance for parents"],
    teendriving: ["CDC: teen drivers", "https://www.cdc.gov/teen-drivers/about/index.html", "Expert guidance for parents"],
    substance: ["American Academy of Child and Adolescent Psychiatry: teens, alcohol and other drugs", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/Teens-Alcohol-and-Other-Drugs-003.aspx", "Expert guidance for parents"],
    positivediscipline: ["American Academy of Pediatrics: disciplining your child (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/communication-discipline/Pages/Disciplining-Your-Child.aspx", "Expert guidance for parents"],
    aggression: ["American Academy of Pediatrics: aggressive behavior in toddlers and preschoolers (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/toddler/Pages/Aggressive-Behavior.aspx", "Expert guidance for parents"],
    siblings: ["American Academy of Pediatrics: helping siblings get along (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/Pages/Sibling-Synergy.aspx", "Expert guidance for parents"],
    siblingplay: ["American Academy of Pediatrics: helping siblings play peacefully (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/power-of-play/Pages/helping-siblings-play-together-peacefully.aspx", "Expert guidance for parents"],
    familyargs: ["American Academy of Pediatrics: family arguments (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/Pages/Family-Arguments.aspx", "Expert guidance for parents"],
    cheating: ["American Academy of Pediatrics: competition and cheating at games (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/communication-discipline/Pages/competition-and-cheating.aspx", "Expert guidance for parents"],
    actcalm: ["American Academy of Pediatrics: helping children cope with anger and conflict (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/emotional-wellness/pages/Everybody-Gets-Mad-Helping-Your-Child-Cope-with-Conflict.aspx", "Expert guidance for parents"],
    adhdbt: ["CDC: parent training in behavior management for ADHD", "https://www.cdc.gov/adhd/treatment/behavior-therapy.html", "Expert guidance for parents"],
    adhdtx: ["CDC: treatment of ADHD by age", "https://www.cdc.gov/adhd/treatment/index.html", "Expert guidance for parents"],
    constipation: ["American Academy of Pediatrics: constipation in children (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/abdominal/Pages/constipation.aspx", "Expert guidance for parents"],
    infantconstipation: ["American Academy of Pediatrics: is my baby constipated? (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/diapers-clothing/Pages/Infant-Constipation.aspx", "Expert guidance for parents"],
    infantpoop: ["American Academy of Pediatrics: what's normal for baby poop (HealthyChildren.org)", "https://www.healthychildren.org/english/ages-stages/baby/pages/pooping-by-the-numbers.aspx", "Expert guidance for parents"],
    swearing: ["American Academy of Pediatrics: when children swear (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/communication-discipline/Pages/Swearing.aspx", "Expert guidance for parents"],
    pottytalk: ["American Academy of Pediatrics: potty talk (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/toddler/toilet-training/Pages/Potty-Talk.aspx", "Expert guidance for parents"],
    disobedient: ["American Academy of Pediatrics: the disobedient child (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/gradeschool/Pages/The-Disobedient-Child.aspx", "Expert guidance for parents"],
    habits: ["American Academy of Pediatrics: common childhood habits (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/communication-discipline/Pages/Common-Childhood-Habits.aspx", "Expert guidance for parents"],
    shapebehavior: ["American Academy of Pediatrics: shaping young children's behavior (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/communication-discipline/Pages/How-to-Shape-Manage-Young-Child-Behavior.aspx", "Expert guidance for parents"],
    difficultchild: ["American Academy of Pediatrics: handling a 'difficult' temperament (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/gradeschool/Pages/Strategies-and-Solutions-For-Handling-A-Difficult-Child.aspx", "Expert guidance for parents"],
    cries: ["American Academy of Pediatrics: responding to your baby's cries (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/crying-colic/Pages/Responding-to-Your-Babys-Cries.aspx", "Expert guidance for parents"],
    screentantrum: ["American Academy of Pediatrics: screen-time tantrums (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/Media/Pages/screen-time-and-temper-tantrums-helpful-tips-for-parents.aspx", "Expert guidance for parents"],
    childlies: ["American Academy of Pediatrics: when children lie (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/communication-discipline/Pages/When-Children-Lie.aspx", "Expert guidance for parents"],
    bullyingaap: ["American Academy of Pediatrics: bullying and what parents can do (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/at-play/Pages/Bullying-Its-Not-Ok.aspx", "Expert guidance for parents"],
    selfharmaap: ["American Academy of Pediatrics: when children and teens self-harm (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/emotional-problems/Pages/when-children-and-teens-self-harm.aspx", "Expert guidance for parents"],
    violenceexposure: ["American Academy of Pediatrics: helping children after exposure to violence (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/at-home/Pages/Crime-Violence-and-Your-Child.aspx", "Expert guidance for parents"],
    childabuse: ["American Academy of Pediatrics: child abuse and neglect (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/at-home/Pages/What-to-Know-about-Child-Abuse.aspx", "Expert guidance for parents"],
    nightmares: ["American Academy of Pediatrics: nightmares and night terrors (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/preschool/Pages/Nightmares-and-Night-Terrors.aspx", "Expert guidance for parents"],
    ptsd: ["American Academy of Pediatrics: PTSD in children and teens (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/emotional-problems/Pages/Post-Traumatic-Stress-Disorder-PTSD.aspx", "Expert guidance for parents"],
    stress: ["American Academy of Pediatrics: helping children handle stress (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/emotional-wellness/Pages/Helping-Children-Handle-Stress.aspx", "Expert guidance for parents"],
    newsevents: ["American Academy of Pediatrics: talking with kids about tragedies in the news (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/Media/Pages/talking-to-children-about-tragedies-and-other-news-events.aspx", "Expert guidance for parents"],
    teenmh: ["American Academy of Pediatrics: teen mental health warning signs (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/teen/Pages/Mental-Health-and-Teens-Watch-for-Danger-Signs.aspx", "Expert guidance for parents"],
    depressionaap: ["American Academy of Pediatrics: depression in children and teens (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/emotional-problems/Pages/childhood-depression-what-parents-can-do-to-help.aspx", "Expert guidance for parents"],
    mhtalk: ["American Academy of Pediatrics: talking about mental health with your pediatrician (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/emotional-wellness/Pages/How-to-Talk-with-Your-Child-and-Their-Pediatrician-About-Mental-Health-Concerns.aspx", "Expert guidance for parents"],
    suicideprev: ["American Academy of Pediatrics: suicide prevention, things parents can do (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/emotional-wellness/Pages/suicide-prevention-things-parents-can-do.aspx", "Expert guidance for parents"],
    talkmh: ["American Academy of Pediatrics: everyday ways to talk about mental health (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/emotional-wellness/Building-Resilience/Pages/everyday-ways-to-talk-about-mental-health-tips-for-families.aspx", "Expert guidance for parents"],
    teen5r: ["American Academy of Pediatrics: supporting teen resilience, the 5Rs (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/emotional-wellness/Building-Resilience/Pages/the-5rs-ways-to-support-your-teens-resilience-during-stressful-times.aspx", "Expert guidance for parents"],
    teenanxiety: ["American Academy of Pediatrics: anxiety in teens (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/emotional-problems/Pages/Anxiety-Disorders.aspx", "Expert guidance for parents"],
    autismteen: ["American Academy of Pediatrics: autism and mental health in teens (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/Autism/Pages/autism-and-mental-health-how-to-support-your-teen.aspx", "Expert guidance for parents"],
    readyread: ["American Academy of Pediatrics: is your child ready to read? (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/preschool/Pages/Is-Your-Child-Ready-to-Read.aspx", "Expert guidance for parents"],
    smarterbaby: ["American Academy of Pediatrics: building school readiness from babyhood (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/Pages/The-Secret-to-a-Smarter-Baby.aspx", "Expert guidance for parents"],
    readingdisorders: ["American Academy of Pediatrics: reading disorders and dyslexia (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/learning-disabilities/Pages/reading-disorders-what-parents-need-to-know.aspx", "Expert guidance for parents"],
    learningdis: ["American Academy of Pediatrics: learning disabilities and differences (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/learning-disabilities/Pages/Learning-Disabilities-What-Parents-Need-To-Know.aspx", "Expert guidance for parents"],
    lovereading: ["American Academy of Pediatrics: helping children love reading (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/gradeschool/school/Pages/10-Tips-to-Help-Your-Child-Fall-in-Love-with-Reading.aspx", "Expert guidance for parents"],
    languagedelay: ["American Academy of Pediatrics: language delays in toddlers (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/toddler/Pages/language-delay.aspx", "Expert guidance for parents"],
    bilingual: ["American Academy of Pediatrics: raising bilingual children (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/gradeschool/school/Pages/7-Myths-Facts-Bilingual-Children-Learning-Language.aspx", "Expert guidance for parents"],
    babybooks: ["American Academy of Pediatrics: sharing books with your baby (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/Pages/how-to-share-books-with-your-baby.aspx", "Expert guidance for parents"],
    babylanguage: ["American Academy of Pediatrics: baby language at 4 to 7 months (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/Pages/Language-Development-4-to-7-Months.aspx", "Expert guidance for parents"],
    milestones2: ["American Academy of Pediatrics: milestones at 2 years (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/toddler/Pages/Developmental-Milestones-2-Year-Olds.aspx", "Expert guidance for parents"],
    speechdos: ["American Academy of Pediatrics: raising speech and language concerns (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/toddler/Pages/How-to-Raise-Concerns-about-Childs-Speech-Language-Development.aspx", "Expert guidance for parents"],
    bathing: ["American Academy of Pediatrics: bathing your baby (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/bathing-skin-care/Pages/Bathing-Your-Newborn.aspx", "Expert guidance for parents"],
    umbilical: ["American Academy of Pediatrics: umbilical cord stump care (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/prenatal/delivery-beyond/Pages/your-babys-umbilical-cord-5-surprising-facts-for-new-and-expectant-parents.aspx", "Expert guidance for parents"],
    diaperrash: ["American Academy of Pediatrics: diaper rashes and treatments (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/diapers-clothing/Pages/Diaper-Rash.aspx", "Expert guidance for parents"],
    newbornweek: ["American Academy of Pediatrics: your newborn's first week (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/prenatal/delivery-beyond/Pages/Bringing-Baby-Home.aspx", "Expert guidance for parents"],
    childcaresick: ["American Academy of Pediatrics: when to keep your child home from child care (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/work-and-child-care/Pages/when-to-keep-your-child-home-from-child-care.aspx", "Expert guidance for parents"],
    schoolsick: ["American Academy of Pediatrics: when to keep your child home from school (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/gradeschool/school/Pages/When-to-Keep-Your-Child-Home-from-School.aspx", "Expert guidance for parents"],
    coldsflu: ["American Academy of Pediatrics: easing colds and flu (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/chest-lungs/Pages/caring-for-kids-with-colds-and-flu-simple-remedies-that-help.aspx", "Expert guidance for parents"],
    colds: ["American Academy of Pediatrics: colds in babies (HealthyChildren.org)", "https://www.healthychildren.org/English/tips-tools/symptom-checker/Pages/symptomviewer.aspx?symptom=Colds+%280-12+Months%29", "Expert guidance for parents"],
    medsafety: ["American Academy of Pediatrics: medication safety (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/at-home/medication-safety/Pages/Medication-Safety-Tips.aspx", "Expert guidance for parents"],
    rsv: ["American Academy of Pediatrics: RSV in babies and children (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/chest-lungs/Pages/RSV-When-Its-More-Than-Just-a-Cold.aspx", "Expert guidance for parents"],
    newbornfeeding: ["American Academy of Pediatrics: newborn feeding essentials (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/feeding-nutrition/Pages/The-First-Month-Feeding-and-Nutrition.aspx", "Expert guidance for parents"],
    howmucheat: ["American Academy of Pediatrics: how often and how much babies eat (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/feeding-nutrition/Pages/How-Often-and-How-Much-Should-Your-Baby-Eat.aspx", "Expert guidance for parents"],
    breastfreq: ["American Academy of Pediatrics: how often to breastfeed (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/breastfeeding/Pages/How-Often-to-Breastfeed.aspx", "Expert guidance for parents"],
    breastsupport: ["American Academy of Pediatrics: breastfeeding recommendations (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/breastfeeding/Pages/Where-We-Stand-Breastfeeding.aspx", "Clinical guideline"],
    bottlebasics: ["American Academy of Pediatrics: bottle feeding basics (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/feeding-nutrition/Pages/Bottle-Feeding-How-Its-Done.aspx", "Expert guidance for parents"],
    formulaamount: ["American Academy of Pediatrics: how much formula and how often (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/formula-feeding/Pages/amount-and-schedule-of-formula-feedings.aspx", "Expert guidance for parents"],
    latch: ["American Academy of Pediatrics: breastfeeding latch checklist (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/breastfeeding/Pages/A-Breastfeeding-Checklist-Are-You-Nursing-Correctly.aspx", "Expert guidance for parents"],
    heartbreak: ["American Academy of Pediatrics: helping a teen through a breakup (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/teen/dating-sex/Pages/When-To-Let-Your-Teenager-Start-Dating.aspx", "Expert guidance for parents"],
    teenpositive: ["American Academy of Pediatrics: creating positive experiences for teens (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/emotional-wellness/Building-Resilience/Pages/Creating-Positive-Experiences-for-Teens.aspx", "Expert guidance for parents"],
    checkup14: ["American Academy of Pediatrics: key issues at 14 (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/Your-Childs-Checkups/Pages/your-checkup-checklist-14-years-old.aspx", "Expert guidance for parents"],
    adulthood: ["American Academy of Pediatrics: helping teens become independent adults (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/teen/Pages/Next-Stop-Adulthood-Tips-For-Parents.aspx", "Expert guidance for parents"],
    teencommunity: ["American Academy of Pediatrics: teens and community involvement (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/Community/Pages/Helping-Teens-Connect-With-Their-Community.aspx", "Expert guidance for parents"],
    deployment: ["American Academy of Pediatrics: helping children through a parent's deployment (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/emotional-wellness/Building-Resilience/Pages/Deployment-and-Children.aspx", "Expert guidance for parents"],
    stepfamily: ["American Academy of Pediatrics: becoming a stepfamily (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/types-of-families/Pages/Becoming-a-Stepfamily.aspx", "Expert guidance for parents"],
    stepsiblings: ["American Academy of Pediatrics: stepsiblings (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/types-of-families/Pages/Stepsiblings.aspx", "Expert guidance for parents"],
    adoptiontalk: ["American Academy of Pediatrics: respectful ways to talk about adoption (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/adoption-and-foster-care/Pages/Respectful-Ways-to-Talk-about-Adoption-A-List-of-Dos-Donts.aspx", "Expert guidance for parents"],
    adoptiontell: ["American Academy of Pediatrics: when to tell your child about adoption (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/adoption-and-foster-care/Pages/When-to-Tell-Your-Child-About-Adoption.aspx", "Expert guidance for parents"],
    adoptionteen: ["American Academy of Pediatrics: talking with an adopted teen (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/adoption-and-foster-care/Pages/Talking-to-Your-Teen-About-Being-Adopted.aspx", "Expert guidance for parents"],
    divorceadjust: ["American Academy of Pediatrics: helping a child adjust to divorce (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/types-of-families/Pages/Adjusting-to-Divorce.aspx", "Expert guidance for parents"],
    repellent: ["American Academy of Pediatrics: choosing insect repellent (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/at-play/Pages/Insect-Repellents.aspx", "Expert guidance for parents"],
    backyard: ["American Academy of Pediatrics: backyard safety (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/at-home/Pages/Backyard-Safety.aspx", "Expert guidance for parents"],
    gunsafety: ["American Academy of Pediatrics: guns in the home (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/at-home/Pages/Handguns-in-the-Home.aspx", "Expert guidance for parents"],
    gunplaydate: ["American Academy of Pediatrics: asking about guns before playdates (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/at-play/Pages/Is-There-A-Gun-Where-Your-Child-Plays-Asking-Can-Save-Lives.aspx", "Expert guidance for parents"],
    concussion: ["American Academy of Pediatrics: sport-related concussions (HealthyChildren.org)", "https://www.healthychildren.org/English/news/Pages/Updated-Guidance-on-Sport-Related-Concussions.aspx", "Clinical guideline"],
    strength: ["American Academy of Pediatrics: strength training for children (HealthyChildren.org)", "https://www.healthychildren.org/English/news/Pages/Guidance-on-Resistance-Training-for-Children.aspx", "Clinical guideline"],
    burnout: ["American Academy of Pediatrics: preventing burnout in young athletes (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/injuries-emergencies/sports-injuries/Pages/Too-Much-Too-Soon-Overtraining.aspx", "Expert guidance for parents"],
    activity: ["American Academy of Pediatrics: how much physical activity children need (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/fitness/Pages/Making-Fitness-a-Way-of-Life.aspx", "Clinical guideline"],
    activitydis: ["American Academy of Pediatrics: physical activity for children with disabilities (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/fitness/Pages/Physical-Activity-for-Children-with-Disabilities-AAP-Policy-Explained.aspx", "Expert guidance for parents"],
    imaginaryfriend: ["American Academy of Pediatrics: imaginary friends (HealthyChildren.org)", "https://www.healthychildren.org/English/tips-tools/ask-the-pediatrician/Pages/invisible-friend-should-i-be-concerned.aspx", "Expert guidance for parents"],
    pacifier: ["American Academy of Pediatrics: pacifiers and thumb sucking (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/crying-colic/Pages/Pacifiers-and-Thumb-Sucking.aspx", "Expert guidance for parents"],
    lovey: ["American Academy of Pediatrics: security blankets and loveys (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/Pages/Transitional-Objects.aspx", "Expert guidance for parents"],
    anxietyhome: ["American Academy of Pediatrics: helping your child manage anxiety (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/Pages/help-your-child-manage-fears-and-anxieties.aspx", "Expert guidance for parents"],
    childcaredrop: ["American Academy of Pediatrics: easier child care drop-offs (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/work-and-child-care/Pages/making-baby-drop-off-at-child-care-easier.aspx", "Expert guidance for parents"],
    divorcesleep: ["American Academy of Pediatrics: sleep problems after separation or divorce (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/sleep/Pages/Sleep-Problems-After-Separation-or-Divorce.aspx", "Expert guidance for parents"],
    childcarecenter: ["American Academy of Pediatrics: choosing a child care center (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/work-and-child-care/Pages/choosing-a-child-care-center.aspx", "Expert guidance for parents"],
    childcarequality: ["American Academy of Pediatrics: quality in early child care (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/work-and-child-care/Pages/why-quality-matters-in-early-child-care-aap-policy-explained.aspx", "Clinical guideline"],
    apptips: ["American Academy of Pediatrics: making the most of health appointments (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/health-management/Pages/making-the-most-of-your-childs-health-appointments-parent-tips.aspx", "Expert guidance for parents"],
    choosepediatrician: ["American Academy of Pediatrics: how to choose a pediatrician (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/health-management/Pages/How-To-Choose-A-Pediatrician.aspx", "Expert guidance for parents"],
    vitd: ["American Academy of Pediatrics: the first-week checkup (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/Your-Childs-Checkups/Pages/Your-Checkup-Checklist-Newborn-Visit-2-to-5-days-old.aspx", "Expert guidance for parents"],
    cptreat: ["CDC: treatment and early intervention for cerebral palsy", "https://www.cdc.gov/cerebral-palsy/treatment/index.html", "Expert guidance for parents"],
    cpabout: ["CDC: about cerebral palsy", "https://www.cdc.gov/cerebral-palsy/about/index.html", "Expert guidance for parents"],
    whyactearly: ["CDC: why act early on developmental concerns", "https://www.cdc.gov/act-early/families/why-act-early.html", "Expert guidance for parents"],
    ocr504: ["U.S. Department of Education: Section 504 questions and answers", "https://www2.ed.gov/about/offices/list/ocr/504faq.html", "Expert guidance for parents"],
    adhd504: ["U.S. Department of Education: know your rights, students with ADHD", "https://www.ed.gov/sites/ed/files/about/offices/list/ocr/docs/dcl-know-rights-201607-504.pdf", "Expert guidance for parents"],
    nonmedical: ["American Academy of Pediatrics: support for families of children with special health needs (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/health-management/Pages/For-Children-and-Youth-with-Special-Health-Needs-Non-Medical-Needs-Matter-Too.aspx", "Expert guidance for parents"],
    carecoord: ["American Academy of Pediatrics: coordinating care for a child with disabilities (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/health-management/Pages/coordinating-care-for-a-child-with-disabilities-parent-tips.aspx", "Expert guidance for parents"],
    homehealth: ["American Academy of Pediatrics: pediatric home health care (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/health-management/Pages/pediatric-home-health-care-understanding-services-and-support.aspx", "Expert guidance for parents"],
    chronicillness: ["American Academy of Pediatrics: living with a chronic illness or disability (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/chronic/Pages/coping-with-chronic-illness.aspx", "Expert guidance for parents"],
    siblingsdisability: ["American Academy of Pediatrics: siblings of children with chronic illness or disability (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/chronic/pages/Siblings-of-Children-with-Chronic-Ilnesses.aspx", "Expert guidance for parents"],
    medicalhome: ["American Academy of Pediatrics: the medical home (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/health-management/Pages/default.aspx", "Expert guidance for parents"],
    epilepsy: ["American Academy of Pediatrics: supporting a child with epilepsy (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/seizures/Pages/How-to-Support-a-Child-with-Epilepsy-Information-for-Parents.aspx", "Expert guidance for parents"],
    schoolcrisis: ["American Academy of Pediatrics: school safety and drills (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/all-around/Pages/actions-schools-are-taking-to-make-themselves-safer.aspx", "Expert guidance for parents"],
    activityenc: ["American Academy of Pediatrics: encouraging children to be active (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/fitness/Pages/Encouraging-Your-Child-to-be-Physically-Active.aspx", "Expert guidance for parents"],
    socialmediamh: ["American Academy of Pediatrics: social media and mental health (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/Media/Pages/social-media-and-your-childs-mental-health-what-research-says.aspx", "Expert guidance for parents"],
    firstphone: ["American Academy of Pediatrics: is your child ready for a first phone? (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/Media/Pages/cell-phones-whats-the-right-age-to-start.aspx", "Expert guidance for parents"],
    digitalthrive: ["American Academy of Pediatrics: helping kids thrive in a digital world (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/Media/Pages/helping-kids-thrive-in-a-digital-world-AAP-policy-explained.aspx", "Clinical guideline"],
    techtips: ["American Academy of Pediatrics: tips for parents in the digital age (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/Media/Pages/Tips-for-Parents-Digital-Age.aspx", "Expert guidance for parents"],
    socialdesign: ["American Academy of Pediatrics: how social media design affects teens (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/Media/Pages/social-media-design-4-things-parents-should-know.aspx", "Expert guidance for parents"],
    onlinepredators: ["American Academy of Pediatrics: protecting teens from online predators (HealthyChildren.org)", "https://www.healthychildren.org/English/tips-tools/ask-the-pediatrician/Pages/what-do-teens-need-to-know-about-online-predators-and-sextortion-scammers.aspx", "Expert guidance for parents"],
    challenges: ["American Academy of Pediatrics: dangerous online challenges (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/Media/Pages/Dangerous-Internet-Challenges.aspx", "Expert guidance for parents"],
    overwhelmed: ["American Academy of Pediatrics: when parenting feels overwhelming (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/Pages/Feeling-Overwhelmed-with-Parenting-Demands.aspx", "Expert guidance for parents"],
    stresstimes: ["American Academy of Pediatrics: caring for your family in stressful times (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/emotional-wellness/Building-Resilience/Pages/When-Things-Arent-Perfect-Caring-for-Yourself-Your-Children.aspx", "Expert guidance for parents"],
    selfcaremom: ["American Academy of Pediatrics: taking care of yourself as a parent (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/Pages/How-Taking-Care-of-Yourself-Makes-you-a-Better-Mom.aspx", "Expert guidance for parents"],
    singleparent: ["American Academy of Pediatrics: single parenting (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/family-dynamics/types-of-families/Pages/Stresses-of-Single-Parenting.aspx", "Expert guidance for parents"],
    newparent: ["American Academy of Pediatrics: coping with the challenges of a new baby (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/Pages/Challenges-of-Being-a-New-Mom.aspx", "Expert guidance for parents"],
    encopresis: ["American Academy of Pediatrics: encopresis (fecal soiling) (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/emotional-problems/Pages/Soiling-Encopresis.aspx", "Expert guidance for parents"],
    daytimewetting: ["American Academy of Pediatrics: daytime wetting (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/genitourinary-tract/Pages/Daytime-Accidents-Bladder-Control-Problems-Voiding-Dysfunction-.aspx", "Expert guidance for parents"],
    accidents: ["American Academy of Pediatrics: accidents during toilet training (HealthyChildren.org)", "https://www.healthychildren.org/English/tips-tools/ask-the-pediatrician/Pages/Are-accidents-normal-or-the-sign-of-a-problem.aspx", "Expert guidance for parents"],
    enuresisteen: ["American Academy of Pediatrics: bedwetting in older children and teens (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/genitourinary-tract/Pages/Nocturnal-Enuresis-in-Teens.aspx", "Expert guidance for parents"],
    dbped: ["American Academy of Pediatrics: developmental-behavioral pediatricians (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/health-management/pediatric-specialists/pages/What-is-a-Developmental-Behavioral-Pediatrician.aspx", "Expert guidance for parents"],
    babyfoodavoid: ["American Academy of Pediatrics: foods to avoid for babies (HealthyChildren.org)", "https://www.healthychildren.org/English/tips-tools/Symptom-Checker/IFrame/Pages/symptomviewer.aspx?symptom=Solid+Foods+%28Baby+Foods%29", "Expert guidance for parents"],
    supplements: ["American Academy of Pediatrics: do kids need vitamins or supplements? (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/nutrition/Pages/Do-Kids-Really-Need-Vitamins-or-Supplements-to-Stay-Healthy-and-Boost-Immunity.aspx", "Expert guidance for parents"],
    milkonly: ["American Academy of Pediatrics: when a toddler only wants milk (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/toddler/nutrition/Pages/your-toddler-only-wants-milk-how-to-ease-milk-dependency-and-encourage-a-healthy-diet.aspx", "Expert guidance for parents"],
    milkalternatives: ["American Academy of Pediatrics: introducing dairy and milk alternatives (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/nutrition/Pages/milk-allergy-foods-and-ingredients-to-avoid.aspx", "Expert guidance for parents"],
    toddlerfood: ["American Academy of Pediatrics: toddler food and feeding (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/growing-healthy/Pages/toddler-food-and-feeding.aspx", "Expert guidance for parents"],
    feeding2yo: ["American Academy of Pediatrics: feeding your 2-year-old (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/toddler/nutrition/Pages/feeding-and-nutrition-your-two-year-old.aspx", "Expert guidance for parents"],
    weightteasing: ["American Academy of Pediatrics: weight-based teasing and bullying (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/obesity/Pages/Teasing-and-Bullying.aspx", "Expert guidance for parents"],
    weighttalk: ["American Academy of Pediatrics: preventing and identifying eating disorders (HealthyChildren.org)", "https://www.healthychildren.org/English/news/Pages/Identifying-and-Treating-Eating-Disorders.aspx", "Clinical guideline"],
    obesitycomplex: ["American Academy of Pediatrics: childhood obesity as a complex disease (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/obesity/Pages/childhood-obesity-a-complex-disease.aspx", "Expert guidance for parents"],
    bodyimagesocial: ["American Academy of Pediatrics: social media and body image (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/Media/Pages/social-media-body-image-and-self-esteem-whats-the-connection.aspx", "Expert guidance for parents"],
    holidaybody: ["American Academy of Pediatrics: body concerns at family gatherings (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/emotional-problems/Pages/helping-kids-with-eating-disorders-and-other-food-concerns-navigate-holiday-gatherings.aspx", "Expert guidance for parents"],
    friendsupport: ["American Academy of Pediatrics: supporting your child's friendships (HealthyChildren.org)", "https://www.healthychildren.org/English/family-life/power-of-play/Pages/what-parents-can-do-to-support-friendships.aspx", "Expert guidance for parents"],
    preschoolsocial: ["American Academy of Pediatrics: social development in preschoolers (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/preschool/Pages/Social-Development-in-Preschoolers.aspx", "Expert guidance for parents"],
    shyness: ["American Academy of Pediatrics: shyness in children (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/gradeschool/Pages/Shyness-in-Children.aspx", "Expert guidance for parents"],
    shyhelp: ["American Academy of Pediatrics: helping a very shy child (HealthyChildren.org)", "https://www.healthychildren.org/English/tips-tools/ask-the-pediatrician/Pages/My-daughter-is-extremely-shy-and-anxious-around-strangers.aspx", "Expert guidance for parents"],
    hsfriends: ["American Academy of Pediatrics: when a teen has no friends (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/teen/school/Pages/Making-Friends-in-High-School.aspx", "Expert guidance for parents"],
    buildingblocks: ["American Academy of Pediatrics: building blocks of emotional development (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/emotional-wellness/Building-Resilience/Pages/healthy-mental-and-emotional-development-in-children-key-building-blocks.aspx", "Expert guidance for parents"],
    selfesteem: ["American Academy of Pediatrics: signs of low self-esteem (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/gradeschool/Pages/Signs-of-Low-Self-Esteem.aspx", "Expert guidance for parents"],
    temperament: ["American Academy of Pediatrics: understanding temperament (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/gradeschool/Pages/How-to-Understand-Your-Childs-Temperament.aspx", "Expert guidance for parents"],
    sportsmental: ["American Academy of Pediatrics: mental skills for young athletes (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/sports/Pages/Mental-Skills-Needed-for-Sports.aspx", "Expert guidance for parents"]
  };;;
  var TOPIC_REFS = {
    disability: ["dd", "iep", "ndss", "hearing", "actearly"],
    sleep: ["aasm", "safesleep", "melatonin"],
    behavior: ["gottman", "abct", "discipline", "tantrum"],
    emotions: ["gottman", "naming", "bigemo", "space"],
    adhd: ["adhd", "abct", "dweck"],
    autism: ["autism", "ndbi", "actearly"],
    development: ["actearly", "serve", "cdctips"],
    feeding: ["picky", "cdctips"],
    toileting: ["potty"],
    screens: ["media", "aasm"],
    school: ["dweck", "adhd", "bully"],
    safety: ["safesleep", "fever", "discipline"],
    health: ["fever", "actearly"],
    teens: ["media", "space", "bully"],
    social: ["bully", "abct", "gottman"],
    family_changes: ["gottman", "bigemo", "discipline"]
  };

  var catsEl = document.getElementById("library-cats");
  var searchEl = document.getElementById("library-q");
  var ageEl = document.getElementById("library-age");
  var countEl = document.getElementById("library-count");
  var listEl = document.getElementById("library-list");
  var moreEl = document.getElementById("library-more");
  var loadingEl = document.getElementById("library-loading");

  var QA = [];
  var topic = "";
  var shown = 5;

  AGES.forEach(function (a) {
    var o = document.createElement("option");
    o.value = a[0];
    o.textContent = a[1];
    ageEl.appendChild(o);
  });

  function link(href, text) {
    var a = document.createElement("a");
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = text;
    return a;
  }

  function renderCats() {
    var counts = {};
    QA.forEach(function (o) { counts[o.topic] = (counts[o.topic] || 0) + 1; });
    catsEl.textContent = "";
    [["", "All topics", QA.length]]
      .concat(TOPICS.filter(function (t) { return counts[t[0]]; }).map(function (t) { return [t[0], t[1], counts[t[0]]]; }))
      .forEach(function (t) {
        var b = document.createElement("button");
        b.type = "button";
        b.setAttribute("aria-pressed", topic === t[0] ? "true" : "false");
        b.appendChild(document.createTextNode(t[1]));
        var n = document.createElement("span");
        n.textContent = "(" + t[2] + ")";
        b.appendChild(n);
        b.addEventListener("click", function () {
          topic = t[0];
          shown = 5;
          renderCats();
          renderList();
        });
        catsEl.appendChild(b);
      });
  }

  function renderList() {
    var words = (searchEl.value || "").toLowerCase().split(/\s+/).filter(Boolean);
    var age = ageEl.value;
    var hits = QA.filter(function (o) {
      if (age && o.age !== age) return false;
      if (topic && o.topic !== topic) return false;
      var hay = (o.q + " " + o.topic + " " + o.a).toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) !== -1; });
    });
    countEl.textContent = hits.length + (hits.length === 1 ? " question" : " questions");
    listEl.textContent = "";
    hits.slice(0, shown).forEach(function (o) {
      var d = document.createElement("details");
      d.className = "library-item";
      var sm = document.createElement("summary");
      var tag = document.createElement("span");
      tag.className = "library-tag";
      tag.textContent = AGE_LABEL[o.age] || "Any age";
      sm.appendChild(tag);
      sm.appendChild(document.createTextNode(o.q));
      d.appendChild(sm);
      d.addEventListener("toggle", function () {
        if (!d.open || d.getAttribute("data-done")) return;
        d.setAttribute("data-done", "1");
        var box = document.createElement("div");
        box.className = "library-answer";
        var body = document.createElement("div");
        body.innerHTML = renderMarkdown(o.a);
        box.appendChild(body);
        // Per-answer references (scripts/assign-library-refs.js): only ones
        // about what this question asks, never the whole topic's list.
        // Answers rewritten from the sources carry their own source list.
        var own = Array.isArray(o.refList) ? o.refList.filter(function (r) { return r && /^https:\/\//.test(r[1]); }) : [];
        var refs = own.length ? own.map(function (r, i) { return "__own" + i; }) : (o.refs || TOPIC_REFS[o.topic] || []).filter(function (k) { return REFS[k]; });
        own.forEach(function (r, i) { REFS["__own" + i] = r; });
        if (refs.length) {
          var h = document.createElement("p");
          h.className = "library-src";
          var b = document.createElement("strong");
          b.textContent = own.length ? "This answer is based on these sources" : "Research and expert guidance behind answers on this topic";
          h.appendChild(b);
          var ul = document.createElement("ul");
          ul.className = "library-src";
          refs.forEach(function (k) {
            var li = document.createElement("li");
            li.appendChild(link(REFS[k][1], REFS[k][0]));
            if (REFS[k][2]) {
              var lv = document.createElement("span");
              lv.className = "study-level";
              lv.textContent = " \u00B7 " + REFS[k][2];
              li.appendChild(lv);
            }
            ul.appendChild(li);
          });
          box.appendChild(h);
          box.appendChild(ul);
        }
        if (o.src && /^https:\/\//.test(o.src)) {
          var p = document.createElement("p");
          p.className = "library-src";
          p.appendChild(link(o.src, o.kind === "common" ? "Guidance this answer is based on" : "Where this question was asked"));
          box.appendChild(p);
        }
        var upd = document.createElement("p");
        upd.className = "library-updated";
        upd.textContent = "Last updated: " + LIBRARY_UPDATED + (o.reviewed ? (o.reviewedBy ? " · Reviewed by " + o.reviewedBy : "") : " · Not yet reviewed by a doctor");
        box.appendChild(upd);
        box.appendChild(feedbackRow("library", o.id));
        box.appendChild(shareButton(o.q, o.a, location.origin + "/?q=" + encodeURIComponent(o.id) + "#library"));
        d.appendChild(box);
      });
      listEl.appendChild(d);
    });
    moreEl.hidden = hits.length <= shown;
  }

  searchEl.addEventListener("input", function () { shown = 5; renderList(); });
  ageEl.addEventListener("change", function () { shown = 5; renderList(); });
  moreEl.addEventListener("click", function () { shown += 5; renderList(); });

  var loaded = false;
  function load() {
    if (loaded) return;
    loaded = true;
    fetch("/question-library.json")
      .then(function (res) { return res.json(); })
      .then(function (data) {
        QA = Array.isArray(data) ? data : [];
        loadingEl.hidden = true;
        renderCats();
        var wantAge = new URLSearchParams(location.search).get("age");
        if (wantAge && [].some.call(ageEl.options, function (o) { return o.value === wantAge; })) ageEl.value = wantAge;
        var shared = new URLSearchParams(location.search).get("q");
        var hit = shared && QA.filter(function (o) { return o.id === shared; })[0];
        if (hit) searchEl.value = hit.q;
        renderList();
        if (hit) {
          var first = listEl.querySelector("details");
          if (first) { first.open = true; first.dispatchEvent(new Event("toggle")); first.scrollIntoView({ block: "start" }); }
        }
      })
      .catch(function () {
        loadingEl.textContent = "The questions couldn't load. Please refresh the page.";
      });
  }

  if (new URLSearchParams(location.search).get("q") || new URLSearchParams(location.search).get("age") || location.pathname.indexOf("/library") === 0) load();
  // Load when the section (or a link to it) is about to be seen.
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) {
        io.disconnect();
        load();
      }
    }, { rootMargin: "800px 0px" });
    io.observe(librarySection);
  } else {
    load();
  }
  if (location.hash === "#library") load();
})();
