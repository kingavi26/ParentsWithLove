const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");
const plan = require("../public/daily-plan.json");
const REG = require("../src/evidence-registry.json").entries;
const { healthLevel } = require("../src/health-guard");
const { mentionsSexualTopic } = require("../src/sexual-content-guard");
const read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

test("daily plan: every card is complete and its source and key point are in the checked registry", () => {
  assert.deepEqual(plan.groups.map((g) => g.id), ["baby", "toddler", "pre", "school", "teen"]);
  for (const g of plan.groups) {
    assert.equal(g.days.length, 10);
    assert.equal(new Set(g.days.map((d) => d.title)).size, 10);
    for (const d of g.days) {
      for (const k of ["title", "do", "say", "easier"]) assert.ok(d[k] && d[k].length < 200, g.id + " " + d.title + " " + k);
      assert.equal(d.source.url, REG[d.source.id].url);
      assert.ok(REG[d.source.id].passages.includes(d.source.point));
    }
  }
});

test("daily plan: stays inside parenting (no health, sleep or sexual topics)", () => {
  for (const g of plan.groups) for (const d of g.days) {
    const t = [d.title, d.do, d.say, d.easier].join(" ");
    assert.ok(!mentionsSexualTopic(t), t);
    assert.doesNotMatch(t, /\b(sleep|bedtime|nap|medicine|dose|fever|vitamin|cure|guarantee)/i);
    for (const s of [d.do, d.say]) assert.ok([null, "topic"].includes(healthLevel(s)), s); // "a snack together" is fine
  }
});

test("public pages: no claims we can't stand behind", () => {
  for (const f of ["index", "chat", "library", "research", "sources", "terms", "daily"]) {
    assert.doesNotMatch(read("public/" + f + ".html"), /hundreds of real|Every answer is written|always point to real help|164 real/i, f);
  }
  assert.match(read("public/sources.html"), /not connected with these organizations/);
});
