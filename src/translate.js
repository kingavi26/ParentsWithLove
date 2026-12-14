// Site translation for the language picker on the home page
// (public/landing-i18n.js). The browser sends the page's visible English
// text in small batches; each string is translated once per language by
// OpenAI and cached forever in the `translations` table, so after the first
// visitor in a language the page comes straight from the database at no
// cost. With no OPENAI_API_KEY (demo mode) nothing is translated and the
// page simply stays in English.

const crypto = require("crypto");
const { db } = require("./db");

// The ten languages offered besides English. Picked for US parents: the
// most-spoken languages at home in the US after English, plus Persian
// (Farsi) for the founder's community. `rtl` flips the page direction.
const LANGUAGES = {
  es: { name: "Spanish", native: "Español" },
  zh: { name: "Simplified Chinese", native: "中文 (简体)" },
  vi: { name: "Vietnamese", native: "Tiếng Việt" },
  tl: { name: "Tagalog (Filipino)", native: "Tagalog" },
  ar: { name: "Arabic", native: "العربية", rtl: true },
  ko: { name: "Korean", native: "한국어" },
  ru: { name: "Russian", native: "Русский" },
  fa: { name: "Persian (Farsi)", native: "فارسی", rtl: true },
  fr: { name: "French", native: "Français" },
  pt: { name: "Portuguese", native: "Português" }
};

const hasRealKey = Boolean(process.env.OPENAI_API_KEY);
let client = null;
if (hasRealKey) {
  const OpenAI = require("openai");
  client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

const TRANSLATE_MODEL =
  process.env.TRANSLATE_MODEL || process.env.PIPELINE_MODEL || process.env.OPENAI_MODEL || "gpt-5.6-terra";

// A ceiling on how much brand-new text the whole site may send to OpenAI
// for translation in one day, so the public endpoint can't be turned into a
// free translation service. Cached text doesn't count against it. The real
// site (page + every library answer in all ten languages) is far below this
// once the cache has warmed up.
const DAILY_NEW_CHAR_CAP = Number(process.env.TRANSLATE_DAILY_CHAR_CAP) || 3000000;
let capDay = "";
let capUsed = 0;

function hashText(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

function languageName(code) {
  return LANGUAGES[code] ? LANGUAGES[code].name : null;
}

const TRANSLATION_SCHEMA = {
  name: "translations",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: { translations: { type: "array", items: { type: "string" } } },
    required: ["translations"]
  }
};

async function callModel(code, texts) {
  const lang = LANGUAGES[code];
  const completion = await client.chat.completions.create({
    model: TRANSLATE_MODEL,
    response_format: { type: "json_schema", json_schema: TRANSLATION_SCHEMA },
    messages: [
      {
        role: "system",
        content:
          `You translate the website of "Parents with Love", a warm, research-informed parenting help service, from English into ${lang.name}. ` +
          `You get a JSON array of text pieces taken from the page, in page order (a piece may be a heading, a button label, part of a sentence next to bold text, or a full answer). ` +
          `Return {"translations": [...]} with exactly one translation per piece, in the same order. ` +
          `Write natural, warm, plain ${lang.name} that an ordinary parent would use, not a word-for-word translation. Keep the meaning exact, and never add, drop or soften advice, safety warnings, ages or numbers. ` +
          `Keep the brand name "Parents with Love", organisation names, phone numbers (such as 911, 988 or 1-800-422-4453), URLs, emoji and leading or trailing punctuation as they are. ` +
          `If a piece is only a name, number or symbol, return it unchanged.`
      },
      { role: "user", content: JSON.stringify(texts) }
    ]
  });
  const parsed = JSON.parse(completion.choices[0].message.content);
  if (!parsed || !Array.isArray(parsed.translations) || parsed.translations.length !== texts.length) {
    throw new Error("translation count mismatch");
  }
  return parsed.translations.map((t) => String(t));
}

/**
 * @param {string} code - one of LANGUAGES' keys
 * @param {string[]} texts - English source strings
 * @returns {Promise<{translations: Array<string|null>, available: boolean}>}
 *   translations[i] is null when that string couldn't be translated right now
 */
async function translateTexts(code, texts) {
  const out = new Array(texts.length).fill(null);
  const select = db.prepare("SELECT translated FROM translations WHERE lang = ? AND src_hash = ?");
  const misses = [];
  texts.forEach((text, i) => {
    const row = select.get(code, hashText(text));
    if (row) out[i] = row.translated;
    else misses.push(i);
  });

  if (!misses.length) return { translations: out, available: true };
  if (!client) return { translations: out, available: false };

  const today = new Date().toISOString().slice(0, 10);
  if (capDay !== today) {
    capDay = today;
    capUsed = 0;
  }
  const missChars = misses.reduce((n, i) => n + texts[i].length, 0);
  if (capUsed + missChars > DAILY_NEW_CHAR_CAP) {
    console.warn("[pwl7] daily translation cap reached; serving English for new text");
    return { translations: out, available: true };
  }
  capUsed += missChars;

  const sources = misses.map((i) => texts[i]);
  let translated;
  try {
    translated = await callModel(code, sources);
  } catch (err) {
    console.error("[pwl7] translation failed:", err.message);
    return { translations: out, available: true };
  }

  const insert = db.prepare(
    "INSERT OR REPLACE INTO translations (lang, src_hash, src, translated) VALUES (?, ?, ?, ?)"
  );
  db.transaction(() => {
    misses.forEach((i, k) => {
      const t = translated[k].trim() ? translated[k] : texts[i];
      out[i] = t;
      insert.run(code, hashText(texts[i]), texts[i], t);
    });
  })();
  return { translations: out, available: true };
}

module.exports = { LANGUAGES, languageName, translateTexts, isTranslationAvailable: hasRealKey };
