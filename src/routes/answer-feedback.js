const express = require("express");
const { db } = require("../db");
const { requireAdminAuth } = require("../admin-auth");
const { rateLimit, byIp } = require("../rate-limit");

const router = express.Router();

// "Did this help?" under homepage answers. Anonymous by design: only the
// kind of answer, which library question (if any) and the vote are kept.
const feedbackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  keyFn: byIp,
  message: "Thanks! You've sent a lot of feedback in a short time."
});

const KINDS = ["library", "chat", "practice"];

router.post("/answer-feedback", feedbackLimiter, (req, res) => {
  const body = req.body || {};
  const kind = KINDS.includes(body.kind) ? body.kind : null;
  if (!kind || (body.helpful !== true && body.helpful !== false)) {
    return res.status(400).json({ error: "Invalid feedback." });
  }
  const ref = body.ref == null ? null : String(body.ref).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40) || null;
  db.prepare("INSERT INTO answer_feedback (kind, ref, helpful) VALUES (?, ?, ?)").run(kind, ref, body.helpful ? 1 : 0);
  res.json({ ok: true });
});

// Admin: totals, and the library answers with the most "didn't help" votes
// (the ones to fix first, or to hand the pediatrician first).
router.get("/admin/answer-feedback", requireAdminAuth, (req, res) => {
  const totals = db.prepare(
    "SELECT kind, SUM(helpful) AS helpful, COUNT(*) - SUM(helpful) AS not_helpful FROM answer_feedback GROUP BY kind"
  ).all();
  const worst = db.prepare(
    "SELECT ref, SUM(helpful) AS helpful, COUNT(*) - SUM(helpful) AS not_helpful FROM answer_feedback " +
      "WHERE kind = 'library' AND ref IS NOT NULL GROUP BY ref ORDER BY not_helpful DESC, helpful ASC LIMIT 25"
  ).all();
  res.json({ totals, worstLibraryAnswers: worst });
});

module.exports = router;
