// Admin-only autism, ADHD, Down syndrome, childhood anxiety, dyslexia, speech delay, social media, depression, bullying, and alcohol and drugs chatbots
// (src/special-chat.js), at /lab/autism, /lab/adhd, /lab/down, /lab/anxiety, /lab/dyslexia, /lab/speech, /lab/social, /lab/depression, /lab/bullying and /lab/substance, for Shahrokh and, after him, a
// doctor to check. Same lock as /lab/mind: needs the admin login, not
// linked from the site, noindex. Conversations are not stored; only an
// answer someone marks Correct / Needs a change is saved (autism_reviews,
// for all topics; no user data). /lab/confidence (1 Jan 2027) is for adults,
// about themselves, next to Minds With Love. /lab/adults and /lab/children (31 Dec 2026)
// are the tools for doctors only.
const express = require("express");
const path = require("path");
const { requireAdminAuth, hasValidAdminSession, isAdminAvailable } = require("../admin-auth");
const { rateLimit } = require("../rate-limit");
const { db } = require("../db");
const { TOPICS, getSpecialReply, translateText, problemText } = require("../special-chat");

const router = express.Router();
const LAB_DIR = path.join(__dirname, "..", "..", "lab");
const PATHS = Object.keys(TOPICS).join("|");
const fileFor = (topic, name) => ({ "": TOPICS[topic].clinic ? "special/clinic.html" : TOPICS[topic].self ? "special/confidence.html" : "special/special.html", "practice.js": TOPICS[topic].self ? "special/practice.js" : undefined, "rules.json": TOPICS[topic].self ? "special/confidence-rules.json" : undefined, "special.js": "special/special.js", "special.css": "special/special.css", "mind.css": "mind.css", "lang.js": "lang.js", "signs.js": TOPICS[topic].clinic ? "special/signs.js" : undefined, "signs.json": TOPICS[topic].clinic ? "special/signs.json" : undefined, "library.json": `special/${topic}-library.json`, "daily.json": TOPICS[topic].clinic ? undefined : `special/${topic}-daily.json` })[name];
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 40, keyFn: (req) => req.ip, message: "Too many messages in a short time. Please wait a few minutes." });

router.get([`/lab/:topic(${PATHS})`, `/lab/:topic(${PATHS})/:file`], (req, res) => {
  const file = /^[a-z.]*$/.test(req.params.file || "") && fileFor(req.params.topic, req.params.file || "");
  if (!isAdminAvailable || typeof file !== "string") return res.status(404).end();
  if (!hasValidAdminSession(req)) return req.params.file ? res.status(401).end() : res.redirect("/admin.html");
  res.set("X-Robots-Tag", "noindex, nofollow");
  res.set("Cache-Control", "no-store");
  res.sendFile(path.join(LAB_DIR, file));
});

router.get(`/api/lab/special/:topic(${PATHS})/sources`, requireAdminAuth, (req, res) => {
  res.set("Cache-Control", "no-store");
  const T = TOPICS[req.params.topic];
  res.json({ title: T.title, clinic: Boolean(T.clinic), entries: T.sources.map(({ match, ...s }) => s) });
});

router.post(`/api/lab/special/:topic(${PATHS})/chat`, requireAdminAuth, limiter, async (req, res) => {
  try {
    res.json(await getSpecialReply(req.params.topic, req.body && req.body.history, req.body && req.body.mode));
  } catch (err) {
    if (err.message === "Empty message") return res.status(400).json({ error: "Please type a question." });
    console.error("special-lab error:", err.status || "", err.code || "", err.message);
    res.status(500).json({ error: problemText(err) });
  }
});

// The Translate button of every private page (Shahrokh, 31 Dec 2026).
const trLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 60, keyFn: (req) => "tr:" + req.ip, message: "Too many translations in a short time. Please wait a few minutes." });
router.post("/api/lab/translate", requireAdminAuth, trLimiter, async (req, res) => {
  try {
    res.json({ text: await translateText(req.body && req.body.text, req.body && req.body.lang) });
  } catch (err) {
    if (err.message === "Bad request") return res.status(400).json({ error: "This text can't be translated." });
    if (err.message === "No key") return res.status(503).json({ error: "Translation works only on the live site." });
    if (err.message === "Incomplete translation") return res.status(502).json({ error: "The translation came back incomplete. Please try again." });
    console.error("translate error:", err.status || "", err.code || "", err.message);
    res.status(500).json({ error: problemText(err) });
  }
});

const text = (v, n) => String(v == null ? "" : v).trim().slice(0, n);
router.post(`/api/lab/special/:topic(${PATHS})/review`, requireAdminAuth, (req, res) => {
  const b = req.body || {};
  const r = { question: text(b.question, 4000), answer: text(b.answer, 12000), mode: b.mode === "doctor" ? "doctor" : "parent", reviewer: text(b.reviewer, 120), note: text(b.note, 6000) };
  if (!r.question || !r.answer || !["correct", "change"].includes(b.verdict)) return res.status(400).json({ error: "Bad request." });
  if (!r.reviewer) return res.status(400).json({ error: "Please write the reviewer's name first." });
  if (b.verdict === "change" && !r.note) return res.status(400).json({ error: "Please write what should change." });
  const sources = (Array.isArray(b.sources) ? b.sources : []).filter((x) => typeof x === "string").slice(0, 10);
  const out = db.prepare("INSERT INTO autism_reviews (topic, question, answer, mode, sources, verdict, reviewer, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(req.params.topic, r.question, r.answer, r.mode, JSON.stringify(sources), b.verdict, r.reviewer, r.note);
  res.json({ ok: true, id: Number(out.lastInsertRowid) });
});

router.get(`/api/lab/special/:topic(${PATHS})/reviews`, requireAdminAuth, (req, res) => {
  const rows = db.prepare("SELECT id, question, answer, mode, sources, verdict, reviewer, note, created_at FROM autism_reviews WHERE topic = ? ORDER BY id DESC").all(req.params.topic);
  res.set("Cache-Control", "no-store");
  if (req.query.format === "csv") {
    // A leading = + - @ would run as a formula when opened in Excel.
    const esc = (v) => { const s = String(v == null ? "" : v); return `"${(/^[=+\-@\t\r]/.test(s) ? "'" + s : s).replace(/"/g, '""')}"`; };
    const cols = ["created_at", "verdict", "reviewer", "mode", "question", "answer", "note"];
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${req.params.topic}-reviews.csv"`);
    return res.send("\uFEFF" + [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n"));
  }
  res.json({ reviews: rows });
});

module.exports = router;
