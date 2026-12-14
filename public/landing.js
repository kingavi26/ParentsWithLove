(function () {
  "use strict";

  // ---------------- hero video ----------------
  // The hero banner is a short looping video (see the `poster` attribute for
  // the static-image fallback). Autoplay is started from JS, not the HTML
  // `autoplay` attribute, so a visitor with prefers-reduced-motion set never
  // sees it start playing even for a frame — they just get the poster image.
  var heroVideo = document.getElementById("hero-video");
  if (heroVideo) {
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduceMotion) {
      var playPromise = heroVideo.play();
      if (playPromise && playPromise.catch) {
        playPromise.catch(function () {
          /* Autoplay blocked by the browser — the poster image still shows. */
        });
      }
    }
  }

  // ---------------- signup forms ----------------
  // Two forms on the page (hero + bottom CTA) share this same handler.

  function wireSignupForm(form) {
    if (!form) return;
    var input = form.querySelector('input[type="email"]');
    var btn = form.querySelector(".signup-btn");
    var feedback = form.parentElement.querySelector(".signup-feedback");

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = (input.value || "").trim();
      if (!email) return;

      btn.disabled = true;
      var originalLabel = btn.textContent;
      btn.textContent = "Joining…";
      if (feedback) {
        feedback.textContent = "";
        feedback.className = "signup-feedback";
      }

      fetch("/api/beta-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email })
      })
        .then(function (res) {
          return res.json().then(function (data) {
            return { ok: res.ok, data: data };
          });
        })
        .then(function (result) {
          btn.disabled = false;
          btn.textContent = originalLabel;

          if (!result.ok) {
            if (feedback) {
              feedback.textContent = (result.data && result.data.error) || "Something went wrong. Please try again.";
              feedback.className = "signup-feedback is-error";
            }
            return;
          }

          form.reset();
          if (feedback) {
            feedback.textContent = result.data.alreadyOnList
              ? "You're already on the list — we'll email you when beta access opens."
              : "You're on the list! We'll email you when beta access opens.";
            feedback.className = "signup-feedback is-success";
          }
        })
        .catch(function () {
          btn.disabled = false;
          btn.textContent = originalLabel;
          if (feedback) {
            feedback.textContent = "Something went wrong. Please try again.";
            feedback.className = "signup-feedback is-error";
          }
        });
    });
  }

  document.querySelectorAll(".signup-form").forEach(wireSignupForm);

  // ---------------- "Other" card: free-text issue submission ----------------

  var otherIssueForm = document.getElementById("other-issue-form");
  if (otherIssueForm) {
    var otherIssueTextarea = document.getElementById("other-issue-text");
    var otherIssueBtn = otherIssueForm.querySelector(".other-issue-btn");
    var otherIssueFeedback = otherIssueForm.parentElement.querySelector(".other-issue-feedback");
    var otherIssueResult = document.getElementById("other-issue-result");

    otherIssueForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = (otherIssueTextarea.value || "").trim();
      if (!text) return;

      otherIssueBtn.disabled = true;
      var originalLabel = otherIssueBtn.textContent;
      otherIssueBtn.textContent = "Asking…";
      if (otherIssueFeedback) {
        otherIssueFeedback.textContent = "";
        otherIssueFeedback.className = "other-issue-feedback";
      }

      fetch("/api/other-issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text, lang: window.PWLi18n ? window.PWLi18n.lang : "en" })
      })
        .then(function (res) {
          return res.json().then(function (data) {
            return { ok: res.ok, data: data };
          });
        })
        .then(function (result) {
          otherIssueBtn.disabled = false;
          otherIssueBtn.textContent = originalLabel;

          if (!result.ok) {
            if (otherIssueFeedback) {
              otherIssueFeedback.textContent = (result.data && result.data.error) || "Something went wrong. Please try again.";
              otherIssueFeedback.className = "other-issue-feedback is-error";
            }
            return;
          }

          if (otherIssueResult && result.data && result.data.reply) {
            var questionBubble = document.createElement("div");
            questionBubble.className = "chat-bubble from-parent";
            questionBubble.setAttribute("data-i18n-skip", "");
            questionBubble.textContent = text;

            var replyBubble = document.createElement("div");
            replyBubble.className = "chat-bubble from-app";
            replyBubble.setAttribute("data-i18n-skip", "");
            replyBubble.textContent = result.data.reply;

            otherIssueResult.innerHTML = "";
            otherIssueResult.appendChild(questionBubble);
            otherIssueResult.appendChild(replyBubble);

            var sources = result.data.sources || [];
            if (sources.length) {
              var sourcesLine = document.createElement("p");
              sourcesLine.className = "other-issue-sources";
              sourcesLine.textContent = "Grounded in: " + sources.map(function (s) { return s.org; }).join(", ");
              otherIssueResult.appendChild(sourcesLine);
            }

            otherIssueResult.hidden = false;
          }

          otherIssueForm.reset();
          if (otherIssueFeedback) {
            otherIssueFeedback.textContent = "";
            otherIssueFeedback.className = "other-issue-feedback";
          }
        })
        .catch(function () {
          otherIssueBtn.disabled = false;
          otherIssueBtn.textContent = originalLabel;
          if (otherIssueFeedback) {
            otherIssueFeedback.textContent = "Something went wrong. Please try again.";
            otherIssueFeedback.className = "other-issue-feedback is-error";
          }
        });
    });
  }

  // ---------------- live sources grid ----------------
  // Same /api/sources endpoint public/sources.html already renders from —
  // one source of truth, so this page never hand-maintains a second copy
  // of "who we're grounded in." Each card shows the organization's real
  // logo (the `logo` field in src/research-sources.js, captured directly
  // from that org's own live site) rather than the original invented
  // monogram badge. Pairing real trademarked marks with pwl7's own brand
  // can look like a formal endorsement/partnership that doesn't exist, so
  // the section carries a small disclaimer (`.sources-disclaimer` in
  // index.html) making clear these are referenced sources, not partners.
  // If a logo image ever fails to load, fall back to the legacy monogram
  // text so the card never shows a broken image.

  var gridEl = document.getElementById("sources-grid");
  if (gridEl) {
    fetch("/api/sources")
      .then(function (res) { return res.json(); })
      .then(function (data) {
        var sources = (data && data.sources) || [];
        if (!sources.length) return;
        var seenOrgs = {};
        var cards = [];
        sources.forEach(function (s) {
          if (seenOrgs[s.org]) return;
          seenOrgs[s.org] = true;
          var card = document.createElement("a");
          card.className = "source-card";
          card.href = s.url;
          card.target = "_blank";
          card.rel = "noopener";

          if (s.logo) {
            var logo = document.createElement("img");
            logo.className = "source-logo";
            logo.src = s.logo;
            logo.alt = s.org + " logo";
            logo.loading = "lazy";
            logo.onerror = function () {
              var fallback = document.createElement("span");
              fallback.className = "source-badge";
              fallback.setAttribute("aria-hidden", "true");
              fallback.textContent = s.monogram || s.org.slice(0, 3).toUpperCase();
              logo.replaceWith(fallback);
            };
            card.appendChild(logo);
          } else {
            var badge = document.createElement("span");
            badge.className = "source-badge";
            badge.setAttribute("aria-hidden", "true");
            badge.textContent = s.monogram || s.org.slice(0, 3).toUpperCase();
            card.appendChild(badge);
          }

          var name = document.createElement("span");
          name.className = "source-name";
          name.textContent = s.org;
          card.appendChild(name);

          if (s.title) {
            var title = document.createElement("span");
            title.className = "source-title";
            title.textContent = s.title;
            card.appendChild(title);
          }

          cards.push(card);
        });
        gridEl.innerHTML = "";
        cards.forEach(function (card) { gridEl.appendChild(card); });
      })
      .catch(function () {
        /* Leave the fallback static copy already in the HTML in place. */
      });
  }

  // ---------------- Instagram feed (founder) ----------------
  // Server proxies everything (src/instagram.js) — the browser only sees
  // same-origin image URLs and post permalinks. The section stays hidden
  // (.is-unavailable) unless real posts come back.

  var igSection = document.getElementById("instagram");
  var igGrid = document.getElementById("ig-grid");
  var SVG_NS = "http://www.w3.org/2000/svg";

  function igTypeIcon(type) {
    // Small corner badge: play triangle for videos/reels, stacked squares
    // for carousels. Plain images get none.
    if (type !== "VIDEO" && type !== "CAROUSEL_ALBUM") return null;
    var svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "ig-type");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("fill", "currentColor");
    path.setAttribute(
      "d",
      type === "VIDEO"
        ? "M8 5.5v13l11-6.5z"
        : "M7 3h11a3 3 0 0 1 3 3v11h-2V6a1 1 0 0 0-1-1H7zM3 8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
    );
    svg.appendChild(path);
    return svg;
  }

  // ---- Post popup: Reels play on this page instead of opening Instagram ----
  var igModal = document.getElementById("ig-modal");
  var igModalMedia = document.getElementById("ig-modal-media");
  var igModalCaption = document.getElementById("ig-modal-caption");
  var igModalLink = document.getElementById("ig-modal-link");
  var igPrev = document.getElementById("ig-modal-prev");
  var igNext = document.getElementById("ig-modal-next");
  var igPosts = [];
  var igIndex = -1;
  var igOpener = null;
  var canPopup = Boolean(igModal && typeof igModal.showModal === "function");

  // Size the video/photo to its real shape (Reels can be tall, square or
  // wide), as large as fits: 60% of the width x 88% of the height on
  // desktop, full width x 68% of the height on phones.
  function fitMedia(el) {
    var w = el.videoWidth || el.naturalWidth;
    var h = el.videoHeight || el.naturalHeight;
    if (!w || !h) return;
    var phone = window.matchMedia("(max-width: 720px)").matches;
    // Desktop: leave ~320px for the caption column inside the card (max 980px).
    var maxW = phone
      ? window.innerWidth
      : Math.min(window.innerWidth * 0.6, Math.min(980, window.innerWidth - 112) - 320);
    var maxH = window.innerHeight * (phone ? 0.68 : 0.88);
    var scale = Math.min(maxW / w, maxH / h);
    el.style.width = Math.round(w * scale) + "px";
    el.style.height = Math.round(h * scale) + "px";
  }

  window.addEventListener("resize", function () {
    var el = igModal && igModal.open && igModalMedia.querySelector("video, img");
    if (el) fitMedia(el);
  });

  function stopModalMedia() {
    var v = igModalMedia && igModalMedia.querySelector("video");
    if (v) {
      v.pause();
      v.removeAttribute("src"); // stop downloading the rest of the video
      v.load();
    }
    if (igModalMedia) igModalMedia.textContent = "";
  }

  function showPost(i) {
    var p = igPosts[i];
    if (!p) return;
    igIndex = i;
    stopModalMedia();

    if (p.video) {
      var v = document.createElement("video");
      v.src = p.video;
      v.poster = p.image;
      v.controls = true;
      v.playsInline = true;
      v.setAttribute("playsinline", "");
      v.preload = "auto";
      v.addEventListener("loadedmetadata", function () { fitMedia(v); });
      igModalMedia.appendChild(v);
      var played = v.play();
      if (played && played.catch) played.catch(function () { /* browser blocked autoplay — controls are there */ });
    } else {
      var img = document.createElement("img");
      img.src = p.image;
      img.alt = (p.caption || "").split("\n")[0].slice(0, 120);
      img.addEventListener("load", function () { fitMedia(img); });
      igModalMedia.appendChild(img);
    }

    igModalCaption.textContent = p.caption || "";
    igModalCaption.hidden = !p.caption;
    igModalLink.href = p.permalink;
    igPrev.hidden = i <= 0;
    igNext.hidden = i >= igPosts.length - 1;
  }

  function openPost(i, opener) {
    igOpener = opener || null;
    showPost(i);
    if (!igModal.open) igModal.showModal();
    document.documentElement.classList.add("ig-modal-open");
  }

  if (canPopup) {
    document.getElementById("ig-modal-close").addEventListener("click", function () { igModal.close(); });
    igPrev.addEventListener("click", function () { showPost(igIndex - 1); });
    igNext.addEventListener("click", function () { showPost(igIndex + 1); });
    igModal.addEventListener("close", function () {
      stopModalMedia();
      document.documentElement.classList.remove("ig-modal-open");
      if (igOpener && document.contains(igOpener)) igOpener.focus();
    });
    // Click on the dimmed area around the card closes it.
    igModal.addEventListener("click", function (e) {
      if (e.target === igModal) igModal.close();
    });
    igModal.addEventListener("keydown", function (e) {
      if (e.target && e.target.tagName === "VIDEO") return; // let the player use arrow keys to seek
      if (e.key === "ArrowLeft" && igIndex > 0) { e.preventDefault(); showPost(igIndex - 1); }
      if (e.key === "ArrowRight" && igIndex < igPosts.length - 1) { e.preventDefault(); showPost(igIndex + 1); }
    });
  }

  if (igSection && igGrid) {
    fetch("/api/instagram")
      .then(function (res) { return res.json(); })
      .then(function (data) {
        var posts = (data && data.posts) || [];
        if (!data || !data.available || !posts.length) return;
        igPosts = posts;

        posts.forEach(function (p, i) {
          var li = document.createElement("li");
          li.className = "ig-tile";
          var a = document.createElement("a");
          a.href = p.permalink;
          a.target = "_blank";
          a.rel = "noopener";
          var label = (p.caption || "").split("\n")[0].slice(0, 120);
          a.setAttribute(
            "aria-label",
            (p.video ? "Play video" : "Open post") + (label ? ": " + label : "")
          );
          a.setAttribute("aria-haspopup", "dialog");

          var img = document.createElement("img");
          img.src = p.image;
          img.alt = "";
          img.loading = "lazy";
          img.decoding = "async";
          img.onerror = function () {
            // Instagram's CDN sometimes errors on a Reel's cover image. Show a
            // frame from the video itself instead of dropping the post.
            if (!p.video) { li.remove(); return; }
            var still = document.createElement("video");
            still.className = "ig-still";
            still.muted = true;
            still.playsInline = true;
            still.setAttribute("playsinline", "");
            still.preload = "metadata";
            still.setAttribute("aria-hidden", "true");
            still.tabIndex = -1;
            still.src = p.video + "#t=0.5";
            still.onerror = function () { li.remove(); };
            img.replaceWith(still);
          };
          a.appendChild(img);

          var icon = igTypeIcon(p.type);
          if (icon) a.appendChild(icon);

          if (p.caption) {
            var cap = document.createElement("div");
            cap.className = "ig-caption";
            cap.setAttribute("aria-hidden", "true");
            var span = document.createElement("span");
            span.textContent = p.caption;
            cap.appendChild(span);
            a.appendChild(cap);
          }

          if (canPopup) {
            a.addEventListener("click", function (e) {
              // Ctrl/Cmd/Shift/middle-click still open Instagram in a new tab.
              if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              openPost(i, a);
            });
          }

          li.appendChild(a);
          igGrid.appendChild(li);
        });

        var followBtn = document.getElementById("ig-follow-btn");
        if (followBtn && data.profileUrl) followBtn.href = data.profileUrl;
        var handle = document.getElementById("ig-handle");
        if (handle && data.username) handle.textContent = "@" + data.username;

        igSection.classList.remove("is-unavailable");
      })
      .catch(function () {
        /* No feed — section stays hidden. */
      });
  }
})();
