// Runs one set of test questions, two at a time, and lists the answers.
(function () {
  const $ = (id) => document.getElementById(id);
  const el = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };
  let sets = null, stop = false;
  async function one(set, c) {
    const box = document.createElement("article");
    box.append(el("h2", c.id + (c.topic ? " (" + c.topic + ")" : "")), el("p", "A good answer: " + c.expect), el("p", "Waiting…"));
    $("t-out").append(box);
    let r, j;
    try {
      r = await fetch("/api/lab/test/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ set, id: c.id }) });
      j = await r.json();
    } catch (e) { j = { error: "No connection." }; }
    box.lastChild.remove();
    if (!j.answers) { box.append(el("p", "ERROR: " + (j.error || "unknown"))); if (/token/i.test(j.error || "")) stop = true; return { error: 1, notes: 0 }; }
    let notes = 0;
    j.answers.forEach((a) => {
      const reply = el("p", a.reply || "(no answer)"); reply.dir = "auto"; reply.style.whiteSpace = "pre-wrap";
      const q = el("p", "Q: " + a.question); q.dir = "auto"; q.style.fontWeight = "700";
      box.append(q, reply, el("p", a.words + " words, " + a.seconds + " s. Sources: " + (a.sources.join(" | ") || "none")));
      a.notes.forEach((n) => { notes++; box.append(el("p", "CHECK: " + n)); });
    });
    return { error: 0, notes };
  }
  async function run(set) {
    const buttons = document.querySelectorAll("[data-set]");
    buttons.forEach((b) => { b.disabled = true; });
    stop = false; $("t-stop").hidden = false; $("t-out").textContent = "";
    let done = 0, errors = 0, notes = 0;
    try {
      if (!sets) sets = await (await fetch("/api/lab/test/questions")).json();
      const list = sets[set].slice(), total = list.length;
      const show = (word) => { $("t-status").textContent = word + " " + done + " of " + total + ". Errors: " + errors + ". Notes to read: " + notes + "."; };
      show("Running:");
      const worker = async () => { while (list.length && !stop) { const x = await one(set, list.shift()); done++; errors += x.error; notes += x.notes; show("Running:"); } };
      await Promise.all([worker(), worker()]);
      show(stop ? "Stopped:" : "Finished:");
    } catch (e) { $("t-status").textContent = "Couldn't start. Please log in again."; }
    buttons.forEach((b) => { b.disabled = false; }); $("t-stop").hidden = true;
  }
  document.querySelectorAll("[data-set]").forEach((b) => b.addEventListener("click", () => run(b.dataset.set)));
  $("t-stop").addEventListener("click", () => { stop = true; });
})();
