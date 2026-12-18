/* Out-loud conversation on the homepage (17 Dec 2026).
   - "Listen" under chatbot answers reads them aloud (/api/voice/speak-public).
   - "Talk out loud" buttons start a back-and-forth voice conversation:
     the page listens, stops when you pause, turns your words into text
     (/api/voice/transcribe-public, in the language picked at the top),
     asks the chatbot (or the practice child), reads the reply aloud, then
     listens again. A bar at the bottom shows what's happening and has an
     "End" button. Nothing is recorded or stored beyond the normal chat.
   Everything stays hidden when voice isn't available (demo mode) or the
   browser can't record. */
(function () {
  "use strict";

  var VOICE = { available: false, speak: speak };
  window.PWL_VOICE = VOICE;

  var canRecord = Boolean(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  var bar = document.getElementById("voice-bar");
  var barText = document.getElementById("voice-bar-text");
  var endBtn = document.getElementById("voice-bar-end");

  var audio = null;        // current reply audio
  var audioBtn = null;     // the Listen button playing it
  var mode = null;         // null | "chat" | "practice"
  var rec = null;          // current recording state

  function lang() {
    var sel = document.getElementById("lang-select");
    return (sel && sel.value) || "en";
  }

  /* ---------- read aloud ---------- */
  function stopAudio() {
    if (audio) { try { audio.pause(); } catch (e) {} audio = null; }
    if (audioBtn) { audioBtn.classList.remove("is-playing"); audioBtn = null; }
  }

  function speak(text, btn) {
    if (btn && audioBtn === btn) { stopAudio(); return Promise.resolve(); }
    stopAudio();
    if (btn) { audioBtn = btn; btn.classList.add("is-playing"); }
    return fetch("/api/voice/speak-public", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: String(text || "").slice(0, 1500) })
    })
      .then(function (res) { if (!res.ok) throw new Error("speak"); return res.blob(); })
      .then(function (blob) {
        return new Promise(function (resolve) {
          var url = URL.createObjectURL(blob);
          var a = new Audio(url);
          audio = a;
          var done = function () { URL.revokeObjectURL(url); if (audio === a) stopAudio(); resolve(); };
          a.addEventListener("ended", done);
          a.addEventListener("error", done);
          a.play().catch(done);
        });
      })
      .catch(function () { stopAudio(); });
  }

  /* ---------- listening with pause detection ---------- */
  function listen() {
    return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      return new Promise(function (resolve) {
        var type = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm"
          : (MediaRecorder.isTypeSupported("audio/mp4") ? "audio/mp4" : "");
        var mr = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
        var chunks = [];
        var Ctx = window.AudioContext || window.webkitAudioContext;
        var ctx = Ctx ? new Ctx() : null;
        var analyser = null, data = null;
        if (ctx) {
          var src = ctx.createMediaStreamSource(stream);
          analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          data = new Uint8Array(analyser.fftSize);
          src.connect(analyser);
        }
        var started = Date.now(), heard = false, quietSince = 0, timer = null;
        var heardAny = false;
        function level() {
          if (!analyser) return 0;
          analyser.getByteTimeDomainData(data);
          var sum = 0;
          for (var i = 0; i < data.length; i++) { var v = (data[i] - 128) / 128; sum += v * v; }
          return Math.sqrt(sum / data.length);
        }
        function finish() {
          clearInterval(timer);
          if (mr.state === "recording") mr.stop();
        }
        mr.addEventListener("dataavailable", function (e) { if (e.data && e.data.size) chunks.push(e.data); });
        mr.addEventListener("stop", function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          if (ctx) ctx.close().catch(function () {});
          rec = null;
          resolve(heardAny && chunks.length ? new Blob(chunks, { type: mr.mimeType || type || "audio/webm" }) : null);
        });
        rec = { stop: finish };
        mr.start(250);
        timer = setInterval(function () {
          var now = Date.now();
          var l = level();
          if (l > 0.035) { heard = true; heardAny = true; quietSince = 0; }
          else if (heard) { if (!quietSince) quietSince = now; if (now - quietSince > 1600) finish(); }
          if (!heard && now - started > 9000) finish();      // nobody spoke
          if (now - started > 45000) finish();               // keep turns short
          if (!analyser && now - started > 8000) { heardAny = true; finish(); } // no level meter: fixed 8 s
        }, 120);
      });
    });
  }

  function transcribe(blob) {
    return fetch("/api/voice/transcribe-public?lang=" + encodeURIComponent(lang()), {
      method: "POST",
      headers: { "Content-Type": blob.type || "audio/webm" },
      body: blob
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (d) {
        if (!res.ok) throw new Error(d.error || "Couldn't hear that clearly.");
        return (d.text || "").trim();
      });
    });
  }

  /* ---------- conversation loop ---------- */
  function setBar(text) {
    if (!bar) return;
    bar.hidden = false;
    barText.textContent = text;
  }

  function end(message) {
    mode = null;
    if (rec) rec.stop();
    stopAudio();
    if (bar) {
      if (message) {
        barText.textContent = message;
        setTimeout(function () { if (!mode) bar.hidden = true; }, 3500);
      } else bar.hidden = true;
    }
  }

  function turn() {
    if (!mode) return;
    setBar("\uD83C\uDF99\uFE0F Listening… speak now. I'll answer when you pause.");
    listen().then(function (blob) {
      if (!mode) return;
      if (!blob) { end("I didn't hear anything, so I stopped. Tap \"Talk out loud\" to try again."); return; }
      setBar("Got it, thinking…");
      return transcribe(blob).then(function (text) {
        if (!mode) return;
        if (!text) { end("I couldn't make that out. Tap \"Talk out loud\" to try again."); return; }
        send(text);
      });
    }).catch(function (err) {
      end(err && err.name === "NotAllowedError"
        ? "Please allow the microphone in your browser to talk out loud."
        : (err && err.message) || "Something went wrong. Please try again.");
    });
  }

  function send(text) {
    if (mode === "chat") {
      var form = document.getElementById("try-form");
      var box = document.getElementById("try-text");
      if (!form || !box) return end();
      box.value = text;
      if (form.requestSubmit) form.requestSubmit(); else form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    } else if (mode === "practice") {
      var inp = document.getElementById("rp-in");
      var go = document.getElementById("rp-go");
      if (!inp || !go) return end();
      inp.value = text;
      go.click();
    }
  }

  function replyArrived(text) {
    if (!mode) return;
    setBar("\uD83D\uDD0A Speaking… (tap End to stop)");
    speak(text).then(function () { if (mode) turn(); });
  }

  document.addEventListener("pwl:answer", function (e) { if (mode === "chat") replyArrived(e.detail.text); });
  document.addEventListener("pwl:answer-failed", function () { if (mode === "chat") end("Sorry, the answer didn't come through. Please try again."); });
  document.addEventListener("pwl:practice-reply", function (e) { if (mode === "practice") replyArrived(e.detail.text); });
  document.addEventListener("pwl:practice-feedback", function (e) {
    if (mode !== "practice") return;
    setBar("\uD83D\uDD0A Reading your feedback…");
    speak(e.detail.text).then(function () { end("Practice finished. Well done for practicing!"); });
  });

  function startChat() {
    var sec = document.getElementById("try-it");
    if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    mode = "chat";
    turn();
  }

  function startPractice() {
    if (!window.PWL_PRACTICE) return;
    window.PWL_PRACTICE.open();
    mode = "practice";
    setBar("Starting your practice talk…");
    // Let the practice window load its options, then start: the child
    // speaks first, then it's your turn.
    setTimeout(function () {
      var go = document.getElementById("rp-go");
      var inp = document.getElementById("rp-in");
      if (go && inp && inp.hidden) go.click();
      else turn();
    }, 700);
  }

  if (endBtn) endBtn.addEventListener("click", function () { end(); });

  document.querySelectorAll("[data-voice-start]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (mode) { end(); return; }
      if (b.getAttribute("data-voice-start") === "practice") startPractice();
      else startChat();
    });
  });

  // Show the voice buttons only when the server can speak and listen.
  fetch("/api/voice/public-status", { headers: { Accept: "application/json" } })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (!d || !d.available) return;
      VOICE.available = true;
      if (!canRecord) return;
      document.querySelectorAll("[data-voice-start]").forEach(function (b) { b.hidden = false; });
    })
    .catch(function () {});
})();
