/* EDU-SCAN AI — cinema.js (home v4)
   Drives the pinned walk-in hero, the pinned diagnosis-receipt printers,
   service-card reveals, the home top bar state and the full-screen menu.
   Loaded last, after motion.js. No dependencies, offline-safe, reduced-motion aware. */
(function () {
  "use strict";

  const EDU = window.EDU = window.EDU || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
  const reduce = () => !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const desktopPin = () => !!(window.matchMedia && window.matchMedia("(min-width: 1024px)").matches);

  /* ---------------- Plans printed as receipts ---------------- */
  const PLANS = [
    {
      id: "quick", name: "Quick Scan", sub: "5-min diagnostic", tag: "RX-01",
      minutes: 12, totalLabel: "12 min",
      lines: [
        ["Mind-Trace replay", "1"],
        ["Misconceptions ranked", "3"],
        ["Smart notes · 5-min", "1"],
        ["Recovery drills", "1"],
        ["Focus sprint", "—"]
      ]
    },
    {
      id: "loop", name: "Recovery Loop", sub: "the daily driver", tag: "RX-02", hot: true,
      minutes: 45, totalLabel: "45 min",
      lines: [
        ["Mind-Trace replays", "2"],
        ["Misconceptions cleared", "5"],
        ["Notes + concept map", "1"],
        ["Arena games", "3"],
        ["Focus sprint", "1"]
      ]
    },
    {
      id: "mastery", name: "Full Mastery", sub: "exam-week cover", tag: "RX-03",
      minutes: 135, totalLabel: "2 h 15 min",
      lines: [
        ["Mind-Trace replays", "4"],
        ["Misconceptions cleared", "12"],
        ["Notes + formula sheets", "3"],
        ["Arena games", "6"],
        ["Focus sprints", "2"]
      ]
    }
  ];
  const HOT_FLAG = "Most picked";

  function buildCalcs() {
    const row = $("#calcRow");
    if (!row) return;
    row.innerHTML = PLANS.map((plan, i) => `
      <article class="calc${plan.hot ? " hot" : ""}" data-plan="${plan.id}" aria-label="${plan.name} plan — ${plan.totalLabel} of study time recovered">
        ${plan.hot ? `<em class="calc-flag">${HOT_FLAG}</em>` : ""}
        <div class="calc-top">
          <div class="calc-lcd">
            <div class="lcd-plan">
              <span class="lcd-k">${plan.tag} · plan</span>
              <strong class="lcd-name">${plan.name}</strong>
            </div>
            <div class="lcd-v" aria-hidden="true"><b data-lcd>0</b><i>MIN</i></div>
          </div>
          <div class="calc-keys" aria-hidden="true"><i></i><i></i><i></i></div>
        </div>
        <div class="calc-slot" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <div class="receipt-stage">
          <div class="receipt">
            <div class="rc-head">
              <b>EDU-SCAN AI</b>
              <span>Recovery receipt</span>
              <small>${plan.tag} · ${plan.sub} · sample session</small>
            </div>
            <div class="rc-plan"><strong>${plan.name}</strong><span>free forever</span></div>
            <ul class="rc-lines">
              ${plan.lines.map((l) => `<li><span>${l[0]}</span><i></i><b>${l[1]}</b></li>`).join("")}
            </ul>
            <div class="rc-total"><span>Total recovered</span><b>${plan.totalLabel}</b></div>
            <div class="rc-foot">
              <div class="rc-bar" aria-hidden="true"></div>
              <span>No card · no server · always free</span>
            </div>
          </div>
        </div>
      </article>`).join("");
  }

  /* ---------------- Walk-in hero ---------------- */
  let topbar = null, walk = null, stage = null, scene = null, sheet = null;

  function updateWalk() {
    if (!walk || !stage || !scene || !walk.offsetParent) return;
    const vh = window.innerHeight || 800;
    const r = walk.getBoundingClientRect();
    const dist = Math.max(1, walk.offsetHeight - vh);
    const p = clamp(-r.top / dist, 0, 1);
    if (reduce()) return;

    const narrow = window.innerWidth < 768;
    const fStart = narrow ? 0.86 : 0.74;
    const fEnd = narrow ? 2.9 : 2.65;

    const sStreet = lerp(1, 1.3, smooth(seg(p, 0, 0.46)));
    const oStreet = 1 - seg(p, 0.38, 0.5);
    const sFacade = lerp(fStart, fEnd, smooth(seg(p, 0, 0.47)));
    const oFacade = 1 - seg(p, 0.43, 0.52);
    const oRoom = seg(p, 0.42, 0.5) * (1 - seg(p, 0.67, 0.76));
    const sRoom = lerp(0.42, 1.56, smooth(seg(p, 0.42, 0.78)));
    const oChair = seg(p, 0.65, 0.77);
    const sChair = lerp(0.82, 1.04, smooth(seg(p, 0.65, 1)));
    const door = smooth(seg(p, 0.17, 0.44));

    scene.style.setProperty("--s-st", sStreet.toFixed(4));
    scene.style.setProperty("--o-st", oStreet.toFixed(4));
    scene.style.setProperty("--s-fc", sFacade.toFixed(4));
    scene.style.setProperty("--o-fc", oFacade.toFixed(4));
    scene.style.setProperty("--s-rm", sRoom.toFixed(4));
    scene.style.setProperty("--o-rm", oRoom.toFixed(4));
    scene.style.setProperty("--s-ch", sChair.toFixed(4));
    scene.style.setProperty("--o-ch", oChair.toFixed(4));
    scene.style.setProperty("--door", door.toFixed(4));
    scene.style.setProperty("--p", p.toFixed(4));

    const phase = p < 0.16 ? "street" : p < 0.44 ? "door" : p < 0.74 ? "room" : "chair";
    scene.dataset.phase = phase;
    stage.classList.toggle("is-moving", p > 0.055);
    stage.classList.toggle("is-chair", p > 0.8);
    const fill = $("#walkMeterFill");
    if (fill) fill.style.transform = `scaleX(${p.toFixed(4)})`;
  }

  /* ---------------- Receipts ---------------- */
  let lcdCache = [];
  function updatePrices() {
    const sec = $("#sec-prices");
    if (!sec || !sec.offsetParent) return;
    const calcs = $$(".calc", sec);
    if (!calcs.length) return;
    const pin = desktopPin() && !reduce();
    sec.classList.toggle("is-pinned", pin);
    let progress = 0;
    if (pin) {
      const vh = window.innerHeight || 800;
      const total = Math.max(1, sec.offsetHeight - vh);
      progress = clamp(sec.getBoundingClientRect().top * -1 / total, 0, 1);
    }
    sec.style.setProperty("--prices-p", progress.toFixed(4));
    let printing = false;
    calcs.forEach((calc, i) => {
      let t;
      if (!pin) t = 1;
      else {
        const start = 0.06 + i * 0.22;
        t = smooth(seg(progress, start, start + 0.34));
      }
      calc.style.setProperty("--print", t.toFixed(4));
      const done = t > 0.997;
      calc.classList.toggle("done", done);
      calc.classList.toggle("printing", t > 0.002 && !done);
      if (t > 0.002 && !done) printing = true;
      const lcd = calc.querySelector("[data-lcd]");
      if (lcd) {
        const val = String(Math.round(PLANS[i].minutes * t));
        if (lcdCache[i] !== val) { lcd.textContent = val; lcdCache[i] = val; }
      }
    });
    sec.classList.toggle("is-printing", printing);
  }

  /* ---------------- Top bar + home chrome ---------------- */
  function homeActive() {
    const home = $("#view-home");
    return !!(home && home.classList.contains("active"));
  }
  function syncHome() {
    const on = homeActive();
    document.body.classList.toggle("home-on", on);
    updateTopbar();
    refresh();
  }
  function updateTopbar() {
    if (!topbar || !sheet) return;
    const on = homeActive();
    if (!on || menuOpen) { topbar.classList.remove("on-sheet"); return; }
    const line = topbar.getBoundingClientRect().bottom * 0.5;
    topbar.classList.toggle("on-sheet", sheet.getBoundingClientRect().top <= line);
  }

  /* ---------------- Scroll scheduler ---------------- */
  let rafPending = false;
  function frame() {
    rafPending = false;
    if (!homeActive()) return;
    updateWalk();
    updatePrices();
    updateTopbar();
  }
  function refresh() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(frame);
  }

  /* ---------------- Static [data-reveal] elements on Home ----------------
     motion.js only observes the widgets it injects itself, so the hand-written
     data-reveal items in the sheet (story copy, step cards, media) are handled here. */
  let revealIO = null;
  function bindReveals() {
    const items = $$("#view-home .sheet [data-reveal]");
    if (!items.length) return;
    if (reduce() || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("in-view"));
      return;
    }
    if (revealIO) revealIO.disconnect();
    revealIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const el = entry.target;
        const r = entry.boundingClientRect;
        if (entry.isIntersecting) el.classList.add("in-view");
        else if (r.top > window.innerHeight * 0.98 || r.bottom < 20) el.classList.remove("in-view");
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
    items.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.95 && r.bottom > 0) el.classList.add("in-view");
      revealIO.observe(el);
    });
  }

  /* ---------------- Service cards reveal ---------------- */
  let svcIO = null;
  function bindServices() {
    const cards = $$("#featureGrid .svc");
    if (!cards.length) return;
    if (svcIO) svcIO.disconnect();
    if (reduce() || !("IntersectionObserver" in window)) {
      cards.forEach((el) => el.classList.add("rise"));
      return;
    }
    svcIO = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("rise");
          svcIO.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    cards.forEach((el, i) => {
      el.style.setProperty("--d", `${(i % 4) * 70}ms`);
      const r = el.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.96 && r.bottom > 0) el.classList.add("rise");
      else svcIO.observe(el);
    });
  }

  /* ---------------- Menu overlay ---------------- */
  let menuOpen = false;
  function setMenu(open) {
    const overlay = $("#menuOverlay"), btn = $("#menuBtn");
    if (!overlay || !btn) return;
    menuOpen = !!open;
    overlay.classList.toggle("open", menuOpen);
    overlay.setAttribute("aria-hidden", menuOpen ? "false" : "true");
    btn.setAttribute("aria-expanded", menuOpen ? "true" : "false");
    btn.setAttribute("aria-label", menuOpen ? "Close menu" : "Open menu");
    document.body.classList.toggle("menu-open", menuOpen);
    document.documentElement.style.overflow = menuOpen ? "hidden" : "";
    if (menuOpen) {
      topbar && topbar.classList.remove("on-sheet");
      const first = overlay.querySelector(".menu-link");
      setTimeout(() => { if (menuOpen && first) first.focus({ preventScroll: true }); }, 220);
    } else {
      updateTopbar();
      btn.focus({ preventScroll: true });
    }
  }
  function targetTop(el, id) {
    const bar = (topbar && homeActive()) ? topbar.offsetHeight : 64;
    let target = window.scrollY + el.getBoundingClientRect().top - bar - 6;
    if (id === "sec-prices" && desktopPin() && !reduce()) {
      target += Math.max(0, el.offsetHeight - (window.innerHeight || 800)) * 0.985;
    }
    return Math.max(0, target);
  }
  function scrollToSection(id) {
    const el = document.getElementById(id);
    if (!el) return;
    const go = () => {
      const target = targetTop(el, id);
      window.scrollTo({ top: target, behavior: reduce() ? "auto" : "smooth" });
    };
    if (!homeActive() && EDU.nav) {
      EDU.nav("home");
      setTimeout(go, reduce() ? 40 : 260);
    } else go();
  }
  function bindMenu() {
    const btn = $("#menuBtn"), overlay = $("#menuOverlay");
    if (!btn || !overlay) return;
    btn.addEventListener("click", () => setMenu(!menuOpen));
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) setMenu(false);
    });
    $$("[data-menu-goto]", overlay).forEach((b) => {
      b.addEventListener("click", () => {
        const id = b.dataset.menuGoto;
        setMenu(false);
        setTimeout(() => scrollToSection(id), reduce() ? 0 : 170);
      });
    });
    $$("[data-menu-view]", overlay).forEach((b) => {
      b.addEventListener("click", () => {
        const view = b.dataset.menuView;
        setMenu(false);
        if (EDU.nav) EDU.nav(view);
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && menuOpen) { e.preventDefault(); setMenu(false); }
    });
  }

  /* ---------------- Keyboard access for service cards ---------------- */
  function bindCards() {
    const grid = $("#featureGrid");
    if (!grid) return;
    grid.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const card = e.target.closest(".svc");
      if (!card) return;
      e.preventDefault();
      card.click();
    });
  }

  /* ---------------- Init ---------------- */
  function init() {
    topbar = $(".topbar");
    walk = $("#walk");
    stage = $("#walkStage");
    scene = $("#walkScene");
    sheet = $("#sheet");
    buildCalcs();
    bindMenu();
    bindCards();
    bindReveals();
    bindServices();
    const home = $("#view-home");
    if (home && "MutationObserver" in window) {
      new MutationObserver(syncHome).observe(home, { attributes: true, attributeFilter: ["class"] });
    }
    window.addEventListener("scroll", refresh, { passive: true });
    window.addEventListener("resize", () => { refresh(); updateTopbar(); }, { passive: true });
    window.addEventListener("load", refresh);
    // Switching reduced-motion or crossing the pin breakpoint at runtime re-syncs the pins.
    if (window.matchMedia) {
      ["(prefers-reduced-motion: reduce)", "(min-width: 1024px)"].forEach((q) => {
        const mq = window.matchMedia(q);
        const onChange = () => { refresh(); updateTopbar(); };
        if (mq.addEventListener) mq.addEventListener("change", onChange);
        else if (mq.addListener) mq.addListener(onChange);
      });
    }
    document.addEventListener("edu:nav", () => { setTimeout(syncHome, 0); setTimeout(syncHome, 190); });
    syncHome();
    // A late layout shift (fonts, dynamic panels) should not leave the hero mid-frame.
    setTimeout(refresh, 120);
    setTimeout(refresh, 600);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  EDU.Cinema = { refresh, scrollToSection, openMenu: () => setMenu(true), closeMenu: () => setMenu(false), plans: PLANS };
})();
