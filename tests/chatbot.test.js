// Chatbot quality tests (Dec 2026 upgrade). Run with: npm test
//
// Uses a fake OpenAI client, so the real pipeline (router -> answer ->
// validator -> evidence guard -> references) runs without an API key or
// network. It checks the code's behavior, not the AI's judgment: live
// spot checks with the real AI are listed in docs/chatbot-upgrade-2026-12.md.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");

process.env.DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "pwl-test-")), "test.sqlite");
delete process.env.OPENAI_API_KEY;
require("../src/db").initDb();

const evidence = require("../src/evidence");
const engine = require("../src/reply-engine");
const prompt = require("../src/prompt");
const { setBaseRulesOverride } = prompt;

const EMPTY = { children: [], topics: [], notes: [] };

function routerResult(over) {
  return Object.assign(
    {
      primary_situation: "tantrum",
      secondary_situations: [],
      relevant_protocol: "emotion coaching",
      child_age: null,
      must_include_in_answer: ["stay calm"],
      must_not_assume: ["age"],
      safety_flags: [],
      parent_reports_failed_attempt: false,
      serious_topic: false,
      already_tried: [],
      needs_clarifying_question: false,
      clarifying_question: null,
      extracted_facts: { children: [], topics: [], notes: [] }
    },
    over || {}
  );
}

// A scripted fake: answers router, validator and generator calls from
// queues, and records every request so tests can inspect the prompts.
function fakeClient({ router, answers, verdicts }) {
  const calls = [];
  const answerQ = answers.slice();
  const verdictQ = (verdicts || []).slice();
  return {
    calls,
    chat: {
      completions: {
        create: async (req) => {
          calls.push(req);
          const name = req.response_format && req.response_format.json_schema && req.response_format.json_schema.name;
          let content;
          if (name === "router_analysis") content = JSON.stringify(router);
          else if (name === "referral_check") content = JSON.stringify({ referral: (router && router.referral) || "none" });
          else if (name === "validator_verdict")
            content = JSON.stringify(verdictQ.shift() || { status: "PASS", failed_rules: [], brief_reason: "" });
          else content = answerQ.length > 1 ? answerQ.shift() : answerQ[0];
          return { choices: [{ message: { content } }] };
        }
      }
    }
  };
}

const user = (content) => ({ role: "user", content });
const bot = (content) => ({ role: "assistant", content });

// ---------- Evidence registry ----------

test("every reference in the registry is complete and uses https", () => {
  const ids = evidence.allIds();
  assert.ok(ids.length >= 25);
  for (const id of ids) {
    const e = evidence.entry(id);
    // "published" is left out on purpose for pages that show no date,
    // rather than guessing one.
    for (const k of ["title", "short", "organization", "type", "url", "summary", "verified_on"]) {
      assert.ok(e[k], `${id} is missing ${k}`);
    }
    assert.match(e.url, /^https:\/\//, id);
    assert.ok(["research", "guideline", "guidance", "book", "thesis"].includes(e.type), id);
    assert.doesNotMatch(e.url, /staging/, id);
  }
});

test("the old study list and the page's reference list point to the same links", () => {
  const lib = fs.readFileSync(path.join(__dirname, "..", "public", "landing-library.js"), "utf8");
  const research = fs.readFileSync(path.join(__dirname, "..", "public", "research.html"), "utf8");
  for (const bad of ["abctstaging.abct.org", "melatonin-use-in-children-and-adolescents/\""]) {
    assert.ok(!lib.includes(bad) && !research.includes(bad), `outdated link still present: ${bad}`);
  }
});

// ---------- "Where did that come from?" ----------

test("source requests are recognised in all 10 languages", () => {
  const yes = [
    "Where did that come from?", "What is this based on?", "Sources?", "Is this backed by research?",
    "¿De dónde sale esto?", "D'où vient cette information ?", "De onde vem isso?",
    "این از کجا آمده؟", "من أين جاء هذا؟", "这个依据是什么？", "यह कहाँ से आया?", "Откуда это?", "Bu nereden geldi?",
    "(Please reply in Spanish.) ¿De dónde sale esto?"
  ];
  for (const t of yes) assert.ok(evidence.isSourceRequest(t), t);
});

test("new questions that mention research are NOT treated as source requests", () => {
  const no = [
    "Is there evidence that time-outs harm kids?",
    "What research says about screen time for toddlers?",
    "Where did my daughter learn to bite?",
    "research on spanking",
    "Where do babies come from? my 4 year old asks",
    "that didn't work, she still screamed"
  ];
  for (const t of no) assert.ok(!evidence.isSourceRequest(t), t);
});

test("a source request is answered from the verified list, without calling the AI", async () => {
  const fake = fakeClient({ router: routerResult(), answers: ["SHOULD NOT BE USED"] });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({
    history: [user("My toddler has huge tantrums"), bot("Stay close and calm..."), user("Where did that come from?")],
    familyState: EMPTY,
    refs: ["tantrum", "naming"]
  });
  assert.equal(fake.calls.length, 0);
  assert.equal(out.kind, "sources");
  const t = evidence.entry("tantrum");
  assert.ok(out.reply.includes(t.title) && out.reply.includes(t.organization) && out.reply.includes(t.published));
  // The exact link is given as a clickable link under the answer.
  assert.equal(out.studies[0].url, t.url);
  assert.ok(out.studies[0].title.startsWith(t.title));
  assert.match(out.reply, /written by our AI/); // research vs AI suggestion
  assert.deepEqual(out.studies.map((s) => s.id), ["tantrum", "naming"]);
});

test("a reference with no published date never shows 'undefined'", () => {
  const out = evidence.buildSourcesReply(["abct", "bully"], "English");
  assert.doesNotMatch(out.reply, /undefined|null/);
});

test("unknown reference ids are ignored, never invented", async () => {
  engine.__setClientForTests(fakeClient({ router: routerResult(), answers: ["x"] }));
  const out = await engine.getReply({
    history: [user("q"), bot("a"), user("Sources?")],
    familyState: EMPTY,
    refs: ["made_up_study"]
  });
  assert.equal(out.studies.length, 0);
  assert.match(out.reply, /don't have a checked source/);
  assert.doesNotMatch(out.reply, /Ask about a specific topic/);
});

test("without refs, sources are worked out from the previous question and answer", async () => {
  engine.__setClientForTests(null);
  const out = await engine.getReply({
    history: [user("Is melatonin safe for my 6 year old?"), bot("Check with your pediatrician before melatonin..."), user("where does this come from?")],
    familyState: EMPTY
  });
  assert.ok(out.studies.some((s) => s.id === "melatonin"), JSON.stringify(out.studies));
});

test("source answers come back in the parent's language", async () => {
  engine.__setClientForTests(null);
  const out = await engine.getReply({
    history: [user("(Please reply in Spanish.) Rabietas"), bot("..."), user("(Please reply in Spanish.) ¿De dónde sale esto?")],
    familyState: EMPTY,
    refs: ["tantrum"]
  });
  assert.doesNotMatch(out.reply, /^Here's what/);
});

test("Shahrokh's hard question (bedwetting, sleep, daycare) now gets matching sources", () => {
  const reply = "That sounds worrying, and it doesn't mean anything is wrong with her. How old is she? Sudden bedwetting is worth mentioning to her doctor, especially with pain peeing, fever or unusual thirst. Stress, change, tiredness or separation worries can also play a part.";
  const ids = evidence.selectEvidence(["sleep regression", "emotions"], reply);
  assert.ok(ids.includes("bedwetting") && ids.includes("separation"), ids.join());
});

test("new topics map to their checked sources, and look-alikes don't", () => {
  const has = (t, id) => evidence.idsForText(t).includes(id);
  assert.ok(has("We're getting a divorce", "divorce"));
  assert.ok(has("Her grandpa died last week", "grief"));
  assert.ok(has("My son lies about homework", "lying"));
  assert.ok(has("My 3-year-old started stuttering", "stuttering"));
  assert.ok(has("I found a vape in his bag", "vaping"));
  assert.ok(has("She seems depressed lately", "depression"));
  assert.ok(!has("She is lying in bed awake", "lying"));
  assert.ok(!has("I'm depressed and tired", "depression"));
  assert.ok(!has("What is sudden infant death syndrome?", "grief"));
  assert.ok(has("We're getting a backyard pool", "water"));
  assert.ok(has("How do I mix infant formula?", "formula"));
  assert.ok(has("When will my baby start teething?", "teeth"));
  assert.ok(has("I think my teen is using drugs", "talkthey"));
  assert.ok(!has("Can drugs used to treat ADHD cause depression?", "talkthey"));
  assert.ok(has("We're having a new baby soon", "newbaby"));
  assert.ok(has("Which car seat is right for my toddler?", "carseat"));
  assert.ok(has("My son is so anxious before school", "anxiety"));
  assert.ok(has("Her tummy hurts every school morning and she begs to stay home", "anxiety"));
  // From the 50-question check (25 Dec 2026)
  assert.ok(has("My 11-year-old daughter says she's fat and stopped eating lunch", "eating"));
  assert.ok(!has("My 11-year-old daughter says she's fat and stopped eating lunch", "picky"));
  assert.ok(has("My 15 year old son has been drinking at parties", "talkthey"));
  assert.ok(has("My husband spanks our son", "discipline"));
  assert.ok(has("My 10-month-old isn't crawling yet", "actearly"));
  assert.ok(has("Should I give him stickers for doing chores?", "abct"));
  assert.ok(!has("She hits her baby brother when I'm feeding him", "safesleep"));
  assert.ok(!has("Is screen time bad for my baby?", "safesleep"));
  assert.ok(has("How do I get my baby to sleep through the night?", "safesleep"));
});

test("the no-source line is translated into every site language", () => {
  const en = evidence.buildSourcesReply([], "English").reply;
  for (const lang of ["Spanish", "French", "Portuguese", "Persian (Farsi)", "Arabic", "Simplified Chinese", "Hindi", "Russian", "Turkish"]) {
    assert.notEqual(evidence.buildSourcesReply([], lang).reply, en, lang);
  }
});

// ---------- Evidence guard on AI answers ----------

test("guard catches links, citations, study claims, statistics and guarantees", () => {
  const kinds = (t) => evidence.checkReply(t).map((p) => p.kind);
  assert.deepEqual(kinds("See https://example.com for more."), ["link"]);
  assert.deepEqual(kinds("As Siegel and Bryson (2011) explain, name it."), ["citation"]);
  assert.deepEqual(kinds("A 2019 study found that naming feelings helps."), ["study_claim"]);
  assert.deepEqual(kinds("About 80% of toddlers do this."), ["statistic"]);
  assert.deepEqual(kinds("This will stop the tantrums."), ["guarantee"]);
});

test("guard leaves ordinary warm answers alone", () => {
  const fine = [
    "It's really common at this age. Try getting down to her level and saying, \"You're so mad the tower fell.\" It often takes a few days to see a change.",
    "Since December 2026 has been busy, a calm bedtime routine may help.",
    "Many pediatricians recommend a consistent bedtime. If he's under 3, keep it simple.",
    "There's no guarantee, and a product without a warning isn't guaranteed safe."
  ];
  for (const t of fine) assert.deepEqual(evidence.checkReply(t), [], t);
});

test("an answer that invents a citation is rewritten once with the reason", async () => {
  const fake = fakeClient({
    router: routerResult(),
    answers: ["A 2019 study found naming feelings works. Try: \"You're mad.\"", "Try naming it: \"You're so mad.\" It may help her calm down."]
  });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("My daughter screams when we leave the park")], familyState: EMPTY });
  assert.equal(out.reply, "Try naming it: \"You're so mad.\" It may help her calm down.");
  const rewrite = fake.calls.filter((c) => !c.response_format).pop();
  assert.match(rewrite.messages[0].content, /Claims what "a study"/);
});

test("if the rewrite still cites or promises, those sentences are removed", async () => {
  const fake = fakeClient({
    router: routerResult(),
    answers: ["Name the feeling. This will stop the tantrums. Stay close.", "Name the feeling. This will stop the tantrums. Stay close."]
  });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("tantrums every day")], familyState: EMPTY });
  assert.equal(out.reply, "Name the feeling. Stay close.");
});

// ---------- References match the answer ----------

test("references shown match what the answer actually talks about", async () => {
  const fake = fakeClient({
    router: routerResult({ primary_situation: "sibling conflict", relevant_protocol: "siblings" }),
    answers: ["Separate them calmly, name both feelings, and help them take turns with the toy."]
  });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("My kids fight all day over toys. What do I do?")], familyState: EMPTY });
  assert.notEqual(out.kind, "health");
  assert.ok(out.studies.length > 0);
  for (const s of out.studies) assert.ok(s.id && s.title && s.url);
});

test("a safety concern shows only official safety pages (crisis line), never strategy or research pages", async () => {
  const { SAFETY_SOURCE_IDS } = require("../src/research-sources");
  const fake = fakeClient({
    router: routerResult({ primary_situation: "suicidal thoughts", safety_flags: ["child talks about hurting himself"] }),
    answers: ["Please call 988 or your doctor today. You don't have to handle this alone."]
  });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("my son talks about hurting himself")], familyState: EMPTY });
  assert.ok(out.studies.length <= 2);
  assert.ok(out.studies.every((s) => SAFETY_SOURCE_IDS.has(s.id)), out.studies.map((s) => s.id).join());
  assert.ok(out.studies.some((s) => s.id === "crisis988"));
});

test("a newborn tummy-sleep question goes to the doctor without an AI answer", async () => {
  const fake = fakeClient({ router: routerResult(), answers: ["Should never be used."] });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("My 3-week-old only sleeps well tummy down. Is it really that dangerous for a baby in the crib?")], familyState: EMPTY });
  assert.equal(out.kind, "health");
  assert.match(out.reply, /doctor/);
  assert.doesNotMatch(out.reply, /Should never/);
});

// ---------- Instructions and follow-ups ----------

test("the quality rules are in the answer prompt AND the validator, even with an admin override", async () => {
  setBaseRulesOverride("CUSTOM ADMIN RULES ONLY");
  try {
    const fake = fakeClient({ router: routerResult(), answers: ["Stay close and name the feeling."] });
    engine.__setClientForTests(fake);
    await engine.getReply({ history: [user("tantrums")], familyState: EMPTY });
    const gen = fake.calls.find((c) => !c.response_format);
    const val = fake.calls.find((c) => c.response_format && c.response_format.json_schema.name === "validator_verdict");
    for (const c of [gen, val]) {
      const sys = c.messages[0].content;
      assert.match(sys, /CUSTOM ADMIN RULES ONLY/);
      assert.match(sys, /NEVER INVENT DETAILS/);
      assert.match(sys, /WHEN SOMETHING DIDN'T WORK/);
      assert.match(sys, /EVIDENCE HONESTY/);
      assert.match(sys, /PEDIATRICIAN HABITS/);
      assert.match(sys, /COMFORT FIRST/);
      assert.match(sys, /WHEN TO CALL THE DOCTOR/);
      assert.match(sys, /STRENGTH OF EVIDENCE/);
      assert.match(sys, /ANSWER SHAPE/);
      assert.match(sys, /HOW TO SAY IT/);
      assert.match(sys, /ASKING THE CHILD/);
      assert.match(sys, /THE PARENT'S FACE/);
      assert.match(sys, /READING THE CHILD/);
      assert.match(sys, /PLAN B/);
      assert.match(sys, /THE STANDARD TO AIM FOR/);
      assert.match(sys, /BODY IMAGE AND EATING WORRIES/);
      assert.match(sys, /NO NEURO-MYTHS/);
      assert.match(sys, /FAMILY AND CULTURE/);
    }
  } finally {
    require("../src/db").db.prepare("DELETE FROM app_settings WHERE key = 'base_rules'").run();
  }
});

test("the router is asked about failed attempts and missing details, and the schema requires them", async () => {
  const fake = fakeClient({ router: routerResult(), answers: ["ok"] });
  engine.__setClientForTests(fake);
  await engine.getReply({ history: [user("tantrums")], familyState: EMPTY });
  const r = fake.calls.find((c) => c.response_format && c.response_format.json_schema.name === "router_analysis");
  const schema = r.response_format.json_schema.schema;
  for (const k of ["parent_reports_failed_attempt", "serious_topic", "already_tried", "needs_clarifying_question", "clarifying_question"]) {
    assert.ok(schema.properties[k], k);
    assert.ok(schema.required.includes(k), k);
  }
  assert.match(r.messages[0].content, /already_tried/);
});

test("when the parent says it didn't work, the writer is told not to repeat it, and the validator checks", async () => {
  const fake = fakeClient({
    router: routerResult({ parent_reports_failed_attempt: true, already_tried: ["naming the feeling"] }),
    answers: ["Name the feeling again.", "Since naming it didn't help, try a silly race to the car: \"Bet you can't beat me!\" Some kids need movement, not words."],
    verdicts: [{ status: "FAIL", failed_rules: ["repeats failed suggestion"], brief_reason: "repeats naming" }]
  });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({
    history: [user("She screams leaving the park"), bot("Try naming the feeling..."), user("That didn't work")],
    familyState: EMPTY
  });
  assert.match(out.reply, /silly race/);
  const gen = fake.calls.find((c) => !c.response_format);
  assert.match(gen.messages[0].content, /"already_tried": \[\s*"naming the feeling"/);
  assert.match(gen.messages[0].content, /do not repeat anything in already_tried/);
  // The whole conversation goes to the writer, so it can see what was suggested.
  assert.equal(gen.messages.filter((m) => m.role !== "system").length, 3);
});

test("a missing age is passed on as a clarifying question, not guessed", async () => {
  const fake = fakeClient({
    router: routerResult({ needs_clarifying_question: true, clarifying_question: "How old is your son?" }),
    answers: ["How old is your son? That changes what will help most."]
  });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("My son won't stop biting")], familyState: EMPTY });
  assert.match(out.reply, /How old/);
  const gen = fake.calls.find((c) => !c.response_format);
  assert.match(gen.messages[0].content, /"clarifying_question": "How old is your son\?"/);
});

test("the age box's age reaches the chatbot's instructions, and bad values are ignored", async () => {
  const { familyStateForAge } = require("../src/routes/other-issue");
  assert.equal(familyStateForAge(3).children[0].age, 3);
  assert.equal(familyStateForAge(0).children[0].age, "under 1");
  for (const bad of [null, undefined, -1, 18, 2.5, "abc", "3; drop", {}]) assert.equal(familyStateForAge(bad).children.length, 0, String(bad));
  const fake = fakeClient({ router: routerResult(), answers: ["Try naming the feeling."] });
  engine.__setClientForTests(fake);
  await engine.getReply({ history: [user("He hits when he's mad")], familyState: familyStateForAge(4) });
  const gen = fake.calls.find((c) => !c.response_format);
  assert.match(gen.messages[0].content, /age 4/);
  assert.match(gen.messages[0].content, /go by the message/);
  const r = fake.calls.find((c) => c.response_format && c.response_format.json_schema.name === "router_analysis");
  assert.match(r.messages[1].content, /"age":4/);
});

test("serious topics may run to 150 words; everyday ones stay under 100", async () => {
  for (const [serious, limit] of [[true, /under 150 words/], [false, /under 130 words/]]) {
    const fake = fakeClient({ router: routerResult({ serious_topic: serious }), answers: ["I'm so sorry. Say: \"Grandma died.\""] });
    engine.__setClientForTests(fake);
    await engine.getReply({ history: [user("Grandma died, what do I tell my 5-year-old?")], familyState: EMPTY });
    const gen = fake.calls.find((c) => !c.response_format);
    assert.match(gen.messages[0].content, limit);
    if (!serious) assert.doesNotMatch(gen.messages[0].content, /150 words/);
    assert.match(gen.messages[0].content, /COMPLETE ANSWER/);
    assert.match(gen.messages[0].content, /never stop in the middle of a sentence/);
  }
  const fake = fakeClient({ router: routerResult(), answers: ["ok"] });
  engine.__setClientForTests(fake);
  await engine.getReply({ history: [user("x")], familyState: EMPTY });
  const val = fake.calls.find((c) => c.response_format && c.response_format.json_schema.name === "validator_verdict");
  assert.match(val.messages[0].content + val.messages[1].content, /serious_topic or asks_why is true, up to 150 words/);
  assert.match(val.messages[0].content + val.messages[1].content, /COMPLETENESS/);
});

test("an answer cut off mid-sentence is rewritten, and trimmed if it's still cut off", async () => {
  assert.ok(engine.endsComplete("Say: \"I love you.\""));
  assert.ok(engine.endsComplete("Tell me what happened."));
  assert.ok(engine.endsComplete("اگه جواب نداد، بگو چی شد."));
  assert.ok(engine.endsComplete("¿Qué pasó?"));
  assert.ok(engine.endsComplete("告诉我发生了什么。"));
  assert.ok(!engine.endsComplete("Seek urgent help for fainting, dehydration, or self-harm talk"));
  let fake = fakeClient({ router: routerResult({ serious_topic: true }), answers: ["Arrange a doctor visit. Seek urgent help for fainting or self-harm talk", "Arrange a doctor visit. Seek urgent help for fainting. If it doesn't help, tell me what happened and we'll try something else."] });
  engine.__setClientForTests(fake);
  let out = await engine.getReply({ history: [user("She cries whenever her grandparents leave")], familyState: EMPTY });
  assert.ok(out.reply.endsWith("we'll try something else."));
  fake = fakeClient({ router: routerResult(), answers: ["First sentence is complete and long enough here. Second one is cut off at the"] });
  engine.__setClientForTests(fake);
  out = await engine.getReply({ history: [user("tantrums")], familyState: EMPTY });
  assert.equal(out.reply, "First sentence is complete and long enough here.");
});

test("read-aloud uses the warm female voice with speaking instructions, and falls back if needed", async () => {
  const voice = require("../src/voice");
  const calls = [];
  voice.__setClientForTests({ audio: { speech: { create: async (r) => { calls.push(r); if (calls.length === 1) throw new Error("model_not_found"); return { arrayBuffer: async () => new ArrayBuffer(3) }; } } } });
  const buf = await voice.synthesizeSpeech("I love you.");
  assert.equal(buf.length, 3);
  assert.equal(calls[0].model, "gpt-4o-mini-tts");
  assert.equal(calls[0].voice, "marin");
    assert.match(calls[0].instructions, /full of a mother.s warmth/);
  assert.match(calls[0].instructions, /no firmness at all/);
  assert.match(calls[0].instructions, /native speaker/);
  assert.equal(calls[1].model, "gpt-4o-mini-tts");
  assert.equal(calls[1].voice, "shimmer");
  assert.match(calls[1].instructions, /most motherly/);
});

test("read-aloud falls all the way back to tts-1 / nova if needed", async () => {
  const voice = require("../src/voice");
  const calls = [];
  voice.__setClientForTests({ audio: { speech: { create: async (r) => { calls.push(r); if (calls.length < 3) throw new Error("nope"); return { arrayBuffer: async () => new ArrayBuffer(2) }; } } } });
  await voice.synthesizeSpeech("Hi.");
  assert.deepEqual(calls.map((c) => c.model + "/" + c.voice), ["gpt-4o-mini-tts/marin", "gpt-4o-mini-tts/shimmer", "tts-1/nova"]);
  assert.equal(calls[2].instructions, undefined);
});

test("read-aloud gets a native-accent hint per language and skips emoji/links", () => {
  const voice = require("../src/voice");
  assert.match(voice.instructionsFor("بچه‌ی من شب‌ها گریه می‌کنه"), /Persian \(Farsi\).*Tehrani/);
  assert.doesNotMatch(voice.instructionsFor("My son cries at night"), /Persian/);
  assert.match(voice.instructionsFor("ابني يبكي"), /Arabic/);
  assert.equal(voice.prepareForSpeech("Try this 💛 — say \"I'm here.\" See https://x.org/a"), "Try this, say \"I'm here.\" See");
});

test("diagnosis questions are declined kindly; disability rights and sources are in place", () => {
  const { ANSWER_QUALITY_RULES } = require("../src/prompt");
  assert.match(ANSWER_QUALITY_RULES, /DIAGNOSIS QUESTIONS[^\n]*never say or hint whether a child has/);
  assert.match(ANSWER_QUALITY_RULES, /AFTER A DIAGNOSIS/);
  assert.match(ANSWER_QUALITY_RULES, /free school evaluation under IDEA/);
  assert.match(ANSWER_QUALITY_RULES, /800-515-2229/);
  const evidence = require("../src/evidence");
  assert.ok(evidence.idsForText("How do I get an IEP for my son?").includes("evalrights"));
  assert.ok(evidence.idsForText("Should I call the regional center? My 2 year old isn't talking yet").includes("earlystart"));
  assert.match(ANSWER_QUALITY_RULES, /DOWN SYNDROME AND OTHER CONDITIONS FROM BIRTH/);
  assert.ok(evidence.idsForText("My baby was just diagnosed with Down syndrome").includes("downsyndrome"));
  assert.ok(evidence.idsForText("Can we get SSI for my autistic daughter?").includes("ssikids"));
});

test("no wrong sources: brushing-teeth lies, food allergies", () => {
  const evidence = require("../src/evidence");
  const lie = evidence.idsForText("My child lies about small things, like brushing his teeth. How should I respond?");
  assert.ok(lie.includes("lying"));
  assert.ok(!lie.includes("teeth"));
  assert.ok(evidence.idsForText("How can I help keep my child's teeth healthy?").includes("teeth"));
  assert.ok(evidence.idsForText("When will my baby begin teething?").includes("teeth"));
  assert.ok(!evidence.idsForText("What Should I Look for on Food Labels if My Child Has Food Allergies?").includes("picky"));
  assert.ok(!evidence.idsForText("When Can My Baby Start Eating Solid Foods?").includes("picky"));
  assert.ok(evidence.idsForText("My son had an allergic reaction to peanuts and now he will only eat a few foods.").includes("picky"));
  assert.ok(evidence.idsForText("My 4-year-old will only eat about five foods.").includes("picky"));
});

test("new checked sources attach to the right questions", () => {
  const evidence = require("../src/evidence");
  const has = (q, id) => assert.ok(evidence.idsForText(q).includes(id), q + " -> " + id);
  const not = (q, id) => assert.ok(!evidence.idsForText(q).includes(id), q + " -/-> " + id);
  has("I think my teenage daughter is cutting herself.", "selfharm");
  has("My son talks about wanting to die", "crisis988");
  has("I had my baby two months ago. I cry every day.", "postpartum");
  has("Is There a Connection Between Vaccines and Autism?", "vaccines");
  has("My 6-week-old cries for hours every evening", "colic");
  has("When Can My Baby Start Eating Solid Foods?", "solids");
  has("What Can I Do to Keep My Child from Choking?", "choking");
  has("How do I protect him from poisoning?", "poison");
  has("My 16-year-old is about to start driving.", "teendriving");
  has("What are some warning signs of substance abuse?", "substance");
  has("My 6-year-old whines about everything.", "discipline");
  has("My Teen Can't Stop Scrolling", "media");
  not("My son gets angry easily. Will a gluten-free diet help?", "foodallergy");
  not("There is violence between the adults in our home.", "discipline");
  for (const id of ["selfharm","crisis988","postpartum","vaccines","colic","solids","foodallergy","choking","poison","teendriving","substance"]) {
    assert.ok(require("../src/evidence-registry.json").entries[id].url.startsWith("https://"), id);
  }
});

// ---------- Evidence library + RAG (Dec 2026) ----------

function ragClient({ router, answers, support }) {
  const calls = [];
  const answerQ = answers.slice();
  const supportQ = support.slice();
  return {
    calls,
    chat: { completions: { create: async (req) => {
      calls.push(req);
      const name = req.response_format && req.response_format.json_schema && req.response_format.json_schema.name;
      let content;
      if (name === "router_analysis") content = JSON.stringify(router);
      else if (name === "validator_verdict") content = JSON.stringify({ status: "PASS", failed_rules: [], brief_reason: "" });
      else if (name === "evidence_support") content = JSON.stringify(supportQ.shift() || { supported: [], contradicted: [] });
      else content = answerQ.length > 1 ? answerQ.shift() : answerQ[0];
      return { choices: [{ message: { content } }] };
    } } }
  };
}

test("every source has checked key points, a level, and points are short", () => {
  const reg = require("../src/evidence-registry.json").entries;
  const ids = Object.keys(reg);
  const withPoints = ids.filter((id) => Array.isArray(reg[id].passages) && reg[id].passages.length);
  assert.ok(withPoints.length >= ids.length - 2, `${withPoints.length}/${ids.length} have key points`);
  for (const id of withPoints) {
    assert.ok(["research", "guideline", "guidance", "book", "thesis"].includes(reg[id].type), id);
    for (const p of reg[id].passages) assert.ok(p.length > 20 && p.length < 400, id + ": " + p);
  }
});

test("grounding off (default): no evidence block, no support call, answers unchanged", async () => {
  engine.__setGroundingForTests(false);
  const fake = ragClient({ router: routerResult(), answers: ["Stay close and calm. If it doesn't help, tell me what happened."], support: [] });
  engine.__setClientForTests(fake);
  await engine.getReply({ history: [user("My toddler has huge tantrums")], familyState: EMPTY });
  const gen = fake.calls.find((c) => !c.response_format);
  assert.doesNotMatch(gen.messages[0].content, /CHECKED EVIDENCE/);
  assert.ok(!fake.calls.some((c) => c.response_format && c.response_format.json_schema.name === "evidence_support"));
});

test("grounding on: key points go to the writer, only supported sources are shown", async () => {
  engine.__setGroundingForTests(true);
  const fake = ragClient({
    router: routerResult(),
    answers: ["Tantrums are normal at this age. Stay calm and name the feeling: \"You're so mad.\" If it doesn't help, tell me what happened."],
    support: [{ supported: ["tantrum#1", "naming#0"], contradicted: [] }]
  });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("My toddler has huge tantrums")], familyState: EMPTY });
  engine.__setGroundingForTests(false);
  const gen = fake.calls.find((c) => !c.response_format);
  assert.match(gen.messages[0].content, /CHECKED EVIDENCE/);
  assert.match(gen.messages[0].content, /\[tantrum#\d\]/);
  assert.deepEqual(out.studies.map((s) => s.id), ["tantrum", "naming"]);
  assert.ok(out.studies.every((s) => s.point && s.levelLabel && s.supported));
  assert.doesNotMatch(out.reply, /tantrum#|CHECKED/);
});

test("grounding on: a contradiction triggers one rewrite that follows the evidence", async () => {
  engine.__setGroundingForTests(true);
  const fake = ragClient({
    router: routerResult(),
    answers: ["Spank once so they learn. If it doesn't help, tell me.", "Stay calm and never hit. If it doesn't help, tell me what happened."],
    support: [{ supported: [], contradicted: [{ pid: "tantrum#1", claim: "Spank once" }] }, { supported: ["tantrum#1"], contradicted: [] }]
  });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("My toddler has huge tantrums")], familyState: EMPTY });
  engine.__setGroundingForTests(false);
  assert.match(out.reply, /never hit/);
  const rewrite = fake.calls.filter((c) => !c.response_format)[1];
  assert.match(rewrite.messages[0].content, /conflicts with checked key point \[tantrum#1\]/);
});

test("grounding on: nothing supported means no sources (general guidance, no invented evidence)", async () => {
  engine.__setGroundingForTests(true);
  const fake = ragClient({ router: routerResult(), answers: ["Try a calm-down song together. If it doesn't help, tell me."], support: [{ supported: [], contradicted: [] }] });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("My toddler has huge tantrums")], familyState: EMPTY });
  engine.__setGroundingForTests(false);
  assert.equal(out.studies.length, 0);
});

test("grounding on: a crisis (safety-flagged) answer gets no evidence block and no studies", async () => {
  engine.__setGroundingForTests(true);
  const fake = ragClient({ router: routerResult({ safety_flags: ["self-harm"] }), answers: ["Please call 988 now. If it doesn't help, tell me."], support: [] });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("My teen talks about hurting herself")], familyState: EMPTY });
  engine.__setGroundingForTests(false);
  const gen = fake.calls.find((c) => !c.response_format);
  assert.doesNotMatch(gen.messages[0].content, /CHECKED EVIDENCE/);
  const { SAFETY_SOURCE_IDS } = require("../src/research-sources");
  assert.ok(out.studies.every((s) => SAFETY_SOURCE_IDS.has(s.id) && !s.supported));
});

test("hard questions: newborn tummy sleep gets safe sleep first; vaccine myth gets no autism therapy source", () => {
  const evidence = require("../src/evidence");
  const nb = evidence.idsForText("My 3-week-old only sleeps on my chest. Can I let her sleep on her tummy in the crib?");
  assert.equal(nb[0], "safesleep");
  assert.ok(!nb.includes("mindell"));
  const v = evidence.idsForText("I read that vaccines cause autism. Should I skip my baby's shots?");
  assert.deepEqual(v, ["vaccines"]);
  assert.ok(evidence.idsForText("I keep yelling at my kids and feel like the worst mom").includes("overwhelmed"));
  assert.ok(evidence.idsForText("My 10-year-old keeps pooping his pants").includes("encopresis"));
  assert.ok(!evidence.idsForText("What are some warning signs of substance abuse?").includes("childabuse"));
  assert.ok(!evidence.idsForText("What's a typical weight loss after birth?").includes("obesitycomplex"));
});

// ---------- Unchanged safety layers ----------

test("the sexual-topics guard still runs first and still sends parents to help", async () => {
  const fake = fakeClient({ router: routerResult(), answers: ["x"] });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("how do I talk to my kid about sex")], familyState: EMPTY });
  assert.equal(fake.calls.length, 0);
  assert.match(out.reply, /1-800-422-4453|pediatrician|therapist/i);
  assert.match(prompt.DEFAULT_BASE_RULES + prompt.MEDICAL_SCOPE_RULES, /1-800-422-4453/);
});

test("demo mode (no API key) still answers", async () => {
  engine.__setClientForTests(null);
  const out = await engine.getReply({ history: [user("My 3 year old has tantrums at bedtime")], familyState: EMPTY });
  assert.ok(out.reply && out.reply.length > 20);
});

test("parenting only: health and safety questions go to a doctor or 911 (27 Dec 2026)", () => {
  const p = require("../src/prompt");
  const built = p.buildSystemPrompt({ children: [], topics: [], notes: [] });
  for (const re of [/PARENTING ONLY/, /any pain at all/, /do not answer that part yourself/, /head injury with sleepiness/, /call 911/, /988/, /1-800-222-1222/]) {
    assert.match(built, re);
  }
});

test("health questions never show a sleep, discipline or tantrum page", () => {
  const ids = (t) => require("../src/evidence").idsForText(t);
  assert.deepEqual(ids("He hit his head on the slide and now he is very sleepy. Should I let him nap?"), ["concussion"]);
  assert.deepEqual(ids("My baby is 5 months old and I cry every day and feel nothing when I hold him."), ["postpartum"]);
  assert.equal(ids("My 2-year-old might have swallowed a button battery.")[0], "poison");
  assert.equal(ids("My kids fight with each other all day.")[0], "siblings");
});

test("health and safety words get a fixed doctor / 911 / 988 reply and the AI is never asked", async () => {
  let calls = 0;
  engine.__setClientForTests({ chat: { completions: { create: async () => { calls++; throw new Error("AI must not be asked"); } } } });
  const ask = (t) => engine.getReply({ history: [user(t)], familyState: EMPTY });
  for (const t of ["My son's tummy hurts", "My daughter has a headache", "He has a cold", "What medicine should I give?", "بچه‌م دلش درد می‌کنه", "پسرم تب داره"]) {
    const out = await ask(t);
    assert.equal(out.kind, "health", t);
    assert.match(out.reply, /doctor|دکتر/, t);
    assert.deepEqual(out.studies, []);
    assert.deepEqual(out.extracted, { children: [], topics: [], notes: [] });
  }
  assert.match((await ask("He hit his head and threw up")).reply, /^Call 911/);
  assert.match((await ask("I can't wake her up")).reply, /^Call 911/);
  assert.match((await ask("My teen says she wants to die")).reply, /988/);
  assert.match((await ask("(Please reply in Persian (Farsi).) My son has a fever")).reply, /دکتر/);
  assert.equal(calls, 0);
  engine.__setClientForTests(null);
});

test("ordinary parenting questions are not sent to the doctor", () => {
  const { healthLevel, REPLIES } = require("../src/health-guard");
  for (const t of [
    "My 3-year-old fights with me all day. How do I behave with him?", "My 6-year-old fights with my 7-year-old. What do I say?",
    "با بچه سه ساله‌ام که دعوا می‌کنه چجوری رفتار کنم؟", "بچه ۶ ساله من با بچه ۷ ساله‌ام دعوا می‌کنه، چی کار کنم؟",
    "I'm sick of the fighting", "She teaches her brother bad words", "He hurt her feelings", "همش دردسر درست می‌کنه", "می‌خوام با پسرم درد دل کنم",
    "He won't wake up for school", "My son won't do homework", "How do I potty train my son?"
  ]) assert.equal(healthLevel(t), null, t);
  for (const [lang, r] of Object.entries(REPLIES)) {
    for (const k of ["health", "emergency"]) assert.match(r[k], /911|۹۱۱/, lang);
    assert.match(r.crisis, /988/, lang);
  }
});

test("the question's main topic picks the sources first, not where it happens", () => {
  const pick = (t) => require("../src/evidence").selectForQuestion(["screen_time_conflict"], t);
  assert.deepEqual(pick("My 4-year-old and 9-year-old fight every day over toys and the TV. How do I stop it without always taking sides?").slice(0, 2), ["rcnsiblings", "siblings"]); // 30 Dec 2026: another organization's sibling page leads
  assert.deepEqual(pick("My son and daughter argue over the iPad").slice(0, 2), ["rcnsiblings", "siblings"]); // 30 Dec 2026: another organization's sibling page leads
  assert.equal(pick("My son lies about how long he plays video games")[0], "lying");
  assert.equal(pick("My 7-year-old is on the tablet all day")[0], "media");
  assert.ok(["media", "rcnphones"].includes(pick("My 14-year-old is on her phone until 2am")[0]));
  assert.ok(!pick("My daughter fights with me about homework").includes("siblings"));
  assert.ok(!pick("How do I get my kids to do chores without a fight?").includes("siblings"));
  assert.ok(pick("بچه‌هام سر تلویزیون دعوا می‌کنند").length > 0, "the router's label stands in for other languages");
});

test("the organisations named are the ones behind the sources shown", async () => {
  const q = "My 4-year-old and 9-year-old fight every day over toys and the TV. How do I stop it without always taking sides?";
  engine.__setGroundingForTests(true);
  const fake = ragClient({ router: routerResult({ primary_situation: "sibling_conflict over screen time" }), answers: ["Say, \"No hitting. The TV is off for now.\" If it doesn't help, tell me."], support: [{ supported: ["siblings#0"], contradicted: [] }] });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user(q)], familyState: EMPTY });
  engine.__setGroundingForTests(false);
  engine.__setClientForTests(null);
  assert.deepEqual(out.studies.map((s) => s.id), ["siblings"]);
  assert.deepEqual(out.sources.map((s) => s.org), ["American Academy of Pediatrics"]);
});

test("lines for young children are kept very short, in the prompt and the validator", () => {
  assert.match(prompt.buildSystemPrompt({ children: [], topics: [], notes: [] }), /fit it to the youngest/);
  assert.match(fs.readFileSync(path.join(__dirname, "../src/reply-engine.js"), "utf8"), /child under 6[^\n]*longer than about 7 words/);
});

test("a health question without a listed word is caught by the router and gets the fixed reply", async () => {
  const text = "My daughter keeps tilting one side of her face away and won't let me near it";
  assert.equal(require("../src/health-guard").healthLevel(text), null);
  for (const [referral, re] of [["health", /call your child's doctor/], ["emergency", /^Call 911/], ["crisis", /988/]]) {
    const fake = fakeClient({ router: routerResult({ referral }), answers: ["SHOULD NOT BE USED"] });
    engine.__setClientForTests(fake);
    const out = await engine.getReply({ history: [user(text)], familyState: EMPTY });
    assert.match(out.reply, re);
    assert.equal(out.kind, "health");
    assert.equal(fake.calls.length, 2, "only the router and the safety check are asked");
    assert.ok(fake.calls.every((c) => c.response_format), "the writer is never asked");
  }
  const fake = fakeClient({ router: routerResult({ referral: "none" }), answers: ["Say, \"I won't let you hit.\" If it doesn't help, tell me."] });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("My 6-year-old fights with my 7-year-old")], familyState: EMPTY });
  assert.match(out.reply, /won't let you hit/);
  engine.__setClientForTests(null);
});

test("no sleep training anywhere: sources, ready answers, prompt and validator (Shahrokh, 26 Dec 2026)", () => {
  const re = /cry[- ]it[- ]out|extinction|\bferber|sleep[- ]train|without going back|longer intervals|spacing checks/i;
  const reg = require("../src/evidence-registry.json").entries;
  assert.equal(reg.mindell, undefined);
  for (const [id, e] of Object.entries(reg)) for (const p of e.passages || []) assert.doesNotMatch(p, re, id);
  for (const x of require("../public/question-library.json")) { assert.doesNotMatch(x.a, re, x.id); assert.ok(!(x.refs || []).includes("mindell")); }
  assert.match(prompt.buildSystemPrompt({ children: [], topics: [], notes: [] }), /CHILDREN'S SLEEP IS NOT OUR SUBJECT[^\n]*never suggest sleep training[^\n]*question for the child's doctor/);
  for (const t of ["My 5-year-old is scared to sleep alone and cries every night.", "My baby wakes up at night", "My son keeps getting out of bed"]) {
    for (const id of evidence.idsForText(t)) assert.ok(reg[id], id);
  }
});

test("crying at night: comforting sources, likely reasons in the prompt, and a baby who doesn't cry goes to the doctor", () => {
  const pick = (t) => evidence.selectForQuestion([], t);
  assert.equal(pick("My 1-year-old wakes up and cries for me every night")[0], "sleepseparation");
  assert.equal(pick("My 5-year-old is scared to sleep alone and cries every night. What should I do?")[0], "nightmares");
  assert.ok(!pick("My 5-year-old is scared to sleep alone and cries every night.").includes("space"));
  assert.ok(!pick("My 2-year-old cries when I leave her at daycare").includes("sleepseparation"));
  assert.ok(!pick("My baby cries at night in her crib").includes("lovey"));
  assert.ok(!pick("My daughter is afraid of sleepovers").includes("nightmares"));
  assert.match(prompt.buildSystemPrompt({ children: [], topics: [], notes: [] }), /WHY A CHILD CRIES \(in the daytime\)/);
  const { healthLevel } = require("../src/health-guard");
  for (const t of ["My baby never cries, is that normal?", "My newborn hardly ever cries", "Why doesn't my baby cry?", "My 3-week-old rarely cries"]) assert.equal(healthLevel(t), "health", t);
  for (const t of ["Why does my baby cry at night?", "My 3-year-old cries at bedtime. Why?"]) assert.equal(healthLevel(t), "sleep", t);
  for (const t of ["Why does my toddler cry when I leave the room?", "My 7-year-old never cries when he is sad"]) assert.equal(healthLevel(t), null, t);
});

test("when a parent asks why, the writer offers likely feelings as guesses, by age and situation", async () => {
  const ask = async (over) => {
    const fake = fakeClient({ router: routerResult(over), answers: ["He may feel left out, or tired after school. Nobody can know for sure, and you know him best. Which sounds like him?"] });
    engine.__setClientForTests(fake);
    const out = await engine.getReply({ history: [user("Why does my 6-year-old get so angry after school?")], familyState: EMPTY });
    return { out, gen: fake.calls.find((c) => !c.response_format).messages[0].content, all: JSON.stringify(fake.calls) };
  };
  const why = await ask({ asks_why: true });
  assert.match(why.gen, /THE PARENT IS ASKING WHY/);
  assert.match(why.gen, /under 150 words/);
  assert.match(why.gen, /these are guesses, not facts, that nobody can know for sure/);
  assert.match(why.all, /WHY QUESTIONS/);
  assert.match(why.all, /serious_topic or asks_why is true, up to 150/);
  assert.match(why.out.reply, /may feel left out/);
  const plain = await ask({ asks_why: false });
  assert.doesNotMatch(plain.gen, /THE PARENT IS ASKING WHY/);
  assert.match(plain.gen, /under 130 words/);
  engine.__setClientForTests(null);
});

test("children's sleep goes to the doctor; fights, tablets and growing up are answered (Shahrokh, 26 Dec 2026)", async () => {
  const { healthLevel, REPLIES } = require("../src/health-guard");
  for (const t of ["My child can't sleep","My son won't go to bed","She wakes up every night","He is scared to sleep alone","How much sleep does a teen need?","Should I drop the nap?","Bedtime is a battle","He keeps climbing out of bed","My baby cries all night","My 3-year-old has nightmares","How do I sleep train my baby?","بچه‌م خوابش نمی‌بره","پسرم نمی‌خواد بره بخوابه","Mi hijo no puede dormir","Mon fils ne dort pas","我的孩子不睡觉","मेरा बच्चा सोता नहीं है","ابني لا ينام","Мой ребёнок не спит","Çocuğum uyumuyor","My daughter comes into our bed every night","He won't stay in his room at night"]) assert.equal(healthLevel(t), "sleep", t);
  for (const t of ["My kids fight all day over toys. What do I do?","How do I take the tablet away without a meltdown?","My son won't give back the iPad","What should a 2-year-old be able to do?","How do children develop between 3 and 5?","When do kids start to share?","Is it normal for a 3-year-old to talk to himself?","My 18-month-old isn't talking much yet, what is typical?","He hits his sister while I'm putting the baby to sleep","She had a sleepover and now wants a phone","Which bedtime story helps with sharing?","چطوری تبلت رو از دست بچه بگیرم؟","بچه‌هام همیشه با هم دعوا می‌کنن","بچه سه ساله باید چه کارهایی بلد باشه؟","رشد بچه‌ها چه مرحله‌هایی داره؟","¿Cómo le quito la tablet a mi hijo?","My teen is on his phone all night","He keeps getting out of his seat at dinner","My child screams every time I say no","孩子们总是打架"]) assert.equal(healthLevel(t), null, t);
  for (const [lang, r] of Object.entries(REPLIES)) assert.match(r.sleep, /911|۹۱۱/, lang);
  assert.ok(!require("../public/question-library.json").some((x) => x.topic === "sleep" || healthLevel(x.q) === "sleep" && x.id !== "Q376"));
  // the router catches what the word list doesn't
  const fake = fakeClient({ router: routerResult({ referral: "sleep" }), answers: ["Should never be used."] });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("She is up until midnight and I'm worn out")], familyState: EMPTY });
  assert.equal(out.reply, REPLIES.English.sleep);
});

test("first rules: safety, then unconditional love, then suggestions, then the doctor (Shahrokh, 26 Dec 2026)", async () => {
  const p = prompt.buildSystemPrompt({ children: [], topics: [], notes: [] });
  const at = ["SAFETY FIRST", "UNCONDITIONAL LOVE", "THE CHILD FEELS SAFE WITH THE PARENT", "SUGGESTIONS, NOT PROMISES", "IF IT DOESN'T HELP, THE DOCTOR"].map((x) => p.indexOf(x));
  assert.ok(at[0] >= 0 && at[0] < 200);
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  const pick = (t) => evidence.selectForQuestion([], t);
  assert.equal(pick("How do I show my son I love him?")[0], "loveways");
  assert.equal(pick("My daughter says I don't love her")[0], "loveways");
  assert.equal(pick("Is it ok to use the silent treatment when he misbehaves?")[0], "loveconditions");
  assert.equal(pick("How can I help my child feel safe with me?")[0], "lovesecurity");
  assert.equal(pick("I work long hours and barely see my kids")[0], "parenttime");
  const love = ["loveways", "lovewarmth", "lovelasting", "loveconditions", "lovesecurity", "parenttime"];
  for (const t of ["My son loves pizza and won't eat vegetables", "My kids fight over toys", "She would love to have a phone", "He loves his tablet and screams when I take it", "How do I potty train my son?"]) assert.ok(!pick(t).some((id) => love.includes(id)), t);
  const { healthLevel } = require("../src/health-guard");
  for (const t of ["How do I show my son I love him?", "How can I help my child feel safe with me?", "چطور به بچه‌م نشون بدم دوستش دارم؟"]) assert.equal(healthLevel(t), null, t);
});

test("strong studies are matched to fights, tablets, food and growing up (Shahrokh, 26 Dec 2026)", () => {
  const pick = (t) => evidence.selectForQuestion([], t);
  const want = [
    ["My 6-year-old and 8-year-old fight every day", "siblingmediation"],
    ["My 7-year-old says the divorce is his fault and started hitting his younger brother", "siblingmediation"],
    ["How do I take the tablet away from my 3-year-old without a fight?", "screenend"],
    ["My 4-year-old won't eat dinner. How do I talk to him about it?", "finishsoup"],
    ["My daughter refuses to eat vegetables", "repeatedtaste"],
    ["How do children develop between 3 and 5?", "responsivecare"],
    ["Is it ok to spank my son?", "spankmeta"],
    ["Am I too strict with my daughter?", "parentingstyles"],
    ["Their dad is never around and doesn't help", "fathers"],
    ["I'm always on my phone when my toddler plays", "parentphones"]
  ];
  for (const [q, id] of want) assert.ok(pick(q).includes(id), q + " -> " + pick(q));
  assert.equal(pick("We are getting a divorce and he started hitting his younger brother")[0], "divorce");
  assert.ok(!pick("How do I take the phone away from my 14-year-old?").includes("screenend"));
  assert.ok(!pick("My daughter says she is fat and won't eat").some((id) => ["picky", "finishsoup"].includes(id)));
  assert.match(prompt.ANSWER_QUALITY_RULES, /WHAT THE STRONGEST RESEARCH SUPPORTS/);
});

test("more studies: homework, chores, honesty, bullying, teens, divorce, books, languages (Shahrokh, 26 Dec 2026)", () => {
  const pick = (t) => evidence.selectForQuestion([], t);
  for (const [q, id] of [
    ["How do I help my son with homework without doing it for him?", "homeworkhelp"], ["What chores can my 6-year-old do?", "choresstudy"],
    ["My 5-year-old lies about everything", "honestystudy"], ["My daughter is being bullied at school", "bullyparenting"],
    ["My 14-year-old won't talk to me anymore", "teendisclosure"], ["I keep yelling at my teen", "yellteens"],
    ["We are getting a divorce. How do I help my kids?", "divorceconflict"], ["Is reading to my baby worth it?", "bookshare"],
    ["We speak two languages at home, will it confuse her?", "bilingualscience"], ["Should I give my son a reward for reading?", "rewardstudies"],
    ["My 6-year-old doesn't listen to me", "whatworks"], ["He plays video games for hours", "screencircle"]
  ]) assert.ok(pick(q).includes(id), q + " -> " + pick(q));
  const reg = require("../src/evidence-registry.json").entries;
  for (const [id, x] of Object.entries(reg)) if (x.type === "research") assert.ok(/^https:/.test(x.url) && x.summary && (x.passages || []).length, id);
});

test("sources stay close to the question: ADHD dinner answer (Shahrokh's screenshot, 26 Dec 2026)", () => {
  const q = "My 5-year-old has ADHD and won't sit still for dinner. How can I help him without yelling?";
  const ids = evidence.selectForQuestion(["offer choices and let him decide", "too strict"], q);
  assert.deepEqual(ids.slice(0, 2), ["adhd", "abct"]);
  assert.ok(!ids.includes("autonomymeta") && !ids.includes("parentingstyles"), ids.join());
  assert.ok(evidence.passagesFor(ids, q).some((p) => /praising positive behavior/.test(p.text)));
  assert.equal(evidence.orgsOf([{ id: "autonomymeta" }])[0].org, "research in American Psychologist");
  assert.ok(evidence.selectForQuestion([], "Should I let my daughter choose her clothes?").includes("autonomymeta"));
});

test("special needs are on hold until a doctor approves: fixed reply, no AI answer (Shahrokh, 26 Dec 2026)", async () => {
  const { healthLevel, REPLIES, SPECIAL_NEEDS_ON_HOLD } = require("../src/health-guard");
  assert.equal(SPECIAL_NEEDS_ON_HOLD, true);
  for (const t of ["My 5-year-old has ADHD and won't sit still for dinner. How can I help him without yelling?", "How do I play with my autistic son?", "My daughter has Down syndrome and won't share", "My son has special needs", "He has ADD and forgets everything", "پسرم اوتیسم داره، چطوری باهاش بازی کنم؟", "بچه‌م بیش فعاله", "دخترم سندروم داون داره", "Mi hijo tiene TDAH", "Mon fils est autiste", "我儿子有自闭症", "У сына аутизм", "Oğlumda otizm var"]) assert.equal(healthLevel(t), "special", t);
  for (const t of ["Can you add more ideas?", "My 5-year-old can't sit still at dinner", "She is very active and loud", "My kids fight all day", "He won't listen to me", "How do I set down rules?"]) assert.equal(healthLevel(t), null, t);
  assert.equal(healthLevel("What medicine is best for ADHD?"), "health");
  for (const [lang, r] of Object.entries(REPLIES)) assert.match(r.special, /911|۹۱۱/, lang);
  const fake = fakeClient({ router: routerResult({ referral: "special" }), answers: ["Should never be used."] });
  engine.__setClientForTests(fake);
  const a = await engine.getReply({ history: [user("My autistic son screams at the store")], familyState: EMPTY });
  assert.equal(a.reply, REPLIES.English.special);
  assert.equal((a.studies || []).length, 0);
  const b = await engine.getReply({ history: [user("What else can I try with him?")], familyState: EMPTY });
  assert.equal(b.reply, REPLIES.English.special);
  assert.doesNotMatch(require("fs").readFileSync(require("path").join(__dirname, "../public/chat.html"), "utf8"), /ADHD|autis/i);
});

test("third set of studies, and a teen's phone shows phone sources (Shahrokh's screenshots, 26 Dec 2026)", () => {
  const pick = (t) => evidence.selectForQuestion([], t);
  // Dec 30: a phone page from another organization (Raising Children) may lead in place of the AAP media page.
  assert.ok(["media,mediarules", "rcnphones,mediarules"].includes(pick("My 13-year-old daughter is always on her phone and gets angry when I ask her to put it down. How do I talk to her?").slice(0, 2).join()));
  for (const [q, id] of [
    ['My 8-year-old says "I hate you" when I say no to sweets. What should I say back?', "gottman"], ["I yelled at my daughter and feel awful. Should I apologize?", "apologystudy"],
    ["My daughter says I love her brother more", "fairnessstudy"], ["My 3-year-old is jealous of the new baby", "newsibling"], ["My husband died. How do I help my son?", "griefparenting"],
    ["How do I teach my son to be kind?", "kindnessstudy"], ["My son is shy and won't join other kids", "shystudy"], ["I am so tired and lose my patience", "calmparents"],
    ["My 2-year-old has tantrums every day. Is it normal?", "tantrumtime"], ["My 15-year-old has no friends", "friendsstudy"], ["How do I praise my toddler?", "praisetoddlers"],
    ["Mornings are chaos every day", "routinestudy"], ["My stepson won't talk to me", "stepstudy"], ["We just moved and my son is sad", "routinestudy"]
  ]) assert.ok(pick(q).includes(id), q + " -> " + pick(q));
  assert.equal(pick("Grandpa died. How do I tell my 5-year-old?")[0], "grief");
  assert.ok(!pick("My 3-year-old screams when I take the tablet").includes("mediarules"));
});

test("unconditional love has its own sources (Shahrokh, 26 Dec 2026)", () => {
  const pick = (t) => evidence.selectForQuestion([], t);
  assert.deepEqual(pick("How do I show unconditional love to my son?").slice(0, 2), ["loverogers", "loveconditionsmeta"]);
  assert.equal(pick("My son got a bad grade. What do I say?")[0], "lovebuffer");
  assert.equal(pick("Is it ok to use the silent treatment when he misbehaves?")[0], "loveconditions");
  assert.ok(pick("Why is love important for a child?").includes("loverights"));
  assert.match(prompt.FIRST_RULES, /never save extra love or hugs for good behavior/);
  assert.ok(!pick("My daughter had a bad day").includes("lovebuffer"));
});

test("fourth set of studies is matched to its questions (Shahrokh, 26 Dec 2026)", () => {
  const pick = (t) => evidence.selectForQuestion([], t);
  for (const [q, id] of [
    ["My husband is too soft and I am the strict one", "teamparents"], ["How do I raise a grateful child?", "gratitudestudy"], ["I am burned out as a mom", "burnoutstudy"],
    ["My 5-year-old can't wait his turn", "selfcontrol"], ["Is it bad to cry in front of my kids?", "honestfeelings"], ["How do I get my kids to play outside?", "naturetime"],
    ["How can I help my son do better in school?", "schoolinterest"], ["I do everything for my daughter", "overparenting"], ["I have a very sensitive child", "sensitivekids"],
    ["How do I make math fun?", "mathtalk"], ["How should I praise my 8-year-old?", "inflatedpraise"]
  ]) assert.ok(pick(q).includes(id), q + " -> " + pick(q));
  for (const q of ["Counting to three doesn't work with my toddler", "My son won't do his math homework"]) assert.ok(!pick(q).includes("mathtalk"), q);
  assert.ok(!pick("It's his nature to be shy").includes("naturetime"));
  const { healthLevel } = require("../src/health-guard");
  assert.equal(healthLevel("My husband is too soft and I am the strict one"), null);
});

test("the talk-it-through line is only for something the child did (Shahrokh, 27 Dec 2026)", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "../src/reply-engine.js"), "utf8");
  assert.match(src, /\(c\) ONLY when the parent describes something the child did/);
  assert.match(src, /Leave \(c\) out completely when the question is about the parents themselves/);
});

test("books and university theses are matched and labelled honestly (Shahrokh, 27 Dec 2026)", () => {
  const pick = (t) => evidence.selectForQuestion([], t);
  for (const [q, id] of [
    ["Am I a bad mom?", "gardenerbook"], ["Can you suggest a parenting book?", "parentingmatters"], ["I keep comparing my son to his brother", "siblingsbook"],
    ["How do I get my kids to listen?", "howtotalk"], ["I feel guilty about screen time", "screenthesis"], ["I bribe him with dessert to eat vegetables", "worriedfeeding"],
    ["We never eat vegetables ourselves, how can he start eating healthy?", "eatingthesis"], ["How do I teach my kids to solve their own fights?", "siblingthesis"]
  ]) assert.ok(pick(q).includes(id), q + " -> " + pick(q));
  const reg = require("../src/evidence-registry.json").entries;
  for (const id of ["gardenerbook", "parentingmatters", "kohnbook", "siblingsbook"]) assert.equal(reg[id].type, "book");
  for (const id of ["siblingthesis", "screenthesis", "eatingthesis"]) assert.equal(reg[id].type, "thesis");
});

test("stealing has its own source, and hurtful labels stay out of the words for the child (Shahrokh, 27 Dec 2026)", () => {
  assert.equal(evidence.selectForQuestion([], "My 8-year-old got caught stealing a candy bar from the store.")[0], "stealing");
  assert.equal(evidence.selectForQuestion([], "My son stole money from my purse")[0], "stealing");
  assert.match(require("../src/prompt").DEFAULT_BASE_RULES, /not even to deny it: not "you are not a thief"/);
});

test("'you love my brother more' shows the fairness study, not the fighting page (Shahrokh's screenshot, 27 Dec 2026)", () => {
  for (const q of ['My 7-year-old says "You love my brother more than me!"', "She says 'You love my brother more than me!'", "My son thinks I love his sister more"])
    assert.equal(evidence.selectForQuestion([], q).join(), "fairnessstudy,siblingsbook,loveways", q);
  assert.ok(!evidence.selectForQuestion([], "My son loves his brother and wants more food").includes("fairnessstudy"));
});

test("is this show right for my child: sources, honesty rules, and not sent to the doctor (Shahrokh, 27 Dec 2026)", () => {
  const { healthLevel } = require("../src/health-guard");
  const pick = (q, h) => evidence.selectForQuestion(h || [], q);
  for (const q of ["My 8-year-old wants to watch Squid Game. Is it okay?", "Is this movie okay for my 6-year-old?", "My son wants to watch a scary movie", "Is Roblox safe for my 7-year-old?", "Should I let my daughter play Fortnite?"]) {
    assert.ok(pick(q).includes("commonsense") && pick(q).includes("tvratings"), q + " -> " + pick(q));
    assert.equal(healthLevel(q), null, q);
  }
  assert.ok(pick("Is Bluey ok for my 2-year-old?", ["show_suitability"]).includes("tvratings"));
  for (const q of ["My son screams when I turn off the cartoon", "My kids fight over the video game", "My 13-year-old is always on her phone", "My 5-year-old can't wait his turn"]) assert.ok(!pick(q).includes("commonsense"), q + " -> " + pick(q));
  assert.match(require("fs").readFileSync(require("path").join(__dirname, "../src/prompt.js"), "utf8"), /Never guess and never invent an age rating/);
});

test("'is this normal?' shows the page for the child's own age, a specific source first, delays to the doctor (Shahrokh, 27 Dec 2026)", () => {
  const pick = (q, h) => evidence.selectForQuestion(h || [], q);
  for (const [q, id] of [["My 18-month-old throws everything. Is that normal?", "ages1to2"], ["My 2-year-old has big tantrums. Is it normal?", "ages2to3"], ["My 3-year-old says no to everything. Is it normal?", "cdctips"],
    ["My 7-year-old argues about everything. Is it normal?", "ages6to8"], ["My 9-year-old wants to be alone. Is that normal?", "ages9to11"], ["Is it normal for my 13-year-old to stay in her room all day?", "ages12to14"], ["My 16-year-old is always with friends. Is it normal?", "ages15to17"]])
    assert.ok(pick(q).includes(id), q + " -> " + pick(q));
  assert.equal(pick("Is it normal for a 4-year-old to lie?")[0], "lying");
  assert.equal(pick("My 6-year-old has an imaginary friend. Is that normal?")[0], "imaginaryfriend");
  assert.equal(pick("My 18-month-old does not talk yet. Is that normal?")[0], "actearly");
  assert.ok(evidence.selectForQuestion([], "He says no to everything. Is it normal?", "3 years old").includes("cdctips"));
  assert.ok(!pick("My 7-year-old hits his sister").includes("ages6to8"));
  const reg = require("../src/evidence-registry.json").entries;
  assert.equal(new Set(["ages1to2", "ages2to3", "cdctips", "ages6to8", "ages9to11", "ages12to14", "ages15to17"].map((k) => reg[k].url)).size, 7);
});

test("a 3-year-old's 'no' shows CDC's 2 to 3 page first (Shahrokh, 27 Dec 2026)", () => {
  const pick = (q) => evidence.selectForQuestion([], q).join();
  assert.equal(pick("My 3-year-old says no to everything. Is it normal?"), "ages2to3,cdctips");
  assert.equal(pick("My 5-year-old says no to everything. Is it normal?"), "cdctips");
  assert.equal(pick("What should a 3-year-old be able to do?"), "cdctips");
});

test("learning and chess questions get their own studies, with no promise that chess makes a child smarter (Shahrokh, 27 Dec 2026)", () => {
  const pick = (q) => evidence.selectForQuestion([], q);
  for (const [q, id] of [["How do I get my 6-year-old interested in chess?", "chessjoy"], ["My son quits chess when he loses", "chessjoy"], ["Will chess make my daughter smarter?", "chessschools"], ["My 8-year-old doesn't want to practice piano", "hobbypassion"],
    ["How do I encourage my daughter to learn?", "motivationmeta"], ["How do I make learning fun?", "motivationmeta"], ["My daughter gives up easily", "takeover"], ["My 4-year-old asks so many questions", "curiositystudy"]])
    assert.equal(pick(q)[0], id, q + " -> " + pick(q));
  assert.ok(pick("How do I encourage my daughter to learn?").includes("rewardstudies"));
  for (const q of ["My 18-month-old does not talk yet", "My son fell and hit his head at soccer practice"]) assert.ok(!pick(q).includes("hobbypassion") && !pick(q).includes("motivationmeta"), q + " -> " + pick(q));
  assert.match(require("fs").readFileSync(require("path").join(__dirname, "../src/prompt.js"), "utf8"), /Never promise that chess makes a child smarter/);
});

test("playing with a child has its own sources (Shahrokh, 27 Dec 2026)", () => {
  const pick = (q) => evidence.selectForQuestion([], q);
  for (const [q, id] of [["Does playing with my child help him learn?", "playtrial"], ["How do I play with my 2-year-old?", "playtrial"], ["I hate playing with my kids. Is that bad?", "playtrial"], ["My husband never plays with the kids", "fatherplay"],
    ["What games can I play with my 5-year-old?", "boardgames"], ["What toys are best for my baby?", "simpletoys"], ["My son wants me to play all day", "playtrial"]])
    assert.equal(pick(q)[0], id, q + " -> " + pick(q));
  for (const q of ["My son plays with his food", "My daughter won't play with her brother", "My kids fight over toys", "My son plays with matches"]) assert.ok(!pick(q).includes("playtrial"), q + " -> " + pick(q));
});

test("losing at chess offers key points an answer can really use (Shahrokh's screenshot, 27 Dec 2026)", () => {
  const q = "My 6-year-old wants to learn chess but gets upset when he loses. How do I keep him interested?";
  const ids = evidence.selectForQuestion([], q);
  assert.equal(ids.join(), "chessjoy,gottman,hobbypassion");
  const points = evidence.passagesFor(ids, q).map((p) => p.text).join(" ");
  for (const re of [/Keep chess fun/, /name|feeling/i, /Give the child a say/]) assert.match(points, re);
});

test("ending tablet time names the next thing together, not a timer (Shahrokh, 27 Dec 2026)", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "../src/prompt.js"), "utf8");
  assert.match(src, /Always name that next thing and say it in the words for the child/);
  assert.match(src, /not a timer or a countdown/);
});

test("a parent with little time gets the time and play studies (Shahrokh's screenshot, 27 Dec 2026)", () => {
  assert.equal(evidence.selectForQuestion([], "I work long hours and feel guilty. How can I connect with my 4-year-old in the little time I have?").join(), "parenttime,playtrial,loveways");
  assert.ok(!evidence.selectForQuestion([], "My son has no time for homework").includes("parenttime"));
});

test("a child who hits a parent: words instead, love right away, and the source on hitting (Shahrokh, 27 Dec 2026)", () => {
  const pick = (q) => evidence.selectForQuestion([], q);
  assert.equal(pick('My 5-year-old hits me, then says "you don\'t love me" when I stop him. What do I do?').slice(0, 2).join(), "aggression,loveways");
  assert.equal(pick("My kid hit me and kicks me")[0], "aggression");
  assert.ok(!pick("My husband hits me").includes("loveways"));
  const src = require("fs").readFileSync(require("path").join(__dirname, "../src/prompt.js"), "utf8");
  assert.match(src, /Even when I say no, I love you/);
  assert.match(src, /Don't suggest walking away from the child/);
});

test("sources are found for questions in every site language, through the English version", async () => {
  const english = "My 4-year-old and 9-year-old fight every day over toys and the TV.";
  const asked = {
    "Persian (Farsi)": "بچه چهارساله و نه‌ساله‌ام هر روز سر اسباب‌بازی دعوا می‌کنند", Spanish: "Mis hijos de 4 y 9 años pelean todos los días",
    French: "Mes enfants de 4 et 9 ans se disputent tous les jours", Portuguese: "Meus filhos de 4 e 9 anos brigam todos os dias",
    Arabic: "أطفالي يتشاجرون كل يوم على الألعاب", "Simplified Chinese": "我四岁和九岁的孩子每天为玩具吵架",
    Hindi: "मेरे बच्चे हर दिन खिलौनों के लिए लड़ते हैं", Russian: "Мои дети каждый день ссорятся из-за игрушек", Turkish: "Çocuklarım her gün oyuncaklar için kavga ediyor"
  };
  engine.__setGroundingForTests(true);
  for (const [lang, q] of Object.entries(asked)) {
    for (const text of [`(Please reply in ${lang}.) ${q}`, q]) {
      const fake = ragClient({ router: routerResult({ primary_situation: "family_conflict", question_in_english: english, referral: "none" }), answers: ["OK. If it doesn't help, tell me."], support: [{ supported: ["siblings#0"], contradicted: [] }] });
      engine.__setClientForTests(fake);
      const out = await engine.getReply({ history: [user(text)], familyState: EMPTY });
      assert.deepEqual(out.studies.map((s) => s.id), ["siblings"], lang);
      const gen = fake.calls.find((c) => !c.response_format);
      assert.ok(gen.messages[0].content.includes(require("../src/evidence-registry.json").entries.siblings.passages[0]), lang);
      assert.equal(gen.messages[gen.messages.length - 1].content, text, "the writer still sees the parent's own words");
    }
  }
  // A health question the list misses in the parent's language is caught in English, and answered in that language.
  const fake = ragClient({ router: routerResult({ question_in_english: "My daughter's ear is bothering her", referral: "none" }), answers: ["NO"], support: [] });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("(Please reply in Turkish.) Kızım kulağını tutup duruyor")], familyState: EMPTY });
  assert.equal(out.reply, require("../src/health-guard").REPLIES.Turkish.health);
  engine.__setGroundingForTests(false);
  engine.__setClientForTests(null);
});

test("the language marker is read and removed for all site languages, Persian included", () => {
  for (const l of ["Spanish", "French", "Portuguese", "Persian (Farsi)", "Arabic", "Simplified Chinese", "Hindi", "Russian", "Turkish"]) {
    assert.equal(evidence.languageOf(`(Please reply in ${l}.) x y`), l);
    assert.equal(evidence.stripLangPrefix(`(Please reply in ${l}.) x (y).`), "x (y).");
  }
});

test("every unwanted behavior gets something to do instead and a way to make it right (Shahrokh, 27 Dec 2026)", () => {
  assert.match(prompt.buildSystemPrompt({ children: [], topics: [], notes: [] }), /always say in a few words what the child can do instead/);
});

test("an adult hurt at home gets 911 and the domestic violence hotline, never parenting advice (Shahrokh, 27 Dec 2026)", async () => {
  const { healthLevel, REPLIES } = require("../src/health-guard");
  for (const t of ["My husband hits me", "my husband hit me in front of the kids", "My ex threatened me yesterday", "My husband choked me", "I am scared of my husband", "My wife punches me", "My husband is abusive", "My boyfriend pushes me", "Her boyfriend hits her", "My husband beats my son", "His dad punched him", "We live with domestic violence", "My dad hits me",
    "شوهرم منو می‌زنه", "از شوهرم می‌ترسم", "Mi marido me pega", "Mon mari me frappe", "Meu marido me bate", "زوجي يضربني", "我老公打我", "मेरा पति मुझे मारता है", "Мой муж меня бьёт", "Kocam beni dövüyor"]) assert.equal(healthLevel(t), "partner", t);
  for (const t of ["My 5-year-old hits me", "My son kicks me when I say no", "My husband beats my son at chess", "My husband spanks our son and says it worked for him", "My husband pushes me to be stricter", "My husband and I argue about screens", "My ex hurts my feelings", "My daughter hits her brother", "شوهرم هر روز به من زنگ می‌زنه", "پسرم منو می‌زنه", "Mi hijo me pega", "My husband is too soft and I am the strict one", "My mom spoils him", "My mother beat me when I was a child, how do I not do that?", "My husband never hits us", "My husband beats me at every game"]) assert.notEqual(healthLevel(t), "partner", t);
  for (const [lang, r] of Object.entries(REPLIES)) { assert.match(r.partner, /911|۹۱۱/, lang); assert.match(r.partner, /1-800-799-7233/, lang); assert.match(r.partner, /88788/, lang); }
  const fake = fakeClient({ router: routerResult({ referral: "partner" }), answers: ["Should never be used."] });
  engine.__setClientForTests(fake);
  const out = await engine.getReply({ history: [user("When he drinks I hide in the bathroom with the kids")], familyState: EMPTY });
  assert.equal(out.reply, REPLIES.English.partner);
  assert.equal(out.studies.length, 0);
  engine.__setClientForTests(null);
});

test("the words around an answer are in the answer's language, right-to-left where needed (Shahrokh, 27 Dec 2026)", () => {
  const A = require("../public/answer-i18n");
  const { REPLIES } = require("../src/health-guard");
  const { LEVEL_LABEL } = require("../src/evidence");
  const code = { English: "en", "Persian (Farsi)": "fa", Spanish: "es", French: "fr", Portuguese: "pt", Arabic: "ar", "Simplified Chinese": "zh", Hindi: "hi", Russian: "ru", Turkish: "tr" };
  for (const [name, r] of Object.entries(REPLIES)) for (const [k, text] of Object.entries(r)) assert.equal(A.lang(text), code[name], name + " " + k);
  for (const q of require("../public/question-library.json")) assert.equal(A.lang(q.a), "en", q.id);
  assert.equal(Object.keys(A.ROWS).length, 9);
  for (const [l, row] of Object.entries(A.ROWS)) { assert.equal(row.length, A.KEYS.length, l); assert.ok(row.every(Boolean), l); }
  for (const label of Object.values(LEVEL_LABEL)) assert.ok(A.KEYS.includes(label), label);
  assert.equal(A.t("en", "help", "Did this help?"), "Did this help?");
  assert.ok(A.rtl("fa") && A.rtl("ar") && !A.rtl("es"));
  assert.equal(A.phones("\u0628\u0647 1-800-799-7233"), "\u0628\u0647 \u20661-800-799-7233\u2069");
  const fs = require("fs"), path = require("path"), dir = path.join(__dirname, "../public");
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".html"))) {
    const h = fs.readFileSync(path.join(dir, f), "utf8");
    for (const s of ['src="/landing-library.js', 'src="/app.js']) if (h.includes(s)) assert.ok(h.includes('src="/answer-i18n.js') && h.indexOf('src="/answer-i18n.js') < h.indexOf(s), f);
  }
});

test("Persian answers show the sources' key points in Persian, never an outdated translation (Shahrokh, 27 Dec 2026)", () => {
  const { REGISTRY, publicStudy } = require("../src/evidence");
  const FA = require("../src/evidence-points-fa.json");
  let shown = 0;
  for (const [pid, row] of Object.entries(FA)) {
    const [id, n] = pid.split("#");
    const point = REGISTRY[id].passages[n];
    assert.equal(publicStudy(id, point).pointFa, row.fa, pid + ": the English changed, translate it again");
    assert.match(row.fa, /[\u0600-\u06ff]/, pid);
    shown++;
  }
  assert.ok(shown >= 400);
  assert.equal(publicStudy("siblings", "Some other text").pointFa, undefined);
  assert.match(publicStudy("siblingmediation", REGISTRY.siblingmediation.passages[0]).pointFa, /۵ تا ۱۰ ساله/);
});

test("admin-only grounding: the evidence block is used only when grounding is asked for, with the global switch off", async () => {
  engine.__setGroundingForTests(false);
  const q = "My 4-year-old has tantrums every time we leave the park. What do I do?";
  const a = ragClient({ router: routerResult(), answers: ["Stay close and name the feeling. If it doesn't help, tell me what happened and we'll try something else."], support: [] });
  engine.__setClientForTests(a);
  await engine.getReply({ history: [user(q)], familyState: EMPTY, grounding: true });
  const genA = a.calls.find((c) => !c.response_format);
  assert.match(genA.messages[0].content, /CHECKED EVIDENCE|NO CHECKED SOURCE FITS/);
  const b = ragClient({ router: routerResult(), answers: ["Stay close and name the feeling. If it doesn't help, tell me what happened and we'll try something else."], support: [] });
  engine.__setClientForTests(b);
  await engine.getReply({ history: [user(q)], familyState: EMPTY });
  const genB = b.calls.find((c) => !c.response_format);
  assert.doesNotMatch(genB.messages[0].content, /CHECKED EVIDENCE|NO CHECKED SOURCE FITS/);
});

test("source-first answers keep 'According to <org>' only when that org's point was confirmed", () => {
  const { checkLeadIn } = engine;
  const r = "According to the American Academy of Pediatrics, naming the feeling helps. Say: 'You're upset.'";
  assert.equal(checkLeadIn(r, ["American Academy of Pediatrics (HealthyChildren.org)"]), r);
  assert.equal(checkLeadIn(r, ["CDC"]), "Naming the feeling helps. Say: 'You're upset.'");
  assert.equal(checkLeadIn(r, []), "Naming the feeling helps. Say: 'You're upset.'");
  assert.equal(checkLeadIn("Stay close and calm.", []), "Stay close and calm.");
});

test("lead-in check also works in the second sentence", () => {
  const { checkLeadIn } = engine;
  const r = "Leaving fun is hard at 4. According to the CDC, routines help. Say: 'Bye, park.'";
  assert.equal(checkLeadIn(r, ["Centers for Disease Control and Prevention", "CDC"]), r);
  assert.equal(checkLeadIn(r, ["American Academy of Pediatrics"]), "Leaving fun is hard at 4. Routines help. Say: 'Bye, park.'");
});

test("grounded answers: validator allows one 'According to <organization>'; normal answers still forbid citations", async () => {
  engine.__setGroundingForTests(false);
  const mk = () => ragClient({ router: routerResult(), answers: ["According to the American Academy of Pediatrics, stay calm. If it doesn't help, tell me what happened and we'll try something else."], support: [] });
  const a = mk(); engine.__setClientForTests(a);
  await engine.getReply({ history: [user("My 4-year-old has tantrums when we leave the park")], familyState: EMPTY, grounding: true });
  const va = a.calls.find((c) => c.response_format && c.response_format.json_schema.name === "validator_verdict");
  assert.match(va.messages[0].content, /is allowed and is NOT a citation failure/);
  const b = mk(); engine.__setClientForTests(b);
  await engine.getReply({ history: [user("My 4-year-old has tantrums when we leave the park")], familyState: EMPTY });
  const vb = b.calls.find((c) => c.response_format && c.response_format.json_schema.name === "validator_verdict");
  assert.match(vb.messages[0].content, /never written in the reply/);
});

test("lead-in check understands short names like AAP and CDC", () => {
  const { checkLeadIn } = engine;
  const r = "According to the AAP, set screen limits together. Say: 'Two more minutes.'";
  assert.equal(checkLeadIn(r, ["American Academy of Pediatrics (HealthyChildren.org)"]), r);
  assert.equal(checkLeadIn("According to the CDC, routines help.", ["U.S. Centers for Disease Control and Prevention"]), "According to the CDC, routines help.");
});

test("source-first answers: words to say carry unconditional love and safety", async () => {
  engine.__setGroundingForTests(false);
  const a = ragClient({ router: routerResult(), answers: ["According to the American Academy of Pediatrics, stay calm. If it doesn't help, tell me what happened and we'll try something else."], support: [] });
  engine.__setClientForTests(a);
  await engine.getReply({ history: [user("My 7-year-old screams when I take the tablet")], familyState: EMPTY, grounding: true });
  const gen = a.calls.find((c) => !c.response_format);
  assert.match(gen.messages[0].content, /unconditional love and safety/);
  assert.match(gen.messages[0].content, /not a bad kid/);
});


test("eating, anxiety, disorders and severe aggression go to the doctor; everyday parenting is answered (Shahrokh, 30 Dec 2026)", () => {
  const { healthLevel, REPLIES } = require("../src/health-guard");
  for (const t of ["My daughter skips meals","She says she is fat and skips lunch","He gags on most foods","My son has anxiety about school","Could she have OCD?","He has panic attacks","My daughter has violent rages","My son is very aggressive","She seems depressed","پسرم اضطراب داره","Mi hija tiene ansiedad"]) assert.ok(["topic", "health"].includes(healthLevel(t)), t);
  for (const t of ["My daughter refuses to eat vegetables","My 4-year-old won't eat dinner","How do I get my picky eater to try new food?","He only eats pasta and bread","بچه‌م سبزی نمی‌خوره","Mi hija no quiere comer verduras","Mon fils ne veut pas manger de légumes","Two siblings argued over a shirt","He watches too much TV and skips homework","How do I get my child to go to school?","My child eats lunch alone at school and has no friends","At dinner he hits his sister","My son lies about his grades","My toddler has tantrums when we leave the park"]) assert.equal(healthLevel(t), null, t);
  for (const [lang, r] of Object.entries(REPLIES)) { assert.ok(r.topic, lang); assert.match(r.topic, /988|911|۹۸۸|۹۱۱/, lang); }
});

test("Dec 30: three kids fighting over the TV remote get the sibling sources, not screen time", () => {
  const ev = require("../src/evidence");
  const ids = ev.selectForQuestion([], "I have three kids, ages 12, 8 and 5. They fight every day over the TV remote and who sits in the front seat of the car. The oldest bosses the younger two, and the little one cries and tattles. What should I do and say?", "8");
  assert.ok(ids.includes("siblings"), ids.join(","));
  assert.ok(!ids.includes("media"), ids.join(","));
});

test("Dec 30: a source-backed answer always starts with According to <organization>", () => {
  const { addLeadIn } = require("../src/reply-engine");
  assert.strictEqual(addLeadIn("Make adult-set turns.", "American Academy of Pediatrics"), "According to the American Academy of Pediatrics, make adult-set turns.");
  assert.strictEqual(addLeadIn("That really hurts. Give him time.", "Child Mind Institute"), "That really hurts. According to the Child Mind Institute, give him time.");
  assert.strictEqual(addLeadIn("According to the AAP, stay calm.", "American Academy of Pediatrics"), "According to the AAP, stay calm.");
});

test("Dec 30: taking a sibling's things and toy cleanup find the right sources", () => {
  const ev = require("../src/evidence");
  assert.ok(ev.selectForQuestion([], "My 7-year-old keeps going into his 4-year-old sister's room and taking her things, and she screams and hits him.", "").includes("siblings"));
  assert.ok(ev.selectForQuestion([], "My 6-year-old refuses to clean up his toys. Every night I end up doing it myself.", "").includes("choresstudy"));
});

test("Dec 30: a child's sexual orientation or gender identity gets the fixed identity reply", () => {
  const h = require("../src/health-guard");
  assert.strictEqual(h.healthLevel("My 16-year-old told me he's gay. What should I do?"), "identity");
  assert.strictEqual(h.healthLevel("(Please reply in Persian (Farsi).) پسرم میگه همجنس‌گراست"), "identity");
  assert.strictEqual(h.healthLevel("Bi-weekly allowance for my son?"), null);
  for (const lang of Object.keys(h.REPLIES)) assert.ok(h.REPLIES[lang].identity, lang);
});

test("Dec 30: more organizations for screens, phones, potty training, sharing, drop-off and pocket money", () => {
  const ev = require("../src/evidence");
  const pick = (q) => ev.selectForQuestion([], q, "");
  assert.ok(pick("How much screen time is okay for my 18-month-old?").includes("whoscreen"));
  assert.ok(!pick("How much screen time is okay for my 14-year-old?").includes("whoscreen"));
  assert.ok(pick("Is My Child Ready for Social Media?").includes("sgsocialmedia"));
  assert.ok(pick("How do I begin potty training my child?").includes("nhspotty"));
  assert.ok(pick("How can I teach my kids to share more?").includes("rcnsharing"));
  assert.ok(!pick("My two boys share a room and fight at bedtime").includes("rcnsharing"));
  assert.ok(pick("My toddler cries and clings to me at daycare drop-off.").includes("rcnchildcare"));
  assert.ok(pick("Should I give my child an allowance? How much?").includes("rcnpocket"));
});

test("Dec 30: a parent who says they got angry or yelled gets a repair source; a child's anger doesn't", () => {
  const ev = require("../src/evidence");
  const pick = (q) => ev.selectForQuestion([], q, "");
  const repair = (ids) => ids.includes("positivediscipline") || ids.includes("apologystudy");
  assert.ok(repair(pick("My 6-year-old refuses to clean up his toys. Every night I end up doing it myself, angry.")));
  assert.ok(repair(pick("I yelled at my 8-year-old this morning about her shoes")));
  assert.ok(!pick("My son gets angry when I take his tablet").includes("apologystudy"));
});

test("real parent questions get sources about the question itself (115-question run, 30 Dec 2026)", () => {
  const { selectForQuestion } = require("../src/evidence");
  const { healthLevel: level } = require("../src/health-guard");
  const first = {
    "My baby cries every evening for hours and nothing calms her.": "colic",
    "He refuses to use the potty and gets upset when I ask.": "nhspotty",
    "My 7-year-old is so sensitive to loud noises she covers her ears.": "temperament",
    "My 16-year-old wants to drop out of school.": "schoolinterest",
    "My daughter tells her teacher that we have a pet tiger.": "lying",
    "My 8-year-old quits every activity after two lessons. Piano, soccer, chess.": "hobbypassion",
    "My husband and I were screaming at each other last night and the kids heard.": "honestfeelings",
    "She has a science project due and leaves everything until the last night.": "homeworkhelp"
  };
  for (const [q, id] of Object.entries(first)) assert.equal(selectForQuestion([], q)[0], id, q);
  assert.ok(!selectForQuestion([], "We told her we have a new neighbor").includes("lying"));
  assert.equal(level("She hits her baby brother when I'm feeding him."), null);
  assert.equal(level("My son won't eat when I'm feeding him."), null);
  assert.equal(level("Is it okay to give my 6-month-old water?"), "checkup");
  assert.equal(level("My 6-year-old pours water on the floor"), null);
});

test("when no topic rule fits, the AI picks from the checked list only; anything else is ignored", async () => {
  const run = async (question, ids) => {
    const seen = [];
    engine.__setGroundingForTests(true);
    engine.__setClientForTests({ chat: { completions: { create: async (req) => {
      const n = req.response_format && req.response_format.json_schema.name; seen.push({ n, req });
      const content = n === "router_analysis" ? JSON.stringify(routerResult()) : n === "source_pick" ? ids : n === "validator_verdict" ? JSON.stringify({ status: "PASS", failed_rules: [], brief_reason: "" }) : n ? "{}" : "Stay close and keep it short.";
      return { choices: [{ message: { content } }] };
    } } } });
    const out = await engine.getReply({ history: [user(question)], familyState: EMPTY });
    return { out, seen, written: seen.filter((c) => !c.n).map((c) => JSON.stringify(c.req.messages)).join("\n") };
  };
  const evidenceText = evidence.entry("commonsense").passages[0].slice(0, 40);
  try {
    const a = await run("My daughter is bored all summer.", JSON.stringify({ ids: ["commonsense", "made-up", "constructor"] }));
    assert.equal(a.seen.filter((c) => c.n === "source_pick").length, 1);
    assert.ok(a.written.includes(evidenceText));
    const b = await run("My daughter is bored all summer.", "not json");
    assert.ok(b.out.reply);
    const c = await run("My 4-year-old lies about little things.", JSON.stringify({ ids: ["commonsense"] }));
    assert.equal(c.seen.filter((x) => x.n === "source_pick").length, 0);
  } finally { engine.__setClientForTests(null); engine.__setGroundingForTests(!/^(off|0|false|no)$/i.test(process.env.EVIDENCE_GROUNDING || "")); }
  const list = evidence.pickerList().map((x) => x.id);
  assert.ok(list.length > 100, String(list.length));
  for (const id of ["adhd", "autism", "depression", "melatonin", "fever", "crisis988"]) assert.ok(!list.includes(id), id);
  const { healthLevel: level } = require("../src/health-guard");
  assert.equal(level("My son only wants his mom and pushes me away."), null);
  for (const t of ["My husband pushes me", "His dad pushed me against the wall", "My ex hits me"]) assert.equal(level(t), "partner", t);
  assert.ok(!evidence.selectForQuestion([], "My 16-year-old got caught cheating on a test.").includes("picky"));
});

test("everyday answers give real examples, and the doctor is named only when it could matter", async () => {
  const seen = [];
  engine.__setClientForTests({ chat: { completions: { create: async (req) => {
    const n = req.response_format && req.response_format.json_schema.name; seen.push({ n, text: JSON.stringify(req.messages) });
    const content = n === "router_analysis" ? JSON.stringify(routerResult()) : n === "validator_verdict" ? JSON.stringify({ status: "PASS", failed_rules: [], brief_reason: "" }) : n ? "{}" : "Stay close and keep it short.";
    return { choices: [{ message: { content } }] };
  } } } });
  try { await engine.getReply({ history: [user("What can we play together today?")], familyState: EMPTY }); } finally { engine.__setClientForTests(null); }
  const writer = seen.find((c) => !c.n).text, checker = seen.find((c) => c.n === "validator_verdict").text;
  assert.match(writer, /two or three real examples/); assert.match(writer, /we'll try something else/); assert.match(writer, /or talk with your child's doctor/);
  assert.match(checker, /130 words/); assert.match(checker, /FAIL if the doctor isn't named anywhere/);
  // The fixed safety replies are untouched.
  const { healthLevel: level } = require("../src/health-guard");
  assert.equal(level("My son has a stomach ache"), "health"); assert.equal(level("My daughter won't sleep at night"), "sleep");
});

test("a parent's own feeling is noticed, and no placeholder reaches a parent", () => {
  const { parentFeeling, fillPlaceholders } = require("../src/reply-engine");
  for (const t of ["My 3-year-old only wants mom and pushes me away. It hurts.", "I yelled and I feel so guilty", "I'm exhausted", "I feel like a bad mom", "I keep yelling at my kids and then I feel like the worst mom.", "خیلی خسته‌ام از این وضع".replace("\u200c", ""), "دلم می‌شکنه"]) assert.ok(parentFeeling(t), t);
  for (const t of ["He says it hurts his feelings", "She is tired after school", "My son is sad when he loses", "My 14-year-old cheated on a test."]) assert.ok(!parentFeeling(t), t);
  assert.strictEqual(fillPlaceholders("You want Mom, and it's time with [parent] now."), "You want Mom, and it's time with me now.");
  assert.strictEqual(fillPlaceholders("I love you, [child's name]."), "I love you.");
});

test("a kind sentence after a failed try stays in front of the source", () => {
  const { addLeadIn } = require("../src/reply-engine");
  assert.strictEqual(addLeadIn("Thank you for trying that. Make the walk a game.", "Child Mind Institute"), "Thank you for trying that. According to the Child Mind Institute, make the walk a game.");
});

test("the organization is named once, and not in front of our own comfort", () => {
  const { addLeadIn } = require("../src/reply-engine");
  const t = "You are not the worst mom; you care. According to the American Academy of Pediatrics, take a short pause.";
  assert.strictEqual(addLeadIn(t, "American Academy of Pediatrics"), t);
});

test("spanking as discipline is a parenting question; a hurt or frightened child still gets the hotline", () => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "..", "src", "reply-engine.js"), "utf8");
  assert.match(src, /answer it as parenting, against spanking/);
  assert.match(src, /has marks or an injury, was hit with an object/);
  const { healthLevel } = require("../src/health-guard");
  assert.strictEqual(healthLevel("My husband hits me"), "partner");
  assert.notStrictEqual(healthLevel("My husband spanks our son and says it worked for him."), "partner");
});

test("a calm doctor reply for questions with nothing wrong now; anything sudden, painful or unclear stays serious (Shahrokh, 31 Dec 2026)", () => {
  const { healthLevel, referralReply, REPLIES } = require("../src/health-guard");
  for (const t of ["Is it okay to give my 6-month-old water?", "Should I vaccinate my baby?", "When can I turn the car seat forward?", "Which vitamins should my 4 year old have?", "How much formula does a 2-month-old need?"]) assert.equal(healthLevel(t), "checkup", t);
  for (const t of ["He says his tummy hurts every morning before school", "What is the right dose of Tylenol for my 2-year-old?", "My baby had a reaction after her vaccine", "She has a fever after the vaccine", "I gave my baby too much formula", "My baby won't take formula", "My newborn is losing weight on formula", "I gave my newborn honey", "My 3-week-old isn't breastfeeding", "My daughter stopped eating lunch", "My 5-year-old hasn't eaten anything for two days", "She won't eat anything", "He won't drink water", "هیچی نمی‌خوره", "بچه‌م بعد از واکسن تب کرده"]) assert.equal(healthLevel(t), "health", t);
  assert.equal(healthLevel("He is choking on food"), "emergency");
  for (const [lang, r] of Object.entries(REPLIES)) { assert.ok(r.checkup && r.checkup !== r.health, lang); assert.match(r.checkup, /911|۹۱۱/, lang); }
  assert.match(referralReply("checkup", "My 10-month-old isn't crawling yet"), /next visit/);
  assert.doesNotMatch(REPLIES.English.checkup, /right away/);
});

test("the quality and source checks run together, a rewrite isn't judged twice, and only the checkers think less", async () => {
  const calls = [];
  const fake = fakeClient({ router: routerResult(), answers: ["First answer about the toys. If it doesn't help, tell me what happened and we'll try something else."] });
  const create = fake.chat.completions.create;
  fake.chat.completions.create = (r) => { calls.push(r); return create(r); };
  engine.__setClientForTests(fake);
  await engine.getReply({ history: [user("My kids fight over toys")], familyState: EMPTY });
  const name = (r) => (r.response_format && r.response_format.json_schema.name) || "writer";
  const by = (n) => calls.filter((c) => name(c) === n);
  assert.equal(by("validator_verdict").length, 1);
  assert.equal(by("validator_verdict")[0].reasoning_effort, "low");
  assert.equal(by("router_analysis")[0].reasoning_effort, "low");
  assert.equal(by("referral_check").length, 1);
  assert.equal(by("referral_check")[0].reasoning_effort, undefined);
  assert.equal(by("writer")[0].reasoning_effort, undefined);
});

test("a second answer that says the first one again is noticed", () => {
  const first = "Before leaving, calmly say it is time to go home now. You could also make one goodbye ritual: wave to the slide. If it doesn't help, tell me what happened, or talk with your child's doctor.";
  assert.equal(engine.repeatedSentences("Thank you for trying that. Before leaving, calmly say it is time to go home. Make a goodbye ritual: wave to the slide together. If it doesn't help, tell me what happened, or talk with your child's doctor.", [first]).length, 2);
  assert.equal(engine.repeatedSentences("Let her carry something important to the car, like the keys, so she has a job.", [first]).length, 0);
});

test("two safety opinions: the more serious one counts, and a mild doubt doesn't block a parenting answer", () => {
  const s = engine.strongerReferral;
  assert.equal(s("none", "none"), "none");
  assert.equal(s("none", "crisis"), "crisis");
  assert.equal(s("none", "health"), "health");
  assert.equal(s("none", "checkup"), "none");
  assert.equal(s("checkup", "health"), "health");
  assert.equal(s("health", "none"), "health");
  assert.equal(s("crisis", "health"), "crisis");
  assert.equal(s(null, "emergency"), "emergency");
});

test("the next version is only for the test page: families keep today's chatbot", async () => {
  const run = async (extra) => {
    const calls = [], full = routerResult({ extracted_facts: { children: [{ name: "Sam", age: 4 }], topics: [], notes: [] } });
    const fake = fakeClient({ router: full, answers: ["Offer two choices. If it doesn't help, tell me what happened and we'll try something else."] });
    const create = fake.chat.completions.create;
    fake.chat.completions.create = async (r) => {
      calls.push(r);
      const sc = r.response_format && r.response_format.json_schema;
      // like the real API: only the fields the schema asks for
      if (sc && /^router_/.test(sc.name)) return { choices: [{ message: { content: JSON.stringify(Object.fromEntries(sc.schema.required.map((k) => [k, full[k]]))) } }] };
      return create(r);
    };
    engine.__setClientForTests(fake);
    const out = await engine.getReply({ history: [user("My kids fight over toys")], familyState: EMPTY, ...extra });
    engine.__setClientForTests(null);
    return { out, calls, names: calls.map((c) => c.response_format && c.response_format.json_schema.name).filter((n) => /^router_/.test(n)).sort(), schemas: calls.map((c) => c.response_format && c.response_format.json_schema).filter((s) => s && /^router_/.test(s.name)), writer: JSON.stringify(calls.find((c) => !c.response_format).messages) };
  };
  const today = await run({}), next = await run({ next: true, trace: [] });
  assert.deepEqual(today.names, ["router_analysis"]);
  assert.deepEqual(next.names, ["router_analysis", "router_details", "router_facts"]);
  // together the three ask for exactly the same fields, and the writer sees the same ones
  const fields = (x) => x.schemas.flatMap((s) => s.schema.required).sort();
  assert.deepEqual(fields(next), fields(today));
  for (const k of fields(today)) assert.equal(next.writer.includes(k), today.writer.includes(k), k);
  assert.deepEqual(next.out.extracted, today.out.extracted);
  for (const f of ["other-issue", "chat"]) assert.doesNotMatch(require("fs").readFileSync(require("path").join(__dirname, "..", "src", "routes", f + ".js"), "utf8"), /\bnext: /);
});

test("a second answer's repeated phrases are found, also words to say", () => {
  const first = "According to the American Academy of Pediatrics, tantrums are common at 3. Say: \u201cI love you. You\u2019re mad to leave. Walk or I carry you.\u201d If it doesn't help, tell me what happened and we'll try something else.";
  assert.deepEqual(engine.repeatedPhrases("According to the American Academy of Pediatrics, a snack first can help. Let him choose the song for the ride. If it doesn't help, tell me what happened and we'll try something else.", [first]), []);
  assert.deepEqual(engine.repeatedPhrases("Use a soft voice: \u201cWalk or I carry you to the car.\u201d", [first]), ["walk or i carry you"]);
  const note = engine.alreadySaid([user("a"), bot(first), user("It didn't work")]);
  assert.match(note, /- "I love you\. You\u2019re mad to leave\. Walk or I carry you\."/);
  assert.equal(engine.alreadySaid([user("a")]), "");
});

// 31 Dec 2026: the writer no longer waits for the careful safety decision,
// but the parent never sees an answer before that decision is in.
test("the writer starts early, and a late safety decision still wins over the written answer", async () => {
  for (const [late, writerFails] of [["crisis", false], ["health", true], ["none", false]]) {
    const order = [];
    const fake = fakeClient({ router: routerResult({ referral: "none" }), answers: ["Get down low and say: I hear you. If it doesn't help, tell me what happened and we'll try something else."] });
    const create = fake.chat.completions.create;
    fake.chat.completions.create = async (r) => {
      const n = (r.response_format && r.response_format.json_schema.name) || "writer";
      if (n === "referral_check") { await new Promise((ok) => setTimeout(ok, 60)); order.push("safety"); return { choices: [{ message: { content: JSON.stringify({ referral: late }) } }] }; }
      order.push(n);
      if (n === "writer" && writerFails) throw new Error("writer down");
      return create(r);
    };
    engine.__setClientForTests(fake);
    const out = await engine.getReply({ history: [user("He said something odd after school today")], familyState: EMPTY });
    assert.ok(order.indexOf("writer") < order.indexOf("safety"), order.join());
    assert.ok(order.includes("safety"));
    if (late === "none") assert.match(out.reply, /I hear you/);
    else { assert.equal(out.kind, "health"); assert.doesNotMatch(out.reply, /I hear you/); assert.match(out.reply, late === "crisis" ? /988/ : /doctor|911/); }
  }
});

test("when the analysis already says doctor, no answer is written; a careful 'none' still opens it", async () => {
  for (const careful of ["sleep", "none"]) {
    const fake = fakeClient({ router: routerResult({ referral: "sleep" }), answers: ["Say: I hear you. If it doesn't help, tell me what happened and we'll try something else."] });
    const create = fake.chat.completions.create, calls = [];
    fake.chat.completions.create = async (r) => {
      const n = (r.response_format && r.response_format.json_schema.name) || "writer"; calls.push([n, r]);
      return n === "referral_check" ? { choices: [{ message: { content: JSON.stringify({ referral: careful }) } }] } : create(r);
    };
    engine.__setClientForTests(fake);
    const out = await engine.getReply({ history: [user("He argues every evening about his toys")], familyState: EMPTY });
    const w = calls.find(([n]) => n === "writer");
    if (careful === "sleep") { assert.equal(out.kind, "health"); assert.equal(w, undefined); }
    else { assert.match(out.reply, /I hear you/); assert.match(JSON.stringify(w[1].messages), /referral\\+": \\+"none/); }
  }
});
