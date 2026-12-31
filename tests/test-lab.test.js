const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

test("test page: every route is behind the admin login and nothing is stored", () => {
  const s = read("src/routes/test-lab.js");
  for (const m of s.match(/router\.(get|post)\("\/api[^\n]*/g)) assert.match(m, /requireAdminAuth/);
  assert.match(s, /hasValidAdminSession\(req\)/);
  assert.doesNotMatch(s, /INSERT|UPDATE |require\("\.\.\/db"\)/);
});

test("test questions: ids are unique and the special ones name a real chatbot", () => {
  const { TOPICS } = require("../src/special-chat");
  const all = ["questions", "hard-questions", "special"].flatMap((n) => require(`./eval-${n}.json`));
  assert.equal(new Set(all.map((c) => c.id)).size, all.length);
  for (const c of require("./eval-special.json")) { assert.ok(TOPICS[c.topic], c.id); assert.ok(["parent", "doctor"].includes(c.mode)); }
});

test("privacy page says that public chat questions are saved, as the code does", () => {
  assert.match(read("src/routes/other-issue.js"), /INSERT INTO other_issue_submissions/);
  assert.match(read("public/privacy.html"), /your question and the answer are saved on our server/);
});

test("test page: every side-by-side question exists", () => {
  const src = read("src/routes/test-lab.js").match(/const COMPARE = (\[\[[\s\S]*?\]\]);/)[1];
  const files = { main: "questions", hard: "hard-questions" };
  for (const [set, id] of JSON.parse(src)) assert.ok(require(`./eval-${files[set]}.json`).some((c) => c.id === id), id);
});
