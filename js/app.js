/* EDU-SCAN AI — app shell: navigation choreography, Live Cognitive X-Ray,
   Test Hub with Mind-Trace Replay, Progress dashboard with animated radar,
   Before/After growth delta, interactive heatmap, and Recovery XP. */
window.EDU = window.EDU || {};

/* ---------- tiny helpers ---------- */
EDU.$  = (s, r=document) => r.querySelector(s);
EDU.$$ = (s, r=document) => Array.from(r.querySelectorAll(s));
EDU.toast = function (msg) {
  const t = EDU.$("#toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(EDU._toastT); EDU._toastT = setTimeout(()=>t.classList.remove("show"), 2300);
};

function escapeHtml(s){ return String(s).replace(/[&<>"']/g, c=>({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }
function escapeAttr(s){ return String(s).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }

/* ---------- progress store (localStorage-augmented, offline) ---------- */
EDU.Store = (function () {
  const BASE = "eduscan_progress_v1";
  let state = load();

  /* Members get their own namespace, guests share the legacy key. */
  function key(){ return (window.EDU.Accounts && EDU.Accounts.dataKey) ? EDU.Accounts.dataKey(BASE) : BASE; }
  function freshStudent() {
    const u = window.EDU.Accounts && EDU.Accounts.current ? EDU.Accounts.current() : null;
    return { name: (u && u.name) || "Demo Student", target: (u && u.target) || "JEE / NEET" };
  }
  function blank(){ return { attempts: [], gamePoints: 0, cleared: 0, student: freshStudent() }; }
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(key()));
      if (s) {
        s.attempts = s.attempts || [];
        s.gamePoints = s.gamePoints || 0;
        s.cleared = s.cleared || 0;
        s.student = s.student || freshStudent();
        return s;
      }
    } catch(e){}
    return blank();
  }
  function save(){ try { localStorage.setItem(key(), JSON.stringify(state)); } catch(e){} }
  function reload(){
    state = load();
    if (EDU.updateXP) EDU.updateXP();
  }
  function replace(next){
    const base = blank();
    state = {
      attempts: Array.isArray(next && next.attempts) ? next.attempts : base.attempts,
      gamePoints: Number(next && next.gamePoints) || 0,
      cleared: Number(next && next.cleared) || 0,
      student: (next && next.student) || base.student
    };
    save();
    if (EDU.updateXP) EDU.updateXP();
  }

  function recordAttempt({ subj, chapter, topic, questionId, correct, code, confidence }) {
    state.attempts.push({
      subj,
      chapter: chapter || topic,
      topic: chapter || topic,
      questionId,
      correct: !!correct,
      code: correct ? null : (code || "UNKNOWN"),
      confidence: (confidence === null || confidence === undefined) ? null : Number(confidence),
      t: Date.now()
    });
    if (correct) state.gamePoints = (state.gamePoints||0) + 1;
    save();
    if (EDU.updateXP) EDU.updateXP();
  }
  function addGamePoints(p){
    state.gamePoints = (state.gamePoints||0) + p;
    save();
    if (EDU.updateXP) EDU.updateXP();
  }
  function recordCleared(){
    state.cleared = (state.cleared||0) + 1;
    state.gamePoints = (state.gamePoints||0) + 3;
    save();
    if (EDU.updateXP) EDU.updateXP();
  }
  function reset(){
    state = blank();
    save();
    if (EDU.updateXP) EDU.updateXP();
  }
  function get(){ return state; }

  /* Recency-weighted per-concept mastery 0-100 + before/after growth delta. */
  function mastery() {
    const byTopic = {};
    state.attempts.forEach(a=>{
      const k = a.topic;
      byTopic[k] = byTopic[k] || { list:[], attempts:0, correct:0, chapter:a.chapter, subj:a.subj };
      byTopic[k].list.push(a.correct ? 1 : 0);
      byTopic[k].attempts++;
      if (a.correct) byTopic[k].correct++;
    });
    const out = {};
    Object.keys(byTopic).forEach(k=>{
      const d = byTopic[k];
      let wSum = 0, wTotal = 0;
      d.list.forEach((ok, idx)=>{
        const w = Math.pow(1.28, idx);
        wSum += ok * w;
        wTotal += w;
      });
      const raw = wTotal ? (100 * wSum / wTotal) : 0;

      // Before vs After recovery delta when ≥ 3 attempts exist
      let delta = null;
      if (d.list.length >= 3) {
        const mid = Math.floor(d.list.length / 2);
        const early = d.list.slice(0, mid);
        const recent = d.list.slice(mid);
        const earlyPct = Math.round(100 * early.reduce((a,b)=>a+b,0) / early.length);
        const recentPct = Math.round(100 * recent.reduce((a,b)=>a+b,0) / recent.length);
        delta = recentPct - earlyPct;
      }

      out[k] = {
        score: Math.max(10, Math.min(100, Math.round(raw))),
        delta,
        attempts: d.attempts,
        correct: d.correct,
        chapter: d.chapter,
        subj: d.subj
      };
    });
    return out;
  }

  function statusOf(score, attempts) {
    if (!attempts) return { label:"Not attempted", cls:"nodata" };
    if (score >= 80) return { label:"Strong", cls:"strong" };
    if (score >= 60) return { label:"Improving", cls:"improving" };
    if (score >= 40) return { label:"Needs practice", cls:"practice" };
    return { label:"Needs revision", cls:"revision" };
  }

  function misconceptionCounts() {
    const c = {};
    state.attempts.filter(a=>!a.correct).forEach(a=>{ c[a.code] = (c[a.code]||0)+1; });
    return c;
  }

  function calibration() {
    let tracked = 0, overconfident = 0, underconfident = 0, calibrated = 0;
    state.attempts.forEach(a => {
      if (a.confidence === null || a.confidence === undefined) return;
      tracked++;
      if (!a.correct && a.confidence >= 75) overconfident++;
      else if (a.correct && a.confidence < 50) underconfident++;
      else calibrated++;
    });
    return { tracked, overconfident, underconfident, calibrated };
  }

  return { recordAttempt, addGamePoints, recordCleared, reset, reload, replace, get, mastery, statusOf, misconceptionCounts, calibration, save };
})();

/* ================================================================
   Recovery XP & Level Badge
   ================================================================ */
EDU.updateXP = function () {
  const pill = EDU.$("#xpPill");
  if (!pill) return;
  const st = EDU.Store.get();
  const xp = (st.gamePoints || 0);
  const lv = 1 + Math.floor(xp / 25);
  pill.textContent = `⚡ Lv ${lv} · ${xp} XP`;
};

/* ================================================================
   Shared Mind-Trace HTML renderer
   ================================================================ */
EDU.renderTraceHTML = function (trace) {
  if (!trace) return "";
  return `
    <div class="trace-grid">
      <div class="trace-col">
        <h5>Expected reasoning path</h5>
        ${trace.expected.map((s,i)=>`<div class="trace-step ok-step"><span class="sn">${i+1}.</span><span>${escapeHtml(s)}</span></div>`).join("")}
      </div>
      <div class="trace-col">
        <h5>Likely mental divergence</h5>
        ${trace.likely.map((s,i)=>`<div class="trace-step ${i===trace.divergeAt?"diverge":""}"><span class="sn">${i+1}.</span><span>${escapeHtml(s)}</span></div>`).join("")}
      </div>
    </div>`;
};

/* ================================================================
   Test Hub
   ================================================================ */
EDU.Test = (function () {
  let cfg = null, queue = [], idx = 0, results = [], adaptiveDifficulty = "medium", seenPrompts = new Set(), locked = false;

  const byDiff = (q,d)=> q.difficulty === d;
  const filterBank = (subj, chapter, difficulty) => {
    let bank = EDU.QUESTIONS.filter(q=>q.subj===subj && q.chapter===chapter);
    if (difficulty !== "adaptive") bank = bank.filter(q=>byDiff(q,difficulty));
    if (!bank.length) bank = EDU.QUESTIONS.filter(q=>q.subj===subj && q.chapter===chapter);
    return bank;
  };

  function start(opts) {
    cfg = opts;
    queue = []; idx = 0; results = [];
    adaptiveDifficulty = "medium";
    seenPrompts = new Set();
    locked = false;

    if (cfg.difficulty === "adaptive" && window.EDU.Generator) {
      const first = EDU.Generator.forSingle(cfg.subj, cfg.chapter, adaptiveDifficulty, seenPrompts);
      if (first) { queue.push(first); seenPrompts.add(first.prompt); }
    } else {
      const gen = window.EDU.Generator ? EDU.Generator.forQuiz(cfg.subj, cfg.chapter, cfg.difficulty, cfg.count) : [];
      if (gen.length) queue = gen;
      else {
        const bank = filterBank(cfg.subj, cfg.chapter, cfg.difficulty);
        for (let i=0;i<cfg.count;i++) queue.push(bank[i % bank.length]);
      }
    }

    const showRunner = () => {
      if (window.EDU.Motion) EDU.Motion.revealPanel(EDU.$("#testRunner"));
      else EDU.$("#testRunner").classList.remove("hidden");
      render();
    };
    if (window.EDU.Motion) {
      EDU.Motion.hidePanel(EDU.$("#testSetup"), () => EDU.Motion.hidePanel(EDU.$("#testSummary"), showRunner));
    } else {
      EDU.$("#testSetup").classList.add("hidden");
      EDU.$("#testSummary").classList.add("hidden");
      showRunner();
    }
  }

  function currentQuestion() {
    if (idx < queue.length) return queue[idx];
    if (cfg.difficulty === "adaptive" && idx < cfg.count && window.EDU.Generator) {
      const nextQ = EDU.Generator.forSingle(cfg.subj, cfg.chapter, adaptiveDifficulty, seenPrompts);
      if (nextQ) {
        seenPrompts.add(nextQ.prompt);
        queue.push(nextQ);
        return nextQ;
      }
    }
    return null;
  }

  function render() {
    if (idx >= cfg.count) return summary();
    const q = currentQuestion();
    if (!q) return summary();
    locked = false;

    const paintQuestion = () => {
      EDU.$("#rTopic").textContent = q.chapter;
      EDU.$("#rDifficulty").textContent = (cfg.difficulty==="adaptive"? "Adaptive · "+adaptiveDifficulty : q.difficulty);
      EDU.$("#rProgress").textContent = `Q ${idx+1} / ${cfg.count}`;
      EDU.$("#rBar").style.width = (idx/cfg.count*100) + "%";
      EDU.$("#rFeedback").classList.add("hidden");
      EDU.$("#rFeedback").innerHTML = "";

      const body = EDU.$("#rBody");
      if (q.type === "mcq") {
        body.innerHTML = `<div class="q-text">${q.prompt}</div>
          <div class="options">${q.options.map((o,i)=>`<div class="opt" data-v="${escapeAttr(o)}"><span class="key">${"ABCD"[i]}</span>${escapeHtml(o)}</div>`).join("")}</div>`;
        EDU.$$("#rBody .opt").forEach(el=> el.onclick = ()=>{
          if (locked) return;
          EDU.$$("#rBody .opt").forEach(x=>x.classList.remove("sel"));
          el.classList.add("sel");
        });
      } else {
        body.innerHTML = `<div class="q-text">${q.prompt}</div>
          <div class="answer-entry">
            <span class="unit">Answer</span>
            <input type="text" id="numericIn" placeholder="type your value" inputmode="decimal" autocomplete="off">
            <span class="unit">${q.unit||""}</span>
          </div>`;
        const ni = EDU.$("#numericIn");
        if (ni) {
          setTimeout(()=>ni.focus(), 80);
          ni.onkeydown = e => { if (e.key === "Enter") submit(); };
        }
      }

      if (cfg.confidence) {
        EDU.$("#rBody").insertAdjacentHTML("beforeend", `<div class="confidence">
          <label>How sure are you? <span id="confVal">50%</span></label>
          <input type="range" id="confRange" min="0" max="100" value="50">
          <div class="conf-hint">We compare your confidence with correctness — over-confidence is its own learning signal.</div>
        </div>`);
        const c = EDU.$("#confRange");
        c.oninput = ()=> EDU.$("#confVal").textContent = c.value + "%";
      }

      EDU.$("#rActions").innerHTML = `${cfg.exam? '<span class="hint" style="margin-right:auto">Exam mode · auto-advances after submit</span>' : '<button class="btn ghost small" id="btnHint">💡 Hint</button>'}
        <button class="btn primary" id="btnSubmit">Submit answer</button>`;
      EDU.$("#btnSubmit").onclick = submit;
      const hintBtn = EDU.$("#btnHint");
      if (hintBtn) hintBtn.onclick = ()=> EDU.toast("Socratic hint: " + hintFor(q));
    };

    if (idx > 0 && window.EDU.Motion) EDU.Motion.animateSwap(EDU.$("#rBody"), paintQuestion);
    else paintQuestion();
  }

  function hintFor(q) {
    if (q.subj==="mathematics") return "Undo operations in reverse order on both sides to isolate x.";
    if (q.subj==="chemistry") return "Check molar mass / litres conversion and balanced reaction coefficients.";
    if (q.chapter==="Circular Motion") return "Remember a_c = v²/r — did you square the speed?";
    return "Draw the free-body diagram first, then check signs & units.";
  }

  function submit() {
    if (locked) return;
    const q = queue[idx];
    let given = "";
    if (q.type === "mcq") {
      const sel = EDU.$("#rBody .opt.sel");
      if (!sel) return EDU.toast("Pick an option first");
      given = sel.dataset.v;
    } else {
      given = (EDU.$("#numericIn").value||"").trim();
      if (!given) return EDU.toast("Type an answer first");
    }

    locked = true;
    const userConf = cfg.confidence ? parseInt(EDU.$("#confRange").value,10) : null;
    const diag = EDU.diagnose(q, given);
    const isCorrect = diag.correct;

    if (q.type === "mcq" && !cfg.exam) {
      EDU.$$("#rBody .opt").forEach(el=>{
        if (el.dataset.v === q.answer) el.classList.add("correct");
        else if (el.dataset.v === given && !isCorrect) el.classList.add("wrong");
        el.onclick = null;
      });
    }

    const primaryCode = isCorrect ? null : (diag.possibilities?.[0]?.code || "UNKNOWN");
    EDU.Store.recordAttempt({
      subj:q.subj, chapter:q.chapter, topic:q.chapter,
      questionId:q.id, correct:isCorrect, code:primaryCode, confidence:userConf
    });
    if (isCorrect && window.EDU.Motion) EDU.Motion.popXP(EDU.$("#btnSubmit"), "+1 XP");
    results.push({ q, given, diag, userConf });

    if (cfg.difficulty === "adaptive") {
      if (isCorrect) adaptiveDifficulty = adaptiveDifficulty==="easy" ? "medium" : "hard";
      else adaptiveDifficulty = adaptiveDifficulty==="hard" ? "medium" : "easy";
    }

    if (cfg.exam) {
      EDU.toast(`Recorded Q ${idx+1}/${cfg.count} ✓`);
      EDU.$("#rActions").innerHTML = `<span class="chip">Answer recorded · advancing…</span>`;
      setTimeout(()=>{ idx++; render(); }, 450);
      return;
    }

    EDU.toast(isCorrect ? "Correct ✓" : "Scanned — Mind-Trace ready below");
    showDiagnosis(diag, q, given, userConf);
  }

  function showDiagnosis(diag, q, given, userConf) {
    const fb = EDU.$("#rFeedback");
    if (diag.correct) {
      const underconf = userConf !== null && userConf < 50;
      fb.innerHTML = `<div class="diag-card">
        <div class="diag-head"><span class="scan-ic">✓</span><div><b>Concept intact on this item</b><small>${q.chapter}</small></div></div>
        <div class="diag-body">
          <span class="verdict ok">Correct</span>
          <p>${diag.note}</p>
          ${underconf ? '<div class="alt-note">💡 Hidden mastery: you rated confidence low (&lt;50%) yet got it right — your intuition is stronger than you think!</div>' : ""}
          <div class="disclaimer">🛈 ${diag.disclaimer}</div>
        </div></div>`;
    } else {
      const overconf = userConf !== null && userConf >= 75;
      fb.innerHTML = `<div class="diag-card">
        <div class="diag-head"><span class="scan-ic">◎</span><div><b>Cognitive X-Ray complete — likely misconception</b><small>${q.chapter} · answer "${escapeHtml(given)}"</small></div></div>
        <div class="diag-body">
          <span class="verdict no">Incorrect</span>
          <div class="mis">
            ${diag.possibilities.map((p,i)=>`
              <div class="mis-item ${i>0?'alt':''}" style="animation-delay:${i*0.12}s">
                <div class="mis-top"><span class="mis-name">${i===0?"Most likely · ":""}${p.name}</span>
                  <span class="mis-code">${p.code}</span></div>
                <div class="conf-bar"><span style="width:${Math.round(p.confidence*100)}%"></span></div>
                <div class="mis-ev"><b>${Math.round(p.confidence*100)}% possible</b> — ${p.evidence}</div>
              </div>`).join("")}
          </div>
          ${diag.trace ? `<div class="explain" style="margin:.85rem 0"><b>🧠 Mind-Trace Replay (where reasoning diverged)</b>${EDU.renderTraceHTML(diag.trace)}</div>` : ""}
          <div class="alt-note">↔ Alternative explanation: it may instead be <b>${diag.alternative}</b>. We keep every reading on the table.</div>
          ${overconf ? '<div class="alt-note">⚠ Over-confidence alert: you were ≥75% sure on a wrong answer — a critical signal worth noticing.</div>' : ""}
          <div class="explain"><b>A gentle explanation</b>${diag.explanation}</div>
          <div class="practice-row">
            ${practiceBox(diag.practice, 0)}
            ${practiceBox(diag.practiceHarder, 1)}
          </div>
          <div class="disclaimer">🛈 ${diag.disclaimer}</div>
        </div></div>`;

      fb.querySelectorAll(".prac-check").forEach(btn=>{
        const idxP = btn.dataset.p;
        const inp = fb.querySelector(`.prac-in[data-p="${idxP}"]`);
        const out = fb.querySelector(`.prac-res[data-p="${idxP}"]`);
        const expected = btn.dataset.exp;
        const verify = ()=>{
          const val = (inp.value||"").trim();
          if (!val) return;
          if (EDU.util.matches(val, expected)) {
            out.innerHTML = `<span class="good">✓ Misconception cleared! (+3 XP)</span>`;
            if (!btn.dataset.done) {
              btn.dataset.done = "1";
              EDU.Store.recordCleared();
              if (window.EDU.Motion) {
                EDU.Motion.popXP(btn, "+3 XP Cleared!");
                EDU.Motion.confetti(26);
              }
            }
          } else {
            out.innerHTML = `<span class="bad">Not quite — expected ${escapeHtml(expected)}. Try once more!</span>`;
          }
        };
        btn.onclick = verify;
        if (inp) inp.onkeydown = e => { if (e.key === "Enter") verify(); };
      });
    }

    if (window.EDU.Motion) EDU.Motion.revealPanel(fb);
    else fb.classList.remove("hidden");

    EDU.$("#rActions").innerHTML = `<button class="btn primary" id="btnNext">${idx+1>=cfg.count?"See scan summary ▸":"Next question ▸"}</button>`;
    EDU.$("#btnNext").onclick = ()=>{ idx++; render(); };
    EDU.$("#btnNext").scrollIntoView({ behavior:"smooth", block:"center" });
  }

  function practiceBox(pr, i){
    const canCheck = pr.expected && pr.expected !== "";
    return `<div class="practice">
      <small>${pr.label}</small>
      <p>${pr.prompt}</p>
      ${canCheck ? `<div class="prac-try">
        <input type="text" class="prac-in" data-p="${i}" placeholder="try it here…" autocomplete="off">
        <button type="button" class="btn ghost small prac-check" data-p="${i}" data-exp="${escapeAttr(pr.expected)}">Check</button>
      </div>
      <div class="prac-res" data-p="${i}"></div>` : ""}
      <details><summary class="hint">show worked answer</summary>${pr.answer}</details>
    </div>`;
  }

  function summary() {
    if (window.EDU.Copilot) EDU.Copilot.onScanComplete(results);
    EDU.$("#rBar").style.width = "100%";
    EDU.$("#rBody").innerHTML = "";
    EDU.$("#rFeedback").classList.add("hidden");
    EDU.$("#rFeedback").innerHTML = "";

    const total = results.length, right = results.filter(r=>r.diag.correct).length;
    const wrongItems = results.filter(r=>!r.diag.correct);
    const codes = {};
    wrongItems.forEach(r=>{ const c = r.diag.possibilities[0].code; codes[c]=(codes[c]||0)+1; });
    const topCodes = Object.entries(codes).sort((a,b)=>b[1]-a[1]).slice(0,3);

    if (total > 0 && right === total && window.EDU.Motion) EDU.Motion.confetti(56);
    const queued = window.EDU.Copilot && EDU.Copilot.getQueued ? EDU.Copilot.getQueued() : null;

    const showSum = () => {
      EDU.$("#testSummary").innerHTML = `
        <div class="card-title">Scan summary ${cfg.exam ? '<span class="chip">Exam Diagnostic Report</span>' : ''}</div>
        <div class="kpi-strip">
          <div class="kpi indigo"><div class="v">${right}/${total}</div><div class="l">Correct</div></div>
          <div class="kpi mint"><div class="v">${total?Math.round(right/total*100):0}%</div><div class="l">Accuracy this scan</div></div>
          <div class="kpi amber"><div class="v">${total-right}</div><div class="l">Diagnosed mistakes</div></div>
        </div>
        ${topCodes.length? `<p><b>Recurring weaknesses spotted:</b></p>
          <ul>${topCodes.map(([c,n])=>`<li><b>${EDU.MISCONCEPTIONS[c]?.name||c}</b> <span class="hint">(${n}×) — ${EDU.MISCONCEPTIONS[c]?.remedy||""}</span></li>`).join("")}</ul>` :
          '<p>No misconception signatures this round — clean scan! 🎉</p>'}
        ${(cfg.exam && wrongItems.length) ? `
          <div class="exam-review">
            <p><b>Full exam item-by-item diagnosis:</b></p>
            ${wrongItems.map(r=>`
              <div class="note-entry">
                <b>${r.q.prompt}</b>
                <small>Your answer: "${escapeHtml(r.given)}" · Correct: "${escapeHtml(r.q.answer)}" · Likely cause: <b>${r.diag.possibilities[0].name}</b> (${Math.round(r.diag.possibilities[0].confidence*100)}%)</small>
              </div>`).join("")}
          </div>` : ""}
        ${queued ? `<div class="alt-note">🤖 <b>Autopilot ready:</b> ${queued.reason} <button class="btn primary small" id="btnAutoFollow" style="margin-left:.4rem">Launch follow-up drill ▸</button></div>` : ""}
        <div class="row-end">
          <button class="btn ghost" id="btnAgain">New scan</button>
          <button class="btn primary" id="btnGoProgress">Open progress dashboard ▸</button>
        </div>`;

      EDU.$("#btnAgain").onclick = reset;
      EDU.$("#btnGoProgress").onclick = ()=>{ reset(); EDU.nav("progress"); EDU.Progress.render(); };
      const autoBtn = EDU.$("#btnAutoFollow");
      if (autoBtn) autoBtn.onclick = ()=> EDU.Copilot.actionDrill(queued);

      if (window.EDU.Motion) EDU.Motion.revealPanel(EDU.$("#testSummary"));
      else EDU.$("#testSummary").classList.remove("hidden");
    };

    if (window.EDU.Motion) EDU.Motion.hidePanel(EDU.$("#testRunner"), showSum);
    else { EDU.$("#testRunner").classList.add("hidden"); showSum(); }
  }

  function reset() {
    const showSetup = () => {
      if (window.EDU.Motion) EDU.Motion.revealPanel(EDU.$("#testSetup"));
      else EDU.$("#testSetup").classList.remove("hidden");
    };
    if (window.EDU.Motion) {
      EDU.Motion.hidePanel(EDU.$("#testRunner"), () => EDU.Motion.hidePanel(EDU.$("#testSummary"), showSetup));
    } else {
      EDU.$("#testRunner").classList.add("hidden");
      EDU.$("#testSummary").classList.add("hidden");
      showSetup();
    }
  }

  return { start, reset };
})();

/* ================================================================
   Progress dashboard (animated radar + recovery deltas + interactive heatmap)
   ================================================================ */
EDU.Progress = (function () {
  let radarAnim = null;

  function render() {
    const st = EDU.Store.get();
    const mastery = EDU.Store.mastery();
    const attempts = st.attempts;
    const total = attempts.length;
    const right = attempts.filter(a=>a.correct).length;
    const topics = Object.keys(mastery);
    const needWork = topics.filter(t=>mastery[t].score<60).length;
    const accPct = total ? Math.round(right/total*100) : 0;

    EDU.$("#kpiStrip").innerHTML = `
      <div class="kpi indigo"><div class="v" id="kpiCorrect">${right}/${total||0}</div><div class="l">Correct answers</div></div>
      <div class="kpi mint"><div class="v" id="kpiAcc">${accPct}%</div><div class="l">Weighted accuracy</div></div>
      <div class="kpi amber"><div class="v" id="kpiPts">+${st.gamePoints}</div><div class="l">Recovery XP (${st.cleared||0} cleared)</div></div>
      <div class="kpi rose"><div class="v" id="kpiWeak">${needWork}</div><div class="l">Concepts needing work</div></div>`;

    if (window.EDU.Motion) {
      EDU.Motion.countUp(EDU.$("#kpiAcc"), accPct, "%");
      EDU.Motion.countUp(EDU.$("#kpiPts"), st.gamePoints, "", "+");
      EDU.Motion.countUp(EDU.$("#kpiWeak"), needWork, "");
    }

    renderRadar(mastery);
    renderTable(mastery);
    renderHeatmap();
    renderPlan(mastery, attempts);
    renderNotepad();
    renderCalibration();

    if (window.EDU.Motion) EDU.Motion.observeNew(EDU.$("#view-progress"));
  }

  function renderCalibration() {
    const el = EDU.$("#calCard");
    if (!el) return;
    const cal = EDU.Store.calibration();
    if (!cal.tracked) {
      el.innerHTML = `<p class="hint">Enable the pre-answer confidence slider in Test Hub to track over-confidence vs hidden mastery.</p>`;
      return;
    }
    const pct = n => Math.round((n / cal.tracked) * 100);
    el.innerHTML = `
      <div class="cal-grid">
        <div class="cal-pill ok"><b>${cal.calibrated}</b><span>Calibrated (${pct(cal.calibrated)}%)</span></div>
        <div class="cal-pill warn"><b>${cal.overconfident}</b><span>Over-confident misses (${pct(cal.overconfident)}%)</span></div>
        <div class="cal-pill info"><b>${cal.underconfident}</b><span>Hidden mastery (${pct(cal.underconfident)}%)</span></div>
      </div>`;
  }

  function renderTable(mastery) {
    const t = EDU.$("#statusTable");
    const all = [];
    EDU.SUBJECTS.forEach(s => (EDU.CHAPTERS[s.id]||[]).forEach(c => all.push({ subj:s.id, chapter:c })));
    const rows = all.map(x=>{
      const m = mastery[x.chapter];
      const status = EDU.Store.statusOf(m?m.score:0, m?m.attempts:0);
      const score = m?m.score:0;
      const deltaBadge = (m && m.delta !== null && m.delta !== 0)
        ? `<span class="delta-badge ${m.delta<0?"down":""}">${m.delta>0?"↑ +"+m.delta:"↓ "+m.delta}%</span>`
        : "";
      return `<tr><td>${x.chapter}${deltaBadge}</td><td><div class="mini-bar"><span style="width:${score}%"></span></div> <span class="hint">${m?score+"%":"—"}</span></td>
        <td><span class="pillstat ${status.cls}">${status.label}</span></td>
        <td class="hint">${m? m.correct+"/"+m.attempts : "—"}</td></tr>`;
    }).join("");
    t.innerHTML = `<thead><tr><th>Concept</th><th>Mastery</th><th>Learning status</th><th>Correct</th></tr></thead><tbody>${rows}</tbody>`;
  }

  function findTopicForCode(code) {
    const q = EDU.QUESTIONS.find(item => Object.values(item.distractors||{}).includes(code));
    if (q) return { subj:q.subj, chapter:q.chapter };
    return { subj:"physics", chapter:"Laws of Motion" };
  }

  function renderHeatmap() {
    const counts = EDU.Store.misconceptionCounts();
    const steps = Object.keys(EDU.MISCONCEPTIONS).filter(c=>c!=="UNKNOWN");
    const max = Math.max(1, ...steps.map(s=>counts[s]||0));
    const html = steps.map(code=>{
      const n = counts[code]||0;
      const intensity = n/max;
      const bg = n ? `rgba(244,63,94,${0.12 + intensity*0.55})` : "var(--surface-2)";
      return `<div class="heat-cell" data-code="${code}" style="background:${bg}"><b>${EDU.MISCONCEPTIONS[code].name}</b>
        <small>${EDU.MISCONCEPTIONS[code].concept} · seen ${n}×</small></div>`;
    }).join("");
    const grid = EDU.$("#heatmap");
    grid.innerHTML = html;

    const actionBar = EDU.$("#heatActionBar");
    if (actionBar) actionBar.classList.add("hidden");

    grid.querySelectorAll(".heat-cell").forEach(cell => {
      cell.onclick = () => {
        grid.querySelectorAll(".heat-cell").forEach(c => c.classList.remove("selected"));
        cell.classList.add("selected");
        const code = cell.dataset.code;
        const m = EDU.MISCONCEPTIONS[code];
        const target = findTopicForCode(code);
        if (!actionBar || !m) return;
        actionBar.innerHTML = `
          <div>
            <b>${m.name}</b> <span class="mis-code">${code}</span>
            <div class="hint" style="margin-top:.2rem">Remedy: ${m.remedy}</div>
          </div>
          <div style="display:flex;gap:.5rem;flex-wrap:wrap">
            <button type="button" class="btn ghost small" id="heatNotesBtn">📝 Prevention Notes</button>
            <button type="button" class="btn primary small" id="heatDrillBtn">⚡ Drill ${target.chapter} ▸</button>
          </div>`;
        if (window.EDU.Motion) EDU.Motion.revealPanel(actionBar);
        else actionBar.classList.remove("hidden");

        actionBar.querySelector("#heatDrillBtn").onclick = () => {
          EDU.nav("test");
          EDU.Test.start({ subj:target.subj, chapter:target.chapter, difficulty:"adaptive", count:4, exam:false, confidence:true });
        };
        actionBar.querySelector("#heatNotesBtn").onclick = () => {
          if (window.EDU.Copilot) EDU.Copilot.actionNotes({ subj:target.subj, topic:target.chapter, chapter:target.chapter });
        };
      };
    });
  }

  function renderPlan(mastery, attempts) {
    const weak = Object.entries(mastery).filter(([,m])=>m.score<70).sort((a,b)=>a[1].score-b[1].score);
    const counts = EDU.Store.misconceptionCounts();
    const topMis = Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,2);
    const items = [];
    if (!attempts.length) {
      items.push({ ic:"🎯", b:"Take your first scan", s:"Run a Test Hub scan so EDU-SCAN can build your concept profile." });
    }
    weak.slice(0,3).forEach(([topic,m])=>{
      items.push({ ic:"🔁", b:`Revise: ${topic}`, s:`Mastery ${m.score}% — do 3 adaptive questions + 1 game round.` });
    });
    topMis.forEach(([code,n])=>{
      const m = EDU.MISCONCEPTIONS[code];
      if (m) items.push({ ic:"🧩", b:`Targeted drill: ${m.name}`, s:`Seen ${n}× — ${m.remedy}` });
    });
    items.push({ ic:"📝", b:"Explore an interactive concept map", s:"Open Notes Hub for your weakest topic and review the 5-minute tier." });
    items.push({ ic:"🏁", b:"Re-scan on Friday", s:"Compare mastery before/after to confirm improvement — the honest test of learning." });
    EDU.$("#recoveryPlan").innerHTML = items.map(i=>`<div class="plan-item"><span class="ic">${i.ic}</span><div><b>${i.b}</b><small>${i.s}</small></div></div>`).join("");
  }

  function renderNotepad() {
    const att = EDU.Store.get().attempts.filter(a=>!a.correct).slice().reverse();
    if (!att.length) { EDU.$("#errorNotepad").innerHTML = `<p class="hint">No mistakes logged yet. Every wrong answer will be catalogued here automatically.</p>`; return; }
    EDU.$("#errorNotepad").innerHTML = att.slice(0,40).map(a=>{
      const m = EDU.MISCONCEPTIONS[a.code]||EDU.MISCONCEPTIONS.UNKNOWN;
      return `<div class="note-entry"><b>${a.topic}</b> — ${m.name}<small>Likely cause · fix: ${m.remedy} · ${new Date(a.t).toLocaleString()}</small></div>`;
    }).join("");
  }

  /* Animated canvas radar growing from center */
  function renderRadar(mastery) {
    const cv = EDU.$("#radar"); if (!cv) return;
    const ctx = cv.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const w = 440, h = 360;
    cv.width = w * dpr; cv.height = h * dpr;
    cv.style.width = "100%"; cv.style.maxWidth = w + "px";

    const axes = [];
    EDU.SUBJECTS.forEach(s => (EDU.CHAPTERS[s.id]||[]).forEach(c => axes.push(c)));
    const cx = w/2, cy = h/2 + 6, R = Math.min(w,h)/2 - 54;
    const n = axes.length;
    const dark = document.documentElement.getAttribute("data-theme")==="dark";
    const rootCss = getComputedStyle(document.documentElement);
    const cssVar = (name, fallback) => { const v = rootCss.getPropertyValue(name); return (v && v.trim()) || fallback; };
    const accent = cssVar("--indigo", "#4F46E5");
    const accent2 = cssVar("--violet", "#8B5CF6");
    const amberC = cssVar("--amber", "#F59E0B");
    const grid = dark ? "rgba(148,163,230,.20)" : "rgba(100,116,139,.25)";
    const ink = cssVar("--ink", dark ? "#E2E8F0" : "#0F172A");
    const hexA = (hex, a) => {
      const h = String(hex || "").replace("#", "").trim();
      if (h.length !== 6 || /[^0-9a-f]/i.test(h)) return hex;
      const num = parseInt(h, 16);
      return `rgba(${(num >> 16) & 255},${(num >> 8) & 255},${num & 255},${a})`;
    };
    const shortName = t => t
      .replace("Work and Energy","Work & Energy")
      .replace("Circular Motion","Circular")
      .replace("Mole Concept & Molarity","Mole & Molarity")
      .replace("Stoichiometry & pH","Stoich. & pH")
      .replace("Fractions & Ratio","Fractions");

    if (radarAnim) cancelAnimationFrame(radarAnim);
    const reduced = window.EDU.Motion && EDU.Motion.reduced();
    const t0 = performance.now();
    const dur = reduced ? 0 : 650;

    function drawFrame(now) {
      const prog = dur ? Math.min(1, (now - t0) / dur) : 1;
      const ease = 1 - Math.pow(1 - prog, 3);

      ctx.setTransform(dpr,0,0,dpr,0,0);
      ctx.clearRect(0,0,w,h);

      for (let r=1;r<=4;r++){
        ctx.beginPath();
        for (let i=0;i<=n;i++){ const ang = -Math.PI/2 + i*2*Math.PI/n; const x=cx+Math.cos(ang)*R*r/4, y=cy+Math.sin(ang)*R*r/4; i?ctx.lineTo(x,y):ctx.moveTo(x,y); }
        ctx.strokeStyle = grid; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.fillStyle = ink; ctx.font = "600 10.5px Inter, sans-serif";
      for (let i=0;i<n;i++){
        const ang = -Math.PI/2 + i*2*Math.PI/n;
        ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(cx+Math.cos(ang)*R, cy+Math.sin(ang)*R); ctx.strokeStyle=grid; ctx.stroke();
        const lx = cx+Math.cos(ang)*(R+14), ly = cy+Math.sin(ang)*(R+14);
        ctx.textAlign = Math.abs(Math.cos(ang))<0.25?"center":(Math.cos(ang)>0?"left":"right");
        ctx.textBaseline = "middle";
        ctx.fillText(shortName(axes[i]), lx, ly);
      }

      ctx.beginPath();
      axes.forEach((ax,i)=>{
        const m = mastery[ax];
        const score = (m ? m.score/100 : 0.05) * ease;
        const ang = -Math.PI/2 + i*2*Math.PI/n;
        const x = cx+Math.cos(ang)*R*score, y = cy+Math.sin(ang)*R*score;
        i?ctx.lineTo(x,y):ctx.moveTo(x,y);
      });
      ctx.closePath();
      const grad = ctx.createLinearGradient(0,cy-R,0,cy+R);
      grad.addColorStop(0, hexA(accent2, .52)); grad.addColorStop(1, hexA(amberC, .38));
      ctx.fillStyle = grad; ctx.fill();
      ctx.strokeStyle = accent; ctx.lineWidth = 2.2; ctx.stroke();

      axes.forEach((ax,i)=>{
        const m = mastery[ax]; const score = (m ? m.score/100 : 0.05) * ease;
        const ang = -Math.PI/2 + i*2*Math.PI/n;
        const x = cx+Math.cos(ang)*R*score, y = cy+Math.sin(ang)*R*score;
        ctx.beginPath(); ctx.arc(x,y,3.5,0,Math.PI*2); ctx.fillStyle=accent; ctx.fill();
      });

      if (prog < 1) radarAnim = requestAnimationFrame(drawFrame);
    }

    radarAnim = requestAnimationFrame(drawFrame);
    EDU.$("#radarLegend").innerHTML = `<span><b style="background:var(--indigo)"></b>Mastery (0–100%)</span><span><b style="background:var(--mint)"></b>Strong ≥80%</span><span><b style="background:var(--amber)"></b>Improving 60–79%</span><span><b style="background:var(--rose)"></b>Needs revision &lt;40%</span>`;
  }

  return { render };
})();

/* ================================================================
   Interactive Hero Cognitive X-Ray Workbench
   ================================================================ */
EDU.initHeroDemo = function () {
  const host = EDU.$("#heroDemoCard");
  if (!host) return;
  const demoQ = {
    id:"hero1", subj:"mathematics", chapter:"Linear Equations",
    prompt:"If 2x + 5 = 15, find x.",
    answer:"5",
    distractors:{ "10":"ALG_ISO_VAR", "-5":"ALG_SIGN_ERROR", "7.5":"ALG_ISO_VAR", "20":"ALG_SIGN_ERROR", "4":"ARITH_SLIP" },
    explain:"Subtract 5 from both sides → 2x = 10; divide by 2 → x = 5."
  };
  const choices = ["10", "-5", "7.5", "5"];

  function run(ans) {
    const clean = String(ans ?? "").trim() || "10";
    const diag = EDU.diagnose(demoQ, clean);
    const bar = host.querySelector(".scanbar");
    if (bar) { bar.classList.remove("flash"); void bar.offsetWidth; bar.classList.add("flash"); }

    const row = host.querySelector("#heroAnsRow");
    if (row) {
      row.innerHTML = choices.map(c =>
        `<button type="button" class="demo-chip ${c===clean ? (diag.correct?"good-sel":"bad-sel") : ""}" data-ans="${c}">x = ${c}</button>`
      ).join("") + `<span class="good">Target: x = 5</span>`;
      row.querySelectorAll(".demo-chip").forEach(b => b.onclick = () => run(b.dataset.ans));
    }

    const list = host.querySelector("#heroMiniDiag");
    const traceEl = host.querySelector("#heroMiniTrace");
    const updateBody = () => {
      if (list) {
        if (diag.correct) {
          list.innerHTML = `<li class="ok"><b>100%</b> · Concept intact! Try clicking <code>x = 10</code> or typing <code>20</code> to watch the X-Ray trace the error.</li>`;
        } else {
          list.innerHTML = diag.possibilities.slice(0,2).map((p,i)=>
            `<li><b>${Math.round(p.confidence*100)}%</b> ${i===0?"likely":"possible"} · ${p.name} <span class="tag">${p.code}</span></li>`
          ).join("");
        }
      }
      if (traceEl) {
        traceEl.innerHTML = diag.correct ? "" : EDU.renderTraceHTML(diag.trace);
      }
    };
    if (list && window.EDU.Motion) EDU.Motion.animateSwap(list, updateBody);
    else updateBody();
  }

  const cIn = host.querySelector("#heroCustomIn");
  const cBtn = host.querySelector("#heroCustomBtn");
  const fireCustom = () => { if (cIn && cIn.value.trim()) run(cIn.value.trim()); };
  if (cBtn) cBtn.onclick = fireCustom;
  if (cIn) cIn.onkeydown = e => { if (e.key === "Enter") fireCustom(); };

  run("10");
};

/* ================================================================
   Navigation + boot
   ================================================================ */
EDU.nav = function (view) {
  if (view !== "games" && window.EDU.Games && EDU.Games.cleanup) EDU.Games.cleanup();
  const activeTab = EDU.$(`.tab[data-view="${view}"]`);
  EDU.$$(".tab").forEach(t=> t.classList.toggle("active", t.dataset.view === view));
  if (window.EDU.Motion) {
    EDU.Motion.glideNav(activeTab);
    EDU.Motion.switchView(view);
  } else {
    EDU.$$(".view").forEach(v=> v.classList.toggle("active", v.id === "view-"+view));
    window.scrollTo({ top:0, behavior:"smooth" });
  }
  // Views that must re-render whenever they become active (works for tab clicks, palette, AI actions…)
  if (view === "progress" && EDU.Progress) EDU.Progress.render();
  if (view === "copilot" && window.EDU.Copilot) EDU.Copilot.render();
  document.dispatchEvent(new CustomEvent("edu:nav", { detail: view }));
};

EDU.seedSample = function () {
  EDU.Store.reset();
  const sample = [
    ["physics","Laws of Motion",0,"NL_NETFORCE",80],["physics","Laws of Motion",1,85],["physics","Laws of Motion",1,90],
    ["physics","Friction",1,70],["physics","Friction",0,"FRIC_DIR",78],["physics","Friction",1,90],
    ["physics","Work and Energy",1,45],["physics","Work and Energy",1,88],["physics","Work and Energy",1,92],
    ["physics","Circular Motion",0,"CIRC_VSQ",80],["physics","Circular Motion",0,"CIRC_TENSION",60],
    ["mathematics","Linear Equations",0,"ALG_ISO_VAR",85],["mathematics","Linear Equations",0,"ALG_SIGN_ERROR",75],["mathematics","Linear Equations",1,88],["mathematics","Linear Equations",1,92],
    ["chemistry","Mole Concept & Molarity",1,82],["chemistry","Mole Concept & Molarity",0,"CHEM_MOLARITY_VOL",76],
    ["chemistry","Stoichiometry & pH",1,40],["chemistry","Stoichiometry & pH",1,85]
  ];
  sample.forEach(s=> EDU.Store.recordAttempt({
    subj:s[0], chapter:s[1], topic:s[1], questionId:"seed",
    correct:!!s[2], code:s[2]?null:s[3], confidence: s[2]?s[3]:s[4]
  }));
  EDU.Store.addGamePoints(30);
  EDU.toast("Sample JEE/NEET-prep student loaded");
  EDU.Progress.render();
  if (EDU.refreshGameCards) EDU.refreshGameCards();
};

document.addEventListener("DOMContentLoaded", () => {
  // nav (EDU.nav re-renders Progress / Copilot on demand)
  EDU.$$(".tab").forEach(t=> t.onclick = ()=>{ EDU.nav(t.dataset.view); });
  document.addEventListener("click", e=>{
    const g = e.target.closest("[data-goto]");
    if (g) EDU.nav(g.dataset.goto);
  });

  // theme + font size (delegates to EDU.Theme from extras.js; tiny fallback if extras didn't load)
  if (window.EDU.Theme) {
    const tt = EDU.$("#themeToggle");
    if (tt) tt.onclick = ()=> EDU.Theme.cycleMode();
    const ft = EDU.$("#fontToggle");
    if (ft) ft.onclick = ()=> EDU.Theme.cycleFont();
  } else {
    EDU.$("#themeToggle").onclick = ()=>{
      const cur = document.documentElement.getAttribute("data-theme")==="dark" ? "light":"dark";
      document.documentElement.setAttribute("data-theme", cur);
      if (EDU.$("#view-progress").classList.contains("active")) EDU.Progress.render();
    };
    const sizes = ["15px","16px","18px"]; let si = 1;
    EDU.$("#fontToggle").onclick = ()=>{ si = (si+1)%sizes.length; document.documentElement.style.setProperty("--fs", sizes[si]); };
  }

  // Guided loop CTA on Home
  const btnGuided = EDU.$("#btnGuidedLoop");
  if (btnGuided) {
    btnGuided.onclick = () => {
      if (window.EDU.Copilot) EDU.Copilot.actionDrill(EDU.Copilot.weakest());
      else { EDU.nav("test"); }
    };
  }

  // Feature bento grid on Home
  const feats = [
    { ic:"🧠", t:"Mind-Trace Replay", d:"Side-by-side comparison showing the exact step where thinking branched off — on every single miss.", go:"test", cls:"span-2 accent" },
    { ic:"🤖", t:"AI Director & Copilot", d:"Daily briefing, auto-generated missions, autopilot drills and a chat that actually executes actions across every module.", go:"copilot", cls:"span-2" },
    { ic:"🎮", t:"11 Brain Games", d:"Reasoning, speed, vocabulary and focus games with personal bests feeding live Recovery XP.", go:"games" },
    { ic:"📝", t:"Smart Notes Studio", d:"Tiered notes, clickable concept maps, audio read-aloud, formula sheets & flip flashcards.", go:"notes" },
    { ic:"📊", t:"Mastery Radar & Delta", d:"Animated radar, before/after growth badges, calibration signal & clickable heatmap.", go:"progress" },
    { ic:"⏱️", t:"Focus Sprints", d:"15/25/45-minute deep-work timer with XP rewards and AI pacing suggestions.", act:"focus", cls:"accent" },
    { ic:"🏆", t:"Achievements & Streaks", d:"16 unlockable badges, three daily AI missions and a streak that rewards consistency.", act:"achievements" },
    { ic:"🔐", t:"Local Profiles & Backup", d:"Sign in locally, keep private progress per profile and export JSON backups anytime.", act:"account" }
  ];
  const featureGrid = EDU.$("#featureGrid");
  if (featureGrid) {
    featureGrid.innerHTML = feats.map((f, i) => `<article class="svc ${f.cls||""}" role="button" tabindex="0" ${f.go?`data-goto="${f.go}"`:`data-act="${f.act}"`} aria-label="${f.t}"><div class="svc-in"><span class="svc-n" aria-hidden="true">0${i+1}</span><span class="svc-ic" aria-hidden="true">${f.ic}</span><h3>${f.t}</h3><p>${f.d}</p><span class="svc-arrow" aria-hidden="true">→</span></div></article>`).join("");
  }

  EDU.initHeroDemo();

  // Test Hub wiring
  const fSub = EDU.$("#fSubject"), fTopic = EDU.$("#fTopic");
  fSub.innerHTML = EDU.SUBJECTS.map(s=>`<option value="${s.id}">${s.name}</option>`).join("");
  const fillTopics = ()=>{ fTopic.innerHTML = (EDU.CHAPTERS[fSub.value]||[]).map(c=>`<option>${c}</option>`).join(""); };
  fillTopics(); fSub.onchange = fillTopics;
  EDU.$("#fCount").oninput = e => EDU.$("#fCountVal").textContent = e.target.value;
  EDU.$("#btnStartTest").onclick = ()=> EDU.Test.start({
    subj:fSub.value, chapter:fTopic.value, difficulty:EDU.$("#fDifficulty").value,
    count:parseInt(EDU.$("#fCount").value,10), exam:EDU.$("#fExam").checked, confidence:EDU.$("#fConfidence").checked
  });
  EDU.$("#btnQuitTest").onclick = ()=> EDU.Test.reset();
  EDU.__quickScan = ()=>{
    EDU.nav("test");
    EDU.Test.start({ subj:"physics", chapter:"Laws of Motion", difficulty:"medium", count:4, exam:false, confidence:true });
  };
  EDU.$("#btnQuickScan").onclick = ()=> EDU.__quickScan();

  // Keyboard shortcuts for active MCQ in Test Hub (1-4 or A-D)
  document.addEventListener("keydown", e => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (!EDU.$("#view-test")?.classList.contains("active")) return;
    if (EDU.$("#testRunner")?.classList.contains("hidden")) return;
    const keyMap = { "1":0, "2":1, "3":2, "4":3, "a":0, "b":1, "c":2, "d":3 };
    const idx = keyMap[e.key.toLowerCase()];
    if (idx !== undefined) {
      const opts = EDU.$$("#rBody .opt");
      if (opts[idx]) opts[idx].click();
    }
  });

  // Games Arena wiring (Reasoning · Speed & Vocabulary · Focus Gym)
  EDU.refreshGameCards = function () {
    const ext = window.EDU.Extras;
    const renderCards = (items) => items.map(([key,fn])=>{
      const g = EDU.GAMES[key]; if (!g) return "";
      const best = ext && ext.best ? ext.best(key) : 0;
      const tag = g.tag || (key === "formula" || key === "stroop" ? "Speed" : "");
      return `<div class="game-card" data-game="${fn}"><div class="ic">${g.ic}</div>${tag?`<span class="game-tag">${tag}</span>`:""}<h3>${g.label}</h3><p>${g.blurb}</p>${best?`<span class="best">★ Best ${best} XP</span>`:""}</div>`;
    }).join("");

    const grids = [
      ["#gameGridReason", [["spotError","spotError"],["formula","formulaFighter"],["conceptConnect","conceptConnect"]]],
      ["#gameGridSpeed", [["numberNinja","numberNinja"],["unitDuel","unitDuel"],["patternPulse","patternPulse"],["scienceScramble","scienceScramble"]]],
      ["#gameGridFocus", [["memoryMatrix","memoryMatrix"],["sequence","sequence"],["stroop","stroop"],["cardMatch","cardMatch"]]]
    ];
    grids.forEach(([sel, items]) => {
      const el = EDU.$(sel);
      if (el) el.innerHTML = renderCards(items);
    });

    EDU.$$("#view-games .game-card").forEach(c=> c.onclick = ()=>{
      const stage = EDU.$("#gameStage");
      if (window.EDU.Motion) EDU.Motion.revealPanel(stage);
      else stage.classList.remove("hidden");
      if (window.EDU.Motion && EDU.Motion.scrollToEl) EDU.Motion.scrollToEl(stage);
      else stage.scrollIntoView({ behavior:"smooth", block:"start" });
      EDU.Games[c.dataset.game](stage, ()=>{
        if (window.EDU.Motion) EDU.Motion.hidePanel(stage);
        else stage.classList.add("hidden");
      });
    });
    if (window.EDU.Motion) EDU.Motion.observeNew(EDU.$("#view-games"));
  };
  EDU.refreshGameCards();

  // Notes wiring
  const nSub = EDU.$("#nSubject"), nTopic = EDU.$("#nTopic");
  nSub.innerHTML = EDU.SUBJECTS.map(s=>`<option value="${s.id}">${s.name}</option>`).join("");
  const fillNTopics = ()=>{ nTopic.innerHTML = (EDU.CHAPTERS[nSub.value]||[]).map(c=>`<option>${c}</option>`).join(""); };
  fillNTopics(); nSub.onchange = fillNTopics;
  EDU.$("#btnGenNotes").onclick = ()=> EDU.Notes.render(EDU.$("#notesOut"), nSub.value, nTopic.value, { fresh:true });

  // Progress wiring
  EDU.$("#btnReset").onclick = ()=>{ EDU.Store.reset(); EDU.Progress.render(); EDU.refreshGameCards(); if (window.EDU.Extras) EDU.Extras.refreshUI(true); EDU.toast("Progress reset"); };
  EDU.$("#btnSeed").onclick = ()=> { EDU.seedSample(); if (window.EDU.Extras) EDU.Extras.refreshUI(true); };
  const exportBtn = EDU.$("#btnExportReport");
  if (exportBtn) {
    exportBtn.onclick = ()=>{
      const st = EDU.Store.get(), m = EDU.Store.mastery(), cal = EDU.Store.calibration();
      const lines = [
        `EDU-SCAN AI — Learning Improvement Report`,
        `Attempts: ${st.attempts.length} | Correct: ${st.attempts.filter(a=>a.correct).length} | Recovery XP: ${st.gamePoints}`,
        `Calibration: ${cal.calibrated} calibrated, ${cal.overconfident} over-confident, ${cal.underconfident} hidden mastery`,
        ``, `Concept Mastery:`,
        ...Object.entries(m).map(([k,v])=>`- ${k}: ${v.score}% (${v.correct}/${v.attempts})`)
      ].join("\n");
      navigator.clipboard?.writeText(lines).then(
        ()=> EDU.toast("Diagnostic report copied 📋"),
        ()=> window.print()
      );
    };
  }

  // Slide-over Quick AI Drawer wiring
  const fab = EDU.$("#fabAI");
  const drwClose = EDU.$("#drawerClose");
  const drwBack = EDU.$("#aiBackdrop");
  if (fab) fab.onclick = ()=>{ if (window.EDU.Copilot) EDU.Copilot.openDrawer(); };
  if (drwClose) drwClose.onclick = ()=>{ if (window.EDU.Copilot) EDU.Copilot.closeDrawer(); };
  if (drwBack) drwBack.onclick = ()=>{ if (window.EDU.Copilot) EDU.Copilot.closeDrawer(); };

  // Demo sample loads for an active guest session only.
  // First-time visitors pick sign in / create profile / continue as guest in the auth overlay,
  // and member profiles always start clean.
  if (!EDU.Store.get().attempts.length && (!window.EDU.Accounts || EDU.Accounts.isGuest())) EDU.seedSample();
  EDU.updateXP();
  EDU.Progress.render();
  if (window.EDU.Copilot) EDU.Copilot.render();
  if (window.EDU.Motion) EDU.Motion.init();
  EDU.$("#footStatus").textContent = "Ready · offline engine · " + new Date().toLocaleDateString();
});
