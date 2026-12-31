// Library answers rewritten from the checked sources (Shahrokh, 30 Dec 2026:
// "everything according to the sources, nothing made up"). The admin starts
// a rewrite from /lab/library; each question is answered by the source-first
// chatbot and saved here. The public library (/question-library.json) then
// shows the saved answer and its sources in place of the old one. Questions
// with no checked source, or that now go to the doctor, keep their old answer.
const fs = require("fs");
const path = require("path");
const { db } = require("./db");

const LIB_PATH = path.join(__dirname, "..", "public", "question-library.json");
function libraryItems() { return JSON.parse(fs.readFileSync(LIB_PATH, "utf8")); }

function savedRows() {
  try { return db.prepare("SELECT id, answer, studies FROM library_grounded").all(); } catch (e) { return []; }
}

// The public library: old answers, with the saved source-first ones in place.
function mergedLibrary() {
  const rows = new Map(savedRows().map((r) => [r.id, r]));
  return libraryItems().map((item) => {
    const r = rows.get(item.id);
    if (!r) return item;
    let studies = [];
    try { studies = JSON.parse(r.studies) || []; } catch (e) {}
    return { ...item, a: r.answer, refs: studies.map((s) => s.id), refList: studies.map((s) => [s.title, s.url, s.levelLabel || ""]), grounded: true };
  });
}

const job = { running: false, done: 0, total: 0, saved: 0, kept: 0, failed: 0, startedAt: null, finishedAt: null };

async function rewriteAll({ getReply, force }) {
  if (job.running) return job;
  const items = libraryItems();
  const have = new Set(savedRows().map((r) => r.id));
  const todo = items.filter((i) => force || !have.has(i.id));
  Object.assign(job, { running: true, done: 0, total: todo.length, saved: 0, kept: 0, failed: 0, startedAt: new Date().toISOString(), finishedAt: null });
  const save = db.prepare("INSERT INTO library_grounded (id, answer, studies) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET answer = excluded.answer, studies = excluded.studies, created_at = datetime('now')");
  (async () => {
    for (const item of todo) {
      try {
        const out = await getReply({ history: [{ role: "user", content: item.q }], familyState: { children: [], topics_discussed: [], notes: [] }, grounding: true });
        const studies = (out.studies || []).filter((s) => s && s.id && s.url);
        if (out.kind === "health" || !studies.length || !out.reply) job.kept++;
        else { save.run(item.id, out.reply, JSON.stringify(studies.map((s) => ({ id: s.id, title: s.title, url: s.url, levelLabel: s.levelLabel || "" })))); job.saved++; }
      } catch (err) {
        console.error("[pwl7] library rewrite failed for", item.id, err.message);
        job.failed++;
      }
      job.done++;
    }
    job.running = false;
    job.finishedAt = new Date().toISOString();
  })();
  return job;
}

function useOld(id) { db.prepare("DELETE FROM library_grounded WHERE id = ?").run(String(id)); }
function status() { return { ...job, savedTotal: savedRows().length, libraryTotal: libraryItems().length }; }

module.exports = { mergedLibrary, rewriteAll, useOld, status };
