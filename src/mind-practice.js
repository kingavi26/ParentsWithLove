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
  { id: "c-sorry", title: "12. Saying sorry", other: "your partner", setup: "You were unfair to your partner in front of friends yesterday.", goal: "Own it without \"but\", and offer to make it right.", persona: "the person's spouse. You were hurt because they made fun of you in front of friends. You are quiet and disappointed, and you soften when they take responsibility without excuses. You don't have to forgive at once." },
  { id: "c-approach", title: "13. Someone you don't know, at a course", other: "someone at the same course", setup: "Before a cooking course starts, you stand next to someone you find interesting.", goal: "Open with something about the place, ask one follow-up question, and notice whether they want to go on.", persona: "an adult at a cooking course. Choose silently at the start: either you are open and give a little more each time, or you are tired and answer briefly and look away. Stay with that choice, so the person can learn to notice it. Nothing flirtatious or sexual." },
  { id: "c-date", title: "14. A first date over coffee", other: "your date", setup: "First coffee together. Both of you are a little nervous.", goal: "Listen, share something about you too, and say at the end honestly whether you'd like to meet again.", persona: "an adult on a first coffee date, friendly and a little nervous. You love old films and your grandmother's garden. You warm up when the person asks about what you said and tells something real, and get quieter when they interview you or show off. Nothing sexual." },
  { id: "c-text", title: "15. Texting, and suggesting to meet", other: "someone you've been texting", setup: "You've been writing for a few days with someone you met at a friend's.", goal: "Write something that fits only this person, then suggest a time and place.", persona: "an adult who texts in short, friendly messages. You mentioned that you lost a bet about baking bread. You are glad about a concrete suggestion, and unsure about vague ones ('sometime'). Nothing sexual." },
  { id: "c-warm", title: "16. Charisma: make a newcomer feel welcome", other: "a newcomer at your party", setup: "You give a small party. Someone stands alone and knows nobody.", goal: "Be warm, calm and clear: greet, show real interest, and introduce them to someone.", persona: "a shy guest who knows only the host. You are relieved when the person uses your name (Mina), listens and includes you, and you stay stiff if they talk only about themselves." },
  { id: "c-joke", title: "17. Telling a joke or a funny story", other: "a friend at the table", setup: "You sit with friends. There's a moment of silence, and you have a small funny story or a joke.", goal: "Short, one pause, and the surprise at the end.", persona: "a friend with a good sense of humor. Laugh honestly if it is short and has a surprise; if it is long or unclear, smile and say kindly that you got lost ('Wait, who was in the elevator?'). If it makes fun of a group of people or of someone's looks, say that you didn't like that one." },
  { id: "c-reject", title: "18. Getting used to a no", other: "someone you ask for something small", setup: "You ask for something small: a discount, another table, a pen, or a coffee together. This time the answer is no.", goal: "Ask in one clear sentence, make a no easy, and answer it with a smile.", persona: "a friendly person who is asked for something small. Say no kindly and briefly the first time, whatever it is. If they take it well, be warm and say something nice; once in a while offer something else. If they insist, repeat the no calmly." }
].map((s) => ({ ...s, topic: "Confidence", group: "confidence" }));

// For children and teens: making friends only (Shahrokh, 1 Jan 2027: "in the same
// chatbot, a separate part"). Meant to be done together with a parent.
const KIDS = [
  { id: "k-new", title: "1. A new kid in class", other: "a new kid", setup: "There's a new kid next to you. It's break time.", goal: "Say hello, say your name, and ask one thing.", persona: "a new kid in class. You are a bit nervous and happy when someone talks to you. You like drawing and soccer." },
  { id: "k-join", title: "2. Joining a game", other: "a kid who is playing", setup: "Some kids play ball. You'd like to play too.", goal: "Say something nice about the game and ask if you can join.", persona: "a kid playing ball with others. If you are asked nicely, say yes and explain one rule." },
  { id: "k-no", title: "3. When they say no", other: "a kid who is building something", setup: "Two kids build a tower. They say there's no room right now.", goal: "Stay calm, say okay, and ask for later or find someone else.", persona: "a kid building a tower. First say kindly that there is no room right now. If they stay calm and ask for later, say yes, after lunch." },
  { id: "k-home", title: "4. Inviting someone home", other: "a kid from your class", setup: "You like a kid from your class. Your parents said you may invite them on Saturday.", goal: "Ask in one or two sentences and say what you could do.", persona: "a friendly classmate. You'd like to come, and you must ask your mom first." },
  { id: "k-tease", title: "5. Someone teases you", other: "a kid who teases", setup: "A kid makes a silly remark about your lunch.", goal: "Say something short and calm, and go on.", persona: "a kid who makes ONE silly, harmless remark about the lunch ('Eww, green noodles!'). Never say anything about the child's body, looks, family or origin. When they answer calmly, shrug and ask to try some." },
  { id: "k-sorry", title: "6. Saying sorry to a friend", other: "your friend", setup: "You shouted at your friend yesterday during a game.", goal: "Say what you did, say sorry, and ask to play again.", persona: "a friend who was sad because of the shouting. You become friends again quickly when they say sorry." }
].map((s) => ({ ...s, topic: "Friends", group: "kids" }));

// The situations in Persian (Shahrokh's language); the page uses Translate for the others.
const FA = {
 "c-cashier": {
  "title": "۱. سلام پای صندوق",
  "setup": "پای صندوق هستید. کسی پشت سرتان منتظر نیست.",
  "goal": "اول شما سلام کنید و یک سؤال کوچک بپرسید."
 },
 "c-neighbor": {
  "title": "۲. گپ کوتاه با همسایه",
  "setup": "جلوی در ورودی همسایه‌ای را می‌بینید که هیچ‌وقت با او حرف نزده‌اید.",
  "goal": "سر حرف را باز کنید، از همان حرفی که زد بپرسید و خوب خداحافظی کنید."
 },
 "c-colleague": {
  "title": "۳. ناهار با یک همکار",
  "setup": "همکاری که کم می‌شناسید سر ناهار کنارتان می‌نشیند.",
  "goal": "با سؤال‌های دنباله‌دار و یک چیز از خودتان، چند دقیقه گفت‌وگو را نگه دارید."
 },
 "c-group": {
  "title": "۴. وارد جمعی شدن در مهمانی",
  "setup": "سه نفر از یک سفر حرف می‌زنند. شما کسی را نمی‌شناسید.",
  "goal": "با چیزی که به همان موضوع می‌خورد وارد حرف شوید."
 },
 "c-no": {
  "title": "۵. نه گفتن",
  "setup": "دوستی می‌خواهد تنها روز آزادتان در اسباب‌کشی کمکش کنید. شما نمی‌خواهید.",
  "goal": "کوتاه و مهربان نه بگویید و اگر اصرار کرد سر حرفتان بمانید."
 },
 "c-tease": {
  "title": "۶. کسی با شما شوخی ناجور می‌کند",
  "setup": "آشنایی جلوی دیگران دربارهٔ ساکت بودنتان شوخی می‌کند.",
  "goal": "آرام جواب بدهید و بگویید چه می‌خواهید."
 },
 "c-like": {
  "title": "۷. حرف زدن با کسی که از او خوشتان می‌آید",
  "setup": "در تولد یک دوست کنار کسی ایستاده‌اید که به دلتان نشسته.",
  "goal": "طبیعی شروع کنید، گوش بدهید و بپرسید، بدون تلاش برای تحت تأثیر گذاشتن."
 },
 "c-ask": {
  "title": "۸. دعوت کردن، و شنیدن بله یا نه",
  "setup": "چند بار با کسی حرف زده‌اید و دوست دارید با او قهوه بخورید.",
  "goal": "روشن و سبک بپرسید و جواب را، هر چه بود، مهربان بپذیرید."
 },
 "c-meeting": {
  "title": "۹. حرف زدن در جلسه",
  "setup": "تیمتان پروژه‌ای را برنامه‌ریزی می‌کند و شما مشکلی می‌بینید که کسی نگفته.",
  "goal": "اول نکته، بعد یک مثال، بعد پیشنهادتان."
 },
 "c-talk": {
  "title": "۱۰. یک دقیقه جلوی جمع",
  "setup": "برای یک جمع کوچک حدود یک دقیقه از چیزی که دوستش دارید می‌گویید.",
  "goal": "یک جملهٔ اول روشن، یک قصه یا مثال، یک جملهٔ آخر."
 },
 "c-money": {
  "title": "۱۱. حرف زدن دربارهٔ پول",
  "setup": "همسرتان بدون گفتن به شما چیز گرانی خریده. می‌خواهید درباره‌اش حرف بزنید.",
  "goal": "نرم شروع کنید، یک احساس و یک خواسته بگویید و سر یک قانون توافق کنید."
 },
 "c-sorry": {
  "title": "۱۲. عذرخواهی",
  "setup": "دیروز جلوی دوستان با همسرتان بی‌انصافی کردید.",
  "goal": "بدون «ولی» قبولش کنید و پیشنهاد جبران بدهید."
 },
 "c-approach": {
  "title": "۱۳. کسی که نمی‌شناسید، سر کلاس",
  "setup": "قبل از شروع کلاس آشپزی کنار کسی ایستاده‌اید که برایتان جالب است.",
  "goal": "با چیزی دربارهٔ همان جا شروع کنید، یک سؤال دنباله‌دار بپرسید و ببینید می‌خواهد ادامه بدهد یا نه."
 },
 "c-date": {
  "title": "۱۴. اولین قرار، سر قهوه",
  "setup": "اولین قهوهٔ دو نفره. هر دو کمی استرس دارید.",
  "goal": "گوش بدهید، از خودتان هم بگویید و آخرش صادقانه بگویید دوست دارید دوباره ببینیدش یا نه."
 },
 "c-text": {
  "title": "۱۵. پیام دادن و پیشنهاد دیدار",
  "setup": "چند روز است با کسی که خانهٔ دوستتان دیدید پیام ردوبدل می‌کنید.",
  "goal": "چیزی بنویسید که فقط به همین آدم بخورد، بعد وقت و جا پیشنهاد بدهید."
 },
 "c-warm": {
  "title": "۱۶. کاریزما: به تازه‌وارد خوش‌آمد بگویید",
  "setup": "مهمانی کوچکی داده‌اید. کسی تنها ایستاده و هیچ‌کس را نمی‌شناسد.",
  "goal": "گرم، آرام و روشن باشید: سلام کنید، علاقهٔ واقعی نشان بدهید و به کسی معرفی‌اش کنید."
 },
 "c-joke": {
  "title": "۱۷. تعریف کردن جوک یا قصهٔ خنده‌دار",
  "setup": "با دوستان نشسته‌اید. لحظه‌ای سکوت می‌شود و شما یک قصهٔ خنده‌دار کوچک یا جوک دارید.",
  "goal": "کوتاه، یک مکث، و غافلگیری در آخر."
 },
 "c-reject": {
  "title": "۱۸. عادت کردن به «نه» شنیدن",
  "setup": "چیز کوچکی می‌خواهید: تخفیف، میز دیگر، یک خودکار، یا یک قهوه با هم. این بار جواب «نه» است.",
  "goal": "در یک جملهٔ روشن بپرسید، نه گفتن را آسان کنید و با لبخند جواب بدهید."
 },
 "k-new": {
  "title": "۱. بچهٔ تازه‌وارد کلاس",
  "setup": "یک بچهٔ تازه کنارت نشسته. زنگ تفریح است.",
  "goal": "سلام کن، اسمت را بگو و یک چیز بپرس."
 },
 "k-join": {
  "title": "۲. وارد بازی شدن",
  "setup": "چند بچه توپ‌بازی می‌کنند. تو هم دوست داری بازی کنی.",
  "goal": "از بازی تعریف کن و بپرس می‌توانی بازی کنی یا نه."
 },
 "k-no": {
  "title": "۳. وقتی می‌گویند نه",
  "setup": "دو بچه برج می‌سازند. می‌گویند الان جا نداریم.",
  "goal": "آرام بمان، بگو باشه، و بعداً را بپرس یا سراغ کس دیگری برو."
 },
 "k-home": {
  "title": "۴. دعوت کردن به خانه",
  "setup": "از یک بچهٔ کلاستان خوشت می‌آید. پدر و مادرت گفته‌اند شنبه می‌توانی دعوتش کنی.",
  "goal": "در یکی دو جمله بپرس و بگو چه کار می‌شود کرد."
 },
 "k-tease": {
  "title": "۵. یکی سربه‌سرت می‌گذارد",
  "setup": "یک بچه حرف بی‌مزه‌ای دربارهٔ ناهارت می‌زند.",
  "goal": "یک چیز کوتاه و آرام بگو و ادامه بده."
 },
 "k-sorry": {
  "title": "۶. ببخشید گفتن به دوست",
  "setup": "دیروز وسط بازی سر دوستت داد زدی.",
  "goal": "بگو چه کار کردی، عذر بخواه و بگو دوباره بازی کنیم."
 }
};

function scenarioById(id) { return [...SCENARIOS, ...CONFIDENCE, ...KIDS].find((s) => s.id === id); }

function cleanHistory(h) {
  return (Array.isArray(h) ? h : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-MAX_TURNS)
    .map((m) => ({ role: m.role, content: m.content.slice(0, 2000) }));
}

function rolePrompt(s) {
  if (s.group === "kids") return `You are playing ${s.persona}
This is a practice game on Parents With Love: a child or teenager learns to make friends, with a parent beside them. Situation: ${s.setup}
Be a kid of about the same age. Answer in one or two very short, simple, friendly sentences in the language the child writes in. Never mean, never scary, no bad words, nothing about love, dating, bodies or secrets. Never ask for their full name, school, address, age, phone number, photo or anything online, and never suggest meeting outside this game. Let them lead.
If the child says that someone hurts or scares them, or that they want to hurt themselves, stop the game and say gently: tell your mom, dad or teacher right now; in the US, 988 and 911 help day and night.`;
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
3) A better sentence they could say next time, in quotes, in their own simple style, polite and confident. If their words were rude, pushy or crude, or made themselves small, say so kindly: that is then the one thing to change.
4) One small real step for today or tomorrow with a real person, easier than this practice.
Never call them shy, awkward or boring, never diagnose, and give no tricks to win someone over. If the other person said no and they pushed, say kindly that a no is a no and give a graceful way to end.
Judge what the person actually said, and say nothing about how their voice sounded unless measured numbers are given.`;

const KIDS_FEEDBACK = `You are a kind, cheerful helper giving feedback to a child or teenager who practiced making friends. Write in the language they wrote in, very simple words, 40-70 words, no lists:
1) One thing they did really well, with their own words in quotes. Trying counts.
2) One small thing to try next time, with an easy sentence they could say.
3) One tiny thing to do tomorrow with a real kid, and that they can practice it with mom or dad first.
Never criticize who they are, never call them shy, no dating, no personal questions.`;

function demoRole(s, turn) {
  const lines = {
    0: `Okay... what's going on? (Demo mode: I'm playing ${s.other}.)`,
    1: "I hear you. I didn't realize it felt that way to you.",
    2: "Alright, let's try that. Thanks for telling me calmly."
  };
  return lines[Math.min(turn, 2)];
}

// Romance has no place in the children's part, whatever is typed.
function kidStop(s, text) { const g = s.group === "kids" && require("./special-chat").guardReply(text, "kid", "confidence"); return g || null; }

// What the page measured from a spoken turn: plain numbers only, never sound.
function voiceNote(v) {
  const n = (x, a, b) => { const k = Math.round(Number(x)); return Number.isFinite(k) && k >= a && k <= b ? k : null; };
  if (!v || typeof v !== "object") return "";
  const wpm = n(v.wpm, 20, 400), pauses = n(v.pauses, 0, 60), out = [];
  if (wpm) out.push(`about ${wpm} words a minute`);
  if (pauses !== null) out.push(`${pauses} pauses longer than 0.7 seconds`);
  if (v.quiet === true) out.push("hardly louder than the room");
  if (v.fades === true) out.push("the voice got quieter toward the end");
  return out.length ? `\n\nMeasured from their last spoken sentence: ${out.join(", ")}. You may give ONE kind speaking tip from this (volume, pace, pause, or finishing the last word). A pace of about 110 to 170 words a minute is usual in English; other languages differ. These numbers can't show whether someone is shy or confident: never say so.` : "";
}

async function practiceReply({ scenarioId, history }) {
  const s = scenarioById(scenarioId);
  if (!s) throw new Error("Unknown scenario");
  const h = cleanHistory(history);
  const last = h[h.length - 1];
  if (!last || last.role !== "user" || !last.content.trim()) throw new Error("Empty message");
  const guarded = guardReply(last.content) || kidStop(s, last.content);
  if (guarded) return { reply: guarded.reply, kind: guarded.kind, outOfRole: true };
  if (!client) return { reply: demoRole(s, h.filter((m) => m.role === "user").length - 1), kind: "role" };
  const c = await client.chat.completions.create({ model: MODEL, messages: [{ role: "system", content: rolePrompt(s) }, ...h] });
  return { reply: String(c.choices[0].message.content || "").trim(), kind: "role" };
}

async function practiceFeedback({ scenarioId, history, voice }) {
  const s = scenarioById(scenarioId);
  if (!s) throw new Error("Unknown scenario");
  const h = cleanHistory(history);
  if (!h.some((m) => m.role === "user")) throw new Error("Empty message");
  for (const m of h) if (m.role === "user") { const g = guardReply(m.content) || kidStop(s, m.content); if (g) return { feedback: g.reply, kind: g.kind }; }
  if (!client) {
    return { feedback: "You stayed calm and said how you felt, which makes it much easier for the other person to listen. Next time, add what you need: \"I feel worn out when I do most of the cleaning. I need us to split it, could you take the dishes?\" You're doing well. (Demo mode: add an OpenAI key for real feedback.)", kind: "feedback" };
  }
  const transcript = h.map((m) => (m.role === "user" ? "Person: " : s.other + ": ") + m.content).join("\n");
  const c = await client.chat.completions.create({
    model: MODEL,
    messages: [{ role: "system", content: s.group === "kids" ? KIDS_FEEDBACK : s.group === "confidence" ? CONFIDENCE_FEEDBACK : FEEDBACK_PROMPT }, { role: "user", content: `Situation: ${s.setup}\nTheir goal: ${s.goal}\n\nConversation:\n${transcript}${voiceNote(voice)}` }]
  });
  return { feedback: String(c.choices[0].message.content || "").trim(), kind: "feedback" };
}

function publicScenarios(group) {
  return (group === "kids" ? KIDS : group === "confidence" ? CONFIDENCE : SCENARIOS).map(({ id, topic, title, other, setup, goal }) => ({ id, topic, title, other, setup, goal, ...(FA[id] ? { fa: FA[id] } : {}) }));
}

function __setClientForTests(f) { client = f; }

module.exports = { practiceReply, practiceFeedback, publicScenarios, SCENARIOS, CONFIDENCE, KIDS, voiceNote, __setClientForTests };
