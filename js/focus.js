/* EDU-SCAN AI — Attention, Focus & Memory games.
   Adds four brain-training games that build focus, working memory and
   inhibition — plus clean timer lifecycle management. All offline. */
window.EDU = window.EDU || {};

(function () {
  const ri = (a,b)=>Math.floor(Math.random()*(b-a+1))+a;
  const shuffle = a => a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
  const pts = (n, key) => {
    if (window.EDU.Store && n > 0) {
      if (window.EDU.Extras && EDU.Extras.recordGame) window.EDU.Extras.recordGame(key || "arcade", n);
      else window.EDU.Store.addGamePoints(n);
      if (window.EDU.refreshGameCards) window.EDU.refreshGameCards();
    }
  };

  const timers = new Set(), intervals = new Set();
  function later(fn, ms){ const id = setTimeout(()=>{ timers.delete(id); fn(); }, ms); timers.add(id); return id; }
  function every(fn, ms){ const id = setInterval(fn, ms); intervals.add(id); return id; }
  function clearAll(){
    timers.forEach(clearTimeout); timers.clear();
    intervals.forEach(clearInterval); intervals.clear();
  }

  // Chain into EDU.Games.cleanup if present
  const prevCleanup = EDU.Games && EDU.Games.cleanup;
  function fullCleanup(){ clearAll(); if (prevCleanup) prevCleanup(); }

  function head(title, sub, right){
    return `<div class="g-stage-head"><div><b>${title}</b> <span class="hint">${sub}</span></div>
      <div class="g-score">${right||""}</div></div>`;
  }
  function backBtn(){ return `<div class="row-end"><button class="btn ghost small" data-exit>Back to games</button></div>`; }
  function wireExit(stage, onExit){ const b=stage.querySelector("[data-exit]"); if(b) b.onclick=()=>{ fullCleanup(); onExit(); }; }

  /* ---------------- 1. Memory Matrix (working memory / focus) ---------------- */
  function memoryMatrix(stage, onExit){
    fullCleanup();
    const N = 4; let round = 0, target = 3, scoreVal = 0;
    function render(){
      if (round >= 5) return finish();
      const lit = new Set(shuffle([...Array(N*N).keys()]).slice(0, target));
      let cellHTML = "";
      for (let i=0;i<N*N;i++) cellHTML += `<div class="mm-cell" data-i="${i}"></div>`;
      stage.innerHTML = head("🧠 Memory Matrix","memorise the lit cells", `Round ${round+1}/5 · ${scoreVal} pts`)
        + `<p class="hint">Watch the pattern… it hides in a moment.</p>
           <div class="mm-grid" style="--n:${N}">${cellHTML}</div>`
        + backBtn();
      wireExit(stage, onExit);
      const cells = stage.querySelectorAll(".mm-cell");
      lit.forEach(i => cells[i].classList.add("lit"));
      later(()=>{
        cells.forEach(c=>c.classList.remove("lit"));
        const p = stage.querySelector("p");
        if (p) p.textContent = "Now click every cell that was lit.";
        let found = 0, wrong = 0;
        cells.forEach((c,i)=>{
          c.onclick = ()=>{
            if (c.classList.contains("done")) return;
            c.classList.add("done");
            if (lit.has(i)){ c.classList.add("ok"); found++;
              if (found === lit.size){
                scoreVal += (!wrong ? target*2 : target);
                target = Math.min(8, target+1);
                later(()=>{ round++; render(); }, 700);
              }
            } else { c.classList.add("bad"); wrong++; }
          };
        });
      }, 1300);
    }
    function finish(){
      fullCleanup();
      pts(scoreVal, "memoryMatrix");
      if (scoreVal >= 25 && window.EDU.Motion) EDU.Motion.confetti();
      stage.innerHTML = head("🧠 Memory Matrix","complete", `${scoreVal} pts`)
        + `<p>Working memory + focus trained. Score saved to your progress.</p>
           <div class="row-end"><button class="btn primary" data-again>Play again</button>
           <button class="btn ghost" data-exit>Back to games</button></div>`;
      stage.querySelector("[data-again]").onclick = ()=>{ round=0; target=3; scoreVal=0; render(); };
      wireExit(stage, onExit);
    }
    render();
  }

  /* ---------------- 2. Focus Sequence (Simon — attention & memory) ---------------- */
  function sequence(stage, onExit){
    fullCleanup();
    const pads = ["#4F46E5","#10B981","#F59E0B","#F43F5E"];
    let seq = [], input = [], showing = false, scoreVal = 0, round = 1;
    function render(){
      stage.innerHTML = head("🎯 Focus Sequence","repeat the colour pattern", `Level ${round} · ${scoreVal} pts`)
        + `<p class="hint" id="seqMsg">Watch closely…</p>
           <div class="simon-grid">${pads.map((c,i)=>`<button class="simon-pad" data-i="${i}" style="--c:${c}"></button>`).join("")}</div>`
        + backBtn();
      wireExit(stage, onExit);
      stage.querySelectorAll(".simon-pad").forEach(pad=>{
        pad.onclick = ()=>{
          if (showing) return;
          const i = +pad.dataset.i;
          flash(pad);
          input.push(i);
          const k = input.length-1;
          if (input[k] !== seq[k]) return fail();
          if (input.length === seq.length) {
            scoreVal += seq.length;
            later(nextRound, 550);
          }
        };
      });
      show();
    }
    function flash(el){ el.classList.add("on"); later(()=>el.classList.remove("on"), 340); }
    function show(){
      showing = true; const msg = stage.querySelector("#seqMsg");
      if (msg) msg.textContent = "Watch closely…";
      seq.push(ri(0,3));
      seq.forEach((idx, k)=>{
        later(()=>{ const el = stage.querySelector(`.simon-pad[data-i="${idx}"]`); if (el) flash(el); }, 480*k + 350);
      });
      later(()=>{ showing=false; input=[]; const m2 = stage.querySelector("#seqMsg"); if (m2) m2.textContent = "Your turn — repeat the pattern."; }, 480*seq.length + 450);
    }
    function nextRound(){ round++; render(); }
    function fail(){
      fullCleanup();
      pts(scoreVal, "sequence");
      if (round >= 4 && window.EDU.Motion) EDU.Motion.confetti();
      stage.innerHTML = head("🎯 Focus Sequence","game over", `${scoreVal} pts · reached level ${round}`)
        + `<p>You reached <b>level ${round}</b>. Sustained attention improves with each try. Score saved to your progress.</p>
           <div class="row-end"><button class="btn primary" data-again>Play again</button>
           <button class="btn ghost" data-exit>Back to games</button></div>`;
      stage.querySelector("[data-again]").onclick = ()=>{ seq=[]; input=[]; scoreVal=0; round=1; render(); };
      wireExit(stage, onExit);
    }
    render();
  }

  /* ---------------- 3. Stroop Focus (inhibition / cognitive control) ---------------- */
  function stroop(stage, onExit){
    fullCleanup();
    const colors = ["red","green","blue","yellow"];
    const hex = { red:"#F43F5E", green:"#10B981", blue:"#4F46E5", yellow:"#F59E0B" };
    let scoreVal = 0, streak = 0, timeLeft = 30, locked = false, q = null;

    function tick(){ timeLeft--; const t=stage.querySelector(".g-timer"); if(t) t.textContent="⏱ "+Math.max(0,timeLeft)+"s"; if(timeLeft<=0) end(); }
    function make(){
      const word = colors[ri(0,3)];
      let ink = colors[ri(0,3)];
      if (ink === word) ink = colors[(colors.indexOf(ink)+1)%4];   // force a conflict
      q = { word, ink };
    }
    function render(){
      make();
      stage.innerHTML = head("🎨 Stroop Focus","tap the INK colour, not the word", `<span class="g-timer">⏱ ${timeLeft}s</span> · streak ${streak} · ${scoreVal} pts`)
        + `<div class="stroop-word" style="color:${hex[q.ink]}">${q.word.toUpperCase()}</div>
           <div class="stroop-btns">${colors.map(c=>`<button class="stroop-b" data-c="${c}" style="--c:${hex[c]}">${c}</button>`).join("")}</div>`
        + backBtn();
      wireExit(stage, onExit);
      stage.querySelectorAll(".stroop-b").forEach(b=> b.onclick = ()=> choose(b.dataset.c));
    }
    function choose(c){
      if (locked || timeLeft <= 0) return;
      locked = true;
      if (c === q.ink){ scoreVal += 10 + streak*2; streak++; }
      else { streak = 0; }
      later(()=>{ locked=false; if (timeLeft>0) render(); }, 220);
    }
    function end(){
      fullCleanup();
      const earned = Math.max(1, Math.floor(scoreVal/8));
      pts(earned, "stroop");
      if (scoreVal >= 60 && window.EDU.Motion) EDU.Motion.confetti();
      stage.innerHTML = head("🎨 Stroop Focus","time's up", `${scoreVal} pts (+${earned} saved)`)
        + `<p>Resisting the automatic reading response trains <b>focus and impulse control</b> — skills that transfer to careful exam reading. Score saved.</p>
           <div class="row-end"><button class="btn primary" data-again>Play again</button>
           <button class="btn ghost" data-exit>Back to games</button></div>`;
      stage.querySelector("[data-again]").onclick = ()=>{ scoreVal=0; streak=0; timeLeft=30; locked=false; every(tick,1000); render(); };
      wireExit(stage, onExit);
    }
    every(tick, 1000);
    render();
  }

  /* ---------------- 4. Card Match (visual memory) ---------------- */
  function cardMatch(stage, onExit){
    fullCleanup();
    const icons = ["π","∑","√","θ","Ω","∫","Δ","λ"];
    let deck = shuffle([...icons, ...icons].map((s,i)=>({ s, id:i })));
    let first = null, lock = false, moves = 0, found = 0;
    function render(){
      stage.innerHTML = head("🃏 Card Match","find all pairs from memory", `Moves: ${moves} · Pairs ${found}/8`)
        + `<div class="cm-grid">${deck.map((c,i)=>`<div class="cm-card" data-i="${i}"><span class="cm-face">${c.s}</span></div>`).join("")}</div>`
        + backBtn();
      wireExit(stage, onExit);
      stage.querySelectorAll(".cm-card").forEach(el=> el.onclick = ()=> flip(el));
    }
    function flip(el){
      if (lock || el.classList.contains("done") || el.classList.contains("up")) return;
      el.classList.add("up");
      if (!first){ first = el; return; }
      moves++;
      const i = +el.dataset.i, j = +first.dataset.i;
      const hdr = stage.querySelector(".g-score"); if (hdr) hdr.textContent = `Moves: ${moves} · Pairs ${found}/8`;
      if (deck[i].s === deck[j].s){
        el.classList.add("done"); first.classList.add("done");
        found++; first = null;
        const h2 = stage.querySelector(".g-score"); if (h2) h2.textContent = `Moves: ${moves} · Pairs ${found}/8`;
        if (found === 8) finish();
      } else {
        lock = true; const a = first; first = null;
        later(()=>{ el.classList.remove("up"); a.classList.remove("up"); lock = false; }, 750);
      }
    }
    function finish(){
      fullCleanup();
      const bonus = Math.max(4, 40 - moves);
      pts(bonus, "cardMatch");
      if (window.EDU.Motion) EDU.Motion.confetti();
      stage.innerHTML = head("🃏 Card Match","complete", `${moves} moves`)
        + `<p>All pairs found in <b>${moves}</b> moves. Memory bonus: +${bonus} pts. Score saved.</p>
           <div class="row-end"><button class="btn primary" data-again>Play again</button>
           <button class="btn ghost" data-exit>Back to games</button></div>`;
      stage.querySelector("[data-again]").onclick = ()=>{ deck = shuffle([...icons,...icons].map((s,i)=>({s,id:i}))); first=null; lock=false; moves=0; found=0; render(); };
      wireExit(stage, onExit);
    }
    render();
  }

  /* register with the game catalog so the Games Hub picks them up */
  EDU.GAMES.memoryMatrix = { label:"Memory Matrix", ic:"🧠", blurb:"Memorise the lit cells and recall the pattern — trains working memory & focus." };
  EDU.GAMES.sequence     = { label:"Focus Sequence", ic:"🎯", blurb:"Repeat the growing colour sequence — builds sustained attention." };
  EDU.GAMES.stroop       = { label:"Stroop Focus",  ic:"🎨", blurb:"Tap the ink colour, not the word — trains impulse control & concentration." };
  EDU.GAMES.cardMatch    = { label:"Card Match",    ic:"🃏", blurb:"Flip and match symbol pairs from memory — sharpens visual recall." };

  EDU.Games = Object.assign(EDU.Games || {}, { memoryMatrix, sequence, stroop, cardMatch, cleanup: fullCleanup });
})();
