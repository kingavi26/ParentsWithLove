// Picks the references shown under each of the 356 ready-made answers
// (public/question-library.json, field "refs"). Before Dec 2026 every
// answer showed its whole topic's list, so e.g. a question about lockdown
// drills (topic "school") showed the ADHD guideline. Now a reference is
// shown only if the parent's QUESTION is about what that reference covers
// (same rules as the chatbot, src/evidence.js). If no rule fits, the
// answer shows none: no reference beats an unrelated one.
// Run: node scripts/assign-library-refs.js   (rewrites the "refs" fields)
const fs = require("fs");
const path = require("path");
const evidence = require("../src/evidence");
const file = path.join(__dirname, "..", "public", "question-library.json");
const data = JSON.parse(fs.readFileSync(file, "utf8"));
// eslint-disable-next-line no-unused-vars
const TOPIC_REFS = {
  disability: ["dd", "iep", "ndss", "hearing", "actearly"],
  sleep: ["aasm", "mindell", "safesleep", "melatonin"],
  behavior: ["gottman", "abct", "discipline", "tantrum"],
  emotions: ["gottman", "naming", "bigemo", "space"],
  adhd: ["adhd", "abct", "dweck"],
  autism: ["autism", "ndbi", "actearly"],
  development: ["actearly", "serve", "cdctips"],
  feeding: ["picky", "cdctips"],
  toileting: ["potty"],
  screens: ["media", "aasm"],
  school: ["dweck", "adhd", "bully"],
  safety: ["safesleep", "fever", "discipline"],
  health: ["fever", "actearly"],
  teens: ["media", "space", "bully"],
  social: ["bully", "abct", "gottman"],
  family_changes: ["gottman", "bigemo", "discipline"]
};
const MAX = 4;
let none = 0;
for (const item of data) {
  let refs = evidence.idsForText(item.q);
  // Safe sleep is about babies' sleep: only when the question is about a baby AND sleep.
  if (refs.includes("safesleep") && !/sleep|crib|bassinet|nap/i.test(item.q)) refs = refs.filter((r) => r !== "safesleep");
  // Serve and return is about early brain development through back-and-forth play and talk.
  if (refs.includes("serve") && !/develop|speech|language|milestone|talking|start talking|begin talking|words yet|no words/i.test(item.q)) refs = refs.filter((r) => r !== "serve");
  // The SPACE program is about a CHILD's anxiety, not a parent's worry.
  if (refs.includes("space") && !/anxi|fear|afraid|scared|nervous|shy|separation|phobia|panic|clingy/i.test(item.q)) refs = refs.filter((r) => r !== "space");
  // Tantrum research is about daytime anger outbursts, not night terrors or a baby's crying.
  if (refs.includes("tantrum") && !/tantrum|meltdown|outburst|rage|anger|angry|violent|aggress/i.test(item.q)) refs = refs.filter((r) => r !== "tantrum");
  if (/night|wake|wakes|waking|asleep|sleep/i.test(item.q)) refs = refs.filter((r) => !["gottman", "naming", "tantrum"].includes(r));
  // Vaccines don't cause autism; autism-therapy research isn't the source for that answer.
  if (/vaccin|immuni[sz]/i.test(item.q)) refs = refs.filter((r) => !["autism", "ndbi"].includes(r));
  // SIDS is about safe infant sleep, not grief.
  if (/\bSIDS\b|sudden infant death/i.test(item.q)) refs = ["safesleep"];
  // Medicines for ADHD and similar aren't substance misuse.
  if (/treat|prescri|medicat|adderall|ritalin/i.test(item.q)) refs = refs.filter((r) => r !== "talkthey");
  // "Lies about brushing his teeth" is about lying, not dental care.
  if (refs.includes("lying")) refs = refs.filter((r) => r !== "teeth");
  // Crisis questions point to people, not papers: only the 988 crisis line
  // and the self-injury guide for parents.
  if (/suicid|kill (him|her|them)sel|self-harm|cutting (him|her|them)sel|wants? to die|wanting to die/i.test(item.q)) refs = refs.filter((r) => ["crisis988", "selfharm"].includes(r));
  if (/suicid|kill (him|her|them)sel|wants? to die|wanting to die/i.test(item.q) && !refs.includes("crisis988")) refs = ["crisis988"];
  // The ADHD guideline is for diagnosed or suspected ADHD, not any very active child.
  if (refs.includes("adhd") && !/adhd|\badd\b/i.test(item.q)) refs = refs.filter((r) => r !== "adhd" && r !== "abct");
  // Bedwetting isn't a sleep-behavior problem.
  if (/wet(s|ting)? the bed|bed-?wetting/i.test(item.q)) refs = refs.filter((r) => !["mindell", "aasm"].includes(r));
  // Night terrors and nightmares: only the general sleep guidance.
  if (/terror|nightmare/i.test(item.q) && refs.includes("mindell")) refs = refs.filter((r) => r !== "mindell");
  // Babies and toddlers: special-education plans (IEPs) start at school age.
  if (["baby", "toddler"].includes(item.age)) refs = refs.filter((r) => r !== "iep");
  // Babies: sleep-amount guidance starts at 4 months; behavioral sleep research is about night waking.
  if (item.age === "baby" && refs.includes("safesleep")) refs = refs.filter((r) => r !== "aasm" && (r !== "mindell" || /wake|night/i.test(item.q)));
  // Library-only wording the chat rules don't cover ("won't go to bed").
  if (!refs.length && !/wet(s|ting)? the bed|bed-?wetting/i.test(item.q) && /\bbed\b|bedroom at night|stay in (his|her|their) (own )?room/i.test(item.q)) refs = ["mindell", "aasm"];
  // Newborns: only the infant safe-sleep guideline applies; the others cover older babies and children.
  if (/newborn/i.test(item.q) && refs.some((r) => ["aasm", "mindell"].includes(r))) refs = ["safesleep"];
  // Babies: tantrum, discipline and praise research is about older children.
  if (item.age === "baby") refs = refs.filter((r) => !["tantrum", "discipline", "abct", "dweck", "naming", "gottman"].includes(r));
  // No reference beats an unrelated one: nothing is filled in from the
  // topic or the answer's wording (tried that: it attached the fever page
  // to a diaper-rash answer and the bullying site to a coming-out one).
  item.refs = refs.slice(0, MAX);
  if (!item.refs.length) none++;
}
fs.writeFileSync(file, JSON.stringify(data));
console.log(`Assigned references to ${data.length} answers; ${none} show none (no reference fits closely).`);
