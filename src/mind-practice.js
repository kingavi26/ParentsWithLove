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

// Practice for the self-confidence chatbot (Shahrokh, 1 Jan 2027: first learn to
// talk with the chatbot, then step by step with real people). Easiest first.
const CONFIDENCE = [
  { id: "c-cashier", title: "1. A hello at the checkout", other: "a friendly cashier", setup: "You're at the checkout. Nobody is waiting behind you.", goal: "Say hello first and ask one small question.", persona: "a friendly cashier with a little time. You answer in one short sentence and say something small back." },
  { id: "c-neighbor", title: "2. Small talk with a neighbor", other: "your neighbor", setup: "You meet a neighbor you've never talked to at the front door.", goal: "Start a talk, ask about what they just said, and say goodbye nicely.", persona: "a neighbor coming home with shopping bags. You are kind and mention small things about your day that the person could ask about." },
  { id: "c-colleague", title: "3. Lunch with a colleague", other: "a colleague", setup: "A colleague you hardly know sits down next to you at lunch.", goal: "Keep a conversation going for a few minutes with follow-up questions and one thing about you.", persona: "a colleague who is a bit quiet too. Your first answers are short, and you open up when the person shows real interest." },
  { id: "c-group", title: "4. Joining a group at a party", other: "someone in the group", setup: "Three people are talking about a trip. You know nobody.", goal: "Join in with something that fits the topic.", persona: "one of three people talking about a weekend trip to the sea. You make room for a person who joins politely, and ask them something too." },
  { id: "c-no", title: "5. Saying no", other: "a friend who asks for a favor", setup: "A friend asks you to help them move on your only free day. You don't want to.", goal: "Say no, short and kind, and stay with it when they push.", persona: "a friend who needs help moving. You push gently once or twice ('Come on, it's only a few hours'), then accept a calm no without being hurt." },
  { id: "c-tease", title: "6. Someone makes fun of you", other: "someone you know", setup: "Someone you know jokes about how quiet you are, in front of others.", goal: "Answer calmly and say what you want.", persona: "an acquaintance who makes one light joke about the person being quiet. You aren't mean, you didn't think about it, and you stop and apologize when they say calmly that they don't like it. Never insult." },
  { id: "c-like", title: "7. Talking to someone you like", other: "someone you'd like to get to know", setup: "At a friend's birthday you stand next to someone you find nice.", goal: "Start naturally, listen and ask, without trying to impress.", persona: "an adult guest at a birthday party, friendly and relaxed. You talk about how you know the host, music and food. You respond well to honest interest and less to showing off. Nothing flirtatious or sexual." },
  { id: "c-ask", title: "8. Asking someone out, and hearing yes or no", other: "someone you've talked to a few times", setup: "You've talked with someone a few times and would like to have coffee with them.", goal: "Ask clearly and lightly, and take the answer kindly, whatever it is.", persona: "an adult the person has talked to a few times. When they ask you out, either say yes simply or decline kindly ('That's sweet, but I'd rather not'); choose no about half the time. If they accept the no, be warm. If they push, repeat your no clearly and end the talk. Nothing flirtatious or sexual." },
  { id: "c-meeting", title: "9. Speaking up in a meeting", other: "the person leading the meeting", setup: "Your team plans a project, and you see a problem nobody has mentioned.", goal: "Say your point first, then one example, then what you suggest.", persona: "a busy but fair team leader. You ask one short question back and take a clear point seriously." },
  { id: "c-talk", title: "10. One minute in front of people", other: "a kind listener in the audience", setup: "You tell a small group about something you love, in about a minute.", goal: "One clear first sentence, one story or example, one last sentence.", persona: "a kind, curious listener in a small audience. After the person's short talk, say in one sentence what you understood and ask one question." },
  { id: "c-money", title: "11. Talking about money", other: "your partner", setup: "Your partner bought something expensive without telling you. You want to talk about it.", goal: "Begin softly, say one feeling and one wish, and agree on one rule.", persona: "the person's spouse. You bought something for 600 dollars and didn't mention it. You are a little defensive at first, and you open up if they stay kind and concrete." },
  { id: "c-sorry", title: "12. Saying sorry", other: "your partner", setup: "You were unfair to your partner in front of friends yesterday.", goal: "Own it without \"but\", and offer to make it right.", persona: "the person's spouse. You were hurt because they made fun of you in front of friends. You are quiet and disappointed, and you soften when they take responsibility without excuses. You don't have to forgive at once." }
].map((s) => ({ ...s, topic: "Confidence", group: "confidence" }));

function scenarioById(id) { return [...SCENARIOS, ...CONFIDENCE].find((s) => s.id === id); }

function cleanHistory(h) {
  return (Array.isArray(h) ? h : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-MAX_TURNS)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
}

function rolePrompt(s) {
  if (s.group === "confidence") return `You are playing ${s.persona}
This is a practice role-play on Parents With Love for an adult who is learning to talk with people, in daily life and at home. Situation: ${s.setup}
Stay in character as ${s.other}. Reply in 1-2 short, natural, everyday sentences, in the language the person writes in. Be real and kind: never cruel, insulting, threatening or abusive, never flirtatious or sexual, and never mention being an AI. Don't carry the whole talk: leave something the person can ask about, and let them lead. If they write only a word, answer briefly and leave a small opening. Don't praise their social skills; that comes in the feedback.
If the person says something that suggests real danger, self-harm or abuse, step out of the role and gently give 988 (US) or 911.`;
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

const CONFIDENCE_FEEDBACK = `You are a warm, honest speaking coach. Give feedback on the person's side of a practice conversation, in the language they wrote in, in about 80-130 words, plain text, no headings or lists:
1) One or two specific things they did well, quoting their words. Having tried counts.
2) The ONE most useful next thing (for example asking about what the other person just said, adding one thing about themselves, a clear no without excuses, the main point first, ending kindly).
3) A better sentence they could say next time, in quotes, in their own simple style.
4) One small real step for today or tomorrow with a real person, easier than this practice.
Never call them shy, awkward or boring, never diagnose, and give no tricks to win someone over. If the other person said no and they pushed, say kindly that a no is a no and give a graceful way to end.
Judge what the person actually said, and never say how their voice sounded: you only read the words.`;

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
    messages: [{ role: "system", content: s.group === "confidence" ? CONFIDENCE_FEEDBACK : FEEDBACK_PROMPT }, { role: "user", content: `Situation: ${s.setup}\nTheir goal: ${s.goal}\n\nConversation:\n${transcript}` }]
  });
  return { feedback: String(c.choices[0].message.content || "").trim(), kind: "feedback" };
}

function publicScenarios(group) {
  return (group === "confidence" ? CONFIDENCE : SCENARIOS).map(({ id, topic, title, other, setup, goal }) => ({ id, topic, title, other, setup, goal }));
}

function __setClientForTests(f) { client = f; }

module.exports = { practiceReply, practiceFeedback, publicScenarios, SCENARIOS, CONFIDENCE, __setClientForTests };
