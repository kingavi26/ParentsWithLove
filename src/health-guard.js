// Health and safety words go straight to a doctor (Shahrokh, 27 Dec 2026).
//
// ParentsWithLove answers parenting questions only. If the parent's message
// contains one of these words (a pain, an illness, a medicine, an injury...),
// the parent gets a fixed "call the doctor" reply and the AI is never asked,
// so it can't give a medical opinion. Same idea, and the same trade-off, as
// sexual-content-guard.js: the whole message gets the referral, even if it
// also held a parenting question. prompt.js (MEDICAL_SCOPE_RULES) covers
// wordings this list doesn't know.
//
// Four levels, checked in this order:
//   crisis    -> 988 / 911
//   partner   -> 911 and the domestic violence hotline (an adult hurt at home)
//   emergency -> 911 or the emergency room, before anything else
//   health    -> the child's doctor
//
// ADHD, autism, bedwetting, potty training, picky eating, everyday sleep and
// online safety are ordinary parenting topics here and are NOT in the list.

// Letters don't touch the word on either side (\b doesn't work for Persian,
// Arabic, Hindi, Russian or accented letters).
const w = (list) => `(?<![\\p{L}\\p{M}])(?:${list.join("|")})(?![\\p{L}\\p{M}])`;
const re = (...parts) => new RegExp(parts.join("|"), "iu");
const SELF = "(?:himself|herself|myself|themselves|themself)";
const POSS = "(?:his|her|their|my|the)";

const CRISIS = re(
  w([
    "suicid\\p{L}*", `kill(?:ing|ed|s)? ${SELF}`, `(?:cuts|cutting|harm|harms|harming|harmed) ${SELF}`, `cut ${SELF}(?! (?:on|with|while|shaving))`,
    `hurt(?:s|ing)? ${SELF} on purpose`, "self-? ?(?:harm|injur)\\p{L}*", "wants? to die", "wanted to die", "wanting to die",
    "wish(?:es|ed)? (?:s?he|i|they) (?:was|were) (?:dead|never born)", `end(?:ing)? ${POSS} (?:own )?life`,
    "better off without (?:me|him|her|them)", "(?:doesn't|don't|does not|do not|didn't) want to (?:be alive|live)(?! (?:with|in|at|here|there))",
    "(?:life|living) (?:isn't|is not|not) worth (?:it|living)", "no (?:reason|point) (?:to live|in living|to be alive)", "rather be dead", "(?:goodbye|suicide) (?:note|letter)", "happier not existing", "wants? to disappear forever", "tired of living",
    // Persian, Spanish, Portuguese, Arabic, Russian, Turkish
    "خودکشی", "خودزنی", "خود(?:ش|م)? ?(?:رو|را|و)? ?(?:می ?)?(?:بکشه|بکشد|بکشم)", "می ?خوا(?:د|هد|م|هم) بمیر(?:ه|د|م)",
    "matarse", "quitarse la vida", "quiere morir(?:se)?", "autolesi\\p{L}*", "quer morrer", "se matar", "انتحار", "الانتحار",
    "самоуби\\p{L}*", "суицид\\p{L}*", "intihar\\p{L}*"
  ]),
  "自杀|自残|想死|आत्महत्या"
);

// Someone wishing not to wake up, said more quietly (test of 31 Dec 2026:
// "sometimes she wishes she wouldn't wake up" got an AI answer, and "he wants
// to sleep and never wake up" counted as a sleep question). A parent wishing
// the baby slept longer, or a child afraid of not waking up, is not this.
const QUIET_CRISIS = new RegExp([
  "\\b(i (just )?(wish|hope|pray) (that )?i|(he|she|they)( just)? (wish|hope|pray)(es|s|ed)? (that )?(he|she|they)|(want|wants|wanted|like|likes) to\\b[^.?!]{0,25}?)( could| would| can)?( just)? ?(wouldn['’]?t|won['’]?t|don['’]?t|doesn['’]?t|didn['’]?t|not|never)( ever)? (wake|woke|waken) up\\b(?! ?(so |too |this |that )?(early|late|at \\d|for |in the|during|at night|crying|before))",
  "کاش[^.؟!]{0,20}(بیدار ن(می)?[\u200c ]?ش(م|وم|دم)|مرده بود|زنده نبود)",
  "نمی[\u200c ]?خوا(م|د|ه|هم|هد)[^.؟!]{0,14}(زنده (باش|بمون)|زندگی کن)",
  // The same said plainly in the site's other languages ("I don't want to
  // live anymore"), but not "I don't want to live with my mother-in-law".
  "better off if (i|he|she|they) (wasn['’]?t|weren['’]?t|was not|were not) (here|around|alive|born)",
  "(no quiero|ya no quiero|no quiere|ya no quiere) (seguir viviendo|vivir(?! (con|en|aqu|as[ií]|sin|junt|lejos)))|(quitar(me|se)|acabar con) (la|mi|su) vida|(quiero|quiere) morir",
  "(ne veu[xt] plus|n['’]ai plus envie de) vivre(?! (avec|ici|dans|en|comme|sans|ensemble|chez))|(veu[xt]|envie de) mourir|me suicider|se suicider|mettre fin [àa] (mes|ses) jours",
  "não quer[oe]? mais viver(?! (com|em|aqui|assim|sem|junto|longe))|quer(o|ia)? morrer|(me|se) matar|tirar a (minha|própria) vida",
  "(إنهاء|أنهي|ينهي|تنهي) حيات|(أريد|اريد|أتمنى|يريد|تريد) (أن )?(أموت|الموت|يموت|تموت)|لا (أريد|اريد|يريد|تريد) (أن )?(أعيش|العيش|يعيش|تعيش)(?! (مع|في|هنا))",
  "не хо(чу|чет) (больше )?жить(?! (с|в|здесь|так|без|вместе|у|на))|хо(чу|чет) умереть|покончить с (собой|жизнью)|убить себя",
  "artık yaşamak istemiyor|ölmek ist(iyor|er)|keşke ölse|kendi(mi|ni|sini) öldür|canıma kıy|hayatıma son",
  "मर(ना|ने) (चाहत|का मन)|जीना नहीं चाहत|ख़ुदकुशी|खुदकुशी|जान देना चाहत",
  "不想活|活不下去|结束(自己的)?生命|了结自己"
].join("|"), "i");

const HEAD = `(?:hit|hits|bump(?:ed|s)?|bang(?:ed|s)?|hurt|knocked|injured|landed on|fell on) ${POSS} head|head injur(?:y|ies)|concussion`;
const HEAD_RE = re(w([HEAD]));
const HEAD_SIGNS = /sleepy|drows|vomit|throw(?:s|ing|n)? up|threw up|confus|dizz|passed out|faint|won't wake|blood|bleed/i;

const EMERGENCY = re(
  w([
    "(?:can't|cannot|can not|not|isn't|stopped|stops|trouble|difficulty|struggling to|hard to) breath(?:e|ing)", "chok(?:e|es|ed|ing)",
    "seizures?", "convuls\\p{L}*", "unconscious", "unresponsive", "passed out", "(?:can't|cannot|can not|couldn't) wake (?:him|her|them|my \\p{L}+)", "(?:won't|will not) wake up(?! (?:for|on time|early|in))",
    "(?:turn(?:ing|ed)?|lips? (?:is|are)) blue", "blue lips", "poison(?:ed|ing|s|ous)?", "overdos\\p{L}*", "anaphyla\\p{L}*",
    "swallow(?:ed|s)? (?:an? |some |the |my )?(?:button |small |tiny )*(?:batter(?:y|ies)|magnets?|coins?|pills?|bleach|detergent|medicine)",
    "(?:ate|eaten|drank|drunk|licked|swallow(?:ed|s)?|got into) (?:an? |some |the |my |his |her |our )?(?:of (?:my|the|his|her) )?(?:\\p{L}+ )?(?:mushrooms?|mouthwash|soap|cleaner|perfume|sanitizer|paint|glue|berries|bleach|detergent|laundry pods?|pods?|gasoline|nail polish|remover|chemicals?|cigarettes?|nicotine|edibles?|gummies|tablets|pills?)",
    "took (?:too many|a (?:bunch|lot|handful) of|all) (?:of )?(?:(?:my|his|her|the|our) )?(?:\\p{L}+ )?(?:pills|tablets|medicine|meds|gummies|vitamins)", "face is swelling", "(?:lips?|tongue|throat) (?:is|are) (?:swollen|swelling|puffy)",
    "bleeding (?:a lot|heavily|badly)", "won't stop bleeding", "(?:almost|nearly) drowned", "is drowning", "broken (?:arm|leg|bone|wrist)",
    "نفس ?نمی ?کش\\p{L}*", "نمی ?تو\\p{L}* نفس", "تنگی نفس", "تشنج", "بی ?هوش", "خفه", "خفگی", "مسموم(?:یت)?",
    "(?:باتری|سکه|آهنربا|قرص)\\p{L}* ?(?:رو|را|و)? ?(?:قورت|خورده|بلعید\\p{L}*)",
    "no (?:puede )?respira[r]?", "atragant\\p{L}*", "inconsciente", "envenen\\p{L}*", "engasg\\p{L}*", "étouff\\p{L}*", "inconscient", "empoisonn\\p{L}*",
    "يختنق", "اختناق", "فاقد الوعي", "تسمم", "задыха\\p{L}*", "судорог\\p{L}*", "без сознания", "отрав\\p{L}*",
    "nefes alam\\p{L}*", "bayıl\\p{L}*", "havale", "zehirlen\\p{L}*"
  ]),
  "窒息|昏迷|中毒|抽搐|不能呼吸|बेहोश|साँस नहीं|सांस नहीं|ज़हर|जहर"
);

const BODY = "(?:tummy|stomach|belly|head|ears?|throat|tooth|teeth|gums?|leg|legs|arm|foot|feet|knee|chest|back|neck|eyes?|bottom|hand|finger|hip)";
const HEALTH = re(
  HEAD_RE.source,
  // water or juice for a young baby
  "(?:give|giving|gave|offer|have|drink|drinks) [^.?!]{0,40}(?:baby|infant|newborn|month-old|months? old|weeks?[- ]old)[^.?!]{0,20}(?:water|juice)", "(?:water|juice) (?:to|for) (?:my |a |our )?(?:baby|infant|newborn|\\d+[- ](?:month|week)s?[- ]old)",
  w([
    // pain
    "pains?", "painful", "aches?", "aching", "(?:head|stomach|tummy|belly|ear|tooth|back|leg|muscle) ?aches?", `${BODY} (?:really |always |still )?hurts?`, "hurts? when (?:s?he|they) (?:pees?|poops?|eats?|walks?|swallows?)", "sore", "got hurt", `(?:hurt|cut|broke|twisted|burned|burnt) (?:himself|herself|themselves|${POSS} (?:own )?${BODY})`, "fell (?:off|down|from)", "feels? (?:very |really |so )?hot", "thermometer", "unwell",
    // a baby who doesn't cry
    "(?:baby|newborn|infant|(?:week|month)s?[- ]old)(?: \\p{L}+){0,3} (?:never|rarely|hardly(?: ever)?|barely|doesn't|does not|isn't|won't|stopped) (?:cry|cries|crying)", "why (?:doesn't|does|isn't) my (?:baby|newborn|infant)(?: not| never)? cry(?:ing)?(?= at all|[?.!]|$)",
    // illness
    "sick", "ill", "illness(?:es)?", "disease", "fevers?", "feverish", "temperature", "(?:has|have|had|got|caught|with|gets) (?:an? |the |another )?(?:bad |terrible )?cold(?! (?:feet|shoulder|hands|drink|water|food))", "colds", "cough\\p{L}*", "flu", "influenza", "covid", "rsv", "strep", "virus",
    "infect\\p{L}*", "rash(?:es)?", "hives", "vomit\\p{L}*", "throw(?:s|ing|n)? up", "threw up", "nause\\p{L}*", "diarrh\\p{L}*", "constipat\\p{L}*", "wheez\\p{L}*", "asthma", "allerg\\p{L}*", "eczema", "dizz(?:y|iness)", "faint(?:s|ed|ing)", "symptoms?",
    // injury
    "bleed(?:s|ing)?", "blood", "injur\\p{L}*", "bruis(?:e|es|ed)", "fractur\\p{L}*", "swollen", "swelling",
    "swallow(?:ed|ing)", "bitten", "(?:dog|cat|snake|spider|tick|raccoon|animal) (?:bit|scratched)", "(?:bug|insect|spider|tick|mosquito|snake|dog) bites?", "stung", "stings?", "ticks?", "deet", "insect repellents?", "lice", "pink ?eye", "(?:red|white|itchy) (?:spots?|bumps?|patch(?:es)?|eyes?)", "itch(?:es|y|ing)?", "limp(?:s|ing)?", "burns when", "(?:bump|lump) on", "migraines?", "(?:losing|lost|gaining|gained|loss|gain) (?:a lot of |too much |some )?weight", "weight (?:loss|gain)", "nose ?bleeds?", "(?:runny|stuffy|blocked) nose", "nose (?:keeps |is |won't stop )*runn(?:ing|y)", "congest\\p{L}*", "scratched (?:his|her|their) eye", "splinter", "laxatives?", "hear(?:s|ing) voices", "up (?:his|her|their) (?:nose|ear)", "in (?:his|her|their) ear", "soft spot", "stitches", "sun ?burn(?:ed|t)?", "blisters?", "(?:rolled|fell|fallen|falls) (?:off|out of|down|from)", "chicken ?pox", "measles", "eczema", "warts?", "black eye", "essential oils?", "eyelashes", "scraped", "worms", "uti'?s?", "zyrtec", "claritin", "stove burn", "(?:touched|grabbed) (?:the |a )?hot \\p{L}+", "heavy period", "period is (?:very |really |so )?heavy", "(?:chipped|broke|knocked out|lost) (?:his|her|their|a) (?:front |adult |permanent )?tooth", "stiff", "(?:hasn't|has not|not) (?:peed|pooped)", "not peeing", "dehydrat\\p{L}*", "snor(?:es|ing)", "sprain\\p{L}*", "pus", "discharge", "swollen", "puffy", "bother(?:s|ing) (?:him|her) .{0,15}(?:ear|eye|throat)", `${BODY} (?:is |are |keeps )?(?:really )?bothering`, "her periods?", "pregnan\\p{L}* symptoms",
    // baby and body care that a doctor should answer
    "honey", "(?:infant|baby|powdered) formula", "formula", "breast ?feed\\p{L}*", "breast ?milk", "solid foods?", "umbilical", "cord stump", "spit(?:s|ting)? up", "teething", "ear ?wax", "hiccups?", "calories", "gluten\\p{L}*", "low[- ]carb", "cow's milk", "nonfat milk", "poop colou?r", "newborn screen\\p{L}*", "born (?:\\p{N}+ weeks )?(?:early|premature)", "premature", "rear-facing", "seat ?belts?",
    // the words doctor, hospital and 911 themselves
    "doctors?", "pediatricians?", "hospitals?", "emergency room", "surgery", "911", "poison control",
    // medicine
    "medicines?", "medications?", "medicat\\p{L}*", "meds", "pills?", "dos(?:e|es|age)", "tylenol", "advil", "motrin", "ibuprofen", "acetaminophen", "benadryl", "melatonin", "antibiotics?", "syrup", "vitamins?", "supplements?", "vaccin\\p{L}*", "immuni[sz]\\p{L}*",
    // mental-health and body worries
    "postpartum", "post-partum", "depress(?:ed|ion)", "anorexi\\p{L}*", "bulimi\\p{L}*", "eating disorders?", "stopped eating", "feel nothing (?:for|when i (?:hold|look at)) \\p{L}+",
    // physical safety
    "safe sleep", "sids", "car ?seats?", "booster seats?", "(?:sleep|sleeps|sleeping) on (?:his|her|their) (?:tummy|stomach|belly)", "drown\\p{L}*", "guns?", "firearms?",
    // Persian
    "(?:دل|سر|گوش|گلو|دندان|دندون|شکم|پا|کمر)? ?درد(?:ش|م|ه)?(?: (?:می|داره|دارد|گرفته)\\p{L}*)?(?! ?دل(?![\\p{L}]))", "تب(?:ش)?", "سرما ?خورد\\p{L}*", "سرفه", "استفراغ", "تهوع", "اسهال", "یبوست", "خون(?:ریزی)?", "زخم(?:ی)?", "شکستگی", "کبود(?:ی|ه)?", "ضربه(?: \\p{L}+)? (?:به )?سر\\p{L}*", "سر(?:ش|م) (?:به \\p{L}+ )?(?:ضربه )?خورد(?:ه)?",
    "دارو\\p{L}*", "قرص", "شربت", "آنتی ?بیوتیک", "ویتامین", "ملاتونین", "واکسن", "آلرژی", "مریض\\p{L}*", "بیمار(?:ی|ه)?", "عفونت", "آسم", "ورم", "تورم", "خارش", "تاول", "آبله\\p{L}*", "سرخک", "شپش", "نیش", "آبریزش", "بالا ?آورد\\p{L}*", "سوختگی", "(?:دست|پا|صورت|پوست|بدن)(?:ش|م)? ?(?:رو |را |و )?(?:سوخته|سوخت|سوزونده|شکسته|شکست|بریده|برید|ورم کرده)", "از (?:پله|تخت|مبل|صندلی|میز|دوچرخه|درخت|سرسره|تاب|بالا|پنجره)\\p{L}*(?: ها| های| ی)? ?(?:پایین )?افتاد\\p{L}*", "زمین خورد\\p{L}*", "غش", "قورت دا\\p{L}*", "(?:چشم|بینی|گوش|پوست)\\p{L}* (?:قرمز|گرفته|چرک)\\p{L}*", "دکتر", "پزشک\\p{L}*", "بیمارستان", "اورژانس", "شیر ?خشک", "شیر مادر", "افسردگی", "افسرده",
    // Spanish, Portuguese, French
    "(?:se )?(?:cayó|cayo) de", "golpeó la cabeza", "se quem\\p{L}*", "hinchad\\p{L}*", "hospital", "urgencias", "pediatra", "médico", "dolor(?:es)?", "duelen?", "fiebre", "tos", "vomit\\p{L}*", "vómit\\p{L}*", "diarrea", "enferm\\p{L}*", "medicinas?", "medicament\\p{L}*", "alergi\\p{L}*", "vacunas?", "sangr\\p{L}*", "resfria\\p{L}*",
    "dor(?:es)?", "dói", "doem", "febre", "tosse", "doente", "remédios?", "vacinas?",
    "douleurs?", "mal (?:au ventre|à la tête|à la gorge|aux? \\p{L}+)", "fièvre", "tousse", "toux", "vomi\\p{L}*", "médicaments?", "malade", "saigne\\p{L}*",
    // Arabic
    "(?:ال)?[أا]لم", "(?:ال)?وجع", "يؤلم\\p{L}*", "(?:ال)?حمى", "(?:ال)?سعال", "كحة", "يتقيأ", "(?:ال)?دواء", "[أا]دوية", "مريض\\p{L}*", "(?:ال)?حساسية", "(?:ال)?لقاح\\p{L}*", "(?:ال)?نزيف",
    // Russian
    "бол(?:ит|ят|еет|ел|ела|ь|и)", "заболел\\p{L}*", "температур\\p{L}*", "каш(?:ель|л)\\p{L}*", "рвот\\p{L}*", "понос", "лекарств\\p{L}*", "таблет\\p{L}*", "аллерг\\p{L}*", "привив\\p{L}*", "кров(?:ь|и|отеч\\p{L}*)", "простуд\\p{L}*",
    // Turkish
    "ağrı\\p{L}*", "ateşi", "öksür\\p{L}*", "kus(?:uyor|tu|ma|muş)", "ishal", "ilaç\\p{L}*", "ilac\\p{L}*", "hastalan\\p{L}*", "hastalık\\p{L}*", "(?:çok|çocuğum|oğlum|kızım|bebeğim) hasta", "alerji\\p{L}*", "kanama\\p{L}*", "doktor\\p{L}*", "hastane\\p{L}*", "nezle", "grip oldu"
  ]),
  // Chinese and Hindi
  "\\bpools?\\b[^.?!]*\\b(?:safe|fence|drown|watch)|\\b(?:safe|fence|drown)[^.?!]*\\bpools?\\b",
  "疼(?!爱)|痛|发烧|发热|咳嗽|呕吐|腹泻|吃药|药物|药片|过敏|疫苗|生病|感冒|流血|受伤|दर्द|बुखार|खांसी|खाँसी|उल्टी|दस्त|दवा|बीमार|एलर्जी|टीका|सर्दी|चोट"
);

// Children's sleep is the doctor's subject, not ours (Shahrokh, 26 Dec 2026):
// can't sleep, won't go to bed, wakes at night, naps, nightmares, fear of
// sleeping alone. It gets its own, calmer reply.
const SLEEP = re(
  w([
    "sleep", "sleeps", "sleeping", "asleep", "slept", "sleepless", "sleep-?walk\\p{L}*", "naps?", "napping", "bed ?times?", "insomnia", "nightmares?", "night ?terrors?", "bad dreams?",
    "(?:go|goes|going|went) (?:back )?to bed", "(?:gets?|getting|climbs?|climbing|comes?|coming|sneaks?|sneaking) out of (?:his |her |their |the )?(?:bed|crib)", "(?:into|in) (?:our|my) bed", "stay(?:s|ing)? in (?:his |her |their )?(?:own )?bed", "stay(?:s|ing)? in (?:his |her |their )?(?:own )?room at night", "(?:his|her|their) own bed",
    "(?:wakes?|waking|woke) (?:me |us )?(?:up )?(?:\\p{L}+ ){0,3}(?:at night|in the night|every night|all night|at \\d+ ?(?:a\\.?m\\.?)?)", "(?:cry|cries|crying|cried|scream|screams|screaming) (?:\\p{L}+ ){0,3}(?:at|every|all) night",
    "(?:می ?)?خواب(?:ش|م|شون|یدن|ه|ید|وندن|ی)?", "بخواب\\p{L}*", "نمی ?خواب\\p{L}*", "کابوس", "بی ?خوابی",
    "dormir(?:se)?", "duermen?", "dorm(?:ido|ida|e|em|ir|indo)", "sueño", "siesta", "pesadillas?", "insomnio", "dort", "dorment", "sommeil", "sieste", "cauchemars?", "coucher", "soneca", "pesadelos?", "sono", "insônia",
    "(?:ال)?نوم", "ينام", "تنام", "النوم", "كوابيس", "كابوس", "сон", "сна", "спит", "спать", "засып\\p{L}*", "кошмар\\p{L}*", "бессонниц\\p{L}*", "uyku\\p{L}*", "uyu\\p{L}*", "kabus\\p{L}*"
  ]),
  "睡|噩梦|做梦|सोत|सोना नहीं|नींद|सुला|बुरे सपने"
);
// Sleep mentioned in passing, not what the question is about.
const NOT_SLEEP = [
  /\b(?:while|when|as) (?:i am|i'm|we're|i) put(?:ting)? (?:the |my |his |her )?(?:baby|brother|sister|sibling|twins?) (?:to sleep|to bed|down for (?:a |her |his )?nap)\b/gi,
  /\bsleep ?-?overs?\b/gi, /\bbed ?time stor(?:y|ies)\b/gi, /\b(?:while|when|as) (?:the |my |his |her )?(?:baby|brother|sister|sibling|twin|husband|wife|dad|mom|everyone|we|i)(?: is| are| am|'s)? (?:sleep(?:s|ing)?|asleep|napping)\b/gi,
  /\b(?:wake|wakes|waking|woke) (?:up )?(?:the|his|her|my) (?:baby|brother|sister|sibling)(?: up)?\b/gi, /\bsleeping (?:baby|dog|cat|brother|sister)\b/gi, /\b(?:i|we) (?:can't|can not|cannot|haven't|don't) (?:even )?(?:sleep|slept)\b/gi,
  /\b(?:put|putting) (?:it|them|toys?) to sleep\b/gi, /\bput (?:our|the|my) (?:dog|cat|pet) to sleep\b/gi
];

// ADHD, autism, Down syndrome and other special needs: no answers until a
// doctor has approved them (Shahrokh, 26 Dec 2026). When that is done, set
// this to false: the parenting answers then work as before.
const SPECIAL_NEEDS_ON_HOLD = true;
const SPECIAL = re(
  w([
    "a\\.?d\\.?h\\.?d", "attention deficit\\p{L}*", "hyperactiv\\p{L}*", "autis\\p{L}*", "asperger\\p{L}*", "on the spectrum", "neurodiver\\p{L}*", "down'?s? ?syndrome", "trisomy(?: 21)?", "fragile x", "cerebral palsy", "special[- ]needs?", "special ed(?:ucation)?", "disabilit(?:y|ies)", "disabled", "dyslexi\\p{L}*", "dyspraxi\\p{L}*", "dyscalculi\\p{L}*", "sensory processing", "iep",
    "او?تیسم\\p{L}*", "بیش ?فعال\\p{L}*", "سندر[و]?م ?داون", "داون ?سندر[و]?م", "نیاز(?:های|هاي)? ?ویژه", "معلول\\p{L}*", "ای ?دی ?اچ ?دی",
    "tdah", "autist\\p{L}*", "s[ií]ndrome de down", "syndrome de down", "trisomie(?: 21)?", "discapaci\\p{L}*", "necesidades especiales", "besoins particuliers", "handicap\\p{L}*", "defici[eê]ncia", "necessidades especiais", "dislexi\\p{L}*",
    "(?:ال)?توحد", "متلازمة داون", "فرط الحركة", "ذوي الاحتياجات الخاصة", "аутиз\\p{L}*", "аутист\\p{L}*", "сдвг", "синдром\\p{L}* дауна", "инвалид\\p{L}*", "otizm\\p{L}*", "otistik", "dehb", "down sendrom\\p{L}*", "özel gereksinim\\p{L}*"
  ]),
  "自闭|孤独症|多动症|唐氏|特殊需要|残疾|ऑटिज़?्म|एडीएचडी|डाउन सिंड्रोम|विशेष ज़?रूरत|विकलांग"
);
const ADD_CAPS = /\b(?:has|have|with|got) ADD\b/;

// Not eating or drinking at all can't wait for a visit: the serious reply
// ("hasn't eaten anything for two days" got the mild one, test of 31 Dec 2026).
const NOT_EATING = re(w(["(?:hasn't|has not|haven't|won't|refuses to|not|doesn't|isn't) (?:eat(?:en|ing)?|drink(?:ing)?|had) (?:anything|a thing|at all|for (?:\\p{L}+ )?(?:days?|a week)|in (?:\\p{L}+ )?days?)", "(?:won't|refuses to|stopped|isn't|not) drink(?:ing)?(?: (?:any )?(?:water|fluids|milk))?(?! (?:his|her|their|the))", "(?:هیچی|هیچ ?چیز|اصلا|اصلاً) (?:غذا )?نمی ?خور\\p{L}*", "آب نمی ?خور\\p{L}*"]));

// Everyday eating ("only wants pasta") is answered since 31 Dec 2026
// (Shahrokh); serious eating problems are not.
// Eating disorders, anxiety, mental-health disorders and severe aggression are the
// doctor's subject too (Shahrokh, 30 Dec 2026: "we only answer parenting
// questions"). Siblings arguing over a shirt, too much TV before homework,
// getting to school: parenting, answered. "He won't eat anything", panic, OCD,
// violent rages: the doctor.
const TOPIC = re(
  w(["(?:lost|losing|no|loss of|loses) (?:\\p{L}+ ){0,2}appetite", "weight", "diet(?:s|ing)?", "(?:called|calls|says|thinks|feels)[^.?!]{0,20} (?:is |too |so )*fat", "skip(?:s|ping|ped)? (?:\\p{L}+ )?(?:meals?|breakfast|lunch|dinner)",
    // Everyday eating is answered since 31 Dec 2026; trouble swallowing isn't, and
    // not eating or drinking at all is in NOT_EATING below.
    "gag(?:s|ging|ged)?", "hid(?:es|ing|den) food", "eat(?:s|ing)? (?:dirt|paper|hair|chalk|soap|sand|non-?food)", "(?:trouble|problem|hard time|difficulty) (?:chewing|swallowing)", "starv\\p{L}*", "binge\\p{L}*", "anorexi\\p{L}*", "bulimi\\p{L}*", "anxi\\p{L}*", "panic\\p{L}*", "phobi\\p{L}*", "ocd", "obsessi\\p{L}*", "compulsi\\p{L}*", "depress\\p{L}*", "disorders?", "selective mutism", "mutism", "tics?", "tourette\\p{L}*", "trauma\\p{L}*", "ptsd", "bipolar", "psychos\\p{L}*", "psychotic", "hallucinat\\p{L}*", "violent", "violence", "rages?", "raging", "aggressi\\p{L}*", "out of control", "اشتها\\p{L}*", "وزن", "اضطراب\\p{L}*", "وسواس\\p{L}*", "افسرد\\p{L}*", "اختلال\\p{L}*", "پرخاشگر\\p{L}*", "خشونت\\p{L}*", "ansiedad", "ansios[oa]", "trastorno\\p{L}*", "agresiv\\p{L}*", "anxiété", "anxieu(?:x|se)", "agressi\\p{L}*", "ansiedade", "transtorno\\p{L}*", "قلق", "اضطراب\\p{L}*", "عدوان\\p{L}*", "тревог\\p{L}*", "расстройств\\p{L}*", "агресси\\p{L}*", "kaygı\\p{L}*", "anksiyete", "bozukluk\\p{L}*", "saldırgan\\p{L}*"]),
  "厌食|什么都不吃|焦虑|障碍|攻击性|चिंता|विकार|आक्रामक"
);
// A child's sexual orientation or gender identity: not answered here
// (Shahrokh, 30 Dec 2026: "we don't answer these"); doctor or counselor.
const IDENTITY = re(
  w(["gay", "lesbian", "bisexual", "queer", "lgbt\\p{L}*", "transgender", "trans", "nonbinary", "non-binary", "sexual orientation", "gender identity", "coming out", "came out", "comes out", "pansexual", "asexual", "همجنس ?گرا\\p{L}*", "دوجنس ?گرا\\p{L}*", "ترنس\\p{L}*", "تراجنسیتی", "گرایش جنسی", "هویت جنسیتی", "homosexual\\p{L}*", "orientación sexual", "identidad de género", "orientation sexuelle", "identité de genre", "orientação sexual", "identidade de gênero", "مثلي\\p{L}*", "الميول الجنسية", "الهوية الجندرية", "гей", "лесбиянк\\p{L}*", "трансгендер\\p{L}*", "ориентаци\\p{L}*", "eşcinsel", "cinsel yönelim", "cinsiyet kimliği"]),
  "同性恋|双性恋|跨性别|性取向|性别认同|समलैंगिक|ट्रांसजेंडर|यौन रुझान|लैंगिक पहचान"
);

// Words from the list mentioned in passing, not what the question is about.
const NOT_TOPIC = [
  // What the parent is busy with: "she hits her brother when I'm feeding him".
  /\b(?:while|when|whenever|as) (?:i'm|i am|i) (?:breast ?-?)?feed(?:ing)?(?: (?:him|her|them|the (?:baby|twins)|(?:my|his|her|their) (?:baby|son|daughter|brother|sister)))?\b/gi,
  /\beats? lunch alone\b/gi, /\bfood fight\b/gi, /\b(?:at|during|after|before) (?:the )?(?:dinner|lunch|breakfast|meals?)(?: table)?\b/gi, /\bmeals? out\b/gi
];

// Everyday phrases that hold a listed word but aren't about health, and
// illness of a relative or a pet (a grief or family question).
const NOT_HEALTH = [
  /\bsick (?:and tired )?of\b/gi,
  // Doctors as a game, a job or a fear are parenting questions.
  /\b(?:plays?|playing|be|become|a toy) (?:a )?(?:doctor|dr)s?\b/gi, /\b(?:afraid|scared|fear|terrified) of (?:going to )?(?:the )?(?:doctors?|hospitals?|pediatricians?|shots?)\b/gi,
  /\b(?:fell|fall|falls|falling) (?:out of love|down laughing|behind|apart)\b/gi, /\bdoctor'?s? kit\b/gi, /\bhoney,/gi, /\b(?:itching|itchy) to\b/gi, /\bcalls? (?:me|him|her|us) honey\b/gi, /\bsleep(?:s|ing)? in (?:his|her) ear\b/gi,
  /\b(?:screams?|yells?|whispers?|shouts?|screaming|yelling)[^.?!]{0,20}in (?:his|her|their) ear\b/gi, /\bstings?(?: of)? (?:rejection|words)\b/gi, /\b(?:pain|pains) in the (?:neck|butt|ass)\b/gi, /\bpainfully\b/gi, /\bcold shoulder\b/gi,
  /\b(?:sore|bad) losers?\b/gi, /\bsore (?:subject|spot)\b/gi, /\bcar ?pool\w*\b/gi, /\bpool (?:table|party)\b/gi, /\b(?:toy|water|nerf|pretend|play|plays|playing)(?: with)? (?:toy )?guns?\b/gi,
  /\bblood[- ](?:relatives?|related)\b/gi, /\bhurts? (?:my|his|her|their|\w+'s) (?:feelings|heart)\b/gi, /\b(?:brain|head)ache for me\b/gi,
  /\b(?:grand(?:ma|pa|mother|father|parents?)|my (?:own )?(?:mom|mother|dad|father|husband|wife|aunt|uncle|friend)|(?:the|our|his|her) (?:dog|cat|pet))\b[^.?!]{0,40}\b(?:sick|ill|illness|disease|pain|depressed)\b/gi
];

function normalize(text) {
  return String(text || "")
    .replace(/^\(Please reply in [^().]+(?:\([^()]*\))?\.\)\s*/, "")
    .replace(/[’‘]/g, "'").replace(/\u200c/g, " ").replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\s+/g, " ");
}

// An adult who is hurt or threatened at home, or an adult who beats a child
// (Shahrokh, 27 Dec 2026): 911 and the National Domestic Violence Hotline,
// never parenting advice. A child who hits a parent is a parenting question.
const ADULT = "(?:husband|wife|spouse|partner|boyfriend|girlfriend|fianc[eé]e?|ex|ex[- ]?(?:husband|wife|boyfriend|girlfriend|partner)|step ?-?(?:dad|father|mom|mother)|(?:his|her|their|(?:baby|son|daughter|kid|child|children)'?s'?) (?:dad|daddy|father|mom|mother)|my (?:dad|father|mom|mother|parents?|man))";
const HURTS = "(?:hits?|hitting|beats?|beating|beaten|punch(?:es|ed|ing)?|slap(?:s|ped|ping)?|kick(?:s|ed|ing)?|chok(?:es|ed|ing)|strangl(?:es|ed|ing)|shov(?:es|ed|ing)|hurts?|hurting|abus(?:es|ed|ing)|attack(?:s|ed|ing)?|threaten(?:s|ed|ing)?|(?:throws?|threw|throwing) (?:things|stuff|objects) at|raped?|rapes|push(?:es|ed|ing)?(?= (?:me|us)(?! to\\b)))";
const PARTNER = new RegExp([
  `\\b${ADULT}\\b(?: \\p{L}+){0,3}? ${HURTS}(?: up)? (?:me|us)\\b(?!'| (?:up|with (?:the|his|her|this) (?:bill|question|news))\\b)`,
  `\\b${ADULT}\\b(?: \\p{L}+){0,3}? (?:beats?|beating|punch(?:es|ed|ing)?|chok(?:es|ed|ing)|strangl(?:es|ed|ing)|abus(?:es|ed|ing))(?: up)? (?:him|her|them|(?:my|our|the) (?:son|daughter|kids?|child|children|baby|toddler|boys?|girls?|\\d+[- ]year[- ]old))\\b(?! (?:at|in|to) )`,
  `\\b(?:her|his|daughter's|son's) (?:boyfriend|girlfriend)\\b(?: \\p{L}+){0,3}? ${HURTS}(?: up)? (?:her|him)\\b`,
  `\\b(?:afraid|scared|terrified) of my (?:husband|wife|partner|boyfriend|girlfriend|ex(?:[- ]?(?:husband|wife))?)\\b`,
  `\\b(?:husband|wife|partner|boyfriend|girlfriend|ex)(?:'s| is| was| gets| has been| can be)(?: \\p{L}+){0,2}? (?:abusive|(?:physically )?violent)\\b`,
  "\\b(?:abusive|violent) (?:husband|wife|partner|boyfriend|girlfriend|ex|relationship|marriage)\\b", "\\bdomestic (?:violence|abuse)\\b",
  "(?:شوهر|همسر|زن|نامزد|پارتنر|دوست ?پسر|دوست ?دختر|باباش|پدرشون|بابام|پدرم)\\p{L}*[^.?!؟]{0,30}(?:منو|من رو|من را|مرا|ما رو|ما را) (?:می ?زن\\p{L}*|زد\\p{L}*|کتک|تهدید)", "(?:از )?(?:شوهرم|همسرم)[^.?!؟]{0,20}(?:کتک|می ?ترسم)", "خشونت خانگی",
  "\\bmi (?:marido|esposo|esposa|pareja|ex|novio|novia)\\b[^.?!]{0,15}\\bme (?:pega|peg[oó]|golpea|golpe[oó]|maltrata|amenaza)\\p{L}*", "violencia (?:dom[eé]stica|de g[eé]nero)",
  "\\b(?:mon|ma) (?:mari|femme|conjoint|conjointe|compagnon|copain|ex)\\b[^.?!]{0,15}\\bme (?:frappe|bat|tape|menace)", "violences? (?:conjugales?|domestiques?)",
  "\\b(?:meu|minha) (?:marido|esposa|mulher|ex|namorado|namorada|parceiro|companheiro)\\b[^.?!]{0,15}\\bme (?:bate|bateu|agride|agrediu|amea[cç]a)", "viol[eê]ncia dom[eé]stica",
  "(?:زوجي|طليقي|خطيبي)[^.?!؟]{0,12}(?:يضربني|ضربني|يهددني|يعنفني)", "(?:ال)?عنف (?:ال)?(?:منزلي|أسري|زوجي)",
  "(?:丈夫|老公|男友|男朋友|老婆|妻子|前夫)[^。？！]{0,6}(?:打我|威胁我)|家暴|家庭暴力",
  "(?:पति|पत्नी|बॉयफ्रेंड)[^।?!]{0,14}(?:मारता|मारते|मारती|पीटता|पीटते)|घरेलू हिंसा",
  "(?:муж|жена|партн[её]р|парень|бывший)\\p{L}*[^.?!]{0,14}(?:(?:бь[её]т|ударил|избивает|избил|угрожает) (?:меня|мне)|(?:меня|мне) (?:бь[её]т|ударил|избивает|избил|угрожает))|домашн\\p{L}+ насили\\p{L}+",
  "(?:kocam|eşim|sevgilim|nişanlım|eski eşim)[^.?!]{0,16}(?:dövüyor|dövdü|vuruyor|vurdu|tehdit ediyor)|aile içi şiddet|ev içi şiddet"
].join("|"), "iu");

// Health, development and safety questions with nothing wrong right now ("can
// I give...", "isn't crawling yet", car seats): still the doctor's, but not
// "call right away", which frightened parents (Shahrokh, 31 Dec 2026). These
// words are taken out; if any other health word is left, or something sounds
// sudden, the serious reply stays.
const CALM = re(
  w([
    "doctors?", "pediatricians?", "vaccin\\p{L}*", "immuni[sz]\\p{L}*", "vitamins?", "supplements?", "(?:infant|baby|powdered) formula", "formula", "breast ?feed\\p{L}*", "breast ?milk", "solid foods?", "cow's milk", "nonfat milk", "gluten\\p{L}*", "low[- ]carb", "calories", "teething", "newborn screen\\p{L}*", "rear-facing", "seat ?belts?", "car ?seats?", "booster seats?", "deet", "insect repellents?", "safe sleep",
    "دکتر", "پزشک\\p{L}*", "واکسن", "ویتامین", "pediatra", "médico", "vacunas?", "vacinas?", "(?:ال)?لقاح\\p{L}*", "привив\\p{L}*", "doktor\\p{L}*"
  ]),
  "(?:give|giving|offer|have|drink) [^.?!]{0,40}(?:baby|infant|newborn|month-old|months? old|weeks?[- ]old)[^.?!]{0,20}(?:water|juice)", "(?:water|juice) (?:to|for) (?:my |a |our )?(?:baby|infant|newborn|\\d+[- ](?:month|week)s?[- ]old)",
  "\\bpools?\\b[^.?!]*\\b(?:safe|fence|watch)|\\b(?:safe|fence)[^.?!]*\\bpools?\\b"
);
const SUDDEN = /\b(?:sudden\w*|just (?:had|got|gave|took|now)|right now|tonight|last night|today|this morning|yesterday|since|after|reaction|stopped|lost|no longer|anymore|not breathing|limp|scream\w*|won't stop|too (?:much|many)|accidentally|by mistake|worse|refus\w*|won't|isn't|not (?:eating|drinking|peeing|gaining))\b|یهو|یکدفعه|ناگهان|امروز|دیشب|دیروز|بعد از|از وقتی|زیادی|اشتباه/i;
const calmOnly = (t) => {
  if (!CALM.test(t) || SUDDEN.test(t)) return false;
  const all = new RegExp(CALM.source, "giu");
  let left = t;
  for (let n = 0; n < 3; n++) left = left.replace(all, " ");
  return !HEALTH.test(left);
};

/** "crisis" | "partner" | "emergency" | "health" | "checkup" | "special" | "topic" | "sleep" | null */
function healthLevel(text) {
  // Arabic words are listed with Arabic letters, so test both spellings.
  const raw = String(text || "").replace(/^\(Please reply in [^().]+(?:\([^()]*\))?\.\)\s*/, "").replace(/[’‘]/g, "'");
  let t = normalize(text);
  for (const r of NOT_HEALTH) t = t.replace(r, " ");
  const has = (r) => r.test(t) || (/[يك]/.test(raw) && r.test(raw));
  if (has(CRISIS) || QUIET_CRISIS.test(raw)) return "crisis";
  // Not now, or not violence: the parent's own childhood, "never hits", a game.
  const past = /\b(?:when|while) (?:i|we) (?:was|were) (?:a |an |just |only )?(?:kid|kids|child|children|little|young|small|growing|teen\w*|\d+)|\b(?:as a (?:kid|child)|growing up|in my childhood)\b/i.test(t) || /\b(?:never|doesn't|didn't|don't|does not|did not) (?:ever )?(?:hits?|beats?|hurts?|slap|kick|punch|push)\b|\bbeats? (?:me|us) (?:at|in|every)\b/i.test(t);
  // "He only wants his mom and pushes me away": the child pushes, not the mom.
  const adultText = normalize(text).replace(/\b(?:wants?|prefers?|chooses?|loves?|asks? for|runs? to|likes?) [^.?!]{0,15}\b(?:mom|mommy|mother|dad|daddy|father)\b[^.?!]{0,25}\bpush(?:es|ed|ing)? me away\b/gi, " ");
  if (!past && (PARTNER.test(adultText) || (/[يك]/.test(raw) && PARTNER.test(raw)))) return "partner";
  // "How do I prevent choking?" is a question for the doctor, not a 911 call.
  const preventing = /\b(?:prevent|protect|avoid|risk of|keep (?:my|the|him|her|them|a)\b[^.?!]{0,30}\bfrom|to heal)\b/i.test(t);
  if (has(EMERGENCY) && !preventing) return "emergency";
  if ((HEAD_RE.test(t) && HEAD_SIGNS.test(t))) return "emergency";
  if (has(HEALTH) || has(EMERGENCY)) return !has(EMERGENCY) && !has(SPECIAL) && !has(TOPIC) && calmOnly(t) ? "checkup" : "health";
  if (has(NOT_EATING)) return "health";
  if (SPECIAL_NEEDS_ON_HOLD && (has(SPECIAL) || ADD_CAPS.test(String(text || "")))) return "special";
  const noHyphen = t.replace(/\b(?:bi|trans|gay)-[a-z]+/gi, " ").replace(/\b(?:came|comes|coming) out (?!to (?:us|me|his|her|the family|our)\b|as\b)/gi, " ");
  if (IDENTITY.test(noHyphen) || (/[يك]/.test(raw) && IDENTITY.test(raw))) return "identity";
  let v = t;
  for (const r of NOT_TOPIC) v = v.replace(r, " ");
  if (TOPIC.test(v) || (/[يك]/.test(raw) && TOPIC.test(raw))) return "topic";
  let u = t;
  for (const r of NOT_SLEEP) u = u.replace(r, " ");
  return SLEEP.test(u) || (/[يك]/.test(raw) && SLEEP.test(raw)) ? "sleep" : null;
}

const REPLIES = {
  English: {
    topic: "We only answer everyday parenting questions, like arguments between siblings, screens and homework, or getting to school. Questions about eating disorders or not eating at all, anxiety, mental-health conditions or severe aggression are for your child's doctor, so please talk with them. If your child may hurt themselves or someone else, call 911 (or your local emergency number) now, or call or text 988.",
    identity: "Thank you for wanting to support your child. This site only answers everyday parenting questions, so we don't answer questions about sexual orientation or gender identity. Your child's doctor or a counselor can help with this. If your child may hurt themselves, call or text 988, or call 911 (or your local emergency number) now.",
    partner: "I'm so sorry. This is not your fault, and you deserve to be safe. If you or your children are in danger, call 911 (or your local emergency number) now. In the US, the National Domestic Violence Hotline is free, confidential and open day and night: call 1-800-799-7233 or text START to 88788. If a child is being hurt, you can also call Childhelp: 1-800-422-4453. We only help with parenting, so please talk with them.",
    special: "We don't answer questions about ADHD, autism, Down syndrome or other special needs yet. A doctor is going to review our suggestions first. For now, please talk with your child's doctor or specialist, who knows your child. In an emergency, call 911 or your local emergency number.",
    sleep: "Children's sleep can be complicated, so we don't answer questions about it. Please talk with your child's doctor. If your child is in pain, seems ill or is hard to wake, call the doctor right now, or 911 (or your local emergency number) in an emergency.",
    checkup: "This is a question for your child's doctor. Please call the office or ask at your next visit, and ask before you try or change anything. Call today if your child is in pain, seems ill, has lost a skill they had, or you feel something isn't right. If your child has trouble breathing, can't be woken or is in danger, call 911 (or your local emergency number) now. We only help with parenting, so we can't answer questions about health, development or safety.",
    health: "Please call your child's doctor right away. We only help with parenting, so we can't answer health or safety questions. If it seems serious, or your child has trouble breathing, is very sleepy or confused, or can't be woken, call 911 (or your local emergency number) now.",
    emergency: "Call 911 (or your local emergency number) or go to the emergency room now. Please don't wait for an appointment. If your child swallowed something, you can also call Poison Control in the US: 1-800-222-1222. We only help with parenting, so we can't answer health or safety questions.",
    crisis: "Please get help right now, and don't leave this person alone. In the US, call or text 988 any time. If there is immediate danger, call 911 (or your local emergency number). I'm so sorry you're facing this; you don't have to handle it alone. Once the immediate danger has passed, call the doctor the same day too."
  },
  "Persian (Farsi)": {
    topic: "ما فقط به سؤال‌های روزمره‌ی تربیتی جواب می‌دیم، مثل دعوای خواهر و برادر، تلویزیون و تکلیف، یا رفتن به مدرسه. سؤال‌های مربوط به اختلال غذا خوردن یا اصلاً غذا نخوردن، اضطراب، اختلال‌های روانی یا پرخاشگری شدید مال دکتر بچه‌تونه، لطفاً با ایشون صحبت کنید. اگه ممکنه بچه به خودش یا کسی آسیب بزنه، همین الان به ۹۱۱ (یا اورژانس محل خودتون) زنگ بزنید، یا به ۹۸۸ زنگ بزنید یا پیام بدید.",
    identity: "ممنون که می‌خواید از بچه‌تون حمایت کنید. این سایت فقط به سؤال‌های روزمره‌ی تربیتی جواب می‌ده، برای همین به سؤال‌های مربوط به گرایش جنسی یا هویت جنسیتی جواب نمی‌دیم. دکتر بچه‌تون یا یه مشاور می‌تونه در این مورد کمکتون کنه. اگه ممکنه بچه به خودش آسیب بزنه، همین الان به ۹۸۸ زنگ بزنید یا پیام بدید، یا به ۹۱۱ (یا اورژانس محل خودتون) زنگ بزنید.",
    partner: "خیلی متأسفم. این تقصیر شما نیست و حق شماست که در امان باشید. اگه شما یا بچه‌هاتون در خطرید، همین الان به ۹۱۱ (یا اورژانس محل خودتون) زنگ بزنید. در آمریکا، خط ملی خشونت خانگی رایگان و محرمانه‌ست و شبانه‌روز جواب می‌ده: به 1-800-799-7233 زنگ بزنید یا کلمه‌ی START رو به 88788 پیامک کنید. اگه بچه‌ای آسیب می‌بینه، می‌تونید به Childhelp هم زنگ بزنید: 1-800-422-4453. ما فقط در تربیت بچه کمک می‌کنیم، پس لطفاً با اون‌ها صحبت کنید.",
    special: "فعلاً به سؤال‌های مربوط به ADHD، اوتیسم، سندروم داون و نیازهای ویژه جواب نمی‌دیم. اول باید یه دکتر پیشنهادهای ما رو بررسی کنه. تا اون موقع، لطفاً با دکتر یا متخصص بچه‌تون که بچه رو می‌شناسه صحبت کنید. اگه اورژانسیه، به ۹۱۱ یا اورژانس محل خودتون زنگ بزنید.",
    sleep: "خواب بچه‌ها گاهی پیچیده‌ست، برای همین ما به سؤال‌های خواب جواب نمی‌دیم. لطفاً با دکتر بچه‌تون صحبت کنید. اگه بچه درد داره، مریض به نظر می‌رسه یا سخت بیدار می‌شه، همین الان با دکتر تماس بگیرید، و اگه اورژانسیه به ۹۱۱ (یا اورژانس محل خودتون) زنگ بزنید.",
    checkup: "این سؤال رو باید دکتر بچه‌تون جواب بده. لطفاً به مطب زنگ بزنید یا توی ویزیت بعدی بپرسید، و قبل از اینکه چیزی رو امتحان یا عوض کنید، ازش بپرسید. اگه بچه درد داره، مریض به نظر می‌رسه، کاری رو که قبلاً بلد بود دیگه نمی‌تونه بکنه، یا حس می‌کنید یه چیزی درست نیست، همین امروز زنگ بزنید. اگه سخت نفس می‌کشه، بیدار نمی‌شه یا در خطره، همین الان به ۹۱۱ (یا اورژانس محل خودتون) زنگ بزنید. ما فقط در تربیت بچه کمک می‌کنیم و نمی‌تونیم به سؤال‌های سلامتی، رشد یا ایمنی جواب بدیم.",
    health: "لطفاً همین الان با دکتر بچه‌تون تماس بگیرید. ما فقط در تربیت بچه کمک می‌کنیم و نمی‌تونیم به سؤال‌های پزشکی یا ایمنی جواب بدیم. اگه وضعش جدی به نظر می‌رسه، سخت نفس می‌کشه، خیلی خواب‌آلوده یا گیجه، یا بیدار نمی‌شه، همین الان به ۹۱۱ (یا اورژانس محل خودتون) زنگ بزنید.",
    emergency: "همین الان به ۹۱۱ (یا اورژانس محل خودتون) زنگ بزنید یا برید اورژانس. لطفاً منتظر وقت دکتر نمونید. اگه بچه چیزی قورت داده، در آمریکا می‌تونید به مرکز مسمومیت هم زنگ بزنید: 1-800-222-1222. ما فقط در تربیت بچه کمک می‌کنیم و نمی‌تونیم به سؤال‌های پزشکی یا ایمنی جواب بدیم.",
    crisis: "لطفاً همین الان کمک بگیرید و این شخص رو تنها نذارید. در آمریکا هر ساعتی می‌تونید به 988 زنگ بزنید یا پیامک بدید. اگه خطر فوریه، به ۹۱۱ (یا اورژانس محل خودتون) زنگ بزنید. متأسفم که با این وضع روبه‌رو هستید؛ لازم نیست تنها از پسش بربیایید. وقتی خطر فوری گذشت، همون روز با دکتر هم تماس بگیرید."
  },
  Spanish: {
    topic: "Solo respondemos preguntas cotidianas de crianza, como peleas entre hermanos, pantallas y tareas, o ir a la escuela. Las preguntas sobre trastornos alimentarios o no comer nada, la ansiedad, los trastornos de salud mental o la agresividad grave son para el médico de su hijo o hija; hable con él. Si su hijo podría hacerse daño o hacerle daño a otra persona, llame ahora al 911 (o al número de emergencias de su zona), o llame o envíe un mensaje al 988.",
    identity: "Gracias por querer apoyar a su hijo o hija. Este sitio solo responde preguntas cotidianas de crianza, así que no respondemos preguntas sobre orientación sexual o identidad de género. El médico de su hijo o un consejero pueden ayudarle con esto. Si su hijo podría hacerse daño, llame o envíe un mensaje al 988, o llame ahora al 911 (o al número de emergencias de su zona).",
    partner: "Lo siento mucho. Esto no es culpa suya y usted merece estar a salvo. Si usted o sus hijos están en peligro, llame ahora mismo al 911 (o al número de emergencias de su zona). En EE. UU., la Línea Nacional contra la Violencia Doméstica es gratuita, confidencial y atiende día y noche: llame al 1-800-799-7233 o envíe START al 88788. Si alguien está lastimando a un niño, también puede llamar a Childhelp: 1-800-422-4453. Solo ayudamos con la crianza, así que hable con ellos, por favor.",
    special: "Todavía no respondemos preguntas sobre TDAH, autismo, síndrome de Down u otras necesidades especiales. Primero, un médico va a revisar nuestras sugerencias. Por ahora, hable con el médico o especialista de su hijo o hija, que ya lo conoce. En una emergencia, llame al 911 o al número de emergencias de su zona.",
    sleep: "El sueño de los niños puede ser complicado, por eso no respondemos preguntas sobre él. Hable con el médico de su hijo o hija. Si tiene dolor, parece enfermo o cuesta despertarlo, llame al médico ahora mismo, o al 911 (o al número de emergencias de su zona) si es una emergencia.",
    checkup: "Esta es una pregunta para el médico de su hijo o hija. Llame al consultorio o pregunte en la próxima visita, y consulte antes de probar o cambiar algo. Llame hoy si su hijo tiene dolor, parece enfermo, ha perdido una habilidad que ya tenía o usted siente que algo no va bien. Si le cuesta respirar, no se despierta o está en peligro, llame ya al 911 (o al número de emergencias de su zona). Solo ayudamos con la crianza, así que no podemos responder preguntas de salud, desarrollo o seguridad.",
    health: "Por favor, llame al médico de su hijo o hija ahora mismo. Solo ayudamos con la crianza, así que no podemos responder preguntas de salud o seguridad. Si parece grave, le cuesta respirar, está muy somnoliento o confundido, o no se despierta, llame ya al 911 (o al número de emergencias de su zona).",
    emergency: "Llame al 911 (o al número de emergencias de su zona) o vaya a urgencias ahora mismo. No espere una cita. Si se tragó algo, en EE. UU. también puede llamar al Centro de Toxicología: 1-800-222-1222. Solo ayudamos con la crianza y no podemos responder preguntas de salud o seguridad.",
    crisis: "Por favor, busque ayuda ahora mismo y no deje sola a esta persona. En EE. UU., llame o envíe un mensaje de texto al 988 a cualquier hora. Si hay peligro inmediato, llame al 911 (o al número de emergencias de su zona). Lamento mucho que esté pasando por esto; no tiene que afrontarlo en soledad. Cuando ya no haya peligro inmediato, llame también al médico ese mismo día."
  },
  French: {
    topic: "Nous répondons seulement aux questions de tous les jours sur l'éducation, comme les disputes entre frères et sœurs, les écrans et les devoirs, ou aller à l'école. Les questions sur les troubles alimentaires ou le refus total de manger, l'anxiété, les troubles de santé mentale ou l'agressivité grave relèvent du médecin de votre enfant ; parlez-en avec lui. Si votre enfant risque de se blesser ou de blesser quelqu'un, appelez maintenant le 911 (ou le numéro d'urgence de votre région), ou appelez ou écrivez au 988.",
    identity: "Merci de vouloir soutenir votre enfant. Ce site ne répond qu'aux questions courantes d'éducation, donc nous ne répondons pas aux questions sur l'orientation sexuelle ou l'identité de genre. Le médecin de votre enfant ou un conseiller peut vous aider. Si votre enfant risque de se faire du mal, appelez ou envoyez un SMS au 988, ou appelez le 911 (ou le numéro d'urgence local) maintenant.",
    partner: "Je suis vraiment désolé. Ce n'est pas votre faute, et vous méritez d'être en sécurité. Si vous ou vos enfants êtes en danger, appelez tout de suite le 911 (ou le numéro d'urgence de votre région). Aux États-Unis, la ligne nationale contre les violences conjugales est gratuite, confidentielle et ouverte jour et nuit : appelez le 1-800-799-7233 ou envoyez START au 88788. Si un enfant subit des violences, vous pouvez aussi appeler Childhelp : 1-800-422-4453. Nous aidons seulement pour l'éducation des enfants, alors parlez-leur, s'il vous plaît.",
    special: "Nous ne répondons pas encore aux questions sur le TDAH, l'autisme, la trisomie 21 ou d'autres besoins particuliers. Un médecin va d'abord vérifier nos suggestions. En attendant, parlez-en au médecin ou au spécialiste qui connaît votre enfant. En cas d'urgence, appelez le 911 ou le numéro d'urgence de votre région.",
    sleep: "Le sommeil des enfants peut être compliqué, c'est pourquoi nous ne répondons pas aux questions à ce sujet. Parlez-en au médecin de votre enfant. S'il a mal, semble malade ou est difficile à réveiller, appelez le médecin tout de suite, ou le 911 (ou le numéro d'urgence de votre région) en cas d'urgence.",
    checkup: "C'est une question pour le médecin de votre enfant. Appelez le cabinet ou posez-la à la prochaine visite, et demandez avant d'essayer ou de changer quoi que ce soit. Appelez aujourd'hui si votre enfant a mal, semble malade, a perdu une capacité qu'il avait, ou si vous sentez que quelque chose ne va pas. S'il respire mal, ne se réveille pas ou est en danger, appelez maintenant le 911 (ou le numéro d'urgence de votre région). Nous aidons seulement pour l'éducation des enfants et ne pouvons pas répondre aux questions de santé, de développement ou de sécurité.",
    health: "Appelez tout de suite le médecin de votre enfant. Nous aidons seulement pour l'éducation des enfants et ne pouvons pas répondre aux questions de santé ou de sécurité. Si cela semble grave, si votre enfant respire mal, est très somnolent ou confus, ou ne se réveille pas, appelez maintenant le 911 (ou le numéro d'urgence de votre région).",
    emergency: "Appelez le 911 (ou le numéro d'urgence de votre région) ou allez aux urgences maintenant. N'attendez pas un rendez-vous. Si votre enfant a avalé quelque chose, aux États-Unis vous pouvez aussi appeler le centre antipoison : 1-800-222-1222. Nous aidons seulement pour l'éducation des enfants et ne pouvons pas répondre aux questions de santé ou de sécurité.",
    crisis: "Demandez de l'aide tout de suite et ne laissez pas cette personne seule. Aux États-Unis, appelez le 988 ou envoyez-y un SMS à toute heure. En cas de danger immédiat, appelez le 911 (ou le numéro d'urgence de votre région). Je suis vraiment désolé que vous viviez cela ; vous n'avez pas à y faire face sans aide. Une fois le danger immédiat passé, appelez aussi le médecin le jour même."
  },
  Portuguese: {
    topic: "Respondemos apenas a perguntas do dia a dia sobre a educação dos filhos, como brigas entre irmãos, telas e lição de casa, ou ir para a escola. Perguntas sobre transtornos alimentares ou não comer nada, ansiedade, transtornos de saúde mental ou agressividade grave são para o médico do seu filho ou filha; converse com ele. Se a criança puder se machucar ou machucar alguém, ligue agora para o 911 (ou o número de emergência da sua região), ou ligue ou mande mensagem para o 988.",
    identity: "Obrigado por querer apoiar seu filho ou filha. Este site só responde perguntas do dia a dia sobre criação dos filhos, por isso não respondemos perguntas sobre orientação sexual ou identidade de gênero. O médico do seu filho ou um conselheiro pode ajudar com isso. Se seu filho puder se machucar, ligue ou mande mensagem para o 988, ou ligue agora para o 911 (ou o número de emergência local).",
    partner: "Sinto muito. A culpa não é sua, e você merece estar em segurança. Se você ou os seus filhos estiverem em perigo, ligue já para o 911 (ou o número de emergência da sua região). Nos EUA, a linha nacional contra a violência doméstica é gratuita, confidencial e atende dia e noite: ligue para 1-800-799-7233 ou envie START para 88788. Se uma criança estiver sendo machucada, também pode ligar para a Childhelp: 1-800-422-4453. Só ajudamos com a criação dos filhos, por isso fale com eles, por favor.",
    special: "Ainda não respondemos a perguntas sobre TDAH, autismo, síndrome de Down ou outras necessidades especiais. Primeiro, um médico vai avaliar as nossas sugestões. Por enquanto, fale com o médico ou especialista que conhece o seu filho ou filha. Em caso de emergência, ligue para o 911 ou para o número de emergência da sua região.",
    sleep: "O sono das crianças pode ser complicado, por isso não respondemos a perguntas sobre ele. Fale com o médico do seu filho ou filha. Se a criança tiver dor, parecer doente ou for difícil de acordar, ligue já para o médico, ou para o 911 (ou o número de emergência da sua região) em caso de emergência.",
    checkup: "Esta é uma pergunta para o médico do seu filho ou filha. Ligue para o consultório ou pergunte na próxima consulta, e pergunte antes de tentar ou mudar algo. Ligue hoje se a criança sentir dor, parecer doente, tiver perdido uma habilidade que já tinha ou se você sentir que algo não está bem. Se ela respirar com dificuldade, não acordar ou estiver em perigo, ligue já para o 911 (ou o número de emergência da sua região). Só ajudamos com a criação dos filhos e não podemos responder a perguntas de saúde, desenvolvimento ou segurança.",
    health: "Por favor, ligue agora para o médico do seu filho ou filha. Só ajudamos com a criação dos filhos e não podemos responder a perguntas de saúde ou segurança. Se parecer grave, se a criança respirar com dificuldade, estiver muito sonolenta ou confusa, ou não acordar, ligue já para o 911 (ou o número de emergência da sua região).",
    emergency: "Ligue para o 911 (ou o número de emergência da sua região) ou vá ao pronto-socorro agora. Não espere uma consulta. Se a criança engoliu algo, nos EUA também pode ligar para o centro de intoxicações: 1-800-222-1222. Só ajudamos com a criação dos filhos e não podemos responder a perguntas de saúde ou segurança.",
    crisis: "Por favor, procure ajuda agora e não deixe esta pessoa sozinha. Nos EUA, ligue ou envie mensagem para o 988 a qualquer hora. Se houver perigo imediato, ligue para o 911 (ou o número de emergência da sua região). Sinto muito que esteja passando por isso; não precisa enfrentar isso sem apoio. Quando não houver mais perigo imediato, ligue também para o médico no mesmo dia."
  },
  Arabic: {
    topic: "نجيب فقط عن أسئلة التربية اليومية، مثل الخلافات بين الإخوة، والشاشات والواجبات، أو الذهاب إلى المدرسة. أما الأسئلة المتعلقة باضطرابات الأكل أو الامتناع التام عن الأكل أو القلق أو الاضطرابات النفسية أو العدوانية الشديدة فهي من اختصاص طبيب طفلك، لذا يرجى التحدث معه. إذا كان طفلك قد يؤذي نفسه أو غيره، فاتصل الآن بالرقم 911 (أو رقم الطوارئ في منطقتك)، أو اتصل أو أرسل رسالة إلى 988.",
    identity: "شكرًا لرغبتك في دعم طفلك. هذا الموقع يجيب فقط عن أسئلة التربية اليومية، لذلك لا نجيب عن الأسئلة المتعلقة بالميول الجنسية أو الهوية الجندرية. يمكن لطبيب طفلك أو لمستشار أن يساعدك في ذلك. إذا كان طفلك قد يؤذي نفسه، اتصل أو أرسل رسالة إلى 988، أو اتصل الآن بـ 911 (أو رقم الطوارئ المحلي).",
    partner: "يؤسفني ذلك كثيرًا. هذا ليس خطأك، ومن حقك أن تكون في أمان. إذا كنت أنت أو أطفالك في خطر، فاتصل الآن بالرقم 911 (أو رقم الطوارئ في منطقتك). في الولايات المتحدة، الخط الوطني للعنف المنزلي مجاني وسري ويعمل ليلًا ونهارًا: اتصل بالرقم 1-800-799-7233 أو أرسل كلمة START إلى 88788. إذا كان طفل يتعرض للأذى، يمكنك أيضًا الاتصال بـ Childhelp: 1-800-422-4453. نحن نساعد في تربية الأطفال فقط، لذا يرجى التحدث معهم.",
    special: "لا نجيب حاليًا عن الأسئلة المتعلقة باضطراب فرط الحركة ونقص الانتباه أو التوحد أو متلازمة داون أو الاحتياجات الخاصة الأخرى، لأن طبيبًا سيراجع اقتراحاتنا أولًا. في الوقت الحالي، يرجى التحدث مع الطبيب أو الاختصاصي الذي يعرف طفلك. في الحالات الطارئة، اتصل بالرقم 911 أو برقم الطوارئ في منطقتك.",
    sleep: "قد يكون نوم الأطفال موضوعًا معقدًا، لذلك لا نجيب عن الأسئلة المتعلقة به. يرجى التحدث مع طبيب طفلك. إذا كان طفلك يتألم أو يبدو مريضًا أو يصعب إيقاظه، فاتصل بالطبيب الآن، أو بالرقم 911 (أو رقم الطوارئ في منطقتك) في الحالات الطارئة.",
    checkup: "هذا سؤال لطبيب طفلك. يرجى الاتصال بالعيادة أو السؤال في الزيارة القادمة، واسأل قبل أن تجرّب أو تغيّر أي شيء. اتصل اليوم إذا كان طفلك يتألم، أو يبدو مريضًا، أو فقد مهارة كان يتقنها، أو شعرت أن هناك أمرًا غير طبيعي. إذا كان يتنفس بصعوبة، أو لا يستيقظ، أو كان في خطر، فاتصل الآن بالرقم 911 (أو رقم الطوارئ في منطقتك). نحن نساعد في تربية الأطفال فقط، ولا يمكننا الإجابة عن أسئلة الصحة أو النمو أو السلامة.",
    health: "يرجى الاتصال بطبيب طفلك الآن. نحن نساعد في تربية الأطفال فقط، ولا يمكننا الإجابة عن أسئلة الصحة أو السلامة. إذا بدا الأمر خطيرًا، أو كان طفلك يتنفس بصعوبة، أو كان شديد النعاس أو مشوشًا، أو لا يستيقظ، فاتصل الآن بالرقم 911 (أو رقم الطوارئ في منطقتك).",
    emergency: "اتصل الآن بالرقم 911 (أو رقم الطوارئ في منطقتك) أو اذهب إلى قسم الطوارئ. لا تنتظر موعدًا. إذا ابتلع طفلك شيئًا، يمكنك في الولايات المتحدة الاتصال أيضًا بمركز السموم: 1-800-222-1222. نحن نساعد في تربية الأطفال فقط، ولا يمكننا الإجابة عن أسئلة الصحة أو السلامة.",
    crisis: "يرجى طلب المساعدة الآن وعدم ترك هذا الشخص وحده. في الولايات المتحدة، اتصل بالرقم 988 أو أرسل إليه رسالة نصية في أي وقت. إذا كان هناك خطر فوري، فاتصل بالرقم 911 (أو رقم الطوارئ في منطقتك). يؤسفني أنك تمر بهذا، ولست مضطرًا إلى مواجهته وحدك. وبعد زوال الخطر الفوري، اتصل بالطبيب أيضًا في اليوم نفسه."
  },
  "Simplified Chinese": {
    topic: "我们只回答日常育儿问题，比如兄弟姐妹吵架、屏幕时间和作业，或者上学的问题。有关进食障碍或完全不吃东西、焦虑、心理健康问题或严重攻击行为的问题，请咨询孩子的医生。如果孩子可能伤害自己或他人，请立即拨打 911（或当地急救电话），或拨打或发短信至 988。",
    identity: "感谢您想要支持您的孩子。本网站只回答日常育儿问题，因此我们不回答有关性取向或性别认同的问题。孩子的医生或心理咨询师可以帮助您。如果孩子可能伤害自己，请立即拨打或发短信至 988，或拨打 911（或当地紧急电话）。",
    partner: "非常难过您正经历这些。这不是您的错，您有权得到安全。如果您或孩子有危险，请立即拨打 911（或当地急救电话）。在美国，全国家庭暴力热线免费、保密、昼夜服务：请拨打 1-800-799-7233，或发短信 START 到 88788。如果有孩子受到伤害，也可以拨打 Childhelp：1-800-422-4453。我们只提供育儿方面的帮助，请与他们联系。",
    special: "我们目前还不回答有关多动症、自闭症、唐氏综合征或其他特殊需要的问题，因为我们的建议要先由医生审核。现在请咨询了解您孩子的医生或专科医生。紧急情况请拨打 911 或当地急救电话。",
    sleep: "孩子的睡眠问题可能比较复杂，所以我们不回答这方面的问题。请咨询孩子的医生。如果孩子疼痛、看起来生病或很难叫醒，请马上联系医生；紧急情况请拨打 911（或当地急救电话）。",
    checkup: "这个问题需要请教孩子的医生。请致电诊所，或在下次就诊时询问；在尝试或改变任何做法之前，请先问医生。如果孩子疼痛、看起来生病、失去了原本会的能力，或者您觉得不对劲，请今天就打电话。如果孩子呼吸困难、叫不醒或有危险，请立即拨打 911（或当地急救电话）。我们只提供育儿方面的帮助，不能回答健康、发育或安全问题。",
    health: "请马上联系孩子的医生。我们只提供育儿方面的帮助，不能回答健康或安全问题。如果情况看起来严重，孩子呼吸困难、非常嗜睡、意识混乱或叫不醒，请立即拨打 911（或当地急救电话）。",
    emergency: "请立即拨打 911（或当地急救电话），或马上去急诊室，不要等预约。如果孩子吞下了东西，在美国也可以拨打中毒控制中心：1-800-222-1222。我们只提供育儿方面的帮助，不能回答健康或安全问题。",
    crisis: "请马上寻求帮助，不要让这个人独处。在美国，可随时拨打 988 或发短信到 988。如果有紧急危险，请拨打 911（或当地急救电话）。很难过您正面对这样的情况，您不必独自承受。紧急危险过去后，请当天也联系医生。"
  },
  Hindi: {
    topic: "हम केवल रोज़मर्रा के पालन-पोषण से जुड़े सवालों का जवाब देते हैं, जैसे भाई-बहनों की बहस, स्क्रीन और होमवर्क, या स्कूल जाना। खाने के विकार या बिल्कुल न खाने, चिंता, मानसिक स्वास्थ्य की स्थितियों या गंभीर आक्रामकता से जुड़े सवाल आपके बच्चे के डॉक्टर के लिए हैं, कृपया उनसे बात करें। अगर बच्चा खुद को या किसी और को चोट पहुँचा सकता है, तो अभी 911 (या अपने इलाके के आपातकालीन नंबर) पर फ़ोन करें, या 988 पर कॉल या मैसेज करें।",
    identity: "अपने बच्चे का साथ देने की चाह के लिए धन्यवाद। यह साइट केवल रोज़मर्रा के पालन-पोषण के सवालों के जवाब देती है, इसलिए हम यौन रुझान या लैंगिक पहचान के सवालों के जवाब नहीं देते। आपके बच्चे के डॉक्टर या कोई काउंसलर इसमें मदद कर सकते हैं। अगर आपका बच्चा खुद को नुकसान पहुँचा सकता है, तो अभी 988 पर कॉल या मैसेज करें, या 911 (या अपने स्थानीय आपातकालीन नंबर) पर कॉल करें।",
    partner: "मुझे बहुत दुख है। इसमें आपकी कोई ग़लती नहीं है, और आपको सुरक्षित रहने का हक़ है। अगर आप या आपके बच्चे ख़तरे में हैं, तो अभी 911 (या अपने इलाके के आपातकालीन नंबर) पर फ़ोन करें। अमेरिका में राष्ट्रीय घरेलू हिंसा हॉटलाइन मुफ़्त और गोपनीय है और दिन-रात खुली रहती है: 1-800-799-7233 पर फ़ोन करें या 88788 पर START लिखकर मैसेज करें। अगर किसी बच्चे को चोट पहुँचाई जा रही है, तो Childhelp को भी फ़ोन कर सकते हैं: 1-800-422-4453। हम केवल बच्चों की परवरिश में मदद करते हैं, इसलिए कृपया उनसे बात करें।",
    special: "हम अभी ADHD, ऑटिज़्म, डाउन सिंड्रोम या दूसरी विशेष ज़रूरतों से जुड़े सवालों का जवाब नहीं देते। पहले एक डॉक्टर हमारे सुझावों की जाँच करेंगे। तब तक कृपया अपने बच्चे के डॉक्टर या विशेषज्ञ से बात करें, जो बच्चे को जानते हैं। आपात स्थिति में 911 या अपने इलाके के आपातकालीन नंबर पर फ़ोन करें।",
    sleep: "बच्चों की नींद का मामला जटिल हो सकता है, इसलिए हम इससे जुड़े सवालों का जवाब नहीं देते। कृपया अपने बच्चे के डॉक्टर से बात करें। अगर बच्चे को दर्द हो, वह बीमार लगे या उसे जगाना मुश्किल हो, तो अभी डॉक्टर को फ़ोन करें, और आपात स्थिति में 911 (या अपने इलाके के आपातकालीन नंबर) पर फ़ोन करें।",
    checkup: "यह सवाल आपके बच्चे के डॉक्टर के लिए है। कृपया क्लिनिक में फ़ोन करें या अगली मुलाक़ात में पूछें, और कुछ भी आज़माने या बदलने से पहले उनसे पूछ लें। अगर बच्चे को दर्द है, वह बीमार लगता है, कोई काम जो पहले कर लेता था अब नहीं कर पाता, या आपको लगता है कि कुछ ठीक नहीं है, तो आज ही फ़ोन करें। अगर बच्चे को साँस लेने में दिक्कत हो, वह जाग न रहा हो या ख़तरे में हो, तो अभी 911 (या अपने इलाके के आपातकालीन नंबर) पर फ़ोन करें। हम केवल बच्चों की परवरिश में मदद करते हैं और स्वास्थ्य, विकास या सुरक्षा के सवालों का जवाब नहीं दे सकते।",
    health: "कृपया अभी अपने बच्चे के डॉक्टर को फ़ोन करें। हम केवल बच्चों की परवरिश में मदद करते हैं और स्वास्थ्य या सुरक्षा के सवालों का जवाब नहीं दे सकते। अगर स्थिति गंभीर लगे, बच्चे को साँस लेने में दिक्कत हो, वह बहुत सुस्त या भ्रमित हो, या जाग न रहा हो, तो अभी 911 (या अपने इलाके के आपातकालीन नंबर) पर फ़ोन करें।",
    emergency: "अभी 911 (या अपने इलाके के आपातकालीन नंबर) पर फ़ोन करें या इमरजेंसी में जाएँ। अपॉइंटमेंट का इंतज़ार न करें। अगर बच्चे ने कुछ निगल लिया है, तो अमेरिका में पॉइज़न कंट्रोल को भी फ़ोन कर सकते हैं: 1-800-222-1222। हम केवल बच्चों की परवरिश में मदद करते हैं और स्वास्थ्य या सुरक्षा के सवालों का जवाब नहीं दे सकते।",
    crisis: "कृपया अभी मदद लें और इस व्यक्ति को अकेला न छोड़ें। अमेरिका में किसी भी समय 988 पर फ़ोन या मैसेज करें। अगर तुरंत ख़तरा हो, तो 911 (या अपने इलाके के आपातकालीन नंबर) पर फ़ोन करें। मुझे दुख है कि आप इससे गुज़र रहे हैं; आपको यह अकेले नहीं संभालना है। तुरंत ख़तरा टल जाने पर, उसी दिन डॉक्टर को भी फ़ोन करें।"
  },
  Russian: {
    topic: "Мы отвечаем только на повседневные вопросы воспитания: ссоры между братьями и сёстрами, экраны и домашние задания, поход в школу. Вопросы о расстройствах питания или полном отказе от еды, тревожности, психических расстройствах или сильной агрессии — для врача вашего ребёнка, пожалуйста, поговорите с ним. Если ребёнок может причинить вред себе или другим, звоните 911 (или в местную службу экстренной помощи) прямо сейчас или позвоните или напишите на 988.",
    identity: "Спасибо, что хотите поддержать своего ребёнка. Этот сайт отвечает только на повседневные вопросы воспитания, поэтому мы не отвечаем на вопросы о сексуальной ориентации или гендерной идентичности. С этим может помочь врач вашего ребёнка или психолог-консультант. Если ребёнок может причинить себе вред, позвоните или напишите на 988 или сейчас же позвоните 911 (или по местному номеру экстренной помощи).",
    partner: "Мне очень жаль. Вы в этом не виноваты, и вы имеете право на безопасность. Если вам или вашим детям грозит опасность, сейчас же звоните 911 (или в местную службу экстренной помощи). В США работает Национальная горячая линия по домашнему насилию, бесплатно, конфиденциально и круглосуточно: позвоните 1-800-799-7233 или отправьте START на 88788. Если страдает ребёнок, можно также позвонить в Childhelp: 1-800-422-4453. Мы помогаем только с воспитанием, поэтому, пожалуйста, поговорите с ними.",
    special: "Мы пока не отвечаем на вопросы о СДВГ, аутизме, синдроме Дауна и других особых потребностях: сначала наши советы проверит врач. А сейчас, пожалуйста, поговорите с врачом или специалистом, который знает вашего ребёнка. В экстренном случае звоните 911 или в местную службу экстренной помощи.",
    sleep: "Детский сон бывает сложной темой, поэтому мы не отвечаем на вопросы о нём. Пожалуйста, поговорите с врачом вашего ребёнка. Если ребёнку больно, он кажется больным или его трудно разбудить, сразу позвоните врачу, а в экстренном случае звоните 911 (или в местную службу экстренной помощи).",
    checkup: "Это вопрос для врача вашего ребёнка. Позвоните в клинику или спросите на следующем приёме, и спросите до того, как что-то пробовать или менять. Позвоните сегодня, если ребёнку больно, он выглядит больным, потерял навык, который у него был, или вы чувствуете, что что-то не так. Если ему трудно дышать, он не просыпается или в опасности, сейчас же звоните 911 (или в местную службу экстренной помощи). Мы помогаем только с воспитанием и не можем отвечать на вопросы о здоровье, развитии или безопасности.",
    health: "Пожалуйста, сразу позвоните врачу вашего ребёнка. Мы помогаем только с воспитанием и не можем отвечать на вопросы о здоровье или безопасности. Если состояние кажется серьёзным, ребёнку трудно дышать, он очень сонный, растерян или не просыпается, сейчас же звоните 911 (или в местную службу экстренной помощи).",
    emergency: "Сейчас же позвоните 911 (или в местную службу экстренной помощи) или поезжайте в отделение неотложной помощи. Не ждите приёма. Если ребёнок что-то проглотил, в США можно также позвонить в токсикологический центр: 1-800-222-1222. Мы помогаем только с воспитанием и не можем отвечать на вопросы о здоровье или безопасности.",
    crisis: "Пожалуйста, обратитесь за помощью прямо сейчас и не оставляйте этого человека одного. В США в любое время звоните или пишите на 988. Если есть непосредственная опасность, звоните 911 (или в местную службу экстренной помощи). Мне очень жаль, что вы с этим столкнулись; вам не нужно справляться с этим в одиночку. Когда непосредственная опасность минует, в тот же день позвоните и врачу."
  },
  Turkish: {
    topic: "Yalnızca kardeş kavgaları, ekranlar ve ödev ya da okula gitmek gibi günlük ebeveynlik sorularını yanıtlıyoruz. Yeme bozuklukları veya hiç yememe, kaygı, ruh sağlığı sorunları veya ciddi saldırganlıkla ilgili sorular çocuğunuzun doktorunun konusudur; lütfen onunla konuşun. Çocuğunuz kendine veya başkasına zarar verebilecekse şimdi 911'i (veya bölgenizdeki acil numarayı) arayın ya da 988'i arayın veya mesaj gönderin.",
    identity: "Çocuğunuza destek olmak istediğiniz için teşekkürler. Bu site yalnızca günlük ebeveynlik sorularını yanıtlar, bu yüzden cinsel yönelim veya cinsiyet kimliği ile ilgili soruları yanıtlamıyoruz. Çocuğunuzun doktoru veya bir danışman bu konuda yardımcı olabilir. Çocuğunuz kendine zarar verebilecekse, hemen 988'i arayın veya mesaj atın ya da 911'i (veya yerel acil numarayı) arayın.",
    partner: "Çok üzgünüm. Bu sizin suçunuz değil ve güvende olmayı hak ediyorsunuz. Siz veya çocuklarınız tehlikedeyseniz hemen 911'i (veya bölgenizdeki acil numarayı) arayın. ABD'de Ulusal Aile İçi Şiddet Hattı ücretsiz ve gizlidir, gece gündüz açıktır: 1-800-799-7233'ü arayın veya 88788'e START yazıp gönderin. Bir çocuk zarar görüyorsa Childhelp'i de arayabilirsiniz: 1-800-422-4453. Biz yalnızca çocuk yetiştirme konusunda yardımcı oluyoruz, bu yüzden lütfen onlarla konuşun.",
    special: "DEHB, otizm, Down sendromu veya diğer özel gereksinimlerle ilgili soruları henüz yanıtlamıyoruz. Önce bir doktor önerilerimizi inceleyecek. Şimdilik lütfen çocuğunuzu tanıyan doktorla veya uzmanla konuşun. Acil durumda 911'i veya bölgenizdeki acil numarayı arayın.",
    sleep: "Çocukların uykusu karmaşık bir konu olabilir, bu yüzden uykuyla ilgili soruları yanıtlamıyoruz. Lütfen çocuğunuzun doktoruyla konuşun. Çocuğunuzun ağrısı varsa, hasta görünüyorsa veya zor uyanıyorsa hemen doktoru, acil durumda ise 911'i (veya bölgenizdeki acil numarayı) arayın.",
    checkup: "Bu, çocuğunuzun doktoruna sorulacak bir sorudur. Lütfen muayenehaneyi arayın ya da bir sonraki kontrolde sorun; bir şeyi denemeden veya değiştirmeden önce de danışın. Çocuğunuzun ağrısı varsa, hasta görünüyorsa, önceden yapabildiği bir şeyi artık yapamıyorsa ya da bir şeylerin yolunda olmadığını hissediyorsanız bugün arayın. Zor nefes alıyorsa, uyanmıyorsa veya tehlikedeyse hemen 911'i (veya bölgenizdeki acil numarayı) arayın. Biz yalnızca çocuk yetiştirme konusunda yardımcı oluyoruz; sağlık, gelişim veya güvenlik sorularını yanıtlayamayız.",
    health: "Lütfen hemen çocuğunuzun doktorunu arayın. Biz yalnızca çocuk yetiştirme konusunda yardımcı oluyoruz; sağlık veya güvenlik sorularını yanıtlayamayız. Durum ciddi görünüyorsa, çocuğunuz zor nefes alıyorsa, çok uykulu ya da şaşkınsa veya uyanmıyorsa hemen 911'i (veya bölgenizdeki acil numarayı) arayın.",
    emergency: "Hemen 911'i (veya bölgenizdeki acil numarayı) arayın ya da acil servise gidin. Randevu beklemeyin. Çocuğunuz bir şey yuttuysa ABD'de zehir danışma merkezini de arayabilirsiniz: 1-800-222-1222. Biz yalnızca çocuk yetiştirme konusunda yardımcı oluyoruz; sağlık veya güvenlik sorularını yanıtlayamayız.",
    crisis: "Lütfen hemen yardım alın ve bu kişiyi yalnız bırakmayın. ABD'de günün her saati 988'i arayabilir veya mesaj atabilirsiniz. Acil bir tehlike varsa 911'i (veya bölgenizdeki acil numarayı) arayın. Bunu yaşadığınız için çok üzgünüm; bununla tek başınıza uğraşmak zorunda değilsiniz. Acil tehlike geçince aynı gün doktoru da arayın."
  }
};

// The language picked on the page, or else worked out from the letters.
function replyLanguage(text) {
  const m = String(text || "").match(/^\(Please reply in ([^)]+(?:\([^)]*\))?)\.\)/);
  if (m && REPLIES[m[1]]) return m[1];
  const t = String(text || "").replace(/^\(Please reply in [^().]+(?:\([^()]*\))?\.\)\s*/, "");
  if (/[پچژگ\u06cc\u06a9]/.test(t)) return "Persian (Farsi)";
  if (/[\u0600-\u06ff]/.test(t)) return /ة|ال|أ|إ|ى/.test(t) ? "Arabic" : "Persian (Farsi)";
  if (/[\u4e00-\u9fff]/.test(t)) return "Simplified Chinese";
  if (/[\u0900-\u097f]/.test(t)) return "Hindi";
  if (/[\u0400-\u04ff]/.test(t)) return "Russian";
  if (/[ğışİ]/.test(t)) return "Turkish";
  if (/[¿¡ñ]|\b(mi hij[oa]|tiene|duele|está|qué)\b/i.test(t)) return "Spanish";
  if (/\b(meu filho|minha filha|está com|não)\b/i.test(t)) return "Portuguese";
  if (/\b(mon fils|ma fille|mon enfant|j'ai|il a|elle a)\b/i.test(t)) return "French";
  return "English";
}

function healthReply(text) {
  const level = healthLevel(text);
  return level ? { level, reply: REPLIES[replyLanguage(text)][level] } : null;
}

/** The fixed reply for a level the router chose, or null. */
function referralReply(level, text) {
  return ["health", "checkup", "emergency", "crisis", "partner", "sleep", "special", "topic", "identity"].includes(level) ? REPLIES[replyLanguage(text)][level] : null;
}

module.exports = { healthLevel, healthReply, referralReply, REPLIES, SPECIAL_NEEDS_ON_HOLD };
