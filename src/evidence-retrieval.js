/* Evidence retrieval (Dec 2026 evidence library).
 *
 * Finds the checked key points ("passages") in src/evidence-registry.json
 * that best match a parent's question and/or an answer, by meaning-ish
 * word matching (BM25 with light stemming and a small synonym map). No
 * outside calls, no API key, fully deterministic, so it works in demo mode
 * and can be tested here.
 *
 * Each passage is a short key point taken from the source page and checked
 * by a person on the date in the registry ("passages_checked_on"). They are
 * close summaries of the page, not word-for-word quotes.
 */
const REGISTRY = require("./evidence-registry.json");

const STOP = new Set(("a an the and or but if then so to of in on at for with from by about into over after before " +
  "is are was were be been being am do does did doing have has had having i me my we our you your he him his she her " +
  "they them their it its this that these those what which who whom how when where why can could should would will " +
  "just very really also too not no yes any some all more most much many than as up down out off again once only own " +
  "same other such there here now get gets got go goes going make makes made let lets like want wants say says said " +
  "child children kid kids son daughter year years old month months baby's child's thing things way ways help helps " +
  "tell try tries trying know think need needs one two lot always never every something anything " +
  "age ages right normal okay ok good bad best much often many should could year-old month-old week-old year-olds old-year").split(/\s+/));

// Words that mean roughly the same thing for parenting questions.
const SYN = {
  meltdown: "tantrum", meltdowns: "tantrum", tantrums: "tantrum", outburst: "tantrum", rage: "tantrum",
  hit: "aggress", hits: "aggress", hitting: "aggress", bite: "aggress", bites: "aggress", biting: "aggress",
  kick: "aggress", kicking: "aggress", violent: "aggress", violence: "aggress", aggressive: "aggress", aggression: "aggress",
  lie: "lying", lies: "lying", lied: "lying", liar: "lying",
  scared: "anxiety", afraid: "anxiety", fear: "anxiety", fears: "anxiety", worry: "anxiety", worries: "anxiety",
  worried: "anxiety", anxious: "anxiety", nervous: "anxiety", panic: "anxiety",
  sleep: "sleep", sleeping: "sleep", bedtime: "sleep", nap: "sleep", naps: "sleep", asleep: "sleep", night: "sleep",
  screen: "screen", screens: "screen", phone: "screen", phones: "screen", tablet: "screen", ipad: "screen", tv: "screen",
  video: "screen", gaming: "screen", media: "screen", device: "screen", devices: "screen", scrolling: "screen",
  potty: "toilet", toilet: "toilet", pee: "toilet", poop: "toilet",
  sad: "depress", depressed: "depress", depression: "depress", hopeless: "depress",
  punish: "disciplin", punishment: "disciplin", consequence: "disciplin", consequences: "disciplin", spank: "spank", spanking: "spank",
  timeout: "timeout", "time-out": "timeout", "time-outs": "timeout",
  eat: "eat", eats: "eat", eating: "eat", food: "food", foods: "food", meal: "meal", meals: "meal", picky: "picky",
  talk: "talk", talking: "talk", speech: "speech", words: "word", word: "word",
  feelings: "feeling", feeling: "feeling", emotions: "emotion", emotional: "emotion", angry: "anger", mad: "anger",
  vaccine: "vaccin", vaccines: "vaccin", vaccination: "vaccin", shots: "vaccin", immunization: "vaccin", immunizations: "vaccin",
  teen: "teen", teens: "teen", teenager: "teen", teenage: "teen", adolescent: "teen", adolescents: "teen",
  toddler: "toddler", toddlers: "toddler", preschooler: "preschool", preschoolers: "preschool",
  infant: "baby", infants: "baby", newborn: "baby", newborns: "baby", babies: "baby", baby: "baby",
  divorce: "divorc", divorced: "divorc", separated: "divorc", custody: "divorc",
  died: "death", dying: "death", death: "death", funeral: "death", grief: "death", grieving: "death"
};

function stem(w) {
  if (SYN[w]) return SYN[w];
  if (w.length > 5 && w.endsWith("ing")) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith("ed")) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith("ies")) w = w.slice(0, -3) + "y";
  else if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) w = w.slice(0, -1);
  return SYN[w] || w;
}

function tokens(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[’']/g, "'")
    .match(/[a-z][a-z'-]*/g)
    ?.filter((w) => w.length > 2 && !STOP.has(w) && !/(year|month|week|day)-old/.test(w))
    .map(stem) || [];
}

// Build the index once: one document per passage, plus the source's title
// and summary folded into every passage of that source so topic words count.
const DOCS = [];
for (const [id, e] of Object.entries(REGISTRY.entries)) {
  const header = `${e.title} ${e.short}`;
  const passages = Array.isArray(e.passages) && e.passages.length ? e.passages : e.summary ? [e.summary] : [];
  passages.forEach((p, i) => {
    DOCS.push({ id, n: i, text: p, toks: tokens(`${p} ${header} ${header}`) });
  });
}
const N = DOCS.length;
const DF = new Map();
for (const d of DOCS) for (const t of new Set(d.toks)) DF.set(t, (DF.get(t) || 0) + 1);
const AVG = DOCS.reduce((s, d) => s + d.toks.length, 0) / Math.max(1, N);
const K1 = 1.4, B = 0.75;

function idf(t) {
  const df = DF.get(t) || 0;
  return Math.log(1 + (N - df + 0.5) / (df + 0.5));
}

/** Rank passages for a text. Returns [{id, n, text, score}] best first. */
function searchPassages(text, { limit = 8 } = {}) {
  const q = [...new Set(tokens(text))];
  if (!q.length) return [];
  const out = [];
  for (const d of DOCS) {
    let s = 0;
    const len = d.toks.length;
    for (const t of q) {
      let tf = 0;
      for (const x of d.toks) if (x === t) tf++;
      if (!tf) continue;
      s += idf(t) * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * len) / AVG)));
    }
    if (s > 0) out.push({ id: d.id, n: d.n, text: d.text, score: s });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, limit);
}

/** Best score per source for a text. */
function scoreSources(text) {
  const best = new Map();
  for (const p of searchPassages(text, { limit: 40 })) {
    if (!best.has(p.id) || best.get(p.id).score < p.score) best.set(p.id, p);
  }
  return best;
}

module.exports = { searchPassages, scoreSources, tokens, DOC_COUNT: N };
