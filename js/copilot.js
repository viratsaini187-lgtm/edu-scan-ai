/* EDU-SCAN AI — Copilot: the orchestration layer that "manages it all".
   Deterministic, offline intent router that commands the Test Hub, Notes Hub,
   diagnosis engine and progress store — so the agent, not the student, drives
   the study loop. Swap route() for an LLM tool-calling loop in production. */
window.EDU = window.EDU || {};

EDU.Copilot = (function () {
  const BASE = "eduscan_copilot_v1";
  let state = load();
  let chat = [];      // in-memory conversation
  let busy = false;

  function key(){ return (window.EDU.Accounts && EDU.Accounts.dataKey) ? EDU.Accounts.dataKey(BASE) : BASE; }
  function load() {
    try { const s = JSON.parse(localStorage.getItem(key())); if (s) return Object.assign({ autopilot:true, feed:[], queued:null }, s); } catch(e){}
    return { autopilot:true, feed:[], queued:null };
  }
  function save(){ try { localStorage.setItem(key(), JSON.stringify(state)); } catch(e){} }
  function reload(){ state = load(); chat = []; busy = false; render(); }
  function exportState(){ return JSON.parse(JSON.stringify({ autopilot: state.autopilot, feed: state.feed || [], queued: state.queued || null })); }
  function importState(s){
    if (!s || typeof s !== "object") return;
    state = { autopilot: s.autopilot !== false, feed: Array.isArray(s.feed) ? s.feed.slice(0, 40) : [], queued: s.queued || null };
    save(); chat = []; render();
  }

  function esc(s){ return String(s).replace(/[&<>"']/g, c=>({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }

  function log(text){
    state.feed.unshift({ text, t: Date.now() });
    state.feed = state.feed.slice(0, 40); save(); renderFeed();
    const s = EDU.$("#aiStatusText"); if (s && chat.length===0) s.textContent = text;
  }

  /* ---------- analytics the agent reasons over ---------- */
  function mastery(){ return EDU.Store.mastery(); }
  function weakest(){
    const m = mastery();
    const entries = Object.entries(m).filter(([,v])=>v.attempts>0);
    if (!entries.length) return { topic:"Laws of Motion", chapter:"Laws of Motion", subj:"physics", data:null };
    entries.sort((a,b)=>a[1].score-b[1].score);
    const [topic,v] = entries[0];
    return { topic, chapter:v.chapter, subj:v.subj, data:v };
  }
  function topMistake(){
    const c = EDU.Store.misconceptionCounts();
    const e = Object.entries(c).sort((a,b)=>b[1]-a[1])[0];
    return e ? { code:e[0], n:e[1], m:EDU.MISCONCEPTIONS[e[0]] } : null;
  }
  function topicForCode(code){
    const q = EDU.QUESTIONS.find(item => Object.values(item.distractors||{}).includes(code));
    if (q) return { subj:q.subj, chapter:q.chapter, topic:q.chapter, data: mastery()[q.chapter] || null };
    return weakest();
  }

  /* ---------- small-AI decision layer: insights + next best action ---------- */
  function insights(){
    const st = EDU.Store.get();
    const total = st.attempts.length;
    const right = st.attempts.filter(a=>a.correct).length;
    const acc = total ? Math.round(right/total*100) : 0;
    const w = weakest(), tm = topMistake();
    const cal = EDU.Store.calibration();
    const out = [];
    if (!total) {
      out.push({ ic:"◎", tone:"info", text:"No attempts yet — run a quick diagnostic scan so I can map your thinking." });
      out.push({ ic:"⏱️", tone:"info", text:"Tip: a 15-minute Focus Sprint is the easiest way to start." });
      out.push({ ic:"🎮", tone:"info", text:"Warm up in the Games Arena while you decide." });
      return out;
    }
    out.push({ ic:"🎯", tone: acc>=70?"good":"warn", text:`Accuracy is <b>${acc}%</b> across <b>${total}</b> attempts (${right} correct).` });
    if (w.data) out.push({ ic:"🧭", tone: w.data.score<60?"warn":"info", text:`Weakest concept: <b>${w.topic}</b> at <b>${w.data.score}%</b> mastery (${w.data.correct}/${w.data.attempts}).` });
    if (tm) out.push({ ic:"🔬", tone:"warn", text:`Top blocker: <b>${tm.m.name}</b> seen <b>${tm.n}×</b>. ${tm.m.remedy}` });
    if (cal.tracked) {
      if (cal.overconfident > cal.underconfident) out.push({ ic:"⚖️", tone:"warn", text:`Over-confidence signal: <b>${cal.overconfident}</b> confident misses — slow down and verify the key step.` });
      else if (cal.underconfident > 0) out.push({ ic:"💡", tone:"good", text:`Hidden mastery: <b>${cal.underconfident}</b> correct answers given with low confidence. Trust your method!` });
      else out.push({ ic:"⚖️", tone:"good", text:"Your confidence is well-calibrated with your accuracy. Keep rating certainty honestly." });
    }
    if (window.EDU.Extras) {
      const ext = EDU.Extras;
      const streakN = ext.streak();
      if (streakN > 0) out.push({ ic:"🔥", tone:"good", text:`You're on a <b>${streakN}-day streak</b>. One session today keeps it alive.` });
      const dd = ext.today();
      out.push({ ic:"⚡", tone:"info", text:`Today: <b>${dd.xp||0} XP</b>, <b>${dd.focusMin||0} focused min</b>, <b>${dd.games||0}</b> games played.` });
    }
    return out;
  }

  function nextAction(){
    if (state.queued) {
      const q = state.queued;
      return { label: `▶ Drill ${q.topic} (queued)`, run: () => { state.queued = null; save(); actionDrill(q); } };
    }
    const st = EDU.Store.get();
    const w = weakest();
    if (!st.attempts.length) return { label: "◎ Start diagnostic scan", run: () => { if (EDU.__quickScan) EDU.__quickScan(); else actionDrill(w); } };
    if (w.data && w.data.score < 70) return { label: `▶ Drill weakest: ${w.topic}`, run: () => actionDrill(w) };
    const tm = topMistake();
    if (tm && tm.m) return { label: `📝 Fix “${tm.m.name.length > 24 ? tm.m.name.slice(0,24)+"…" : tm.m.name}”`, run: () => actionNotes(topicForCode(tm.code)) };
    return { label: "🎮 Play a brain game", run: () => { EDU.nav("games"); } };
  }

  /* The AI Director's one-tap session: picks the next best action and executes it. */
  function runSession(){
    closeDrawer();
    const na = nextAction();
    log("AI Director picked your next best action: " + na.label.replace(/^[^\w“"]+/, ""));
    EDU.toast("🤖 " + na.label);
    setTimeout(() => { try { na.run(); } catch(e){} }, 120);
  }

  /* Navigate to the Copilot tab and ask something as the user. */
  function ask(text){
    if (!text) return;
    closeDrawer();
    EDU.nav("copilot");
    render();
    setTimeout(() => route(text), 260);
  }

  function actionFocus(mins){
    closeDrawer();
    const m = mins || (state.autopilot ? 25 : 25);
    log(`Started a ${m}-min Focus Sprint for you.`);
    if (window.EDU.Focus) EDU.Focus.startFromNav(m);
    else EDU.nav("home");
  }

  /* Find a specific topic mentioned in user text, if any. */
  function findMentionedTopic(t){
    for (const s of EDU.SUBJECTS){
      for (const ch of (EDU.CHAPTERS[s.id]||[])){
        const words = ch.toLowerCase().split(/\s+/).filter(w=>w.length>3 && w!=="and" && w!=="motion");
        if (t.includes(ch.toLowerCase()) || words.some(w=>t.includes(w))) {
          return { subj:s.id, chapter:ch, topic:ch, data: mastery()[ch]||null };
        }
      }
    }
    if (t.includes("newton") || t.includes("laws")) return { subj:"physics", chapter:"Laws of Motion", topic:"Laws of Motion", data: mastery()["Laws of Motion"]||null };
    if (t.includes("chemistry") || t.includes("chem")) return { subj:"chemistry", chapter:"Mole Concept & Molarity", topic:"Mole Concept & Molarity", data: mastery()["Mole Concept & Molarity"]||null };
    if (t.includes("math")) return { subj:"mathematics", chapter:"Linear Equations", topic:"Linear Equations", data: mastery()["Linear Equations"]||null };
    return null;
  }

  /* ---------- AI briefing ---------- */
  function briefing(){
    const st = EDU.Store.get();
    const total = st.attempts.length;
    const right = st.attempts.filter(a=>a.correct).length;
    const w = weakest();
    const tm = topMistake();
    const cal = EDU.Store.calibration ? EDU.Store.calibration() : null;
    const acc = total ? Math.round(right/total*100) : 0;
    const calLine = (cal && cal.overconfident > 0)
      ? ` Watch out: <b>${cal.overconfident}× over-confident miss</b> detected (≥75% sure when wrong).`
      : (cal && cal.underconfident > 0)
        ? ` Also noticed <b>${cal.underconfident}× hidden mastery</b> (unsure yet correct!).`
        : "";
    return {
      total, acc, weak:w, tm, cal,
      text: total
        ? `I've read your <b>${total}</b> attempts (accuracy ${acc}%). Your weakest concept right now is <b>${w.topic}</b>${tm?`, and the error I see most is <b>${tm.m.name}</b> (${tm.n}×)`:""}.${calLine} ${state.autopilot?"Autopilot is on — I'll queue the right practice for you.":"Turn on Autopilot and I'll run the loop for you."}`
        : "No attempts yet. Start a scan and I'll immediately begin diagnosing and planning."
    };
  }

  /* ---------- recommendation card ---------- */
  function renderRec(){
    const w = state.queued || weakest();
    const tm = topMistake();
    const el = EDU.$("#aiRec"); if (!el) return;
    el.innerHTML = `
      <span class="tag">${state.queued ? "⚡ Autopilot queued next" : "Recommended action"}</span>
      <h3>${w.topic}</h3>
      <p>${w.reason ? w.reason + " " : ""}${w.data ? `Mastery ${w.data.score}% (${w.data.correct}/${w.data.attempts} correct). ` : ""}${tm ? `Primary blocker: ${tm.m.name}.` : "Start here to build your profile."}</p>
      <div class="row-end">
        <button class="btn primary small" id="recDrill">▶ Start adaptive drill</button>
        <button class="btn ghost small" id="recNotes">📝 Generate notes</button>
      </div>`;
    const d = EDU.$("#recDrill"), n = EDU.$("#recNotes");
    if (d) d.onclick = ()=> { state.queued = null; save(); actionDrill(w); };
    if (n) n.onclick = ()=> actionNotes(w);
  }

  /* ---------- chat helpers ---------- */
  function pushMsg(who, html){ chat.push({ who, html }); renderChat(); }
  function renderChat(){
    const el = EDU.$("#aiChat"); if (!el) return;
    el.innerHTML = chat.length ? chat.map(m=>`
      <div class="msg ${m.who}">
        <span class="av">${m.who==="ai"?"🤖":"🧑"}</span>
        <div class="bubble">${m.html}</div>
      </div>`).join("") : `<div class="msg ai"><span class="av">🤖</span><div class="bubble">
        Hi! I'm your EDU-SCAN copilot. I can <b>plan your week</b>, <b>start a drill</b> on any topic (Physics, Math, Chemistry),
        <b>generate notes</b>, <b>check your confidence calibration</b>, or <b>explain your biggest error</b>. Tap a suggestion or just ask.</div></div>`;
    el.scrollTop = el.scrollHeight;
  }
  function reply(html, delay){
    delay = delay || 420;
    busy = true; setBusy(true);
    const el = EDU.$("#aiChat");
    const thinking = document.createElement("div");
    thinking.className = "msg ai";
    thinking.innerHTML = `<span class="av">🤖</span><div class="bubble"><span class="thinking"><i></i><i></i><i></i></span></div>`;
    if (el) { el.appendChild(thinking); el.scrollTop = el.scrollHeight; }
    setTimeout(()=>{ thinking.remove(); pushMsg("ai", html); busy=false; setBusy(false); }, delay);
  }
  function setBusy(b){ const s = EDU.$("#aiSend"); if (s) s.disabled = b; }

  /* ---------- actions the agent can execute ---------- */
  function actionDrill(w){
    w = w || weakest();
    closeDrawer();
    log(`Queued an adaptive drill on ${w.chapter}.`);
    EDU.nav("test");
    EDU.Test.start({ subj:w.subj||"physics", chapter:w.chapter||w.topic, difficulty:"adaptive", count:5, exam:false, confidence:true });
    EDU.toast("AI started an adaptive drill for you 🤖");
  }
  function actionNotes(w){
    w = w || weakest();
    closeDrawer();
    log(`Generated tiered notes for ${w.topic}.`);
    EDU.nav("notes");
    const ns = EDU.$("#nSubject"), nt = EDU.$("#nTopic");
    if (ns && [...ns.options].some(o=>o.value===w.subj)) {
      ns.value = w.subj;
      if (typeof ns.onchange === "function") ns.onchange();
    }
    if (nt && [...nt.options].some(o=>o.value===w.topic)) nt.value = w.topic;
    EDU.Notes.render(EDU.$("#notesOut"), (w.subj||"physics"), w.topic);
    EDU.toast("AI generated your notes ✨");
  }
  function actionPlan(){
    const m = mastery(); const weak = Object.entries(m).filter(([,v])=>v.score<75).sort((a,b)=>a[1].score-b[1].score).slice(0,3);
    const tm = topMistake();
    const items = [
      weak[0] ? `<li><b>Mon–Tue:</b> Adaptive drill on <b>${weak[0][0]}</b> (mastery ${weak[0][1].score}%).</li>` : `<li><b>Mon–Tue:</b> Run your first scan to build a profile.</li>`,
      weak[1] ? `<li><b>Wed:</b> Concept Connect + notes for <b>${weak[1][0]}</b>.</li>` : `<li><b>Wed:</b> Play <b>Spot the Error</b> to sharpen error-spotting.</li>`,
      tm ? `<li><b>Thu:</b> Targeted drill on <b>${tm.m.name}</b> (seen ${tm.n}×) — ${tm.m.remedy}</li>` : `<li><b>Thu:</b> Revise notes for your weakest topic.</li>`,
      `<li><b>Fri:</b> Re-scan ${weak[0]?weak[0][0]:"a topic"} and compare mastery before/after — the honest test of learning.</li>`
    ];
    log("Rebuilt your weekly recovery plan.");
    return `<b>Here's your AI study plan 🗓️</b>
      <ul class="mini-plan">${items.join("")}</ul>`;
  }
  function actionExplain(){
    const tm = topMistake();
    if (!tm) return `I haven't spotted a recurring error yet. Take a scan and I'll name the exact misconception — with evidence.`;
    log(`Explained your top misconception: ${tm.m.name}.`);
    return `<b>Your biggest blocker: ${tm.m.name}</b> (seen ${tm.n}×).
      <br>It sits in <b>${tm.m.concept}</b>. ${tm.m.remedy}
      <div class="go"><button class="btn primary small" onclick="EDU.__copilotDrill()">▶ Drill this now</button></div>`;
  }
  function actionStudyNow(){
    const w = weakest();
    log(`Recommended next: ${w.topic}.`);
    return `<b>Study this next: ${w.topic}</b>${w.data?` (mastery ${w.data.score}%)`:""}.
      It's your weakest concept, so it gives the biggest mastery gain per minute.
      <div class="go"><button class="btn primary small" onclick="EDU.__copilotDrill()">▶ Start the drill</button></div>`;
  }
  function actionReport(){
    const b = briefing();
    log("Summarised your progress & confidence calibration.");
    return `<b>Progress snapshot 📊</b><br>${b.text}`;
  }
  function actionConfidence(){
    const cal = EDU.Store.calibration ? EDU.Store.calibration() : { tracked:0, overconfident:0, underconfident:0, calibrated:0 };
    if (!cal.tracked) return `Take a scan with the <b>confidence slider</b> enabled and I'll profile whether you are over-confident or under-confident!`;
    log("Analysed confidence calibration.");
    return `<b>Confidence Calibration Profile 🎯</b><br>
      Across <b>${cal.tracked}</b> confidence-tracked attempts:<br>
      • <b>${cal.calibrated}</b> well-calibrated<br>
      • <b>${cal.overconfident}</b> over-confident misses (≥75% sure when wrong)<br>
      • <b>${cal.underconfident}</b> hidden strengths (&lt;50% sure yet right!)`;
  }

  EDU.__copilotDrill = function(){ actionDrill(weakest()); };

  /* ---------- intent router ---------- */
  const GAME_INTENTS = [
    [/spot the error|spot error/, "spotError"],
    [/formula fighter|formula/, "formulaFighter"],
    [/concept connect|matching|match/, "conceptConnect"],
    [/memory matrix|memory/, "memoryMatrix"],
    [/focus sequence|simon|sequence/, "sequence"],
    [/stroop/, "stroop"],
    [/card match|cards/, "cardMatch"],
    [/number ninja|mental math|math blitz|ninja/, "numberNinja"],
    [/pattern pulse|pattern|sequence solver/, "patternPulse"],
    [/scramble|vocab/, "scienceScramble"],
    [/unit duel|units|si unit/, "unitDuel"]
  ];

  function route(text){
    const t = (text||"").toLowerCase();
    pushMsg("me", esc(text));
    const target = findMentionedTopic(t);

    // Focus / timer
    if (/focus sprint|pomodoro|timer|deep work|focus session|start focus|focus timer/.test(t)) {
      const mMatch = t.match(/(\d{1,2})\s*(?:min|minute)/);
      const mins = mMatch ? Math.max(5, Math.min(90, parseInt(mMatch[1],10))) : 25;
      actionFocus(mins);
      return reply(`Starting a <b>${mins}-minute Focus Sprint</b> ⏱️ — I'll log it, award XP on completion and ping you when it's done.`);
    }
    // Appearance
    if (/dark mode|dark theme|go dark|light mode|light theme|system theme|accent|theme/.test(t)) {
      const wantsLight = /light/.test(t) && !/dark/.test(t);
      const wantsSystem = /system|auto/.test(t);
      if (window.EDU.Theme) EDU.Theme.setMode(wantsSystem ? "system" : wantsLight ? "light" : "dark");
      log("Switched appearance: " + (wantsSystem ? "follow system" : wantsLight ? "light mode" : "dark mode") + ".");
      return reply(`Done — switched to <b>${wantsSystem ? "system theme" : wantsLight ? "light mode" : "dark mode"}</b> 🌗. You can also change the accent colour in Profile &amp; settings.`);
    }
    // Achievements + streaks + missions
    if (/achiev|badge|trophy|streak/.test(t)) {
      if (window.EDU.Extras) {
        const st = EDU.Extras.get(), unlocked = Object.keys(st.achievements||{}).length, total = EDU.Extras.achievements.length;
        log("Summarised achievements and streak.");
        return reply(`🏆 You've unlocked <b>${unlocked}/${total}</b> achievements and you're on a <b>${EDU.Extras.streak()}-day streak</b>. Today's focus minutes: <b>${EDU.Extras.today().focusMin||0}</b>. Check the badge wall at the bottom of Home!`);
      }
    }
    if (/mission|daily goal|today'?s goal|daily task/.test(t)) {
      if (window.EDU.Extras) {
        const ms = EDU.Extras.ensureMissions();
        const list = ms.items.map(it => `<li>${it.done ? "✅" : "▫️"} <b>${it.label}</b> (${it.progress}/${it.goal}) · +${it.xp} XP</li>`).join("");
        log("Reviewed today's AI missions.");
        return reply(`<b>Today's AI missions 🎯</b><ul class="mini-plan">${list}</ul>Tap them on Home to do them instantly.`);
      }
    }
    // Settings / account
    if (/log ?out|sign ?out|switch (?:profile|account)|settings|profile|account|login|sign in/.test(t)) {
      if (window.EDU.Extras) { if (/log ?out|sign ?out|switch/.test(t)) { /* handled via palette/settings */ } setTimeout(() => EDU.Extras.openSettings(), 350); }
      return reply(`Opening <b>Profile &amp; settings</b> ⚙️ — manage your local profile, appearance, backups and data there.`);
    }
    // Games (specific)
    if (/game|play|arcade|brain gym/.test(t)) {
      const hit = GAME_INTENTS.find(g => g[0].test(t));
      if (hit && window.EDU.Extras && EDU.Extras.launchGame) {
        log(`Launching ${EDU.GAMES[hit[1]]?.label || hit[1]} from chat.`);
        EDU.Extras.launchGame(hit[1]);
        return reply(`Launching <b>${EDU.GAMES[hit[1]] ? EDU.GAMES[hit[1]].label : "the game"}</b> 🎮 — good luck, I'll track your score and XP.`);
      }
      EDU.nav("games");
      return reply(`Opening <b>Games Arena</b> — 11 games across reasoning, speed, vocabulary and focus. Try <b>Number Ninja</b> for a quick warm-up. 🎮`);
    }
    if (/confidence|calibrat|sure|overconfiden/.test(t)) return reply(actionConfidence());
    if (/plan|week|schedule|routine|timetable/.test(t)) return reply(actionPlan());
    if (/note|summary|revise|revision/.test(t) && !/drill/.test(t)) {
      const w = target || weakest();
      actionNotes(w);
      return reply(`Opening <b>Notes Hub</b> for <b>${w.topic}</b> with interactive concept map & flashcards. 📝`);
    }
    if (/drill|practice|practise|quiz|test|scan|start/.test(t)) {
      const w = target || weakest();
      actionDrill(w);
      return reply(`Starting an <b>adaptive drill</b> on <b>${w.topic}</b>. I'll scale difficulty live and diagnose every miss. 🤖`);
    }
    if (/weak|weakness|struggl|gap|why|blocker|mistake|error/.test(t)) return reply(actionExplain());
    if (/progress|report|how am i|score|accuracy|doing/.test(t)) return reply(actionReport());
    if (/next|what should|study now|recommend/.test(t)) return reply(actionStudyNow());
    if (/help|what can you do|hi\b|hello\b|hey\b/.test(t)) {
      return reply(`I'm your <b>AI Director</b>. I can: <b>start a drill</b> on any topic, <b>generate notes</b>, <b>start a focus sprint</b> ("focus 25 min"), <b>open any game</b>, <b>plan your week</b>, <b>check your confidence</b>, switch <b>dark/light mode</b>, and explain your <b>biggest error</b>. Or tap a chip below.`);
    }
    if (target) {
      return reply(`Want to <b>drill ${target.topic}</b> or read its <b>notes</b>? Ask "drill ${target.topic}" or "notes for ${target.topic}".`);
    }
    return reply(`I can help you <b>plan your week</b>, <b>start a drill</b> (try "drill circular motion" or "drill mole concept"), <b>generate notes</b>, <b>start a focus sprint</b>, <b>open a game</b>, <b>check confidence</b>, or <b>explain your top error</b>.`);
  }

  /* ---------- autopilot ---------- */
  function setAutopilot(on){
    state.autopilot = on; save(); renderAutoToggle();
    log(on ? "Autopilot engaged — I'll manage the study loop." : "Autopilot paused.");
  }
  function renderAutoToggle(){
    const t = EDU.$("#autoToggle"); if (!t) return;
    t.classList.toggle("on", !!state.autopilot);
    t.setAttribute("aria-checked", state.autopilot ? "true" : "false");
  }

  /* ---------- feed ---------- */
  function renderFeed(){
    const el = EDU.$("#aiFeed"); if (!el) return;
    el.innerHTML = state.feed.length ? state.feed.map(f=>`
      <div class="feed-item"><span class="dot"></span><div>${f.text}<time>${new Date(f.t).toLocaleTimeString()}</time></div></div>`).join("")
      : `<div class="feed-item"><span class="dot"></span><div>Waiting for your first action…<time>now</time></div></div>`;
  }

  /* ---------- main render ---------- */
  function render(){
    const b = briefing();
    const s = EDU.$("#aiStatusText");
    if (s) s.textContent = b.total ? `Reading ${b.total} attempts · accuracy ${b.acc}%` : "Waiting for your first attempt…";
    renderAutoToggle();
    renderRec();

    const chips = ["Plan my week","What should I study now?","Start a drill","Start a 25-min focus sprint","Play Number Ninja","Check my confidence","Explain my biggest error","Show my missions"];
    const chipEl = EDU.$("#aiChips");
    if (chipEl) {
      chipEl.innerHTML = chips.map(c=>`<button class="qchip">${c}</button>`).join("");
      EDU.$$("#aiChips .qchip").forEach(btn=> btn.onclick = ()=> route(btn.textContent));
    }

    const insEl = EDU.$("#aiInsights");
    if (insEl) {
      const list = insights();
      insEl.innerHTML = list.map(i => `<div class="insight ${i.tone || "info"}"><span class="in-ic">${i.ic}</span><span>${i.text}</span></div>`).join("");
    }

    const tog = EDU.$("#autoToggle");
    if (tog) {
      tog.onclick = ()=> setAutopilot(!state.autopilot);
      if (!tog._keyed) {
        tog._keyed = true;
        tog.addEventListener("keydown", (e)=>{ if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setAutopilot(!state.autopilot); }});
      }
    }
    const send = EDU.$("#aiSend");
    const input = EDU.$("#aiInput");
    const fire = ()=>{ const v = input.value.trim(); if(!v||busy) return; input.value=""; route(v); };
    if (send) send.onclick = fire;
    if (input) input.onkeydown = e=>{ if(e.key==="Enter") fire(); };

    renderChat(); renderFeed();
  }

  /* Called by the Test Hub after each scan so the agent reacts. */
  function onScanComplete(results){
    const wrong = results.filter(r=>!r.diag.correct);
    if (!wrong.length){
      state.queued = null; save();
      log("Clean scan — no misconceptions detected. 🎉");
      renderRec();
      return;
    }
    const codes = {};
    wrong.forEach(r=>{ const c=r.diag.possibilities[0].code; codes[c]=(codes[c]||0)+1; });
    const top = Object.entries(codes).sort((a,b)=>b[1]-a[1])[0][0];
    const w = weakest();
    log(`Scan complete: flagged "${EDU.MISCONCEPTIONS[top]?.name||top}" on ${wrong.length} item(s).`);
    log("Recovery plan rebuilt from the latest scan.");
    if (state.autopilot) {
      state.queued = {
        subj: w.subj,
        chapter: w.chapter,
        topic: w.topic,
        data: w.data,
        reason: `Queued after detecting "${EDU.MISCONCEPTIONS[top]?.name||top}".`
      };
      save();
      log(`Autopilot: queued follow-up drill on ${w.topic}.`);
    }
    renderRec();
  }

  /* ---------- Slide-over Quick AI Drawer ---------- */
  function openDrawer(){
    const d = EDU.$("#aiDrawer"), b = EDU.$("#aiBackdrop");
    if (!d || !b) { EDU.nav("copilot"); render(); return; }
    renderDrawer();
    b.classList.add("open");
    d.classList.add("open");
  }
  function closeDrawer(){
    const d = EDU.$("#aiDrawer"), b = EDU.$("#aiBackdrop");
    if (d) d.classList.remove("open");
    if (b) b.classList.remove("open");
  }
  function renderDrawer(){
    const body = EDU.$("#drawerBody"); if (!body) return;
    const b = briefing(); const w = weakest(); const tm = topMistake();
    const sub = EDU.$("#drawerSub");
    if (sub) sub.textContent = b.total ? `${b.total} attempts · ${b.acc}% accuracy` : "Ready to diagnose";
    body.innerHTML = `
      <div class="rec-card">
        <span class="tag">Primary Focus</span>
        <h3>${w.topic}</h3>
        <p>${w.data ? `Mastery ${w.data.score}%. ` : ""}${tm ? `Top blocker: <b>${tm.m.name}</b> (${tm.n}×).` : "Run a quick scan to pinpoint gaps."}</p>
        <div class="row-end">
          <button class="btn primary small" id="drwDrill">⚡ Fix weak link</button>
          <button class="btn ghost small" id="drwNotes">📝 Smart notes</button>
        </div>
      </div>
      <div class="cmd-bar">
        <span class="mag">⌘</span>
        <input id="drwInput" type="text" placeholder="Ask anything (e.g. drill circular motion)…" autocomplete="off">
        <button class="btn primary small" id="drwAsk">Go</button>
      </div>
      <div class="chip-row">
        <button class="qchip drw-q">Plan my week</button>
        <button class="qchip drw-q">Start a focus sprint</button>
        <button class="qchip drw-q">Check my confidence</button>
        <button class="qchip drw-q">Explain my biggest error</button>
      </div>
      <div id="drwReply" class="bubble" style="max-width:100%">${b.text}</div>
      <button class="btn ghost small" id="drwFull">Open full Copilot Command Center ▸</button>`;

    body.querySelector("#drwDrill").onclick = ()=> actionDrill(w);
    body.querySelector("#drwNotes").onclick = ()=> actionNotes(w);
    body.querySelector("#drwFull").onclick = ()=>{ closeDrawer(); EDU.nav("copilot"); render(); };
    const runAsk = (q)=>{
      const rep = body.querySelector("#drwReply");
      if (!q || !rep) return;
      const t = q.toLowerCase();
      const target = findMentionedTopic(t);
      let html = "";
      if (/confidence|calibrat|sure/.test(t)) html = actionConfidence();
      else if (/focus sprint|focus|timer|pomodoro/.test(t)) {
        const mm = t.match(/(\d{1,2})\s*(?:min|minute)/);
        actionFocus(mm ? Math.max(5, Math.min(90, parseInt(mm[1], 10))) : 25);
        return;
      }
      else if (/plan|week/.test(t)) html = actionPlan();
      else if (/weak|error|blocker|mistake|why/.test(t)) html = actionExplain();
      else if (/note|revise/.test(t)) { actionNotes(target||w); return; }
      else if (/drill|practice|test|scan/.test(t)) { actionDrill(target||w); return; }
      else html = actionStudyNow();
      if (window.EDU.Motion) EDU.Motion.animateSwap(rep, ()=>{ rep.innerHTML = html; });
      else rep.innerHTML = html;
    };
    const drwIn = body.querySelector("#drwInput");
    body.querySelector("#drwAsk").onclick = ()=>{ const v = drwIn.value.trim(); drwIn.value=""; runAsk(v); };
    drwIn.onkeydown = e=>{ if (e.key === "Enter") { const v = drwIn.value.trim(); drwIn.value=""; runAsk(v); } };
    body.querySelectorAll(".drw-q").forEach(btn => btn.onclick = ()=> runAsk(btn.textContent));
  }

  return {
    render, route, ask, log, onScanComplete, weakest, briefing, insights, nextAction, runSession,
    actionDrill, actionNotes, actionPlan, actionFocus, exportState, importState, reload,
    openDrawer, closeDrawer, autopilotOn:()=>state.autopilot, getQueued:()=>state.queued
  };
})();
