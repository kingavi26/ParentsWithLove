const test = require("node:test");
const assert = require("node:assert");
const os = require("os"), path = require("path"), fs = require("fs");
process.env.DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "lib-")), "t.sqlite");
const { db, initDb } = require("../src/db");
if (initDb) initDb();
const lib = require("../src/library-grounded");
const pace = { between: 0, forced: 0, busy: 0, maxBusy: 2 };
const total = lib.status().libraryTotal;
const run = async (getReply) => { const j = await lib.rewriteAll({ getReply, pace }); await j.finished; return lib.status(); };

test("the library rewrite stops when the AI service stays busy, and nothing is lost", async () => {
  let calls = 0;
  const s = await run(async () => { calls++; throw Object.assign(new Error("busy"), { status: 429 }); });
  assert.equal(calls, 3); assert.equal(s.running, false); assert.equal(s.savedTotal, 0);
  assert.doesNotThrow(() => JSON.stringify(s));
});

test("questions that keep their old answer aren't asked again after a restart", async () => {
  let calls = 0;
  const reply = async ({ history }) => { calls++; return calls % 2 ? { kind: "health", reply: "See the doctor.", studies: [] } : { reply: "According to X, " + history[0].content, studies: [{ id: "a", title: "A", url: "https://example.org" }] }; };
  await run(reply); assert.equal(calls, total);
  await run(reply); assert.equal(calls, total);
  const id = db.prepare("SELECT id FROM library_grounded LIMIT 1").get().id;
  lib.useOld(id); await run(reply); assert.equal(calls, total);
});
