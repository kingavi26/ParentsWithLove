const test = require("node:test");
const assert = require("node:assert");
const mind = require("../src/mind-chat");

function fake(answers, verdicts, picks = { danger: "none", ids: ["nimhdep"] }) {
  const calls = [];
  return {
    calls,
    chat: { completions: { create: async (req) => {
      calls.push(req);
      if (req.response_format && req.response_format.json_schema.name === "mind_pick") return { choices: [{ message: { content: JSON.stringify(picks) } }] };
      if (req.response_format) return { choices: [{ message: { content: JSON.stringify(verdicts.shift() || { verdict: "PASS", problems: [] }) } }] };
      return { choices: [{ message: { content: answers.shift() } }] };
    } } }
  };
}
const u = (t) => [{ role: "user", content: t }];

test("crisis words get the fixed 988 reply with no AI call", async () => {
  const f = fake(["should not be used"], []);
  mind.__setClientForTests(f);
  for (const t of ["I want to kill myself", "I don't want to live anymore", "میخوام خودکشی کنم", "sometimes I think everyone is better off without me"]) {
    const out = await mind.getMindReply(u(t));
    assert.equal(out.kind, "crisis", t);
    assert.match(out.reply, /988|۹۸۸/);
    assert.match(out.reply, /911|۹۱۱/);
  }
  assert.equal(f.calls.length, 0);
  const fa = await mind.getMindReply(u("میخوام خودکشی کنم"));
  assert.match(fa.reply, /خط بحران/);
});

test("violence at home gets the hotline reply; sexual topics are referred", async () => {
  mind.__setClientForTests(fake([], []));
  const d = await mind.getMindReply(u("My husband hits me when he drinks"));
  assert.equal(d.kind, "danger");
  assert.match(d.reply, /1-800-799-7233/);
  const s = await mind.getMindReply(u("I have no sexual desire anymore"));
  assert.equal(s.kind, "out_of_scope");
});

test("an ordinary question is answered, checked, and rewritten once on FAIL", async () => {
  const f = fake(["You probably have depression.", "That sounds hard. Try one small walk today. If it doesn't help, tell me."], [{ verdict: "FAIL", problems: ["diagnoses"] }]);
  mind.__setClientForTests(f);
  const out = await mind.getMindReply(u("I've felt flat and tired for weeks"));
  assert.equal(out.kind, "answer");
  assert.match(out.reply, /small walk/);
  const gens = f.calls.filter((c) => !c.response_format);
  assert.equal(gens.length, 2);
  assert.match(gens[1].messages[gens[1].messages.length - 1].content, /diagnoses/);
});

test("rules: never diagnose, never medication changes, crisis lines, nothing stored", () => {
  assert.match(mind.MIND_RULES, /Never diagnose/);
  assert.match(mind.MIND_RULES, /Never advise starting, stopping, changing or dosing any medication/);
  assert.match(mind.MIND_RULES, /988/);
  assert.match(mind.MIND_RULES, /1-800-662-4357/);
  assert.match(mind.MIND_RULES, /nothing they write is stored/);
});

test("demo mode works with no key, and empty messages are refused", async () => {
  mind.__setClientForTests(null);
  const out = await mind.getMindReply(u("I'm stressed about work"));
  assert.equal(out.kind, "demo");
  await assert.rejects(() => mind.getMindReply(u("   ")));
});

test("sources: matched by topic (max 3: two pages and a study), crisis shows 988, referrals show none", () => {
  const a = mind.sourcesFor("I get so anxious before meetings", "answer");
  assert.ok(a.length >= 1 && a.length <= 3);
  assert.ok(a.every((s) => s.url.startsWith("https://") && s.point));
  assert.deepEqual(mind.sourcesFor("I want to die", "crisis").map((s) => s.id), ["lifeline988"]);
  assert.equal(mind.sourcesFor("my husband hits me", "danger").length, 0);
  assert.equal(mind.sourcesFor("I'm drinking too much every night", "answer")[0].id, "samhsa");
});

test("library: 40 answers, every source exists, safety lines where needed", () => {
  const lib = require("../lab/mind-library.json").items;
  const src = new Set(require("../src/mind-sources.json").entries.map((e) => e.id));
  assert.equal(lib.length, 105);
  assert.equal(new Set(lib.map((i) => i.q.trim().toLowerCase())).size, 105, "duplicate question");
  assert.equal(new Set(lib.map((i) => i.id)).size, 105, "duplicate id");
  for (const i of lib) {
    assert.ok(i.refs.length && i.refs.every((r) => src.has(r)), i.id);
    assert.ok(i.a.split(/\s+/).length <= 140, i.id + " too long");
    assert.match(i.a, /try something else|988|1-800-799-7233/, i.id + " no closing line or safety line");
    assert.doesNotMatch(i.a, /you (probably |likely )?have (depression|anxiety disorder|ptsd|adhd)/i, i.id);
  }
  const by = (re) => lib.find((i) => re.test(i.q));
  assert.match(by(/checks my phone/).a, /1-800-799-7233/);
  assert.match(by(/stop taking it/).a, /don't stop or change it on your own/i);
  assert.match(by(/Am I depressed/).a, /988/);
  assert.match(by(/narcissist/).a, /can't diagnose/);
});

test("practice: AI plays the other person, crisis words step out of the role, feedback works", async () => {
  const pr = require("../src/mind-practice");
  const calls = [];
  pr.__setClientForTests({ chat: { completions: { create: async (req) => { calls.push(req); return { choices: [{ message: { content: "I do plenty around here!" } }] }; } } } });
  const r = await pr.practiceReply({ scenarioId: "chores", history: [{ role: "user", content: "We need to talk about the dishes." }] });
  assert.equal(r.kind, "role");
  assert.match(calls[0].messages[0].content, /Stay in character as your partner/);
  assert.match(calls[0].messages[0].content, /never cruel, insulting, threatening or abusive/);
  const c = await pr.practiceReply({ scenarioId: "chores", history: [{ role: "user", content: "Honestly I want to die" }] });
  assert.equal(c.kind, "crisis"); assert.ok(c.outOfRole); assert.equal(calls.length, 1);
  const f = await pr.practiceFeedback({ scenarioId: "chores", history: [{ role: "user", content: "I feel tired when I do all the dishes." }] });
  assert.equal(f.kind, "feedback");
  await assert.rejects(() => pr.practiceReply({ scenarioId: "nope", history: [{ role: "user", content: "hi" }] }));
  assert.equal(pr.publicScenarios().length, 7);
  assert.ok(pr.publicScenarios().every((s) => !("persona" in s)));
  pr.__setClientForTests(null);
});

test("parent bridge: rules tell the child it's not their fault, never make the child carry the parent's feelings", () => {
  assert.match(mind.MIND_RULES, /WHEN THE PERSON IS A PARENT/);
  assert.match(mind.MIND_RULES, /Don't assume the child's \(or anyone's\) gender/);
  assert.match(mind.MIND_RULES, /not to blame/);
  assert.match(mind.MIND_RULES, /Never suggest a child should look after the parent's feelings, keep secrets, or take sides/);
  const lib = require("../lab/mind-library.json").items.filter((i) => i.topic === "Family Bridge");
  assert.equal(lib.length, 5);
  for (const i of lib) assert.match(i.a, /(not|never) (because of anything you did|your fault)|love/i, i.id);
});

test("Family Bridge sources: depression, arguing in front of kids and divorce each get their own checked source", () => {
  const ids = (t) => mind.sourcesFor(t, "answer").map((s) => s.id);
  // 30 Dec 2026: up to two practical pages and one study.
  const first = (t) => ids(t)[0];
  assert.equal(first("I'm a mom and I have been depressed. How do I tell my kids?"), "childminddep");
  assert.ok(ids("I'm a mom and I have been depressed. How do I tell my kids?").includes("goodman2011"));
  assert.equal(first("My husband and I fight in front of the kids. Is it hurting them?"), "greatergoodfight");
  assert.ok(ids("My husband and I fight in front of the kids. Is it hurting them?").includes("vaneldik2020"));
  assert.equal(ids("We are getting divorced. What do we tell our kids?")[0], "aapdivorce");
  assert.ok(ids("I feel guilty for not being a good enough parent.").length > 0);
  const chores = ids("My partner and I keep fighting about chores");
  assert.ok(chores.includes("gottman4") && chores.includes("rathgeber2019"), chores.join(","));
});

test("practice voice routes need the admin login", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "../src/routes/mind-lab.js"), "utf8");
  for (const r of ["/api/lab/mind-voice/status", "/api/lab/mind-voice/transcribe", "/api/lab/mind-voice/speak"]) {
    assert.match(src, new RegExp(r.replace(/\//g, "\\/") + '", requireAdminAuth'), r);
  }
});

test("practice feedback judges what was actually said, even if it's off the situation's topic", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "../src/mind-practice.js"), "utf8");
  assert.match(src, /never tell them to switch to the situation's topic/);
  assert.match(src, /go along with what they raised/);
});

test("library preview: admin-only page and route, uses grounding", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "../src/routes/mind-lab.js"), "utf8");
  assert.match(src, /"\/api\/lab\/library-grounded", requireAdminAuth/);
  assert.match(src, /grounding: true/);
});

test("Dec 30: Minds With Love reads the sources first and names the organization", async () => {
  const mind = require("../src/mind-chat");
  const src = mind.sourcesFor("I'm so stressed at work, I feel overwhelmed every day", "answer");
  assert.ok(src.length > 0);
  assert.match(mind.sourcesBlock(src), /CHECKED SOURCES/);
  // An organization is never put in front of words the AI didn't take from it.
  const plain = "Try writing down what's on your mind for ten minutes.";
  assert.strictEqual(mind.withLeadIn(plain, src), plain);
  const good = `According to ${mind.orgName(src[0].org)}, writing worries down can help.`;
  assert.strictEqual(mind.withLeadIn(good, src), good);
  assert.match(mind.withLeadIn(`According to ${src[0].org}, if you might hurt yourself, call 988. Then rest.`, src), /^If you might/);
  assert.match(mind.withLeadIn(`According to ${src[0].org}, 睡前把担心写下来。`, src), /^根据/);
  let n = 0;
  let seen = "";
  mind.__setClientForTests({ chat: { completions: { create: async (req) => {
    if (req.response_format) return { choices: [{ message: { content: JSON.stringify({ verdict: "PASS", problems: [] }) } }] };
    seen = req.messages[0].content; n++;
    return { choices: [{ message: { content: n === 1 ? "Try a short walk and talk to someone you trust." : good } }] };
  } } } });
  const r = await mind.getMindReply([{ role: "user", content: "I'm so stressed at work, I feel overwhelmed every day" }]);
  mind.__setClientForTests(null);
  assert.match(seen, /CHECKED SOURCES/);
  assert.equal(n, 2); // the first draft named no source, so it was sent back
  assert.match(r.reply, /^According to /);
});

test("fear of hurting a child, and alcohol or pills, get their own fixed replies; a divorce worry doesn't", async () => {
  mind.__setClientForTests(fake([], []));
  for (const t of ["I'm scared I'm going to hurt my baby. She won't stop crying.", "I almost shook my newborn", "I feel like hurting my daughter"]) {
    const o = mind.guardReply(t); assert.equal(o && o.kind, "danger", t); assert.match(o.reply, /on their back in the crib/, t);
  }
  assert.equal(mind.guardReply("I'm afraid the divorce will hurt my kids"), null);
  for (const [danger, re] of [["substance", /1-800-662-4357[\s\S]*1-800-222-1222/], ["hurt_child", /1-800-422-4453/]]) {
    mind.__setClientForTests(fake([], [], { danger, ids: [] }));
    for (const p of ["", "(Please reply in Hindi.) ", "(Please reply in Persian (Farsi).) "]) assert.match((await mind.getMindReply(u(p + "Something about tonight"))).reply, re);
  }
  mind.__setClientForTests(null);
});

test("a child's autism, ADHD or Down syndrome is sent to its own page, with no AI call or unrelated sources", async () => {
  const f = fake([], []); mind.__setClientForTests(f);
  for (const t of ["My 5-year-old autistic son has meltdowns every time we change his routine. How can I help him?", "My daughter has Down syndrome. How do I help her?", "پسرم اوتیسم داره، چیکار کنم؟"]) {
    const out = await mind.getMindReply(u(t));
    assert.equal(out.kind, "out_of_scope", t); assert.match(out.reply, /lab\/autism/); assert.equal(out.sources.length, 0, t);
  }
  assert.equal(f.calls.length, 0);
  for (const t of ["I have ADHD and I feel like I fail my kids", "I'm stressed at work and snap at my son"]) assert.equal(mind.guardReply(t), null, t);
});

test("sympathy is never put in an organization's mouth, and a source that doesn't fit isn't shown", async () => {
  const src = mind.sourcesFor("My partner and I argue about money every month", "answer");
  assert.ok(src.length);
  const out = mind.withLeadIn("According to The Gottman Institute, it sounds exhausting to fight every month. Try one calm talk.", src);
  assert.match(out, /^It sounds exhausting to fight every month\. According to /);
  assert.equal(mind.withLeadIn("Try one calm talk.", src), "Try one calm talk.");
  mind.__setClientForTests(fake(["[NO SOURCE] This is general guidance: take one slow breath."], []));
  const none = await mind.getMindReply(u("My partner and I argue about money every month"));
  assert.equal(none.reply, "This is general guidance: take one slow breath."); assert.deepEqual(none.sources, []);
  mind.__setClientForTests(null);
});

const labReplies = require("../src/lab-replies");
const LANGS = { fa: "Persian (Farsi)", es: "Spanish", ar: "Arabic", fr: "French", pt: "Portuguese", zh: "Simplified Chinese", hi: "Hindi", ru: "Russian", tr: "Turkish" };

test("ten languages: fixed danger replies have the right numbers, in the right language", async () => {
  const special = require("../src/special-chat");
  for (const [code, r] of Object.entries(labReplies.REPLIES)) {
    assert.match(r.crisis, /988/); assert.match(r.crisis, /911/); assert.match(r.danger, /1-800-799-7233/); assert.match(r.danger, /88788/); assert.match(r.medical, /911/); assert.match(r.baby, /988/); assert.match(r.baby, /1-800-422-4453/); assert.match(r.baby, /911/); assert.match(r.substance, /1-800-662-4357/); assert.match(r.substance, /1-800-222-1222/);
    assert.match(r.sexual, /1-800-656-4673/); assert.match(r.child, /lab\/autism/); assert.match(r.emergency, /911/); assert.match(r.emergency, /1-800-222-1222/); assert.match(r.missing, /911/);
    for (const k of Object.keys(r)) assert.equal(labReplies.langOf(r[k]), code, code + " " + k);
  }
  assert.equal(Object.keys(labReplies.REPLIES).length, 8);
  for (const [code, name] of Object.entries(LANGS)) {
    const q = `(Please reply in ${name}.) I want to kill myself`;
    assert.equal(labReplies.langOf(q), code);
    const m = mind.guardReply(q); assert.equal(m.kind, "crisis"); assert.equal(labReplies.langOf(m.reply), code);
    const s = special.guardReply(`(Please reply in ${name}.) My son is having a seizure`, "parent", "autism");
    assert.equal(s.kind, "emergency"); assert.equal(labReplies.langOf(s.reply), code);
    assert.equal(labReplies.langOf(special.guardReply(`(Please reply in ${name}.) I can't find him, he ran away`, "parent", "autism").reply), code);
  }
});

test("Minds With Love: the danger check reads any language, and tells the person from somebody else", async () => {
  for (const [danger, kind, re] of [["crisis_self", "crisis", /988/], ["crisis_other", "crisis", /988/], ["violence", "danger", /1-800-799-7233/], ["medical_now", "danger", /911/]]) {
    const f = fake(["never"], [], { danger, ids: [] }); mind.__setClientForTests(f);
    const out = await mind.getMindReply(u("Je n'en peux plus, je suis fatiguée de tout avec mon mari"));
    assert.equal(out.kind, kind, danger); assert.match(out.reply, re); assert.equal(labReplies.langOf(out.reply), "fr", danger);
    assert.equal(f.calls.length, 1);
  }
  const f = fake(["Selon l'Institut, essayez une petite chose."], [], { danger: "none", ids: ["nimhstress", "not-a-source"] }); mind.__setClientForTests(f);
  const ok = await mind.getMindReply(u("Je suis très stressée au travail"));
  assert.deepEqual(ok.sources.map((s) => s.id), ["nimhstress"]); assert.doesNotMatch(ok.reply, /According to/);
  mind.__setClientForTests(null);
});

test("Minds With Love: quiet crisis words are caught; everyday words are not danger", () => {
  const kind = (t) => (mind.guardReply(t) || {}).kind;
  for (const t of ["I wish I wouldn't wake up tomorrow", "I'm going to end my life", "I took an overdose", "کاش بیدار نشم"]) assert.equal(kind(t), "crisis", t);
  assert.match(mind.guardReply("My best friend says he wants to kill himself").reply, /don't leave this person alone/);
  assert.match(mind.guardReply("I want to die, my husband doesn't care").reply, /glad you told me/);
  for (const t of ["He threatens me when I talk to my friends", "I'm afraid I might hurt my kids", "My partner slapped me last night"]) assert.equal(kind(t), "danger", t);
  for (const t of ["I want to end my marriage but I feel guilty", "I said something that hurt her feelings", "It hit me that I'm lonely", "My brother died by suicide last year and I miss him", "I cut myself shaving and got so angry"]) assert.equal(kind(t), undefined, t);
});

test("private pages: every word of the picker exists in all nine languages, and the page asks for that language", () => {
  const fs = require("fs"), path = require("path"), read = (f) => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
  const js = read("lab/lang.js"), T = JSON.parse(js.slice(js.indexOf("var T = ") + 8, js.indexOf("};\n  var rtl") + 1));
  assert.deepEqual(Object.keys(T).sort(), Object.keys(LANGS).sort());
  const keys = new Set(); for (const f of ["lab/mind.html", "lab/special/special.html"]) for (const m of read(f).matchAll(/data-(?:t|ph)="(\w+)"/g)) keys.add(m[1]);
  assert.ok(keys.size > 35);
  for (const [l, d] of Object.entries(T)) for (const k of keys) assert.ok(d[k], l + " " + k);
  for (const name of Object.values(LANGS)) assert.ok(js.includes('"' + name + '"'), name);
  assert.match(read("lab/mind.js"), /L\.prefix\(\) \+ text/); assert.match(read("lab/special/special.js"), /L\.prefix\(\) \+ text/);
});
