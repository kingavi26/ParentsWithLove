// Evidence layer for the chatbot (Dec 2026 upgrade).
//
// Three jobs, all deterministic (no AI involved), so they can be tested and
// can never invent anything:
//
// 1. REGISTRY: the only references the chatbot may ever show live in
//    evidence-registry.json. Each was opened and checked by hand (title,
//    publisher, date, link, what it says). The AI never writes a citation;
//    it can't add to this list.
// 2. "WHERE DID THIS COME FROM?": when a parent asks for the source of an
//    answer, buildSourcesReply() answers from the registry entries that were
//    shown with that answer: exact title, publisher, date, link, what the
//    source says, and a plain statement of which part is research and which
//    part is the AI's own practical suggestion.
// 3. CITATION GUARD: checkReply() finds links, author-year citations and
//    "a study found..." claims in an AI-written reply (the reply is meant to
//    contain none; verified references are attached separately), plus
//    promises of guaranteed results. reply-engine.js regenerates once when
//    it finds any, and strips what's left as a last resort.

const REGISTRY = require("./evidence-registry.json").entries;

function entry(id) {
  return Object.prototype.hasOwnProperty.call(REGISTRY, id) ? REGISTRY[id] : null;
}

function allIds() {
  return Object.keys(REGISTRY);
}

// Picks which registry entries to show with an answer. Same deterministic
// approach as before (from the router's own topic labels, never the raw
// parent text, so a parent can't steer what gets cited), now with the
// topic words of the reply itself as a relevance check: a reference is
// only shown if its topic is really what the answer talked about.
const MAX_STUDIES = 3;
// "Can my 8-year-old watch this show?" (Shahrokh, 27 Dec 2026): a show, movie,
// game or app together with a question about whether it fits the child.
const MEDIA_THING = "(?:(?:tv )?shows?|movies?|films?|cartoons?|series|anime|episodes?|youtube(?:r|rs)?|(?:video ?)?games?|apps?|roblox|fortnite|minecraft)";
const FITS = "(?:ok|okay|appropriate|suitable|allowed|right for|good for|bad for|safe for|too (?:scary|violent|old|grown|mature)|let (?:him|her|them|my)|wants? to (?:watch|see|play|download)|should (?:he|she|they|i let)|what age|how old)";
const SHOW_CHOICE = new RegExp(`\\b${FITS}\\b[^.!]{0,70}\\b${MEDIA_THING}\\b|\\b${MEDIA_THING}\\b[^.!]{0,70}\\b${FITS}\\b|\\bwants? to watch\\b|\\b(?:can|should|let) (?:he|she|they|him|her|them|my [^.?!]{1,30}) watch\\b|show[_ ]suitability`, "i");
const HEAD_INJURY = /concussion|head injur(y|ies)|(hit|hits|bumped|banged|hurt) (his|her|their) head|(fell|landed) on (his|her|their) head/i;
const PARENT_LOW = /feel(ing)? nothing (for|when i (hold|look at)|toward)|postpartum|post-partum/i;
const PARENTS_FIGHT = /(husband|wife|partner|spouse|we|his (dad|father)|her (dad|father))[^.?!]{0,50}\b(scream(ed|ing)?|yell(ed|ing)?|fight(s|ing)?|fought|argu(e|ed|ing))\b[^.?!]{0,30}(each other|in front of|with me)/i;
// Two children of the family in conflict, however it's worded: "my 4-year-old
// and 9-year-old fight", "my son and daughter argue", "my kids hit each other".
const CHILD = "(?:\\d{1,2}[- ]?(?:year|yr|month)s?[- ]?olds?|sons?|daughters?|kids?|children|boys?|girls?|twins?|brothers?|sisters?|siblings?|toddler|baby|teen(?:ager)?)";
const FIGHT = "(?:fight(?:s|ing)?|fought|argu(?:e|es|ing)|bicker(?:s|ing)?|quarrel\\w*|hit(?:s|ting)?|jealous|compet\\w*|tak(?:e|es|ing) sides)";
const SIBLING_FIGHT = new RegExp(
  `\\b${CHILD}\\b[^.?!]{0,25}\\b(?:and|with)\\b[^.?!]{0,25}\\b${CHILD}\\b[^.?!]{0,50}\\b${FIGHT}\\b|` +
  `\\b${CHILD}\\b[^.?!]{0,30}\\b${FIGHT}\\b[^.?!]{0,30}\\b(?:with|each other|(?:his|her|their|my|the) (?:little |big |older |younger |baby )*(?:brother|sister|sibling|twin|\\d{1,2}[- ]?year))|` +
  `\\b(?:kids|children|sons|daughters|boys|girls|twins|siblings)\\b[^.?!]{0,30}\\b${FIGHT}\\b|` +
  // "I have three kids, ages 12, 8 and 5. They fight every day..." (Dec 30:
  // the sentence break hid the fight and only screen-time pages showed).
  `\\b(?:two|three|four|five|[2-9]|my|our) (?:kids|children|boys|girls|sons|daughters)\\b[^?!]{0,90}\\b(?:they|both|all of them|the kids)\\b[^.?!]{0,15}\\b${FIGHT}\\b|` +
  `\\btattl(?:e|es|ing|er)\\b|\\bboss(?:es|ing)? (?:around )?(?:the|his|her|their) (?:younger|little|older|big)|\\bwho (?:sits|gets|goes) (?:in the )?(?:front|first)\\b|` +
  // "...goes into his 4-year-old sister's room and takes her things"
  `\\b(?:his|her|their) (?:\\d{1,2}[- ]?year[- ]?old |little |big |older |younger |baby )*(?:sister|brother|sibling)'?s (?:room|things|toys|stuff|space)\\b`, "i");
// Where or over what it happens, not what the question is about, once another
// topic matches too: a fight over the TV is about the fight.
const SCREEN_IDS = new Set(["media", "techtips", "digitalthrive", "firstphone", "socialmediamh", "socialdesign"]);
const SCREEN_IS_TOPIC = /screen ?time|until \d|(on|glued to) (his|her|their|the) (phone|tablet|ipad|screen)|addict|too much|how (much|long|many hours)|all day|hours (a|on)|(limit|take|taking|turn|turning) (away |off )?(the |his |her |their )?(screen|tv|tablet|ipad|phone|video|game)|(wants?|get|first|own) (a |an |his |her )?(phone|instagram|tiktok|account)|social media|online/i;

const STUDY_RULES = [
  [/(?<!\b(husband|wife|partner|spouse|boyfriend|girlfriend|ex|father|stepdad|he|she|man)\b( (always|often|sometimes|just|also|has|even))? )\b(hits?|hitting|kick(s|ed|ing)?|bit(e|es|ing)|slaps?|punch(es|ed|ing)?|scratch(es|ed|ing)?|throws? (things|toys) at) (at )?(me|us|mom|mommy|dad|daddy)\b/i, ["aggression", "loveways", "positivediscipline"]],
  [/show[_ ]suitability[^.?!]{0,60}\b(toddler|baby|[1-5][- ]?year|preschool)|\b(toddler|preschool\w*|[3-5][- ]?year)[^.?!]{0,60}\b(cartoons?|violent show)\b/i, ["tvratings", "mediadiet", "fastcartoon"]],
  [SHOW_CHOICE, ["commonsense", "tvratings", "mediadiet"]],
  [/\blov(e|es|ed) [^.?!]{0,30}(brother|sister|sibling|baby|twin) (so much |a lot |way )?(more|better|most)\b|\blov(e|es|ed) (him|her|them) more than me|favou?rite (child|kid|son|daughter|one)\b|play(ing)? favou?rites/i, ["fairnessstudy", "siblingsbook", "loveways"]],
  [/\b(steal(s|ing)?|stole|stolen|shoplift\w*|took (money|something|candy|a toy) from|tak(es|ing) (money|things) from)\b(?![^.?!]{0,20}(show|spotlight|attention))/i, ["stealing", "positivediscipline"]],
  [/(solve|sort out|work out|settle)[^.?!]{0,25}(fights?|arguments?|problems?|conflicts?)[^.?!]{0,25}(themselves|on their own|together|without me)|(solve|settle) their own (fights?|arguments?|problems?)|always the (referee|judge)/i, ["siblingthesis", "siblingmediation", "siblings"]],
  // Parents playing with their children (Shahrokh, 27 Dec 2026).
  [/\b(work|working|works)\b[^.?!]{0,40}\b(long hours|all day|a lot|too much|late|nights|two jobs|full[- ]time)\b|\b(little|no|not enough|not much|so little) time\b[^.?!]{0,20}\b(i have|we have|to play|together|(with|for) (my|our|him|her|them|the kids))\b|\bspend (more |enough )?time with (my|him|her|them)\b/i, ["parenttime", "playtrial", "loveways"]],
  [/\b(husband|dad|daddy|father)\b[^.?!]{0,40}\bplays?(ing)?\b[^.?!]{0,20}\b(with|kids|children|him|her|son|daughter)\b/i, ["fatherplay", "fathers", "playtrial"]],
  [/\bboard ?games?\b|card games?|family game|games? (can|to|should) (i|we|play)|what (games?|can i|can we|should we) [^.?!]{0,15}\bplay/i, ["boardgames", "guidedplay", "powerofplay"]],
  [/\b(which|what|best|buy|good|too many|educational|electronic) (\w+ )?toys?\b/i, ["simpletoys", "guidedplay", "powerofplay"]],
  [/\bplay(s|ing)? (with|together with) (my|our|the|his|her|their|him|them)( own)? ?(\d+[- ]?(year|month)s?[- ]?old|baby|toddler|kids?|child(ren)?|son|daughter|boy|girl)?\b(?![^.?!]{0,20}\b(food|hair|phone|fire|knife|brother|sister|privates?)\b)|\bplay with me\b|wants me to play|\bplay(ing)? together\b|don'?t (like|enjoy) playing|hate playing with|play (by|on) (himself|herself|themselves|their own|his own|her own|alone)/i, ["playtrial", "guidedplay", "playfeelings"]],
  // Learning, hobbies and chess (Shahrokh, 27 Dec 2026).
  [/\bchess\b[^.?!]{0,60}\b(smart\w*|iq|grades?|school|maths?|brain)\b|\b(smart\w*|iq|grades?|maths?|brain)\b[^.?!]{0,60}\bchess\b/i, ["chessschools", "chessjoy"]],
  [/\bchess\b[^.?!]{0,60}\b(los(e|es|ing)|lost|quits?|quit|gives? up|cr(y|ies)|angry|mad)\b|\b(los(e|es|ing)|lost|quits?|gives? up|cr(y|ies)|angry|mad)\b[^.?!]{0,60}\bchess\b/i, ["chessjoy", "gottman", "hobbypassion"]],
  [/\bchess\b/i, ["chessjoy", "chessschools", "hobbypassion"]],
  [/(practi[cs]e|lessons?|play(ing)?|quit(s|ting)?|learn(s|ing)?) (the |his |her |their )?(piano|violin|guitar|music|instrument|drums?|swimming|soccer|tennis|ballet|dance|karate|coding|drawing)\b|\b(piano|violin|guitar|music|swimming|soccer|tennis|ballet|dance|karate|coding|drawing) (practi[cs]e|lessons?|class(es)?)\b|\b(hobby|hobbies)\b/i, ["hobbypassion", "sportparents", "motivationmeta"]],
  [/(encourag\w*|motivat\w*|get|help|inspir\w*|teach)[^.?!]{0,40}\b(to learn|learning|love (of )?learning|want to learn|interested in (learning|new things))\b|\b(make|making|makes) learning (more )?fun|love (of|for) learning|(doesn'?t|won'?t|not) (want|like|care about|interested in)[^.?!]{0,15}\blearn/i, ["motivationmeta", "curiositystudy", "rewardstudies"]],
  [/\bcurious|curiosity|asks? (too many|so many|a lot of|endless) questions|asks why all/i, ["curiositystudy", "talkturns"]],
  // Health and danger first (27 Dec 2026): these must never be hidden by a
  // parenting page. See ONLY_THESE in idsForText.
  [HEAD_INJURY, ["concussion"]],
  [PARENT_LOW, ["postpartum"]],
  [/button batter|swallow(ed|s)?[^.?!]{0,30}(batter|magnet|coin|pill|medicine|bleach|detergent)/i, ["poison", "choking"]],
  // Crying or fear at night: the pages about going to the child come first.
  [/\b(baby|infant|toddler|\d+[- ]?months?[- ]?old|(one|two|[12])[- ]?years?[- ]?old)\b[^.?!]{0,60}\b(cry|cries|crying|scream\w*|wakes?|waking)\b|\b(cry|cries|crying|scream\w*)\b[^.?!]{0,40}\b(when i (leave|put)|for me at night)/i, ["sleepseparation"], /\b(night|bed ?time|bed|crib|sleep(?!over)\w*|nap)\b/i],
  [/\b(cry|cries|crying|scream\w*|scared|afraid|fears?|bad dreams?|nightmares?)\b[^.?!]{0,60}\b(night|bed ?time|bed|dark|sleep(?!over)\w*)\b|\b(night|bed ?time|bed|sleep(?!over)\w*)\b[^.?!]{0,60}\b(cry|cries|crying|scream\w*|scared|afraid|bad dreams?)\b/i, ["nightmares", "lovey", "anxiety"]],
  [/better off without (me|him|her|them)/i, ["crisis988", "suicideprev"]],
  [/(feels?|is|burning|thermometer)[^.?!]{0,30}\b(hot|10[0-5](\.\d)?)\b(?! (dog|chocolate|water|food|weather|outside))/i, ["fever"]],
  // Specific topics first, so they come before broad ones (max 3 shown).
  // Strong studies (universities, meta-analyses; Shahrokh, 26 Dec 2026).
  [/unconditional|no matter what|love (without|with no) (any )?conditions|love (him|her|them) (even when|whatever)/i, ["loverogers", "loveconditionsmeta", "lovebuffer"]],
  [/\b(bad|low|poor|failing|failed|terrible) (his |her |a |an |the )?(grades?|test|tests|exam|exams|report card|marks?)\b|\b(got|gets|getting) (an? )?(F|D|C)s?\b|fail(ed|s|ing)? (math|school|the class|a class)/i, ["lovebuffer", "dweck", "homeworkhelp"]],
  [/love (is |was )?(conditional|earned)|conditional love|(earn|deserve)s? (my|our|your|his|her|their|the) (parents'? )?love|(won't|will not|don't|stop|stopped) lov(e|ing) (you|him|her|them)\b[^.?!]{0,30}\b(if|when|unless|until)|silent treatment|(withdraw|withhold|take away)\w* (my |our )?(love|affection|hugs)|unconditional/i, ["loveconditions", "loveconditionsmeta", "loveways"]],
  [/(my (husband|wife|partner|ex)|his (dad|father)|her (dad|father)|grand(ma|pa|parents?|mother|father)|my (mom|mother|dad|father)|(mother|father)-in-law)( and i)?\b[^.?!]{0,50}\b(disagree\w*|too (strict|soft|lenient)|undermin\w*|different rules|lets (him|her|them)|says yes|not on the same page|spoils?)\b|good cop/i, ["teamparents", "parentingstyles"]],
  [/\b(grateful|gratitude|thankful|ungrateful|entitled|spoiled|never says? thank)/i, ["gratitudestudy", "kindnessstudy"]],
  [/burn(ed|t)? ?-?out|(completely|so) (worn out|drained)|can'?t (do this|take it|cope) any ?more|worn out/i, ["burnoutstudy", "overwhelmed", "calmparents"]],
  [/self-?control|can'?t wait\b|impulsive|impulse|wait (his|her|their) turn|patien(t|ce) (for|with) (his|her) turn|grabs everything/i, ["selfcontrol", "positivediscipline"]],
  [/(cry|crying|cried|upset|sad|stressed) in front of (my|the|him|her|them)|hide (my|our) (feelings|stress|tears|sadness)|show (my|our) (feelings|emotions)/i, ["honestfeelings", "naming"]],
  [/(in|into|time in|love) nature\b|\b(outdoors?|go outside|play outside|park every day|fresh air)\b/i, ["naturetime", "activity"]],
  [/(do|doing) (well|better|badly|poorly) (at|in) school|(interested in|cares? about|motivat\w* (for|about)) school|\b(bad|poor|low|failing) (grades?|marks?|report card)|parent-?teacher/i, ["schoolinterest", "homeworkhelp"]],
  [/(difficult|sensitive|intense|spirited|strong-?willed) (child|kid|boy|girl|son|daughter|toddler)|feels everything|overreacts/i, ["temperament", "sensitivekids", "difficultchild"]],
  [/\bmaths?\b(?! homework)|learn (to count|numbers)|counting (games?|skills)/i, ["mathtalk", "guidedplay"]],
  [/parenting books?|(books?|read) (about|on) (parenting|raising)|(good|perfect|bad|better) (parent|mom|mother|dad|father)\b|what matters most|(turn|turns) out (well|ok|okay|right)|parenting (mistakes|wrong)/i, ["parentingmatters", "gardenerbook", "kohnbook"]],
  [/compar(e|es|ing) (my |our |the )?(\w+ )?(to |with )?(his |her |their )?(brother|sister|sibling|kids|children|each other|them|him|her)|why can'?t you be (more )?like|the (smart|good|bad|difficult) one\b/i, ["siblingsbook", "fairnessstudy"]],
  [/(get|getting|make) (my|our|the) (\w+ )?(kids?|child|children|son|daughter|toddler)s?( \w+)? to listen|(repeat|repeating) myself|\bnag(ging)?\b|ignores? me|lectur(e|ing)/i, ["howtotalk", "disobedient", "whatworks"]],
  [/(guilty|ashamed|judged|hard|struggl\w*|can'?t (keep|stick))[^.?!]{0,50}\b(screens?|screen ?time|tablet|ipad)\b|\b(screens?|screen ?time|tablet|ipad)\b[^.?!]{0,50}(guilty|ashamed|judged|rules?|limits?)|\b(rules?|limits?) (on|for|about|around) [^.?!]{0,20}\b(screens?|screen ?time|tablet|ipad)\b/i, ["screenthesis", "media", "screenend"]],
  [/(worr\w*|stress\w*|scared)[^.?!]{0,50}\b(eat|eats|eating|food)\b|(brib\w*|dessert|reward)[^.?!]{0,40}\b(eat|eats|eating|food|vegetables?|dinner)\b|\b(eat|vegetables?|dinner)\b[^.?!]{0,40}(brib\w*|dessert|reward)/i, ["worriedfeeding", "finishsoup", "picky"]],
  [/\b(i|we|husband|wife|dad|mom)\b[^.?!]{0,20}(don'?t|doesn'?t|never) (eat|like) (healthy|vegetables?|salad|fruit)|(eat|eating) (healthy|healthier)|healthy eating|copies (how|what) (i|we) eat/i, ["eatingthesis", "mealsstudy", "picky"]],
  // A teen and a phone: the phone comes before the anger (26 Dec 2026).
  [/(teen\w*|\b1[0-7][- ]?year)[^.?!]{0,80}\b(phones?|screens?|social media|tiktok|instagram|gaming|video ?games?)\b|\b(phones?|screens?|social media|tiktok|instagram)\b[^.?!]{0,60}(teen\w*|\b1[0-7][- ]?year)/i, ["media", "mediarules", "teendisclosure"]],
  [/\bi hate you\b|\bhates? me\b|you'?re (the worst|mean)|says (mean|hurtful) things/i, ["gottman", "emotioncoachtrial", "lovesecurity"]],
  [/say(ing)? sorry|apologi[sz]e|\bi (yelled|shouted|screamed|snapped|lost (it|my temper))|felt? (awful|terrible|guilty) (about|for|after)/i, ["apologystudy", "loveways", "overwhelmed"]],
  [/favou?rite|love (her|his) (brother|sister) more|(not|isn'?t|unfair|it'?s not) fair|treat (them|the kids|my kids|each) (the same|differently|equally)|more attention (to|than)/i, ["fairnessstudy", "siblings"]],
  [/new (baby|sibling)|baby (brother|sister)|(jealous|upset) [^.?!]{0,20}\bbaby\b/i, ["newbaby", "newsibling"]],
  [/(his|her|their|my (son|daughter|child|kids?)'?s?) (mom|mother|dad|father|parent)[^.?!]{0,15}\b(died|passed away|is dying|death)\b|\bmy (husband|wife|partner)[^.?!]{0,15}\b(died|passed away|death)\b/i, ["grief", "griefparenting"]],
  [/\b(kind|kinder|kindness|empathy|caring|generous|help others|considerate|selfish)\b(?! of)/i, ["kindnessstudy", "preschoolsocial"]],
  [/\bshy\b|shyness|slow to warm|won'?t (join|talk to) (in|other|the other)/i, ["shyness", "shystudy", "shyhelp"]],
  [/(lose|losing|lost|no|out of) (my |all |any )?patience|(so|too|always) (tired|exhausted|stressed)|(i'?m|i am|feel) (overwhelmed|exhausted|burn(ed|t) out|stressed)|stay(ing)? calm/i, ["overwhelmed", "calmparents", "stresstimes"]],
  [/\b([1-5]|one|two|three|four|five|1[89]|2[0-9]|3[0-6])[- ]?(year|month)s?[- ]?old[^.?!]{0,60}\btantrums?\b|\btantrums?\b[^.?!]{0,40}\b(toddler|how long|every day|daily|normal)|toddler[^.?!]{0,40}\btantrums?\b/i, ["tantrum", "tantrumtime", "naming"]],
  [/(teen\w*|\b1[2-7][- ]?year)[^.?!]{0,60}\b(friends?|friendships?)\b/i, ["hsfriends", "friendsstudy", "friendsupport"]],
  [/\bprais(e|ing)\b/i, ["dweck", "praisetoddlers", "inflatedpraise"]],
  [/\broutines?\b|mornings?[^.?!]{0,30}\b(chaos|hard|rush\w*|late|fight|battle|stress\w*|disaster)|(get(ting)?|be) ready (for|in|on)|daily schedule/i, ["routinestudy", "buildingblocks"]],
  [/step ?-?(parent|mom|mother|dad|father|son|daughter|child|kids?|family)|blended family/i, ["stepfamily", "stepstudy"]],
  [/\b(we|just|recently) (just )?moved\b|\bmoving (to|house|home|away)|new (city|town|neighbou?rhood|country)/i, ["stress", "routinestudy"]],
  [/(yell|shout|scream)\w* at (my|our) (teen\w*|1[0-9][- ]?year)|\b1[1-7][- ]?year[- ]?old[^.?!]{0,60}\b(i|we) (keep |always )?(yell|shout|scream)/i, ["yellteens", "overwhelmed"]],
  [/(teen\w*|1[1-7][- ]?year[- ]?old)[^.?!]{0,60}\b(won'?t|doesn'?t|never|stopped|refuses to) (talk|tell|open up|share|speak)/i, ["teendisclosure", "teenpositive"]],
  [/\b(prize|bribe|reward|pay(ing)?|money) [^.?!]{0,30}\b(for|to) (good |reading|grades?|homework|chores|behav)|sticker chart|reward chart|\brewards?\b|\bbrib(e|es|ing)\b/i, ["abct", "rewardstudies"]],
  [/(doesn'?t|won'?t|never|refuses? to|not) (listen|follow|obey|cooperate)|misbehav|defian|disobe|difficult behaviou?r|\bconsequences?\b/i, ["disobedient", "whatworks", "positivediscipline"]],
  [/(big|strong|his|her|their) (feelings?|emotions?)|name (the|his|her) feeling|emotional(ly)? (regulat|outburst)/i, ["gottman", "emotioncoachtrial"]],
  [/\bhomework\b/i, ["homeworkhelp", "buildingblocks"]],
  [/\bchores?\b|help(s|ing)? (around|in) the house|clean(s|ing)? (up )?(his|her|their) (room|toys|mess)|(pick|put|tid(y|ies))(s|ing|ed)? (up |away )?(his|her|their|the) toys|clean ?up time|\btid(y|ies|ying) up\b/i, ["buildingblocks", "choresstudy"]],
  [/family (meal|dinner)s?|eat(ing)? (dinner |meals )?together|at the dinner table/i, ["mealsstudy", "picky"]],
  [/bilingual|two languages|second language|multiple languages|more than one language|mix(es|ing)? (the |both |two )?languages/i, ["bilingualscience", "serve"]],
  [/(always|all day|glued|addict\w*|obsess\w*|too much|hours)[^.?!]{0,40}\b(screens?|tablet|ipad|video ?games?|gaming|youtube)\b|\b(screens?|tablet|ipad|video ?games?|gaming)\b[^.?!]{0,40}\b(all day|addict\w*|obsess\w*|too much|hours)/i, ["media", "screencircle", "techtips"]],
  [/learn(ing|s)? (through|by) play|play[- ]based|how (do|should|can) i play with|teach\w* [^.?!]{0,30}\b(numbers|count|math|letters|shapes)/i, ["guidedplay", "serve"]],
  [/spank|smack|slap|physical(ly)? punish|\b(i|we|should i|can i) (hit|beat) (my|our|him|her|them)\b|hitting (my|our) (child|kids?|son|daughter)/i, ["spankmeta", "positivediscipline"]],
  [/(tak(e|es|ing)|turn(s|ing)?|get(ting)?|giv(e|es|ing)|put(ting)?|stop(s|ping)?|end(s|ing)?|shut(ting)?)\b[^.?!]{0,30}\b(tablet|ipad|screens?|screen ?time|tv|phone|cartoons?|video ?games?)\b/i, ["screenend", "screentantrum"]],
  [/\b(i|i'm|i am|we|we're|we are|my (husband|wife|partner)|(his|her) (dad|father|mom|mother)|parents?)\b[^.?!]{0,25}\b(on|check\w*|look\w* at|using?|use|scroll\w* on|stare\w* at) (my|our|their|his|her) (own )?phones?/i, ["parentphones"]],
  [/(screen|tv|tablet|ipad|cartoon|video)[^.?!]{0,60}\b(language|speech|vocabulary|words|learn)|educational (show|program|app|video|tv)|watch(ing)? (tv |shows |videos )?(together|with (him|her|them|my))/i, ["screenlanguage", "media"]],
  [/\b(father|dad|daddy|husband)('s)?\b[^.?!]{0,40}\b(involve\w*|role|important|distant|absent|not around|never (plays|helps)|doesn't (play|help)|works all|spends? (no |little )?time)/i, ["fathers", "loveways"]],
  [/vocabulary|language development|(help|teach)\w* [^.?!]{0,25}\b(learn to talk|talk more|new words)|talk(ing)? (to|with) (my|our|a) (baby|toddler|newborn)\b(?! about)/i, ["talkturns", "serve"]],
  [/what should (a|my) [^.?!]{0,25}\b(be able to|know|do)\b|(is|what is|what\'s) (it )?(normal|typical) (for|at) (a|my)? ?\w*[- ]?(month|year)|stages? of (growth|development)|how (do|does) (children|kids) (develop|grow)/i, ["actearly", "responsivecare"]],
  [/first (three|3|few) years|early (years|childhood)|brain development|(help|support)\w* (my|our) (baby|toddler|infant)[^.?!]{0,25}\b(develop|learn|grow)|how (do|does) (children|kids|babies|toddlers) (develop|learn|grow)/i, ["responsivecare", "heckman", "serve"]],
  [/micro-?manag|helicopter|over-?protect|too controlling|control(ling)? (everything|every)|(give|giving|offer|let)\w* [^.?!]{0,20}\b(choices?|decide|choose|a say)\b|do(es|ing)? everything for (him|her|them|my)/i, ["autonomymeta", "overparenting", "loveandchoice"]],
  [/too strict|too soft|\bstrict(er)?\b|\bharsh|yell(ing)? at (my|our|him|her|them)|parenting style|too (lenient|permissive)|guilt[- ]?trip|\bsham(e|ing)\b/i, ["parentingstyles", "positivediscipline"]],
  [/picky|(won'?t|doesn'?t|refuse[sd]?( to)?|not) (want to )?eat\b|only eats?|vegetables?|broccoli|new foods?|(clean|finish) (his|her|their|the) (plate|food|dinner)|force\w* [^.?!]{0,15}\beat\b/i, ["picky", "finishsoup", "repeatedtaste"]],
  // Love and feeling safe with a parent (Shahrokh, 26 Dec 2026).
  [/why (is|does|do) [^.?!]{0,30}\blove\b[^.?!]{0,20}(important|matter|need)|\blove matters?\b|how (does|will|can) (a parent's |parents'? |my |our )?love (affect|help|shape)/i, ["lovewarmth", "loverights", "lovelasting"]],
  [/(don'?t|doesn'?t|do not|didn'?t|not|never|nobody|no one) (really |even )?loves? (me|him|her|them|us)\b|(tell|telling|told|remind)\w* [^.?!]{0,25}\b(i|we) love (him|her|them)\b|(show|express)(ing)? love|parent(s'|'s|al) (love|warmth)|(feels?|feeling|felt) (un)?loved|\bunloved\b|(show|express|prove|give)\w* [^.?!]{0,25}\b(love|affection)\b|know(s)? (that )?(i|we) love|how much (i|we) love|say(ing)? ["“']?i love you|\baffection(ate)?\b|\b(hugs?|cuddl\w*)\b(?! too)/i, ["loveways", "lovewarmth"]],
  [/feels? (more )?(safe|secure)\b(?! at school)|sense of (safety|security)|emotional(ly)? (safe\w*|secur\w*)|\battachment\b|\b(bond|bonding|closer) with (my|our|him|her|them)\b|trusts? me\b/i, ["lovesecurity", "loveways"]],
  [/(spend|spending|have|enough|more|quality|less|much) time (with|together)|time (should|do|can) (i|we) spend with|time (with|for) (my|our|the) (kids?|children|son|daughter)|(work|working) (a lot|long hours|full[- ]time|late|two jobs|all day)|(barely|hardly|rarely) see (my|our|him|her|them)/i, ["parenttime", "loveways"]],
  [/bed-?wet|wet(s|ting)? the bed|wetting (the bed|again|at night)|enuresis|night-?time accidents/i, ["bedwetting"]],
  [/self-?harm|self-?injur|cutting (herself|himself|themselves)|cuts? (herself|himself|themselves)|hurt(s|ing)? (herself|himself|themselves) on purpose/i, ["selfharm", "crisis988"]],
  [/suicid|kill (himself|herself|myself|themselves)|wants? to die|wanting to die|end (his|her|their) life|(doesn't|does not|don't) want to (be alive|live)|not want to be alive/i, ["crisis988", "depression"]],
  [/postpartum|post-partum|baby blues|had (my|the|a) baby[^?!]{0,60}(cry|sad|depress|nothing)|feel nothing for (her|him|the baby)/i, ["postpartum"]],
  [/vaccin|immuni[sz]/i, ["vaccines"]],
  [/colic|cries for hours|crying for no (obvious )?reason|how much crying|inconsolab/i, ["colic"]],
  [/food allerg|allergic reaction|allergic to|peanut|intoleran|avoid milk and wheat/i, ["foodallergy"]],
  [/solid foods?|start(ing)? (eating )?solids|baby food|pur[eé]es?|cow'?s milk/i, ["solids"]],
  [/chok(e|es|ed|ing)\b/i, ["choking"]],
  [/poison|swallowed (a|some)|ingested/i, ["poison"]],
  [/(teen|son|daughter|\b1[5-8]-year-old)[^.?!]{0,40}\bdriv(e|es|ing)\b|\bdriv(e|es|ing)\b[^.?!]{0,20}(teen)|learner'?s permit|driver'?s license|(got|gets|getting|get) (her|his|their|a) (driver'?s )?licen[cs]e/i, ["teendriving"]],
  [/substance (use|abuse)|substance abuser|using drugs|on drugs|signs of (drug|substance)/i, ["substance", "talkthey"]],
  [/separation|drop(ping)? (him|her|them) off|daycare drop|goodbyes?\b|clingy|cries when I leave|homesick/i, ["separation"]],
  [/divorc|separated parents|co-?parent|custody|\bmy ex\b|two homes/i, ["divorce"]],
  [/\bgrie(f|ving)|(?<!infant )death|\bdied\b|dying|funeral|passed away|bereave/i, ["grief"]],
  [/\b(hit|hits|hitting|kick\w*|push\w*|bit(e|es|ing)) (his|her|their) (\w+ )?(brother|sister|sibling)/i, ["siblings", "siblingmediation", "siblingthesis"]],
  [/divorc|separated parents|co-?parent|custody|\bmy ex\b|two homes/i, ["divorceconflict"]],
  [/\b(lies|lied|liar)\b|\b(to|always|keeps?) (lie|lying)\b(?! (down|in bed|awake|on|there))|\blying\b(?! (down|in bed|awake|on|there))|tell(s|ing)? (the )?truth|dishonest/i, ["lying", "honestystudy"]],
  [/(?<!I'm |I am |I've been |I feel )depress|hopeless|hates? (himself|herself|myself)|sad all the time/i, ["depression"]],
  [/stutter|stammer/i, ["stuttering"]],
  [/\bvap(e|es|ing)\b|e-?cig|nicotine|juul|\bsmok(e|es|ing)\b|cigarette/i, ["vaping"]],
  [/says (she|he|they)('s| is| are) fat|thinks (she|he|they)('s| is| are) fat|body image|stopped eating|skipping meals|skips meals|dieting|on a diet|counting calories|purg|making (her|him)self (sick|throw up)|eating disorder|anorexi|bulimi|lost (a lot of )?weight/i, ["eating"]],
  [/car seat|booster seat|rear-?facing|seat ?belt/i, ["carseat"]],
  [/drown|\bpools?\b|swim|water safety|bathtub/i, ["water"]],
  [/infant formula|\bformula\b|bottle-?feed/i, ["formula"]],
  [/\bteeth\b|\btooth\b|teething|dentist|cavit/i, ["teeth"]],
  [/alcohol|drinking problem|underage drinking|been drinking|drinking at|\bdrunk\b|\bbeer\b|\bdrugs?\b(?! used| to treat| for)|marijuana|\bweed\b|substance use/i, ["talkthey"]],
  [/new baby|new sibling|baby (brother|sister)|pregnan|expecting a baby/i, ["newbaby"]],
  [/tantrum|meltdown|melts? down|big feeling|overwhelm|dysregulat|\bemotion|\bcry\b|crying|scream|\banger\b|angry|upset/i, ["gottman", "naming", "tantrum"]],
  // Child anxiety (not a parent's "I'm worried").
  [/anxi|fears?\b|(?<!i'm |i am )afraid|scared|nervous|\bshy\b|worries a lot|worrier|worrying about|worries (about|constantly)|worries everything|perfectionis|\bocd\b|obsess|intrusive thoughts|phobia|panic|tumm?y ?aches?|stomach ?aches?|tummy hurts|school refusal|won't go to school|stay home from school|begs to stay home/i, ["anxiety", "space"]],
  [/bed ?time|\bsleep(?!over)|\bnap\b|night ?time|wakes? up|waking/i, ["aasm", "lovey"]],
  [/melatonin/i, ["melatonin"]],
  [/screen ?time|\bscreens\b|\bscreen\b(?!ing| test)|ipad|tablet|\btv\b|video ?games?|online gam|\bgaming\b|\bphone|social media|\bmedia\b|device|cell ?phone|scrolling|youtube|influencer/i, ["media"]],
  [/down('s)? syndrome|trisomy 21/i, ["downsyndrome", "cdcdown", "earlystart"]],
  [/\biep\b|\b504\b|special (ed|education)|evaluat(e|ion) (him|her|them|my (son|daughter|child|kid))|school (evaluation|testing)|learning disabilit|accommodations? at school|child find/i, ["evalrights"]],
  [/early intervention|early start|regional center|(not|isn't) (talking|walking) yet|developmental delay/i, ["earlystart"]],
  [/\bssi\b|disability (benefits|payments|money)|social security/i, ["ssikids"]],
  [/adhd|\badd\b|attention (span|problem|deficit|issue)|trouble (focusing|paying attention)|can't focus|hyperactiv|impulsiv/i, ["adhd", "abct"]],
  [/autis|autism|spectrum/i, ["autism", "ndbi"]],
  [/disab|blind|vision|\biep\b|\b504\b|special need/i, ["dd", "iep"]],
  [/down syndrome/i, ["ndss", "dd"]],
  [/\bdeaf|hearing/i, ["hearing"]],
  [/discipline|spank|smack|physical punish|boundary|boundaries|consequence|behavior|misbehav|defian|power struggle|\blimit|\bhit|\bbit(e|ing)|sibling|listen|transition|\bwhin(e|es|ing|y)\b|talks? back|back-?talk|swear|cursing|time-?outs?\b|won\'t share|sharing|aggressi|violence towards|violent (towards|with)|chores|follow directions|disrespect|\brude\b|says .no. to everything/i, ["discipline", "abct"]],
  [/picky|\beating|\beat(s|er|ers)?\b|\bfood|mealtime|vegetable|broccoli/i, ["picky"]],
  [/potty|toilet/i, ["potty"]],
  // Safe infant sleep only when sleep is the topic; "baby brother" or a
  // baby's screen time isn't about safe sleep (found in the 50-question check).
  [/safe sleep|(infant|newborn|\bbaby|\b\d+[- ]?(week|month)s?[- ]?old)[^.?!]{0,40}\b(sleep|sleeps|crib|bassinet|nap)|(sleep|crib|bassinet|nap)[^.?!]{0,40}(infant|newborn|\bbaby|\d+[- ]?(week|month)s?[- ]?old)|(tummy|stomach|belly) (to sleep|sleep)|sleep on (her|his|their) (tummy|stomach)/i, ["safesleep"]],
  [/sticker chart|reward chart|\bstickers?\b|\brewards?\b|\bbribe/i, ["abct"]],
  [/bully|bullied/i, ["bully", "bullyparenting"]],
  [/develop|milestone|talk(ing)? late|speech|language delay|crawl|not walking|isn't walking|first words|not talking|(begin|start)s? (to )?talk(ing)?|selective mutism/i, ["actearly", "serve"]],
  [/praise|motivat|homework|effort/i, ["dweck"]],
  [/fever|temperature/i, ["fever"]],
  // ---- Evidence library additions (26 Dec 2026), most specific first ----
  [/encopresis|soil(s|ing|ed)? (his|her|their)? ?(pants|underwear)|poop(s|ing)? (in )?(his|her|their) (pants|underwear)|fecal/i, ["encopresis", "constipation"]],
  [/wet(s|ting)? (his|her|their) pants|daytime (wetting|accidents)|accidents? at school|pee(s|ing)? (in )?(his|her|their) pants/i, ["daytimewetting", "accidents"]],
  [/constipat|hard (poop|stool)|hasn't pooped|not pooping|won't poop/i, ["constipation", "infantconstipation", "infantpoop"]],
  [/\bpoop(s|ing)?\b.*\b(baby|newborn|infant)|(baby|newborn|infant).{0,40}\bpoop|poop colou?r|how (often|many times).{0,30}poop/i, ["infantpoop", "newbornweek"]],
  [/diaper rash|nappy rash/i, ["diaperrash"]],
  [/umbilical|cord stump|belly button/i, ["umbilical", "bathing"]],
  [/\bbath(e|es|ing)?\b.*\b(baby|newborn|infant)|(baby|newborn|infant).{0,30}\bbath/i, ["bathing"]],
  [/newborn|first week (home|after birth)|bringing (the )?baby home/i, ["newbornweek", "newbornfeeding"]],
  [/breast ?feed|breast ?milk|nursing|latch/i, ["breastsupport", "breastfreq", "latch"]],
  [/how much (formula|milk)|ounces|bottle ?feed|feeding schedule|how often.{0,20}(feed|eat)|eaten enough|eating enough/i, ["howmucheat", "formulaamount", "bottlebasics"]],
  [/\bhoney\b|cow'?s milk|whole milk|nonfat milk|skim milk/i, ["babyfoodavoid", "milkalternatives"]],
  [/only (wants|drinks) milk|drinks (a lot of|lots of|too much) milk|milk all day/i, ["milkonly", "picky"]],
  [/\bjuice\b|\bsnack(s|ing)?\b/i, ["toddlerfood"]],
  [/vitamin|supplement|multivitamin/i, ["supplements"]],
  [/colds?\b|runny nose|cough(ing)?\b|cold medicine|flu\b|influenza/i, ["coldsflu", "colds", "medsafety"]],
  [/\brsv\b/i, ["rsv"]],
  [/stay home from (school|daycare|child ?care)|too sick (for|to go to) (school|daycare)|keep (him|her|them|my child) home|sick day/i, ["schoolsick", "childcaresick"]],
  [/medicine safety|medication safety|lock up (the )?medicine|overdose/i, ["medsafety", "poison"]],
  [/weight ?(lift|train)|strength train|resistance train|lifting weights/i, ["strength"]],
  [/burn ?out|overtrain|too many sports|quit (the )?team|play(s|ing)? (too much|every day)/i, ["burnout", "sportsmental"]],
  [/physical activity|exercise|hates sports|not active|couch|how active/i, ["activity", "activityenc"]],
  [/sportsmanship|sore loser|cheat(s|ing)? (at|in|when)|quits? when (losing|he loses|she loses)|hates losing/i, ["cheating", "selfesteem"]],
  [/insect|mosquito|\bticks?\b|bug spray|deet\b/i, ["repellent", "backyard"]],
  [/\bguns?\b|firearm/i, ["gunsafety", "gunplaydate"]],
  [/imaginary friend|invisible friend/i, ["imaginaryfriend"]],
  [/thumb[- ]?suck|sucks (his|her|their) thumb|pacifier|binky|dummy\b/i, ["pacifier", "habits"]],
  [/security blanket|lovey|stuffed animal everywhere|comfort object/i, ["lovey"]],
  [/hair[- ]?(pull|twirl)|nail[- ]?bit|head[- ]?bang|body[- ]?rock|\bhabit\b/i, ["habits"]],
  [/stranger anxiety|scared of strangers|uneasy around strangers/i, ["childcaredrop", "separation"]],
  [/nightmare|night terror|sleep ?walk|sleep ?talk/i, ["nightmares"]],
  [/swear|curs(e|es|ing)\b|bad words|\bcussing\b/i, ["swearing", "pottytalk"]],
  [/potty (talk|words|humou?r)|bathroom (talk|words)/i, ["pottytalk"]],
  [/\bwhin(e|es|ing|y)\b|nag(s|ging)?\b/i, ["positivediscipline", "shapebehavior"]],
  [/talks? back|back-?talk|disrespect|\brude\b|rolls? (her|his) eyes|won't (follow|listen)|doesn't listen|disobe/i, ["disobedient", "whatworks", "positivediscipline"]],
  [/\b(hit|hits|hitting|bite|bites|biting)\b|kick(s|ing)? (me|us|her|him|other|kids|children|his|her)|aggressi|violen(ce|t) (towards|toward|to|with) (me|us|her|him|his|their|siblings?)/i, ["aggression", "positivediscipline"]],
  [/sibling|brother|sister/i, ["siblings", "siblingplay", "siblingthesis"]],
  [/stepparent|step-?parent|stepfamily|blended family|remarr|stepson|stepdaughter|stepsibling|step-?brother|step-?sister/i, ["stepfamily", "stepsiblings"]],
  [/adopt(ed|ion|ive)/i, ["adoptiontalk", "adoptiontell", "adoptionteen"]],
  [/deploy(ed|ment)|military/i, ["deployment"]],
  [/\bmov(e|ing) (to|house|homes?|cities|away)|new (city|town|school|house)|relocat/i, ["stress", "newsevents"]],
  [/single (parent|mom|mother|dad|father)|raising (them|him|her|kids) alone|on my own with/i, ["singleparent", "overwhelmed"]],
  [/overwhelm|exhausted|burned out|burnt out|stressed out|at my wit|losing my temper|i (keep )?yell|yelling at (my|the) (kids|children|son|daughter)|terrible (parent|mom|mother|dad|father)|bad (parent|mom|mother)/i, ["overwhelmed", "stresstimes", "selfcaremom"]],
  [/new (mom|mother|parent|dad)|first[- ]time (mom|parent|dad)|new baby.{0,30}(hard|exhaust|tired)/i, ["newparent"]],
  [/break ?up|broke up|heart ?broken|heartbreak/i, ["heartbreak", "teenmh"]],
  [/independen(t|ce)|in no hurry|launch|moving out|young adult/i, ["adulthood", "checkup14"]],
  [/teen.{0,40}(room|alone|privacy|secretive|withdraw)|spends? (a lot of|all) (his|her) time in (his|her) room/i, ["teenpositive", "teenmh"]],
  [/volunteer|community service/i, ["teencommunity"]],
  [/mental health|struggling emotionally|therapy|therapist|counsel(or|ing)/i, ["mhtalk", "teenmh", "talkmh"]],
  [/suicid|kill (himself|herself|themselves)|wants? to die|wanting to die/i, ["suicideprev", "crisis988"]],
  [/self-?harm|cutting (herself|himself|themselves)|cuts? (herself|himself)/i, ["selfharmaap", "selfharm", "crisis988"]],
  [/trauma|ptsd|witness(ed)? (violence|an accident)|scary event|flashback/i, ["ptsd", "violenceexposure"]],
  [/domestic violence|violence (at home|between (the )?(adults|parents)|in (our|the) home)|abus(e|ive) (partner|husband|wife)/i, ["violenceexposure", "stresstimes"]],
  [/child abuse|(?<!substance |drug |alcohol )\babused\b|being abused|neglected\b|child neglect|being hurt by an adult/i, ["childabuse"]],
  [/news|shooting|tragedy|war\b|disaster|lockdown drill|school (shooting|safety|emergency)/i, ["newsevents", "schoolcrisis"]],
  [/\bstress(ed)?\b|pressure|grades? and college|college (applications|admission)/i, ["stress", "teen5r"]],
  [/teen.{0,40}(anxi|worr|panic)|(anxi|worr|panic).{0,40}teen/i, ["teenanxiety"]],
  [/teen.{0,40}(depress|sad|hopeless)|(depress|sad).{0,40}teen/i, ["depressionaap", "teenmh"]],
  [/autis[a-z]* teen|teen.{0,30}autis/i, ["autismteen"]],
  [/perfectionis|melts? down over (small )?mistakes|can't stand (making )?mistakes/i, ["anxietyhome", "selfesteem"]],
  [/\bshy\b|shyness|won't talk to (other )?(kids|people)|slow to warm/i, ["shyness", "shyhelp", "temperament"]],
  [/no friends|doesn't have (any )?friends|make friends|making friends|friendship|left out|nobody (likes|plays with)/i, ["friendsupport", "hsfriends", "preschoolsocial"]],
  [/\bshar(e|es|ing)\b/i, ["preschoolsocial", "friendsupport"]],
  [/self-?esteem|confidence|thinks (she|he)'?s (stupid|dumb|not smart)|not as smart|hates (himself|herself)|says (she|he)'?s (mean|bad|stupid)/i, ["selfesteem", "dweck"]],
  [/temperament|strong-?willed|difficult (child|kid)|spirited/i, ["temperament", "difficultchild"]],
  [/chores?\b|allowance|homework routine/i, ["buildingblocks"]],
  [/(teased|bullied|teasing|made fun of).{0,40}(weight|fat|body)|(weight|fat|body).{0,40}(teased|bullied|teasing)/i, ["weightteasing", "obesitycomplex"]],
  [/overweight|obes|\bbmi\b|(gaining|gained|put on) (a lot of )?weight|weight (problem|gain)\b/i, ["obesitycomplex", "weighttalk"]],
  [/body image|looks? fat|appearance|selfie/i, ["bodyimagesocial", "holidaybody"]],
  [/social media|instagram|tiktok|snapchat|scroll/i, ["socialmediamh", "socialdesign"]],
  [/(first|own|get|ready for a) (cell ?)?phone|cell ?phone|smartphone/i, ["firstphone", "digitalthrive"]],
  [/online (safety|predator|stranger)|sextortion|groom(ing)? online|youtuber|influencer|internet safety/i, ["onlinepredators", "techtips"]],
  [/challenge(s)? (online|on tiktok|on social)|tiktok challenge|internet challenge/i, ["challenges"]],
  [/tantrum.{0,40}(screen|tablet|ipad|tv)|(screen|tablet|ipad|tv).{0,40}(tantrum|meltdown)/i, ["screentantrum"]],
  [/\bscreen|tablet|ipad|video games?|gaming|\btv\b/i, ["techtips", "digitalthrive"]],
  [/read(ing)? to (my|our|the) (baby|toddler|child|son|daughter)|books? (with|to) (my|the) baby|love (of )?reading|reading aloud/i, ["bookshare", "babybooks", "lovereading"]],
  [/learn(ing)? to read|ready to read|reading (level|problem|struggl)|dyslexi|can't read|trouble reading/i, ["readingdisorders", "readyread"]],
  [/learning (disabilit|difference|problem)|struggling (in|at) school|falling behind|not retaining|neuropsych/i, ["learningdis", "evalrights"]],
  [/kindergarten (readiness|ready)|ready for (kindergarten|school)|school readiness/i, ["smarterbaby", "readyread"]],
  [/bilingual|two languages|second language|multiple languages|more than one language|(farsi|persian|spanish|arabic|chinese|french|hindi|russian|turkish|portuguese) and english|english and (farsi|persian|spanish|arabic|chinese|french|hindi|russian|turkish|portuguese)/i, ["bilingual", "speechdos"]],
  [/sign language|late talker|talking late|not talking|doesn't (talk|speak)|only says a few words|few words|says (about |only )?\d+ words|speech delay|language delay/i, ["languagedelay", "speechdos", "milestones2"]],
  [/babbl|coo(ing)?\b/i, ["babylanguage"]],
  [/cerebral palsy|\bcp\b/i, ["cptreat", "cpabout"]],
  [/\b504\b|accommodations?/i, ["ocr504", "adhd504"]],
  [/special (health )?needs|disabilit(y|ies)|chronic (illness|condition)|medically complex/i, ["nonmedical", "carecoord", "chronicillness"]],
  [/home health|home nursing|nurse at home|nursing care at home/i, ["homehealth"]],
  [/respite|caregiver burnout/i, ["epilepsy", "nonmedical"]],
  [/epilep|seizure/i, ["epilepsy"]],
  [/sibling.{0,40}(disab|special|sick|ill)|(disab|special needs|sick|ill).{0,40}sibling/i, ["siblingsdisability"]],
  [/(choos|find|pick|quality|good|best|select)[a-z]*.{0,25}(child ?care|daycare|day care|preschool|nanny|babysitter)|(child ?care|daycare) (center|director|provider).{0,30}(ask|questions)/i, ["childcarecenter", "childcarequality"]],
  [/(choose|find|new) (a )?(pediatrician|doctor)/i, ["choosepediatrician", "medicalhome"]],
  // ---- Everyday parenting gaps (27 Dec 2026, found with 50 new questions) ----
  [/\btwins\b|(kids|children|boys|girls|sons?|daughters?)( are| keep| always| constantly)* fight(s|ing)?\b(?! (with )?(me|us)\b)|fight(s|ing)? with each other/i, ["siblings", "siblingplay", "siblingthesis"]],
  [PARENTS_FIGHT, ["stresstimes", "overwhelmed"]],
  [/(tak|grab|snatch)(e|es|ing|s)? (toys|other (kids|children))/i, ["preschoolsocial", "friendsupport"]],
  [/(climb|get|com|sneak)(s|es|ing|ting)? out of (his |her |their )?bed\b|stay in (his |her |their )?(own )?bed/i, ["aasm", "lovey"]],
  [/(pee|potty|toilet(ing)?) accidents?/i, ["accidents", "daytimewetting"]],
  [/\b(loses?|losing|lost)( at)? (a |the |at )?(\w+ )?(games?|match|chess)\b/i, ["cheating", "selfesteem"]],
  [/\bmonsters?\b|(scared|afraid) of the dark/i, ["anxiety", "anxietyhome"]],
  [/\bclings?\b|\bclinging\b/i, ["separation", "childcaredrop"]],
  [/\bi'?m (so |too )?(stupid|dumb|ugly|bad at)/i, ["selfesteem", "dweck"]],
  [/\binterrupt(s|ing)?\b/i, ["positivediscipline", "shapebehavior"]],
  [/(hates?|refuses|won't|doesn't like) (reading|to read)|read(ing)? aloud/i, ["readingdisorders", "lovereading"]],
  [/(nobody|no one) (played|wants to play|talks to|sits with)|\bbossy\b/i, ["friendsupport", "hsfriends"]],
  [/\bquits? (every|everything|all)|gives up (easily|on everything)|(stops|gives up) (when|if|as soon as)[^.?!]{0,20}(hard|difficult)/i, ["takeover", "dweck", "selfesteem"]],
  [/procrastinat|until the last (night|minute|day)/i, ["buildingblocks"]],
  [/\bcurfew\b|read (her|his) (diary|journal|texts|messages)/i, ["teenpositive"]],
  [/stranger[^.?!]{0,30}(online|\bgame)|(online|\bgame)[^.?!]{0,40}stranger/i, ["onlinepredators", "techtips"]],
  [/(want|going|go) to (go to )?college/i, ["adulthood"]],
  [/appointment|well-?child visit|check-?up/i, ["apptips", "vitd"]],
  [/behavior (therapy|training)|parent training|adhd (treatment|medicine|medication)|treat(ing)? (his|her|my (son|daughter)'?s) adhd/i, ["adhdbt", "adhdtx"]],
  [/developmental[- ]behavioral pediatrician|developmental pediatrician/i, ["dbped"]],
  [/act early|developmental (delay|concern|screening)|behind (other|his|her) (kids|peers)|milestone/i, ["whyactearly", "actearly"]],
  // Added 30 Dec 2026 so library questions that had no checked source get one.
  [/repeat (a |the )?(\w+ )?grade|held back|keep (a child|him|her|them) back|grade retention/i, ["retention"]],
  [/\bgifted\b|bored (at|in) (school|class)|too easy at school|ahead of (his|her) class/i, ["giftedaap", "giftedteen"]],
  [/(prefers?|favou?rs?|closer to) (one parent|me|mom|dad|her mom|his mom|her dad|his dad)\b|less[- ]favou?red parent|treats (her|his) (dad|mom|father|mother) (as|like) a rival|(mean|rude) to (her|his) (dad|mom) when/i, ["preferparent"]],
  [/\bcancer\b|chemo(therapy)?\b/i, ["cancertalk"]],
  [/\bhospice\b|is dying\b|(grand(ma|pa|mother|father|parent)|parent|mom|dad) (is|are) (very )?(ill|sick) and (may|might|will|going to) die|terminal(ly)? ill/i, ["dyingprepare", "grief"]],
  [/(biological|birth|real) (father|dad|mother|mom|parent)|(isn'?t|is not|not) (her|his|their) (biological|real) (father|dad|mother|mom)|donor[- ]conceived|sperm donor|egg donor/i, ["disclosureage", "adoptiontell"]],
  [/(grand(son|daughter|child)|son|daughter|child)[^.?!]{0,30}(now )?living with (his|her) (dad|mom|father|mother)|(new|two) homes?\b|custody/i, ["divorceadjust", "divorce"]],
  [/(help|get) (my |our )?(child|son|daughter|kid)[^.?!]{0,20}(read|reading) (well|better)|learn(ing)? to read|reading skills/i, ["lovereading", "readyread"]],
  [/parenting (program|programme|class|course|group)s?\b|positive parenting (skills|program)/i, ["whoparenting", "triplepmeta"]],
  [/family media plan|(screen|phone|tablet|tv|media) (rules|limits)\b|(\btv\b|screens?|phone|tablet|video games?)[^.?!]{0,40}homework|homework[^.?!]{0,40}(\btv\b|screens?|phone|tablet|video games?)/i, ["mediaschoolage"]],
  [/(teen\w*|\b1[3-9][- ]?(year|yo)\b|\b1[3-9]\b)[^.?!]{0,60}(always (thinks|says) (she|he)'?s? (is )?right|(terrible|rude|mean|awful|disrespectful) to (her|his|me|us)|get through to (her|him))|(granddaughter|grandson)[^.?!]{0,30}(terrible|rude|mean) to (her|his) (mother|father|mom|dad)/i, ["teenpositive", "teendisclosure", "yellteens"]],
  // Sources from organizations other than the AAP (Shahrokh, 30 Dec 2026:
  // "add more, and stronger"). selectForQuestion puts one of these first in
  // place of an AAP parent page, so answers name a variety of organizations
  // without pushing out a study.
  [/\b(siblings?|brothers?|sisters?|twins)\b[^.?!]{0,50}\b(fight\w*|argu\w*|bicker\w*|squabbl\w*)|\b(fight\w*|argu\w*|bicker\w*)\b[^.?!]{0,40}\b(brothers?|sisters?|siblings?)\b|\b(kids|children|boys|girls)\b (fight|argue|bicker)\w* (with each other|all the time|constantly|every day|nonstop)|\d+[- ]year[- ]old and (a |my |our )?\d+[- ]year[- ]old\b[^.?!]{0,30}\b(fight|argue|bicker)/i, ["rcnsiblings"]],
  [/\btantrums?\b|\bmeltdowns?\b/i, ["nhstantrums"], /\b(toddler|preschool\w*|[1-4][- ]?(year|yr)s?[- ]?old|[1-4]-year)\b|\b(1[0-9]|2[0-9]|[1-9])[- ]?month/i],
  [/\btime[- ]?outs?\b/i, ["cdctimeout"]],
  [/(doesn'?t|don'?t|won'?t|never|not) (listen|follow (directions|instructions)|do what (i|we) (say|ask))|ignores? (me|us) when (i|we) (ask|tell)|have to (ask|tell) (him|her|them) (ten|10|a hundred|100|five|5) times/i, ["cdcdirections"]],
  [/\b(lie|lies|lying|lied|liar|fibs?|fibbing)\b(?! down)/i, ["rcnlies", "cmilies"]],
  [/talk(s|ing)? back|back[- ]?talk|disrespect\w*|\brude\b|roll(s|ing)? (her|his|their) eyes|\bsass\w*/i, ["rcnteenrespect"], /\bteen\w*|\b1[2-9][- ]?(year|yo)\b|\b1[2-9]\b|adolescen/i],
  [/\b(teen\w*|adolescen\w*)\b[^.?!]{0,60}\b(talk\w*|tell\w*|open up|communicat\w*|trust\w*|shuts? me out)/i, ["unicefteen"]],
  [/divorc\w*|separat(ed|ing) parents|(we|parents) (are|have) separated|co-?parent\w*|\bcustody\b/i, ["apadivorce"]],
  [/\b(died|dying|death|passed away|funeral|griev\w*|grief)\b/i, ["cmigrief"]],
  [/\bhomework\b/i, ["understoodhw"]],
  [/\bchores?\b|clean (up )?(his|her|their) rooms?|help(ing)? (out )?around the house/i, ["rcnchores"]],
  [/\broutines?\b|mornings? (are|is) (chaos|chaotic|a battle|hard|stressful)|getting (out the door|ready for school)/i, ["rcnroutines"]],
  [/\b(behaviou?r (problems?|issues)|misbehav\w*|disobe\w*|defian\w*|won'?t obey)\b|parenting (program|programme|class|course|group)s?\b/i, ["cochraneparenting"]],
  [/\b(baby|babies|infant|toddler)\b[^.?!]{0,50}\b(talk\w*|language|words|babbl\w*)\b|talk(ing)? (to|with) (my|our) (baby|infant)/i, ["harvardserve"]],
  // More organizations (Shahrokh, 30 Dec 2026), for the topics that only had
  // AAP pages: screens, social media, phones, potty training, sharing,
  // child care drop-off, pocket money.
  [/screen ?time|how much (tv|television|screens?)\b|\b(tv|tablet|ipad|videos?|cartoons?|screens?)\b[^.?!]{0,40}\b(baby|babies|toddler|infant|\d{1,2}[- ]?month|[1-4][- ]?(year|yr)s?[- ]?old|preschool\w*)|\b(baby|babies|toddler|infant|\d{1,2}[- ]?month|[1-4][- ]?(year|yr)s?[- ]?old|preschool\w*)\b[^.?!]{0,40}\b(tv|tablet|ipad|videos?|cartoons?|screens?)\b/i, ["whoscreen"]],
  [/social media|instagram|tiktok|snapchat|\bscroll\w*|influencer|youtuber/i, ["sgsocialmedia"]],
  [/\b(cell ?phones?|mobile phones?|smart ?phones?)\b|\b(own|first|a|her|his) phone\b|ready for a phone|put down (their|his|her) phones?|(reliant|dependent|hooked) on (their|his|her) phones?/i, ["rcnphones"]],
  [/\bpott(y|ies)\b|toilet[- ]?train\w*/i, ["nhspotty"]],
  [/\bshar(e|es|ing)\b(?! (a|the|his|her|their) (room|bed|bedroom))|tak(e|es|ing) turns/i, ["rcnsharing"]],
  [/\b(daycare|day care|child ?care|nursery|preschool|kindergarten)\b[^.?!]{0,60}\b(drop[- ]?off|cr(y|ies|ying)|cling\w*|goodbye|leav\w*|misses me)|drop[- ]?offs?\b/i, ["rcnchildcare"]],
  [/\ballowance\b|pocket money/i, ["rcnpocket"]],
];

// Which registry entries a piece of text is about (used both to pick and
// to check relevance).
// Found by running 115 real parent questions (Shahrokh, 30 Dec 2026): the
// words of the question pulled in a page that wasn't about it, or no page at
// all. [question, sources that lead, sources that don't belong]
const FIT_RULES = [
  [/\b(baby|newborn|infant)\b[^.?!]{0,40}\bcr(y|ies|ying)\b[^.?!]{0,60}\b(hours|every (evening|night|day)|all (day|night)|nothing (calms|helps|works)|non-?stop)\b/i, ["colic", "cries"], []],
  [/\b(refus\w*|won'?t|scared|afraid|upset)\b[^.?!]{0,40}\b(potty|toilet)\b|\b(potty|toilet)\b[^.?!]{0,40}\b(refus\w*|won'?t|scared|afraid|upset|cr(y|ies))\b/i, ["potty", "nhspotty"], ["gottman", "naming", "tantrum", "emotioncoachtrial"]],
  [/^(?!.*\b(normal|typical|phase)\b).*(\b(2|3|two|three)[- ]?(years?|yrs?|yo)\b|\btoddler\b).*\bsays? ['"“‘]?no['"”’]? to everything\b/i, ["ages2to3", "cdcdirections"], ["abct"]],
  [/\b(loud (noises?|sounds?|places?|music)|noises?)\b[^.?!]{0,60}\b(sensitive|cover\w*|cr(y|ies)|scared|hates?|upset)\b|\bsensitive to\b[^.?!]{0,20}\b(noises?|sounds?|loud)\b/i, ["temperament", "sensitivekids"], []],
  [/\bdrop(s|ping)? out\b|\b(quit|leave) (high )?school\b/i, ["schoolinterest", "motivationmeta", "ages15to17"], []],
  [/\b(runs?|running|ran|bolts?) (away|off)\b[^.?!]{0,40}\b(parking|street|store|shop|park|public|from (me|us))\b/i, ["cdcdirections", "positivediscipline"], []],
  [/\bmak(es?|ing) up (stories|things)\b|\btall tales?\b|\bpet (tiger|lion|dragon|dinosaur|unicorn)\b/i, ["lying", "childlies"], []],
  [/\b(can'?t|cannot|couldn'?t) afford\b|\bnot enough money\b|\bmoney is tight\b/i, ["stresstimes", "gratitudestudy", "ages6to8"], []],
  [/\bfriends?\b[^.?!]{0,20}\bmov(ed|es|ing) (away|to)\b|\blost (his|her|their) best friend\b/i, ["friendsupport", "honestfeelings"], []],
  [/\bspen[dt]\b[^.?!]{0,40}\b(dollars|money|\$ ?\d+)\b[^.?!]{0,30}\b(game|app|online|roblox|fortnite)\b|\b(my|our) credit card\b/i, ["mediarules", "techtips", "positivediscipline"], []],
  [/\bjob\b[^.?!]{0,50}\bgrades?\b|\bgrades?\b[^.?!]{0,50}\bjob\b/i, ["motivationmeta", "schoolinterest", "ages15to17"], []],
  [/\b(costume|cape|princess dress|dress(es|ed)? up|superhero)\b/i, ["autonomymeta", "powerofplay"], ["mealsstudy", "picky"]],
  [/\bquits?\b[^.?!]{0,40}\b(every|everything|activit\w*|lessons?|sports?|hobb\w*)\b/i, ["hobbypassion", "sportparents", "motivationmeta"], ["chessjoy", "chessschools"]],
  [/\b(cr(y|ies|ying)|angry|mad|flips?|throws?|upset|scream\w*)\b[^.?!]{0,40}\blos(e|es|ing)\b[^.?!]{0,30}\bgames?\b|\bsore loser\b/i, ["gottman", "cheating"], ["guidedplay", "powerofplay"]],
  [/\b(doesn'?t|don'?t|does not) want to go to college\b|\bcollege\b[^.?!]{0,40}\b(furious|fight|argu\w*|refus\w*)\b/i, ["adulthood", "autonomymeta"], ["positivediscipline"]],
  [/\b(project|assignment|essay)\b[^.?!]{0,60}\b(last (night|minute|day))\b/i, ["understoodhw", "homeworkhelp"], []],
  [/\bspit(s|ting)? (at|on)\b/i, ["aggression", "cdcdirections"], []],
  [/\bplease and thank you\b|\b(good |bad |table )?manners\b|\bpolite\w*\b|\bsay (hi|hello|thank you|sorry|please)\b/i, ["shapebehavior", "kindnessstudy", "gratitudestudy"], []],
  [/\bplays? with (much )?(older|younger) (kids|children)\b/i, ["friendsupport"], []],
  [/\b(hates?|refus\w*|won'?t|doesn'?t want to|dreads?) (going to|go to|to go to) school\b|\bhates? school\b/i, ["schoolinterest", "stress"], []],
  [/^(?!.*\bgifted\b).*(?:\bschool is (so |really |too )?(boring|stupid|useless)\b|\b(bored|unmotivated|no interest) (at|in|about) school\b)/i, ["motivationmeta", "schoolinterest"], []],
  [/\b(won'?t|doesn'?t|don'?t|never|can'?t) (let me )?(leave|go to) (the room|the bathroom|alone)\b|\bfollows? me (everywhere|around|to the bathroom)\b|\bcries when i leave\b|\bcling\w*\b/i, ["separation"], []],
  [/\bhelp (with|in|out|around)( the)? (cleaning|house\w*|home|dishes|laundry)\b|\bmake (his|her|their) beds?\b/i, ["rcnchores", "choresstudy"], []],
  [/\bwhy (do )?(people|we|everyone|animals|pets?) die\b|\basks? (me )?(about|if|why|when)[^.?!]{0,30}\b(death|die|dies|dying)\b/i, ["cmigrief", "grief"], []],
  [/\bthrows? (his |her |their |the )?(toys?|things|stuff)\b[^.?!]{0,40}\b(frustrat\w*|mad|angry|upset)\b|\b(frustrat\w*|mad|angry|upset)\b[^.?!]{0,40}\bthrows?\b/i, ["gottman", "cdcdirections"], []],
  [/\b(dye|color|cut|shave)\b[^.?!]{0,20}\bhair\b|\bwhat (he|she|they) wears?\b|\b(piercing|makeup)\b/i, ["autonomymeta", "familyargs"], []],
  [/\b(in-?laws?|grandparents?|grandma|grandpa|(my|his|her) (mom|mother|dad|father))\b[^.?!]{0,40}\b(critici\w*|undermin\w*|spoils?|judg\w*|interfer\w*|overrul\w*)\b/i, ["teamparents"], []],
  [/\blos(e|es|ing) (gracefully|well|nicely)\b|\b(good|bad) (loser|sport)\b|\bhates? (to lose|losing)\b|\bcan'?t (stand|handle) losing\b/i, ["cheating", "gottman"], []],
  [/\b(refus\w*|won'?t|doesn'?t want to|hates?) (to )?(take a )?(shower|bath)\w*\b/i, ["autonomymeta", "routinestudy"], []]
];
const NOT_NIGHT = ["nightmares", "lovey", "anxiety"];

function idsForText(text) {
  const ids = [];
  if (!text) return ids;
  for (const [regex, keys, also] of STUDY_RULES) {
    if (!regex.test(text) || (also && !also.test(text))) continue;
    for (const k of keys) if (entry(k) && !ids.includes(k)) ids.push(k);
  }
  for (const [regex, lead, drop] of FIT_RULES) {
    if (!regex.test(text)) continue;
    for (const k of [...drop, ...lead]) { const i = ids.indexOf(k); if (i >= 0) ids.splice(i, 1); }
    ids.unshift(...lead.filter(entry));
  }
  // A head injury or a parent's own low mood isn't a sleep, discipline or
  // tantrum question: show only the page that is about it.
  if (HEAD_INJURY.test(text)) return ["concussion"].filter(entry);
  if (PARENT_LOW.test(text)) return ["postpartum"].filter(entry);
  // The WHO screen guideline is for children under 5 only.
  if (ids.includes("whoscreen") && /\bteen\w*|\btween\w*|adolescen\w*|\b([5-9]|1[0-9])[- ]?(year|yr)s?[- ]?old|\b([5-9]|1[0-9])-year|\bgrade\b|school[- ]?age|elementary|middle school|high school/i.test(text)) {
    ids.splice(ids.indexOf("whoscreen"), 1);
  }
  // Adults shouting at each other isn't a child's tantrum.
  if (PARENTS_FIGHT.test(text)) {
    // "...last night" isn't about bedtime or bad dreams either.
    for (const k of ["gottman", "emotioncoachtrial", "naming", "tantrum", ...NOT_NIGHT]) { const i = ids.indexOf(k); if (i >= 0) ids.splice(i, 1); }
    for (const k of ["divorceconflict", "honestfeelings"]) { const i = ids.indexOf(k); if (i >= 0) ids.splice(i, 1); }
    ids.unshift(...["honestfeelings", "divorceconflict"].filter(entry));
  }
  // "...while I'm on the phone" is about interrupting, not screen time.
  if (/\bi'?m on the phone\b|\bphone calls?\b/i.test(text) && ids.includes("media") && !/screen|tablet|ipad|\btv\b|(his|her|their) phone/i.test(text)) {
    ids.splice(ids.indexOf("media"), 1);
  }
  // Brushing teeth as a daily routine (e.g. lying about it) isn't a
  // dental-health question (Dec 26: the baby's-first-tooth page showed
  // under an answer about lying).
  if (ids.includes("teeth") && /brush(es|ed|ing)?\s+(his |her |their |your |my )?teeth/i.test(text) &&
      !/teething|dentist|cavit|first tooth|baby teeth|tooth ?(ache|decay)|healthy teeth/i.test(text)) {
    ids.splice(ids.indexOf("teeth"), 1);
  }
  // Food allergies, intolerances and starting solids aren't picky eating,
  // unless the child is also refusing food.
  if (ids.includes("picky") && /allerg|intoleran|solid foods?|food labels?/i.test(text) &&
      !/picky|won't eat|will only eat|only eats?|refus/i.test(text)) {
    ids.splice(ids.indexOf("picky"), 1);
  }
  // No soft objects in a baby's crib, and teens don't need the lovey page.
  if (ids.includes("lovey") && !/lovey|blanket|stuffed animal|comfort object/i.test(text) &&
      /\b(baby|infant|newborn|teen\w*)\b|\b\d+[- ]?(week|month)s?[- ]?old|\b1[0-9][- ]?years?[- ]?old/i.test(text)) {
    ids.splice(ids.indexOf("lovey"), 1);
  }
  // Newborns and young babies: safe sleep comes first; pages about older
  // children's sleep don't apply.
  if (ids.includes("safesleep") && /newborn|\b\d+[- ]?weeks?[- ]?old|\b[1-3][- ]?months?[- ]?old/i.test(text)) {
    for (const k of ["aasm", "lovey"]) { const i = ids.indexOf(k); if (i >= 0) ids.splice(i, 1); }
    ids.splice(ids.indexOf("safesleep"), 1);
    ids.unshift("safesleep");
  }
  // Vaccines don't cause autism; autism-therapy research isn't the source for that answer.
  if (/vaccin|immuni[sz]/i.test(text)) {
    for (const k of ["autism", "ndbi"]) { const i = ids.indexOf(k); if (i >= 0) ids.splice(i, 1); }
  }
  // The main topic first (Shahrokh, 27 Dec 2026).
  if (SIBLING_FIGHT.test(text) && !/without (a |any )?fight|other (kids|children)|\b(fight|argue|hit)(s|ing)? (with )?(me|us)\b/i.test(text)) {
    for (const k of ids[0] === "siblingthesis" ? ["siblingmediation", "siblingthesis", "siblings"] : ["siblingmediation", "siblingplay", "siblings"]) {
      const i = ids.indexOf(k); if (i >= 0) ids.splice(i, 1);
      if (entry(k)) ids.unshift(k);
    }
    if (!ids.includes("rcnsiblings") && entry("rcnsiblings")) ids.push("rcnsiblings");
  }
  if (ids.some((k) => SCREEN_IDS.has(k)) && ids.some((k) => !SCREEN_IDS.has(k)) && !SCREEN_IS_TOPIC.test(text)) {
    ids.sort((x, y) => SCREEN_IDS.has(x) - SCREEN_IDS.has(y));
  }
  // The study on ending screen time was about children aged 1 to 5.
  if (ids.includes("screenend") && /\bteen\w*\b|\b([6-9]|1[0-9])[- ]?years?[- ]?old/i.test(text)) ids.splice(ids.indexOf("screenend"), 1);
  const PICKY = ["picky", "finishsoup", "repeatedtaste", "worriedfeeding"];
  // Allergies, intolerances and starting solids aren't picky eating.
  if (/allerg|intoleran|solid foods?|food labels?/i.test(text) && !/picky|won't eat|will only eat|only eats?|refus/i.test(text)) {
    for (const k of PICKY) { const i = ids.indexOf(k); if (i >= 0) ids.splice(i, 1); }
  }
  // Body-image or restricting worries are not picky eating.
  if (ids.includes("eating")) return ids.filter((k) => !PICKY.includes(k));
  return ids;
}

// hints: the router's topic labels. replyText (optional): the answer that
// will be shown. When a reply is given, a reference picked from the hints
// is kept only if the reply's own words are about the same topic, so a
// mislabelled topic can't attach unrelated research.
// For the parent's question, before the answer is written: the question's own
// main topic leads, and the router's labels only fill what is left (or stand
// in for it when the question isn't in English or matches no rule).
const BROAD_STUDIES = new Set(["autonomymeta", "parentingstyles", "lovewarmth", "lovelasting", "loveconditions", "loverogers", "loverights", "lovebuffer", "loveconditionsmeta", "loveandchoice", "lovesecurity", "parenttime", "responsivecare", "heckman", "fathers"]);
// "Is this normal at his age?" (Shahrokh, 27 Dec 2026): the CDC page for the
// child's own age. A specific source (lying, biting, an imaginary friend)
// still comes first; the general page about delays doesn't.
const NORMAL_QUESTION = /\b(normal|typical|just a (phase|stage)|a phase|at (this|that|his|her|their) age|what should (a|my) [^.?!]{0,25}(be able to|know|do)|what to expect|says? no to everything|wants to be alone|(stays?|hides?) in (his|her|their) room|terrible twos)\b/i;
const DELAY = /\b(not|n't|isn't|doesn't|hasn't|can't)\b[^.?!]{0,20}\b(talk\w*|speak\w*|walk\w*|crawl\w*|respond\w*|words?)\b|\b(late|behind|delay\w*|regress\w*|lost (words|skills))\b/i;
function agePage(text) {
  const t = String(text || "");
  const m = t.match(/\b(\d{1,2})(?:\.5)?[- ]?(?:years?|yrs?|yo)\b/i) || t.match(/\bage[sd]? (\d{1,2})\b/i);
  const mo = t.match(/\b(\d{1,2})[- ]?months?\b/i);
  let y = m ? Number(m[1]) : mo ? Number(mo[1]) / 12 : null;
  if (y === null && /\b(teen\w*)\b/i.test(t)) y = 14;
  if (y === null && /\btoddler\b/i.test(t)) y = 2;
  if (y === null && /\bpreschooler\b/i.test(t)) y = 4;
  if (y === null || y < 1 || y > 17) return null;
  return y < 2 ? "ages1to2" : y < 3 ? "ages2to3" : y < 6 ? "cdctips" : y < 9 ? "ages6to8" : y < 12 ? "ages9to11" : y < 15 ? "ages12to14" : "ages15to17";
}
function withAgePage(ids, question, hints) {
  if (!NORMAL_QUESTION.test(question)) return ids;
  if (DELAY.test(question)) return [...new Set(["actearly", ...(/talk|speak|word/i.test(question) ? ["languagedelay"] : []), ...ids])];
  const page = agePage(question) || agePage((hints || []).join(" "));
  if (!page) return ids;
  const rest = ids.filter((id) => !["actearly", "responsivecare", page].includes(id));
  // CDC's 2 to 3 page is the one about saying no, tantrums and independence,
  // so a 3-year-old's "no" shows it before the 3 to 5 page.
  const three = page === "cdctips" && /\b(3|three)[- ]?(years?|yrs?|yo)\b/i.test(`${question} ${(hints || []).join(" ")}`) && /\bno\b|defian|tantrum|refus|stubborn|independen|won'?t (listen|cooperate)/i.test(question);
  const pages = three ? ["ages2to3", page] : [page];
  return [...new Set([...rest.slice(0, 1), ...pages, ...rest.slice(1)])];
}

// Sources the AI picker may choose from: parenting sources only, never one
// about a subject that goes to the doctor (see health-guard.js). Kept to one
// short line each: the AI account has a limit per minute (30 Dec 2026).
let pickable = null;
function pickerList() {
  if (!pickable) {
    const { healthLevel } = require("./health-guard");
    pickable = allIds().filter((id) => { const e = entry(id); return !BROAD_STUDIES.has(id) && !healthLevel(`${e.title}. ${e.short || ""}`); })
      .map((id) => { const e = entry(id); return { id, line: `${id}: ${String(e.short || e.title).slice(0, 70)}` }; });
  }
  return pickable;
}

// picked (optional): ids the AI picker chose when the question's own words
// match no rule. They lead; the router's labels fill what is left.
function selectForQuestion(hints, question, childAge, picked) {
  if (picked && picked.length) {
    const more = idsForText((hints || []).filter(Boolean).join(" ")).filter((id) => !picked.includes(id) && !BROAD_STUDIES.has(id));
    return withRepair(question, [...picked, ...(picked.length > 1 ? [] : more)].slice(0, MAX_STUDIES));
  }
  const own = withAgePage(idsForText(question), String(question || ""), [childAge ? `${/^\d+$/.test(String(childAge).trim()) ? `${childAge}-year-old` : childAge}` : ""]);
  // Broad studies fit almost any answer, so a router label alone never adds
  // one to a question that already has its own sources (26 Dec 2026: "giving
  // children a say" showed under an ADHD dinner question).
  const fromHints = idsForText((hints || []).filter(Boolean).join(" ")).filter((id) => !own.length || !BROAD_STUDIES.has(id));
  return withRepair(question, varyOrganizations([...own, ...fromHints.filter((id) => !own.includes(id))]));
}

// The parent says they got angry, yelled or lost their temper (Shahrokh, 30
// Dec 2026: ChatGPT added a short "I'm sorry I shouted, I love you"). Make
// sure a source with the repair advice is among the sources, so the answer
// can give one short sentence to say sorry, from that source.
const PARENT_ANGER = /\b(i|we)('m| am| get| got| end up| keep| always| often| sometimes| then)?[^.?!]{0,25}\b(angry|furious|mad|yell(ed|ing)?|shout(ed|ing)?|scream(ed|ing)?|snap(ped|ping)?|los(e|t|ing) (it|my temper|my cool|patience))\b|\b(doing it|do it) myself,? angry\b/i;
const REPAIR_IDS = ["positivediscipline", "apologystudy"];
function withRepair(question, ids) {
  if (!PARENT_ANGER.test(String(question || "")) || ids.some((id) => REPAIR_IDS.includes(id))) return ids;
  const add = REPAIR_IDS.find((id) => entry(id));
  if (!add) return ids;
  const out = ids.slice(0, MAX_STUDIES);
  if (out.length < MAX_STUDIES) out.push(add); else out[out.length - 1] = add;
  return out;
}

// Most parent pages are the AAP's, so most answers said "According to the
// American Academy of Pediatrics" (Shahrokh, 30 Dec 2026). When a source from
// another organization fits the question, it goes first in place of the last
// AAP parent page among the top ones; studies and guidelines are never pushed
// out, and if no AAP parent page is there the list stays as it is.
const OTHER_ORG = new Set(["whoscreen", "sgsocialmedia", "rcnphones", "nhspotty", "rcnsharing", "rcnchildcare", "rcnpocket", "rcnsiblings", "nhstantrums", "cdctimeout", "cdcdirections", "rcnlies", "cmilies", "rcnteenrespect", "unicefteen", "apadivorce", "cmigrief", "understoodhw", "rcnchores", "rcnroutines", "cochraneparenting", "harvardserve"]);
function varyOrganizations(ids) {
  const other = ids.find((id) => OTHER_ORG.has(id));
  if (!other) return ids.slice(0, MAX_STUDIES);
  const rest = ids.filter((id) => !OTHER_ORG.has(id));
  const top = rest.slice(0, MAX_STUDIES);
  const isAapPage = (id) => { const e = entry(id); return e && /^American Academy of Pediatrics/.test(e.organization || "") && e.type === "guidance"; };
  if (top.length < MAX_STUDIES) {
    if (!top.length || isAapPage(top[0])) return [other, ...top];
    return [top[0], other, ...top.slice(1)];
  }
  const k = top.map(isAapPage).lastIndexOf(true);
  if (k < 0) return top;
  // An AAP page leads: the other organization's page leads instead. A more
  // specific source leads (a study, AACAP, CDC...): it keeps its place, and
  // the other page only takes the AAP page's spot.
  if (isAapPage(top[0])) { top.splice(k, 1); return [other, ...top]; }
  top[k] = other;
  return top;
}

function selectEvidence(hints, replyText) {
  const fromHints = idsForText((hints || []).filter(Boolean).join(" "));
  if (!replyText) return fromHints.slice(0, MAX_STUDIES);
  const fromReply = idsForText(replyText);
  const both = fromHints.filter((id) => fromReply.includes(id));
  // If the reply's wording matches no rule (short or unusual wording),
  // fall back to the router's labels rather than show nothing.
  // No overlap: the answer's own words are the best guide to what it is
  // about (Dec 2026: showing nothing hid relevant sources).
  const chosen = both.length ? both : fromReply.length ? fromReply : fromHints;
  return chosen.slice(0, MAX_STUDIES);
}

// What kind of evidence a source is, in plain words for parents (Dec 2026:
// tell verified research apart from guidance and from the AI's own tips).
const LEVEL_LABEL = { book: "Book", thesis: "University thesis", research: "Research study", guideline: "Clinical guideline", guidance: "Expert guidance for parents" };
function levelOf(e) {
  return e && LEVEL_LABEL[e.type] ? e.type : "guidance";
}

// The checked key points of the given sources that best fit a text.
// Returns [{pid: "id#n", id, n, text, level}] at most `max`, up to
// `perSource` from each source, keeping the sources' order.
function passagesFor(ids, text, { perSource = 5, max = 12 } = {}) {
  const retrieval = require("./evidence-retrieval");
  const ranked = retrieval.searchPassages(text || "", { limit: 400 });
  const out = [];
  for (const id of ids || []) {
    const e = entry(id);
    if (!e || !Array.isArray(e.passages) || !e.passages.length) continue;
    const mine = ranked.filter((p) => p.id === id).slice(0, perSource).map((p) => p.n);
    // Best word match first, then the source's other key points: "praise good
    // behavior" shares no word with "won't sit still", but it is the advice.
    const pick = [...mine, ...e.passages.map((_, i) => i).filter((i) => !mine.includes(i))].slice(0, perSource);
    for (const n of pick) out.push({ pid: `${id}#${n}`, id, n, text: e.passages[n], level: levelOf(e), org: e.organization || "" });
  }
  return out.slice(0, max);
}

// The key point in Persian (Shahrokh, 27 Dec 2026), or null. Each translation
// carries a hash of the English it was made from, so if the English is edited
// later, the old translation is no longer shown and the English is used.
const POINTS_FA = require("./evidence-points-fa.json");
function pointInPersian(id, point) {
  const e = entry(id);
  const n = e && Array.isArray(e.passages) ? e.passages.indexOf(point) : -1;
  const row = n === -1 ? null : POINTS_FA[`${id}#${n}`];
  return row && row.en === require("crypto").createHash("sha256").update(point).digest("hex").slice(0, 12) ? row.fa : null;
}

function publicStudy(id, point) {
  const e = entry(id);
  if (!e) return null;
  const s = { id, title: e.short, url: e.url, level: levelOf(e), levelLabel: LEVEL_LABEL[levelOf(e)] };
  if (point) {
    s.point = point;
    const fa = pointInPersian(id, point);
    if (fa) s.pointFa = fa;
  }
  return s;
}

// The organisations behind the references shown with an answer, so the
// "based on guidance from" line names those and nothing unrelated.
function orgsOf(studies) {
  const out = new Map();
  for (const st of studies || []) {
    const e = entry(st.id);
    if (!e || !e.organization) continue;
    let org = e.organization.replace(/\s*\((?:HealthyChildren\.org|NIH Research Matters|Learn the Signs\. Act Early\.|published in Sleep)\)$/, "").replace(/^U\.S\. (?=Centers for Disease)/, "");
    // A journal isn't who gives the guidance: say it is research published there.
    if (e.type === "research" && String(e.publication || "").startsWith(e.organization)) org = `research in ${org}`;
    if (!out.has(org)) out.set(org, { id: st.id, org, title: e.short, url: e.url });
  }
  return [...out.values()];
}

/* ---------------- "Where did this answer come from?" ---------------- */

// Two tiers, so a NEW question that mentions research ("Is there evidence
// that time-outs harm kids?", "what research says about screens") is
// answered normally and not mistaken for "where did that come from?":
// 1. BACK_REFERENCE: clearly about the previous answer (this/that/it/your
//    answer), any length up to 220 characters.
// 2. SHORT_SOURCE_WORD: just a source word ("Sources?", "¿Fuentes?",
//    "منابع؟"), only in a very short message (40 characters or fewer).
const BACK_REFERENCE_PATTERNS = [
  // English
  /\bwhere (did|does|do|'?d) (this|that|it|you|these|those|the (answer|advice|information|info|tips?|idea))\b[^?.!]{0,40}\b(come from|get|find|learn|read)\b/i,
  /\bwhere('?s| is| are) (this|that|these|those|it) (from|coming from)\b/i,
  /\b(what|which)('?s| is| are| was| were) (this|that|it|these|those|your (answer|advice)|the (answer|advice))\b[^?.!]{0,20}\b(based on|sources?|references?|citations?|evidence)\b/i,
  /\b(what|which) (study|studies|research|paper|papers|source|sources|evidence|references?)\b[^?.!]{0,30}\b(this|that|it|your (answer|advice)|the (answer|advice))\b/i,
  /\b(sources?|references?|citations?|evidence|research|studies)\b[^?.!]{0,10}\b(for|behind|of|on|supporting) (this|that|it|your (answer|advice)|the (answer|advice)|what you said)\b/i,
  /\b(show|give|send|tell) me (the |your )?(research|study|studies|sources?|evidence|references?|citations?|links?)\s*(please)?\s*[?.!]*\s*$/i,
  /\bis (this|that|it) (backed|supported|proven|based on (research|science|evidence)|evidence[- ]based|research[- ]based|scientific)\b/i,
  /\b(how do you know (this|that)|says who|according to (who|whom|what))\b/i,
  // Spanish
  /\b(de d[oó]nde (sale|viene|sacaste|sacas) (esto|eso)?|en qu[eé] (estudio|investigaci[oó]n|se basa)|cu[aá]l es la fuente|fuentes? de (esto|eso|tu respuesta))\b/i,
  // French
  /\b(d'o[uù] vient (cette|ce|cela|[cç]a)|sur quoi (est-ce que )?(c'est|cela est|tu te bases|vous vous basez)|quelle(s)? (est la |sont les )?(source|sources|[eé]tude))\b/i,
  // Portuguese
  /\b(de onde (vem|veio|tirou) (isso|isto|essa)?|qual (é a )?(fonte|estudo)|em que (estudo|pesquisa|se baseia))\b/i,
  // Persian
  /(از کجا (آمده|اومده|آوردی|میاد)|منبع (این|آن|اين)|کدام (تحقیق|پژوهش)|بر اساس چه)/,
  // Arabic
  /(من أين (جاء|أتى|هذا|هذه)|ما (هو )?مصدر|ما (هي )?المصادر|أي (دراسة|بحث))/,
  // Chinese
  /(来源是什么|出处是什么|出自哪里|哪项研究|依据是什么|有什么依据|根据是什么|从哪里来的)/,
  // Hindi
  /(यह कहाँ से आया|स्रोत क्या है|कौन सा शोध|किस शोध)/,
  // Russian
  /(откуда (это|эта информация|вы это взяли)|какое исследование|какой источник|на чём это основано|на чем это основано)/i,
  // Turkish
  /(nereden (geldi|geliyor|buldun)|kaynağı ne|kaynak nedir|hangi araştırma|neye dayanıyor)/i
];
const SHORT_SOURCE_WORD = /(\b(sources?|references?|citations?|evidence|research|studies|proof|fuentes?|r[eé]f[eé]rences|fontes?|kaynaklar?|quellen)\b|منبع|منابع|مصدر|مصادر|来源|出处|स्रोत|источник|источники)/i;
const SOURCE_REQUEST_PATTERNS = BACK_REFERENCE_PATTERNS;

function stripLangPrefix(text) {
  return String(text || "").replace(/^\(Please reply in [^().]+(?:\([^()]*\))?\.\)\s*/, "");
}

function languageOf(text) {
  const m = String(text || "").match(/^\(Please reply in ([^().]+(?:\([^()]*\))?)\.\)/);
  return m ? m[1] : "English";
}

// A short message that's mainly asking where the last answer came from,
// rather than a new parenting question that happens to mention research.
function isSourceRequest(text) {
  const t = stripLangPrefix(text).trim();
  if (!t || t.length > 220) return false;
  if (BACK_REFERENCE_PATTERNS.some((re) => re.test(t))) return true;
  return t.length <= 40 && SHORT_SOURCE_WORD.test(t) && !/\b(about|on|for|that|whether|if)\b/i.test(t);
}

const UI = {
  English: {
    intro: "Here's what the last answer drew on:",
    none: "I don't have a checked source to show for that answer, so I won't point to one rather than guess. It drew on general, widely accepted child-development and pediatric guidance, and the practical steps and words to say were written by our AI. If anything worries you, check with your child's doctor.",
    what: "What it says",
    how: "How it relates",
    howText: "It supports the general approach in the answer. The specific steps and words to say were written by our AI from this kind of guidance, so they're practical suggestions, not quotes from the research.",
    type: { book: "Book", thesis: "University thesis", research: "Research study or review", guideline: "Professional guideline or policy", guidance: "Expert guidance for parents" },
    pages: "We link to the source itself; we don't yet point to an exact page or paragraph.",
    note: "This is parenting advice, not medical advice. If anything worries you, check with your child's doctor."
  },
  Spanish: { none: "No tengo una fuente verificada que mostrar para esa respuesta, así que prefiero no señalar ninguna antes que adivinar. Se basó en orientación general y ampliamente aceptada sobre desarrollo infantil y pediatría; los pasos prácticos y las frases las escribió nuestra IA. Si algo le preocupa, consulte al médico de su hijo.", intro: "Esto es en lo que se basó la última respuesta:", what: "Qué dice", how: "Cómo se relaciona", howText: "Respalda el enfoque general de la respuesta. Los pasos concretos y las frases las escribió nuestra IA a partir de este tipo de guía: son sugerencias prácticas, no citas de la investigación.", note: "Es un consejo de crianza, no un consejo médico. Si algo le preocupa, consulte con el médico de su hijo." },
  French: { none: "Je n'ai pas de source vérifiée à montrer pour cette réponse, alors je préfère ne pas en citer plutôt que deviner. Elle s'appuie sur des recommandations générales et largement reconnues en développement de l'enfant et en pédiatrie ; les étapes pratiques et les phrases à dire ont été écrites par notre IA. Si quelque chose vous inquiète, parlez-en au médecin de votre enfant.", intro: "Voici sur quoi s'appuyait la dernière réponse :", what: "Ce que dit la source", how: "Le lien avec la réponse", howText: "Elle soutient l'approche générale de la réponse. Les étapes et les phrases à dire ont été écrites par notre IA à partir de ce type de recommandations : ce sont des suggestions pratiques, pas des citations de la recherche.", note: "Ce sont des conseils de parentalité, pas des conseils médicaux. En cas d'inquiétude, parlez-en au médecin de votre enfant." },
  Portuguese: { none: "Não tenho uma fonte verificada para mostrar nessa resposta, então prefiro não indicar nenhuma a adivinhar. Ela se baseou em orientações gerais e amplamente aceitas sobre desenvolvimento infantil e pediatria; os passos práticos e as frases foram escritos pela nossa IA. Se algo preocupar você, fale com o médico do seu filho.", intro: "Isto é o que embasou a última resposta:", what: "O que diz", how: "Como se relaciona", howText: "Apoia a abordagem geral da resposta. Os passos e as frases foram escritos pela nossa IA com base nesse tipo de orientação: são sugestões práticas, não citações da pesquisa.", note: "Este é um conselho de parentalidade, não um conselho médico. Se algo preocupar você, fale com o médico do seu filho." },
  "Persian (Farsi)": { none: "برای آن پاسخ منبع بررسی‌شده‌ای ندارم که نشان بدهم، پس به‌جای حدس زدن، منبعی معرفی نمی‌کنم. این پاسخ بر راهنمایی‌های کلی و پذیرفته‌شده درباره رشد کودک و پزشکی کودکان تکیه داشت و گام‌های عملی و جمله‌های پیشنهادی را هوش مصنوعی ما نوشته است. اگر چیزی نگرانتان می‌کند، با پزشک کودکتان مشورت کنید.", intro: "پاسخ قبلی بر این منابع تکیه داشت:", what: "آنچه می‌گوید", how: "ارتباط با پاسخ", howText: "این منبع رویکرد کلی پاسخ را پشتیبانی می‌کند. گام‌ها و جمله‌های پیشنهادی را هوش مصنوعی ما بر اساس این نوع راهنمایی نوشته است؛ این‌ها پیشنهادهای عملی‌اند، نه نقل‌قول از پژوهش.", note: "این یک توصیهٔ فرزندپروری است، نه توصیهٔ پزشکی. اگر نگران هستید، با پزشک فرزندتان مشورت کنید." },
  Arabic: { none: "ليس لدي مصدر موثّق أعرضه لتلك الإجابة، لذلك لن أذكر مصدرًا بدل التخمين. استندت الإجابة إلى إرشادات عامة ومقبولة على نطاق واسع في نمو الطفل وطب الأطفال، أما الخطوات العملية والعبارات المقترحة فقد كتبها الذكاء الاصطناعي لدينا. إذا كان هناك ما يقلقك، فاستشر طبيب طفلك.", intro: "هذا ما استندت إليه الإجابة السابقة:", what: "ما يقوله", how: "علاقته بالإجابة", howText: "يدعم النهج العام للإجابة. أما الخطوات والعبارات المقترحة فكتبها الذكاء الاصطناعي لدينا استنادًا إلى هذا النوع من الإرشادات، فهي اقتراحات عملية وليست اقتباسات من البحث.", note: "هذه نصيحة تربوية وليست نصيحة طبية. إذا كان هناك ما يقلقك، استشر طبيب طفلك." },
  "Simplified Chinese": { none: "这个回答没有可展示的经过核实的资料来源，所以我不会凭猜测给出来源。它参考的是儿童发展和儿科方面普遍认可的一般性指导，具体步骤和建议说的话是我们的人工智能写的。如果有任何担心，请咨询孩子的医生。", intro: "上一个回答参考了以下资料：", what: "内容要点", how: "与回答的关系", howText: "它支持回答中的总体方法。具体步骤和建议说的话是我们的人工智能根据这类指导写的，属于实用建议，不是研究原文。", note: "这是育儿建议，不是医疗建议。如有担心，请咨询孩子的医生。" },
  Hindi: { none: "उस जवाब के लिए मेरे पास दिखाने लायक कोई जाँचा हुआ स्रोत नहीं है, इसलिए अंदाज़ा लगाने के बजाय मैं कोई स्रोत नहीं बताऊँगा। यह जवाब बाल विकास और बाल चिकित्सा के सामान्य, व्यापक रूप से स्वीकृत मार्गदर्शन पर आधारित था, और व्यावहारिक कदम व कहने लायक शब्द हमारे AI ने लिखे थे। अगर कोई बात चिंता की लगे, तो अपने बच्चे के डॉक्टर से बात करें।", intro: "पिछला जवाब इन स्रोतों पर आधारित था:", what: "यह क्या कहता है", how: "जवाब से संबंध", howText: "यह जवाब के सामान्य तरीके का समर्थन करता है। खास कदम और बोलने के शब्द हमारे AI ने इसी तरह के मार्गदर्शन से लिखे हैं; ये व्यावहारिक सुझाव हैं, शोध के उद्धरण नहीं।", note: "यह पालन-पोषण की सलाह है, चिकित्सा सलाह नहीं। चिंता हो तो अपने बच्चे के डॉक्टर से बात करें।" },
  Russian: { none: "У меня нет проверенного источника для этого ответа, поэтому я не буду называть источник наугад. Ответ опирался на общие, широко принятые рекомендации по развитию детей и педиатрии, а практические шаги и фразы написал наш ИИ. Если что-то вас беспокоит, обратитесь к врачу ребёнка.", intro: "Вот на что опирался предыдущий ответ:", what: "О чём источник", how: "Как это связано с ответом", howText: "Источник поддерживает общий подход ответа. Конкретные шаги и фразы написал наш ИИ на основе подобных рекомендаций: это практические советы, а не цитаты из исследования.", note: "Это совет по воспитанию, а не медицинская консультация. Если что-то беспокоит, обратитесь к врачу ребёнка." },
  Turkish: { none: "Bu yanıt için gösterebileceğim doğrulanmış bir kaynak yok, bu yüzden tahmin etmek yerine kaynak göstermeyeceğim. Yanıt, çocuk gelişimi ve çocuk sağlığı konusunda genel ve yaygın kabul gören rehberliğe dayanıyordu; pratik adımları ve söylenecek sözleri yapay zekâmız yazdı. Sizi endişelendiren bir şey varsa çocuğunuzun doktoruna danışın.", intro: "Önceki yanıtın dayandığı kaynaklar:", what: "Ne diyor", how: "Yanıtla ilişkisi", howText: "Yanıttaki genel yaklaşımı destekler. Somut adımları ve söylenecek sözleri yapay zekâmız bu tür rehberliğe dayanarak yazdı; bunlar araştırmadan alıntı değil, pratik önerilerdir.", note: "Bu bir ebeveynlik tavsiyesidir, tıbbi tavsiye değildir. Endişeniz varsa çocuğunuzun doktoruna danışın." }
};

function ui(lang) {
  return Object.assign({}, UI.English, UI[lang] || {});
}

// ids: the registry ids shown with the previous answer (sent back by the
// page). Unknown ids are ignored, so a request can never make the bot show
// something that isn't in the registry.
function buildSourcesReply(ids, lang) {
  const t = ui(lang);
  const valid = [...new Set((ids || []).filter((id) => typeof id === "string" && entry(id)))].slice(0, MAX_STUDIES);
  if (!valid.length) return { reply: t.none, studies: [] };
  const blocks = valid.map((id) => {
    const e = entry(id);
    const meta = [e.organization, e.published, e.publication].filter(Boolean).join(" · ");
    const kind = (UI.English.type[e.type] || "Source");
    // The link itself is shown, clickable, in the list under the answer
    // (studies below), so long web addresses don't stretch the bubble.
    return `**${e.title}**\n${kind}. ${meta}${e.authors ? `. ${e.authors}` : ""}\n${t.what}: ${e.summary}`;
  });
  const reply = `${t.intro}\n\n${blocks.join("\n\n")}\n\n${t.how}: ${t.howText}\n\n${t.pages}\n${t.note}`;
  // Exact titles here (not the short labels), so the links match the text above.
  return { reply, studies: valid.map((id) => ({ id, title: `${entry(id).title} (${entry(id).organization})`, url: entry(id).url })) };
}

/* ---------------- Citation and guarantee guard ---------------- */

const URL_RE = /\bhttps?:\/\/\S+|\bwww\.\S+\.\S+/gi;
// "Smith et al. (2019)", "(Smith, 2019)", "Smith and Jones (2010)", "Smith & Lee, 2004"
const AUTHOR_YEAR_RE = /\b[A-Z][A-Za-z'-]+(?:\s+(?:et al\.?|and|&)\s*(?:[A-Z][A-Za-z'-]+)?)?,?\s*\(?\b(19[5-9]\d|20[0-3]\d)\b\)?/g;
const STUDY_CLAIM_RE = /\b(a|one|recent|new|the latest)?\s*(\d{4}\s+)?(study|studies|survey|trial|meta-analysis|research(ers)?)\s+(from|by|at|in|published|found|showed|shows|show|suggests|proved|proves)\b/gi;
const PERCENT_CLAIM_RE = /\b\d{1,3}(\.\d+)?\s?%\s+of\s+(children|kids|parents|toddlers|teens|babies|families)\b/gi;
const GUARANTEE_RE = /\b(guarantee[sd]?|always works|will (definitely|certainly|always) (work|stop|fix)|this will (stop|fix|end|solve)|works every time|100% (effective|of the time)|is proven to)\b/gi;

function findAll(re, text) {
  re.lastIndex = 0;
  const out = [];
  let m;
  while ((m = re.exec(text))) out.push(m[0].trim());
  return out;
}

function checkReply(text) {
  const t = String(text || "");
  const problems = [];
  const urls = findAll(URL_RE, t);
  if (urls.length) problems.push({ kind: "link", items: urls });
  // Ages ("my 2016 car") are unlikely in parenting replies; years after a
  // capitalised name are a citation pattern.
  const cites = findAll(AUTHOR_YEAR_RE, t).filter((c) => !/^(The|This|That|A|An|In|On|By|Since|From|Until|Before|After|January|February|March|April|May|June|July|August|September|October|November|December|Christmas|Easter|Summer|Winter|Spring|Fall|Autumn)\b/.test(c));
  if (cites.length) problems.push({ kind: "citation", items: cites });
  const claims = findAll(STUDY_CLAIM_RE, t);
  if (claims.length) problems.push({ kind: "study_claim", items: claims });
  const pct = findAll(PERCENT_CLAIM_RE, t);
  if (pct.length) problems.push({ kind: "statistic", items: pct });
  // "isn't guaranteed safe" / "there's no guarantee" are honest, not promises.
  const guarantees = findAll(GUARANTEE_RE, t).filter((g) => {
    const i = t.indexOf(g);
    return !/(\bnot|n't|\bno|\bnever|\bcannot)\s+(be\s+)?$/i.test(t.slice(Math.max(0, i - 12), i));
  });
  if (guarantees.length) problems.push({ kind: "guarantee", items: guarantees });
  return problems;
}

function describeProblems(problems) {
  const lines = [];
  for (const p of problems) {
    if (p.kind === "link") lines.push(`Contains a web link (${p.items.join(", ")}). Replies must contain no links; verified references are attached by the app.`);
    if (p.kind === "citation") lines.push(`Contains a citation (${p.items.join(", ")}). Never name authors, papers or years; verified references are attached by the app.`);
    if (p.kind === "study_claim") lines.push(`Claims what "a study"/"research" found (${p.items.join(", ")}). Don't attribute findings to studies; describe the guidance plainly ("many children...", "it often helps to...").`);
    if (p.kind === "statistic") lines.push(`Contains an unsourced statistic (${p.items.join(", ")}). Remove it.`);
    if (p.kind === "guarantee") lines.push(`Promises a result (${p.items.join(", ")}). Never guarantee results; say what may help.`);
  }
  return lines.join("\n");
}

// Last-resort cleanup if a regenerated reply still has a problem: drop
// links, and drop whole sentences that cite or promise.
function stripProblems(text) {
  let t = String(text || "").replace(URL_RE, "").replace(/\(\s*\)/g, "");
  const sentences = t.split(/(?<=[.!?])\s+/);
  const kept = sentences.filter((s) => {
    const p = checkReply(s).filter((x) => x.kind !== "link");
    return p.length === 0;
  });
  t = (kept.length ? kept : sentences).join(" ").replace(/\s{2,}/g, " ").trim();
  return t;
}

module.exports = { orgsOf, selectForQuestion, pickerList,
  REGISTRY,
  entry,
  allIds,
  idsForText,
  selectEvidence,
  passagesFor,
  levelOf,
  LEVEL_LABEL,
  publicStudy,
  isSourceRequest,
  languageOf,
  stripLangPrefix,
  buildSourcesReply,
  checkReply,
  describeProblems,
  stripProblems
};
