/* EDU-SCAN AI — Motion & Choreography Engine v3.
   Starfield canvas parallax, scroll-driven hero, sticky-pipeline step tracking,
   chapter rail, directional reveals, count-ups, magnetic hover, click ripples,
   XP fly-ins, view transitions and confetti. Zero dependencies, reduced-motion aware. */
window.EDU = window.EDU || {};

EDU.Motion = (function () {
  const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let rafPending = false;
  let lastY = window.scrollY || 0;
  let observer = null;
  let viewToken = 0;
  let activeView = "home";
  let railBuilt = false;
  let heroEl = null, storyEl = null, railEl = null;

  /* ---------- 1. Floating STEM glyphs layer ---------- */
  function mountGlyphs() {
    if (document.querySelector(".float-glyphs")) return;
    const layer = document.createElement("div");
    layer.className = "float-glyphs";
    layer.setAttribute("aria-hidden", "true");
    const glyphs = [
      { t: "F = ma", x: 6, y: 14, d: 0.16, r: -8 },
      { t: "∑", x: 90, y: 16, d: -0.20, r: 12 },
      { t: "v²/r", x: 10, y: 44, d: 0.24, r: 6 },
      { t: "pH", x: 86, y: 50, d: -0.14, r: -10 },
      { t: "½mv²", x: 5, y: 74, d: 0.18, r: 9 },
      { t: "n = m/M", x: 89, y: 79, d: -0.22, r: -6 },
      { t: "π", x: 48, y: 20, d: 0.12, r: 14 },
      { t: "ΔE", x: 55, y: 72, d: -0.16, r: -12 },
      { t: "∫", x: 28, y: 88, d: 0.20, r: 4 },
      { t: "λ", x: 72, y: 32, d: -0.18, r: -4 }
    ];
    layer.innerHTML = glyphs.map(g =>
      `<span class="f-glyph" data-depth="${g.d}" data-rot="${g.r}" style="left:${g.x}%;top:${g.y}%">${g.t}</span>`
    ).join("");
    document.body.prepend(layer);
  }

  /* ---------- 2. Starfield canvas (3 depth layers + pointer drift) ---------- */
  let stars = [], starCtx = null, starW = 0, starH = 0, starRun = false;
  let pointerX = 0, pointerY = 0, starScroll = 0;

  function initStars() {
    const canvas = document.getElementById("starfield");
    if (!canvas || !canvas.getContext) return;
    starCtx = canvas.getContext("2d");
    resizeStars();
    if (!reduced()) {
      starRun = true;
      requestAnimationFrame(starLoop);
    } else {
      drawStars(0);
    }
    window.addEventListener("resize", () => { resizeStars(); requestTick(); }, { passive: true });
    window.addEventListener("pointermove", (e) => {
      pointerX = (e.clientX / (window.innerWidth || 1) - 0.5) * 2;
      pointerY = (e.clientY / (window.innerHeight || 1) - 0.5) * 2;
    }, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) starRun = false;
      else if (!reduced() && !starRun) { starRun = true; requestAnimationFrame(starLoop); }
    });
  }
  function resizeStars() {
    const canvas = document.getElementById("starfield");
    if (!canvas || !starCtx) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    starW = window.innerWidth; starH = window.innerHeight;
    canvas.width = Math.round(starW * dpr); canvas.height = Math.round(starH * dpr);
    starCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = clamp(Math.round(starW * starH / 8500), 50, 170);
    stars = Array.from({ length: count }, () => ({
      x: Math.random() * starW,
      y: Math.random() * (starH * 1.7),
      r: Math.random() * 1.5 + 0.35,
      depth: 0.2 + Math.random() * 0.8,
      tw: Math.random() * Math.PI * 2,
      accent: Math.random() < 0.3,
      speed: 0.5 + Math.random() * 1.1
    }));
  }
  function drawStars(now) {
    if (!starCtx) return;
    starCtx.clearRect(0, 0, starW, starH);
    const span = starH * 1.7;
    const css = getComputedStyle(document.documentElement);
    const a1 = (css.getPropertyValue("--a1") || "#8B7CFF").trim();
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const y = ((s.y - starScroll * s.depth * 0.34) % span + span) % span - starH * 0.3;
      const x = s.x + pointerX * 16 * s.depth;
      const yy = y + pointerY * 10 * s.depth;
      const tw = 0.55 + 0.45 * Math.sin(now * 0.0012 * s.speed + s.tw);
      const alpha = (0.16 + 0.62 * s.depth) * tw;
      starCtx.beginPath();
      starCtx.arc(x, yy, s.r * (0.75 + s.depth * 0.45), 0, Math.PI * 2);
      starCtx.fillStyle = s.accent ? hexA(a1, alpha) : `rgba(200,215,255,${alpha.toFixed(3)})`;
      starCtx.fill();
      if (s.depth > 0.82) {
        starCtx.fillStyle = s.accent ? hexA(a1, alpha * 0.18) : `rgba(200,215,255,${(alpha * 0.18).toFixed(3)})`;
        starCtx.beginPath();
        starCtx.arc(x, yy, s.r * 3.4, 0, Math.PI * 2);
        starCtx.fill();
      }
    }
  }
  function hexA(hex, a) {
    const h = hex.replace("#", "");
    if (h.length !== 6) return `rgba(140,150,255,${a})`;
    const n = parseInt(h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`;
  }
  function starLoop(now) {
    if (starRun) {
      if (!document.hidden) drawStars(now);
      requestAnimationFrame(starLoop);
    }
  }

  /* ---------- 3. Sliding Nav Pill ---------- */
  function glideNav(tabEl) {
    const track = document.getElementById("tabs");
    const pill = document.getElementById("navGlide");
    if (!track || !pill) return;
    const target = tabEl || track.querySelector(".tab.active");
    if (!target) return;
    pill.style.width = target.offsetWidth + "px";
    pill.style.height = target.offsetHeight + "px";
    pill.style.transform = `translate3d(${target.offsetLeft}px, ${target.offsetTop}px, 0)`;
    pill.style.opacity = "1";
    // phones scroll the tab strip horizontally — keep the active tab in view when navigation happens from elsewhere
    if (track.scrollWidth > track.clientWidth + 2 && track.scrollTo) {
      const l = target.offsetLeft, r = l + target.offsetWidth, sl = track.scrollLeft, cw = track.clientWidth;
      if (l < sl + 4 || r > sl + cw - 4) track.scrollTo({ left: Math.max(0, l - (cw - target.offsetWidth) / 2), behavior: reduced() ? "auto" : "smooth" });
    }
  }

  /* ---------- 4. Animated View Transition ---------- */
  function switchView(viewId, onReady) {
    const next = document.getElementById("view-" + viewId);
    if (!next) return;
    const current = document.querySelector(".view.active");
    const token = ++viewToken;
    activeView = viewId;

    if (current === next) {
      window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
      if (onReady) onReady();
      requestTick();
      return;
    }

    const activateNext = () => {
      if (token !== viewToken) return;
      document.querySelectorAll(".view").forEach(v => {
        if (v !== next) v.classList.remove("active", "leaving", "entering");
      });
      next.classList.add("active");
      if (!reduced()) {
        next.classList.add("entering");
        void next.offsetWidth;
        requestAnimationFrame(() => next.classList.remove("entering"));
      }
      window.scrollTo({ top: 0, behavior: "auto" });
      if (railEl) railEl.classList.toggle("show", viewId === "home");
      if (onReady) onReady();
      setTimeout(() => { observeNew(next); requestTick(); }, 40);
    };

    if (current && !reduced()) {
      current.classList.add("leaving");
      setTimeout(() => {
        current.classList.remove("active", "leaving");
        activateNext();
      }, 160);
    } else {
      if (current) current.classList.remove("active", "leaving");
      activateNext();
    }
  }

  /* ---------- 5. Smooth Panel Show / Hide & Content Morph ---------- */
  function revealPanel(el) {
    if (!el) return;
    el.classList.remove("hidden", "panel-exit");
    if (!reduced()) {
      el.classList.add("panel-enter");
      void el.offsetWidth;
      requestAnimationFrame(() => el.classList.remove("panel-enter"));
    }
    setTimeout(() => observeNew(el), 40);
  }
  function hidePanel(el, cb) {
    if (!el || el.classList.contains("hidden")) { if (cb) cb(); return; }
    if (reduced()) { el.classList.add("hidden"); if (cb) cb(); return; }
    el.classList.add("panel-exit");
    setTimeout(() => { el.classList.add("hidden"); el.classList.remove("panel-exit"); if (cb) cb(); }, 190);
  }
  function animateSwap(el, renderFn) {
    if (!el) return;
    if (reduced()) { renderFn(); return; }
    el.classList.add("morph-out");
    setTimeout(() => {
      renderFn();
      el.classList.remove("morph-out");
      el.classList.add("morph-in");
      void el.offsetWidth;
      requestAnimationFrame(() => el.classList.remove("morph-in"));
      observeNew(el);
    }, 100);
  }

  /* ---------- 6. Pointer Click Ripple ---------- */
  function bindRipples() {
    document.addEventListener("pointerdown", (e) => {
      if (reduced()) return;
      const target = e.target.closest(
        ".btn, .tab, .opt, .feat, .game-card, .demo-chip, .qchip, .seg, .concept-node-btn, .heat-cell, .sol-step, .match-item, .dock-btn, .icon-btn, .fab-ai, .pipe-step, .story-step, .ach, .mission, .pal-item, .rail-dot"
      );
      if (!target || target.disabled) return;
      const rect = target.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const size = Math.max(rect.width, rect.height) * 1.45;
      const x = (e.clientX ? e.clientX - rect.left : rect.width / 2) - size / 2;
      const y = (e.clientY ? e.clientY - rect.top : rect.height / 2) - size / 2;
      const rip = document.createElement("span");
      rip.className = "click-ripple";
      rip.style.width = rip.style.height = size + "px";
      rip.style.left = x + "px";
      rip.style.top = y + "px";
      if (getComputedStyle(target).position === "static") target.style.position = "relative";
      target.classList.add("ripple-host");
      target.appendChild(rip);
      setTimeout(() => rip.remove(), 560);
    }, { passive: true });
  }

  /* ---------- 7. XP Pop + Fly-to-pill ---------- */
  function popXP(anchor, label = "+3 XP") {
    const pill = document.getElementById("xpPill");
    if (pill) {
      pill.classList.remove("bump");
      void pill.offsetWidth;
      pill.classList.add("bump");
    }
    if (reduced() || !anchor) return;
    const r = anchor.getBoundingClientRect();
    const pop = document.createElement("span");
    pop.className = "xp-fly";
    pop.textContent = label;
    const startX = r.left + r.width / 2, startY = r.top;
    let dx = 0, dy = -44;
    if (pill) {
      const pr = pill.getBoundingClientRect();
      dx = (pr.left + pr.width / 2) - startX;
      dy = (pr.top + pr.height / 2) - startY;
    }
    pop.style.left = startX + "px";
    pop.style.top = startY + "px";
    pop.style.setProperty("--dx", dx.toFixed(0) + "px");
    pop.style.setProperty("--dy", dy.toFixed(0) + "px");
    document.body.appendChild(pop);
    setTimeout(() => pop.remove(), 950);
  }

  /* ---------- 8. Chapter rail (Home scroll-spy) ---------- */
  function buildRail() {
    railEl = document.getElementById("chapterRail");
    if (!railEl) return;
    const sections = Array.from(document.querySelectorAll("#view-home [data-chapter]"));
    railEl.innerHTML = sections.map((s, i) => `
      <button type="button" class="rail-dot" data-sec="${s.id || "sec" + i}" aria-label="Jump to ${s.dataset.chapter}">
        <span class="rail-label">${s.dataset.chapter}</span><span class="rail-pip"></span>
      </button>`).join("");
    railEl.querySelectorAll(".rail-dot").forEach(btn => {
      btn.onclick = () => {
        const sec = document.getElementById(btn.dataset.sec);
        if (sec) scrollToEl(sec);
      };
    });
    railBuilt = true;
  }

  // Document Y of an element via the offsetParent chain. Unlike getBoundingClientRect it ignores
  // in-flight CSS transforms (panel-enter / panel-exit / reveal), so a scroll started while a panel
  // is still animating in doesn't land short and tuck the target under the topbar.
  function docTop(el) {
    let y = 0, n = el;
    while (n && n !== document.body && n !== document.documentElement) { y += n.offsetTop || 0; n = n.offsetParent; }
    return y;
  }

  function scrollToEl(el) {
    if (!el) return;
    const topbar = document.querySelector(".topbar");
    const off = (topbar ? topbar.offsetHeight : 64) + 14;
    const y = docTop(el) - off;
    window.scrollTo({ top: Math.max(0, y), behavior: reduced() ? "auto" : "smooth" });
  }

  /* ---------- 9. Scroll frame: progress, parallax, hero, pipeline, rail ---------- */
  function onScrollFrame() {
    rafPending = false;
    const y = window.scrollY || window.pageYOffset || 0;
    const doc = document.documentElement;
    const vh = window.innerHeight || 800;
    const maxScroll = Math.max(1, doc.scrollHeight - vh);
    const pct = clamp((y / maxScroll) * 100, 0, 100);
    const dir = y >= lastY ? "down" : "up";
    lastY = y;
    starScroll = y;

    const bar = document.getElementById("scrollProgress");
    if (bar) bar.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;

    const topbar = document.querySelector(".topbar");
    if (topbar) {
      topbar.classList.toggle("scrolled", y > 18);
      topbar.setAttribute("data-dir", dir);
    }

    const dock = document.getElementById("scrollDock");
    if (dock) {
      dock.classList.toggle("visible", y > 160);
      const pctEl = dock.querySelector(".dock-pct");
      if (pctEl) pctEl.textContent = Math.round(pct) + "%";
      const arrow = dock.querySelector(".dock-dir");
      if (arrow) arrow.textContent = dir === "up" ? "↑" : "↓";
    }

    if (reduced()) return;

    /* aurora orbs + grid drift */
    const orbs = document.querySelectorAll(".aurora .orb");
    const speeds = [0.09, -0.11, 0.07, -0.14];
    orbs.forEach((orb, idx) => {
      const sp = speeds[idx % speeds.length];
      orb.style.setProperty("--sy", `${(y * sp).toFixed(1)}px`);
      orb.style.setProperty("--sx", `${(Math.sin(y * 0.002 + idx) * 18).toFixed(1)}px`);
    });
    const grid = document.querySelector(".aurora .grid-tex");
    if (grid) grid.style.backgroundPosition = `0px ${(-y * 0.12).toFixed(1)}px`;
    const plane = document.querySelector(".aurora .grid-plane");
    if (plane) plane.style.setProperty("--gy", `${((y * 0.35) % 84).toFixed(1)}px`);

    /* floating formulas */
    document.querySelectorAll(".f-glyph").forEach(el => {
      const d = parseFloat(el.dataset.depth || "0.15");
      const baseRot = parseFloat(el.dataset.rot || "0");
      const ty = y * d;
      const rot = baseRot + Math.sin(y * 0.004 + d * 10) * 6;
      el.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg)`;
    });

    if (activeView !== "home") return;

    /* hero scroll-out choreography */
    if (!heroEl) heroEl = document.querySelector("#view-home .hero");
    if (heroEl) {
      const r = heroEl.getBoundingClientRect();
      const p = clamp(-r.top / (r.height * 0.92 + 1), 0, 1);
      heroEl.style.setProperty("--hero-p", p.toFixed(3));
    }

    /* generic scroll-float elements */
    document.querySelectorAll(".view.active [data-scroll-float]").forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -80 || r.top > vh + 80) return;
      const center = r.top + r.height / 2;
      const norm = clamp((center - vh / 2) / vh, -1, 1);
      const amp = parseFloat(el.dataset.scrollFloat || "14");
      el.style.setProperty("--scroll-y", `${(norm * amp).toFixed(1)}px`);
    });

    /* sticky pipeline step tracking */
    if (!storyEl) storyEl = document.querySelector("#view-home .story-pipeline");
    const steps = storyEl ? Array.from(storyEl.querySelectorAll(".story-step")) : [];
    if (storyEl && steps.length) {
      const sr = storyEl.getBoundingClientRect();
      if (sr.bottom > -60 && sr.top < vh + 60) {
        let activeIdx = 0, minDist = Infinity;
        steps.forEach((s, i) => {
          const r = s.getBoundingClientRect();
          const dist = Math.abs((r.top + r.height / 2) - vh * 0.52);
          if (dist < minDist) { minDist = dist; activeIdx = i; }
        });
        steps.forEach((s, i) => {
          s.classList.toggle("active", i === activeIdx);
          s.classList.toggle("done", i < activeIdx);
        });
      }
    }

    /* hero HUD ring slow rotation */
    const ring = document.querySelector("#heroHud");
    if (ring) ring.style.setProperty("--ring-rot", `${(y * 0.07 + Math.sin(y * 0.0015) * 6).toFixed(1)}deg`);

    /* chapter rail active state */
    if (railBuilt && railEl) {
      const secs = Array.from(document.querySelectorAll("#view-home [data-chapter]"));
      let activeId = secs[0] ? secs[0].id : null;
      const marker = vh * 0.38;
      secs.forEach(s => { if (s.getBoundingClientRect().top <= marker) activeId = s.id; });
      railEl.querySelectorAll(".rail-dot").forEach(d => d.classList.toggle("active", d.dataset.sec === activeId));
    }
  }

  function requestTick() {
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(onScrollFrame);
    }
  }

  /* ---------- 10. Bi-directional IntersectionObserver reveal + count-up ---------- */
  function setupObserver() {
    if (observer) observer.disconnect();
    if (reduced() || !("IntersectionObserver" in window)) {
      document.querySelectorAll("[data-reveal]").forEach(el => el.classList.add("in-view"));
      return;
    }
    observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        const el = entry.target;
        if (entry.isIntersecting) {
          el.classList.add("in-view");
          if (el.dataset.count !== undefined && !el.dataset.counted) {
            el.dataset.counted = "1";
            countUp(el, el.dataset.count, el.dataset.suffix || "", el.dataset.prefix || "");
          }
        } else if (entry.boundingClientRect.top > window.innerHeight * 0.98 || entry.boundingClientRect.bottom < 20) {
          el.classList.remove("in-view");
        }
      });
    }, { threshold: 0.08, rootMargin: "0px 0px -24px 0px" });
    observeNew();
  }

  function revealDirFor(el) {
    if (el.dataset.revealDir) return el.dataset.revealDir;
    if (el.classList.contains("story-step")) return "right";
    if (el.classList.contains("feat") || el.classList.contains("game-card") || el.classList.contains("ach") || el.classList.contains("mission")) return "zoom";
    if (el.classList.contains("hero-demo")) return "right";
    const parent = el.parentElement;
    if (parent && parent.classList.contains("two-col")) {
      const idx = Array.from(parent.children).indexOf(el);
      return idx % 2 === 0 ? "left" : "right";
    }
    return "up";
  }

  function observeNew(root = document) {
    const targets = root.querySelectorAll(
      ".view.active .card, .view.active .feat, .view.active .step, .view.active .game-card, .view.active .kpi, .view.active .heat-cell, .view.active .plan-item, .view.active .pipe-step, .view.active .story-step, .view.active .ach, .view.active .mission, .view.active .ai-deck, .view.active .cta-band, .view.active .stat-tile"
    );
    targets.forEach((el, i) => {
      if (el.closest(".ai-deck") && !el.classList.contains("ai-deck") && !el.closest(".story-step")) {
        // avoid double-revealing widgets nested inside an already revealed deck
      }
      el.setAttribute("data-reveal", "");
      if (!el.dataset.revealDir) el.setAttribute("data-reveal-dir", revealDirFor(el));
      el.style.setProperty("--reveal-delay", `${Math.min(i % 6, 5) * 55}ms`);
      if (reduced() || !observer) {
        el.classList.add("in-view");
        if (el.dataset.count !== undefined && !el.dataset.counted) {
          el.dataset.counted = "1";
          countUp(el, el.dataset.count, el.dataset.suffix || "", el.dataset.prefix || "");
        }
      } else {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.95 && rect.bottom > 0) el.classList.add("in-view");
        observer.observe(el);
      }
    });
    requestTick();
  }

  /* ---------- 11. Interactive 3D Pointer Tilt + Glow ---------- */
  function bindTilt(selector = ".hero-demo, .feat, .game-card, .kpi, .story-step, .stat-tile") {
    if (reduced()) return;
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest(selector);
      if (!card) return;
      const r = card.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const rx = (0.5 - py) * 6;
      const ry = (px - 0.5) * 6;
      card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      card.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      card.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
      card.classList.add("tilting");
    }, { passive: true });

    document.addEventListener("pointerout", (e) => {
      const card = e.target.closest(selector);
      if (!card) return;
      if (e.relatedTarget && card.contains(e.relatedTarget)) return;
      card.classList.remove("tilting");
      card.style.removeProperty("--rx");
      card.style.removeProperty("--ry");
    }, { passive: true });
  }

  /* ---------- 12. Magnetic hover for primary CTAs ---------- */
  function bindMagnetic() {
    if (reduced()) return;
    document.addEventListener("pointermove", (e) => {
      const el = e.target.closest(".btn.primary, .fab-ai, .cmd-trigger");
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const dx = ((e.clientX - (r.left + r.width / 2)) / r.width) * 10;
      const dy = ((e.clientY - (r.top + r.height / 2)) / r.height) * 8;
      el.style.setProperty("--mag-x", dx.toFixed(1) + "px");
      el.style.setProperty("--mag-y", dy.toFixed(1) + "px");
      el.classList.add("magnet");
    }, { passive: true });
    document.addEventListener("pointerout", (e) => {
      const el = e.target.closest(".btn.primary, .fab-ai, .cmd-trigger");
      if (!el) return;
      if (e.relatedTarget && el.contains(e.relatedTarget)) return;
      el.classList.remove("magnet");
      el.style.removeProperty("--mag-x");
      el.style.removeProperty("--mag-y");
    }, { passive: true });
  }

  /* ---------- 13. Count-up + Typewriter + Confetti ---------- */
  function countUp(el, target, suffix = "", prefix = "", dur = 780) {
    if (!el || reduced()) { if (el) el.textContent = prefix + target + suffix; return; }
    const start = performance.now();
    const num = parseFloat(target);
    if (isNaN(num)) { el.textContent = prefix + target + suffix; return; }
    function step(now) {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = prefix + Math.round(num * eased) + suffix;
      if (t < 1 && el.isConnected) requestAnimationFrame(step);
      else el.textContent = prefix + target + suffix;
    }
    requestAnimationFrame(step);
  }

  function typeText(el, text, speed = 16) {
    if (!el) return;
    if (reduced() || !text) { el.textContent = text || ""; return; }
    const token = (el._typeToken || 0) + 1;
    el._typeToken = token;
    el.textContent = "";
    let i = 0;
    const tick = () => {
      if (el._typeToken !== token) return;
      el.textContent = text.slice(0, ++i);
      if (i < text.length) setTimeout(tick, speed);
    };
    tick();
  }

  function confetti(count = 46) {
    if (reduced()) return;
    let wrap = document.getElementById("confettiLayer");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "confettiLayer";
      wrap.className = "confetti-layer";
      wrap.setAttribute("aria-hidden", "true");
      document.body.appendChild(wrap);
    }
    const css = getComputedStyle(document.documentElement);
    const a1 = (css.getPropertyValue("--a1") || "#8B5CF6").trim();
    const a2 = (css.getPropertyValue("--a2") || "#22D3EE").trim();
    const colors = [a1, a2, "#F472B6", "#34D399", "#FBBF24", "#38BDF8"];
    for (let i = 0; i < count; i++) {
      const p = document.createElement("span");
      p.className = "confetti-p";
      const left = 15 + Math.random() * 70;
      const dx = (Math.random() - 0.5) * 260;
      const rot = (Math.random() - 0.5) * 720;
      const dur = 1100 + Math.random() * 900;
      p.style.left = left + "vw";
      p.style.background = colors[i % colors.length];
      p.style.setProperty("--dx", dx.toFixed(0) + "px");
      p.style.setProperty("--rot", rot.toFixed(0) + "deg");
      p.style.animationDuration = dur + "ms";
      p.style.animationDelay = (Math.random() * 160).toFixed(0) + "ms";
      wrap.appendChild(p);
      setTimeout(() => p.remove(), dur + 300);
    }
  }

  function init() {
    mountGlyphs();
    setupObserver();
    bindTilt();
    bindRipples();
    bindMagnetic();
    initStars();
    buildRail();
    glideNav();
    if (railEl) railEl.classList.toggle("show", activeView === "home");
    window.addEventListener("scroll", requestTick, { passive: true });
    window.addEventListener("resize", () => { requestTick(); glideNav(); }, { passive: true });
    const topBtn = document.getElementById("dockTop");
    if (topBtn) topBtn.onclick = () => window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
    const fab = document.getElementById("fabAI");
    if (fab) {
      fab.addEventListener("pointerenter", () => {
        if (!railEl || !railEl.classList.contains("show")) return;
      });
    }
    requestTick();
  }

  return {
    init, glideNav, switchView, revealPanel, hidePanel, animateSwap,
    observeNew, refresh: requestTick, requestTick, countUp, typeText, confetti, popXP,
    scrollToEl, reduced
  };
})();
