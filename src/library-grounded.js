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
  try { return db.prepare("SELECT id, answer, studies, review_status, reviewer, review_note, reviewed_at FROM library_grounded").all(); } catch (e) { return []; }
}

// The public library: old answers, with the saved source-first ones in place.
// A rejected answer comes off the site at once (the old answer shows) and the
// automatic rewrite leaves it alone. An approved one shows who reviewed it.
// With admin, every row's review details come along, rejected ones included.
function mergedLibrary({ admin = false } = {}) {
  const rows = new Map(savedRows().map((r) => [r.id, r]));
  return libraryItems().map((item) => {
    const r = rows.get(item.id);
    if (!r) return item;
    let studies = [];
    try { studies = JSON.parse(r.studies) || []; } catch (e) {}
    const review = { status: r.review_status || "published", reviewer: r.reviewer || "", note: r.review_note || "", at: r.reviewed_at || "", answer: r.answer, refList: studies.map((s) => [s.title, s.url, s.levelLabel || ""]) };
    if (review.status === "rejected") return admin ? { ...item, review } : item;
    const out = { ...item, a: r.answer, refs: studies.map((s) => s.id), refList: review.refList, grounded: true };
    if (review.status === "approved") { out.reviewed = true; out.reviewedBy = review.reviewer; }
    else out.reviewed = false;
    if (admin) out.review = review;
    return out;
  });
}

function setReview(id, status, reviewer, note) {
  if (!["approved", "rejected", "published"].includes(status)) throw new Error("bad status");
  const r = db.prepare("UPDATE library_grounded SET review_status = ?, reviewer = ?, review_note = ?, reviewed_at = datetime('now') WHERE id = ?")
    .run(status, String(reviewer || "").slice(0, 120), String(note || "").slice(0, 2000), String(id));
  return r.changes > 0;
}

const job = { running: false, done: 0, total: 0, saved: 0, kept: 0, failed: 0, startedAt: null, finishedAt: null };

// The rewrite shares the AI service's limit with people who are chatting (code
// 429 on the private pages, 30 Dec 2026), so it goes slowly: one question at a
// time with a pause between them. When the service says it is busy, it stops
// for a while, and after a few such stops it ends until the next start.
const PACE = { between: 45 * 1000, forced: 10 * 1000, busy: 15 * 60 * 1000, maxBusy: 4 };
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
function keptIds() { try { return db.prepare("SELECT id FROM library_kept").all().map((r) => r.id); } catch (e) { return []; } }
function keepOld(id) { db.prepare("INSERT OR IGNORE INTO library_kept (id) VALUES (?)").run(String(id)); }

async function rewriteAll({ getReply, force, pace = PACE }) {
  if (job.running) return job;
  const items = libraryItems();
  const have = new Set([...savedRows().map((r) => r.id), ...keptIds()]);
  const todo = items.filter((i) => force || !have.has(i.id));
  Object.assign(job, { running: true, done: 0, total: todo.length, saved: 0, kept: 0, failed: 0, startedAt: new Date().toISOString(), finishedAt: null });
  const save = db.prepare("INSERT INTO library_grounded (id, answer, studies) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET answer = excluded.answer, studies = excluded.studies, review_status = 'published', reviewer = NULL, review_note = NULL, reviewed_at = NULL, created_at = datetime('now')");
  job.finished = (async () => {
    let busy = 0;
    for (let n = 0; n < todo.length; n++) {
      const item = todo[n];
      if (n) await pause(force ? pace.forced : pace.between);
      try {
        const out = await getReply({ history: [{ role: "user", content: item.q }], familyState: { children: [], topics_discussed: [], notes: [] }, grounding: true });
        const studies = (out.studies || []).filter((s) => s && s.id && s.url);
        if (out.kind === "health" || !studies.length || !out.reply) { keepOld(item.id); job.kept++; }
        else { save.run(item.id, out.reply, JSON.stringify(studies.map((s) => ({ id: s.id, title: s.title, url: s.url, levelLabel: s.levelLabel || "" })))); job.saved++; }
      } catch (err) {
        if (err && err.status === 429) {
          if (++busy > pace.maxBusy) { console.error("[pwl7] library rewrite stopped: the AI service is busy"); break; }
          await pause(pace.busy);
          n--;
          continue;
        }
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

function useOld(id) { db.prepare("DELETE FROM library_grounded WHERE id = ?").run(String(id)); keepOld(id); }
function status() {
  const rows = savedRows();
  const count = (st) => rows.filter((r) => (r.review_status || "published") === st).length;
  const { finished, ...shown } = job;
  return { ...shown, savedTotal: rows.length - count("rejected"), approved: count("approved"), rejected: count("rejected"), libraryTotal: libraryItems().length };
}

module.exports = { mergedLibrary, rewriteAll, useOld, setReview, status };
