// Admin-only autism chatbot (src/autism-chat.js) for Shahrokh and, after
// him, a doctor to check. Same lock as /lab/mind: needs the admin login, not
// linked from the site, noindex. Conversations are not stored; only an
// answer someone marks Correct / Needs a change is saved (autism_reviews,
// no user data).
const express = require("express");
const path = require("path");
const { requireAdminAuth, hasValidAdminSession, isAdminAvailable } = require("../admin-auth");
const { rateLimit } = require("../rate-limit");
const { db } = require("../db");
const { getAutismReply } = require("../autism-chat");

const router = express.Router();
const LAB_DIR = path.join(__dirname, "..", "..", "lab");
const FILES = { "": "autism.html", "autism.js": "autism.js", "autism.css": "autism.css", "mind.css": "mind.css", "autism-questions.json": "autism-questions.json" };
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 40, keyFn: (req) => req.ip, message: "Too many messages in a short time. Please wait a few minutes." });

router.get(["/lab/autism", "/lab/autism/:file"], (req, res) => {
  const file = Object.prototype.hasOwnProperty.call(FILES, req.params.file || "") ? FILES[req.params.file || ""] : null;
  if (!isAdminAvailable || !file) return res.status(404).end();
  if (!hasValidAdminSession(req)) return req.params.file ? res.status(401).end() : res.redirect("/admin.html");
  res.set("X-Robots-Tag", "noindex, nofollow");
  res.set("Cache-Control", "no-store");
  res.sendFile(path.join(LAB_DIR, file));
});

router.get("/api/lab/autism-sources", requireAdminAuth, (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ entries: require("../autism-sources.json").entries.map(({ match, ...s }) => s) });
});

router.post("/api/lab/autism-chat", requireAdminAuth, limiter, async (req, res) => {
  try {
    res.json(await getAutismReply(req.body && req.body.history, req.body && req.body.mode));
  } catch (err) {
    if (err.message === "Empty message") return res.status(400).json({ error: "Please type a question." });
    console.error("autism-lab error:", err.message);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

const text = (v, n) => String(v == null ? "" : v).trim().slice(0, n);
router.post("/api/lab/autism-review", requireAdminAuth, (req, res) => {
  const b = req.body || {};
  const r = { question: text(b.question, 4000), answer: text(b.answer, 12000), mode: b.mode === "doctor" ? "doctor" : "parent", reviewer: text(b.reviewer, 120), note: text(b.note, 6000) };
  if (!r.question || !r.answer || !["correct", "change"].includes(b.verdict)) return res.status(400).json({ error: "Bad request." });
  if (!r.reviewer) return res.status(400).json({ error: "Please write the reviewer's name first." });
  if (b.verdict === "change" && !r.note) return res.status(400).json({ error: "Please write what should change." });
  const sources = (Array.isArray(b.sources) ? b.sources : []).filter((x) => typeof x === "string").slice(0, 10);
  const out = db.prepare("INSERT INTO autism_reviews (question, answer, mode, sources, verdict, reviewer, note) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(r.question, r.answer, r.mode, JSON.stringify(sources), b.verdict, r.reviewer, r.note);
  res.json({ ok: true, id: Number(out.lastInsertRowid) });
});

router.get("/api/lab/autism-reviews", requireAdminAuth, (req, res) => {
  const rows = db.prepare("SELECT id, question, answer, mode, sources, verdict, reviewer, note, created_at FROM autism_reviews ORDER BY id DESC").all();
  res.set("Cache-Control", "no-store");
  if (req.query.format === "csv") {
    // A leading = + - @ would run as a formula when opened in Excel.
    const esc = (v) => { const s = String(v == null ? "" : v); return `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
    const cols = ["created_at", "verdict", "reviewer", "mode", "question", "answer", "note"];
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="autism-reviews.csv"');
    return res.send("\uFEFF" + [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n"));
  }
  res.json({ reviews: rows });
});

module.exports = router;
