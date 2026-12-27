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

  // Louder answers (Shahrokh, 26 Dec: "the voice is still too low"). The
  // answer audio goes through a compressor and a gain boost. Browsers only
  // let sound run after a tap, so the audio context starts on the first
  // tap or key press; if it isn't running, audio plays the normal way.
  var boostCtx = null;
  function startBoost() {
    try {
      var Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      if (!boostCtx) boostCtx = new Ctor();
      if (boostCtx.state === "suspended") boostCtx.resume();
    } catch (e) { boostCtx = null; }
  }
  document.addEventListener("pointerdown", startBoost, true);
  document.addEventListener("keydown", startBoost, true);
  function louder(a) {
    try {
      if (a._pwlBoosted || !boostCtx || boostCtx.state !== "running") return;
      a._pwlBoosted = true;
      var src = boostCtx.createMediaElementSource(a);
      var comp = boostCtx.createDynamicsCompressor();
      comp.threshold.value = -26; comp.knee.value = 12; comp.ratio.value = 4;
      comp.attack.value = 0.003; comp.release.value = 0.25;
      var gain = boostCtx.createGain();
      gain.gain.value = 2.2;
      src.connect(comp); comp.connect(gain); gain.connect(boostCtx.destination);
    } catch (e) {}
  }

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
          try { a.preservesPitch = true; a.playbackRate = 0.88; } catch (e) {}
          audio = a;
          var done = function () { URL.revokeObjectURL(url); if (audio === a) stopAudio(); resolve(); };
          a.addEventListener("ended", done);
          a.addEventListener("error", done);
          louder(a);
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

  document.addEventListener("pwl:answer", function (e) {
    if (mode === "chat") replyArrived(e.detail.text);
    else if (e.detail && e.detail.spoken) readAnswer(e.detail.text);
  });

  /* ---------- spoken question -> spoken answer (26 Dec 2026) ----------
     When a parent asks with the microphone, the answer is read aloud
     automatically. Typed questions stay silent. If the browser blocks
     sound that wasn't started by a tap, a "Tap to hear" button appears in
     the bar instead. The bar's End button stops the reading. */
  var READ_TEXT = {
    en: ["\uD83D\uDD0A Reading the answer aloud\u2026", "\uD83D\uDD0A Tap to hear the answer"],
    es: ["\uD83D\uDD0A Leyendo la respuesta en voz alta\u2026", "\uD83D\uDD0A Toque para escuchar la respuesta"],
    fr: ["\uD83D\uDD0A Lecture de la réponse à voix haute\u2026", "\uD83D\uDD0A Touchez pour écouter la réponse"],
    pt: ["\uD83D\uDD0A Lendo a resposta em voz alta\u2026", "\uD83D\uDD0A Toque para ouvir a resposta"],
    fa: ["\uD83D\uDD0A در حال خواندن پاسخ\u2026", "\uD83D\uDD0A برای شنیدن پاسخ بزنید"],
    ar: ["\uD83D\uDD0A جارٍ قراءة الإجابة بصوت عالٍ\u2026", "\uD83D\uDD0A اضغط لسماع الإجابة"],
    zh: ["\uD83D\uDD0A 正在朗读回答\u2026", "\uD83D\uDD0A 点击收听回答"],
    hi: ["\uD83D\uDD0A जवाब पढ़कर सुनाया जा रहा है\u2026", "\uD83D\uDD0A जवाब सुनने के लिए टैप करें"],
    ru: ["\uD83D\uDD0A Читаю ответ вслух\u2026", "\uD83D\uDD0A Нажмите, чтобы прослушать ответ"],
    tr: ["\uD83D\uDD0A Yanıt sesli okunuyor\u2026", "\uD83D\uDD0A Yanıtı dinlemek için dokunun"]
  };
  function readText(i) { return (READ_TEXT[lang()] || READ_TEXT.en)[i]; }

  function readAnswer(text) {
    if (!VOICE.available || !text) return;
    stopAudio();
    setBar(readText(0));
    fetch("/api/voice/speak-public", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: String(text).slice(0, 1500) })
    })
      .then(function (res) { if (!res.ok) throw new Error("speak"); return res.blob(); })
      .then(function (blob) {
        var url = URL.createObjectURL(blob);
        var a = new Audio(url);
        // A little slower, so it sounds calm, not rushed (Shahrokh, 26 Dec).
        try { a.preservesPitch = true; a.playbackRate = 0.88; } catch (e) {}
        audio = a;
        var done = function () { URL.revokeObjectURL(url); if (audio === a) { audio = null; if (!mode && bar) bar.hidden = true; } };
        a.addEventListener("ended", done);
        a.addEventListener("error", done);
        louder(a);
        a.play().catch(function () {
          // Sound needs a tap first on this browser: offer one, in the bar
          // AND right under the answer, where the parent is looking.
          var play = function () {
            barText.textContent = readText(0);
            if (bar) bar.hidden = false;
            document.querySelectorAll(".answer-tap").forEach(function (b) { b.remove(); });
            louder(a);
            a.play().catch(done);
          };
          var tap = document.createElement("button");
          tap.type = "button";
          tap.className = "voice-bar-tap";
          tap.textContent = readText(1);
          barText.textContent = "";
          barText.appendChild(tap);
          tap.addEventListener("click", play);
          var answers = document.querySelectorAll(".try-msg.from-app");
          var last = answers[answers.length - 1];
          if (last) {
            var t2 = document.createElement("button");
            t2.type = "button";
            t2.className = "answer-tap";
            t2.textContent = readText(1);
            t2.addEventListener("click", play);
            last.insertBefore(t2, last.firstChild);
          }
        });
      })
      .catch(function () { if (!mode && bar) bar.hidden = true; });
  }
  VOICE.readAnswer = readAnswer;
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
