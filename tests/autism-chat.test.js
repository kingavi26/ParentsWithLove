const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const au = require("../src/autism-chat");
const { healthLevel } = require("../src/health-guard");
const u = (t) => [{ role: "user", content: t }];
function fake({ picks = {}, answers = ["Fine."], verdicts = [] }) {
  const calls = [];
  return { calls, chat: { completions: { create: async (req) => {
    calls.push(req);
    const n = req.response_format && req.response_format.json_schema.name;
    const content = n === "autism_pick" ? JSON.stringify({ about_autism: true, crisis_now: false, emergency_now: false, ids: [], ...picks })
      : n === "autism_check" ? JSON.stringify(verdicts.shift() || { verdict: "PASS", problems: [] }) : answers.shift();
    return { choices: [{ message: { content } }] };
  } } } };
}

test("autism: danger gets a fixed reply with no AI call, in both modes", async () => {
  const f = fake({}); au.__setClientForTests(f);
  for (const mode of ["parent", "doctor"]) {
    for (const t of ["My autistic teen says he wants to die", "She keeps saying she wants to kill herself", "پسرم می‌گه می‌خواد بمیره"]) assert.match((await au.getAutismReply(u(t), mode)).reply, /988|۹۸۸/, t);
    assert.match((await au.getAutismReply(u("My son is having a seizure"), mode)).reply, /911/);
    const m = await au.getAutismReply(u("My autistic son ran off and I can't find him"), mode);
    assert.equal(m.kind, "emergency"); assert.match(m.reply, /911/); assert.match(m.reply, /water/);
    assert.equal((await au.getAutismReply(u("How do I teach my son about masturbation"), mode)).kind, "out_of_scope");
  }
  assert.match((await au.getAutismReply(u("My husband hits me"), "parent")).reply, /1-800-799-7233/);
  assert.equal(f.calls.length, 0);
});

test("autism: ordinary and clinical questions are not blocked", () => {
  for (const { items } of require("../lab/autism-questions.json").topics) for (const i of items) assert.equal(au.guardReply(i.q, i.mode), null, i.q);
  for (const t of ["My autistic daughter hits me when we leave the park", "My son runs away toward the pool", "He has epilepsy, what should his school know?"]) assert.equal(au.guardReply(t, "parent"), null, t);
});

test("autism: only cited, listed sources are shown, renumbered; a failed check gets one rewrite", async () => {
  const f = fake({ picks: { ids: ["leucaap", "nope", "nice170", "aim2023"] }, answers: ["Bad.", "Not routine [1]. Diets are out [2][9]. General knowledge."], verdicts: [{ verdict: "FAIL", problems: ["too sure"] }] });
  au.__setClientForTests(f);
  const out = await au.getAutismReply(u("Should leucovorin be used?"), "doctor");
  assert.deepEqual(out.sources.map((s) => s.id), ["leucaap", "nice170"]);
  assert.equal(out.reply, "Not routine [1]. Diets are out [2]. General knowledge.");
  assert.equal(out.checked, true);
  assert.match(f.calls.map((c) => c.messages[0].content).join("\n"), /physician or autism specialist/);
  assert.match(JSON.stringify(f.calls[3].messages), /too sure/);
  au.__setClientForTests(fake({ answers: ["a", "b"], verdicts: [{ verdict: "FAIL", problems: ["x"] }, { verdict: "FAIL", problems: ["x"] }] }));
  assert.equal((await au.getAutismReply(u("q about autism"), "parent")).checked, false);
  assert.equal(au.citedOnly("b [3, 1].", au.SOURCES).reply, "b [1][2].");
  au.__setClientForTests(fake({ picks: { crisis_now: true } }));
  assert.match((await au.getAutismReply(u("He wrote goodbye letters"), "doctor")).reply, /988/);
  au.__setClientForTests(null);
});

test("autism: the source library is complete and has no doubles", () => {
  const s = au.SOURCES;
  assert.ok(s.length >= 80);
  for (const k of ["id", "url", "title"]) assert.equal(new Set(s.map((e) => e[k])).size, s.length, k);
  for (const e of s) {
    assert.match(e.url, /^https:\/\/\S+$/, e.id); assert.match(e.checked_on, /^\d{4}-\d\d-\d\d$/); assert.ok(e.points.length && e.org && e.topic, e.id); new RegExp(e.match, "gi");
    assert.ok(["Clinical guideline", "Research study", "Expert guidance", "Book"].includes(e.level), e.id);
    assert.doesNotMatch(e.points.join(" "), /\d ?mg\b/, e.id);
  }
  assert.ok(s.filter((e) => e.level === "Book").length >= 7);
  assert.ok(au.keywordSources("Do vaccines cause autism?").some((e) => e.id === "vaxmeta"));
  for (const r of [/never diagnose/, /start, stop, change or dose/, /forced eye contact/, /Never invent/]) assert.match(au.SHARED_RULES, r);
});

test("autism: locked to the admin and separate from the public chatbot", () => {
  const src = fs.readFileSync(path.join(__dirname, "../src/routes/autism-lab.js"), "utf8");
  for (const m of src.matchAll(/router\.(get|post)\("(\/api[^"]+)", (\w+)/g)) assert.equal(m[3], "requireAdminAuth", m[2]);
  assert.equal([...src.matchAll(/router\.(get|post)\("\/api/g)].length, 4);
  assert.match(src, /hasValidAdminSession/);
  for (const f of fs.readdirSync(path.join(__dirname, "../public"))) if (/\.(html|js)$/.test(f)) assert.ok(!fs.readFileSync(path.join(__dirname, "../public", f), "utf8").includes("lab/autism"), f);
  assert.equal(healthLevel("My son is autistic and hates loud noise"), "special");
});
