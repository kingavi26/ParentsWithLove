(function () {
  var log = document.getElementById("mind-log");
  var form = document.getElementById("mind-form");
  var input = document.getElementById("mind-input");
  var send = document.getElementById("mind-send");
  var history = [];

  function add(role, text, kind) {
    var div = document.createElement("div");
    div.className = "mind-msg mind-" + role + (kind ? " mind-kind-" + kind : "");
    div.setAttribute("dir", "auto");
    div.textContent = text;
    log.appendChild(div);
    div.scrollIntoView({ block: "end", behavior: "smooth" });
    return div;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    add("user", text);
    history.push({ role: "user", content: text });
    input.value = "";
    send.disabled = true;
    var wait = add("assistant", "…");
    fetch("/api/lab/mind-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ history: history })
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        wait.remove();
        if (!x.ok) { add("assistant", x.j.error || "Something went wrong.", "error"); history.pop(); return; }
        add("assistant", x.j.reply, x.j.kind);
        history.push({ role: "assistant", content: x.j.reply });
      })
      .catch(function () { wait.remove(); history.pop(); add("assistant", "Couldn't reach the server. Please try again.", "error"); })
      .then(function () { send.disabled = false; input.focus(); });
  });

  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); }
  });
  document.getElementById("mind-clear").addEventListener("click", function () {
    history = []; log.textContent = ""; input.focus();
  });
})();
