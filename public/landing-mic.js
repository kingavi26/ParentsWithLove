/* Microphone buttons on the landing page: tap, speak your question, tap
   again (or wait 60 seconds) and the words appear in the box, ready to
   send. Uses the same OpenAI transcription as the app, through the
   public, IP-limited /api/voice/transcribe-public route. The buttons stay
   hidden when the browser can't record or voice isn't set up (demo mode). */
(function () {
  "use strict";

  var buttons = Array.prototype.slice.call(document.querySelectorAll(".pwl-mic[data-mic-for]"));
  if (!buttons.length) return;
  var canRecord = Boolean(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  if (!canRecord) return;

  var MAX_MS = 60000;
  var active = null; // { btn, recorder, stream, timer }

  function setState(btn, recording) {
    btn.classList.toggle("is-recording", recording);
    btn.setAttribute("aria-pressed", recording ? "true" : "false");
    var span = btn.querySelector("[data-editable]");
    if (span) {
      if (recording) { btn.dataset.label = span.textContent; span.textContent = "Tap to stop"; }
      else if (btn.dataset.label) span.textContent = btn.dataset.label;
    }
  }

  function showNote(box, text) {
    var note = box.parentNode.querySelector(".pwl-mic-note");
    if (!note) {
      note = document.createElement("p");
      note.className = "pwl-mic-note";
      note.setAttribute("aria-live", "polite");
      box.parentNode.appendChild(note);
    }
    note.textContent = text || "";
    note.hidden = !text;
  }

  function transcribe(btn, box, blob) {
    btn.disabled = true;
    var oldPh = box.getAttribute("placeholder");
    box.setAttribute("placeholder", "Listening to what you said…");
    var langSel = document.getElementById("lang-select");
    fetch("/api/voice/transcribe-public?lang=" + encodeURIComponent((langSel && langSel.value) || "en"), {
      method: "POST",
      headers: { "Content-Type": blob.type || "audio/webm" },
      body: blob
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, d: d }; });
      })
      .then(function (r) {
        if (!r.ok) { showNote(box, r.d.error || "Couldn't hear that clearly. Please try again or type your question."); return; }
        if (r.d.text) {
          box.value = box.value.trim() ? box.value.trim() + " " + r.d.text : r.d.text;
          // Spoken question: its answer will be read aloud (landing-voice.js).
          box.dataset.spoken = "1";
          box.dispatchEvent(new Event("input", { bubbles: true }));
          showNote(box, "");
          box.focus();
        } else {
          showNote(box, "I didn't catch anything. Please try again a little closer to the microphone.");
        }
      })
      .catch(function () { showNote(box, "Couldn't reach the server. Please try again or type your question."); })
      .then(function () { btn.disabled = false; box.setAttribute("placeholder", oldPh); });
  }

  function stop() {
    if (active && active.recorder.state === "recording") active.recorder.stop();
  }

  function start(btn) {
    var box = document.getElementById(btn.dataset.micFor);
    if (!box) return;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var type = "";
      if (MediaRecorder.isTypeSupported("audio/webm")) type = "audio/webm";
      else if (MediaRecorder.isTypeSupported("audio/mp4")) type = "audio/mp4";
      var rec = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
      var chunks = [];
      rec.addEventListener("dataavailable", function (e) { if (e.data && e.data.size) chunks.push(e.data); });
      rec.addEventListener("stop", function () {
        stream.getTracks().forEach(function (t) { t.stop(); });
        clearTimeout(active && active.timer);
        active = null;
        setState(btn, false);
        if (chunks.length) transcribe(btn, box, new Blob(chunks, { type: rec.mimeType || type || "audio/webm" }));
      });
      active = { btn: btn, recorder: rec, timer: setTimeout(stop, MAX_MS) };
      rec.start();
      setState(btn, true);
      showNote(box, "Recording… tap the microphone again when you're done.");
    }).catch(function () {
      showNote(box, "Couldn't use your microphone. Please allow microphone access in your browser, or type your question.");
    });
  }

  buttons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      if (active) {
        var same = active.btn === btn;
        stop();
        if (same) return;
      }
      start(btn);
    });
  });

  // Only show the buttons when the server can transcribe.
  fetch("/api/voice/public-status", { headers: { Accept: "application/json" } })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (!d || !d.available) return;
      buttons.forEach(function (b) { b.hidden = false; });
      document.querySelectorAll(".pwl-mic-hint").forEach(function (h) { h.hidden = false; });
    })
    .catch(function () { /* stay hidden */ });

  // The practice box appears only after "Start practice": keep its mic in step.
  var rpIn = document.getElementById("rp-in");
  var rpMic = document.querySelector('.pwl-mic[data-mic-for="rp-in"]');
  if (rpIn && rpMic) {
    new MutationObserver(function () { rpMic.classList.toggle("pwl-mic-off", rpIn.hidden); })
      .observe(rpIn, { attributes: true, attributeFilter: ["hidden"] });
    rpMic.classList.toggle("pwl-mic-off", rpIn.hidden);
  }
})();
