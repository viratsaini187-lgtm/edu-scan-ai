/* EDU-SCAN AI — Notes Hub.
   Generates tiered notes (quick / one-page / deep-dive), a formula sheet,
   flip flashcards, an interactive concept map and a "misconceptions this prevents" panel.
   Uses EDU.Motion.animateSwap so tier switches & node clicks glide smoothly. */
window.EDU = window.EDU || {};

EDU.generateNotes = function (subj, topic) {
  const key = subj + "::" + topic;
  const n = EDU.NOTES[key];
  if (!n) {
    return {
      found:false, topic,
      quick:["No authored note for this topic yet in the prototype bank.",
             "In production this text is produced live by the LLM notes engine."],
      one:[], deep:[], formulas:[], conceptNodes:[], flashcards:[], misconceptions:[]
    };
  }
  return Object.assign({ found:true, topic }, n);
};

EDU.Notes = (function () {
  let mode = "quick";
  let activeNodeIdx = 0;

  function stopSpeech(){
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }

  function render(container, subj, topic, opts) {
    stopSpeech();
    activeNodeIdx = 0;
    let data = EDU.generateNotes(subj, topic);
    if ((!opts || opts.fresh !== false) && window.EDU.Generator && data.found) {
      data = EDU.Generator.enrichNotes(data, topic);
    }
    const mis = (data.misconceptions||[]).map(c => EDU.MISCONCEPTIONS[c]).filter(Boolean);
    const nodes = data.conceptNodes || [];

    const tierHtml = (m) => `<ul>${(data[m]||[]).map(x=>`<li>${x}</li>`).join("")}</ul>`;

    const paint = () => {
      container.innerHTML = `
        <div class="card">
          <div class="notes-toolbar">
            <button class="seg ${mode==="quick"?"active":""}" data-m="quick">⚡ 5-minute</button>
            <button class="seg ${mode==="one"?"active":""}" data-m="one">📄 One-page</button>
            <button class="seg ${mode==="deep"?"active":""}" data-m="deep">📚 Deep dive</button>
            <span style="flex:1"></span>
            <button class="btn ghost small" id="btnSpeakNotes">🔊 Listen</button>
            <button class="btn ghost small" id="btnQuizTopic">🧪 Drill this</button>
            <button class="btn ghost small" id="btnPrintNotes">🖨 Print / PDF</button>
            <button class="btn ghost small" id="btnCopyNotes">⧉ Copy MD</button>
          </div>
          ${!data.found ? '<div class="warn">Prototype note bank has no entry for this topic yet — extend <code>EDU.NOTES</code>.</div>' : ""}
          <div class="note-paper" id="notePaper">
            <h3>${topic}</h3>
            <p class="hint" id="noteModeLabel">EDU-SCAN AI · auto-generated study note · mode: ${mode}</p>
            <h4>Core ideas</h4>
            <div id="noteTierBody">${tierHtml(mode)}</div>
            <h4>Formula sheet</h4>
            <div class="formula-box">${(data.formulas||[]).map(f=>`<div>▸ ${f}</div>`).join("") || "<div>—</div>"}</div>
            <h4>Interactive concept map <span class="hint">(tap a node to inspect)</span></h4>
            <div class="concept-map" id="conceptMap">
              ${buildMap(topic, nodes)}
            </div>
            <div class="concept-detail ${nodes.length?"":"hidden"}" id="conceptDetail">
              ${nodes[0] ? `<b>${nodes[0].label}:</b> ${nodes[0].detail}` : ""}
            </div>
            ${mis.length ? `<h4>Misconceptions these notes prevent</h4>
              <ul>${mis.map(m=>`<li><b>${m.name}</b> — ${m.remedy}</li>`).join("")}</ul>` : ""}
          </div>
        </div>

        <div class="card">
          <div class="card-title">Flashcards <span class="hint">tap to flip</span></div>
          <div class="flash-grid">
            ${(data.flashcards||[]).map((f,i)=>`
              <div class="flash" data-i="${i}">
                <div class="flash-in">
                  <div class="flash-face">${f.q}</div>
                  <div class="flash-face flash-back">${f.a}</div>
                </div>
              </div>`).join("") || "<p class='hint'>No flashcards for this topic.</p>"}
          </div>
        </div>`;

      // Smooth tier switch without reloading flashcards or losing scroll
      container.querySelectorAll(".seg").forEach(b=> b.onclick = ()=>{
        const nextMode = b.dataset.m;
        if (nextMode === mode) return;
        mode = nextMode;
        container.querySelectorAll(".seg").forEach(s => s.classList.toggle("active", s.dataset.m === mode));
        const lbl = container.querySelector("#noteModeLabel");
        if (lbl) lbl.textContent = `EDU-SCAN AI · auto-generated study note · mode: ${mode}`;
        const bodyEl = container.querySelector("#noteTierBody");
        if (bodyEl && window.EDU.Motion) {
          EDU.Motion.animateSwap(bodyEl, () => { bodyEl.innerHTML = tierHtml(mode); });
        } else if (bodyEl) {
          bodyEl.innerHTML = tierHtml(mode);
        }
      });

      container.querySelectorAll(".flash").forEach(f=> f.onclick = ()=> f.classList.toggle("flipped"));

      container.querySelectorAll(".concept-node-btn").forEach(btn=>{
        btn.onclick = ()=>{
          activeNodeIdx = parseInt(btn.dataset.idx, 10);
          container.querySelectorAll(".concept-node-btn").forEach(x=>x.classList.toggle("active", parseInt(x.dataset.idx,10)===activeNodeIdx));
          const det = container.querySelector("#conceptDetail");
          if (det && nodes[activeNodeIdx]) {
            const fill = () => { det.innerHTML = `<b>${nodes[activeNodeIdx].label}:</b> ${nodes[activeNodeIdx].detail}`; };
            if (window.EDU.Motion) EDU.Motion.animateSwap(det, fill);
            else fill();
          }
        };
      });

      const speakBtn = container.querySelector("#btnSpeakNotes");
      if (speakBtn) {
        speakBtn.onclick = ()=>{
          if (!("speechSynthesis" in window)) return window.EDU.toast("Voice synthesis not supported in this browser");
          if (window.speechSynthesis.speaking) {
            stopSpeech();
            speakBtn.textContent = "🔊 Listen";
            return;
          }
          const items = (data[mode] || data.quick || []).map(strip).join(". ");
          const utter = new SpeechSynthesisUtterance(`${topic}. ${items}`);
          utter.rate = 1.02;
          utter.onend = ()=>{ speakBtn.textContent = "🔊 Listen"; };
          speakBtn.textContent = "⏹ Stop audio";
          window.speechSynthesis.speak(utter);
        };
      }

      const quizBtn = container.querySelector("#btnQuizTopic");
      if (quizBtn) {
        quizBtn.onclick = ()=>{
          stopSpeech();
          EDU.nav("test");
          EDU.Test.start({ subj, chapter: topic, difficulty:"adaptive", count:4, exam:false, confidence:true });
        };
      }

      container.querySelector("#btnPrintNotes").onclick = ()=> window.print();
      container.querySelector("#btnCopyNotes").onclick = ()=> copyMarkdown(subj, topic, data);
    };

    if (container.innerHTML.trim() && window.EDU.Motion) {
      EDU.Motion.animateSwap(container, paint);
    } else {
      paint();
      if (window.EDU.Motion) EDU.Motion.observeNew(container);
    }
  }

  function buildMap(topic, nodes) {
    if (!nodes.length) return `<span class="node">${topic}</span>`;
    return `<span class="node root">${topic}</span>` +
      nodes.map((n,i)=>`<span class="arrow">→</span><button type="button" class="node concept-node-btn ${i===0?"active":""}" data-idx="${i}">${n.label}</button>`).join("");
  }

  function copyMarkdown(subj, topic, data) {
    const md = [`# ${topic}`, ``, `## Core ideas`, ...(data.one||[]).map(x=>"- "+strip(x)),
      ``, `## Formulas`, ...(data.formulas||[]).map(x=>"- "+strip(x)),
      ``, `## Flashcards`, ...(data.flashcards||[]).map(f=>`- ${strip(f.q)} → ${strip(f.a)}`)].join("\n");
    navigator.clipboard?.writeText(md).then(
      ()=> window.EDU.toast("Notes copied as Markdown ⧉"),
      ()=> window.EDU.toast("Copy blocked by browser — use Print instead")
    );
  }
  function strip(s){ return String(s).replace(/<[^>]+>/g,""); }

  return { render };
})();
