const express = require("express");
const { rateLimit, byIp } = require("../rate-limit");
const practice = require("../practice");

const router = express.Router();

// Public (landing page), so limited per IP. Each call is one OpenAI
// request; a practice session is roughly 5 to 15 child turns + 1 feedback.
const turnLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 60,
  keyFn: byIp,
  message: "You've practiced a lot in a short time. Please take a break and try again later."
});
const feedbackLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  keyFn: byIp,
  message: "You've asked for feedback a lot in a short time. Please try again later."
});

function fail(res, err) {
  console.error("[practice] AI call failed:", err && err.message ? err.message : err);
  return res.status(502).json({ error: "Sorry, that didn't work this time. Please try again in a moment." });
}

router.get("/practice/options", (req, res) => res.json(practice.options()));

router.post("/practice/turn", turnLimiter, async (req, res) => {
  try {
    const r = await practice.childTurn(req.body);
    if (r.error) return res.status(400).json({ error: r.error });
    res.json(r);
  } catch (err) {
    fail(res, err);
  }
});

router.post("/practice/feedback", feedbackLimiter, async (req, res) => {
  try {
    const r = await practice.feedback(req.body);
    if (r.error) return res.status(400).json({ error: r.error });
    res.json(r);
  } catch (err) {
    fail(res, err);
  }
});

module.exports = router;
