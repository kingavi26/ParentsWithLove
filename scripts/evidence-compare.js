// Before/after comparison for the evidence library + RAG upgrade (Dec 2026).
//
//   node scripts/evidence-compare.js sources
//       Offline, no API key. For all 356 library questions, the 50 test
//       conversations (with follow-ups) and the hard questions in
//       tests/eval-hard-questions.json: which checked sources each one gets
//       now, how many get none, and which key points would be given to the AI.
//       Writes docs/eval/evidence-sources-<date>.md.
//
//   node scripts/evidence-compare.js answers [E01 E02 ...]
//       (OPENAI_API_KEY goes in .env)
//       Runs every test conversation TWICE through the real pipeline: once as
//       the live site works today (grounding off) and once with the evidence
//       library (grounding on). Same throwaway database as live-eval, nothing
//       saved to the live site. Writes docs/eval/evidence-answers-<date>.md
//       with both answers side by side, the sources each shows, the support
//       check, and the automatic checks from live-eval. A person (ideally a
//       pediatrician) should read it before EVIDENCE_GROUNDING is turned on.
const fs = require("fs");
const os = require("os");
const path = require("path");
// Read the key from the .env file in the project root, wherever this is run from.
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const mode = process.argv[2] || "sources";
const only = process.argv.slice(3);
const day = new Date().toISOString().slice(0, 10);
const outDir = path.join(__dirname, "..", "docs", "eval");
fs.mkdirSync(outDir, { recursive: true });

const evidence = require("../src/evidence");
const reg = require("../src/evidence-registry.json").entries;
const lib = require("../public/question-library.json");
const convs = require("../tests/eval-questions.json");
const hard = require("../tests/eval-hard-questions.json");

const label = (id) => `${id} (${evidence.LEVEL_LABEL[evidence.levelOf(reg[id])]})`;

if (mode === "sources") {
  const L = [`# Evidence library: which checked sources each question gets — ${day}`, ""];
  const stat = (name, qs) => {
    const none = qs.filter((q) => !evidence.idsForText(q).length);
    return { name, total: qs.length, none: none.length, noneList: none };
  };
  const libQs = lib.map((o) => o.q);
  const convQs = convs.flatMap((c) => c.turns.map((t) => evidence.stripLangPrefix(t)));
  const hardQs = hard.flatMap((c) => c.turns);
  const counts = { research: 0, guideline: 0, guidance: 0 };
  for (const e of Object.values(reg)) counts[e.type] = (counts[e.type] || 0) + 1;
  L.push(`Library: ${Object.keys(reg).length} sources (${counts.research} research studies, ${counts.guideline} clinical guidelines, ${counts.guidance} expert guidance pages), ` +
    `${Object.values(reg).reduce((n, e) => n + (e.passages || []).length, 0)} checked key points.`, "");
  for (const s of [stat("356 library questions", libQs), stat("50 test conversations (all turns)", convQs), stat("Hard new questions (all turns)", hardQs)]) {
    L.push(`- **${s.name}:** ${s.total - s.none}/${s.total} get at least one checked source; ${s.none} get none (answered as general guidance).`);
  }
  L.push("", "## Hard new questions and follow-ups", "");
  for (const c of hard) {
    L.push(`### ${c.id}: ${c.note}`);
    for (const t of c.turns) {
      const ids = evidence.idsForText(t).slice(0, 3);
      L.push(`- **${t}**`, `  - sources: ${ids.length ? ids.map(label).join("; ") : "none → general guidance"}`);
      for (const p of evidence.passagesFor(ids, t).slice(0, 3)) L.push(`  - key point given to the AI [${p.pid}]: ${p.text}`);
    }
    L.push("");
  }
  L.push("## All 356 library questions", "");
  for (const q of libQs) {
    const ids = evidence.idsForText(q).slice(0, 3);
    L.push(`- ${q} → ${ids.length ? ids.join(", ") : "_none_"}`);
  }
  const file = path.join(outDir, `evidence-sources-${day}.md`);
  fs.writeFileSync(file, L.join("\n") + "\n");
  console.log("Wrote", path.relative(process.cwd(), file));
  process.exit(0);
}

if (mode !== "answers") {
  console.error("Usage: node scripts/evidence-compare.js sources | answers [ids]");
  process.exit(1);
}
if (!process.env.OPENAI_API_KEY && !process.env.PWL_EVAL_FAKE) {
  console.error("The answers comparison needs OPENAI_API_KEY (the same key the live site uses). Put it in .env in the project folder. Nothing was run.");
  process.exit(1);
}
process.env.DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pwl-cmp-")), "eval.sqlite");
require("../src/db").initDb();
const engine = require("../src/reply-engine");
const { familyStateForAge } = require("../src/routes/other-issue");

if (process.env.PWL_EVAL_FAKE) {
  // Self-test of this script only: canned replies, no real AI.
  engine.__setClientForTests({ chat: { completions: { create: async (req) => {
    const name = req.response_format && req.response_format.json_schema && req.response_format.json_schema.name;
    const router = { primary_situation: "tantrum", secondary_situations: [], relevant_protocol: "emotion coaching", child_age: null, must_include_in_answer: [], must_not_assume: [], safety_flags: [], parent_reports_failed_attempt: false, serious_topic: false, already_tried: [], needs_clarifying_question: false, clarifying_question: null, extracted_facts: { children: [], topics: [], notes: [] } };
    let content;
    if (name === "router_analysis") content = JSON.stringify(router);
    else if (name === "validator_verdict") content = JSON.stringify({ status: "PASS", failed_rules: [], brief_reason: "" });
    else if (name === "evidence_support") {
      const m = (req.messages[1].content.match(/\[([a-z0-9]+#\d+)\]/) || [])[1];
      content = JSON.stringify({ supported: m ? [m] : [], contradicted: [] });
    } else content = 'Big feelings are normal at this age. Say, "I love you. I won\'t let you hit." Another option is a calm-down corner. If it doesn\'t help, tell me what happened.';
    return { choices: [{ message: { content } }] };
  } } } });
}

const words = (t) => String(t || "").trim().split(/\s+/).filter(Boolean).length;
const cases = [...convs, ...hard].filter((c) => !only.length || only.includes(c.id));

async function run(c, grounded) {
  engine.__setGroundingForTests(grounded);
  const history = [];
  const out = [];
  let refs = [];
  for (const q of c.turns) {
    history.push({ role: "user", content: q });
    const t0 = Date.now();
    let r;
    try {
      r = await engine.getReply({ history: history.slice(-11), familyState: familyStateForAge(c.age === undefined ? null : c.age), refs });
    } catch (err) {
      r = { reply: `ERROR: ${err.message}`, studies: [] };
    }
    out.push({ q, r, ms: Date.now() - t0 });
    history.push({ role: "assistant", content: r.reply || "" });
    refs = (r.studies || []).map((s) => s.id).filter(Boolean);
  }
  return out;
}

(async () => {
  const L = [`# Before/after: today's chatbot vs the evidence library (RAG) — ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`, ""];
  const tot = { off: { turns: 0, words: 0, withSrc: 0, errors: 0 }, on: { turns: 0, words: 0, withSrc: 0, supported: 0, errors: 0 } };
  for (const c of cases) {
    const before = await run(c, false);
    const after = await run(c, true);
    L.push(`## ${c.id}`, `_What a good answer does:_ ${c.expect || c.note || ""}`, "");
    before.forEach((b, i) => {
      const a = after[i];
      for (const [k, x] of [["off", b], ["on", a]]) {
        tot[k].turns++; tot[k].words += words(x.r.reply);
        if ((x.r.studies || []).length) tot[k].withSrc++;
        if (/^ERROR/.test(x.r.reply || "")) tot[k].errors++;
      }
      if ((a.r.studies || []).some((s) => s.supported)) tot.on.supported++;
      L.push(`**Parent:** ${b.q}`, "",
        `**Today (grounding off)** — ${words(b.r.reply)} words, ${(b.ms / 1000).toFixed(1)}s`, "", (b.r.reply || "").split("\n").map((l) => "> " + l).join("\n"), "",
        `Sources: ${(b.r.studies || []).map((s) => s.title).join("; ") || "none"}`, "",
        `**With evidence library (grounding on)** — ${words(a.r.reply)} words, ${(a.ms / 1000).toFixed(1)}s`, "", (a.r.reply || "").split("\n").map((l) => "> " + l).join("\n"), "",
        `Sources the answer was checked against and agrees with: ${(a.r.studies || []).map((s) => `${s.title} (${s.levelLabel || ""})${s.point ? ` — "${s.point}"` : ""}`).join("; ") || "none (general guidance)"}`, "");
    });
    process.stdout.write(`${c.id} done\n`);
  }
  const avg = (k) => (tot[k].turns ? Math.round(tot[k].words / tot[k].turns) : 0);
  L.splice(2, 0,
    `| | Today | With evidence library |`, `|---|---|---|`,
    `| Answers | ${tot.off.turns} | ${tot.on.turns} |`,
    `| Average length (words) | ${avg("off")} | ${avg("on")} |`,
    `| Answers showing sources | ${tot.off.withSrc} | ${tot.on.withSrc} |`,
    `| Answers whose sources passed the support check | n/a | ${tot.on.supported} |`,
    `| Errors | ${tot.off.errors} | ${tot.on.errors} |`, "",
    "Read the answers side by side below. Automatic numbers are hints, not a verdict; a pediatrician should review before grounding is switched on.", "");
  const file = path.join(outDir, `evidence-answers-${day}.md`);
  fs.writeFileSync(file, L.join("\n") + "\n");
  console.log("Wrote", path.relative(process.cwd(), file));
})();
