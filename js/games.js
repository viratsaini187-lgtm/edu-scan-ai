/* EDU-SCAN AI — Games Hub.
   Each game attacks a reasoning skill and reports a score that feeds progress. */
window.EDU = window.EDU || {};

EDU.Games = (function () {
  const activeTimers = new Set();
  const activeIntervals = new Set();

  function later(fn, ms){
    const id = setTimeout(()=>{ activeTimers.delete(id); fn(); }, ms);
    activeTimers.add(id);
    return id;
  }
  function every(fn, ms){
    const id = setInterval(fn, ms);
    activeIntervals.add(id);
    return id;
  }
  function cleanup(){
    activeTimers.forEach(clearTimeout); activeTimers.clear();
    activeIntervals.forEach(clearInterval); activeIntervals.clear();
  }

  function score(pts, key){
    if (window.EDU.Store && pts > 0) {
      if (window.EDU.Extras && EDU.Extras.recordGame) EDU.Extras.recordGame(key || "arcade", pts);
      else window.EDU.Store.addGamePoints(pts);
      if (window.EDU.refreshGameCards) window.EDU.refreshGameCards();
    }
  }

  function escAttr(s){ return String(s).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;"); }

  /* ---------------- Spot the Error ---------------- */
  function spotError(stage, onExit) {
    cleanup();
    let round = 0;
    const data = EDU.GAMES.spotError.data.slice().sort(()=>Math.random()-0.5);
    let correctCount = 0, done = false;

    function exit(){ cleanup(); onExit(); }

    function render() {
      if (round >= data.length) return finish();
      const item = data[round];
      stage.innerHTML = `
        <div class="g-stage-head">
          <div><b>Spot the Error</b> <span class="hint">click the step that is wrong</span></div>
          <div class="g-score">Round ${round+1}/${data.length} · Score ${correctCount}</div>
        </div>
        <p style="font-weight:600;margin:.2rem 0 .7rem">${item.prompt}</p>
        <div class="solution-steps">
          ${item.steps.map((s,i)=>`<div class="sol-step" data-i="${i}"><span class="ln">${i+1}.</span><span>${s}</span></div>`).join("")}
        </div>
        <div id="spotFeedback" class="alt-note hidden"></div>
        <div class="row-end"><button class="btn ghost small" data-exit>Back to games</button></div>`;
      stage.querySelectorAll(".sol-step").forEach(el=>{
        el.onclick = () => pick(parseInt(el.dataset.i,10));
      });
      stage.querySelector("[data-exit]").onclick = exit;
    }

    function pick(i) {
      if (done) return;
      const item = data[round];
      const steps = stage.querySelectorAll(".sol-step");
      steps[item.bad].classList.add("right");
      if (i === item.bad) { correctCount++; } else { steps[i].classList.add("wrongpick"); }
      const fb = stage.querySelector("#spotFeedback");
      fb.classList.remove("hidden");
      fb.innerHTML = `<b>${i===item.bad ? "✅ Correct!" : "❌ It was step "+(item.bad+1)}</b> ${item.why}`;
      done = true;
      later(()=>{ round++; done=false; render(); }, 1650);
    }

    function finish() {
      score(correctCount * 2, "spotError");
      if (correctCount >= Math.ceil(data.length * 0.7) && window.EDU.Motion) EDU.Motion.confetti();
      stage.innerHTML = `
        <div class="g-stage-head"><div><b>Spot the Error — complete</b></div>
          <div class="g-score">${correctCount}/${data.length} correct (+${correctCount*2} pts)</div></div>
        <p>Recognising error signatures is exactly what the EDU-SCAN engine does. Score saved to your progress.</p>
        <div class="row-end"><button class="btn primary" data-again>Play again</button>
          <button class="btn ghost" data-exit>Back to games</button></div>`;
      stage.querySelector("[data-again]").onclick = ()=>{ round=0; correctCount=0; done=false; render(); };
      stage.querySelector("[data-exit]").onclick = exit;
    }
    render();
  }

  /* ---------------- Formula Fighter (timed) ---------------- */
  function formulaFighter(stage, onExit) {
    cleanup();
    let pool = EDU.GAMES.formula.data.slice().sort(()=>Math.random()-0.5);
    let idx = 0, scoreVal = 0, streak = 0, best = 0, timeLeft = 45, locked = false;

    function exit(){ cleanup(); onExit(); }

    function tick() {
      timeLeft--;
      const tEl = stage.querySelector(".g-timer");
      if (tEl) tEl.textContent = "⏱ " + Math.max(0, timeLeft) + "s";
      if (timeLeft <= 0) end();
    }
    function start() {
      cleanup();
      timeLeft = 45;
      every(tick, 1000);
    }

    function render() {
      if (idx > 0 && idx % pool.length === 0) {
        pool = EDU.GAMES.formula.data.slice().sort(()=>Math.random()-0.5);
      }
      const q = pool[idx % pool.length];
      const opts = q.opts.slice().sort(()=>Math.random()-0.5);
      stage.innerHTML = `
        <div class="g-stage-head">
          <div><b>Formula Fighter</b> <span class="hint">pick the right one, fast</span></div>
          <div class="g-score"><span class="streak">🔥 streak ${streak}</span> · <span class="g-timer">⏱ ${timeLeft}s</span> · ${scoreVal} pts</div>
        </div>
        <p style="font-size:1.2rem;font-weight:700;margin:.3rem 0 1rem">${q.q}</p>
        <div class="options">
          ${opts.map((o,i)=>`<div class="opt" data-o="${escAttr(o)}"><span class="key">${i+1}</span>${o}</div>`).join("")}
        </div>
        <div class="row-end"><button class="btn ghost small" data-exit>Back to games</button></div>`;
      stage.querySelectorAll(".opt").forEach(el=> el.onclick = ()=> choose(el, q));
      stage.querySelector("[data-exit]").onclick = exit;
    }

    function choose(el, q) {
      if (locked || timeLeft <= 0) return;
      locked = true;
      const ok = el.dataset.o === q.a;
      el.classList.add(ok ? "correct" : "wrong");
      if (ok) { scoreVal += 10 + streak*2; streak++; best = Math.max(best, streak); }
      else { streak = 0; stage.querySelectorAll(".opt").forEach(o=>{ if(o.dataset.o===q.a) o.classList.add("correct"); }); }
      idx++;
      later(()=>{ locked = false; if (timeLeft>0) render(); }, 600);
    }

    function end() {
      cleanup();
      const earned = Math.max(1, Math.floor(scoreVal/10));
      score(earned, "formula");
      if (scoreVal >= 60 && window.EDU.Motion) EDU.Motion.confetti();
      stage.innerHTML = `
        <div class="g-stage-head"><div><b>Time's up!</b></div><div class="g-score">${scoreVal} pts · best streak ${best}</div></div>
        <p>Rapid recall builds fluency. Added <b>+${earned}</b> recovery points to your progress.</p>
        <div class="row-end"><button class="btn primary" data-again>Play again</button>
          <button class="btn ghost" data-exit>Back to games</button></div>`;
      stage.querySelector("[data-again]").onclick = ()=>{ idx=0; scoreVal=0; streak=0; best=0; locked=false; start(); render(); };
      stage.querySelector("[data-exit]").onclick = exit;
    }

    start(); render();
  }

  /* ---------------- Concept Connect (matching) ---------------- */
  function conceptConnect(stage, onExit) {
    cleanup();
    const pairs = EDU.GAMES.conceptConnect.pairs;
    let selLeft = null, matched = 0, mistakes = 0;

    function exit(){ cleanup(); onExit(); }

    function render(){
      matched = 0; selLeft = null; mistakes = 0;
      const lefts = pairs.map((p,i)=>({t:p.left, id:i}));
      const rights = pairs.map((p,i)=>({t:p.right, id:i})).sort(()=>Math.random()-0.5);

      stage.innerHTML = `
        <div class="g-stage-head">
          <div><b>Concept Connect</b> <span class="hint">click a mistake, then its concept</span></div>
          <div class="g-score" id="ccScore">0 / ${pairs.length} matched</div>
        </div>
        <div class="match-grid">
          <div class="match-col">${lefts.map(l=>`<div class="match-item" data-side="L" data-id="${l.id}">${l.t}</div>`).join("")}</div>
          <div class="match-col">${rights.map(r=>`<div class="match-item" data-side="R" data-id="${r.id}">${r.t}</div>`).join("")}</div>
        </div>
        <div class="row-end" id="ccActions"><button class="btn ghost small" data-exit>Back to games</button></div>`;

      stage.querySelectorAll('.match-item[data-side="L"]').forEach(el=>{
        el.onclick = ()=>{
          if (el.classList.contains("done")) return;
          stage.querySelectorAll('.match-item[data-side="L"]').forEach(x=>x.classList.remove("sel"));
          el.classList.add("sel"); selLeft = el;
        };
      });
      stage.querySelectorAll('.match-item[data-side="R"]').forEach(el=>{
        el.onclick = ()=>{
          if (el.classList.contains("done") || !selLeft) return;
          if (el.dataset.id === selLeft.dataset.id) {
            el.classList.add("done"); selLeft.classList.add("done"); selLeft.classList.remove("sel");
            matched++;
            const sc = stage.querySelector("#ccScore");
            if (sc) sc.textContent = `${matched} / ${pairs.length} matched`;
            selLeft = null;
            if (matched === pairs.length) {
              const ptsEarned = Math.max(3, pairs.length * 2 - mistakes);
              score(ptsEarned, "conceptConnect");
              if (window.EDU.Motion) EDU.Motion.confetti();
              window.EDU.toast(`All concepts connected! +${ptsEarned} pts 🎉`);
              const act = stage.querySelector("#ccActions");
              if (act) {
                act.innerHTML = `<button class="btn primary small" data-again>Play again</button>
                  <button class="btn ghost small" data-exit>Back to games</button>`;
                act.querySelector("[data-again]").onclick = render;
                act.querySelector("[data-exit]").onclick = exit;
              }
            }
          } else {
            mistakes++;
            el.classList.add("wrongpick");
            later(()=>el.classList.remove("wrongpick"), 500);
          }
        };
      });
      stage.querySelector("[data-exit]").onclick = exit;
    }
    render();
  }

  return { spotError, formulaFighter, conceptConnect, cleanup };
})();
