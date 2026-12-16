# EDU-SCAN AI 🏆

**The AI that detects *why* students are unable to learn — not just that they are wrong.**

> Don't just identify wrong answers. Identify **why** they are wrong.

A fully working, **offline-capable** browser app. No API key, no internet and no build step are required — open `index.html` and it runs. Everything (accounts, progress, AI Director, notes, games) stays in this browser's `localStorage`; nothing is uploaded.

---

## 🚀 Run it (10 seconds)

```bash
# from this folder
python3 -m http.server 8000
# then open http://localhost:8000
```

Or simply **double-click `index.html`** — it works straight from the file system (`file://`).

On first launch you'll see a **local profile** screen: **Create profile** (email + password, stored only in this browser), **Sign in** on a later visit, or **Continue as guest**. A guest session is seeded with a small sample history so the dashboard isn't empty; a new profile always starts clean. Appearance (theme, accent, text size) is shared across profiles on the device.

---

## ☁️ Put it online (Render)

EDU-SCAN AI is a plain static site, so it can be hosted for free as a **Render Static Site** (HTTPS, global CDN, auto-deploy on every push). There is no backend and no data is sent to Render — each visitor's profiles and progress stay in their own browser's `localStorage`.

1. **Push this folder to a GitHub repository** (Render deploys from Git):

   ```bash
   cd edu-scan-ai
   git init
   git add .
   git commit -m "EDU-SCAN AI"
   git branch -M main
   git remote add origin https://github.com/<your-username>/edu-scan-ai.git
   git push -u origin main
   ```

2. **On Render** → **New +** → **Static Site** → connect GitHub → pick the repository.
   - **Branch:** `main`
   - **Root Directory:** leave empty
   - **Build Command:** leave empty (if the form insists on one, enter `echo "static site"`)
   - **Publish Directory:** `.`
3. Click **Create Static Site**. After the first deploy finishes, Render gives you a live URL like `https://edu-scan-ai.onrender.com`.

**Faster one-click option — Blueprint:** this repo contains [`render.yaml`](render.yaml). On Render choose **New +** → **Blueprint** → pick the repository → **Apply**. That creates the same static site with sensible cache headers; the `edu-scan-ai` name can be changed in the form if it's already taken.

**Custom domain (optional):** Render dashboard → your service → **Settings** → **Custom Domains** → add your domain and follow the DNS instructions (usually a `CNAME` record pointing at `<service>.onrender.com`).

Notes:
- Any future `git push` to `main` redeploys automatically.
- The site URL is a **different browser origin** from the local file/folder, so existing local progress won't appear there on its own. Use **Profile chip → Export backup** locally and **Import backup** on the live site to move a profile's data.
- Free static sites on Render don't spin down or sleep, and need no credit card.

---

## 🎬 60-second judge demo script

1. **Home** → try the **Live Cognitive X-Ray** card: pick `x = 10` for `2x + 5 = 15` and press **Scan** (or type any custom answer).
2. Below the hero, the **AI Mission Control deck** greets you by name, shows the daily missions, day streak, daily goal ring, XP today and an AI briefing. Click **Open Test Hub** (or the **⚡ Fix my weakest link** CTA).
3. Subject `Physics` · Chapter `Laws of Motion` · Difficulty `Medium` · 4 questions → **Start Scan**.
4. Answer a question **intentionally wrong** (e.g. pick `12 m/s²` for the force question).
5. Watch the **scan reveal**: ranked possible misconceptions with **confidence %**, the evidence, an **alternative explanation**, a gentle explanation, and **two practice questions** (same level + stepped up).
6. Click **Next question** until the **Scan summary** appears (recurring weaknesses). XP, missions, achievements and the AI feed update immediately.
7. Open **Progress** → concept mastery **radar**, **learning-status table**, **misconception heatmap**, **personalised recovery plan**, **Error Notepad**.
8. Open **Games** → 11 games in three groups; play *Spot the Error* (find the hidden flaw) or *Number Ninja* (timed arithmetic).
9. Open **Notes** → generate tiered notes for `Circular Motion`.
10. Press **`Ctrl/Cmd + K`** to open the command palette, **`?`** for the shortcut sheet, or click your **profile chip** for settings, theme/accent and backup export/import.

---

## 🧠 The innovation (what judges should notice)

- **Ranked possibilities, never a verdict.** Every wrong answer returns *several* candidate misconceptions ordered by confidence — exactly the honesty the brief demands.
- **Evidence-based.** Each candidate explains *which* signature in the answer produced it (e.g. an answer of `10` for `2x + 5 = 15` matches the "cannot isolate a variable" signature).
- **Always an alternative.** The panel explicitly keeps a second reading open ("could be a careless slip…") plus a standing disclaimer: *inferred possibility, not a confirmed explanation of your thinking.*
- **Confidence vs correctness.** An optional pre-answer slider catches **over-confidence** on wrong answers and **under-confidence** on right ones.
- **Recovery, not marks.** The output is a prescription (explanation + practice + drills + notes + games + focus sprints), not a score.

---

## 🎲 Endless content (nothing is ever the same twice)

- **Procedural question generator** (`js/generator.js`) — every Test Hub scan builds **brand-new, randomised questions** with fresh numbers each time you open or restart the app. Each generated question still carries misconception-mapped distractors, so the diagnosis engine works on brand-new items.
- **Self-refreshing notes** — the Notes Hub injects a **fresh worked example + flashcard** on every visit.
- **11 games** — reasoning, speed & vocabulary, and focus training:
  - 🔍 Spot the Error · ⚡ Formula Fighter (timed) · 🔗 Concept Connect
  - ⚔️ **Number Ninja** (timed arithmetic) · ⚖️ **Unit Duel** (pick the right unit/value) · ➿ **Pattern Pulse** (find the next term) · 🔤 **Science Scramble** (unscramble key terms)
  - 🧠 **Memory Matrix** · 🎯 **Focus Sequence** · 🎨 **Stroop Focus** · 🃏 **Card Match**

## 🤖 AI Director — the "small AI" that manages it all

A deterministic, **offline rules-engine AI** (`js/copilot.js` + `js/extras.js`) — no network, no model download, yet it runs the whole study loop:

- **Home · AI Mission Control** — a time-aware greeting, a one-line **briefing** written from your latest attempts ("No attempts yet…", or your weakest concept + recommended next action), a **next best action** button (plus Smart notes / Plan my week / Let AI run my session), a daily goal ring, day streak, XP today, accuracy, focused-today, and today's missions.
- **Live learning telemetry** — a mastery bar list for your concepts and an **AI insight feed** under the deck; the **Focus Sprint** panel asks the Director for the right sprint length, and the **Arena** strip quick-launches suggested games.
- **Daily missions** — three per day (e.g. answer questions, play a game, finish a focus sprint); completing them grants bonus XP and feeds the AI log.
- **Achievements** — 16 unlockable badges across accuracy, recovery, games and consistency.
- **AI Copilot tab** — Autopilot toggle, **Ask anything** intent router ("Plan my week", "What should I study now?", "Start a drill", "Start a focus sprint", "Explain my biggest error", "Summarise my progress"), a live **activity feed**, and an **AI recommendation card** with one-tap Drill / Notes.
- **Executes real actions** — it *launches* adaptive drills in the Test Hub, *generates* notes in the Notes Hub, *starts* focus sprints, *opens* games and *rebuilds* your weekly plan; it doesn't just talk.
- **Reacts to everything** — scans, games, focus sessions, profile sign-in and mission completions are logged and re-plan the next action.

> Swapping in a real LLM = replace `EDU.Copilot.route()` / `EDU.Copilot.ask()` with a tool-calling loop. The action functions (`actionDrill`, `actionNotes`, `runSession`, …) already exist as the agent's tools.

## 🎯 Focus Sprint

A built-in **15 / 25 / 45-minute** focus timer on the Home page with a circular progress ring, start/pause/reset, an AI-chosen suggestion, and a **floating mini bar** that stays visible while you study elsewhere in the app. Finishing a sprint logs a focus session, awards XP, advances the "focus" mission and counts toward achievements. Press **`F`** on Home to start or pause.

## 👤 Local profiles (offline accounts)

- **Create profile** with name, email and a password (min 4 characters) or **Continue as guest**. Sign out and sign back in at any time.
- **Per-profile data namespaces** — progress, AI feed, missions and achievements are saved under keys suffixed with the profile id, so two students sharing a device never see each other's XP, best scores or plans. Guests use the un-suffixed keys.
- **Appearance is per device** — theme, accent and text size are remembered globally and restored before first paint (no flash of the wrong theme).
- **Backup & restore** — Settings → *Export backup (.json)* / *Import backup* snapshots the active profile only (progress, achievements, missions, best scores, AI feed).
- ⚠️ **Demo-grade auth, not security.** Passwords are salted + hashed with a small built-in non-cryptographic hash and stored in `localStorage`. This keeps profiles separate and convenient for a local demo; it is **not** a substitute for real server-side authentication and must not be used to protect sensitive data.

## ⌨️ Command palette, shortcuts & settings

| Shortcut | Action |
|---|---|
| `Ctrl / Cmd + K` | Open / close the command palette (jump to views, start drills, launch any game, toggle theme, export backup…) |
| `Alt + A` | Open the Quick AI drawer |
| `Alt + 1…6` | Jump to Home, Copilot, Test Hub, Games, Notes, Progress |
| `1 2 3 4` | Pick an MCQ option in the Test Hub |
| `Enter` | Submit the focused answer / check a scramble word |
| `?` | Open the keyboard shortcut sheet |
| `F` | Start / pause the Focus Sprint from Home |
| `Esc` | Close any modal, drawer or palette |

The **profile chip** (top-right) opens **Profile & settings**: theme (Dark / Light / System), four accent presets (Violet Nebula, Cyan Pulse, Emerald Flux, Solar Amber), text size (Small / Medium / Large), sign out, backup export/import, shortcuts, command palette and reset-progress.

## 🎨 UI (futuristic pass)

- **Theme system** — light, dark and system modes with a proper dark palette (no light-theme colour leaks in cards, tables, notes, tables or game stages) and four accent gradients that re-tint buttons, focus rings, the radar and the starfield.
- **Scroll motion** — animated starfield on canvas, parallax aurora orbs and perspective grid, scroll progress bar, **chapter rail** on Home, a **sticky pipeline** section whose steps activate as you scroll, directional reveals, tilting cards, magnetic primary buttons, confetti bursts and animated count-ups. Smooth scrolling is done with `scrollTo`/`scrollIntoView` only — native touch scrolling is never hijacked, and everything collapses gracefully under `prefers-reduced-motion: reduce`.
- Still pure CSS + vanilla JS: aurora background, glassmorphic sticky top bar, gradient buttons with sheen, scan shimmer, glow-on-hover cards, flip flashcards, print-friendly notes.

## 🗺️ Feature map

| Module | What it does |
|---|---|
| **Home** | Hero + Live Cognitive X-Ray demo, AI Mission Control deck (greeting, briefing, next action, goal ring, streak/XP/accuracy/focus stats, daily missions), sticky pipeline explainer, feature grid, live learning telemetry + AI insights, Focus Sprint, game quick-launch strip, achievement wall, CTA. |
| **AI Copilot** | Autopilot agent that plans your week, launches drills, generates notes, runs focus sprints and explains your top error — via chat or one tap. |
| **Test Hub** | Subject → Chapter/Topic → Difficulty (Easy/Medium/Hard/**Adaptive**) → question count → quick-scan or exam mode; confidence slider; Socratic hints. |
| **Diagnosis Engine** | Deterministic offline misconception matcher + LLM-shaped JSON. Each wrong option maps to an error signature. |
| **Games Hub** | 11 games: Spot the Error, Formula Fighter, Concept Connect, Number Ninja, Unit Duel, Pattern Pulse, Science Scramble, Memory Matrix, Focus Sequence, Stroop Focus, Card Match. Best scores, XP, missions and achievements are tracked. |
| **Notes Hub** | 5-minute / one-page / deep-dive tiers, auto formula sheet, flip flashcards, concept map, "misconceptions these prevent", copy-Markdown & print-to-PDF. |
| **Progress Report** | Concept mastery **radar**, learning-status table, misconception **heatmap**, **weekly recovery plan**, **Error Notepad**. |
| **Focus Sprint** | 15/25/45-minute timer with ring, AI suggestion, floating mini bar, XP + mission progress. |
| **Profile & settings** | Local accounts, namespaced data, theme/accent/font, backup export/import, shortcuts, command palette, reset progress. |

---

## 🏗️ Architecture

```
edu-scan-ai/
├── index.html          # single-page shell (Home + 5 more views, modals, overlays)
├── styles.css          # original design system: indigo #4F46E5 + amber #F59E0B + mint/rose signals
├── styles-v3.css       # second layer: themes/accents, topbar, Home deck, focus, games, modals, motion, responsive
└── js/
    ├── accounts.js     # local profiles, salted-hash passwords, session, dataKey(base) namespacing
    ├── data.js         # misconception library, notes bank, game content
    ├── diagnoser.js    # EDU.diagnose(question, answer) -> ranked possibilities (offline)
    ├── generator.js    # procedural fresh-question + notes generator
    ├── games.js        # three reasoning mini-games
    ├── focus.js        # four focus / memory brain-training games
    ├── games2.js       # four new arcade games (Number Ninja, Unit Duel, Pattern Pulse, Science Scramble)
    ├── notes.js        # tiered note generator (fresh each visit)
    ├── copilot.js      # offline AI Director: state, briefing, insights, next action, chat intents, feed
    ├── app.js          # nav, Test Hub, progress store & dashboard, game grids
    ├── extras.js       # theme, focus sprint, XP/missions/achievements, auth UI, settings, palette, backup, home deck
    └── motion.js       # starfield, chapter rail, reveals, sticky pipeline, confetti, nav pill, view swaps
```

Scripts load in this order: `accounts → data → diagnoser → generator → games → focus → games2 → notes → copilot → app → extras → motion`.

**Storage keys** (all `localStorage`, all optional — the app works if storage is blocked):

| Key | Scope | Contents |
|---|---|---|
| `eduscan_accounts_v2` / `eduscan_session_v2` | device | Local profiles and the active session |
| `eduscan_pref_v2` | device | Appearance: `{mode, accent, font}` |
| `eduscan_progress_v1` (+ `::<profileId>`) | profile | Attempts, mastery, XP, best scores, achievements |
| `eduscan_copilot_v1` (+ `::<profileId>`) | profile | AI Director feed, autopilot, saved plan |
| `eduscan_extras_v1` (+ `::<profileId>`) | profile | Missions, streak, focus history, unlocked badges |

`EDU.Accounts.dataKey(base)` returns `base` for guests and `base + "::" + user.id` for profiles, so every module namespaces automatically.

---

## 🔌 Swapping in a real AI backend

The prototype is deliberately **LLM-ready**. The only contract is the return shape of `EDU.diagnose()`:

```json
{
  "correct": false,
  "status": "incorrect",
  "possibilities": [
    {"code":"ALG_ISO_VAR","name":"Cannot isolate a variable","concept":"Algebraic manipulation",
     "confidence":0.72,"evidence":"multiplied instead of divided; kept +5 on the wrong side"}
  ],
  "alternative": "a careless arithmetic slip",
  "explanation": "…jargon-free fix…",
  "practice": {"label":"Similar difficulty","prompt":"…","answer":"…"},
  "practiceHarder": {"label":"Difficulty-adjusted (step up)","prompt":"…","answer":"…"},
  "disclaimer": "This is an inferred possibility, not a confirmed explanation."
}
```

Replace the body of `EDU.diagnose()` with a `fetch('/analyze')` to a FastAPI/Flask endpoint calling your LLM (temperature ≈ 0.2, **strict JSON schema**). Everything downstream keeps working unchanged. Recommended backend:

```python
# main.py — FastAPI sketch
from fastapi import FastAPI
app = FastAPI()

@app.post("/analyze")
def analyze(payload: dict):
    # prompt an LLM with the misconception library as context; enforce the JSON schema above
    ...
```

---

## ✅ Verified

- Zero external dependencies — pure HTML/CSS/vanilla JS; no fonts, images or scripts are fetched from the network.
- Works offline from `file://` or any static server; `localStorage` persistence; printable notes.
- Deterministic diagnoses and AI Director so the **live demo never fails** without internet.
- Automated headless-Chrome smoke run covers: first-run auth overlay, guest sample seeding, profile creation/sign-out/wrong-password/sign-in, per-profile data isolation, namespaced storage keys, home deck XP reflection, all six views, all 11 game launches, scoring + mission/achievement bonuses, focus sprint start/pause/reset, theme + accent switching and persistence, command palette, settings, shortcut sheet, backup export, mobile 390px layout (no horizontal overflow, compact topbar) and reduced-motion behaviour — with zero console errors.

---

*EDU-SCAN AI · prototype for PW judges · diagnoses are probabilistic, not definitive · local profiles are a demo convenience, not real security.*
