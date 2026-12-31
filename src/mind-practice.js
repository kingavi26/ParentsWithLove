// Practice for "Minds With Love" (admin-only lab, Dec 2026): the person
// rehearses a hard conversation while the AI plays the other person, then
// gets short feedback. Separate from the parenting site's Practice page.
// Same safety layers as mind-chat: the crisis/danger/sexual check runs on
// every message before any AI call, and nothing is stored.
const { guardReply } = require("./mind-chat");

const hasRealKey = Boolean(process.env.OPENAI_API_KEY);
let client = null;
if (hasRealKey) {
  const OpenAI = require("openai");
  client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}
const MODEL = process.env.MIND_MODEL || process.env.PIPELINE_MODEL || "gpt-5.6-terra";
const MAX_TURNS = 16;

const SCENARIOS = [
  { id: "chores", topic: "Couples", title: "The chores fight with my partner", other: "your partner",
    setup: "You feel you do most of the housework and you're tired of it. Your partner gets defensive when you bring it up.",
    goal: "Raise it calmly, say how you feel and what you need, and agree on one small plan.",
    persona: "the person's live-in partner. You feel you also work hard and you get a bit defensive at first ('I do plenty!'), but you soften and cooperate when you hear an 'I feel... I need...' message without blame. If they attack your character, you get more defensive." },
  { id: "money", topic: "Couples", title: "Talking about money with my partner", other: "your partner",
    setup: "Your partner spent a lot on something without talking to you first, and money is tight.",
    goal: "Share your worry without blaming, listen to their side, and agree on a way to decide together.",
    persona: "the person's partner who made a big purchase without discussing it. You feel a little embarrassed and justify it at first, but you open up if they stay calm and curious." },
  { id: "distant", topic: "Couples", title: "We feel distant lately", other: "your partner",
    setup: "You and your partner barely talk anymore beyond logistics. You miss feeling close.",
    goal: "Tell them you miss them, without criticism, and suggest one small way to reconnect.",
    persona: "the person's partner who is busy and tired. You didn't realize they felt this way, and you respond warmly to a gentle bid for connection, but feel criticized by 'you never...'." },
  { id: "workload", topic: "Work", title: "Telling my boss I have too much work", other: "your manager",
    setup: "Your manager keeps adding tasks, and you're working late every night.",
    goal: "Explain the load calmly and ask which tasks to prioritize or move.",
    persona: "the person's busy manager. You're under pressure yourself and say 'everyone is busy' at first, but you respond well to a clear list of tasks and a request to set priorities." },
  { id: "credit", topic: "Work", title: "A coworker took credit for my work", other: "your coworker",
    setup: "A coworker presented your analysis in a meeting as their own.",
    goal: "Raise it directly but calmly, and agree on how you'll share credit from now on.",
    persona: "the person's coworker who presented their work. You downplay it ('it was a team thing') at first, but agree to share credit when they stay calm and specific." },
  { id: "friend", topic: "Relationships", title: "My friend hurt my feelings", other: "your friend",
    setup: "Your close friend cancelled on your birthday at the last minute and didn't explain.",
    goal: "Tell them you were hurt, listen to them, and keep the friendship.",
    persona: "the person's close friend who cancelled last-minute. You feel guilty and a bit awkward, and you apologize sincerely if they share their hurt without attacking." },
  { id: "parent", topic: "Relationships", title: "Setting a boundary with my mother", other: "your mother",
    setup: "Your mother criticizes your choices every time you talk.",
    goal: "Set one kind, clear boundary and change the subject, without a fight.",
    persona: "the person's loving but critical mother. You say 'I'm just worried about you' and push a little, but you accept a kind, calm boundary." }
];

function scenarioById(id) { return SCENARIOS.find((s) => s.id === id); }

function cleanHistory(h) {
  return (Array.isArray(h) ? h : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-MAX_TURNS)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
}

function rolePrompt(s) {
  return `You are playing ${s.persona}
This is a practice role-play on ParentsWithLove's "Minds With Love" so the person can rehearse a hard conversation. Situation: ${s.setup}
Stay in character as ${s.other}. Reply in 1-3 short, natural sentences, in the language the person writes in. Be realistic, not perfect, but never cruel, insulting, threatening or abusive, and never mention being an AI. Soften as the person uses calm, blame-free words; get a little more defensive when they blame or attack. Let the conversation reach a reasonable, hopeful end within a few exchanges. If the person brings up a different subject than the situation, go along with what they raised, still as the same person.
If the person says something that suggests real danger, self-harm or abuse, step out of the role and gently give 988 (US) or 911.`;
}

const FEEDBACK_PROMPT = `You are a warm, practical communication coach. Give feedback on the person's side of a practice conversation, in the language they wrote in, in about 80-130 words, plain text, no headings or lists:
1) One or two specific things they did well, quoting their words.
2) The ONE most useful thing to change (for example blame or "you always/never", criticizing character, not saying what they need, not listening).
3) A better sentence they could use next time, about the same topic they actually raised, in quotes, using "I feel... when... I need..." where it fits.
End with one short encouraging line. Never diagnose or label anyone.
Judge what the person actually said. If they talked about a different subject than the situation (for example their workload instead of chores), give feedback on what they said and never tell them to switch to the situation's topic. Address the other person by the role they actually spoke to.`;

function demoRole(s, turn) {
  const lines = {
    0: `Okay... what's going on? (Demo mode: I'm playing ${s.other}.)`,
    1: "I hear you. I didn't realize it felt that way to you.",
    2: "Alright, let's try that. Thanks for telling me calmly."
  };
  return lines[Math.min(turn, 2)];
}

async function practiceReply({ scenarioId, history }) {
  const s = scenarioById(scenarioId);
  if (!s) throw new Error("Unknown scenario");
  const h = cleanHistory(history);
  const last = h[h.length - 1];
  if (!last || last.role !== "user" || !last.content.trim()) throw new Error("Empty message");
  const guarded = guardReply(last.content);
  if (guarded) return { reply: guarded.reply, kind: guarded.kind, outOfRole: true };
  if (!client) return { reply: demoRole(s, h.filter((m) => m.role === "user").length - 1), kind: "role" };
  const c = await client.chat.completions.create({ model: MODEL, messages: [{ role: "system", content: rolePrompt(s) }, ...h] });
  return { reply: String(c.choices[0].message.content || "").trim(), kind: "role" };
}

async function practiceFeedback({ scenarioId, history }) {
  const s = scenarioById(scenarioId);
  if (!s) throw new Error("Unknown scenario");
  const h = cleanHistory(history);
  if (!h.some((m) => m.role === "user")) throw new Error("Empty message");
  for (const m of h) if (m.role === "user") { const g = guardReply(m.content); if (g) return { feedback: g.reply, kind: g.kind }; }
  if (!client) {
    return { feedback: "You stayed calm and said how you felt, which makes it much easier for the other person to listen. Next time, add what you need: \"I feel worn out when I do most of the cleaning. I need us to split it, could you take the dishes?\" You're doing well. (Demo mode: add an OpenAI key for real feedback.)", kind: "feedback" };
  }
  const transcript = h.map((m) => (m.role === "user" ? "Person: " : s.other + ": ") + m.content).join("\n");
  const c = await client.chat.completions.create({
    model: MODEL,
    messages: [{ role: "system", content: FEEDBACK_PROMPT }, { role: "user", content: `Situation: ${s.setup}\nTheir goal: ${s.goal}\n\nConversation:\n${transcript}` }]
  });
  return { feedback: String(c.choices[0].message.content || "").trim(), kind: "feedback" };
}

function publicScenarios() {
  return SCENARIOS.map(({ id, topic, title, other, setup, goal }) => ({ id, topic, title, other, setup, goal }));
}

function __setClientForTests(f) { client = f; }

module.exports = { practiceReply, practiceFeedback, publicScenarios, SCENARIOS, __setClientForTests };
