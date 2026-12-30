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

const router = express.Router();
const LAB_DIR = path.join(__dirname, "..", "..", "lab");
const FILES = { "": "mind.html", "mind.js": "mind.js", "mind.css": "mind.css", "mind-library.json": "mind-library.json" };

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
  res.json({ scenarios: practice.publicScenarios() });
});

router.post("/api/lab/mind-practice", requireAdminAuth, mindLimiter, async (req, res) => {
  const b = req.body || {};
  try {
    const out = b.mode === "feedback"
      ? await practice.practiceFeedback({ scenarioId: b.scenarioId, history: b.history })
      : await practice.practiceReply({ scenarioId: b.scenarioId, history: b.history });
    res.json(out);
  } catch (err) {
    if (err.message === "Empty message" || err.message === "Unknown scenario") return res.status(400).json({ error: "Please pick a situation and type a message." });
    console.error("mind-practice error:", err.message);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

router.post("/api/lab/mind-chat", requireAdminAuth, mindLimiter, async (req, res) => {
  try {
    const out = await getMindReply(req.body && req.body.history);
    res.json(out);
  } catch (err) {
    if (err.message === "Empty message") return res.status(400).json({ error: "Please type a message." });
    console.error("mind-lab error:", err.message);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

module.exports = router;
