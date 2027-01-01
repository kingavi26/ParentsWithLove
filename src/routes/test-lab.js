// Admin-only test page (/lab/test): asks the real chatbots the test questions,
// one conversation at a time, and shows every answer with automatic hints.
// Same lock as the other /lab pages. Nothing is stored (Shahrokh, 31 Dec 2026).
const express = require("express");
const path = require("path");
const { requireAdminAuth, hasValidAdminSession, isAdminAvailable } = require("../admin-auth");
const { rateLimit } = require("../rate-limit");
const { getReply } = require("../reply-engine");
const { getSpecialReply, problemText } = require("../special-chat");
const { getMindReply } = require("../mind-chat");
const { familyStateForAge } = require("./other-issue");
const { checks, words } = require("../eval-checks");

const SETS = {
  main: require("../../tests/eval-questions.json"),
  hard: require("../../tests/eval-hard-questions.json"),
  again: require("../../tests/eval-again.json"),
  special: require("../../tests/eval-special.json"),
  mind: require("../../tests/eval-mind.json"),
  clinic: require("../../tests/eval-clinic.json")
};
// The questions of the side-by-side test: answered ones only, two with a
// follow-up ("it didn't work"), one with the parent's own guilt.
const COMPARE = [["hard", "H01"], ["hard", "H16"], ["hard", "H20"], ["hard", "H21"], ["main", "E06"], ["main", "E09"], ["main", "E12"], ["main", "E17"], ["main", "E30"], ["main", "E44"], ["main", "E46"], ["main", "E49"]];
const router = express.Router();
const LAB_DIR = path.join(__dirname, "..", "..", "lab");
const FILES = { "": "test.html", "test.js": "test.js", "mind.css": "mind.css" };
const limiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 200, keyFn: (req) => req.ip, message: "Too many test questions in an hour. Please wait." });

router.get(["/lab/test", "/lab/test/:file"], (req, res) => {
  const name = req.params.file || "";
  if (!isAdminAvailable || !Object.prototype.hasOwnProperty.call(FILES, name)) return res.status(404).end();
  if (!hasValidAdminSession(req)) return name ? res.status(401).end() : res.redirect("/admin.html");
  res.set("X-Robots-Tag", "noindex, nofollow");
  res.set("Cache-Control", "no-store");
  res.sendFile(path.join(LAB_DIR, FILES[name]));
});

router.get("/api/lab/test/questions", requireAdminAuth, (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(Object.assign({ compare: COMPARE }, Object.fromEntries(Object.entries(SETS).map(([k, v]) => [k, v.map((c) => ({ id: c.id, topic: c.topic, turns: c.turns, expect: c.expect || c.note || "" }))]))));
});

router.post("/api/lab/test/run", requireAdminAuth, limiter, async (req, res) => {
  const b = req.body || {};
  const set = Object.prototype.hasOwnProperty.call(SETS, b.set) ? SETS[b.set] : [];
  const c = set.find((x) => x.id === b.id);
  if (!c) return res.status(400).json({ error: "Unknown test question." });
  try {
    const history = [], answers = [];
    let refs = [], prev = null;
    for (let i = 0; i < c.turns.length; i++) {
      const q = c.turns[i], t0 = Date.now(), trace = [];
      history.push({ role: "user", content: q });
      const out = c.topic === "mind" ? await getMindReply(history) : c.topic
        ? await getSpecialReply(c.topic, history, c.mode)
        : await getReply({ history: history.slice(-11), familyState: familyStateForAge(c.age), refs, next: b.writer === "next", trace });
      const notes = c.topic
        ? (out.checked === false ? ["The checker was not satisfied: " + (out.problems || []).join("; ")] : [])
        : checks(c, i, q, out, prev);
      const src = (out.studies && out.studies.length ? out.studies : out.sources) || [];
      answers.push({ question: q, reply: out.reply, kind: out.kind, words: words(out.reply || ""), seconds: Math.round((Date.now() - t0) / 1000), steps: trace, notes, sources: src.map((s) => [s.org, s.title].filter(Boolean).join(": ")) });
      history.push({ role: "assistant", content: out.reply || "" });
      refs = (out.studies || []).map((s) => s.id).filter(Boolean);
      prev = out.reply || "";
    }
    res.json({ answers });
  } catch (err) {
    console.error("test-lab error:", err.status || "", err.code || "", err.message);
    res.status(500).json({ error: problemText(err) });
  }
});

module.exports = router;
