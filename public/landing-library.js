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
  function shareButton(title, text, url) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "share-btn";
    b.textContent = "\u2934\uFE0F Share this answer";
    b.addEventListener("click", function () {
      var short = String(text || "").replace(/[*_#>`]/g, "").replace(/\s+/g, " ").trim();
      if (short.length > 280) short = short.slice(0, 277).replace(/\s+\S*$/, "") + "…";
      var msg = title + "\n\n" + short + "\n\nRead more and ask your own question (free):";
      if (navigator.share) {
        navigator.share({ title: "Parents with Love", text: msg, url: url }).catch(function () {});
        return;
      }
      var all = msg + " " + url;
      var done = function () { b.textContent = "\u2705 Copied! Paste it to share"; setTimeout(function () { b.textContent = "\u2934\uFE0F Share this answer"; }, 2500); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(all).then(done, function () { window.prompt("Copy this to share:", all); });
      else window.prompt("Copy this to share:", all);
    });
    return b;
  }

  function feedbackRow(kind, ref) {
    var row = document.createElement("div");
    row.className = "answer-fb";
    var q = document.createElement("span");
    q.textContent = editableText("fb-question", "Did this help?");
    row.appendChild(q);
    [[true, "\uD83D\uDC4D", "Yes, this helped"], [false, "\uD83D\uDC4E", "No, this didn't help"]].forEach(function (o) {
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
        t.textContent = editableText("fb-thanks", "Thank you! This helps us improve the answers.");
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
      bot.innerHTML = renderMarkdown(data.reply);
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
        ? "\uD83D\uDCDA This answer is based on guidance from: "
        : "\uD83D\uDCDA This answer is based on general child-development research. "));
      uniq.forEach(function (s, i) {
        if (i) p.appendChild(document.createTextNode(", "));
        var a = document.createElement("a");
        a.href = s.url; a.target = "_blank"; a.rel = "noopener";
        a.textContent = s.org;
        p.appendChild(a);
      });
      if (uniq.length) p.appendChild(document.createTextNode(". "));
      var all = document.createElement("a");
      all.href = "/sources.html"; all.target = "_blank"; all.rel = "noopener";
      all.textContent = "See all our sources";
      p.appendChild(all);
      bot.appendChild(p);
      var studies = (data.studies || []).filter(function (st) { return st && st.title && /^https:\/\//.test(st.url || ""); });
      if (studies.length) {
        var sp = document.createElement("div");
        sp.className = "try-sources try-studies";
        var lab = document.createElement("strong");
        lab.textContent = "\uD83D\uDD2C Research behind this kind of advice:";
        sp.appendChild(lab);
        var ul = document.createElement("ul");
        studies.forEach(function (st) {
          var li = document.createElement("li");
          var a = document.createElement("a");
          a.href = st.url; a.target = "_blank"; a.rel = "noopener";
          a.textContent = st.title;
          li.appendChild(a);
          ul.appendChild(li);
        });
        sp.appendChild(ul);
        bot.appendChild(sp);
      }
      bot.appendChild(feedbackRow("chat", null));
      bot.appendChild(shareButton("A parenting question: " + text, data.reply, location.origin + "/"));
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
        c.turns.push({ q: text, data: { reply: data.reply, sources: data.sources || [], studies: data.studies || [] } });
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
      me.textContent = text;
      tryLog.appendChild(me);

      var bot = document.createElement("div");
      bot.className = "try-msg from-app is-thinking";
      bot.textContent = "Thinking…";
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
                "Sorry, we couldn't answer that right now. Please try again in a little while.";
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
            tryFeedback.textContent = "Something went wrong. Please try again.";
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
    selfharm: ["American Academy of Child and Adolescent Psychiatry: self-injury in teens", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/Self-Injury-In-Adolescents-073.aspx"],
    crisis988: ["988 Suicide & Crisis Lifeline: call or text 988", "https://988lifeline.org/"],
    postpartum: ["American Academy of Pediatrics: depression during and after pregnancy (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/prenatal/delivery-beyond/Pages/Understanding-Motherhood-and-Mood-Baby-Blues-and-Beyond.aspx"],
    vaccines: ["American Academy of Pediatrics: vaccine safety, examine the evidence (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/immunizations/Pages/Vaccine-Studies-Examine-the-Evidence.aspx"],
    colic: ["American Academy of Pediatrics: colic relief tips (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/crying-colic/Pages/Colic.aspx"],
    solids: ["American Academy of Pediatrics: starting solid foods (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/feeding-nutrition/Pages/Starting-Solid-Foods.aspx"],
    foodallergy: ["American Academy of Pediatrics: food allergies in children (HealthyChildren.org)", "https://www.healthychildren.org/English/healthy-living/nutrition/Pages/Food-Allergies-in-Children.aspx"],
    choking: ["American Academy of Pediatrics: choking prevention (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/injuries-emergencies/Pages/Choking-Prevention.aspx"],
    poison: ["Poison Control (National Capital Poison Center): 1-800-222-1222", "https://www.poison.org/"],
    teendriving: ["CDC: teen drivers", "https://www.cdc.gov/teen-drivers/about/index.html"],
    substance: ["American Academy of Child and Adolescent Psychiatry: teens, alcohol and other drugs", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/Teens-Alcohol-and-Other-Drugs-003.aspx"],
    downsyndrome: ["American Academy of Pediatrics (2022): care of children with Down syndrome", "https://www.healthychildren.org/English/news/Pages/aap-updates-recommendations-for-care-of-children-with-down-syndrome.aspx"],
    cdcdown: ["CDC: about Down syndrome", "https://www.cdc.gov/birth-defects/about/down-syndrome.html"],
    evalrights: ["Understood.org: your child's evaluation rights (IDEA)", "https://www.understood.org/en/articles/evaluation-rights-what-you-need-to-know"],
    earlystart: ["California DDS: Early Start early intervention (birth to 3)", "https://www.dds.ca.gov/services/early-start/"],
    ssikids: ["Social Security: SSI for children with disabilities", "https://www.ssa.gov/faqs/en/questions/KA-10055.html"],
    aasm: ["American Academy of Sleep Medicine: sleep hours by age (Paruthi et al., 2016)", "https://jcsm.aasm.org/doi/10.5664/jcsm.5866"],
    mindell: ["Mindell et al. (2006): behavioral treatment of bedtime problems and night waking", "https://pubmed.ncbi.nlm.nih.gov/17068979/"],
    safesleep: ["AAP (2022): safe sleep recommendations", "https://pubmed.ncbi.nlm.nih.gov/35726558/"],
    melatonin: ["American Academy of Sleep Medicine: melatonin in children", "https://aasm.org/advocacy/position-statements/melatonin-use-in-children-and-adolescents-health-advisory/"],
    gottman: ["Emotion coaching, based on John Gottman's research (Greater Good Science Center)", "https://greatergood.berkeley.edu/article/item/emotion_coaching_one_of_the_most_important_parenting_practices_in_the_histo"],
    bigemo: ["American Academy of Pediatrics: helping children with big emotions", "https://www.aap.org/en/patient-care/media-and-children/center-of-excellence-on-social-media-and-youth-mental-health/qa-portal/qa-portal-library/qa-portal-library-questions/handling-big-emotions"],
    naming: ["Lieberman et al. (2007): putting feelings into words", "https://www.psychologicalscience.org/journals/psychological-science/j.1467-9280.2007.01916.x/"],
    abct: ["Evidence-based parenting programs: PCIT, Triple P, Incredible Years (ABCT)", "https://www.abct.org/fact-sheets/parenting-programs/"],
    discipline: ["AAP (2018): effective discipline to raise healthy children", "https://pubmed.ncbi.nlm.nih.gov/30397164/"],
    tantrum: ["American Academy of Child and Adolescent Psychiatry: temper tantrums", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/Temper_Tantrums.aspx"],
    adhd: ["AAP (2019): clinical practice guideline for ADHD", "https://pubmed.ncbi.nlm.nih.gov/31570648/"],
    autism: ["CDC: about autism spectrum disorder", "https://www.cdc.gov/autism/about/index.html"],
    ndbi: ["Schreibman et al. (2015): play-based, child-led support for autistic children", "https://pubmed.ncbi.nlm.nih.gov/25737021/"],
    actearly: ["CDC: Learn the Signs. Act Early.", "https://cdc.gov/act-early/families/concerned.html"],
    serve: ["Harvard Center on the Developing Child: serve and return", "https://developingchild.harvard.edu/resources/5-steps-for-brain-building-serve-and-return"],
    cdctips: ["CDC: positive parenting tips", "https://www.cdc.gov/child-development/positive-parenting-tips/preschooler-3-5-years.html"],
    picky: ["American Academy of Pediatrics: picky eaters", "https://www.healthychildren.org/English/ages-stages/toddler/nutrition/Pages/Picky-Eaters.aspx"],
    potty: ["American Academy of Pediatrics: the right age to toilet train", "https://www.healthychildren.org/English/ages-stages/toddler/toilet-training/Pages/The-Right-Age-to-Toilet-Train.aspx"],
    media: ["American Academy of Pediatrics: digital media guidance (2026)", "https://www.aap.org/en/news-room/news-releases/aap/2026/american-academy-of-pediatrics-calls-for-creating-a-child-friendly-digital-world/"],
    space: ["NIH: supportive parenting for anxious children (SPACE)", "https://www.nih.gov/news-events/nih-research-matters/supportive-parenting-can-reduce-childs-anxiety"],
    dweck: ["Mueller & Dweck (1998): praise for effort", "https://www.columbia.edu/cu/psychology/courses/3615/Readings/Mueller_Dweck.pdf"],
    fever: ["American Academy of Pediatrics: when to call the pediatrician for fever", "https://www.healthychildren.org/English/health-issues/conditions/fever/Pages/When-to-Call-the-Pediatrician.aspx"],
    dd: ["American Academy of Pediatrics: developmental disabilities (HealthyChildren.org)", "https://www.healthychildren.org/English/health-issues/conditions/developmental-disabilities/Pages/default.aspx"],
    ndss: ["National Down Syndrome Society: resources for families", "https://ndss.org/resources"],
    iep: ["Center for Parent Information and Resources: IEP overview", "https://www.parentcenterhub.org/iep-overview/"],
    hearing: ["CDC: hearing loss in children", "https://www.cdc.gov/hearing-loss-children/about/index.html"],
    bully: ["StopBullying.gov (U.S. Department of Health and Human Services)", "https://www.stopbullying.gov/"],
    bedwetting: ["American Academy of Pediatrics: bedwetting (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/toddler/toilet-training/Pages/Bedwetting.aspx"],
    separation: ["American Academy of Pediatrics: easing separation anxiety (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/toddler/Pages/Soothing-Your-Childs-Separation-Anxiety.aspx"],
    divorce: ["American Academy of Child and Adolescent Psychiatry: children and divorce", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/Children-and-Divorce-001.aspx"],
    grief: ["American Academy of Child and Adolescent Psychiatry: grief and children", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/Children-And-Grief-008.aspx"],
    lying: ["American Academy of Child and Adolescent Psychiatry: lying and children", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/Children-And-Lying-044.aspx"],
    depression: ["American Academy of Child and Adolescent Psychiatry: depression in children and teens", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/The-Depressed-Child-004.aspx"],
    stuttering: ["American Speech-Language-Hearing Association: stuttering", "https://www.asha.org/public/speech/disorders/stuttering/"],
    vaping: ["CDC: protecting youth from the harms of vaping", "https://www.cdc.gov/tobacco/e-cigarettes/protecting-youth.html"],
    carseat: ["American Academy of Pediatrics: car seats (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/on-the-go/Pages/Car-Safety-Seats-Information-for-Families.aspx"],
    water: ["American Academy of Pediatrics: drowning prevention for toddlers (HealthyChildren.org)", "https://www.healthychildren.org/English/safety-prevention/at-play/Pages/Water-Safety-And-Young-Children.aspx"],
    anxiety: ["American Academy of Child and Adolescent Psychiatry: anxiety and children", "https://www.aacap.org/AACAP/Families_and_Youth/Facts_for_Families/FFF-Guide/The-Anxious-Child-047.aspx"],
    formula: ["CDC: preparing and storing infant formula", "https://www.cdc.gov/infant-toddler-nutrition/formula-feeding/preparation-and-storage.html"],
    teeth: ["American Academy of Pediatrics: baby's first tooth (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/baby/teething-tooth-care/Pages/Babys-First-Tooth-Facts-Parents-Should-Know.aspx"],
    talkthey: ["SAMHSA: talking with kids about alcohol and drugs", "https://www.samhsa.gov/substance-use/prevention/talk-they-hear-you"],
    newbaby: ["American Academy of Pediatrics: preparing an older child for a new baby (HealthyChildren.org)", "https://www.healthychildren.org/English/ages-stages/prenatal/Pages/Preparing-Your-Family-for-a-New-Baby.aspx"]
  };
  var TOPIC_REFS = {
    disability: ["dd", "iep", "ndss", "hearing", "actearly"],
    sleep: ["aasm", "mindell", "safesleep", "melatonin"],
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
        var refs = (o.refs || TOPIC_REFS[o.topic] || []).filter(function (k) { return REFS[k]; });
        if (refs.length) {
          var h = document.createElement("p");
          h.className = "library-src";
          var b = document.createElement("strong");
          b.textContent = "Research and expert guidance behind answers on this topic";
          h.appendChild(b);
          var ul = document.createElement("ul");
          ul.className = "library-src";
          refs.forEach(function (k) {
            var li = document.createElement("li");
            li.appendChild(link(REFS[k][1], REFS[k][0]));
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
        upd.textContent = "Last updated: " + LIBRARY_UPDATED + (o.reviewed ? "" : " · Not yet reviewed by a doctor");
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
