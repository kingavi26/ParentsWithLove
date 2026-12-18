const express = require("express");
const { requireAuth } = require("../auth-middleware");
const { rateLimit, byUserId, byIp } = require("../rate-limit");
const tools = require("../tools");

const router = express.Router();

// The AI-backed tools cost real OpenAI money per call, so they get their
// own per-account ceiling, separate from the chat limiter (src/routes/chat.js).
const aiToolLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  keyFn: byUserId,
  message: "You've used the tools a lot in a short time. Please wait a few minutes and try again."
});

// Goal check-ins are cheap database writes, but still bounded.
const goalWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  keyFn: byUserId,
  message: "Too many changes in a short time. Please wait a few minutes and try again."
});

function sendResult(res, result) {
  if (result.error) return res.status(400).json({ error: result.error });
  return res.json(result);
}

function aiFailure(res, err) {
  console.error("[tools] AI call failed:", err && err.message ? err.message : err);
  return res.status(502).json({ error: "Sorry, that didn't work this time. Please try again in a moment." });
}

// Homepage "bedtime story for a hard moment" (no login): fixed topics,
// limited per IP. Stories aren't saved.
const helpStoryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 6,
  keyFn: byIp,
  message: "You've made a lot of stories in a short time. Please try again in a few minutes."
});

router.post("/tools/help-story", helpStoryLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    sendResult(res, await tools.makeHelpStory({ age: body.age, topic: body.topic, lang: body.lang }));
  } catch (err) {
    aiFailure(res, err);
  }
});

router.get("/tools/options", requireAuth, (req, res) => {
  res.json({ storyAges: tools.STORY_AGES, milestoneAges: tools.MILESTONE_AGES, demoMode: tools.isToolsDemoMode });
});

router.post("/tools/story", requireAuth, aiToolLimiter, async (req, res) => {
  try {
    sendResult(res, await tools.makeStory({ age: req.body && req.body.age, about: req.body && req.body.about }));
  } catch (err) {
    aiFailure(res, err);
  }
});

router.post("/tools/what-to-expect", requireAuth, aiToolLimiter, async (req, res) => {
  try {
    sendResult(res, await tools.whatToExpect({ ageId: req.body && req.body.ageId }));
  } catch (err) {
    aiFailure(res, err);
  }
});

router.get("/tools/goal", requireAuth, (req, res) => {
  res.json({ goal: tools.loadGoal(req.userId) });
});

router.post("/tools/goal", requireAuth, goalWriteLimiter, (req, res) => {
  sendResult(res, tools.setGoal(req.userId, req.body && req.body.goal));
});

router.post("/tools/goal/day", requireAuth, goalWriteLimiter, (req, res) => {
  sendResult(res, tools.logDay(req.userId, { rating: req.body && req.body.rating, note: req.body && req.body.note }));
});

router.delete("/tools/goal", requireAuth, goalWriteLimiter, (req, res) => {
  sendResult(res, tools.deleteGoal(req.userId));
});

router.post("/tools/goal/advice", requireAuth, aiToolLimiter, async (req, res) => {
  try {
    sendResult(res, await tools.goalAdvice(req.userId));
  } catch (err) {
    aiFailure(res, err);
  }
});

module.exports = router;
