// A small, fixed, hand-curated library of reputable general-audience
// child-development and parenting organizations — NOT a per-claim citation
// system. pwl7's reply pipeline (see reply-engine.js/prompt.js) doesn't do
// retrieval against a paper database, so asking the model to invent a
// specific study/URL for each individual sentence it writes would risk
// showing real parents fabricated citations. Instead, every reply is
// tagged — by a deterministic keyword match against the ROUTER's own topic
// classification (see sourcesForHints below), never by the model
// free-associating — with 1-3 real, stable ORGANIZATION links whose
// published guidance covers the general topic the reply addressed. That's
// an honest "this kind of guidance draws on..." pointer, not a claim that
// a specific sentence came from a specific study.
//
// Every URL below was hand-checked live on 2026-09-09. Keep this list
// small and only add an organization here once its URL has been verified.

// `logo` points at a real, current logo asset for each organization (saved
// under public/images/sources/), captured directly from that org's own live
// site on 2026-09-13. This is a deliberate change from the original
// monogram-badge treatment: Avi asked for the actual source logos instead of
// invented icons. Showing a real org's mark next to pwl7's brand can read as
// a formal endorsement/partnership that doesn't exist (these orgs just
// publish guidance pwl7's framework draws on) — the landing page pairs the
// grid with a small disclaimer line (`sources-disclaimer` in index.html)
// making clear these are referenced sources, not partners or endorsers, to
// keep this an honest, standard "as referenced" credit rather than a claimed
// affiliation. `monogram` is kept as a legacy fallback (e.g. for alt text or
// if an image fails to load) but is no longer the primary visual.
const SOURCES = {
  aap: {
    id: "aap",
    org: "American Academy of Pediatrics",
    title: "HealthyChildren.org",
    url: "https://www.healthychildren.org",
    monogram: "AAP",
    logo: "/images/sources/aap.png"
  },
  cdc_parenting: {
    id: "cdc_parenting",
    org: "CDC",
    title: "Positive Parenting Tips (by age)",
    url: "https://www.cdc.gov/child-development/positive-parenting-tips/index.html",
    monogram: "CDC",
    logo: "/images/sources/cdc_parenting.png"
  },
  zerotothree: {
    id: "zerotothree",
    org: "ZERO TO THREE",
    title: "Early childhood development resources",
    url: "https://www.zerotothree.org",
    monogram: "0–3",
    logo: "/images/sources/zerotothree.png"
  },
  gottman: {
    id: "gottman",
    org: "The Gottman Institute",
    title: "Emotion-coaching research",
    url: "https://www.gottman.com",
    monogram: "TGI",
    logo: "/images/sources/gottman.png"
  },
  positive_discipline: {
    id: "positive_discipline",
    org: "Positive Discipline",
    title: "Research-backed positive discipline tools",
    url: "https://www.positivediscipline.com",
    monogram: "PD",
    logo: "/images/sources/positive_discipline.png"
  },
  circle_of_security: {
    id: "circle_of_security",
    org: "Circle of Security International",
    title: "Attachment-based parenting",
    url: "https://www.circleofsecurityinternational.com",
    monogram: "COS",
    logo: "/images/sources/circle_of_security.png"
  },
  sleep_foundation: {
    id: "sleep_foundation",
    org: "Sleep Foundation",
    title: "Children's sleep guidance",
    url: "https://www.sleepfoundation.org",
    monogram: "SF",
    logo: "/images/sources/sleep_foundation.png"
  },
  common_sense_media: {
    id: "common_sense_media",
    org: "Common Sense Media",
    title: "Kids & screen time guidance",
    url: "https://www.commonsensemedia.org",
    monogram: "CSM",
    logo: "/images/sources/common_sense_media.png"
  },
  child_mind: {
    id: "child_mind",
    org: "Child Mind Institute",
    title: "Child behavior & mental health resources",
    url: "https://childmind.org",
    monogram: "CMI",
    logo: "/images/sources/child_mind.png"
  }
};

const MAX_SOURCES = 3;

// Ordered [regex, sourceIds] buckets, most specific first, checked against
// the router's own topic classification text (see sourcesForHints). The
// first buckets that match contribute their sources, until MAX_SOURCES is
// hit; if nothing matches, FALLBACK_SOURCE_IDS covers the app's own
// love-first/attachment framing.
const TOPIC_RULES = [
  [/tantrum|meltdown|big feeling|overwhelm|dysregulat|\bemotion|\bcry\b|crying|scream/i, ["gottman", "zerotothree"]],
  [/bed ?time|\bsleep|\bnap\b|night ?time|wakes? up|waking/i, ["sleep_foundation", "cdc_parenting"]],
  [/\bscreen|ipad|tablet|\btv\b|video ?game|\bphone|social media|\bmedia\b/i, ["common_sense_media", "aap"]],
  [/sibling|brother|sister|\bfight/i, ["child_mind", "zerotothree"]],
  [
    /discipline|boundary|boundaries|consequence|behavior|misbehav|defian|power struggle|\blimit/i,
    ["positive_discipline", "aap"]
  ],
  [/picky|eating|\bfood|mealtime|potty|toilet|diaper/i, ["aap", "zerotothree"]],
  [/infant|newborn|\bbaby|safe sleep|choking|car seat|poison|injur/i, ["aap", "cdc_parenting"]],
  [/divorce|separation|co-?parent|grief|death|\bdied|bully|bullied/i, ["child_mind", "aap"]],
  [/develop|milestone|age.appropriate|\bstage\b/i, ["cdc_parenting", "aap"]]
];

const FALLBACK_SOURCE_IDS = ["circle_of_security", "gottman"];

function sourcesForText(text) {
  if (!text) return [];
  const ids = [];
  for (const [regex, sourceIds] of TOPIC_RULES) {
    if (ids.length >= MAX_SOURCES) break;
    if (!regex.test(text)) continue;
    for (const id of sourceIds) {
      if (!ids.includes(id)) ids.push(id);
    }
  }
  if (ids.length === 0) {
    for (const id of FALLBACK_SOURCE_IDS) ids.push(id);
  }
  return ids.slice(0, MAX_SOURCES).map((id) => SOURCES[id]);
}

// hints: free-text strings describing what the reply was about — the
// router's own classification (primary_situation, secondary_situations,
// relevant_protocol) in real mode, or the demo-mode matched topic label.
// Always something the app already classified, never the parent's raw
// message text directly, so a parent can't steer which orgs get cited by
// how they phrase a question.
function sourcesForHints(hints) {
  return sourcesForText((hints || []).filter(Boolean).join(" "));
}

function allSources() {
  return Object.values(SOURCES);
}

// Specific research and guidance behind each topic (17 Dec 2026): the same
// hand-checked papers and pages the question library already cites
// (copied from public/landing-library.js REFS into research-studies.json).
// Picked the same deterministic way as the organizations above, from the
// router's own topic classification; the AI never writes a citation, so a
// parent is never shown a made-up study. Shown as "research behind this
// kind of advice", not as a claim that each sentence came from one paper.
const STUDIES = require("./research-studies.json");
const MAX_STUDIES = 3;
const STUDY_RULES = [
  [/tantrum|meltdown|big feeling|overwhelm|dysregulat|\bemotion|\bcry\b|crying|scream|anger|angry/i, ["gottman", "naming", "tantrum"]],
  [/anxi|worr|fear|scared|nervous|shy/i, ["space", "gottman"]],
  [/bed ?time|\bsleep|\bnap\b|night ?time|wakes? up|waking/i, ["mindell", "aasm"]],
  [/\bscreen|ipad|tablet|\btv\b|video ?game|\bphone|social media|\bmedia\b/i, ["media"]],
  [/adhd|attention|hyperactiv|impulsiv/i, ["adhd", "abct"]],
  [/autis|autism|spectrum/i, ["autism", "ndbi"]],
  [/disab|down syndrome|deaf|hearing|blind|vision|iep|504|special need/i, ["dd", "iep"]],
  [/discipline|boundary|boundaries|consequence|behavior|misbehav|defian|power struggle|\blimit|hit|bit(e|ing)|sibling/i, ["discipline", "abct"]],
  [/picky|eating|\bfood|mealtime/i, ["picky"]],
  [/potty|toilet/i, ["potty"]],
  [/infant|newborn|\bbaby|safe sleep/i, ["safesleep", "serve"]],
  [/bully|bullied/i, ["bully"]],
  [/develop|milestone|talk(ing)? late|speech|language/i, ["actearly", "serve"]],
  [/praise|motivat|homework|effort/i, ["dweck"]]
];

function studiesForHints(hints) {
  const text = (hints || []).filter(Boolean).join(" ");
  if (!text) return [];
  const ids = [];
  for (const [regex, keys] of STUDY_RULES) {
    if (ids.length >= MAX_STUDIES) break;
    if (!regex.test(text)) continue;
    for (const k of keys) if (STUDIES[k] && !ids.includes(k)) ids.push(k);
  }
  return ids.slice(0, MAX_STUDIES).map((k) => ({ title: STUDIES[k][0], url: STUDIES[k][1] }));
}

module.exports = { sourcesForHints, studiesForHints, allSources };
