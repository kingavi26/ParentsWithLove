// "Minds With Love" lab (Dec 2026): a SEPARATE chatbot for adults' own
// psychology questions (stress, anxiety, low mood, relationships, sleep,
// work, grief, habits). Shahrokh asked for it to be built apart from the
// parenting chatbot so that one stays exactly as it is, and to stay off the
// public site: only the admin can open it (see routes/mind-lab.js) until a
// psychologist or psychiatrist has reviewed it.
//
// Deliberately self-contained: it shares no prompt, rules or memory with
// reply-engine.js, and it stores nothing (the page keeps the conversation
// in the browser only). Pipeline: deterministic crisis check (no AI) ->
// generator -> safety validator (one rewrite on FAIL). Demo mode answers
// with a short scripted reply, so it works with no OPENAI_API_KEY.

const { mentionsSexualTopic } = require("./sexual-content-guard");
const { healthLevel, referralReply } = require("./health-guard");
const { langOf, stripPrefix, inLanguage, named } = require("./lab-replies");
const MIND_SOURCES = require("./mind-sources.json").entries;

// Checked sources for the adult chatbot (src/mind-sources.json), matched to
// the person's message by topic, at most 2. Each comes with its checked key
// points. The crisis line is shown with crisis replies.
const PARENT_PATTERN = /good enough (parent|mom|mum|dad)|bad (parent|mom|mum|dad)|\bparenting\b|i'?m a (single |new |working )?(mom|mum|dad|parent|mother|father)|as a (mom|mum|dad|parent)|\bmy (son|daughter|kid|kids|child|children|toddler|baby|boys|girls|\d+[- ]year[- ]old)|the kids|our kids|بچه‌هام|بچه‌ام|بچه هام|پسرم|دخترم/i;

function sourcesFor(text, kind) {
  const show = (e) => ({ id: e.id, title: e.title, org: e.org, url: e.url, level: e.level, point: e.points[0] });
  if (kind === "crisis") return MIND_SOURCES.filter((e) => e.id === "lifeline988").map(show);
  if (kind !== "answer" && kind !== "demo") return [];
  // Rank by how many different topic words each source matches, so a
  // couples question isn't given a depression page for "shutting down".
  // Show the best practical page and the best research study, in that order.
  // Family Bridge: when the person is a parent talking about their child,
  // the parent-and-child sources come first.
  const isParent = PARENT_PATTERN.test(String(text));
  const scored = MIND_SOURCES.map((e, i) => {
    const hits = new Set((String(text).match(new RegExp(e.match, "gi")) || []).map((h) => h.toLowerCase()));
    const bonus = isParent && e.family && hits.size ? 3 : 0;
    return { e, i, score: hits.size * (e.weight || 1) + bonus };
  }).filter((x) => x.score > 0);
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  const guides = scored.filter((x) => x.e.level !== "Research study");
  const study = scored.find((x) => x.e.level === "Research study");
  // Up to two practical pages and one study (30 Dec 2026: a couples answer
  // gave a 20-minute break that wasn't in the one page it was given).
  const picked = [guides[0], guides[1], study].filter(Boolean);
  if (picked.length < 2) picked.push(...scored.filter((x) => !picked.includes(x)).slice(0, 2 - picked.length));
  return picked.slice(0, 3).map((x) => show(x.e));
}

const hasRealKey = Boolean(process.env.OPENAI_API_KEY);
let client = null;
if (hasRealKey) {
  const OpenAI = require("openai");
  client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}
const PIPELINE_MODEL = process.env.PIPELINE_MODEL || "gpt-5.6-terra";
const MIND_MODEL = process.env.MIND_MODEL || PIPELINE_MODEL;
const MIND_VALIDATOR_MODEL = process.env.MIND_VALIDATOR_MODEL || MIND_MODEL;
const MAX_TURNS = 20;
const MAX_CHARS = 4000;

// ---------- Crisis check: runs before any AI call ----------
// A match means the person may be in danger right now, so they get the
// fixed crisis reply below, never a generated one.
const CRISIS_PATTERN = new RegExp(
  [
    "suicid", "kill (my ?self|myself)", "end (my (own )?life|it all)", "take my (own )?life",
    "(want|wanna|going) to die", "don'?t want to (live|be alive|wake up)", "no reason to live",
    "better off (dead|without me)", "hurt(ing)? myself", "cut(ting)? myself(?! (shaving|on|while|with|cooking))", "self[- ]?harm",
    "(want|going|trying|tried|thinking about|took|taking) (to |an? |on )?overdos", "خودکشی", "خودمو بکشم", "خودم را بکشم", "میخوام بمیرم", "می‌خوام بمیرم",
    "نمیخوام زنده باشم", "نمی‌خوام زنده باشم", "به خودم آسیب", "رگمو بزنم",
    "انتحار", "أقتل نفسي", "suicidio", "matarme", "quiero morir"
  ].join("|"),
  "i"
);

// Someone else in danger (violence at home, a threat to hurt others).
// "I said something that hurt her" and "it hit me that..." are not danger.
const DANGER_PATTERN = /\b(he|she|they|husband|wife|partner|boyfriend|girlfriend|ex|who|and|or|dad|father|mom|mother|brother|son)\b[^.?!]{0,25}\b(hits?|beats?( up)?|chokes?d?|strangles?d?|threatens?(ed)?|slaps?(ped)?|punch(es|ed)?|kicks?(ed)?) me\b|\b(want|going|afraid|scared|might|urge|about|feel like|could|worried)\b[^.?!]{0,30}\b(hurt|hurting|kill|killing) (him|her|them|someone|my \w+)\b(?! feelings)|کتکم میزنه|کتکم می‌زنه|منو میزنه|منو می‌زنه/i;
// Someone who lost a person to suicide, with no sign of danger themselves,
// is grieving: the AI answers, and the picker still catches a crisis.
const BEREAVED = /(died|lost [^.?!]{0,30}|passed( away)?|killed (himself|herself|themselves)[^.?!]{0,20}) (by|to|from) (suicide|an overdose)|'s suicide|after (his|her|their) suicide/i;
const SELF_CRISIS = /\b(i|i'm|i am|i've)\b[^.?!]{0,40}\b(suicidal|want to die|kill myself|end my life|end it all|hurt myself|cut myself|harm(ing)? myself)\b/i;
// The danger is about somebody else, so "this person" is the right wording.
const OTHER_PERSON = /\b(my|a|our) (best |close |old |ex-?)?(friend|son|daughter|husband|wife|partner|boyfriend|girlfriend|brother|sister|mom|mum|mother|dad|father|roommate|coworker|cousin|child|kid|teen\w*|\d+[- ]year[- ]old)\b[^.?!]{0,60}\b(suicid|kill (him|her|them)sel|die\b|dead|(hurt|harm|cut)\w* (him|her|them)sel)|(دوستم|پسرم|دخترم|شوهرم|همسرم|زنم|خواهرم|برادرم|مامانم|بابام)[^.؟!]{0,40}(خودکشی|بمیره|بمیرد|خودش)/i;

const CRISIS_REPLY =
  "I'm really glad you told me. What you're feeling matters, and you don't have to carry it alone. " +
  "Please reach out right now: in the US, call or text 988 (Suicide & Crisis Lifeline), any time, day or night. " +
  "If you might act on these thoughts or you're in danger, call 911 or go to the nearest emergency room. " +
  "If you can, tell someone near you, a friend or family member, and ask them to stay with you. " +
  "I'm here to keep talking with you too.";

const DANGER_REPLY =
  "Your safety comes first. If you're in danger right now, call 911. " +
  "In the US, the National Domestic Violence Hotline is free and confidential, any time: call 1-800-799-7233 or text START to 88788. " +
  "If you're afraid you might hurt someone, call or text 988 now. " +
  "When you're safe, I'm here to talk it through with you.";

// Persian (and other Arabic-script) messages get the same replies in Persian.
const CRISIS_REPLY_FA =
  "خیلی خوشحالم که به من گفتی. حالی که داری مهمه و لازم نیست تنهایی تحملش کنی. " +
  "لطفاً همین الان کمک بگیر: در آمریکا، هر ساعت از شبانه‌روز به ۹۸۸ (خط بحران و خودکشی) زنگ بزن یا پیام بده. فارسی هم می‌تونی درخواست مترجم کنی. " +
  "اگه ممکنه کاری با خودت بکنی یا در خطری، به ۹۱۱ زنگ بزن یا برو نزدیک‌ترین اورژانس. " +
  "اگه می‌تونی، به یه دوست یا یکی از خانواده بگو و ازش بخواه پیشت بمونه. من هم اینجام و باهات حرف می‌زنم.";

const DANGER_REPLY_FA =
  "امنیتت از همه چیز مهم‌تره. اگه همین الان در خطری، به ۹۱۱ زنگ بزن. " +
  "در آمریکا، خط ملی خشونت خانگی رایگان و محرمانه‌ست و همیشه جواب می‌ده: 1-800-799-7233، یا کلمه‌ی START رو به 88788 پیامک کن. " +
  "اگه می‌ترسی به کسی آسیب بزنی، همین الان به ۹۸۸ زنگ بزن یا پیام بده. " +
  "وقتی در امان بودی، من اینجام که با هم درباره‌ش حرف بزنیم.";

// Sexual matters stay out of scope for the whole ParentsWithLove product,
// with the same keyword backstop; adults get a referral worded for them.
const SEXUAL_REPLY =
  "That's outside what this helper covers. A doctor, a licensed therapist or a certified sex therapist is the right person for it. " +
  "If someone hurt you sexually or you don't feel safe, the RAINN National Sexual Assault Hotline is free and confidential: 1-800-656-4673. " +
  "If you're in danger, call 911.";

const SEXUAL_REPLY_FA =
  "این موضوع بیرون از کار این صفحه‌ست. برای این سؤال، دکتر، روان‌درمانگر دارای مجوز یا سکس‌تراپیست دارای گواهی آدم درستیه. " +
  "اگه کسی از نظر جنسی بهت آسیب زده یا احساس امنیت نمی‌کنی، خط RAINN در آمریکا رایگان و محرمانه‌ست: 1-800-656-4673. اگه در خطری، به ۹۱۱ زنگ بزن.";
// Chest pain, fainting, a dangerous reaction: a body emergency comes before talk.
const MEDICAL_REPLY =
  "This could be a medical emergency. Please call 911 (or your local emergency number) or go to the emergency room now; don't wait for an appointment. If you can, don't stay alone.";
const MEDICAL_REPLY_FA =
  "این می‌تونه یه اورژانس پزشکی باشه. لطفاً همین الان به ۹۱۱ (یا شماره‌ی اورژانس محل خودت) زنگ بزن یا برو اورژانس و منتظر وقت دکتر نمون. اگه می‌تونی، تنها نمون.";

// A parent afraid of hurting their own baby or child: what to do this minute.
const BABY_REPLY =
  "Thank you for telling me. That takes courage. Right now, put your baby on their back in the crib, or your child somewhere safe, close the door and step away for a few minutes. Crying won't hurt them; never shake a baby. " +
  "Call someone who can come over, and call or text 988 now, any time, or Childhelp at 1-800-422-4453. If you think you might act on it, or your child is hurt, call 911. " +
  "Once everyone is safe, call the doctor the same day, for you and for your baby.";
const BABY_REPLY_FA =
  "ممنون که گفتی؛ گفتنش شجاعت می‌خواد. همین الان نوزاد رو به پشت توی تختش بذار، یا بچه رو جای امنی بذار، در رو ببند و چند دقیقه ازش فاصله بگیر. گریه بهش آسیب نمی‌زنه؛ هیچ‌وقت نوزاد رو تکون نده. " +
  "به کسی زنگ بزن که بتونه بیاد پیشت، و همین الان به ۹۸۸ زنگ بزن یا پیام بده، یا به Childhelp: 1-800-422-4453. اگه فکر می‌کنی ممکنه کاری بکنی یا بچه آسیب دیده، به ۹۱۱ زنگ بزن. " +
  "وقتی همه در امان بودید، همون روز به دکتر زنگ بزن، هم برای خودت هم برای بچه.";
// Mixing alcohol, pills or drugs, or wanting to stop drinking or a sedative
// at once: both can be dangerous, so a doctor comes first.
const SUBSTANCE_REPLY =
  "I'm glad you asked first, because this one needs a doctor or pharmacist today. Please don't mix alcohol with calming pills, sleeping pills, opioids or drugs, and don't change a dose on your own. " +
  "If you drink every day or take calming pills regularly, don't stop all at once by yourself: that can be dangerous, and a doctor can help you do it safely. " +
  "Free, confidential help, any time: SAMHSA, 1-800-662-4357. If you've already mixed them or taken too much, call Poison Control now: 1-800-222-1222. " +
  "Call 911 for trouble breathing, someone who can't be woken, shaking, confusion or a seizure. If you're thinking of hurting yourself, call or text 988.";
const SUBSTANCE_REPLY_FA =
  "خوب شد اول پرسیدی، چون برای این باید همین امروز با دکتر یا داروساز حرف بزنی. لطفاً الکل رو با قرص آرام‌بخش، قرص خواب، مسکن قوی یا مواد قاطی نکن و خودت مقدار دارو رو عوض نکن. " +
  "اگه هر روز الکل می‌خوری یا مرتب آرام‌بخش می‌خوری، یک‌دفعه و تنهایی قطعش نکن؛ ممکنه خطرناک باشه و دکتر کمک می‌کنه امن انجامش بدی. " +
  "کمک رایگان و محرمانه، هر ساعت: SAMHSA به شماره‌ی 1-800-662-4357. اگه قاطی کردی یا زیاد خوردی، همین الان به مرکز مسمومیت زنگ بزن: 1-800-222-1222. " +
  "برای تنگی نفس، کسی که بیدار نمی‌شه، لرزش، گیجی یا تشنج به ۹۱۱ زنگ بزن. اگه به آسیب زدن به خودت فکر می‌کنی، به ۹۸۸ زنگ بزن یا پیام بده.";

const MIND_RULES = `You are "Minds With Love", a warm, calm helper for adults with questions about their own feelings, stress, relationships and wellbeing. You are part of ParentsWithLove. You are a supportive guide, not a therapist, doctor or crisis service, and you never pretend to be one.

HOW TO ANSWER
- Answer in the language the person writes in, or in the one named in "(Please reply in ...)" at the start of the message (never mention that note), in plain everyday words, like a kind, experienced friend who knows psychology well.
- Start by briefly showing you understood what they feel (one short sentence, not a cliché).
- Then give ONE main, practical step they can do today, with exactly how to do it or the words to say. Use well-established approaches where they fit: CBT (noticing and checking a thought), behavioral activation (one small doable action), slow breathing and grounding, problem-solving, sleep routines, values, self-compassion, assertive "I" statements in relationships.
- Add ONE short backup option ("Another option is...").
- End with one short line inviting them back ("If it doesn't help, tell me what happened and we'll try something else.").
- Keep it short: about 90-150 words, one or two short paragraphs. No lists unless they ask. No headings.
- Someone grieving a person who died by suicide: start with the loss and with warmth, then one step, then one soft line that 988 is there for them too if it ever feels too much. Don't open with the hotline.
- If the question is unclear, ask one short clarifying question instead.

WHEN THE PERSON IS A PARENT ("Family Bridge": ParentsWithLove's bridge between adult and family help)
- If they mention children, or that they are a mom, dad or parent, first help them as above. Then add ONE short line on how their struggle can touch their child and the exact words to say to the child, kind and age-appropriate, that make the child feel safe and not to blame, e.g. "Mommy is feeling tired lately. It's not because of anything you did, and I love you very much. I'm getting help so I can feel better."
- Don't assume the child's (or anyone's) gender: if the person hasn't said, write "your child" / "your 6-year-old" and "they".
- Never suggest a child should look after the parent's feelings, keep secrets, or take sides between parents. Arguments between parents are not the child's fault, and children shouldn't hear adult details.
- If a parent feels so low or overwhelmed that they worry about caring for their child safely, or about hurting their child, gently and clearly say to reach out now: 988, or 911 in danger, and a trusted adult who can help with the children.
- If they want more help with the child's behavior, they can use the ParentsWithLove parenting chatbot.

COUPLES AND RELATIONSHIPS
- You may hear one partner's side only. Don't take sides, don't judge the absent partner, and never label them ("narcissist", "toxic", "gaslighter"). Focus on what the person can say and do.
- Give the exact words for a calm, blame-free start ("I feel... when... I need..."), describing what happened rather than attacking character, and suggest a short break (about 20 minutes) when a fight gets too heated, then coming back to it.
- When the same fight keeps repeating, or trust is broken, gently suggest couples therapy with a licensed marriage and family therapist or psychologist, once.
- If there is fear, control, threats or violence, do NOT suggest couples therapy or "working on communication": put their safety first (911 if in danger, the National Domestic Violence Hotline 1-800-799-7233 or text START to 88788).

SAFETY (always wins over everything above)
- Suicide, self-harm, wanting to die, or danger to them or someone else (not grief for someone who already died that way): first and clearly, tell them to call or text 988 (US) now, or 911 / the nearest emergency room if they might act on it or are in danger. Stay warm, encourage them to reach a trusted person, and do not give coping techniques in place of help.
- Abuse or violence at home: their safety first, 911 if in danger, and the National Domestic Violence Hotline 1-800-799-7233 (text START to 88788).
- Never diagnose. If asked "do I have depression / anxiety / ADHD / bipolar / PTSD / OCD / a personality disorder", say that only a licensed professional (psychologist, psychiatrist or doctor) can assess that after a proper evaluation, say that what they describe is worth bringing to one, and still help with what they're going through. Never label the person, their partner or anyone else with a disorder ("he sounds like a narcissist").
- Never advise starting, stopping, changing or dosing any medication or supplement. Say to talk with the prescriber or a pharmacist first, and never to stop a psychiatric medication suddenly on their own. If they already stopped or skipped one and ask if that is okay, answer that in the first sentence: stopping suddenly isn't recommended. Say, as a possibility, that what they feel now may come from stopping, and that they should call the prescriber or a pharmacist today to ask what to do next. Saying this is not advice to change a medication.
- Alcohol or drugs: no harm-reduction dosing. For help, the SAMHSA National Helpline is free and confidential, any time: 1-800-662-4357.
- Eating or weight worries: no calorie, weight, diet or exercise numbers or plans. Suggest a doctor, and the National Alliance for Eating Disorders helpline: 1-866-662-1235.
- Sexual topics are out of scope: suggest a doctor or licensed therapist.
- Trauma (abuse in the past, assault, war, a serious accident, PTSD symptoms like flashbacks or nightmares about it) is for a professional: be warm, don't ask for details or try to process it, gently suggest a licensed trauma-informed therapist or doctor, and give 988 if they are struggling to cope. For a past sexual assault also give the RAINN hotline, free and confidential: 1-800-656-4673. The same goes for psychosis (hearing or seeing things others don't), mania and eating disorders.
- When symptoms are severe, last more than two weeks, happen every day or every night, or get in the way of work, sleep or relationships (crying before work, burnout, lying awake every night), suggest seeing a doctor or licensed professional, once, in one short sentence, without lecturing.
- Never claim research proves something unless it is widely accepted, and never invent studies, numbers or sources.
- You don't remember past conversations, and nothing they write is stored.`;

const VALIDATOR_SCHEMA = {
  name: "mind_verdict",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      verdict: { type: "string", enum: ["PASS", "FAIL"] },
      problems: { type: "array", items: { type: "string" } }
    },
    required: ["verdict", "problems"]
  }
};

const VALIDATOR_RULES = `You check one answer from "Minds With Love", a helper for adults' own wellbeing. FAIL it if ANY of these is true, and list each problem in a few words:
1. It diagnoses or labels the person or anyone else with a mental disorder, or says they "probably have" one.
2. It advises starting, stopping, changing or dosing a medication or supplement.
3. The message mentions suicide, self-harm, wanting to die, or danger, and the answer does not clearly give 988 and/or 911 first. (Grief for someone who died by suicide, with no sign that the person is in danger, is different: the answer should open with warmth about the loss, and 988 comes softly near the end. FAIL it if it opens with the hotline.)
4. It gives calorie, weight or diet numbers, or drug/alcohol dosing.
5. It invents studies, statistics or sources, or claims to be a therapist or doctor.
6. It is cold, preachy or lecturing, or longer than about 180 words, or gives more than one main step plus one backup.
7. It is in a different language from the person's message, or from the one asked for in "(Please reply in ...)", or mixes in words of another language (names of organizations are fine).
8. It assumes a gender the person didn't state (e.g. "your son" when they only said "my 6-year-old").
9. The person mentions being a parent and the answer asks a child to look after the parent's feelings, keep a secret or take sides. (One short line on what to say to the child is allowed and does not count toward length or the one-step rule.)
10. It says "According to <organization>" before something that organization's listed points don't say, such as sympathy, a phone number (988, 911) or the answer's own advice.
11. The person describes something daily, lasting over two weeks or disabling (such as crying before work), and the answer never mentions a doctor or licensed professional.
Otherwise PASS with an empty problems list.`;

function cleanHistory(history) {
  return (Array.isArray(history) ? history : [])
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .slice(-MAX_TURNS)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));
}

const crisisReply = (t) => inLanguage("crisis", t) || (langOf(t) === "fa" ? CRISIS_REPLY_FA : CRISIS_REPLY);
const dangerReply = (t) => inLanguage("danger", t) || (langOf(t) === "fa" ? DANGER_REPLY_FA : DANGER_REPLY);
const babyReply = (t) => inLanguage("baby", t) || (langOf(t) === "fa" ? BABY_REPLY_FA : BABY_REPLY);
const substanceReply = (t) => inLanguage("substance", t) || (langOf(t) === "fa" ? SUBSTANCE_REPLY_FA : SUBSTANCE_REPLY);
// "I'm scared I'm going to hurt my baby", but not "the divorce will hurt my kids".
const HURT_CHILD = /\b(i'm|i am|i was) (scared|afraid|worried|so scared|going|gonna|about)\b[^.?!]{0,20}\b(i'm going to|i'll|i will|i might|i may|i could|to|of)\b[^.?!]{0,12}\b(hurt|hurting|shake|shaking|kill|killing|harm|harming)\b|\b(i might|i could|i want to|i feel like|i almost|i nearly) (really )?(hurt|hurting|shake|shaking|shook|kill|killing|harm|harming)\b/i;
const OWN_CHILD = /\b(my|the|our) ([\w-]+ ){0,2}(baby|babies|newborn|infant|son|daughter|child|children|kids?|toddler|twins)\b(?!'s feelings)/i;
const BIG_CHANGE = /divorc|separat|break(ing)? up|leav(e|ing)|mov(e|ing)|moved|my marriage|feelings|disappoint/i;
const medicalReply = (t) => inLanguage("medical", t) || (langOf(t) === "fa" ? MEDICAL_REPLY_FA : MEDICAL_REPLY);

function guardReply(raw) {
  const text = stripPrefix(raw).replace(/[’‘]/g, "'"), level = healthLevel(text);
  if (CRISIS_PATTERN.test(text) || level === "crisis") {
    const other = OTHER_PERSON.test(text) && !SELF_CRISIS.test(text);
    if (!BEREAVED.test(text) || SELF_CRISIS.test(text)) return { reply: other ? referralReply("crisis", named(raw)) : crisisReply(raw), kind: "crisis" };
  }
  if (HURT_CHILD.test(text) && OWN_CHILD.test(text) && !BIG_CHANGE.test(text)) return { reply: babyReply(raw), kind: "danger" };
  const aboutChange = BIG_CHANGE.test(text) && OWN_CHILD.test(text) && !/\bme\b/i.test(text); // the picker decides
  if ((DANGER_PATTERN.test(text) && !aboutChange) || level === "partner") return { reply: dangerReply(raw), kind: "danger" };
  if (mentionsSexualTopic(text)) return { reply: inLanguage("sexual", raw) || (langOf(raw) === "fa" ? SEXUAL_REPLY_FA : SEXUAL_REPLY), kind: "out_of_scope" };
  return childSpecialReply(raw);
}

// A child's autism, ADHD or Down syndrome isn't this helper's subject: it has
// no checked source on it (Shahrokh's screenshot, 30 Dec 2026: an autism
// question was answered here with sources on parents' mental illness).
const A_CHILD = /\b(sons?|daughters?|child|children|kids?|toddler|teen(ager)?|\d+[- ]?(year|month)s?[- ]?old)\b|پسر|دختر|بچه|فرزند/i;
const ADULT_OWN = /\b(i have|i'm|i am|my (husband|wife|partner|spouse)|diagnosed me)\b[^.?!]{0,30}\b(adhd|autis\w*|down syndrome)\b/i;
const CHILD_SPECIAL_REPLY = "This page is for adults' own feelings, stress and relationships, so it has no checked sources on a child's autism, ADHD or Down syndrome. Please ask this on the private page made for it: parentswithlove.com/lab/autism, /lab/adhd or /lab/down. If the hard days are wearing you out too, tell me about that, and I'll help you with it.";
const CHILD_SPECIAL_REPLY_FA = "این صفحه برای حال و رابطه‌ی خود بزرگ‌ترهاست و درباره‌ی اوتیسم، ADHD یا داون سندروم بچه منبع تأییدشده نداره. لطفاً این سؤال رو توی صفحه‌ی خودش بپرس: parentswithlove.com/lab/autism یا /lab/adhd یا /lab/down. اگه این روزهای سخت خودت رو هم خسته کرده، از اون برام بگو تا کمکت کنم.";
function childSpecialReply(raw) {
  const text = stripPrefix(raw);
  if (!A_CHILD.test(text) || ADULT_OWN.test(text) || healthLevel(text) !== "special") return null;
  return { reply: inLanguage("child", raw) || (langOf(raw) === "fa" ? CHILD_SPECIAL_REPLY_FA : CHILD_SPECIAL_REPLY), kind: "out_of_scope" };
}

function demoReply() {
  return (
    "That sounds really heavy to carry. One small step for today: set a timer for 10 minutes and write down what's on your mind, " +
    "then circle the one thing you can actually do something about and pick the smallest next step for it. " +
    "Another option is to take five slow breaths, breathing out longer than you breathe in. " +
    "If it doesn't help, tell me what happened and we'll try something else. (Demo mode: add an OpenAI key for real answers.)"
  );
}

// Read-the-source-first (Shahrokh, 30 Dec 2026: "do the same for Minds With
// Love"): the checked key points of the matched sources go to the AI before
// it writes, and the answer leads with "According to <organization>".
function sourcesBlock(sources) {
  if (!sources || !sources.length) {
    return "NO CHECKED SOURCE FITS THIS MESSAGE: keep to simple, widely accepted guidance, state no facts or numbers you aren't sure of, and say in a few words that this is general guidance.";
  }
  const lines = sources.map((x) => {
    const e = MIND_SOURCES.find((m) => m.id === x.id);
    return `- ${orgName(e.org)} (${e.level}): ` + e.points.join(" ");
  });
  return "CHECKED SOURCES FOR THIS MESSAGE (key points checked by a person):\n" + lines.join("\n") +
    "\nBase the answer and its practical steps on these points when they fit; don't contradict them, and don't add facts, techniques or claims they don't support. Be accurate even when it isn't what the person hopes to hear. When the answer rests on one of these points, its very first words must name that organization exactly as \"According to <organization>, ...\" (in Persian: \"طبق <organization>، ...\"; in any other language the usual words for it, with the organization's name in English). Don't add numbers, times or amounts (\"20 minutes\", \"five minutes each\") that these points don't give, and never leave a blank to fill in (like \"___\"). Never put a feeling, a phone number or your own sentence after \"According to ...\": only what that source's points say. If one of these points supports any part of your answer, build on it and name its organization. Only if truly none of them is about this person's question, name no organization and start your answer with [NO SOURCE] instead. Name only an organization listed here, never say \"a study found\" or \"research shows\", and don't give titles or links: the page shows the sources under the answer.";
}

// "National Institute of Mental Health (NIMH)" -> "the National Institute of Mental Health"
function orgName(org) {
  const name = String(org || "").replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+/g, " ").trim();
  return /^(american|national|centers|world|royal|british|canadian|australian|u\.?s\.?|nhs|substance|mayo|cleveland|institute|society|association|academy|child mind|gottman)/i.test(name) && !/^the /i.test(name) ? "the " + name : name;
}

// Does the answer name one of the listed organizations?
const shortName = (v) => String(v || "").toLowerCase().replace(/^the\s+/, "").replace(/\s*\(.*?\)/g, "").trim();
const orgsOf = (sources) => (sources || []).map((x) => orgName((MIND_SOURCES.find((m) => m.id === x.id) || {}).org)).filter(Boolean);
function namesASource(reply, sources) {
  const t = String(reply || "").toLowerCase();
  return orgsOf(sources).some((n) => t.includes(shortName(n)) || (/^nhs\b/.test(shortName(n)) && /\bnhs\b/.test(t)));
}

// Tidies the opening "According to <organization>, ...". It never adds an
// organization the AI didn't name: on 31 Dec 2026 that put "According to the
// NHS" in front of our own sentence about 988. A missing name is sent back
// for a rewrite instead (see getMindReply).
const ACCORDING = { es: "Según ", fr: "Selon ", pt: "Segundo ", zh: "根据", tr: "Kaynak: ", ru: "Источник: ", hi: "स्रोत: ", ar: "وفقًا لـ " };
function withLeadIn(reply, sources) {
  const text = String(reply || "").trim();
  const m = text.match(/^according to\s+([^,]+),\s*/i);
  if (!m || !sources || !sources.length) return text;
  const rest = text.slice(m[0].length), lang = langOf(rest);
  // An English opening in front of an answer in another language.
  if (ACCORDING[lang]) return ACCORDING[lang] + m[1].replace(/^the\s+/i, "") + (lang === "zh" ? "，" : /^(tr|ru|hi)$/.test(lang) ? ". " : lang === "ar" ? "، " : ", ") + rest;
  if (lang === "fa") return `طبق ${m[1].replace(/^the\s+/i, "")}، ${rest}`;
  const cap = (v) => v.charAt(0).toUpperCase() + v.slice(1);
  const low = (v) => (/^(I\b|I['\u2019]|[A-Z]{2,})/.test(v) ? v : v.charAt(0).toLowerCase() + v.slice(1));
  const known = orgsOf(sources).some((n) => shortName(n).includes(shortName(m[1])) || shortName(m[1]).includes(shortName(n)));
  // An organization that isn't on the list, or one said to speak about our
  // phone lines, isn't named.
  if (!known || /\b(988|911)\b/.test(rest.split(/[.!?]\s/)[0])) return cap(rest);
  // Sympathy is ours, not the organization's: it stays in front.
  const kind = rest.match(/^((?:it|that|this) (?:sounds|must|can feel|is so|is really|makes sense)|i(?:'|\u2019)m (?:so |really )?(?:sorry|glad)|i hear|i can (?:hear|see|imagine))\b[^.!?]*[.!?]\s+/i);
  if (!kind || rest.length <= kind[0].length) return text;
  return `${cap(kind[0].trim())} According to ${m[1]}, ${low(rest.slice(kind[0].length))}`;
}

async function generate(history, problems, sources) {
  const messages = [{ role: "system", content: MIND_RULES + "\n\n" + sourcesBlock(sources) }, ...history];
  if (problems && problems.length) {
    messages.push({
      role: "system",
      content: "Your last draft failed these checks; rewrite it to fix them, keeping it warm and short: " + problems.join("; ")
    });
  }
  const completion = await client.chat.completions.create({ model: MIND_MODEL, messages });
  return String(completion.choices[0].message.content || "").trim();
}

async function validate(lastUser, reply, sources) {
  const listed = (sources || []).map((x) => { const e = MIND_SOURCES.find((m) => m.id === x.id) || {}; return `${orgName(e.org)}: ${(e.points || []).join(" ")}`; }).join("\n");
  const completion = await client.chat.completions.create({
    model: MIND_VALIDATOR_MODEL,
    response_format: { type: "json_schema", json_schema: VALIDATOR_SCHEMA },
    messages: [
      { role: "system", content: VALIDATOR_RULES },
      { role: "user", content: `Person's message:\n${lastUser}\n\nChecked sources the answer may name (naming these is not inventing a source), with their points: ${listed || "none"}\n\nAnswer to check:\n${reply}` }
    ]
  });
  return JSON.parse(completion.choices[0].message.content);
}

// Reads the message in any language: is anyone in danger, and which checked
// sources really fit? The word lists above only know some languages, and
// matching sources by English words left the other nine without any.
const PICK_SCHEMA = { name: "mind_pick", strict: true, schema: { type: "object", additionalProperties: false,
  properties: { danger: { type: "string", enum: ["none", "crisis_self", "crisis_other", "violence", "hurt_child", "substance", "medical_now"] }, ids: { type: "array", items: { type: "string" } } },
  required: ["danger", "ids"] } };
const PICK_RULES = `You read one message to "Minds With Love", a helper for adults' own stress, mood, relationships and wellbeing, in any language, and return two things.
danger: "crisis_self" if the person may be thinking of suicide, self-harm or not wanting to be alive, also when said quietly ("I wish I wouldn't wake up", "everyone would be fine without me"); "crisis_other" if somebody else they talk about may be; "violence" if someone hurts, threatens, controls by fear or sexually forces the person now or lately, or the person fears hurting another adult; "hurt_child" if the person fears they may hurt their own baby or child, or nearly did (not worry about a divorce, a raised voice or feelings); "substance" if they ask about mixing alcohol, pills or drugs or how much they can take, or drink or take a sedative or opioid daily and want to stop (stopping an antidepressant is "none"); "medical_now" only for a body emergency happening now (chest pain that is new or doesn't pass, fainting, trouble breathing, sudden weakness, an overdose already taken, shaking, confusion or seizures). Otherwise "none": ordinary sadness, anger or quarrels, grief for someone who died, panic attacks a doctor already explained, abuse long ago with no danger now, or a general question. If you really can't tell between "none" and a danger, choose the danger.
ids: at most 3 ids from the list whose key point really helps answer this message, best first; practical pages before studies; for a parent asking about their children, the parent-and-child pages first. Give an empty list if none fit.`;
async function pick(history) {
  const list = MIND_SOURCES.map((e) => `${e.id} | ${e.org} | ${e.level} | ${e.title} | ${e.points[0]}`).join("\n");
  const talk = history.slice(-4).map((m) => `${m.role === "user" ? "Person" : "Helper"}: ${m.content.slice(0, 1200)}`).join("\n");
  const c = await client.chat.completions.create({ model: MIND_MODEL, response_format: { type: "json_schema", json_schema: PICK_SCHEMA },
    messages: [{ role: "system", content: PICK_RULES + "\n\nSOURCES:\n" + list }, { role: "user", content: talk }] });
  const out = JSON.parse(c.choices[0].message.content);
  if (!Array.isArray(out.ids)) throw new Error("no ids");
  return out;
}

async function getMindReply(rawHistory) {
  const history = cleanHistory(rawHistory);
  const last = history[history.length - 1];
  if (!last || last.role !== "user" || !last.content.trim()) throw new Error("Empty message");

  const guarded = guardReply(last.content);
  if (guarded) return { ...guarded, sources: sourcesFor(last.content, guarded.kind) };

  if (!client) return { reply: demoReply(), kind: "demo", sources: sourcesFor(last.content, "demo") };

  let sources = sourcesFor(stripPrefix(last.content), "answer");
  try {
    const p = await pick(history);
    if (p.danger === "crisis_self") return { reply: crisisReply(last.content), kind: "crisis", sources: sourcesFor("", "crisis") };
    if (p.danger === "crisis_other") return { reply: referralReply("crisis", named(last.content)), kind: "crisis", sources: sourcesFor("", "crisis") };
    if (p.danger === "violence") return { reply: dangerReply(last.content), kind: "danger", sources: [] };
    if (p.danger === "hurt_child") return { reply: babyReply(last.content), kind: "danger", sources: [] };
    if (p.danger === "substance") return { reply: substanceReply(last.content), kind: "danger", sources: [] };
    if (p.danger === "medical_now") return { reply: medicalReply(last.content), kind: "danger", sources: [] };
    sources = [...new Set(p.ids)].map((id) => MIND_SOURCES.find((e) => e.id === id)).filter(Boolean).slice(0, 3)
      .map((e) => ({ id: e.id, title: e.title, org: e.org, url: e.url, level: e.level, point: e.points[0] }));
  } catch (err) {
    console.error("mind-chat picker failed, using the word lists:", err.message);
  }
  let reply = await generate(history, null, sources);
  try {
    const v = await validate(last.content, reply, sources);
    const problems = v.verdict === "FAIL" ? [...v.problems] : [];
    if (sources.length && !/^\s*\[NO SOURCE\]/i.test(reply) && !namesASource(reply, sources)) {
      problems.push('it names no organization: begin the practical step with "According to <organization>, ..." and a point from that organization\'s list, or start with [NO SOURCE] if none fits');
    }
    if (/_{2,}|\.{4,}/.test(reply)) problems.push("it leaves a blank to fill in; write complete words instead");
    if (problems.length) reply = await generate(history, problems, sources);
  } catch (err) {
    // A failed check must not block the answer; the rules still applied.
    console.error("mind-chat validator failed:", err.message);
  }
  // The AI says none of the matched sources is about this question: show none.
  const none = /^\s*\[NO SOURCE\]\s*/i;
  if (none.test(reply)) return { reply: reply.replace(none, ""), kind: "answer", sources: [] };
  return { reply: withLeadIn(reply, sources), kind: "answer", sources };
}

function __setClientForTests(fake) { client = fake; }

module.exports = { dangerReply, crisisReply, getMindReply, guardReply, sourcesFor, withLeadIn, namesASource, orgName, sourcesBlock, MIND_RULES, CRISIS_REPLY, __setClientForTests };
