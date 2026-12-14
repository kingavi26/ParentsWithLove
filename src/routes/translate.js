const express = require("express");
const { rateLimit, byIp } = require("../rate-limit");
const { LANGUAGES, translateTexts } = require("../translate");

const router = express.Router();

// Limits per request. The page sends ~30 short strings at a time; a single
// question-library answer can be a couple of thousand characters.
const MAX_TEXTS = 40;
const MAX_TEXT_LEN = 6000;
const MAX_TOTAL_LEN = 20000;

// Public on purpose (anyone can switch the home page's language). Cached
// strings are cheap; the per-IP limit plus the daily cap in src/translate.js
// keep uncached text from running up the OpenAI bill.
const translateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 400,
  keyFn: byIp,
  message: "Too many translation requests. Please try again later."
});

router.get("/languages", (req, res) => {
  res.json({
    languages: Object.keys(LANGUAGES).map((code) => ({
      code,
      name: LANGUAGES[code].native,
      rtl: Boolean(LANGUAGES[code].rtl)
    }))
  });
});

router.post("/translate", translateLimiter, async (req, res) => {
  const lang = String((req.body && req.body.lang) || "");
  const texts = req.body && req.body.texts;
  if (!LANGUAGES[lang]) return res.status(400).json({ error: "Unknown language." });
  if (!Array.isArray(texts) || !texts.length || texts.length > MAX_TEXTS) {
    return res.status(400).json({ error: "Send between 1 and " + MAX_TEXTS + " texts." });
  }
  let total = 0;
  for (const t of texts) {
    if (typeof t !== "string" || !t.trim() || t.length > MAX_TEXT_LEN) {
      return res.status(400).json({ error: "Invalid text." });
    }
    total += t.length;
  }
  if (total > MAX_TOTAL_LEN) return res.status(400).json({ error: "Too much text in one request." });

  const result = await translateTexts(lang, texts);
  res.json(result);
});

module.exports = router;
