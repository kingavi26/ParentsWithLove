// Tools screen: story time, what to expect at this age, goal tracker and
// calm-down breathing. Server side lives in src/tools.js + src/routes/tools.js.
// Everything from the server is shown with textContent, never innerHTML.
(function () {
  "use strict";

  var screen = document.getElementById("screen-tools");
  if (!screen) return;

  var errorEl = document.getElementById("tools-error");
  var tabs = Array.prototype.slice.call(screen.querySelectorAll(".tools-tab"));
  var optionsLoaded = false;
  var goalLoaded = false;

  function showError(msg) {
    errorEl.textContent = msg || "";
  }

  function api(method, url, body) {
    var opts = { method: method, headers: {} };
    if (body !== undefined) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(body);
    }
    return fetch(url, opts).then(function (res) {
      return res
        .json()
        .catch(function () {
          return {};
        })
        .then(function (data) {
          if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
          return data;
        });
    });
  }

  // Renders plain text from the server: blank lines become paragraphs,
  // lines starting with "- " become list items, and a short line on its
  // own (a label like "Language and communication") becomes a small heading.
  function renderText(el, text) {
    el.textContent = "";
    var blocks = String(text || "").split(/\n\s*\n/);
    blocks.forEach(function (block) {
      var lines = block.split("\n").map(function (l) {
        return l.trim();
      }).filter(Boolean);
      var list = null;
      lines.forEach(function (line) {
        var item = line.match(/^[-•*]\s+(.*)$/);
        if (item) {
          if (!list) {
            list = document.createElement("ul");
            el.appendChild(list);
          }
          var li = document.createElement("li");
          li.textContent = item[1];
          list.appendChild(li);
          return;
        }
        list = null;
        var isLabel = line.length <= 40 && !/[.!?:,]$/.test(line) && lines.length > 1;
        var node = document.createElement(isLabel ? "h3" : "p");
        node.textContent = line;
        el.appendChild(node);
      });
    });
    el.hidden = false;
  }

  function busy(btn, isBusy, label) {
    if (!btn.dataset.label) btn.dataset.label = btn.textContent;
    btn.disabled = isBusy;
    btn.textContent = isBusy ? label : btn.dataset.label;
  }

  // ---------------- tabs ----------------
  function selectTab(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
    showError("");
    if (tab.id !== "tools-tab-breathe") stopBreathing();
  }
  tabs.forEach(function (tab, i) {
    tab.tabIndex = i === 0 ? 0 : -1;
    tab.addEventListener("click", function () {
      selectTab(tab);
    });
    tab.addEventListener("keydown", function (e) {
      var next = null;
      if (e.key === "ArrowRight") next = tabs[(i + 1) % tabs.length];
      if (e.key === "ArrowLeft") next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (next) {
        e.preventDefault();
        next.focus();
        selectTab(next);
      }
    });
  });

  // ---------------- options + first load ----------------
  var storyAge = document.getElementById("story-age");
  var expectAge = document.getElementById("expect-age");

  function loadOptions() {
    if (optionsLoaded) return;
    optionsLoaded = true;
    api("GET", "/api/tools/options")
      .then(function (data) {
        (data.storyAges || []).forEach(function (age) {
          var o = document.createElement("option");
          o.value = String(age);
          o.textContent = String(age);
          if (age === 4) o.selected = true;
          storyAge.appendChild(o);
        });
        (data.milestoneAges || []).forEach(function (a) {
          var o = document.createElement("option");
          o.value = a.id;
          o.textContent = a.label;
          if (a.id === "3y") o.selected = true;
          expectAge.appendChild(o);
        });
      })
      .catch(function (err) {
        optionsLoaded = false;
        showError(err.message);
      });
  }

  document.addEventListener("pwl-tools-shown", function () {
    loadOptions();
    if (!goalLoaded) loadGoal();
  });

  // ---------------- story time ----------------
  var storyGo = document.getElementById("story-go");
  var storyOut = document.getElementById("story-out");
  storyGo.addEventListener("click", function () {
    showError("");
    busy(storyGo, true, "Writing your story…");
    api("POST", "/api/tools/story", { age: Number(storyAge.value), about: document.getElementById("story-about").value })
      .then(function (data) {
        renderText(storyOut, data.text);
      })
      .catch(function (err) {
        showError(err.message);
      })
      .then(function () {
        busy(storyGo, false);
      });
  });

  // ---------------- what to expect ----------------
  var expectGo = document.getElementById("expect-go");
  var expectOut = document.getElementById("expect-out");
  expectGo.addEventListener("click", function () {
    showError("");
    busy(expectGo, true, "Loading…");
    api("POST", "/api/tools/what-to-expect", { ageId: expectAge.value })
      .then(function (data) {
        renderText(expectOut, data.text);
      })
      .catch(function (err) {
        showError(err.message);
      })
      .then(function () {
        busy(expectGo, false);
      });
  });

  // ---------------- goal tracker ----------------
  var goalSetRow = document.getElementById("goal-set-row");
  var goalText = document.getElementById("goal-text");
  var goalBody = document.getElementById("goal-body");
  var goalTitle = document.getElementById("goal-title");
  var goalDays = document.getElementById("goal-days");
  var goalNote = document.getElementById("goal-note");
  var goalOut = document.getElementById("goal-out");
  var rateBtns = Array.prototype.slice.call(screen.querySelectorAll(".goal-rate"));
  var RATING_WORDS = { good: "Good", ok: "OK", hard: "Hard" };

  // Today's date as the server stores it (UTC, YYYY-MM-DD), to show which
  // button was already pressed today.
  function todayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  function renderGoal(goal) {
    goalLoaded = true;
    if (!goal) {
      goalSetRow.hidden = false;
      goalBody.hidden = true;
      return;
    }
    goalSetRow.hidden = true;
    goalBody.hidden = false;
    goalTitle.textContent = goal.goal;
    var byDay = {};
    (goal.log || []).forEach(function (e) {
      if (e && e.day) byDay[e.day] = e;
    });
    goalDays.textContent = "";
    for (var i = 13; i >= 0; i--) {
      var d = new Date(Date.now() - i * 86400000);
      var key = d.toISOString().slice(0, 10);
      var entry = byDay[key];
      var cell = document.createElement("span");
      cell.className = "goal-day" + (entry ? " is-" + entry.rating : "");
      cell.textContent = String(d.getUTCDate());
      cell.title = key + (entry ? ": " + RATING_WORDS[entry.rating] + (entry.note ? " (" + entry.note + ")" : "") : ": no check-in");
      goalDays.appendChild(cell);
    }
    var today = byDay[todayKey()];
    rateBtns.forEach(function (b) {
      b.setAttribute("aria-pressed", today && today.rating === b.getAttribute("data-rating") ? "true" : "false");
    });
    if (today && document.activeElement !== goalNote) goalNote.value = today.note || "";
  }

  function loadGoal() {
    api("GET", "/api/tools/goal")
      .then(function (data) {
        renderGoal(data.goal);
      })
      .catch(function (err) {
        showError(err.message);
      });
  }

  var goalSet = document.getElementById("goal-set");
  goalSet.addEventListener("click", function () {
    showError("");
    busy(goalSet, true, "Saving…");
    api("POST", "/api/tools/goal", { goal: goalText.value })
      .then(function (data) {
        goalOut.hidden = true;
        goalNote.value = "";
        renderGoal(data.goal);
      })
      .catch(function (err) {
        showError(err.message);
      })
      .then(function () {
        busy(goalSet, false);
      });
  });
  goalText.addEventListener("keydown", function (e) {
    if (e.key === "Enter") goalSet.click();
  });

  rateBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      showError("");
      api("POST", "/api/tools/goal/day", { rating: btn.getAttribute("data-rating"), note: goalNote.value })
        .then(function (data) {
          renderGoal(data.goal);
        })
        .catch(function (err) {
          showError(err.message);
        });
    });
  });

  document.getElementById("goal-change").addEventListener("click", function () {
    goalText.value = goalTitle.textContent;
    goalSetRow.hidden = false;
    goalText.focus();
  });

  var goalAdvice = document.getElementById("goal-advice");
  goalAdvice.addEventListener("click", function () {
    showError("");
    busy(goalAdvice, true, "Thinking…");
    api("POST", "/api/tools/goal/advice", {})
      .then(function (data) {
        renderText(goalOut, data.text);
      })
      .catch(function (err) {
        showError(err.message);
      })
      .then(function () {
        busy(goalAdvice, false);
      });
  });

  // ---------------- calm-down breathing ----------------
  // In for 4 seconds, out for 4 seconds, for 5 rounds. The circle's size
  // change is a CSS transition (styles.css); with reduced motion it stays
  // still and only the words change.
  var ball = document.getElementById("breathe-ball");
  var word = document.getElementById("breathe-word");
  var breatheGo = document.getElementById("breathe-go");
  var breatheTimer = null;

  function stopBreathing() {
    if (breatheTimer) clearTimeout(breatheTimer);
    breatheTimer = null;
    ball.classList.remove("is-big");
    breatheGo.textContent = "Start";
  }

  breatheGo.addEventListener("click", function () {
    if (breatheTimer) {
      stopBreathing();
      word.textContent = "Ready?";
      return;
    }
    breatheGo.textContent = "Stop";
    var step = 0;
    var total = 10;
    function tick() {
      if (step >= total) {
        stopBreathing();
        word.textContent = "Well done. How do you feel now?";
        return;
      }
      var breatheIn = step % 2 === 0;
      ball.classList.toggle("is-big", breatheIn);
      word.textContent = breatheIn ? "Breathe in…" : "Breathe out…";
      step += 1;
      breatheTimer = setTimeout(tick, 4000);
    }
    tick();
  });
})();
