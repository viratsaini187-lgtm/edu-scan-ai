/* EDU-SCAN AI — Games Pack 2: four more fast, offline brain-training games.
   Number Ninja · Pattern Pulse · Science Scramble · Unit Duel
   All scores flow through EDU.Extras.recordGame() so XP, missions, best scores
   and achievements stay in sync with the rest of the app. */
window.EDU = window.EDU || {};

(function () {
  const ri = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
  const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
  const uniq = a => [...new Set(a)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  function grant(key, pts) {
    if (pts <= 0 || !window.EDU.Store) return;
    if (window.EDU.Extras && EDU.Extras.recordGame) EDU.Extras.recordGame(key, pts);
    else {
      EDU.Store.addGamePoints(pts);
      if (window.EDU.refreshGameCards) EDU.refreshGameCards();
    }
  }

  const timers = new Set(), intervals = new Set();
  function later(fn, ms) { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; }
  function every(fn, ms) { const id = setInterval(fn, ms); intervals.add(id); return id; }
  function clearMine() {
    timers.forEach(clearTimeout); timers.clear();
    intervals.forEach(clearInterval); intervals.clear();
  }
  const prevCleanup = window.EDU.Games && EDU.Games.cleanup;
  function fullCleanup() { clearMine(); if (prevCleanup) prevCleanup(); }

  const head = (title, sub, right) => `
    <div class="g-stage-head">
      <div><b>${title}</b> <span class="hint">${sub}</span></div>
      <div class="g-score">${right || ""}</div>
    </div>`;
  const backBtn = `<div class="row-end"><button class="btn ghost small" data-exit>Back to games</button></div>`;
  function wire(exit) {
    document.querySelectorAll("#gameStage [data-exit]").forEach(b => b.onclick = exit);
  }

  /* ============================================================
     1. Number Ninja — 45-second mental-math blitz
     ============================================================ */
  function numberNinja(stage, onExit) {
    clearMine();
    let scoreVal = 0, streak = 0, bestStreak = 0, timeLeft = 45, locked = false, q = null, ended = false;

    function exit() { clearMine(); onExit(); }
    function makeQ() {
      const type = ri(0, 5);
      let text, ans, hint;
      if (type === 0) { const a = ri(12, 49), b = ri(11, 39); text = `${a} + ${b}`; ans = a + b; hint = "addition"; }
      else if (type === 1) { const a = ri(45, 99), b = ri(12, 44); text = `${a} − ${b}`; ans = a - b; hint = "subtraction"; }
      else if (type === 2) { const a = ri(3, 12), b = ri(3, 12); text = `${a} × ${b}`; ans = a * b; hint = "multiplication"; }
      else if (type === 3) { const a = ri(11, 25); text = `${a}²`; ans = a * a; hint = "square"; }
      else if (type === 4) { const p = [10, 20, 25, 50][ri(0, 3)], n = ri(4, 20) * 10; text = `${p}% of ${n}`; ans = Math.round(n * p / 100); hint = "percentage"; }
      else { const b = ri(3, 12), ansQ = ri(4, 15), a = b * ansQ; text = `${a} ÷ ${b}`; ans = ansQ; hint = "division"; }
      const set = new Set([ans]);
      while (set.size < 4) {
        const delta = ri(1, 9) * (ri(0, 1) ? 1 : -1);
        const cand = ans + (ri(0, 2) === 0 ? delta * 2 : delta);
        if (cand >= 0 && cand !== ans) set.add(cand);
      }
      return { text, ans, hint, opts: shuffle([...set]) };
    }

    function tick() {
      timeLeft--;
      const t = stage.querySelector(".g-timer");
      if (t) t.textContent = "⏱ " + Math.max(0, timeLeft) + "s";
      if (timeLeft <= 0) end();
    }

    function render() {
      q = makeQ();
      stage.innerHTML = `
        ${head("Number Ninja", q.hint + " · pick the answer fast", `<span class="streak">🔥 streak ${streak}</span> · <span class="g-timer">⏱ ${timeLeft}s</span> · ${scoreVal} pts`)}
        <p class="ninja-q">${q.text} <span>= ?</span></p>
        <div class="options ninja-opts">
          ${q.opts.map((o, i) => `<button type="button" class="opt" data-o="${o}"><span class="key">${i + 1}</span>${o}</button>`).join("")}
        </div>
        ${backBtn}`;
      wire(exit);
      stage.querySelectorAll(".opt").forEach(el => el.onclick = () => choose(el));
    }

    function choose(el) {
      if (locked || ended) return;
      locked = true;
      const ok = Number(el.dataset.o) === q.ans;
      el.classList.add(ok ? "correct" : "wrong");
      if (ok) { scoreVal += 10 + streak * 2; streak++; bestStreak = Math.max(bestStreak, streak); }
      else {
        streak = 0;
        stage.querySelectorAll(".opt").forEach(o => { if (Number(o.dataset.o) === q.ans) o.classList.add("correct"); });
      }
      later(() => { locked = false; if (!ended && timeLeft > 0) render(); }, ok ? 260 : 620);
    }

    function end() {
      if (ended) return;
      ended = true; clearMine();
      const earned = Math.max(1, Math.floor(scoreVal / 10));
      grant("numberNinja", earned);
      if (scoreVal >= 100 && window.EDU.Motion) EDU.Motion.confetti();
      stage.innerHTML = `
        ${head("Time's up!", "", `${scoreVal} pts · best streak ${bestStreak}`)}
        <p>Your mental arithmetic is sharper. Added <b>+${earned} XP</b> to your recovery total.</p>
        <div class="row-end"><button class="btn primary" data-again>Play again</button><button class="btn ghost" data-exit>Back to games</button></div>`;
      wire(exit);
      stage.querySelector("[data-again]").onclick = () => { scoreVal = 0; streak = 0; bestStreak = 0; timeLeft = 45; locked = false; ended = false; start(); render(); };
    }

    function start() { every(tick, 1000); }
    start(); render();
  }

  /* ============================================================
     2. Pattern Pulse — find the next term in the sequence
     ============================================================ */
  function patternPulse(stage, onExit) {
    clearMine();
    const TOTAL = 8;
    let round = 0, correctCount = 0, locked = false, item = null;

    function exit() { clearMine(); onExit(); }

    function makePattern() {
      const kind = ri(0, 4);
      let seq = [], ans, label;
      if (kind === 0) { // arithmetic
        const a = ri(2, 12), d = ri(2, 9);
        for (let i = 0; i < 5; i++) seq.push(a + i * d);
        ans = seq.pop(); label = `Add ${d} each step`;
      } else if (kind === 1) { // geometric
        const a = ri(1, 4), r = ri(2, 3);
        for (let i = 0; i < 5; i++) seq.push(a * Math.pow(r, i));
        ans = seq.pop(); label = `Multiply by ${r} each step`;
      } else if (kind === 2) { // squares
        const a = ri(2, 7);
        for (let i = 0; i < 5; i++) seq.push((a + i) * (a + i));
        ans = seq.pop(); label = `Consecutive squares: n²`;
      } else if (kind === 3) { // alternating additions
        const a = ri(1, 6), d1 = ri(2, 5), d2 = ri(6, 11);
        seq.push(a);
        for (let i = 0; i < 4; i++) seq.push(seq[seq.length - 1] + (i % 2 === 0 ? d1 : d2));
        ans = seq.pop(); label = `Alternating +${d1}, +${d2}`;
      } else { // multiply & add
        const a = ri(1, 5), m = ri(2, 3), c = ri(1, 4);
        for (let i = 0; i < 5; i++) seq.push(a);
        for (let i = 0; i < 4; i++) seq.push(seq[seq.length - 1] * m + c);
        seq = seq.slice(0, 5); ans = seq.pop(); label = `×${m}, then +${c}`;
      }
      const opts = new Set([ans]);
      while (opts.size < 4) {
        const off = ri(1, 6) * (ri(0, 1) ? 1 : -1) * (ri(0, 2) === 0 ? 1 : ri(2, 4));
        if (ans + off > 0 && ans + off !== ans) opts.add(ans + off);
      }
      return { seq, ans, label, opts: shuffle([...opts]) };
    }

    function render() {
      if (round >= TOTAL) return finish();
      item = makePattern(); locked = false;
      stage.innerHTML = `
        ${head("Pattern Pulse", "what comes next?", `Round ${round + 1}/${TOTAL} · Score ${correctCount}`)}
        <div class="pattern-seq">${item.seq.map(n => `<span class="p-term">${n}</span>`).join('<span class="p-arrow">→</span>')}<span class="p-term p-q">?</span></div>
        <div class="options ninja-opts">
          ${item.opts.map((o, i) => `<button type="button" class="opt" data-o="${o}"><span class="key">${i + 1}</span>${o}</button>`).join("")}
        </div>
        <div id="patFb" class="alt-note hidden"></div>
        ${backBtn}`;
      wire(exit);
      stage.querySelectorAll(".opt").forEach(el => el.onclick = () => pick(el));
    }

    function pick(el) {
      if (locked) return;
      locked = true;
      const ok = Number(el.dataset.o) === item.ans;
      el.classList.add(ok ? "correct" : "wrong");
      if (!ok) stage.querySelectorAll(".opt").forEach(o => { if (Number(o.dataset.o) === item.ans) o.classList.add("correct"); });
      if (ok) correctCount++;
      const fb = stage.querySelector("#patFb");
      fb.classList.remove("hidden");
      fb.innerHTML = `<b>${ok ? "✅ Correct!" : "❌ The answer is " + item.ans}</b> ${item.label}.`;
      later(() => { round++; render(); }, ok ? 950 : 1700);
    }

    function finish() {
      const earned = Math.max(2, correctCount * 2);
      grant("patternPulse", earned);
      if (correctCount >= 6 && window.EDU.Motion) EDU.Motion.confetti();
      stage.innerHTML = `
        ${head("Pattern Pulse — complete", "", `${correctCount}/${TOTAL} correct (+${earned} XP)`)}
        <p>Spotting number patterns is the core of algebraic reasoning. Score saved to your progress.</p>
        <div class="row-end"><button class="btn primary" data-again>Play again</button><button class="btn ghost" data-exit>Back to games</button></div>`;
      wire(exit);
      stage.querySelector("[data-again]").onclick = () => { round = 0; correctCount = 0; render(); };
    }
    render();
  }

  /* ============================================================
     3. Science Scramble — unscramble the key term
     ============================================================ */
  const WORDS = [
    ["ACCELERATION", "Rate of change of velocity (vector quantity)"],
    ["MOMENTUM", "Mass × velocity; conserved when no external force acts"],
    ["VELOCITY", "Speed in a given direction"],
    ["FRICTION", "Force that opposes relative motion between surfaces"],
    ["DISPLACEMENT", "Shortest straight-line distance from start to finish"],
    ["PROJECTILE", "An object thrown into the air moving under gravity alone"],
    ["CENTRIPETAL", "Force or acceleration directed toward the centre of a circle"],
    ["OSCILLATION", "To-and-fro periodic motion about a mean position"],
    ["PHOTOSYNTHESIS", "Plants convert light energy into glucose"],
    ["ELECTROLYSIS", "Using electric current to drive a non-spontaneous reaction"],
    ["STOICHIOMETRY", "Quantitative relationship between reactants and products"],
    ["HYPOTENUSE", "Longest side of a right-angled triangle"],
    ["COEFFICIENT", "Number multiplying a variable, e.g. 3 in 3x"],
    ["EQUILIBRIUM", "Forward and reverse reaction rates become equal"],
    ["THERMODYNAMICS", "Study of energy, heat and entropy changes"],
    ["CATALYST", "Speeds up a reaction without being consumed"],
    ["ISOTOPE", "Atoms with the same protons but different neutrons"],
    ["VALENCY", "Combining capacity of an element"]
  ];
  function scrambleWord(w) {
    const letters = w.split("");
    let out = w;
    for (let tries = 0; tries < 12 && out === w; tries++) out = shuffle(letters).join("");
    return out;
  }

  function scienceScramble(stage, onExit) {
    clearMine();
    const TOTAL = 8;
    const pool = shuffle(WORDS.slice()).slice(0, TOTAL);
    let round = 0, correctCount = 0, solved = false, revealedWord = null;

    function exit() { clearMine(); onExit(); }
    function render() {
      if (round >= TOTAL) return finish();
      const [word, hint] = pool[round];
      solved = false;
      const scrambled = scrambleWord(word);
      stage.innerHTML = `
        ${head("Science Scramble", "unscramble the key term", `Word ${round + 1}/${TOTAL} · Score ${correctCount}`)}
        <p class="scramble-hint">💡 ${esc(hint)}</p>
        <div class="scramble-word" aria-label="scrambled word">${scrambled.split("").map(c => `<span>${c}</span>`).join("")}</div>
        <p class="hint" style="text-align:center">${word.length} letters</p>
        <div class="scramble-entry">
          <input id="scIn" type="text" placeholder="Type the word…" autocomplete="off" spellcheck="false" aria-label="Your answer">
          <button type="button" class="btn primary small" id="scCheck">Check</button>
          <button type="button" class="btn ghost small" id="scSkip">Skip</button>
        </div>
        <div id="scFb" class="alt-note hidden"></div>
        ${backBtn}`;
      wire(exit);
      const input = stage.querySelector("#scIn");
      const check = () => {
        if (solved) return;
        const val = (input.value || "").trim().toUpperCase();
        if (!val) return;
        const fb = stage.querySelector("#scFb");
        if (val === word) {
          solved = true; correctCount++;
          input.classList.add("ok"); input.disabled = true;
          fb.classList.remove("hidden"); fb.innerHTML = `<b>✅ Correct!</b> ${esc(word)} — ${esc(hint)}.`;
          later(() => { round++; render(); }, 1000);
        } else {
          input.classList.add("shake");
          later(() => input.classList.remove("shake"), 380);
          fb.classList.remove("hidden"); fb.innerHTML = `<b>Not quite.</b> Try again or skip to reveal the answer.`;
        }
      };
      stage.querySelector("#scCheck").onclick = check;
      input.onkeydown = e => { if (e.key === "Enter") check(); };
      const skip = () => {
        if (solved) return;
        solved = true; input.disabled = true;
        const fb = stage.querySelector("#scFb");
        fb.classList.remove("hidden"); fb.innerHTML = `<b>Answer:</b> ${esc(word)} — ${esc(hint)}.`;
        later(() => { round++; render(); }, 1500);
      };
      stage.querySelector("#scSkip").onclick = skip;
      if (window.EDU.Motion && !EDU.Motion.reduced()) setTimeout(() => input && input.focus(), 60);
    }
    function finish() {
      const earned = Math.max(2, correctCount * 2);
      grant("scienceScramble", earned);
      if (correctCount >= 6 && window.EDU.Motion) EDU.Motion.confetti();
      stage.innerHTML = `
        ${head("Science Scramble — complete", "", `${correctCount}/${TOTAL} solved (+${earned} XP)`)}
        <p>Knowing the vocabulary cold makes exam language click faster. Score saved to your progress.</p>
        <div class="row-end"><button class="btn primary" data-again>Play again</button><button class="btn ghost" data-exit>Back to games</button></div>`;
      wire(exit);
      stage.querySelector("[data-again]").onclick = () => { round = 0; correctCount = 0; render(); };
    }
    render();
  }

  /* ============================================================
     4. Unit Duel — quantity → correct SI unit, beat the clock
     ============================================================ */
  const UNITS = [
    { q: "Force", a: "newton (N)", opts: ["newton (N)", "joule (J)", "pascal (Pa)", "watt (W)"], why: "1 N = 1 kg·m/s²." },
    { q: "Pressure", a: "pascal (Pa)", opts: ["pascal (Pa)", "newton (N)", "joule (J)", "N/m"], why: "Pressure = force / area → N/m² = Pa." },
    { q: "Work / Energy", a: "joule (J)", opts: ["joule (J)", "watt (W)", "newton (N)", "pascal (Pa)"], why: "Energy = force × distance → N·m = J." },
    { q: "Power", a: "watt (W)", opts: ["watt (W)", "joule (J)", "newton/second", "volt (V)"], why: "Power = energy / time → J/s = W." },
    { q: "Momentum", a: "kg·m/s", opts: ["kg·m/s", "kg·m/s²", "J·s", "N·m"], why: "Momentum = mass × velocity → kg·m/s." },
    { q: "Acceleration", a: "m/s²", opts: ["m/s²", "m/s", "m/s³", "N/s"], why: "Acceleration = change in velocity / time." },
    { q: "Molarity", a: "mol/L", opts: ["mol/L", "mol/kg", "L/mol", "g/mol"], why: "Molarity = moles of solute per litre of solution." },
    { q: "Amount of substance", a: "mole (mol)", opts: ["mole (mol)", "gram (g)", "molar (M)", "litre (L)"], why: "The mole is the SI base unit for amount of substance." },
    { q: "Frequency", a: "hertz (Hz)", opts: ["hertz (Hz)", "second (s)", "decibel (dB)", "rad/s"], why: "1 Hz = one cycle per second." },
    { q: "Electric charge", a: "coulomb (C)", opts: ["coulomb (C)", "ampere (A)", "volt (V)", "ohm (Ω)"], why: "Charge = current × time → A·s = C." },
    { q: "Resistance", a: "ohm (Ω)", opts: ["ohm (Ω)", "volt (V)", "ampere (A)", "farad (F)"], why: "R = V / I → volt per ampere = Ω." },
    { q: "Potential difference", a: "volt (V)", opts: ["volt (V)", "watt (W)", "ohm (Ω)", "coulomb (C)"], why: "Potential difference = work / charge → J/C = V." },
    { q: "Angular velocity", a: "rad/s", opts: ["rad/s", "m/s", "rad/s²", "rev·m"], why: "Angular velocity = angle swept per second (rad/s)." },
    { q: "Impulse", a: "N·s", opts: ["N·s", "N/s", "J/s", "kg·m/s²"], why: "Impulse = force × time = change in momentum." },
    { q: "Spring constant", a: "N/m", opts: ["N/m", "N·m", "J/m²", "N/m²"], why: "Hooke's law: k = F / x → N/m." },
    { q: "Wavelength", a: "metre (m)", opts: ["metre (m)", "hertz (Hz)", "m/s", "second (s)"], why: "Wavelength is a length, measured in metres." },
    { q: "Specific heat capacity", a: "J/(kg·K)", opts: ["J/(kg·K)", "J/kg", "J/K", "W/(kg·K)"], why: "Heat per unit mass per degree: J/(kg·K)." },
    { q: "Density", a: "kg/m³", opts: ["kg/m³", "kg/m²", "N/m³", "m³/kg"], why: "Density = mass / volume → kg/m³." }
  ];

  function unitDuel(stage, onExit) {
    clearMine();
    let pool = shuffle(UNITS.slice()), idx = 0, scoreVal = 0, streak = 0, bestStreak = 0, timeLeft = 45, locked = false, ended = false, item = null;

    function exit() { clearMine(); onExit(); }
    function tick() {
      timeLeft--;
      const t = stage.querySelector(".g-timer");
      if (t) t.textContent = "⏱ " + Math.max(0, timeLeft) + "s";
      if (timeLeft <= 0) end();
    }
    function nextItem() {
      if (idx >= pool.length) { pool = shuffle(UNITS.slice()); idx = 0; }
      return pool[idx++];
    }
    function render() {
      item = nextItem();
      locked = false;
      const opts = shuffle(item.opts.slice());
      stage.innerHTML = `
        ${head("Unit Duel", "pick the correct SI unit", `<span class="streak">🔥 streak ${streak}</span> · <span class="g-timer">⏱ ${timeLeft}s</span> · ${scoreVal} pts`)}
        <p class="ninja-q">${esc(item.q)} <span>→ ?</span></p>
        <div class="options ninja-opts">
          ${opts.map((o, i) => `<button type="button" class="opt" data-o="${esc(o)}"><span class="key">${i + 1}</span>${esc(o)}</button>`).join("")}
        </div>
        <div id="unitFb" class="alt-note hidden"></div>
        ${backBtn}`;
      wire(exit);
      stage.querySelectorAll(".opt").forEach(el => el.onclick = () => choose(el));
    }
    function choose(el) {
      if (locked || ended) return;
      locked = true;
      const ok = el.dataset.o === item.a;
      el.classList.add(ok ? "correct" : "wrong");
      if (ok) { scoreVal += 10 + streak * 2; streak++; bestStreak = Math.max(bestStreak, streak); }
      else { streak = 0; stage.querySelectorAll(".opt").forEach(o => { if (o.dataset.o === item.a) o.classList.add("correct"); }); }
      const fb = stage.querySelector("#unitFb");
      fb.classList.remove("hidden");
      fb.innerHTML = `<b>${ok ? "✅ Correct!" : "❌ " + esc(item.q) + " → " + esc(item.a)}</b> ${esc(item.why)}`;
      later(() => { if (!ended && timeLeft > 0) render(); }, ok ? 520 : 1250);
    }
    function end() {
      if (ended) return;
      ended = true; clearMine();
      const earned = Math.max(1, Math.floor(scoreVal / 10));
      grant("unitDuel", earned);
      if (scoreVal >= 80 && window.EDU.Motion) EDU.Motion.confetti();
      stage.innerHTML = `
        ${head("Time's up!", "", `${scoreVal} pts · best streak ${bestStreak}`)}
        <p>Units are half the marks in numericals. Added <b>+${earned} XP</b> to your recovery total.</p>
        <div class="row-end"><button class="btn primary" data-again>Play again</button><button class="btn ghost" data-exit>Back to games</button></div>`;
      wire(exit);
      stage.querySelector("[data-again]").onclick = () => { pool = shuffle(UNITS.slice()); idx = 0; scoreVal = 0; streak = 0; bestStreak = 0; timeLeft = 45; locked = false; ended = false; every(tick, 1000); render(); };
    }
    every(tick, 1000);
    render();
  }

  /* ---------- register metadata + functions ---------- */
  EDU.GAMES.numberNinja     = { label: "Number Ninja",     ic: "🥷", blurb: "45-second mental math blitz — addition, squares, percentages & more against the clock.", tag: "Speed" };
  EDU.GAMES.patternPulse    = { label: "Pattern Pulse",    ic: "🧩", blurb: "Find the hidden rule and predict the next term — pure algebraic reasoning.", tag: "Reasoning" };
  EDU.GAMES.scienceScramble = { label: "Science Scramble", ic: "🔤", blurb: "Unscramble key Physics, Chemistry & Math terms from their definitions.", tag: "Vocabulary" };
  EDU.GAMES.unitDuel        = { label: "Unit Duel",        ic: "📐", blurb: "Match every physical quantity to its SI unit before the timer runs out.", tag: "Speed" };

  EDU.Games = Object.assign(EDU.Games || {}, {
    numberNinja, patternPulse, scienceScramble, unitDuel, cleanup: fullCleanup
  });
})();
