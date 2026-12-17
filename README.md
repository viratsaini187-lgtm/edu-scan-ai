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

1. **Home** → scroll once through the walk-in (street → doors → corridor → chair); at the chair press **⚡ Fix my weakest link** or **Open Test Hub**, or keep scrolling as the bone sheet slides over the hero. In **Our story**, try the **Live Cognitive X-Ray** card: pick `x = 10` for `2x + 5 = 15` and press **Scan** (or type any custom answer). Scroll on to watch the three plan receipts print.
2. In the **AI Mission Control deck** (just below), it greets you by name and shows the daily missions, day streak, daily goal ring, XP today and an AI briefing. Click **Open Test Hub** (or the **⚡ Fix my weakest link** button in the hero payoff).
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

## 🎨 UI — home v4: the "walk-in" pass

The home page is now a scroll-driven walk-in, while every other view keeps the v3 look:

- **Pinned walk-in hero** — a 4-scene procedural night walk (street → shopfront doors opening → warm corridor → the chair room with the AI Director pointing at a live Cognitive X-Ray screen). Scrolling drives the zoom, cross-fades and door swing via CSS variables; a stage-bar meter tracks progress. At the chair the payoff line, **"Your X-ray is ready."**, arrives with 3 buttons (Fix my weakest link · Open Test Hub · Ask the AI).
- **Bone sheet** — a paper-toned sheet with rounded top slides up over the pinned hero. It carries "Our story" (with the live X-Ray demo card), the three-move guide, the AI Director deck, services, telemetry, Focus Sprint, game strip, badges and plans — all re-skinned to ink / brass / bone / paper.
- **Services that rise** — 8 numbered service cards lift into place as they enter the viewport (staggered).
- **Pinned diagnosis receipts** — the plans section pins on desktop while three calculator-style printers feed out paper receipts (Quick Scan 12 min · Recovery Loop 45 min · Full Mastery 2 h 15 min). Receipts print in sequence with a zig-zag tear edge and a running LCD count-up. They are sample sessions, plans are free.
- **Full-screen menu** — the burger in the top bar opens a large-type menu (Story · How it works · Plans + every view), closes on Esc/backdrop, and sits below the top bar so the burger stays as the close button. The chapter rail is hidden on Home.
- **Top bar adapts** — dark glass over the hero, bone glass once the sheet is behind it; the other views are untouched.
- **Cheap and offline** — all scene art is CSS gradients/shapes (no images, no video), fonts are self-hosted woff2 in `fonts/` with `font-display: swap`, and system fonts are used as fallback. Native touch scrolling is never hijacked. Under `prefers-reduced-motion: reduce` the hero becomes a static opening frame with copy + payoff, pins are dropped and receipts show fully printed.
- Other views keep the **v3 theme system** — light/dark/system, four accent presets, animated starfield, parallax aurora orbs, reveal motion, tilt, magnetic buttons, confetti, count-ups.

Files: `styles-v4.css` (home-only layer, loaded after `styles-v3.css`), `js/cinema.js` (walk driver, receipt builder/printer, menu, service-card reveal; exposes `EDU.Cinema`), `fonts/fonts.css` + 5 woff2 files. In `js/app.js` the service grid now renders `.svc` cards (same 8 features and actions).

## 🗺️ Feature map

| Module | What it does |
|---|---|
| **Home** | Pinned walk-in hero (street → doors → corridor → chair) with payoff line + 3 buttons; bone sheet with "Our story" + Live Cognitive X-Ray demo, three-move guide, AI Mission Control deck (greeting, briefing, next action, goal ring, streak/XP/accuracy/focus stats, daily missions), 8 service cards that rise on scroll, live learning telemetry + AI insights, Focus Sprint, game quick-launch strip, achievement wall, pinned diagnosis-receipt plans, closing CTA. |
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
├── styles-v4.css       # home v4 layer (home only): walk-in scenes, bone sheet, service cards, receipts, menu overlay
├── fonts/              # self-hosted woff2 (Archivo, Instrument Serif, Inter, DM Mono) + fonts.css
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
    ├── motion.js       # starfield, chapter rail, reveals, confetti, nav pill, view swaps
    └── cinema.js       # home v4: walk-in driver, receipt printers, service-card rise, menu overlay (EDU.Cinema)
```

Scripts load in this order: `accounts → data → diagnoser → generator → games → focus → games2 → notes → copilot → app → extras → motion → cinema`.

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

- Zero external dependencies — pure HTML/CSS/vanilla JS; no fonts, images or scripts are fetched from the network (fonts are local woff2 files in `fonts/`).
- Works offline from `file://` or any static server; `localStorage` persistence; printable notes.
- Deterministic diagnoses and AI Director so the **live demo never fails** without internet.
- Automated headless-Chrome smoke run (**86/86 checks**) covers: first-run auth overlay, guest sample seeding, profile creation/sign-out/wrong-password/sign-in, per-profile data isolation, namespaced storage keys, home deck XP reflection, the v4 home (sticky walk stage pinned full-viewport, scene phases street → door → room → chair, payoff + 3 buttons, burger menu open/Esc close, bone sheet over the hero with story reveals, all 8 service cards rising, pinned receipts printing to 12/45/135 with final LCD totals), all six views, all 11 game launches, scoring + mission/achievement bonuses, focus sprint start/pause/reset, theme + accent switching and persistence, command palette, settings, shortcut sheet, backup export, mobile 390px layout (no horizontal overflow, compact topbar) and reduced-motion behaviour (static scene, no pins, receipts fully printed) — with zero console errors. Screenshots of the walk scenes and every sheet section were also reviewed by hand at 1440×900 and 390×844.

---

*EDU-SCAN AI · prototype for PW judges · diagnoses are probabilistic, not definitive · local profiles are a demo convenience, not real security.*
