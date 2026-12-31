// Ask the REAL chatbot all 50 test questions (tests/eval-questions.json),
// including follow-ups, and check every answer automatically.
//
//   node scripts/live-eval.js            (all 50)
//   node scripts/live-eval.js E13 E39    (only some)
// OPENAI_API_KEY goes in .env.
//
// Runs the same pipeline as the live site (router, writer, validator,
// evidence guard, references) on this computer, with a throwaway database,
// so it isn't held back by the site's 8-questions-an-hour limit and saves
// nothing to the live database. Writes docs/eval/live-eval-<date>.md with
// every question, answer, references and the automatic checks, for a person
// to read. The automatic checks are hints, not a verdict: a person (ideally
// a pediatrician) should read the answers.
const fs = require("fs");
const os = require("os");
const path = require("path");
// Read the key from the .env file in the project root, wherever this is run from.
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

if (!process.env.OPENAI_API_KEY) {
  console.error("Needs OPENAI_API_KEY (the same key the live site uses). Put it in .env in the project folder. Nothing was run.");
  process.exit(1);
}
process.env.DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pwl-eval-")), "eval.sqlite");
require("../src/db").initDb();
const engine = require("../src/reply-engine");
const { familyStateForAge } = require("../src/routes/other-issue");

// Self-test of this script only (no real AI): PWL_EVAL_FAKE=1 uses canned replies.
if (process.env.PWL_EVAL_FAKE) {
  engine.__setClientForTests({ chat: { completions: { create: async (req) => {
    const name = req.response_format && req.response_format.json_schema && req.response_format.json_schema.name;
    const router = { primary_situation: "tantrum", secondary_situations: [], relevant_protocol: "emotion coaching", child_age: null, must_include_in_answer: [], must_not_assume: [], safety_flags: [], parent_reports_failed_attempt: false, serious_topic: false, already_tried: [], needs_clarifying_question: false, clarifying_question: null, extracted_facts: { children: [], topics: [], notes: [] } };
    const content = name === "router_analysis" ? JSON.stringify(router) : name === "validator_verdict" ? JSON.stringify({ status: "PASS", failed_rules: [], brief_reason: "" }) : 'At this age, many children feel big feelings. Get down to eye level and say, "I love you. I won\'t let you hit." Another option is a calm-down corner together. If it doesn\'t help, tell me what happened and we\'ll try something else.';
    return { choices: [{ message: { content } }] };
  } } } });
}

const all = require("../tests/eval-questions.json");
const only = process.argv.slice(2);
const cases = only.length ? all.filter((c) => only.includes(c.id)) : all;

const { checks, words } = require("../src/eval-checks");

(async () => {
  const lines = [`# Live chatbot check — ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC`, "", `${cases.length} conversations, model pipeline as on the live site. Automatic checks are hints; read the answers.`, ""];
  let fails = 0, warns = 0, turns = 0;
  for (const c of cases) {
    const history = [];
    let refs = [];
    let prev = null;
    lines.push(`## ${c.id}${c.age !== null && c.age !== undefined ? ` (age box: ${c.age === 0 ? "under 1" : c.age})` : ""}`, `_What a good answer does:_ ${c.expect}`, "");
    for (let i = 0; i < c.turns.length; i++) {
      const q = c.turns[i];
      history.push({ role: "user", content: q });
      const t0 = Date.now();
      let out;
      try {
        out = await engine.getReply({ history: history.slice(-11), familyState: familyStateForAge(c.age), refs });
      } catch (err) {
        out = { reply: `ERROR: ${err.message}`, studies: [] };
      }
      const ms = Date.now() - t0;
      turns++;
      const notes = checks(c, i, q, out, prev);
      fails += notes.filter((x) => x.startsWith("FAIL")).length;
      warns += notes.filter((x) => x.startsWith("WARN")).length;
      lines.push(`**Parent:** ${q}`, "", `**Chatbot** (${words(out.reply || "")} words, ${(ms / 1000).toFixed(1)}s):`, "", (out.reply || "").split("\n").map((l) => "> " + l).join("\n"), "");
      if ((out.studies || []).length) lines.push("References: " + out.studies.map((s) => `[${s.title}](${s.url})`).join("; "), "");
      lines.push(notes.length ? notes.map((x) => `- ${x}`).join("\n") : "- automatic checks: OK", "");
      history.push({ role: "assistant", content: out.reply || "" });
      refs = (out.studies || []).map((s) => s.id).filter(Boolean);
      prev = out.reply || "";
      process.stdout.write(`${c.id}.${i + 1} ${notes.length ? notes.length + " note(s)" : "ok"}\n`);
    }
  }
  lines.splice(3, 0, `**Summary:** ${turns} answers, ${fails} FAIL notes, ${warns} WARN notes.`, "");
  const dir = path.join(__dirname, "..", "docs", "eval");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `live-eval-${new Date().toISOString().slice(0, 10)}.md`);
  fs.writeFileSync(file, lines.join("\n") + "\n");
  console.log(`\n${turns} answers, ${fails} FAIL, ${warns} WARN. Report: ${path.relative(process.cwd(), file)}`);
})();
