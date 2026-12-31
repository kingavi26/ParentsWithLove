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
  // Side by side: the same question to today's writer and to one that thinks less.
  async function ask(set, id, writer) {
    try {
      const r = await fetch("/api/lab/test/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ set, id, writer }) });
      return await r.json();
    } catch (e) { return { error: "No connection." }; }
  }
  async function compare() {
    const buttons = document.querySelectorAll("[data-set], #t-compare");
    buttons.forEach((b) => { b.disabled = true; });
    stop = false; $("t-stop").hidden = false; $("t-out").textContent = "";
    const time = { today: [], quick: [] };
    const avg = (a) => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : "-";
    let done = 0, errors = 0;
    try {
      if (!sets) sets = await (await fetch("/api/lab/test/questions")).json();
      const list = sets.compare.slice();
      const show = (word) => { $("t-status").textContent = word + " " + done + " of " + sets.compare.length + ". Errors: " + errors + ". Average seconds: today " + avg(time.today) + ", quicker " + avg(time.quick) + "."; };
      show("Running:");
      while (list.length && !stop) {
        const [set, id] = list.shift();
        const box = document.createElement("article");
        box.append(el("h2", id), el("p", "Waiting…"));
        $("t-out").append(box);
        const both = await Promise.all([ask(set, id, "today"), ask(set, id, "quick")]);
        box.lastChild.remove();
        both.forEach((j, n) => {
          const key = n ? "quick" : "today";
          box.append(el("h3", n ? "Quicker writer" : "Today's writer"));
          if (!j.answers) { errors++; box.append(el("p", "ERROR: " + (j.error || "unknown"))); if (/token/i.test(j.error || "")) stop = true; return; }
          j.answers.forEach((a) => {
            time[key].push(a.seconds);
            const q = el("p", "Q: " + a.question), reply = el("p", a.reply || "(no answer)");
            q.dir = reply.dir = "auto"; q.style.fontWeight = "700"; reply.style.whiteSpace = "pre-wrap";
            box.append(q, reply, el("p", a.words + " words, " + a.seconds + " s (" + (a.steps || []).map((s) => s.step + " " + s.seconds).join(", ") + "). Sources: " + (a.sources.join(" | ") || "none")));
            a.notes.forEach((x) => box.append(el("p", "CHECK: " + x)));
          });
        });
        done++; show("Running:");
      }
      show(stop ? "Stopped:" : "Finished:");
    } catch (e) { $("t-status").textContent = "Couldn't start. Please log in again."; }
    buttons.forEach((b) => { b.disabled = false; }); $("t-stop").hidden = true;
  }
  async function run(set) {
    const buttons = document.querySelectorAll("[data-set], #t-compare");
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
  $("t-compare").addEventListener("click", compare);
  $("t-stop").addEventListener("click", () => { stop = true; });
})();
