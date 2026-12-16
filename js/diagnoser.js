/* EDU-SCAN AI — diagnosis engine.
   Deterministic, offline, evidence-based. Returns RANKED POSSIBILITIES with a
   confidence value, the evidence, at least one alternative explanation, and a
   mandatory disclaimer. Drop-in replacement point for an LLM: keep the shape. */
window.EDU = window.EDU || {};

EDU.util = {
  norm(v){
    if (v === null || v === undefined) return "";
    let s = String(v).trim().toLowerCase()
      .replace(/\u2212/g, "-")                    // normalise unicode minus to ASCII '-'
      .replace(/\s+/g, "")
      .replace(/(m\/s²|m\/s2|m\/s\^2|g\/mol|mol|j|n|m)$/i, "");
    // unify simple fractions like 24/36
    if (/^-?\d+(\.\d+)?\/-?\d+(\.\d+)?$/.test(s)) {
      const [a,b] = s.split("/").map(Number);
      if (b) return String(EDU.util.round(a/b, 6));
    }
    return s;
  },
  numeric(v){
    const cleaned = String(v ?? "").replace(/\u2212/g, "-").replace(/[^0-9.\-]/g,"");
    const n = parseFloat(cleaned);
    return isNaN(n) ? null : n;
  },
  round(n, d=3){ const p = Math.pow(10,d); return Math.round(n*p)/p; },
  matches(given, expected){
    const g = EDU.util.norm(given);
    const e = EDU.util.norm(expected);
    if (!g || !e) return false;
    if (g === e) return true;
    const gn = EDU.util.numeric(g), en = EDU.util.numeric(e);
    // Only match numerically if the strings are purely numeric expressions (avoid matching text options)
    if (gn !== null && en !== null && /^-?\d+(\.\d+)?$/.test(g) && /^-?\d+(\.\d+)?$/.test(e)) {
      return Math.abs(gn - en) < 1e-4;
    }
    return false;
  }
};

EDU.diagnose = function (question, studentAnswer) {
  const stuRaw = EDU.util.norm(studentAnswer);
  const correctRaw = EDU.util.norm(question.answer);
  const isCorrect = EDU.util.matches(studentAnswer, question.answer);

  if (isCorrect) {
    return {
      correct:true,
      status:"correct",
      note:"Answer is correct. Concept appears intact for this item — keep the streak going.",
      disclaimer:"This reflects a single correct item, not a confirmed mastery of the topic."
    };
  }

  const possibilities = [];
  // Normalise the distractor keys too, so units/fractions/minus signs on options still match.
  const dmap = {};
  Object.keys(question.distractors || {}).forEach(k => { dmap[EDU.util.norm(k)] = question.distractors[k]; });
  const matched = dmap[stuRaw];

  if (matched && EDU.MISCONCEPTIONS[matched]) {
    possibilities.push({
      code: matched,
      name: EDU.MISCONCEPTIONS[matched].name,
      concept: EDU.MISCONCEPTIONS[matched].concept,
      confidence: 0.72,
      evidence: `Your answer "${String(studentAnswer).trim()}" matches a classic error signature for this item, not a random guess.`
    });
  }

  // Distance-based fallback: close to correct ⇒ arithmetic slip; sign flip ⇒ sign error; 1000x off ⇒ unit slip.
  const sn = EDU.util.numeric(stuRaw), cn = EDU.util.numeric(correctRaw);
  if (sn !== null && cn !== null && /^-?\d+(\.\d+)?$/.test(stuRaw) && /^-?\d+(\.\d+)?$/.test(correctRaw)) {
    if (Math.abs(sn + cn) < 1e-6 && Math.abs(cn) > 0 && !possibilities.some(p=>p.code==="ALG_SIGN_ERROR")) {
      possibilities.push({ code:"ALG_SIGN_ERROR", name:EDU.MISCONCEPTIONS.ALG_SIGN_ERROR.name,
        concept:EDU.MISCONCEPTIONS.ALG_SIGN_ERROR.concept, confidence: possibilities.length?0.18:0.58,
        evidence:"Your value is the negative of the correct magnitude — a sign handling issue." });
    } else if (Math.abs(sn) > 0 && !possibilities.some(p=>p.code==="UNIT_CVT") && (Math.abs(sn / cn - 1000) < 0.01 || Math.abs(cn / sn - 1000) < 0.01 || Math.abs(sn / cn - 100) < 0.01 || Math.abs(cn / sn - 100) < 0.01)) {
      possibilities.push({ code:"UNIT_CVT", name:EDU.MISCONCEPTIONS.UNIT_CVT.name,
        concept:EDU.MISCONCEPTIONS.UNIT_CVT.concept, confidence: possibilities.length?0.22:0.56,
        evidence:"Your magnitude differs by a power of 100 or 1000 — classic unit conversion slip (cm/m or mL/L)." });
    } else if (Math.abs(sn - cn) <= Math.max(0.08*Math.abs(cn), 0.2) && !possibilities.some(p=>p.code==="ARITH_SLIP")) {
      possibilities.push({ code:"ARITH_SLIP", name:EDU.MISCONCEPTIONS.ARITH_SLIP.name,
        concept:EDU.MISCONCEPTIONS.ARITH_SLIP.concept, confidence: possibilities.length?0.16:0.52,
        evidence:"Your answer is very close to the correct one — likely a computation slip rather than a concept gap." });
    }
  }

  if (!possibilities.length) {
    possibilities.push({ code:"UNKNOWN", name:EDU.MISCONCEPTIONS.UNKNOWN.name,
      concept:EDU.MISCONCEPTIONS.UNKNOWN.concept, confidence:0.45,
      evidence:"This answer does not match a known error signature for the item, so the cause needs more evidence." });
  }

  // Always surface at least one alternative cause + a careless-mistake caveat.
  if (!possibilities.some(p=>p.code==="ARITH_SLIP"))
    possibilities.push({ code:"ARITH_SLIP", name:EDU.MISCONCEPTIONS.ARITH_SLIP.name,
      concept:EDU.MISCONCEPTIONS.ARITH_SLIP.concept, confidence:0.14,
      evidence:"Could simply be a rushed or careless slip — worth a quiet re-attempt." });

  if (!possibilities.some(p=>p.code==="ALG_ISO_VAR") && (question.subj==="mathematics"))
    possibilities.push({ code:"ALG_ISO_VAR", name:EDU.MISCONCEPTIONS.ALG_ISO_VAR.name,
      concept:EDU.MISCONCEPTIONS.ALG_ISO_VAR.concept, confidence:0.12,
      evidence:"Alternative reading: the systematic step of isolating the unknown may be the weak link." });

  // Guarantee at least 2 ranked possibilities so an explicit alternative reading is always shown.
  if (possibilities.length < 2) {
    const altCode = question.subj === "chemistry" ? "CHEM_MOLE_MASS"
      : (question.subj === "physics" ? "UNIT_CVT" : "ALG_SIGN_ERROR");
    const m = EDU.MISCONCEPTIONS[altCode];
    if (m && !possibilities.some(p=>p.code===altCode)) {
      possibilities.push({ code:altCode, name:m.name, concept:m.concept, confidence:0.15,
        evidence:"Secondary possibility: check formula setup, signs, and units before recalculating." });
    }
  }

  // Rank by confidence, cap the total, keep it honest.
  possibilities.sort((a,b)=>b.confidence-a.confidence);
  let total = 0;
  possibilities.forEach(p=>{ total += p.confidence; });
  if (total > 0.95){ const k = 0.95/total; possibilities.forEach(p=>p.confidence = EDU.util.round(p.confidence*k, 2)); }

  const primary = possibilities[0];

  return {
    correct:false,
    status:"incorrect",
    possibilities,
    alternative: possibilities[1] ? possibilities[1].name : "a careless or rushed mistake",
    explanation: question.explain,
    remedy: EDU.MISCONCEPTIONS[primary.code]?.remedy || "",
    trace: EDU.buildMindTrace(question, studentAnswer, primary.code),
    practice: EDU.makePractice(question, 1),
    practiceHarder: EDU.makePractice(question, 2),
    disclaimer:"This is an inferred possibility, not a confirmed explanation of the student's thinking."
  };
};

/* Build a step-by-step Cognitive Mind-Trace comparing expected reasoning vs likely mental shortcut. */
EDU.buildMindTrace = function (q, studentAnswer, code) {
  const stu = String(studentAnswer ?? "").trim();
  const ans = String(q.answer ?? "");
  const traces = {
    ALG_ISO_VAR: {
      expected: ["Separate constant terms onto one side", "Divide both sides by the variable coefficient", `Arrive at ${ans}`],
      likely:   ["Read the equation coefficients", "Stopped before completing both inverse operations", `Landed on "${stu}"`],
      divergeAt: 1
    },
    ALG_SIGN_ERROR: {
      expected: ["Move term across '=' and flip its sign (+ ↔ −)", "Combine like terms carefully", `Arrive at ${ans}`],
      likely:   ["Moved a term across '='", "Kept the original sign instead of flipping it", `Landed on "${stu}"`],
      divergeAt: 1
    },
    ALG_DISTRIBUTE: {
      expected: ["Multiply outer factor into EVERY term inside brackets", "Solve the resulting two-step equation", `Arrive at ${ans}`],
      likely:   ["Started expanding the bracket", "Applied outer factor to only the first term (or ignored it)", `Landed on "${stu}"`],
      divergeAt: 1
    },
    FRACTION_OP: {
      expected: ["Find a common denominator (or flip divisor for ÷)", "Operate on numerators / simplify by GCD", `Arrive at ${ans}`],
      likely:   ["Looked at numerators and denominators separately", "Added/multiplied across without matching denominators", `Landed on "${stu}"`],
      divergeAt: 1
    },
    NL_NETFORCE: {
      expected: ["Draw free-body diagram with force directions", "Subtract opposing forces before applying a = F_net / m", `Arrive at ${ans}`],
      likely:   ["Identified given force magnitudes", "Combined forces without subtracting opposing direction (or multiplied m·F)", `Landed on "${stu}"`],
      divergeAt: 1
    },
    NL_INERTIA: {
      expected: ["List real external forces acting ON the single body", "Check whether forces act on different bodies (3rd law)", `Select "${ans}"`],
      likely:   ["Saw equal and opposite forces at rest", "Assumed balanced forces on one body are a 3rd-law pair (or inertia is a force)", `Selected "${stu}"`],
      divergeAt: 1
    },
    FRIC_DIR: {
      expected: ["Identify relative motion direction between surfaces", "Point friction opposite to that sliding motion", `Select "${ans}"`],
      likely:   ["Observed push / motion direction", "Aligned friction in the same or vertical direction", `Selected "${stu}"`],
      divergeAt: 1
    },
    FRIC_LIMIT: {
      expected: ["Compute limiting static friction f_max = μs · N", "Check if applied force exceeds f_max before sliding", `Arrive at ${ans}`],
      likely:   ["Recalled friction formula components", "Assumed max/normal value without checking whether sliding starts", `Landed on "${stu}"`],
      divergeAt: 1
    },
    WE_SIGN: {
      expected: ["Determine angle θ between force and displacement", "Apply W = F · d · cos(180°) = −F·d", `Arrive at ${ans}`],
      likely:   ["Multiplied force × displacement", "Ignored the 180° opposing sign (used + instead of −)", `Landed on "${stu}"`],
      divergeAt: 1
    },
    WE_KE_MOM: {
      expected: ["Recall Kinetic Energy = ½ · m · v²", "Square speed v first, then multiply by ½m", `Arrive at ${ans}`],
      likely:   ["Identified mass and speed values", "Computed momentum (mv) or omitted ½ from ½mv²", `Landed on "${stu}"`],
      divergeAt: 1
    },
    WE_CONSERVE: {
      expected: ["Start with initial PE + KE", "Subtract thermal energy lost to rough-surface friction", `Arrive at ${ans}`],
      likely:   ["Applied ideal energy conservation", "Forgot that friction drains mechanical energy into heat", `Landed on "${stu}"`],
      divergeAt: 1
    },
    CIRC_VSQ: {
      expected: ["Use a_c = v² / r", "Square speed v, then divide by radius r", `Arrive at ${ans}`],
      likely:   ["Identified v and r", "Divided v / r without squaring speed (or skipped dividing by r)", `Landed on "${stu}"`],
      divergeAt: 1
    },
    CIRC_TENSION: {
      expected: ["Draw forces at highest point: BOTH T and mg point inward", "Set net inward force T + mg = mv²/r", `Arrive at ${ans}`],
      likely:   ["Considered string tension", "Omitted gravity or subtracted mg at the top of the circle", `Landed on "${stu}"`],
      divergeAt: 1
    },
    CHEM_MOLE_MASS: {
      expected: ["Check unit cancellation: n = mass (g) ÷ molar mass (g/mol)", "Divide mass by molar mass", `Arrive at ${ans}`],
      likely:   ["Identified mass and molar mass", "Inverted the ratio (M ÷ m) or multiplied them", `Landed on "${stu}"`],
      divergeAt: 1
    },
    CHEM_MOLARITY_VOL: {
      expected: ["Convert volume from mL to litres (÷ 1000)", "Compute M = moles ÷ V(L)", `Arrive at ${ans}`],
      likely:   ["Found moles of solute", "Divided directly by mL instead of converting to litres", `Landed on "${stu}"`],
      divergeAt: 1
    },
    CHEM_STOICH_RATIO: {
      expected: ["Read mole coefficients from the balanced equation", "Scale moles by (target coeff ÷ given coeff)", `Arrive at ${ans}`],
      likely:   ["Read given reactant moles", "Used a 1:1 ratio instead of the balanced equation coefficients", `Landed on "${stu}"`],
      divergeAt: 1
    },
    CHEM_PH_SCALE: {
      expected: ["Use pH = −log₁₀[H⁺]", "Lower pH ⇒ exponentially higher [H⁺] acidity", `Select "${ans}"`],
      likely:   ["Compared the pH numbers directly", "Assumed bigger pH number means more acidic", `Selected "${stu}"`],
      divergeAt: 1
    },
    UNIT_CVT: {
      expected: ["Convert all quantities to consistent SI units first", "Substitute converted values into the formula", `Arrive at ${ans}`],
      likely:   ["Substituted numbers directly", "Missed a power-of-100 / 1000 unit factor (mL/L or g/mg)", `Landed on "${stu}"`],
      divergeAt: 0
    }
  };
  return traces[code] || {
    expected: ["Identify the governing rule and units", "Execute each step carefully and check sign", `Arrive at ${ans}`],
    likely:   ["Started solving the problem", "Diverged during substitution or arithmetic", `Landed on "${stu}"`],
    divergeAt: 1
  };
};

/* Generate an equal-difficulty and a stepped-up practice question (supports interactive check). */
EDU.makePractice = function (q, level) {
  const bank = {
    "Laws of Motion":[
      {p:"A 4 kg block on a frictionless surface is pushed with 12 N. Find its acceleration (in m/s²).",a:"3 m/s²",expected:"3"},
      {p:"A 6 kg crate is pushed with 30 N while 6 N of friction opposes it. Find the net force (in N).",a:"24 N",expected:"24"}
    ],
    "Friction":[
      {p:"A 5 kg block has μs = 0.5 (g = 10 m/s²). Find the maximum static friction (in N).",a:"25 N",expected:"25"},
      {p:"A 4 kg block on a flat table has μs = 0.25 (g = 10 m/s²). Max static friction (in N)?",a:"10 N",expected:"10"}
    ],
    "Work and Energy":[
      {p:"Find the kinetic energy of a 4 kg body moving at 3 m/s (in J).",a:"18 J",expected:"18"},
      {p:"A 60 N force acts opposite to a 5 m displacement. Find the work done (in J).",a:"−300 J",expected:"-300"}
    ],
    "Circular Motion":[
      {p:"Radius 3 m, speed 6 m/s. Find the centripetal acceleration (in m/s²).",a:"12 m/s²",expected:"12"},
      {p:"Radius 2 m, speed 8 m/s. Find the centripetal acceleration (in m/s²).",a:"32 m/s²",expected:"32"}
    ],
    "Linear Equations":[
      {p:"Solve for x:  4x + 7 = 23",a:"x = 4",expected:"4"},
      {p:"Solve for x:  4(x − 3) = 2x + 6",a:"x = 9",expected:"9"}
    ],
    "Fractions & Ratio":[
      {p:"Compute  2/5 + 1/4",a:"13/20",expected:"13/20"},
      {p:"Simplify  5/6 ÷ 10/9",a:"3/4",expected:"3/4"}
    ],
    "Mole Concept & Molarity":[
      {p:"How many moles are in 88 g of CO₂ (molar mass = 44 g/mol)?",a:"2 mol",expected:"2"},
      {p:"3 moles of solute in 500 mL of solution. Find molarity (in M).",a:"6 M",expected:"6"}
    ],
    "Stoichiometry & pH":[
      {p:"In 2H₂ + O₂ → 2H₂O, how many moles of H₂O form from 4 moles of O₂?",a:"8 mol",expected:"8"},
      {p:"In N₂ + 3H₂ → 2NH₃, how many moles of NH₃ form from 6 moles of H₂?",a:"4 mol",expected:"4"}
    ]
  };
  const set = bank[q.chapter] || [{p:"Re-attempt a similar problem and narrate each step.",a:"—",expected:""}];
  const pick = set[(level-1) % set.length];
  return {
    prompt: pick.p,
    answer: pick.a,
    expected: pick.expected,
    label: level===1 ? "Similar difficulty" : "Difficulty-adjusted (step up)"
  };
};
