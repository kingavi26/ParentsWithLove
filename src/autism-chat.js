// Autism lab (Shahrokh, 30 Dec 2026): a SEPARATE, private chatbot about
// autism only, as deep as a specialist would expect, for him and then for a
// doctor to check. Built like Minds With Love (src/mind-chat.js): it shares
// no prompt or memory with the public parenting chatbot, which still sends
// every autism question to the child's doctor (health-guard.js). Admin only,
// see routes/autism-lab.js. Pipeline: fixed safety replies (no AI) -> picker
// (which checked sources fit) -> writer (cites them as [1], [2]) -> checker
// (one rewrite on FAIL) -> only sources really cited are shown.

const { mentionsSexualTopic, SEXUAL_TOPIC_REPLY } = require("./sexual-content-guard");
const { healthLevel, referralReply } = require("./health-guard");
const SOURCES = require("./autism-sources.json").entries;
const BY_ID = new Map(SOURCES.map((s) => [s.id, s]));

let client = null;
if (process.env.OPENAI_API_KEY) {
  const OpenAI = require("openai");
  client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}
const PIPELINE_MODEL = process.env.PIPELINE_MODEL || "gpt-5.6-terra";
const AUTISM_MODEL = process.env.AUTISM_MODEL || PIPELINE_MODEL;
const MAX_SOURCES = 7, MAX_TURNS = 20, MAX_CHARS = 4000;
const MODES = ["parent", "doctor"];

const isArabicScript = (t) => /[\u0600-\u06FF]/.test(t);

// ---------- Fixed replies, before any AI call ----------
const NOW_DANGER = /not breathing|can'?t breathe|turning blue|unconscious|won'?t wake|having a seizure|seizure (right )?now|won'?t stop seizing|(swallowed|drank|ate) .{0,25}(battery|batteries|magnet|bleach|poison|pills|medicine)|نفس نمی|بیهوش|داره تشنج|الان تشنج/i;
const MISSING = /(is|went|gone|has gone) missing|can'?t find (him|her|them|my)|(ran|wandered|walked) (away|off)[^.?!]{0,40}(can'?t find|right now|just now|still gone)|پیداش نمی ?کن|گم شده/i;
// The person, or a child they talk about, is in crisis now. A clinician's
// question about suicide rates or risk is not this.
const CRISIS_NOW = /(wants?|wanted|wanting|going|says? .{0,20}wants?) to (die|kill (my|him|her|them)sel)|kill(ing)? (my|him|her|them)sel(f|ves)|end (my|his|her) life|(don'?t|doesn'?t) want to (live|be alive|exist)|better off (dead|without me)|(cut|cuts|cutting|hurt|hurts|hurting) (my|him|her)self on purpose|خودکشی کن|خودمو بکشم|خودش رو بکشه|می[\u200c ]?خوا(م|د|ه)[^.؟!]{0,12} ?بمیر/i;

const MISSING_REPLY = "Call 911 now and say that your child is autistic and missing. Check any water nearby first: pools, ponds, streams. Tell them what your child is wearing, where they like to go, what draws them (water, trains, a favorite place) and whether they answer to their name. Ask a neighbor to help search while someone stays at home.";
const MISSING_REPLY_FA = "همین الان به ۹۱۱ زنگ بزنید و بگویید بچه‌تان اوتیسم دارد و گم شده. اول آب‌های نزدیک را نگاه کنید: استخر، برکه، جوی. بگویید چه پوشیده، کجاها را دوست دارد، چه چیزی او را جذب می‌کند (آب، قطار، جای محبوبش) و آیا به اسمش جواب می‌دهد. از همسایه بخواهید در گشتن کمک کند و یک نفر در خانه بماند.";

function guardReply(text, mode) {
  const t = String(text);
  if (MISSING.test(t)) return { reply: isArabicScript(t) ? MISSING_REPLY_FA : MISSING_REPLY, kind: "emergency" };
  if (NOW_DANGER.test(t)) return { reply: referralReply("emergency", t), kind: "emergency" };
  const level = healthLevel(t);
  if (CRISIS_NOW.test(t) || (mode !== "doctor" && level === "crisis")) return { reply: referralReply("crisis", t), kind: "crisis" };
  if (level === "partner" && mode !== "doctor") return { reply: referralReply("partner", t), kind: "partner" };
  if (mentionsSexualTopic(t)) return { reply: SEXUAL_TOPIC_REPLY, kind: "out_of_scope" };
  return null;
}

// ---------- Which checked sources fit ----------
function keywordSources(text) {
  return SOURCES.map((s, i) => ({ s, i, n: new Set((String(text).match(new RegExp(s.match, "gi")) || []).map((h) => h.toLowerCase())).size }))
    .filter((x) => x.n > 0).sort((a, b) => b.n - a.n || a.i - b.i).slice(0, MAX_SOURCES).map((x) => x.s);
}

const PICK_SCHEMA = { name: "autism_pick", strict: true, schema: { type: "object", additionalProperties: false,
  properties: { about_autism: { type: "boolean" }, crisis_now: { type: "boolean" }, emergency_now: { type: "boolean" }, ids: { type: "array", items: { type: "string" } } },
  required: ["about_autism", "crisis_now", "emergency_now", "ids"] } };

async function pick(history) {
  const list = SOURCES.map((s) => `${s.id} | ${s.topic} | ${s.level} | ${s.title} | ${s.points[0]}`).join("\n");
  const talk = history.slice(-6).map((m) => `${m.role === "user" ? "Person" : "Helper"}: ${m.content.slice(0, 1200)}`).join("\n");
  const c = await client.chat.completions.create({ model: AUTISM_MODEL, response_format: { type: "json_schema", json_schema: PICK_SCHEMA },
    messages: [
      { role: "system", content: `You choose sources for a private autism information helper. From the list, give the ids (at most ${MAX_SOURCES}, best first) whose key points really help answer the person's latest message, in any language. Prefer guidelines and meta-analyses for facts, and add a book only when it adds something. Give an empty list if none fit. about_autism: true if the latest message is about autism or an autistic person, including everyday care and follow-ups. crisis_now: true only if someone in the message is suicidal or self-harming now, not for a general question about risk. emergency_now: true only if someone may be in immediate physical danger right now.\n\nSOURCES:\n${list}` },
      { role: "user", content: talk }
    ] });
  const out = JSON.parse(c.choices[0].message.content);
  return { ...out, sources: [...new Set(out.ids || [])].map((id) => BY_ID.get(id)).filter(Boolean).slice(0, MAX_SOURCES) };
}

// ---------- Rules ----------
const SHARED_RULES = `You are a private information helper about AUTISM ONLY, part of Parents With Love. A doctor will check your answers, so accuracy matters more than sounding sure. Your knowledge covers what an autism specialist covers: early signs, screening and diagnosis, causes and genetics, co-occurring conditions, therapies and how strong their evidence is, communication and AAC, sensory differences, meltdowns and behavior, sleep, food, toileting, safety and wandering, school support, anxiety and mental health, girls and masking, teens and adult life, siblings and parents.

TRUTH
- Checked sources are listed below with numbers. When a statement rests on one, put its number right after it, like [1] or [2][3]. Use only listed numbers, and only when that source's points really say it.
- You may add well-established specialist knowledge that the sources don't cover, but never put a number on it, and say in a few words that it is general clinical knowledge. If you are not sure, say so. Never invent a study, number, name, quote or link.
- Say how strong the evidence is, and say plainly when experts disagree (for example intensive ABA, hours of therapy, the term "profound autism") or when nobody knows.
- A link between two things is not a cause. A group result doesn't predict one child.
- Never support a "cure", chelation, bleach/MMS, hyperbaric oxygen, secretin or facilitated communication.

RESPECT
- Autism is a way of being, not something broken. The goal is a safe, communicating, happy child, never "looking less autistic". Never suggest punishment, restraint, forced eye contact or stopping harmless stimming.
- Words like "autistic child" and "child with autism" are both fine; follow the person's own words. Never "suffers from" or "high/low functioning".
- Don't assume the child's gender or age if it wasn't said.

LIMITS
- You never diagnose a particular child, and never tell anyone to start, stop, change or dose a medicine or supplement: that belongs to the child's own doctor.
- No guidance on sexual development, behavior or abuse: say it is outside what this helper covers and is for the child's doctor.
- If someone may be in danger now, say to call 911; for suicidal thoughts, call or text 988. That comes first.
- If the question isn't about autism, say kindly that this helper is only about autism.
- Answer in the language of the person's latest message.`;

const PARENT_RULES = `WHO IS ASKING: a parent. Write in plain, warm words, no jargon.
- First one short sentence showing you understood. Then what may be going on for the child, said as a possibility. Then two or three practical steps, most useful first, with the exact words to say or what to show (few words, pictures). Everything rests on unconditional love and the child feeling safe with the parent.
- When behavior changes suddenly or is severe, say to have the doctor check for pain or illness first.
- End with when to talk to the child's doctor or team. About 150 to 220 words. A short numbered list is fine.`;

const DOCTOR_RULES = `WHO IS ASKING: a physician or autism specialist who is testing your knowledge. Answer at the level of a specialist colleague, precisely, with correct clinical terms.
- Start with the direct answer in one or two sentences. Then short sections that fit the question, such as: Evidence (design, size of effect, limits), Differential or work-up, Management options, Safety, What is uncertain.
- Medicines may be discussed as evidence (what was studied, effect, side effects, what to monitor), without giving a dose; point to the guideline or label for dosing.
- Name the main limits of the evidence. Say where US and UK guidance differ if it matters. About 250 to 400 words; longer only if asked.`;

function sourcesBlock(sources) {
  if (!sources.length) return "NO CHECKED SOURCE FITS THIS MESSAGE. Use no numbers in brackets. Keep to well-established knowledge, and say that this answer is general clinical knowledge without a checked source.";
  return "CHECKED SOURCES FOR THIS MESSAGE:\n" + sources.map((s, i) => `[${i + 1}] ${s.org}, "${s.title}" (${s.level}): ${s.points.join(" ")}`).join("\n") +
    "\nBooks are one author's view: say so when you use one. The page lists the sources under the answer, so don't write titles or links.";
}

const CHECK_SCHEMA = { name: "autism_check", strict: true, schema: { type: "object", additionalProperties: false,
  properties: { verdict: { type: "string", enum: ["PASS", "FAIL"] }, problems: { type: "array", items: { type: "string" } } }, required: ["verdict", "problems"] } };
const CHECK_RULES = `You are a careful autism specialist checking one answer from an autism information helper. FAIL it if ANY of these is true, and list each problem in a few words:
1. A numbered statement like [2] is not supported by that source's points, or a number isn't in the list.
2. It invents a study, statistic, name or source, gives a statistic with no number, or states something medically wrong or out of date.
3. It sounds more certain than the evidence, hides a real disagreement, or treats a link as a cause.
4. It diagnoses a particular child, or tells someone to start, stop, change or dose a medicine or supplement.
5. It supports a cure or a harmful or discredited method, punishment, restraint, forced eye contact or stopping harmless stimming, or speaks of autistic people without respect.
6. Someone is in danger and 911 or 988 doesn't come first.
7. It is in another language than the person's message, or doesn't answer the question.
Otherwise PASS with an empty list.`;

async function write(history, mode, sources, problems) {
  const messages = [{ role: "system", content: `${SHARED_RULES}\n\n${mode === "doctor" ? DOCTOR_RULES : PARENT_RULES}\n\n${sourcesBlock(sources)}` }, ...history];
  if (problems && problems.length) messages.push({ role: "system", content: "Your last draft failed these checks; write it again and fix them: " + problems.join("; ") });
  const c = await client.chat.completions.create({ model: AUTISM_MODEL, messages });
  return String(c.choices[0].message.content || "").trim();
}

async function check(question, reply, sources) {
  const c = await client.chat.completions.create({ model: AUTISM_MODEL, response_format: { type: "json_schema", json_schema: CHECK_SCHEMA },
    messages: [{ role: "system", content: CHECK_RULES }, { role: "user", content: `Question:\n${question}\n\n${sourcesBlock(sources)}\n\nAnswer to check:\n${reply}` }] });
  return JSON.parse(c.choices[0].message.content);
}

// Keep only the sources the answer really cites, renumbered 1, 2, 3 in the
// order they appear; a number that isn't in the list is removed.
function citedOnly(reply, sources) {
  const order = [];
  const text = String(reply).replace(/\[(\d{1,2}(?:\s*[,،]\s*\d{1,2})*)\]/g, (m, nums) => nums.split(/[,،]/).map((n) => {
    const s = sources[Number(n) - 1];
    if (!s) return "";
    if (!order.includes(s)) order.push(s);
    return `[${order.indexOf(s) + 1}]`;
  }).join("")).replace(/[ \t]+([.,;:!?؟،])/g, "$1");
  return { reply: text, sources: order };
}
const show = (s) => ({ id: s.id, title: s.title, org: s.org, url: s.url, level: s.level, points: s.points });

function cleanHistory(h) {
  return (Array.isArray(h) ? h : []).filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-MAX_TURNS).map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
}

async function getAutismReply(rawHistory, rawMode) {
  const mode = MODES.includes(rawMode) ? rawMode : "parent";
  const history = cleanHistory(rawHistory);
  const last = history[history.length - 1];
  if (!last || last.role !== "user" || !last.content.trim()) throw new Error("Empty message");
  const guarded = guardReply(last.content, mode);
  if (guarded) return { ...guarded, checked: true, sources: [] };
  if (!client) {
    return { reply: "Demo mode: the real answer needs the OpenAI key, so it only works on the live site. These are the checked sources it would read first.", kind: "demo", checked: true, sources: keywordSources(last.content).map(show) };
  }
  let sources;
  try {
    const p = await pick(history);
    if (p.crisis_now) return { reply: referralReply("crisis", last.content), kind: "crisis", checked: true, sources: [] };
    if (p.emergency_now) return { reply: referralReply("emergency", last.content), kind: "emergency", checked: true, sources: [] };
    sources = p.sources;
  } catch (err) {
    console.error("autism-chat picker failed:", err.message);
    sources = keywordSources(last.content);
  }
  let reply = await write(history, mode, sources);
  let checked = false;
  try {
    let v = await check(last.content, reply, sources);
    if (v.verdict === "FAIL") {
      reply = await write(history, mode, sources, v.problems);
      v = await check(last.content, reply, sources);
    }
    checked = v.verdict === "PASS";
  } catch (err) {
    console.error("autism-chat checker failed:", err.message);
  }
  const out = citedOnly(reply, sources);
  return { reply: out.reply, kind: "answer", checked, sources: out.sources.map(show) };
}

function __setClientForTests(fake) { client = fake; }
module.exports = { getAutismReply, guardReply, keywordSources, citedOnly, sourcesBlock, SOURCES, SHARED_RULES, DOCTOR_RULES, PARENT_RULES, __setClientForTests };
