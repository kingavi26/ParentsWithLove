// Audit of the 356 ready-made answers (public/question-library.json) and
// the references shown with them. Run with: node tests/audit-library.js
// Prints a report and exits 1 if anything must be fixed before release.
//
// Checks, per answer:
//  - no links, author-year citations, "a study found" claims, made-up
//    statistics or guarantees in the answer text (same guard as the AI)
//  - no harsh discipline suggested (spanking, threats, shaming) unless it
//    is being advised against
//  - the sexual-topics guard doesn't block a question we answer ourselves
//  - each question has an age group, a topic, and references that exist
//    in the verified registry with the same link
//  - near-duplicate questions (same wording after normalising)
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const evidence = require("../src/evidence");
const { isSexualContent } = require("../src/sexual-content-guard");

const ROOT = path.join(__dirname, "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "public/question-library.json"), "utf8"));
const js = fs.readFileSync(path.join(ROOT, "public/landing-library.js"), "utf8");
function grab(name) {
  const m = js.match(new RegExp("var " + name + " = ([\\s\\S]*?\\n  \\]|[\\s\\S]*?\\n  \\});"));
  return vm.runInNewContext("(" + m[1].replace(/;$/, "") + ")");
}
const REFS = grab("REFS");
const TOPIC_REFS = grab("TOPIC_REFS");

const must = []; // release blockers
const review = []; // worth a human look, not blockers
const HARSH = /\b(spank\w*|smack\w*|slap\w*|threaten\w*|shame\w*|humiliat\w*|wash (his|her|their) mouth|cold shower)\b/i;
const NEGATED = /\b(no|not|never|avoid|don't|do not|without|instead of|rather than|stop)\b[^.]{0,60}$/i;

const seen = new Map();
const norm = (q) => q.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\b(my|the|a|an|is|and|to)\b/g, "").replace(/\s+/g, " ").trim();

for (const item of data) {
  const where = `${item.id} "${item.q.slice(0, 60)}"`;
  for (const p of evidence.checkReply(item.a)) must.push(`${where}: ${p.kind} -> ${p.items.join(" | ")}`);

  item.a.split(/(?<=[.!?])\s+|\n+/).forEach((s) => {
    const m = s.match(HARSH);
    if (m && !NEGATED.test(s.slice(0, m.index + m[0].length))) review.push(`${where}: mentions "${m[0]}" — check it's advised against: ${s.trim().slice(0, 140)}`);
  });

  if (typeof isSexualContent === "function" && isSexualContent(item.q)) review.push(`${where}: the sexual-topics guard would block this question if typed into the chat`);

  if (!item.age) must.push(`${where}: no age group`);
  if (!item.topic) must.push(`${where}: no topic`);
  const refs = TOPIC_REFS[item.topic] || [];
  if (!refs.length) review.push(`${where}: topic "${item.topic}" shows no references`);
  for (const id of refs) {
    const e = evidence.entry(id);
    if (!e) must.push(`${where}: reference "${id}" is not in the verified registry`);
    else if (REFS[id] && REFS[id][1] !== e.url) must.push(`${where}: reference "${id}" link differs from registry (${REFS[id][1]} vs ${e.url})`);
  }
  if (item.src && !/^https:\/\//.test(item.src)) must.push(`${where}: source link is not https: ${item.src}`);

  const k = norm(item.q);
  if (seen.has(k)) review.push(`${where}: same question as ${seen.get(k)}`);
  else seen.set(k, item.id);
}

// Every page reference must be in the registry with the same link.
for (const [id, [label, url]] of Object.entries(REFS)) {
  const e = evidence.entry(id);
  if (!e) must.push(`page reference "${id}" (${label}) is not in the verified registry`);
  else if (e.url !== url) must.push(`page reference "${id}" link differs from registry: ${url} vs ${e.url}`);
}

const srcs = {};
data.forEach((d) => { if (d.src) srcs[d.src] = (srcs[d.src] || 0) + 1; });

console.log(`Audited ${data.length} answers, ${Object.keys(REFS).length} page references, ${Object.keys(srcs).length} distinct source links.`);
console.log(`Must fix: ${must.length}`);
must.forEach((m) => console.log("  ✗ " + m));
console.log(`For a human look: ${review.length}`);
review.forEach((m) => console.log("  • " + m));
if (process.argv.includes("--sources")) Object.entries(srcs).sort((a, b) => b[1] - a[1]).forEach(([u, n]) => console.log(`  ${n}  ${u}`));
process.exit(must.length ? 1 : 0);
