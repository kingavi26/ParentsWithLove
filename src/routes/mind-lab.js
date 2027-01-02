// Admin-only test page for the separate "Minds With Love" adult chatbot
// (src/mind-chat.js). Not linked anywhere on the site and not served from
// public/: every file here needs the admin session, and the page is marked
// noindex. Nothing is stored; the conversation lives in the browser only.
const express = require("express");
const path = require("path");
const { requireAdminAuth, hasValidAdminSession, isAdminAvailable } = require("../admin-auth");
const { rateLimit } = require("../rate-limit");
const { getMindReply } = require("../mind-chat");
const practice = require("../mind-practice");
const { getReply: getParentReply, isDemoMode: isParentDemo } = require("../reply-engine");
const voice = require("../voice");
const rawAudio = express.raw({ type: () => true, limit: "4mb" });
const VOICE_LANGS = ["en", "fa", "es", "ar", "fr", "pt", "zh", "hi", "ru", "tr"];

const router = express.Router();
const LAB_DIR = path.join(__dirname, "..", "..", "lab");
const { problemText } = require("../special-chat");
const FILES = { "": "mind.html", "mind.js": "mind.js", "mind.css": "mind.css", "lang.js": "lang.js", "mind-library.json": "mind-library.json" };
const LIB_FILES = { "": "library-preview.html", "library-preview.js": "library-preview.js" };

const mindLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  keyFn: (req) => req.ip,
  message: "Too many messages in a short time. Please wait a few minutes."
});

// Pages: /lab/mind, /lab/mind/mind.js, /lab/mind/mind.css
router.get(["/lab/mind", "/lab/mind/:file"], (req, res) => {
  const file = FILES[req.params.file || ""];
  if (!isAdminAvailable || !file) return res.status(404).end();
  if (!hasValidAdminSession(req)) {
    if (!req.params.file) return res.redirect("/admin.html");
    return res.status(401).end();
  }
  res.set("X-Robots-Tag", "noindex, nofollow");
  res.set("Cache-Control", "no-store");
  res.sendFile(path.join(LAB_DIR, file));
});

// Checked sources for the library page (admin only too).
router.get("/api/lab/mind-sources", requireAdminAuth, (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(require("../mind-sources.json"));
});

router.get("/api/lab/mind-practice/scenarios", requireAdminAuth, (req, res) => {
  res.json({ scenarios: practice.publicScenarios(req.query.group) });
});

router.post("/api/lab/mind-practice", requireAdminAuth, mindLimiter, async (req, res) => {
  const b = req.body || {};
  try {
    const out = b.mode === "feedback"
      ? await practice.practiceFeedback({ scenarioId: b.scenarioId, history: b.history, voice: b.voice })
      : await practice.practiceReply({ scenarioId: b.scenarioId, history: b.history });
    res.json(out);
  } catch (err) {
    if (err.message === "Empty message" || err.message === "Unknown scenario") return res.status(400).json({ error: "Please pick a situation and type a message." });
    console.error("mind-practice error:", err.message);
    res.status(500).json({ error: problemText(err) });
  }
});

// Voice for Practice (admin only): speak instead of typing, and hear the
// other person's reply in the approved read-aloud voice. Audio is only sent
// to OpenAI to transcribe or speak; nothing is stored.
router.get("/api/lab/mind-voice/status", requireAdminAuth, (req, res) => res.json({ available: Boolean(voice.isVoiceAvailable) }));

router.post("/api/lab/mind-voice/transcribe", requireAdminAuth, mindLimiter, rawAudio, async (req, res) => {
  if (!voice.isVoiceAvailable) return res.status(503).json({ error: "Voice isn't available right now. Please type." });
  if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: "No audio received." });
  try {
    const lang = VOICE_LANGS.includes(req.query.lang) ? req.query.lang : "en";
    const text = await voice.transcribeAudio(req.body, req.headers["content-type"], lang);
    res.json({ text: String(text || "").trim().slice(0, 1000) });
  } catch (err) {
    console.error("mind-voice transcribe failed:", err.message);
    res.status(502).json({ error: "Couldn't hear that clearly. Please try again or type." });
  }
});

router.post("/api/lab/mind-voice/speak", requireAdminAuth, mindLimiter, async (req, res) => {
  if (!voice.isVoiceAvailable) return res.status(503).json({ error: "Read-aloud isn't available right now." });
  const text = String((req.body && req.body.text) || "").replace(/[*_#>`]/g, "").trim().slice(0, 1500);
  if (!text) return res.status(400).json({ error: "Nothing to read." });
  try {
    const audio = await voice.synthesizeSpeech(text);
    res.set("Content-Type", "audio/mpeg");
    res.set("Cache-Control", "no-store");
    res.send(audio);
  } catch (err) {
    console.error("mind-voice speak failed:", err.message);
    res.status(502).json({ error: "Couldn't read that aloud." });
  }
});

// Admin-only preview (Shahrokh, 30 Dec 2026): each parenting library
// question with its current answer beside an answer written from the
// checked sources (grounding on), so he and doctors can compare before any
// library answer changes. Nothing is saved.
router.get(["/lab/library", "/lab/library/:file"], (req, res) => {
  const file = LIB_FILES[req.params.file || ""];
  if (!isAdminAvailable || !file) return res.status(404).end();
  if (!hasValidAdminSession(req)) return req.params.file ? res.status(401).end() : res.redirect("/admin.html");
  res.set("X-Robots-Tag", "noindex, nofollow");
  res.set("Cache-Control", "no-store");
  res.sendFile(path.join(LAB_DIR, file));
});

const libraryGrounded = require("../library-grounded");
router.post("/api/lab/library-rewrite-all", requireAdminAuth, (req, res) => {
  if (isParentDemo) return res.status(503).json({ error: "This needs the real AI (OpenAI key), so it only works on the live site." });
  res.json(libraryGrounded.rewriteAll({ getReply: getParentReply, force: Boolean(req.body && req.body.force) }));
});
router.get("/api/lab/library-review-list", requireAdminAuth, (req, res) => res.json(libraryGrounded.mergedLibrary({ admin: true })));
router.post("/api/lab/library-review", requireAdminAuth, (req, res) => {
  const b = req.body || {};
  const id = String(b.id || "");
  if (!/^Q\d{3}$/.test(id) || !["approved", "rejected"].includes(b.status)) return res.status(400).json({ error: "Bad request." });
  if (b.status === "approved" && !String(b.reviewer || "").trim()) return res.status(400).json({ error: "Write the reviewing doctor's name first." });
  if (!libraryGrounded.setReview(id, b.status, b.reviewer, b.note)) return res.status(404).json({ error: "This answer hasn't been rewritten from the sources yet." });
  res.json({ ok: true });
});
router.get("/api/lab/library-rewrite-status", requireAdminAuth, (req, res) => res.json(libraryGrounded.status()));
router.post("/api/lab/library-use-old", requireAdminAuth, (req, res) => {
  const id = String((req.body && req.body.id) || "");
  if (!/^Q\d{3}$/.test(id)) return res.status(400).json({ error: "Bad id." });
  libraryGrounded.useOld(id);
  res.json({ ok: true });
});

router.post("/api/lab/library-grounded", requireAdminAuth, mindLimiter, async (req, res) => {
  const q = String((req.body && req.body.q) || "").trim().slice(0, 1000);
  if (!q) return res.status(400).json({ error: "No question." });
  const age = req.body && Number.isInteger(req.body.age) && req.body.age >= 0 && req.body.age <= 17 ? req.body.age : null;
  const familyState = age === null ? { children: [], topics_discussed: [], notes: [] }
    : { children: [{ name: null, age: age === 0 ? "under 1" : age }], topics_discussed: [], notes: [] };
  try {
    const out = await getParentReply({ history: [{ role: "user", content: q }], familyState, grounding: true });
    res.json({ reply: out.reply, studies: out.studies || [], kind: out.kind || "answer", demo: isParentDemo });
  } catch (err) {
    console.error("library-grounded failed:", err.message);
    res.status(500).json({ error: problemText(err) });
  }
});

router.post("/api/lab/mind-chat", requireAdminAuth, mindLimiter, async (req, res) => {
  try {
    const out = await getMindReply(req.body && req.body.history);
    res.json(out);
  } catch (err) {
    if (err.message === "Empty message") return res.status(400).json({ error: "Please type a message." });
    console.error("mind-lab error:", err.message);
    res.status(500).json({ error: problemText(err) });
  }
});

module.exports = router;
