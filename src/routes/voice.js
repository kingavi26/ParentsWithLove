const express = require("express");
const { requireAuth } = require("../auth-middleware");
const { transcribeAudio, synthesizeSpeech, isVoiceAvailable } = require("../voice");
const { rateLimit, byUserId, byIp } = require("../rate-limit");

const router = express.Router();

// Tighter than the chat limiter — Whisper/TTS cost more per call than a
// chat message, and neither is something a real conversation needs dozens
// of per 15 minutes. Separate buckets per endpoint since they're billed
// and used independently.
const transcribeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyFn: byUserId,
  message: "You've used voice input a lot in a short time. Please wait a few minutes and try again."
});

const speakLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyFn: byUserId,
  message: "You've used read-aloud a lot in a short time. Please wait a few minutes and try again."
});

// The global express.json() middleware in server.js only parses bodies whose
// Content-Type is application/json, so it silently skips these audio
// requests and leaves the stream untouched for this route-specific raw
// parser to read. `type: () => true` accepts whatever mime type the
// browser's MediaRecorder used (this varies: audio/webm in Chrome,
// audio/mp4 in Safari, etc).
const rawAudio = express.raw({ type: () => true, limit: "10mb" });

// Public microphone on the landing page (chat box + practice window).
// Same transcription as the app, but no login, so it's limited per IP and
// to shorter recordings (the browser stops recording after 60 seconds).
// Audio is only passed to OpenAI for transcription; it isn't stored.
const publicTranscribeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyFn: byIp,
  message: "You've used the microphone a lot in a short time. Please wait a few minutes, or type your question."
});
const rawAudioPublic = express.raw({ type: () => true, limit: "4mb" });

router.get("/voice/public-status", (req, res) => res.json({ available: Boolean(isVoiceAvailable), tts: require("../voice").ttsInfo }));

const PUBLIC_LANGS = ["en", "fa", "es", "ar", "fr", "pt", "zh", "hi", "ru", "tr"];

router.post("/voice/transcribe-public", publicTranscribeLimiter, rawAudioPublic, async (req, res) => {
  if (!isVoiceAvailable) {
    return res.status(503).json({ error: "Voice input isn't available right now. Please type your question." });
  }
  if (!Buffer.isBuffer(req.body) || !req.body.length) {
    return res.status(400).json({ error: "No audio received." });
  }
  try {
    const lang = PUBLIC_LANGS.includes(req.query.lang) ? req.query.lang : "en";
    const text = await transcribeAudio(req.body, req.headers["content-type"], lang);
    res.json({ text: (text || "").trim().slice(0, 1000) });
  } catch (err) {
    console.error("[pwl7] public transcription failed:", err && err.message ? err.message : err);
    res.status(502).json({ error: "Couldn't hear that clearly. Please try again or type your question." });
  }
});

// Homepage "Listen" buttons and the out-loud conversation (17 Dec 2026):
// reads a chatbot or practice reply aloud. Public, so limited per IP and
// to 1,500 characters. Nothing is stored.
const publicSpeakLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  keyFn: byIp,
  message: "You've used read-aloud a lot in a short time. Please wait a few minutes."
});

router.post("/voice/speak-public", publicSpeakLimiter, async (req, res) => {
  if (!isVoiceAvailable) return res.status(503).json({ error: "Read-aloud isn't available right now." });
  const text = String((req.body && req.body.text) || "").replace(/[*_#>`]/g, "").trim().slice(0, 1500);
  if (!text) return res.status(400).json({ error: "Nothing to read." });
  try {
    const audio = await synthesizeSpeech(text);
    res.set("Content-Type", "audio/mpeg");
    res.set("Cache-Control", "no-store");
    res.send(audio);
  } catch (err) {
    console.error("[pwl7] public speech failed:", err && err.message ? err.message : err);
    res.status(502).json({ error: "Couldn't read that aloud. Please try again." });
  }
});

router.post("/voice/transcribe", requireAuth, transcribeLimiter, rawAudio, async (req, res) => {
  if (!isVoiceAvailable) {
    return res.status(503).json({
      error: "Voice input needs a real OpenAI connection — this app is running in demo mode."
    });
  }
  if (!Buffer.isBuffer(req.body) || !req.body.length) {
    return res.status(400).json({ error: "No audio received." });
  }

  try {
    const text = await transcribeAudio(req.body, req.headers["content-type"]);
    res.json({ text: (text || "").trim() });
  } catch (err) {
    console.error("[pwl7] transcription failed:", err);
    res.status(502).json({ error: "Couldn't hear that clearly. Please try again or type your message." });
  }
});

router.post("/voice/speak", requireAuth, speakLimiter, async (req, res) => {
  if (!isVoiceAvailable) {
    return res.status(503).json({
      error: "Voice replies need a real OpenAI connection — this app is running in demo mode."
    });
  }
  const text = req.body && req.body.text;
  if (!text || !text.trim()) {
    return res.status(400).json({ error: "Nothing to read aloud." });
  }

  try {
    // Guard against an unusually long reply running up TTS cost.
    const audioBuffer = await synthesizeSpeech(text.trim().slice(0, 4000));
    res.set("Content-Type", "audio/mpeg");
    res.set("Cache-Control", "no-store");
    res.send(audioBuffer);
  } catch (err) {
    console.error("[pwl7] speech synthesis failed:", err);
    res.status(502).json({ error: "Couldn't generate audio right now." });
  }
});

module.exports = router;
