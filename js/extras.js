/* EDU-SCAN AI — Extras layer: futuristic theme manager (dark/light/system + accents),
   daily streaks, AI missions, achievements, Focus Sprint timer, rich Home widgets,
   local account UI, settings modal, command palette, shortcuts and backup/restore.
   Everything is offline and stored under the current profile's namespace. */
window.EDU = window.EDU || {};
(function () {
  "use strict";

  const EXTRA_BASE = "eduscan_extras_v1";
  const PREF_KEY = "eduscan_pref_v2";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = n => String(n).padStart(2, "0");
  let _depth = 0;
  function withLock(fn) { _depth++; try { return fn(); } finally { _depth--; } }

  /* ============================================================
     A. THEME MANAGER
     ============================================================ */
  EDU.Theme = (function () {
    const MODES = ["dark", "light", "system"];
    const ACCENTS = [
      { id: "violet", name: "Violet Nebula", colors: ["#7C5CFF", "#D946EF"] },
      { id: "cyan", name: "Cyan Pulse", colors: ["#06B6D4", "#3B82F6"] },
      { id: "emerald", name: "Emerald Flux", colors: ["#10B981", "#14B8A6"] },
      { id: "amber", name: "Solar Amber", colors: ["#F59E0B", "#FB7185"] }
    ];
    const defaults = () => ({ mode: "dark", accent: "violet", font: 1 });
    let prefs = load();
    function load() { try { return Object.assign(defaults(), JSON.parse(localStorage.getItem(PREF_KEY) || "{}")); } catch (e) { return defaults(); } }
    function save() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) {} }
    const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    function resolved() { return prefs.mode === "system" ? (mq && mq.matches ? "dark" : "light") : prefs.mode; }
    function apply() {
      const root = document.documentElement;
      const theme = resolved();
      root.setAttribute("data-theme", theme);
      root.setAttribute("data-accent", prefs.accent);
      root.style.setProperty("--fs", ["15px", "16px", "18px"][prefs.font] || "16px");
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", theme === "dark" ? "#050816" : "#EEF2FF");
      const tt = document.getElementById("themeToggle");
      if (tt) {
        tt.textContent = prefs.mode === "dark" ? "☾" : prefs.mode === "light" ? "☀" : "◐";
        tt.title = `Theme: ${prefs.mode} — click to cycle`;
      }
      document.dispatchEvent(new CustomEvent("edu:theme", { detail: { theme, mode: prefs.mode, accent: prefs.accent } }));
    }
    function setMode(m) { if (!MODES.includes(m)) return; prefs.mode = m; save(); apply(); }
    function cycleMode() { setMode(MODES[(MODES.indexOf(prefs.mode) + 1) % MODES.length]); if (EDU.toast) EDU.toast("Theme: " + (prefs.mode === "system" ? "follow system" : prefs.mode)); }
    function setAccent(a) { if (!ACCENTS.some(x => x.id === a)) return; prefs.accent = a; save(); apply(); if (EDU.toast) EDU.toast("Accent: " + ACCENTS.find(x => x.id === a).name); }
    function setFont(i) { prefs.font = Math.max(0, Math.min(2, i)); save(); apply(); }
    function cycleFont() { setFont((prefs.font + 1) % 3); if (EDU.toast) EDU.toast("Text size: " + ["small", "medium", "large"][prefs.font]); }
    function importPrefs(p) { if (!p) return; prefs = Object.assign(defaults(), { mode: MODES.includes(p.mode) ? p.mode : "dark", accent: ACCENTS.some(a => a.id === p.accent) ? p.accent : "violet", font: [0, 1, 2].includes(p.font) ? p.font : 1 }); save(); apply(); }
    if (mq) {
      const onChange = () => { if (prefs.mode === "system") apply(); };
      if (mq.addEventListener) mq.addEventListener("change", onChange); else if (mq.addListener) mq.addListener(onChange);
    }
    return { MODES, ACCENTS, apply, resolved, setMode, cycleMode, setAccent, setFont, cycleFont, importPrefs, get: () => Object.assign({}, prefs), current: () => resolved() };
  })();

  /* ============================================================
     B. EXTRAS STATE
     ============================================================ */
  function key() { return window.EDU.Accounts ? EDU.Accounts.dataKey(EXTRA_BASE) : EXTRA_BASE; }
  function newDay() { return { xp: 0, attempts: 0, correct: 0, games: 0, notes: 0, focus: 0, focusMin: 0, scans: 0 }; }
  function defaults() {
    return {
      days: {},
      missions: { date: "", items: [] },
      achievements: {},
      stats: { games: 0, notes: 0, scans: 0, focusSessions: 0, focusMinutes: 0, allMissionsDays: 0 },
      best: {},
      timer: { running: false, totalMins: 25, remaining: 1500, endsAt: 0 }
    };
  }
  function normalize(o) {
    const d = defaults();
    if (!o || typeof o !== "object") return d;
    return {
      days: o.days && typeof o.days === "object" ? o.days : {},
      missions: o.missions && Array.isArray(o.missions.items) ? o.missions : d.missions,
      achievements: o.achievements && typeof o.achievements === "object" ? o.achievements : {},
      stats: Object.assign(d.stats, o.stats || {}),
      best: o.best && typeof o.best === "object" ? o.best : {},
      timer: Object.assign(d.timer, o.timer || {})
    };
  }
  function load() {
    try { const raw = JSON.parse(localStorage.getItem(key())); if (raw) return normalize(raw); } catch (e) {}
    return defaults();
  }
  let state = load();
  function save() { try { localStorage.setItem(key(), JSON.stringify(state)); } catch (e) {} }
  function reload() { state = load(); ensureMissions(); }

  function dayKey(d) { d = d || new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function ensureToday() { const k = dayKey(); if (!state.days[k]) state.days[k] = newDay(); const dd = state.days[k]; if (dd.focusMin == null) dd.focusMin = 0; if (dd.scans == null) dd.scans = 0; return dd; }
  function today() { return state.days[dayKey()] || newDay(); }
  function dayActive(k) { const v = state.days[k]; return !!(v && (v.xp > 0 || v.attempts > 0 || v.games > 0 || v.notes > 0 || v.focus > 0 || v.scans > 0)); }
  function streak() {
    let count = 0; const d = new Date();
    if (!dayActive(dayKey(d))) d.setDate(d.getDate() - 1);
    while (dayActive(dayKey(d))) { count++; d.setDate(d.getDate() - 1); }
    return count;
  }

  /* ============================================================
     C. AI MISSIONS (3 deterministic daily missions)
     ============================================================ */
  const MISSION_POOL = [
    { id: "scan", label: "Complete a diagnostic scan", goal: 1, xp: 15, metric: "scans", icon: "◎" },
    { id: "answers", label: "Answer 5 questions", goal: 5, xp: 15, metric: "attempts", icon: "✍️" },
    { id: "correct", label: "Get 3 answers right", goal: 3, xp: 10, metric: "correct", icon: "✅" },
    { id: "game", label: "Play a brain game", goal: 1, xp: 10, metric: "games", icon: "🎮" },
    { id: "notes", label: "Generate smart notes", goal: 1, xp: 10, metric: "notes", icon: "📝" },
    { id: "focus", label: "Finish a Focus Sprint", goal: 1, xp: 15, metric: "focus", icon: "⏱️" }
  ];
  function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function ensureMissions(force) {
    const tk = dayKey();
    if (!force && state.missions && state.missions.date === tk && state.missions.items.length) return state.missions;
    let seed = hashStr(tk + "::missions");
    const used = new Set(), picks = [];
    while (picks.length < 3) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const i = seed % MISSION_POOL.length;
      if (!used.has(i)) { used.add(i); picks.push(MISSION_POOL[i]); }
    }
    const dd = ensureToday();
    state.missions = {
      date: tk,
      items: picks.map(m => ({ id: m.id, label: m.label, goal: m.goal, xp: m.xp, metric: m.metric, icon: m.icon, progress: Math.min(m.goal, Number(dd[m.metric] || 0)), done: false, claimed: false })),
      celebrated: false
    };
    state.missions.items.forEach(it => { if (it.progress >= it.goal) it.done = true; });
    save();
    return state.missions;
  }
  function syncMissions() {
    const ms = ensureMissions();
    const dd = ensureToday();
    let changed = false;
    const toReward = [];
    ms.items.forEach(it => {
      const p = Math.min(it.goal, Number(dd[it.metric] || 0));
      if (p !== it.progress) { it.progress = p; changed = true; }
      if (!it.done && p >= it.goal) { it.done = true; changed = true; toReward.push(it); }
    });
    const allDone = ms.items.length > 0 && ms.items.every(it => it.done);
    let bonus = 0;
    if (allDone && !ms.celebrated) { ms.celebrated = true; state.stats.allMissionsDays = (state.stats.allMissionsDays || 0) + 1; bonus = 10; changed = true; }
    if (changed) save();
    if (toReward.length || bonus) {
      withLock(() => {
        toReward.forEach(it => EDU.Store.addGamePoints(it.xp));
        if (bonus) EDU.Store.addGamePoints(bonus);
      });
      toReward.forEach(it => {
        EDU.toast(`🎯 Mission complete: ${it.label} · +${it.xp} XP`);
        if (EDU.Copilot && EDU.Copilot.log) EDU.Copilot.log(`Mission complete: ${it.label} (+${it.xp} XP).`);
      });
      if (bonus) {
        EDU.toast("🎉 All daily missions complete! +10 bonus XP");
        if (EDU.Copilot && EDU.Copilot.log) EDU.Copilot.log("All daily missions complete — bonus awarded.");
        if (window.EDU.Motion) EDU.Motion.confetti(34);
      }
    }
    return changed;
  }

  /* ============================================================
     D. ACHIEVEMENTS
     ============================================================ */
  const ACHIEVEMENTS = [
    { id: "first_scan", ic: "◎", name: "First X-Ray", desc: "Complete your first diagnostic scan", test: c => c.scans >= 1 },
    { id: "five_scans", ic: "🩻", name: "Scan Machine", desc: "Complete 5 diagnostic scans", test: c => c.scans >= 5 },
    { id: "ten_attempts", ic: "✍️", name: "Warmed Up", desc: "Answer 10 questions", test: c => c.attempts >= 10 },
    { id: "thirty_attempts", ic: "📚", name: "Grinder", desc: "Answer 30 questions", test: c => c.attempts >= 30 },
    { id: "accuracy_70", ic: "🎯", name: "Sharpshooter", desc: "Reach 70% accuracy over 10+ attempts", test: c => c.attempts >= 10 && c.acc >= 70 },
    { id: "hunter", ic: "🔬", name: "Misconception Hunter", desc: "Surface 3 different misconception patterns", test: c => c.codes >= 3 },
    { id: "streak_3", ic: "🔥", name: "On Fire", desc: "Keep a 3-day streak", test: c => c.streak >= 3 },
    { id: "streak_7", ic: "⚡", name: "Unstoppable", desc: "Keep a 7-day streak", test: c => c.streak >= 7 },
    { id: "gamer", ic: "🎮", name: "Gym Rat", desc: "Play your first brain game", test: c => c.games >= 1 },
    { id: "game_master", ic: "🏆", name: "Arena Champion", desc: "Play 10 brain games", test: c => c.games >= 10 },
    { id: "focus_first", ic: "⏱️", name: "Deep Work", desc: "Finish your first Focus Sprint", test: c => c.focusSessions >= 1 },
    { id: "focus_100", ic: "🧘", name: "Flow State", desc: "Focus for 100 total minutes", test: c => c.focusMinutes >= 100 },
    { id: "note_taker", ic: "📝", name: "Note Architect", desc: "Generate notes 3 times", test: c => c.notes >= 3 },
    { id: "level_5", ic: "🚀", name: "Level 5", desc: "Earn 100 Recovery XP", test: c => c.xp >= 100 },
    { id: "missions", ic: "🎖️", name: "Mission Complete", desc: "Finish all of a day's AI missions", test: c => c.allMissionsDays >= 1 },
    { id: "polymath", ic: "🌐", name: "Polymath", desc: "Practice all three subjects", test: c => c.subjects >= 3 }
  ];
  function achContext() {
    const st = EDU.Store.get();
    const total = st.attempts.length;
    const right = st.attempts.filter(a => a.correct).length;
    const codes = Object.keys(EDU.Store.misconceptionCounts()).filter(c => c !== "UNKNOWN").length;
    return {
      attempts: total, acc: total ? Math.round(right / total * 100) : 0, codes,
      streak: streak(), games: state.stats.games || 0, notes: state.stats.notes || 0,
      scans: state.stats.scans || 0, focusSessions: state.stats.focusSessions || 0,
      focusMinutes: state.stats.focusMinutes || 0, xp: st.gamePoints || 0,
      allMissionsDays: state.stats.allMissionsDays || 0,
      subjects: new Set(st.attempts.map(a => a.subj)).size
    };
  }
  function checkAch() {
    const ctx = achContext();
    const newly = [];
    ACHIEVEMENTS.forEach(a => { if (!state.achievements[a.id] && a.test(ctx)) { state.achievements[a.id] = Date.now(); newly.push(a); } });
    if (!newly.length) return;
    save();
    withLock(() => { newly.forEach(() => EDU.Store.addGamePoints(15)); });
    newly.forEach((a, i) => setTimeout(() => {
      EDU.toast(`🏆 Achievement: ${a.name} · +15 XP`);
      if (EDU.Copilot && EDU.Copilot.log) EDU.Copilot.log(`Unlocked achievement "${a.name}".`);
      if (window.EDU.Motion) EDU.Motion.confetti(26);
    }, i * 750));
  }

  /* ============================================================
     E. FOCUS SPRINT TIMER (EDU.Focus)
     ============================================================ */
  EDU.Focus = (function () {
    let intervalId = null;
    const tm = () => state.timer;
    const totalSec = () => Math.max(60, (state.timer.totalMins || 25) * 60);
    function fmt(s) { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + pad(s % 60); }
    function remaining() { const t = state.timer; return t.running ? Math.max(0, Math.round((t.endsAt - Date.now()) / 1000)) : Math.max(0, t.remaining); }
    function start(mins) {
      const t = state.timer;
      if (t.running) return;
      if (mins) t.totalMins = mins;
      if (!t.remaining || t.remaining > totalSec()) t.remaining = totalSec();
      if (t.remaining <= 0) t.remaining = totalSec();
      t.running = true; t.endsAt = Date.now() + t.remaining * 1000;
      save(); render(); toastStart();
    }
    function toastStart() { EDU.toast(`⏱ Focus Sprint started — ${state.timer.totalMins} min. You've got this.`); }
    function pause() {
      const t = state.timer; if (!t.running) return;
      t.remaining = remaining(); t.running = false; t.endsAt = 0; save(); render();
      EDU.toast("Focus Sprint paused");
    }
    function resume() {
      const t = state.timer; if (t.running) return;
      if (t.remaining <= 0) t.remaining = totalSec();
      t.running = true; t.endsAt = Date.now() + t.remaining * 1000; save(); render();
      EDU.toast("Focus Sprint resumed ▶");
    }
    function toggle() {
      const t = state.timer;
      if (t.running) return pause();
      if (t.remaining < totalSec() && t.remaining > 0) return resume();
      start(t.totalMins);
    }
    function reset() {
      const t = state.timer; t.running = false; t.endsAt = 0; t.remaining = totalSec(); save(); render();
    }
    function setMins(m) {
      if (state.timer.running) { EDU.toast("Pause the sprint before changing its length"); return; }
      state.timer.totalMins = m; state.timer.remaining = m * 60; save(); render();
    }
    function complete() {
      const t = state.timer;
      const mins = t.totalMins || 25;
      t.running = false; t.endsAt = 0;
      const dd = ensureToday();
      dd.focus++; dd.focusMin = (dd.focusMin || 0) + mins;
      state.stats.focusSessions = (state.stats.focusSessions || 0) + 1;
      state.stats.focusMinutes = (state.stats.focusMinutes || 0) + mins;
      t.remaining = totalSec();
      save();
      const xp = Math.max(5, Math.round(mins / 5));
      EDU.Store.addGamePoints(xp); // triggers missions/achievements/refresh
      EDU.toast(`✅ Focus Sprint complete! +${xp} XP · ${mins} focused minutes`);
      if (EDU.Copilot && EDU.Copilot.log) EDU.Copilot.log(`Focus Sprint complete: ${mins} min deep work (+${xp} XP).`);
      if (window.EDU.Motion) EDU.Motion.confetti(38);
      render();
    }
    function tickFn() {
      const t = state.timer;
      if (!t.running) return;
      if (remaining() <= 0) complete();
      else updateTime();
    }
    function updateTime() {
      const timeEl = $("#focusTime");
      if (timeEl) timeEl.textContent = fmt(remaining());
      const progress = Math.min(100, Math.max(0, (1 - remaining() / totalSec()) * 100));
      const ring = $("#focusRing");
      if (ring) ring.style.setProperty("--p", progress.toFixed(1) + "%");
      const mini = $("#focusMini");
      if (mini) {
        const mt = $("#focusMiniTime");
        if (mt) mt.textContent = fmt(remaining());
      }
    }
    function render() {
      const t = state.timer;
      const rem = remaining();
      const total = totalSec();
      const progress = Math.min(100, Math.max(0, (1 - rem / total) * 100));
      const timeEl = $("#focusTime"); if (timeEl) timeEl.textContent = fmt(rem);
      const ring = $("#focusRing"); if (ring) ring.style.setProperty("--p", progress.toFixed(1) + "%");
      const modeEl = $("#focusMode");
      if (modeEl) modeEl.textContent = t.running ? "in flow" : (rem < total && rem > 0 ? "paused" : "deep focus");
      const toggleBtn = $("#focusToggle");
      if (toggleBtn) toggleBtn.textContent = t.running ? "⏸ Pause" : (rem < total && rem > 0 ? "▶ Resume" : "▶ Start sprint");
      $$("#focusDurations .seg-btn").forEach(b => b.classList.toggle("active", Number(b.dataset.min) === t.totalMins));
      const aiEl = $("#focusAi");
      if (aiEl) aiEl.textContent = focusSuggestion();
      const dd = today();
      const statsEl = $("#focusStats");
      if (statsEl) {
        statsEl.innerHTML = `
          <span class="fs-chip">Today: <b>${dd.focusMin || 0} min</b></span>
          <span class="fs-chip">Sessions: <b>${state.stats.focusSessions || 0}</b></span>
          <span class="fs-chip">All-time: <b>${state.stats.focusMinutes || 0} min</b></span>`;
      }
      const mini = $("#focusMini");
      if (mini) {
        const active = t.running || (rem < total && rem > 0);
        mini.classList.toggle("show", active);
        const mt = $("#focusMiniTime"); if (mt) mt.textContent = fmt(rem);
        const ml = mini.querySelector(".fm-label"); if (ml) ml.textContent = `${t.totalMins} min session${t.running ? " · in flow" : " · paused"}`;
        const mb = $("#focusMiniToggle"); if (mb) mb.textContent = t.running ? "Pause" : "Resume";
      }
    }
    function focusSuggestion() {
      const w = EDU.Copilot ? EDU.Copilot.weakest() : null;
      const dd = today();
      if (!dd.attempts && !dd.scans && !state.stats.focusSessions) return "New here? Start with 15 min: run a quick scan, then read one X-Ray carefully.";
      if (state.stats.focusMinutes >= 100) return `You're in deep-work shape — try a 45-min block on ${w ? w.topic : "your weakest chapter"}.`;
      if (w && w.data && w.data.score < 60) return `Director suggests 25 min: scan ${w.topic}, then 5 min of its notes.`;
      if (w && w.topic) return `25 min is plenty: drill ${w.topic} and jot the top misconception.`;
      return "25 minutes of focused recall beats 2 hours of re-reading.";
    }
    function init() {
      if (!intervalId) intervalId = setInterval(tickFn, 500);
      const t = state.timer;
      if (t.running && t.endsAt && t.endsAt <= Date.now()) complete();
      render();
    }
    function startFromNav(mins) {
      EDU.nav("home");
      setTimeout(() => {
        const panel = $("#focusPanel");
        if (panel) {
          if (window.EDU.Motion) EDU.Motion.scrollToEl(panel);
          else panel.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        start(mins);
      }, 300);
    }
    return { start, pause, resume, toggle, reset, setMins, render, init, remaining, fmt, startFromNav, updateTime, isRunning: () => state.timer.running };
  })();

  /* ============================================================
     F. TRACKING WRAPS (Store / Notes / Copilot hooks)
     ============================================================ */
  const origAdd = EDU.Store.addGamePoints;
  EDU.Store.addGamePoints = function (p) {
    origAdd(p);
    if (!(p > 0)) { if (_depth === 0) withLock(() => { syncMissions(); checkAch(); refreshUI(); }); return; }
    const dd = ensureToday(); dd.xp += p; save();
    if (_depth > 0) return;
    withLock(() => { syncMissions(); checkAch(); refreshUI(); });
  };
  const origRecord = EDU.Store.recordAttempt;
  EDU.Store.recordAttempt = function (a) {
    origRecord(a);
    const dd = ensureToday();
    dd.attempts++;
    if (a && a.correct) { dd.correct++; dd.xp += 1; }
    save();
    if (_depth === 0) withLock(() => { syncMissions(); checkAch(); refreshUI(); });
  };

  if (EDU.Notes && EDU.Notes.render) {
    const origNotes = EDU.Notes.render;
    EDU.Notes.render = function () {
      const res = origNotes.apply(this, arguments);
      const dd = ensureToday(); dd.notes++; state.stats.notes = (state.stats.notes || 0) + 1; save();
      if (_depth === 0) withLock(() => { syncMissions(); checkAch(); refreshUI(); });
      return res;
    };
  }
  if (EDU.Copilot && EDU.Copilot.onScanComplete) {
    const origScan = EDU.Copilot.onScanComplete;
    EDU.Copilot.onScanComplete = function () {
      const dd = ensureToday(); dd.scans++; state.stats.scans = (state.stats.scans || 0) + 1; save();
      const res = origScan.apply(this, arguments);
      if (_depth === 0) withLock(() => { syncMissions(); checkAch(); refreshUI(); });
      return res;
    };
  }

  /* Games call this when finished; adds XP + per-game personal best. */
  function recordGame(gameKey, pts) {
    if (!window.EDU.Store) return;
    const dd = ensureToday();
    dd.games++; state.stats.games = (state.stats.games || 0) + 1;
    if (gameKey) state.best[gameKey] = Math.max(state.best[gameKey] || 0, pts || 0);
    save();
    EDU.Store.addGamePoints(pts || 0);
    if (pts > 0 && EDU.Copilot && EDU.Copilot.log) {
      const lbl = EDU.GAMES[gameKey] ? EDU.GAMES[gameKey].label : (gameKey || "Arcade");
      EDU.Copilot.log(`Played ${lbl} — earned ${pts} XP. Personal best: ${state.best[gameKey] || pts}.`);
    }
  }

  /* ============================================================
     G. HOME + ACCOUNT RENDERING
     ============================================================ */
  let refreshT = null, briefFor = null;
  function refreshUI(immediate) {
    if (immediate) { renderHome(); renderAccountChip(); return; }
    clearTimeout(refreshT);
    refreshT = setTimeout(() => { renderHome(); renderAccountChip(); }, 40);
  }
  function greetingWord() { const h = new Date().getHours(); return h < 5 ? "Burning the midnight oil" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; }
  function firstName() {
    const u = EDU.Accounts && EDU.Accounts.current();
    if (!u || u.guest) return "Explorer";
    return String(u.name).trim().split(/\s+/)[0] || "Learner";
  }
  function renderAccountChip() {
    const u = EDU.Accounts && EDU.Accounts.current();
    const av = $("#accAvatar"), nm = $("#accName");
    if (av) { av.textContent = EDU.Accounts.initials(u ? u.name : "G"); av.setAttribute("data-tone", EDU.Accounts.tone(u ? u.name : "Guest")); }
    if (nm) nm.textContent = !u ? "Sign in" : u.guest ? "Guest" : firstName();
  }

  function renderHome() {
    renderDeck();
    renderMissions();
    renderHomeMastery();
    renderInsights();
    renderHomeGames();
    renderAchievements();
    EDU.Focus.render();
    if (window.EDU.Motion) EDU.Motion.requestTick();
  }

  function renderDeck() {
    const greet = $("#deckGreet"); if (!greet) return;
    greet.textContent = `${greetingWord()}, ${firstName()}.`;
    const briefEl = $("#deckBrief");
    const b = EDU.Copilot && EDU.Copilot.briefing ? EDU.Copilot.briefing() : { text: "Start a scan and I'll begin diagnosing.", total: 0 };
    if (briefEl) {
      const mark = firstName() + "|" + b.total + "|" + (b.weak ? b.weak.topic : "") + "|" + state.timer.running;
      if (briefFor !== mark) {
        briefFor = mark;
        briefEl.innerHTML = b.text;
        briefEl.classList.remove("brief-in"); void briefEl.offsetWidth; briefEl.classList.add("brief-in");
      } else briefEl.innerHTML = b.text;
    }
    const nextBtn = $("#deckNext");
    if (nextBtn && EDU.Copilot && EDU.Copilot.nextAction) {
      const na = EDU.Copilot.nextAction();
      nextBtn.textContent = na.label;
      nextBtn.onclick = () => na.run();
    }
    const dd = today();
    const goal = 60;
    const pct = Math.min(100, Math.round((dd.xp || 0) / goal * 100));
    const ring = $("#deckRing");
    if (ring) ring.style.setProperty("--p", pct + "%");
    const rv = $("#deckRingVal"); if (rv) rv.textContent = pct + "%";
    const st = EDU.Store.get();
    const total = st.attempts.length;
    const acc = total ? Math.round(st.attempts.filter(a => a.correct).length / total * 100) : 0;
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set("deckStreak", streak());
    set("deckXp", dd.xp || 0);
    set("deckAcc", acc + "%");
    set("deckFocus", (dd.focusMin || 0) + "m");
  }

  function missionAction(id) {
    if (!EDU.Copilot) return;
    const w = EDU.Copilot.weakest ? EDU.Copilot.weakest() : null;
    if (id === "scan") { if (EDU.__quickScan) EDU.__quickScan(); else EDU.nav("test"); }
    else if (id === "answers" || id === "correct") EDU.Copilot.actionDrill(w);
    else if (id === "game") EDU.nav("games");
    else if (id === "notes") EDU.Copilot.actionNotes(w);
    else if (id === "focus") { if (state.timer.running) EDU.Focus.startFromNav(); else EDU.Focus.startFromNav(state.timer.totalMins || 25); }
  }
  function renderMissions() {
    const el = $("#missionList"); if (!el) return;
    const ms = ensureMissions();
    el.innerHTML = ms.items.map(it => {
      const pct = Math.min(100, Math.round((it.progress / it.goal) * 100));
      return `<button type="button" class="mission ${it.done ? "done" : ""}" data-mission="${it.id}" title="${it.done ? "Completed — nice work!" : "Tap to do this now"}">
        <span class="m-ic">${it.icon}</span>
        <span class="m-body">
          <b>${it.label}</b>
          <span class="m-bar"><span style="width:${pct}%"></span></span>
          <small>${it.done ? "Complete ✓" : `${it.progress}/${it.goal}`} · +${it.xp} XP</small>
        </span>
        <span class="m-check">${it.done ? "✓" : "▸"}</span>
      </button>`;
    }).join("");
    $$("#missionList .mission").forEach(b => b.onclick = () => { if (!b.classList.contains("done")) missionAction(b.dataset.mission); });
  }

  function renderHomeMastery() {
    const el = $("#homeMastery"); if (!el) return;
    const m = EDU.Store.mastery();
    const rows = Object.entries(m).sort((a, b) => a[1].score - b[1].score).slice(0, 6);
    if (!rows.length) {
      el.innerHTML = `<div class="empty-state">
        <b>No telemetry yet.</b>
        <p>Run your first diagnostic scan (or load the sample student) and this panel lights up with live mastery bars.</p>
        <div class="row-end"><button class="btn primary small" data-act="scan">◎ Run a quick scan</button><button class="btn ghost small" data-act="seed">Load sample student</button></div>
      </div>`;
      return;
    }
    el.innerHTML = rows.map(([topic, v]) => {
      const status = EDU.Store.statusOf(v.score, v.attempts);
      return `<div class="mastery-row">
        <div class="mr-top">
          <b>${esc(topic)}</b>
          <span class="pillstat ${status.cls}">${status.label}</span>
        </div>
        <div class="mr-bar"><span style="width:${v.score}%"></span></div>
        <small>${v.correct}/${v.attempts} correct · mastery ${v.score}%${v.delta != null ? ` · delta ${v.delta >= 0 ? "+" : ""}${v.delta}` : ""}</small>
      </div>`;
    }).join("");
  }

  function renderInsights() {
    const list = EDU.Copilot && EDU.Copilot.insights ? EDU.Copilot.insights() : [];
    const html = list.map(i => `<div class="insight ${i.tone || "info"}"><span class="in-ic">${i.ic}</span><span>${i.text}</span></div>`).join("") || `<p class="hint">Insights will appear after your first scan.</p>`;
    const a = $("#homeInsights"); if (a) a.innerHTML = html;
    const b = $("#aiInsights"); if (b) b.innerHTML = html;
  }

  function renderHomeGames() {
    const el = $("#homeGameStrip"); if (!el) return;
    const picks = ["spotError", "numberNinja", "conceptConnect", "memoryMatrix", "patternPulse", "unitDuel"];
    el.innerHTML = picks.map(k => {
      const g = EDU.GAMES[k]; if (!g) return "";
      const best = state.best[k];
      return `<button type="button" class="arena-tile" data-launch-game="${k}">
        <span class="at-ic">${g.ic}</span>
        <b>${g.label}</b>
        <small>${best ? "Best: " + best + " XP" : g.tag || "Brain gym"}</small>
      </button>`;
    }).join("");
    $$("#homeGameStrip .arena-tile").forEach(b => b.onclick = () => launchGame(b.dataset.launchGame));
  }

  function renderAchievements() {
    const el = $("#achGrid"); if (!el) return;
    const unlocked = state.achievements || {};
    const count = ACHIEVEMENTS.filter(a => unlocked[a.id]).length;
    const cEl = $("#achCount"); if (cEl) cEl.textContent = `${count} / ${ACHIEVEMENTS.length} unlocked`;
    const sorted = ACHIEVEMENTS.slice().sort((a, b) => (unlocked[b.id] ? 1 : 0) - (unlocked[a.id] ? 1 : 0));
    el.innerHTML = sorted.map(a => {
      const on = !!unlocked[a.id];
      return `<div class="ach ${on ? "on" : "off"}" title="${esc(a.desc)}">
        <span class="ach-ic">${on ? a.ic : "🔒"}</span>
        <b>${a.name}</b>
        <small>${on ? "Unlocked ✓" : esc(a.desc)}</small>
      </div>`;
    }).join("");
  }

  /* ============================================================
     H. AUTH UI
     ============================================================ */
  let authMode = "signin";
  function authTab(mode) {
    authMode = mode;
    const card = $(".auth-card"); if (card) card.setAttribute("data-mode", mode);
    $$(".auth-tab").forEach(t => { const on = t.dataset.authTab === mode; t.classList.toggle("active", on); t.setAttribute("aria-selected", on ? "true" : "false"); });
    const submit = $("#authSubmit");
    if (submit) submit.textContent = mode === "signup" ? "Create profile →" : "Sign in →";
    const err = $("#authErr"); if (err) err.textContent = "";
    const title = $("#authTitle"); if (title) title.innerHTML = mode === "signup" ? "Create your profile" : 'EDU-SCAN <span class="ai">AI</span>';
    const pass = $("#authPass"); if (pass) pass.setAttribute("autocomplete", mode === "signup" ? "new-password" : "current-password");
  }
  function renderAuthProfiles() {
    const wrap = $("#authProfiles"); if (!wrap) return;
    const list = EDU.Accounts.list();
    if (!list.length) { wrap.innerHTML = ""; return; }
    wrap.innerHTML = `<span class="ap-label">Profiles on this device:</span>` + list.map(p => `<button type="button" class="ap-chip" data-email="${esc(p.email)}"><span class="acc-avatar" data-tone="${EDU.Accounts.tone(p.name)}">${EDU.Accounts.initials(p.name)}</span>${esc(p.name)}</button>`).join("");
    wrap.querySelectorAll(".ap-chip").forEach(b => b.onclick = () => {
      authTab("signin");
      const e = $("#authEmail"); if (e) e.value = b.dataset.email;
      const p = $("#authPass"); if (p) p.focus();
    });
  }
  function showAuth(mode) {
    renderAuthProfiles();
    authTab(mode || authMode);
    const ov = $("#authOverlay"); if (!ov) return;
    ov.classList.add("show"); ov.setAttribute("aria-hidden", "false");
    setTimeout(() => { const inp = authMode === "signup" ? $("#authName") : $("#authEmail"); if (inp) inp.focus(); }, 120);
  }
  function hideAuth() { const ov = $("#authOverlay"); if (ov) { ov.classList.remove("show"); ov.setAttribute("aria-hidden", "true"); } }

  function onUserSwitched(msg) {
    EDU.Store.reload();
    if (EDU.Store.save) EDU.Store.save(); // make sure the profile's own progress namespace exists from the first moment
    if (EDU.Copilot && EDU.Copilot.reload) EDU.Copilot.reload();
    reload();
    briefFor = null;
    if (EDU.Test && EDU.Test.reset) { try { EDU.Test.reset(); } catch (e) {} }
    EDU.updateXP();
    EDU.Progress.render();
    if (EDU.Copilot && EDU.Copilot.render) EDU.Copilot.render();
    if (EDU.refreshGameCards) EDU.refreshGameCards();
    EDU.Focus.init();
    refreshUI(true);
    if (window.EDU.Motion) { EDU.Motion.observeNew(document); EDU.Motion.requestTick(); }
    if (msg) EDU.toast(msg);
  }

  function bindAuth() {
    const goal = $("#authGoal");
    if (goal) goal.innerHTML = EDU.Accounts.GOALS.map(g => `<option>${esc(g)}</option>`).join("");
    $$(".auth-tab").forEach(t => t.onclick = () => authTab(t.dataset.authTab));
    const form = $("#authForm");
    if (form) form.onsubmit = (e) => {
      e.preventDefault();
      const errEl = $("#authErr");
      const name = ($("#authName") || {}).value || "";
      const email = ($("#authEmail") || {}).value || "";
      const password = ($("#authPass") || {}).value || "";
      const target = ($("#authGoal") || {}).value || EDU.Accounts.GOALS[0];
      const importGuest = !!($("#authImport") || {}).checked;
      const res = authMode === "signup"
        ? EDU.Accounts.signup({ name, email, password, target, importGuest })
        : EDU.Accounts.login(email, password);
      if (!res.ok) { if (errEl) errEl.textContent = res.error; return; }
      if (errEl) errEl.textContent = "";
      form.reset();
      hideAuth();
      onUserSwitched(authMode === "signup" ? `Welcome, ${firstName()}! Your private profile is ready 🎉` : `Welcome back, ${firstName()}!`);
      if (EDU.Copilot && EDU.Copilot.log) EDU.Copilot.log(authMode === "signup"
        ? `Profile created for ${firstName()} — AI Director ready.`
        : `Signed in as ${firstName()} — AI feed restored.`);
      if (authMode === "signup" && window.EDU.Motion) EDU.Motion.confetti(40);
    };
    const guestBtn = $("#authGuest");
    if (guestBtn) guestBtn.onclick = () => {
      const hadProgress = EDU.Store.get().attempts.length > 0;
      EDU.Accounts.continueAsGuest();
      hideAuth();
      // First-time guests get the demo student so every panel is alive; the profile options stay clean.
      if (!hadProgress && !EDU.Accounts.isMember() && EDU.seedSample) EDU.seedSample();
      onUserSwitched("Exploring as guest — progress stays on this device");
    };
  }

  /* ============================================================
     I. SETTINGS MODAL
     ============================================================ */
  function openModal(id) { const m = document.getElementById(id); if (!m) return; m.classList.add("show"); m.setAttribute("aria-hidden", "false"); }
  function closeModal(id) { const m = document.getElementById(id); if (!m) return; m.classList.remove("show"); m.setAttribute("aria-hidden", "true"); }
  function closeAllModals() { ["settingsModal", "paletteOverlay", "shortcutsModal"].forEach(closeModal); }

  function renderSettings() {
    const body = $("#settingsBody"); if (!body) return;
    const u = EDU.Accounts.current();
    const prefs = EDU.Theme.get();
    const theme = EDU.Theme.resolved();
    const member = EDU.Accounts.isMember();
    const joined = u && u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—";
    body.innerHTML = `
      <div class="settings-profile">
        <span class="acc-avatar big" data-tone="${EDU.Accounts.tone(u ? u.name : "Guest")}">${EDU.Accounts.initials(u ? u.name : "Guest")}</span>
        <div class="sp-info">
          <b>${esc(u ? u.name : "Guest")}</b>
          <small>${member ? esc(u.email) + " · " + esc(u.target) : "Guest session — data stays in this browser"}</small>
          <small>${member ? "Member since " + joined : "Create a profile to keep your own progress, XP and achievements."}</small>
        </div>
        ${member
          ? `<button type="button" class="btn ghost small" id="stLogout">Log out</button>`
          : `<button type="button" class="btn primary small" id="stCreate">Create profile</button>`}
      </div>

      <div class="settings-section">
        <h4>Appearance</h4>
        <div class="set-row">
          <span>Theme</span>
          <div class="seg-group" id="stTheme">
            ${EDU.Theme.MODES.map(m => `<button type="button" class="seg-btn ${prefs.mode === m ? "active" : ""}" data-mode="${m}">${m === "dark" ? "🌙 Dark" : m === "light" ? "☀️ Light" : "🖥️ System"}</button>`).join("")}
          </div>
        </div>
        <div class="set-row">
          <span>Accent</span>
          <div class="accent-row">
            ${EDU.Theme.ACCENTS.map(a => `<button type="button" class="accent-sw ${prefs.accent === a.id ? "active" : ""}" data-accent="${a.id}" title="${a.name}" aria-label="${a.name}" style="--c1:${a.colors[0]};--c2:${a.colors[1]}"></button>`).join("")}
          </div>
        </div>
        <div class="set-row">
          <span>Text size</span>
          <div class="seg-group" id="stFont">
            ${["Small", "Medium", "Large"].map((n, i) => `<button type="button" class="seg-btn ${prefs.font === i ? "active" : ""}" data-font="${i}">${n}</button>`).join("")}
          </div>
        </div>
        <p class="hint">Current: <b>${theme}</b> theme · accent <b>${EDU.Theme.ACCENTS.find(a => a.id === prefs.accent).name}</b>. Your appearance choice is remembered across profiles.</p>
      </div>

      <div class="settings-section">
        <h4>Your data</h4>
        <div class="set-actions">
          <button type="button" class="btn ghost small" id="stExport">⬇ Export backup (.json)</button>
          <button type="button" class="btn ghost small" id="stImportBtn">⬆ Import backup</button>
          <input type="file" id="stImport" accept=".json,application/json" hidden>
          <button type="button" class="btn ghost small" id="stShortcuts">⌨️ Keyboard shortcuts</button>
          <button type="button" class="btn ghost small" id="stPalette">⌘ Command palette</button>
          <button type="button" class="btn ghost small danger" id="stReset">Reset this profile's progress</button>
        </div>
        <p class="hint">Backups include progress, achievements, missions, best scores and the AI feed for the active profile only.</p>
      </div>`;

    $$("#stTheme .seg-btn").forEach(b => b.onclick = () => { EDU.Theme.setMode(b.dataset.mode); refreshSettingsAppearance(); });
    $$("#stFont .seg-btn").forEach(b => b.onclick = () => { EDU.Theme.setFont(Number(b.dataset.font)); refreshSettingsAppearance(); });
    $$("#settingsBody .accent-sw").forEach(b => b.onclick = () => { EDU.Theme.setAccent(b.dataset.accent); refreshSettingsAppearance(); });
    const logout = $("#stLogout");
    if (logout) logout.onclick = () => { EDU.Accounts.logout(); closeModal("settingsModal"); onUserSwitched("Signed out"); showAuth("signin"); };
    const create = $("#stCreate");
    if (create) create.onclick = () => { closeModal("settingsModal"); showAuth("signup"); };
    const exp = $("#stExport"); if (exp) exp.onclick = exportBackup;
    const impBtn = $("#stImportBtn"), imp = $("#stImport");
    if (impBtn && imp) { impBtn.onclick = () => imp.click(); imp.onchange = () => { if (imp.files && imp.files[0]) importBackup(imp.files[0]); imp.value = ""; }; }
    const sc = $("#stShortcuts"); if (sc) sc.onclick = () => { closeModal("settingsModal"); openModal("shortcutsModal"); };
    const pal = $("#stPalette"); if (pal) pal.onclick = () => { closeModal("settingsModal"); openPalette(); };
    const rst = $("#stReset");
    if (rst) rst.onclick = () => {
      if (!window.confirm("Reset progress for the current profile? Attempts, XP, missions, achievements and best scores will be cleared. This cannot be undone.")) return;
      EDU.Store.reset();
      state = defaults(); save(); ensureMissions();
      briefFor = null;
      EDU.updateXP(); EDU.Progress.render(); if (EDU.Copilot && EDU.Copilot.render) EDU.Copilot.render();
      if (EDU.refreshGameCards) EDU.refreshGameCards();
      refreshUI(true);
      EDU.toast("Profile progress reset");
    };
  }
  function refreshSettingsAppearance() {
    renderSettings();
    if ($("#view-progress").classList.contains("active")) EDU.Progress.render();
  }

  /* ============================================================
     J. COMMAND PALETTE
     ============================================================ */
  let palItems = [], palSel = 0;
  function buildCommands() {
    const w = EDU.Copilot && EDU.Copilot.weakest ? EDU.Copilot.weakest() : null;
    const go = (view) => () => EDU.nav(view);
    const items = [
      { g: "Navigate", ic: "🏠", label: "Go to Home", kw: "home dashboard", run: go("home") },
      { g: "Navigate", ic: "🤖", label: "Go to AI Copilot", kw: "ai chat copilot", run: go("copilot") },
      { g: "Navigate", ic: "◎", label: "Go to Test Hub", kw: "test scan quiz", run: go("test") },
      { g: "Navigate", ic: "🎮", label: "Go to Games Arena", kw: "games play", run: go("games") },
      { g: "Navigate", ic: "📝", label: "Go to Smart Notes", kw: "notes", run: go("notes") },
      { g: "Navigate", ic: "📊", label: "Go to Progress report", kw: "progress radar mastery", run: go("progress") },
      { g: "AI Director", ic: "▶", label: "Start adaptive drill" + (w ? ` · ${w.topic}` : ""), kw: "drill practice weak scan", run: () => EDU.Copilot.actionDrill(w) },
      { g: "AI Director", ic: "🤖", label: "Let AI run my session", kw: "auto autopilot session run", run: () => EDU.Copilot.runSession() },
      { g: "AI Director", ic: "📝", label: "Generate notes for my weakest topic", kw: "notes weak revise", run: () => EDU.Copilot.actionNotes() },
      { g: "AI Director", ic: "🗓️", label: "Plan my week", kw: "plan week schedule", run: () => EDU.Copilot.ask("Plan my week") },
      { g: "AI Director", ic: "🔍", label: "Explain my biggest error", kw: "explain error misconception", run: () => EDU.Copilot.ask("Explain my biggest error") },
      { g: "AI Director", ic: "🎯", label: "Check my confidence calibration", kw: "confidence calibration", run: () => EDU.Copilot.ask("Check my confidence") },
      { g: "Focus", ic: "⏱️", label: "Start 15-min Focus Sprint", kw: "focus timer pomodoro sprint", run: () => EDU.Focus.startFromNav(15) },
      { g: "Focus", ic: "⏱️", label: "Start 25-min Focus Sprint", kw: "focus timer pomodoro sprint", run: () => EDU.Focus.startFromNav(25) },
      { g: "Focus", ic: "⏱️", label: "Start 45-min Focus Sprint", kw: "focus timer deep work", run: () => EDU.Focus.startFromNav(45) },
      { g: "Focus", ic: "⏸", label: "Pause / resume Focus Sprint", kw: "pause resume focus timer", run: () => EDU.Focus.toggle() },
    ];
    Object.keys(EDU.GAMES || {}).forEach(k => {
      if (typeof EDU.Games[k] === "function") items.push({ g: "Play a game", ic: EDU.GAMES[k].ic || "🎮", label: "Play " + EDU.GAMES[k].label, kw: "game " + k, run: () => launchGame(k) });
    });
    items.push(
      { g: "Appearance", ic: "🌙", label: "Dark mode", kw: "theme dark appearance", run: () => { EDU.Theme.setMode("dark"); EDU.toast("Dark mode on"); } },
      { g: "Appearance", ic: "☀️", label: "Light mode", kw: "theme light appearance", run: () => { EDU.Theme.setMode("light"); EDU.toast("Light mode on"); } },
      { g: "Appearance", ic: "🖥️", label: "Match system theme", kw: "theme system auto", run: () => { EDU.Theme.setMode("system"); EDU.toast("Following system theme"); } }
    );
    EDU.Theme.ACCENTS.forEach(a => items.push({ g: "Appearance", ic: "🎨", label: "Accent: " + a.name, kw: "accent color " + a.id, run: () => EDU.Theme.setAccent(a.id) }));
    items.push(
      { g: "Data & profile", ic: "⚙️", label: "Open profile & settings", kw: "settings account profile theme accent", run: openSettings },
      { g: "Data & profile", ic: "⬇", label: "Export backup (.json)", kw: "export backup download save data", run: exportBackup },
      { g: "Data & profile", ic: "⬆", label: "Import backup (.json)", kw: "import restore upload data", run: () => { openSettings(); const inp = $("#stImport"); if (inp) inp.click(); } },
      { g: "Data & profile", ic: "⌨️", label: "Keyboard shortcuts", kw: "shortcuts keys help", run: () => openModal("shortcutsModal") },
      { g: "Data & profile", ic: "🚪", label: "Log out / switch profile", kw: "logout sign out login account switch", run: () => { if (EDU.Accounts.isMember()) { EDU.Accounts.logout(); onUserSwitched("Signed out"); } showAuth("signin"); } }
    );
    return items;
  }
  function renderPalette(q) {
    const list = $("#paletteList"); if (!list) return;
    const query = (q || "").trim().toLowerCase();
    const all = buildCommands();
    palItems = !query ? all : all.filter(c => (c.label + " " + (c.kw || "") + " " + c.g).toLowerCase().includes(query));
    palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
    if (!palItems.length) { list.innerHTML = `<div class="pal-empty">No commands match “${esc(q)}”. Try “scan”, “focus”, “dark” or “notes”.</div>`; return; }
    let html = "", lastG = "";
    palItems.forEach((c, i) => {
      if (c.g !== lastG) { html += `<div class="pal-group">${c.g}</div>`; lastG = c.g; }
      html += `<button type="button" class="pal-item ${i === palSel ? "sel" : ""}" data-i="${i}" role="option" aria-selected="${i === palSel}">
        <span class="pal-ic">${c.ic}</span><span class="pal-label">${esc(c.label)}</span><span class="pal-enter">↵</span></button>`;
    });
    list.innerHTML = html;
    $$("#paletteList .pal-item").forEach(b => {
      b.onmouseenter = () => { palSel = Number(b.dataset.i); };
      b.onclick = () => runPaletteItem(Number(b.dataset.i));
    });
    const sel = list.querySelector(".pal-item.sel");
    if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: "nearest" });
  }
  function runPaletteItem(i) {
    const c = palItems[i]; if (!c) return;
    closePalette();
    setTimeout(() => { try { c.run(); } catch (e) { EDU.toast("Could not run command"); } }, 60);
  }
  function openPalette() {
    closeAllModals();
    openModal("paletteOverlay");
    const inp = $("#paletteInput");
    if (inp) { inp.value = ""; }
    palSel = 0;
    renderPalette("");
    setTimeout(() => inp && inp.focus(), 40);
  }
  function closePalette() { closeModal("paletteOverlay"); }
  function isPaletteOpen() { const p = $("#paletteOverlay"); return p && p.classList.contains("show"); }
  function bindPalette() {
    const inp = $("#paletteInput");
    if (inp) {
      inp.oninput = () => { palSel = 0; renderPalette(inp.value); };
      inp.onkeydown = (e) => {
        if (e.key === "ArrowDown") { e.preventDefault(); palSel = Math.min(palItems.length - 1, palSel + 1); renderPalette(inp.value); }
        else if (e.key === "ArrowUp") { e.preventDefault(); palSel = Math.max(0, palSel - 1); renderPalette(inp.value); }
        else if (e.key === "Enter") { e.preventDefault(); runPaletteItem(palSel); }
      };
    }
  }

  /* ============================================================
     K. BACKUP EXPORT / IMPORT
     ============================================================ */
  function exportBackup() {
    try {
      const u = (EDU.Accounts && EDU.Accounts.current()) || { name: "Guest", email: "", target: "", guest: true };
      const data = {
        app: "EDU-SCAN AI", version: 2, exportedAt: new Date().toISOString(),
        account: { name: u.name, email: u.email, target: u.target, guest: !!u.guest },
        progress: EDU.Store.get(),
        copilot: EDU.Copilot && EDU.Copilot.exportState ? EDU.Copilot.exportState() : null,
        extras: state, prefs: EDU.Theme.get()
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `eduscan-backup-${(u.name || "profile").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${dayKey()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      EDU.toast("Backup exported ⬇");
      if (EDU.Copilot && EDU.Copilot.log) EDU.Copilot.log("Exported a full profile backup.");
    } catch (e) { EDU.toast("Export failed — browser blocked the download"); }
  }
  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || ""));
        if (!data || data.app !== "EDU-SCAN AI") throw new Error("Not an EDU-SCAN AI backup file");
        const prog = data.progress;
        if (!prog || !Array.isArray(prog.attempts)) throw new Error("Backup has no valid progress data");
        EDU.Store.replace({ attempts: prog.attempts, gamePoints: Number(prog.gamePoints) || 0, cleared: Number(prog.cleared) || 0, student: prog.student || EDU.Store.get().student });
        if (data.copilot && EDU.Copilot && EDU.Copilot.importState) EDU.Copilot.importState(data.copilot);
        state = normalize(data.extras);
        state.timer = { running: false, totalMins: 25, remaining: 1500, endsAt: 0 };
        save(); ensureMissions();
        if (data.prefs) EDU.Theme.importPrefs(data.prefs);
        briefFor = null;
        EDU.updateXP();
        EDU.Progress.render();
        if (EDU.Copilot && EDU.Copilot.render) EDU.Copilot.render();
        if (EDU.refreshGameCards) EDU.refreshGameCards();
        EDU.Focus.init();
        refreshUI(true);
        closeModal("settingsModal");
        EDU.toast("Backup restored ✓");
      } catch (e) { EDU.toast("Import failed: " + e.message); }
    };
    reader.onerror = () => EDU.toast("Could not read that file");
    reader.readAsText(file);
  }

  /* ============================================================
     L. GAME LAUNCHER + ACCOUNT SWITCH + SHORTCUTS + INIT
     ============================================================ */
  function launchGame(gameKey) {
    if (!window.EDU.Games || typeof EDU.Games[gameKey] !== "function") return;
    closeAllModals();
    EDU.nav("games");
    setTimeout(() => {
      const stage = $("#gameStage"); if (!stage) return;
      if (window.EDU.Motion) EDU.Motion.revealPanel(stage); else stage.classList.remove("hidden");
      EDU.Games[gameKey](stage, () => {
        if (window.EDU.Motion) EDU.Motion.hidePanel(stage); else stage.classList.add("hidden");
      });
      refreshUI();
      // scroll after the panel-enter transform is released so the offset is measured on the settled layout
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (window.EDU.Motion && EDU.Motion.scrollToEl) EDU.Motion.scrollToEl(stage); else stage.scrollIntoView({ behavior: "smooth", block: "start" });
      }));
    }, 280);
  }

  function openSettings() { renderSettings(); openModal("settingsModal"); }

  function bindGlobalKeys() {
    document.addEventListener("keydown", (e) => {
      const t = e.target || {};
      const tag = (t.tagName || "").toUpperCase();
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t.isContentEditable;
      const key = (e.key || "").toLowerCase();

      if ((e.ctrlKey || e.metaKey) && key === "k") {
        e.preventDefault();
        if (isPaletteOpen()) closePalette(); else openPalette();
        return;
      }
      if (e.key === "Escape") {
        if (isPaletteOpen()) { closePalette(); return; }
        closeAllModals();
        if (EDU.Copilot && EDU.Copilot.closeDrawer) EDU.Copilot.closeDrawer();
        return;
      }
      if (isPaletteOpen()) return; // palette input handles its own keys
      if (e.altKey && key === "a") { e.preventDefault(); if (EDU.Copilot) { $("#aiDrawer").classList.contains("open") ? EDU.Copilot.closeDrawer() : EDU.Copilot.openDrawer(); } return; }
      if (e.altKey && /^[1-6]$/.test(e.key)) {
        e.preventDefault();
        EDU.nav(["home", "copilot", "test", "games", "notes", "progress"][Number(e.key) - 1]);
        return;
      }
      if (typing || document.querySelector(".modal-backdrop.show") || ($("#authOverlay") && $("#authOverlay").classList.contains("show"))) return;
      const homeActive = $("#view-home").classList.contains("active");
      if (e.key === "?" ) { e.preventDefault(); openModal("shortcutsModal"); return; }
      if (homeActive && key === "f" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const testing = $("#view-test").classList.contains("active");
        if (!testing) { e.preventDefault(); EDU.Focus.toggle(); }
      }
    });
  }

  function bindStaticUI() {
    // account chip + theme + font + command trigger
    const accBtn = $("#accountBtn"); if (accBtn) accBtn.onclick = openSettings;
    const tt = $("#themeToggle");
    if (tt) tt.onclick = () => { EDU.Theme.cycleMode(); if ($("#view-progress").classList.contains("active")) EDU.Progress.render(); };
    const ft = $("#fontToggle"); if (ft) ft.onclick = () => EDU.Theme.cycleFont();
    const cmd = $("#cmdBtn"); if (cmd) cmd.onclick = openPalette;

    // deck actions
    const bind = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
    bind("deckNotes", () => EDU.Copilot && EDU.Copilot.actionNotes());
    bind("deckPlan", () => EDU.Copilot && EDU.Copilot.ask("Plan my week"));
    bind("deckAuto", () => EDU.Copilot && EDU.Copilot.runSession());
    bind("storyStart", () => EDU.Copilot && EDU.Copilot.runSession());
    bind("ctaScan", () => { if (EDU.__quickScan) EDU.__quickScan(); else EDU.nav("test"); });

    // story steps (data-pipe)
    document.addEventListener("click", (e) => {
      const pipe = e.target.closest("[data-pipe]");
      if (pipe) {
        const w = EDU.Copilot ? EDU.Copilot.weakest() : null;
        if (pipe.dataset.pipe === "scan") { if (EDU.__quickScan) EDU.__quickScan(); else EDU.Copilot.actionDrill(w); }
        else if (pipe.dataset.pipe === "notes") EDU.Copilot.actionNotes(w);
        else EDU.nav("games");
        return;
      }
      const act = e.target.closest("[data-act]");
      if (act) {
        const a = act.dataset.act;
        if (a === "scan") { if (EDU.__quickScan) EDU.__quickScan(); else EDU.nav("test"); }
        else if (a === "seed") { if (EDU.seedSample) EDU.seedSample(); refreshUI(true); }
        else if (a === "focus") { const p = $("#focusPanel"); if (p) { EDU.nav("home"); setTimeout(() => window.EDU.Motion ? EDU.Motion.scrollToEl(p) : p.scrollIntoView({ behavior: "smooth" }), 250); } }
        else if (a === "palette") openPalette();
        else if (a === "settings") openSettings();
        else if (a === "account") openSettings();
        else if (a === "games") EDU.nav("games");
      }
      const closeBtn = e.target.closest("[data-close-modal]");
      if (closeBtn) { const m = closeBtn.closest(".modal-backdrop"); if (m) { m.classList.remove("show"); m.setAttribute("aria-hidden", "true"); } }
    });
    $$(".modal-backdrop").forEach(m => m.addEventListener("click", (e) => { if (e.target === m) { m.classList.remove("show"); m.setAttribute("aria-hidden", "true"); } }));

    // focus controls
    bind("focusToggle", () => EDU.Focus.toggle());
    bind("focusReset", () => EDU.Focus.reset());
    bind("focusMiniToggle", () => EDU.Focus.toggle());
    bind("focusMiniStop", () => EDU.Focus.reset());
    $$("#focusDurations .seg-btn").forEach(b => b.onclick = () => EDU.Focus.setMins(Number(b.dataset.min)));

    // keep charts in sync with theme changes
    document.addEventListener("edu:theme", () => {
      if ($("#view-progress").classList.contains("active")) EDU.Progress.render();
    });
    // refresh home when navigating back
    document.addEventListener("edu:nav", (e) => { if (e.detail === "home") refreshUI(true); });
  }

  /* ---------- init ---------- */
  function init() {
    EDU.Theme.apply();
    bindAuth();
    bindStaticUI();
    bindPalette();
    bindGlobalKeys();
    ensureMissions();
    EDU.Focus.init();
    renderAccountChip();
    refreshUI(true);
    if (EDU.Accounts.needsAuth()) showAuth("signin");
    window.addEventListener("beforeunload", save);
  }

  document.addEventListener("DOMContentLoaded", init);

  /* expose */
  EDU.Extras = {
    recordGame, reload, refreshUI, get: () => state, best: k => state.best[k] || 0,
    streak, today, achievements: ACHIEVEMENTS, achContext,
    openSettings, openPalette, closePalette, exportBackup, importBackup, launchGame,
    syncMissions, ensureMissions, checkAch, refreshSettings: renderSettings,
    onUserSwitched, showAuth, hideAuth, authTab, openModal, closeModal
  };
  EDU.Home = { render: () => refreshUI(true) };
})();
