/* EDU-SCAN AI — Procedural Question Generator.
   Produces FRESH randomised questions every session with real difficulty tiers
   (easy / medium / hard), plus dynamic single-question generation for Adaptive mode.
   Every distractor maps to a misconception code so the offline diagnoser works seamlessly. */
window.EDU = window.EDU || {};

EDU.Generator = (function () {
  const ri = (a,b) => Math.floor(Math.random()*(b-a+1))+a;
  const pick = a => a[Math.floor(Math.random()*a.length)];
  const shuffle = a => a.map(x=>[Math.random(),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
  let uid = 0;
  const nid = () => "g" + Date.now().toString(36) + "_" + (uid++);
  const r2 = n => Math.round(n*100)/100;
  const gcd = (a,b) => b ? gcd(b, a%b) : a;

  /* Build an MCQ safely: dedupes options, returns {options, answer, distractors}. */
  function mcq(correct, wrongs){
    const seen = new Set([String(correct)]);
    const opts = [String(correct)];
    const dmap = {};
    wrongs.forEach(w=>{
      const t = String(w.text);
      if (seen.has(t) || w.text==="" || w.text==null) return;
      seen.add(t); opts.push(t); dmap[t] = w.code;
    });
    return { options: shuffle(opts), answer: String(correct), distractors: dmap };
  }

  /* ---------------- Chapter generators (difficulty-aware) ---------------- */
  const GEN = {
    "Laws of Motion": (d)=>{
      if (d==="easy") {
        const m = pick([2,3,4,5,6]);
        const a = ri(2,8);
        const F = m*a;
        return { id:nid(), type:"mcq", unit:"m/s²",
          prompt:`A ${m} kg block rests on a frictionless surface. A horizontal force of ${F} N acts on it. What is its acceleration?`,
          ...mcq(`${a} m/s²`, [
            { text:`${F*m} m/s²`, code:"NL_NETFORCE" },
            { text:`${F+m} m/s²`, code:"NL_NETFORCE" },
            { text:`${r2(m/F)} m/s²`, code:"ARITH_SLIP" }
          ]),
          explain:`From Newton's second law, a = F/m = ${F} ÷ ${m} = ${a} m/s². Multiplying F×m or inverting m/F are common slips.` };
      }
      if (d==="hard") {
        const m = pick([2,3,4,5]);
        const a = ri(2,6);
        const fric = ri(4,12);
        const app = m*a + fric;
        return { id:nid(), type:"numeric", unit:"m/s²",
          prompt:`A ${m} kg block is pulled with ${app} N forward while ${fric} N of friction opposes it. Find its acceleration.`,
          answer:String(a),
          distractors:{
            [String(r2(app/m))]:"NL_NETFORCE",
            [String(r2((app+fric)/m))]:"NL_NETFORCE",
            [String(app-fric)]:"ARITH_SLIP"
          },
          explain:`First find net force: F_net = ${app} − ${fric} = ${app-fric} N. Then a = F_net / m = ${app-fric} ÷ ${m} = ${a} m/s².` };
      }
      // medium
      if (Math.random()<0.7){
        const app = ri(14,48), fric = ri(3,11);
        const net = app - fric;
        return { id:nid(), type:"numeric", unit:"N",
          prompt:`A ${ri(2,8)} kg object is pushed with ${app} N to the right while ${fric} N of friction acts to the left. Find the net force.`,
          answer:String(net),
          distractors:{ [String(app+fric)]:"NL_NETFORCE", [String(app)]:"NL_NETFORCE", [String(fric)]:"ARITH_SLIP" },
          explain:`Net force = ${app} − ${fric} = ${net} N (friction opposes motion). Adding the two (${app+fric} N) ignores force direction.` };
      }
      return { id:nid(), type:"mcq",
        prompt:"A book lies at rest on a table. Which statement is physically accurate?",
        ...mcq("Weight and normal force balance on the book (they are NOT a third-law pair)", [
          { text:"Weight and normal force are a Newton's third-law action–reaction pair", code:"NL_INERTIA" },
          { text:"Inertia keeps the book at rest because inertia is a downward force", code:"NL_INERTIA" },
          { text:"The table pushes upward harder than the book's weight", code:"NL_NETFORCE" }
        ]),
        explain:"Weight and the normal force act on the SAME body (the book), so they balance by Newton's 1st/2nd law — they are NOT a third-law pair. Inertia is a property of mass, not a force." };
    },

    "Friction": (d)=>{
      if (d==="easy") {
        const dir = pick(["right","left"]);
        const opp = dir==="right" ? "To the left" : "To the right";
        const same = dir==="right" ? "To the right" : "To the left";
        return { id:nid(), type:"mcq",
          prompt:`A block slides along a rough floor to the ${dir}. In which direction does kinetic friction act on the block?`,
          ...mcq(opp, [
            { text:same, code:"FRIC_DIR" },
            { text:"Downwards", code:"FRIC_DIR" },
            { text:"No friction acts", code:"FRIC_LIMIT" }
          ]),
          explain:`Kinetic friction always opposes relative sliding, so on a block moving ${dir} it acts ${opp.toLowerCase()}.` };
      }
      if (d==="hard") {
        const mu = pick([0.2,0.3,0.4,0.5]);
        const m = pick([4,5,8,10]);
        const fmax = r2(mu*m*10);
        const app = Math.max(2, Math.round(fmax * 0.6)); // strictly below fmax so static friction = app!
        return { id:nid(), type:"numeric", unit:"N",
          prompt:`A ${m} kg block rests on a surface with μs = ${mu} (g = 10 m/s²). You push gently with ${app} N horizontally. What is the actual friction force acting?`,
          answer:String(app),
          distractors:{ [String(fmax)]:"FRIC_LIMIT", [String(m*10)]:"FRIC_LIMIT", "0":"FRIC_DIR" },
          explain:`Max static friction is μs·N = ${fmax} N. Since the applied force (${app} N) is smaller than ${fmax} N, the block stays at rest and static friction matches ${app} N — not ${fmax} N!` };
      }
      const mu = pick([0.2,0.3,0.4,0.5,0.6]);
      const m = pick([2,4,5,10]);
      const fmax = r2(mu*m*10);
      return { id:nid(), type:"numeric", unit:"N",
        prompt:`A ${m} kg block on a table has μs = ${mu} (g = 10 m/s²). What is the maximum static friction before it slides?`,
        answer:String(fmax),
        distractors:{ [String(m*10)]:"FRIC_LIMIT", [String(mu)]:"FRIC_LIMIT", [String(r2(mu*m))]:"UNIT_CVT" },
        explain:`Max static friction = μs·N = ${mu} × (${m} × 10) = ${fmax} N. Forgetting g (=${r2(mu*m)}) or ignoring μs (=${m*10}) are common slips.` };
    },

    "Work and Energy": (d)=>{
      if (d==="easy") {
        const m = pick([2,4,6]);
        const s = pick([3,4,5,6]);
        const ke = r2(0.5*m*s*s);
        return { id:nid(), type:"numeric", unit:"J",
          prompt:`Find the kinetic energy of a ${m} kg body moving at ${s} m/s.`,
          answer:String(ke),
          distractors:{ [String(m*s)]:"WE_KE_MOM", [String(m*s*s)]:"WE_KE_MOM", [String(r2(m*s/2))]:"ARITH_SLIP" },
          explain:`KE = ½mv² = ½ × ${m} × ${s}² = ${ke} J. Using mv (=${m*s}) confuses kinetic energy with momentum.` };
      }
      if (d==="hard") {
        const m = pick([2,4]);
        const h = pick([5,10,12]);
        const heat = pick([20,40,60]);
        const pe = m*10*h;
        const keBottom = pe - heat;
        return { id:nid(), type:"numeric", unit:"J",
          prompt:`A ${m} kg block starts from rest at height ${h} m (g = 10 m/s²) and slides down a rough ramp, losing ${heat} J to friction. What is its kinetic energy at the bottom?`,
          answer:String(keBottom),
          distractors:{ [String(pe)]:"WE_CONSERVE", [String(pe+heat)]:"WE_SIGN", [String(m*h)]:"UNIT_CVT" },
          explain:`Initial PE = mgh = ${m}×10×${h} = ${pe} J. Subtract ${heat} J lost to heat: KE_bottom = ${pe} − ${heat} = ${keBottom} J.` };
      }
      if (Math.random()<0.65){
        const F = ri(12,60), dd = ri(2,8);
        const W = -F*dd;
        return { id:nid(), type:"numeric", unit:"J",
          prompt:`A force of ${F} N acts opposite to a displacement of ${dd} m. What is the work done by this force?`,
          answer:String(W),
          distractors:{ [String(-W)]:"WE_SIGN", [String(r2(F/dd))]:"ARITH_SLIP", "0":"WE_SIGN" },
          explain:`W = F·d·cosθ. With θ = 180°, cosθ = −1, so W = −${F*dd} J. Opposite-direction work is negative.` };
      }
      return { id:nid(), type:"mcq",
        prompt:"A ball slides down a frictionless ramp from height h. Its speed at the bottom is v. If the ramp were rough, what happens to v?",
        ...mcq("It decreases because some energy becomes heat", [
          { text:"It increases", code:"WE_CONSERVE" },
          { text:"It stays the same", code:"WE_CONSERVE" },
          { text:"It becomes zero", code:"WE_CONSERVE" }
        ]),
        explain:"Friction converts mechanical energy into heat, so less KE remains and the final speed is lower." };
    },

    "Circular Motion": (d)=>{
      if (d==="easy") {
        const r = pick([2,4,5]), v = pick([4,6,8,10]);
        const ac = r2(v*v/r);
        return { id:nid(), type:"numeric", unit:"m/s²",
          prompt:`A body moves in a circle of radius ${r} m at a constant speed of ${v} m/s. Find its centripetal acceleration.`,
          answer:String(ac),
          distractors:{ [String(r2(v/r))]:"CIRC_VSQ", [String(v*v)]:"CIRC_VSQ", [String(v*r)]:"CIRC_VSQ" },
          explain:`a_c = v²/r = ${v*v} ÷ ${r} = ${ac} m/s². Using v/r (=${r2(v/r)}) forgets to square v.` };
      }
      if (d==="hard") {
        if (Math.random()<0.55){
          const m = pick([1,2]), r = pick([1,2]), v = pick([4,6]);
          const T = r2(m*v*v/r - m*10);
          if (T > 0) {
            return { id:nid(), type:"numeric", unit:"N",
              prompt:`A ${m} kg ball on a ${r} m string passes the TOP of a vertical circle at ${v} m/s (g = 10 m/s²). Find the string tension T.`,
              answer:String(T),
              distractors:{ [String(r2(m*v*v/r))]:"CIRC_TENSION", [String(r2(m*v*v/r + m*10))]:"CIRC_TENSION", [String(r2(m*v/r))]:"CIRC_VSQ" },
              explain:`At the top, T + mg = mv²/r ⇒ T = ${r2(m*v*v/r)} − ${m*10} = ${T} N. Do not forget gravity points inward too!` };
          }
        }
        return { id:nid(), type:"mcq",
          prompt:"A ball on a string moves in a vertical circle. At the highest point, the net force toward the centre is:",
          ...mcq("Tension + weight", [
            { text:"Weight − tension", code:"CIRC_TENSION" },
            { text:"Tension − weight", code:"CIRC_TENSION" },
            { text:"Tension only", code:"CIRC_TENSION" }
          ]),
          explain:"At the top both tension and weight point downwards (toward the centre), so the net inward force is T + mg = mv²/r." };
      }
      const r = ri(2,5), v = ri(3,9);
      const ac = r2(v*v/r);
      return { id:nid(), type:"numeric", unit:"m/s²",
        prompt:`A body moves in a circle of radius ${r} m at a constant speed of ${v} m/s. Find its centripetal acceleration.`,
        answer:String(ac),
        distractors:{ [String(r2(v/r))]:"CIRC_VSQ", [String(v*v)]:"CIRC_VSQ", [String(v*r)]:"CIRC_VSQ" },
        explain:`a_c = v²/r = ${v*v} ÷ ${r} = ${ac} m/s². Squaring speed is essential.` };
    },

    "Linear Equations": (d)=>{
      if (d==="easy") {
        if (Math.random()<0.75){
          const a = ri(2,5), x = ri(2,8), b = ri(1,10);
          const c = a*x + b;
          return { id:nid(), type:"numeric", unit:"",
            prompt:`Solve for x:  ${a}x + ${b} = ${c}`,
            answer:String(x),
            distractors:{ [String(r2(c/a))]:"ALG_ISO_VAR", [String(-x)]:"ALG_SIGN_ERROR", [String(c-b)]:"ALG_ISO_VAR" },
            explain:`Subtract ${b} from both sides → ${a}x = ${c-b}; divide by ${a} → x = ${x}.` };
        }
        return { id:nid(), type:"mcq",
          prompt:"Which operation keeps an equation balanced?",
          ...mcq("Do the same operation to both sides", [
            { text:"Do the operation only to the left side", code:"ALG_ISO_VAR" },
            { text:"Move a term without changing its sign", code:"ALG_SIGN_ERROR" },
            { text:"Square one side only", code:"ALG_ISO_VAR" }
          ]),
          explain:"An equation is a balance: whatever you do to one side must be done to the other." };
      }
      if (d==="hard") {
        const c1 = ri(4,8), c2 = ri(1,3), x = ri(2,9), b = ri(2,9);
        const rhsConst = (c1 - c2)*x - b;
        return { id:nid(), type:"numeric", unit:"",
          prompt:`Solve for x:  ${c1}x − ${b} = ${c2}x ${rhsConst>=0 ? "+ "+rhsConst : "− "+Math.abs(rhsConst)}`,
          answer:String(x),
          distractors:{
            [String(-x)]:"ALG_SIGN_ERROR",
            [String(r2((rhsConst - b)/(c1 - c2)))]:"ALG_SIGN_ERROR",
            [String(r2((rhsConst + b)/(c1 + c2)))]:"ALG_SIGN_ERROR",
            [String(rhsConst + b)]:"ALG_ISO_VAR"
          },
          explain:`Collect x terms on the left: (${c1} − ${c2})x = ${rhsConst} + ${b} ⇒ ${c1-c2}x = ${(c1-c2)*x} ⇒ x = ${x}.` };
      }
      // medium
      const a = ri(2,5), b = ri(1,6), x = ri(3,10);
      const c = a*(x-b);
      return { id:nid(), type:"numeric", unit:"",
        prompt:`Solve for x:  ${a}(x − ${b}) = ${c}`,
        answer:String(x),
        distractors:{ [String(r2(c/a))]:"ALG_DISTRIBUTE", [String(b)]:"ALG_DISTRIBUTE", [String(r2((c+b)/a))]:"ALG_DISTRIBUTE" },
        explain:`Distribute ${a} to both terms → ${a}x − ${a*b} = ${c} → x = ${x} (or divide by ${a} first → x − ${b} = ${c/a}).` };
    },

    "Fractions & Ratio": (d)=>{
      if (d==="hard") {
        // Division of fractions
        const a = ri(2,5), b = ri(3,7), c = ri(2,5), dd = ri(3,7);
        const num = a*dd, den = b*c;
        const g = gcd(num, den);
        const ans = (den/g===1) ? String(num/g) : `${num/g}/${den/g}`;
        const gMul = gcd(a*c, b*dd);
        const wrongMul = (b*dd/gMul===1) ? String(a*c/gMul) : `${a*c/gMul}/${b*dd/gMul}`;
        return { id:nid(), type:"numeric", unit:"",
          prompt:`Compute:  ${a}/${b} ÷ ${c}/${dd}`,
          answer: ans,
          distractors:{ [wrongMul]:"FRACTION_OP", [`${b*c}/${a*dd}`]:"FRACTION_OP" },
          explain:`Multiply by the reciprocal: (${a}/${b}) × (${dd}/${c}) = ${num}/${den}${den/g===1?"":` = ${ans}`}.` };
      }
      if (d==="easy" || Math.random()<0.6){
        const b = pick([2,3,4,5,6]), dd = pick([3,4,5,6,8]);
        if (b===dd) return GEN["Fractions & Ratio"](d);
        const a = ri(1,b-1), c = ri(1,dd-1);
        const num = a*dd + c*b, den = b*dd;
        const g = gcd(num,den);
        const ans = (den/g===1) ? String(num/g) : `${num/g}/${den/g}`;
        const wrongNum = a+c, wrongDen = b+dd, gw = gcd(wrongNum,wrongDen);
        const wrong = (wrongDen/gw===1) ? String(wrongNum/gw) : `${wrongNum/gw}/${wrongDen/gw}`;
        return { id:nid(), type:"numeric", unit:"",
          prompt:`Compute:  ${a}/${b} + ${c}/${dd}`,
          answer: ans,
          distractors:{ [wrong]:"FRACTION_OP", [`${a+c}/${b*dd}`]:"FRACTION_OP" },
          explain:`Common denominator ${den}: ${a*dd}/${den} + ${c*b}/${den} = ${num}/${den}${den/g===1?"":` = ${ans}`}. Never add denominators directly.` };
      }
      const a = ri(1,4), b = ri(2,5), c = ri(1,4), dd = ri(2,6);
      const num = a*c, den = b*dd;
      const g = gcd(num,den);
      const ans = (den/g===1) ? String(num/g) : `${num/g}/${den/g}`;
      return { id:nid(), type:"numeric", unit:"",
        prompt:`Simplify:  ${a}/${b} × ${c}/${dd}`,
        answer: ans,
        distractors:{ [`${a+c}/${b+dd}`]:"FRACTION_OP", [`${a*dd}/${c*b}`]:"FRACTION_OP" },
        explain:`Multiply straight across: (${a}×${c})/(${b}×${dd}) = ${num}/${den}${den/g===1?"":` = ${ans}`}.` };
    },

    "Mole Concept & Molarity": (d)=>{
      if (d==="easy") {
        const subs = [
          { name:"H₂O", M:18 },
          { name:"CO₂", M:44 },
          { name:"CH₄", M:16 },
          { name:"NH₃", M:17 }
        ];
        const s = pick(subs), n = ri(2,5), mass = n*s.M;
        return { id:nid(), type:"numeric", unit:"mol",
          prompt:`How many moles are present in ${mass} g of ${s.name} (molar mass = ${s.M} g/mol)?`,
          answer:String(n),
          distractors:{ [String(r2(s.M/mass))]:"CHEM_MOLE_MASS", [String(mass*s.M)]:"CHEM_MOLE_MASS", [String(mass-s.M)]:"ARITH_SLIP" },
          explain:`Moles n = mass ÷ molar mass = ${mass} ÷ ${s.M} = ${n} mol.` };
      }
      if (d==="hard") {
        // Two-step: mass of NaOH (M=40) + volume in mL -> Molarity
        const M = 40;
        const n = pick([0.5, 1, 1.5, 2]);
        const mass = r2(n*M);
        const volMl = pick([250, 500]);
        const mol = r2(n / (volMl/1000));
        return { id:nid(), type:"numeric", unit:"M",
          prompt:`${mass} g of NaOH (molar mass = 40 g/mol) is dissolved in ${volMl} mL of solution. Find its molarity.`,
          answer:String(mol),
          distractors:{
            [String(r2(n/volMl))]:"CHEM_MOLARITY_VOL",
            [String(r2(mass/(volMl/1000)))]:"CHEM_MOLE_MASS",
            [String(n)]:"ARITH_SLIP"
          },
          explain:`Step 1: n = ${mass} ÷ 40 = ${n} mol. Step 2: V = ${volMl} mL = ${volMl/1000} L. Molarity = ${n} ÷ ${volMl/1000} = ${mol} M.` };
      }
      // medium: moles + mL -> Molarity
      const n = ri(1,4);
      const volMl = pick([200, 250, 500]);
      const mol = r2(n / (volMl/1000));
      return { id:nid(), type:"numeric", unit:"M",
        prompt:`${n} mole(s) of solute are dissolved to make ${volMl} mL of solution. What is its molarity?`,
        answer:String(mol),
        distractors:{ [String(r2(n/volMl))]:"CHEM_MOLARITY_VOL", [String(r2(volMl/n))]:"CHEM_MOLE_MASS" },
        explain:`Convert ${volMl} mL = ${volMl/1000} L. Then M = ${n} ÷ ${volMl/1000} = ${mol} M.` };
    },

    "Stoichiometry & pH": (d)=>{
      if (d==="easy") {
        const pH1 = ri(1,3), pH2 = ri(5,6);
        return { id:nid(), type:"mcq",
          prompt:`Solution A has pH ${pH1} and Solution B has pH ${pH2}. Which statement is true?`,
          ...mcq("Solution A is more acidic and has higher [H⁺]", [
            { text:"Solution B is more acidic and has higher [H⁺]", code:"CHEM_PH_SCALE" },
            { text:"Solution A has lower [H⁺] because its pH number is smaller", code:"CHEM_PH_SCALE" },
            { text:"Both solutions have the same [H⁺]", code:"CHEM_PH_SCALE" }
          ]),
          explain:`pH = −log₁₀[H⁺], so lower pH (${pH1}) means much higher [H⁺] and stronger acidity.` };
      }
      if (d==="hard") {
        // N2 + 3H2 -> 2NH3
        const h2 = pick([3,6,9,12]);
        const nh3 = r2(h2 * 2 / 3);
        return { id:nid(), type:"numeric", unit:"mol",
          prompt:`In  N₂ + 3H₂ → 2NH₃, how many moles of NH₃ are produced from ${h2} moles of H₂ (with excess N₂)?`,
          answer:String(nh3),
          distractors:{ [String(h2)]:"CHEM_STOICH_RATIO", [String(h2*2)]:"CHEM_STOICH_RATIO", [String(r2(h2*3/2))]:"CHEM_STOICH_RATIO" },
          explain:`Coefficient ratio NH₃ : H₂ is 2 : 3, so ${h2} × (2/3) = ${nh3} mol of NH₃.` };
      }
      // medium: 2H2 + O2 -> 2H2O
      const o2 = ri(2,7);
      const h2o = o2*2;
      return { id:nid(), type:"numeric", unit:"mol",
        prompt:`In  2H₂ + O₂ → 2H₂O, how many moles of H₂O form from ${o2} moles of O₂ (with excess H₂)?`,
        answer:String(h2o),
        distractors:{ [String(o2)]:"CHEM_STOICH_RATIO", [String(r2(o2/2))]:"CHEM_STOICH_RATIO" },
        explain:`Balanced ratio is 1 mol O₂ : 2 mol H₂O, so ${o2} mol O₂ yields ${h2o} mol H₂O.` };
    }
  };

  /* Generate a single fresh question at a specific difficulty (ideal for Adaptive mode). */
  function forSingle(subj, chapter, difficulty, excludePrompts){
    const gen = GEN[chapter];
    if (!gen) return null;
    const diff = (difficulty && difficulty!=="adaptive") ? difficulty : "medium";
    const seen = excludePrompts || new Set();
    for (let i=0; i<16; i++){
      const q = gen(diff);
      if (!seen.has(q.prompt) || i===15){
        q.subj = subj; q.chapter = chapter; q.difficulty = diff;
        if (q.distractors) delete q.distractors[String(q.answer)];
        return q;
      }
    }
    return null;
  }

  /* Public: build `count` fresh questions for a subject+chapter. */
  function forQuiz(subj, chapter, difficulty, count){
    const gen = GEN[chapter];
    if (!gen) return [];
    const out = [], seen = new Set();
    let guard = 0;
    while (out.length < count && guard++ < count*10){
      const d = (difficulty==="adaptive") ? "medium" : (difficulty||"medium");
      const q = gen(d);
      if (seen.has(q.prompt) && guard < count*7) continue;
      seen.add(q.prompt);
      q.subj = subj; q.chapter = chapter; q.difficulty = d;
      if (q.distractors) delete q.distractors[String(q.answer)];
      out.push(q);
    }
    return out;
  }

  /* Public: enrich a notes object with a freshly generated worked example + flashcard. */
  function enrichNotes(base, topic){
    const copy = JSON.parse(JSON.stringify(base));
    let ex = null, fc = null;
    if (topic==="Linear Equations"){
      const a=ri(2,6), x=ri(2,9), b=ri(1,12), c=a*x+b;
      ex = `Worked example (fresh): solve ${a}x + ${b} = ${c}. Subtract ${b} → ${a}x = ${c-b}; divide by ${a} → <b>x = ${x}</b>. Verify: ${a}(${x}) + ${b} = ${c}. ✓`;
      fc = { q:`Solve ${a}x + ${b} = ${c}`, a:`x = ${x}` };
    } else if (topic==="Fractions & Ratio"){
      const b=ri(2,6), dd=ri(3,8), a=ri(1,b-1), cc=ri(1,dd-1);
      const num=a*dd+cc*b, den=b*dd, g=gcd(num,den);
      ex = `Worked example (fresh): ${a}/${b} + ${cc}/${dd} = ${num}/${den}${den/g===1?"":` = ${num/g}/${den/g}`}. Common denominator first, then add.`;
      fc = { q:`${a}/${b} + ${cc}/${dd}`, a: den/g===1?`${num/g}`:`${num/g}/${den/g}` };
    } else if (topic==="Laws of Motion"){
      const m=pick([2,3,4,5]), f=ri(6,30), acc=r2(f/m);
      ex = `Worked example (fresh): a ${m} kg block pushed with ${f} N has acceleration a = F/m = ${f} ÷ ${m} = <b>${acc} m/s²</b>.`;
      fc = { q:`F = ${f} N, m = ${m} kg → a`, a:`${acc} m/s²` };
    } else if (topic==="Friction"){
      const mu=pick([0.2,0.3,0.4,0.5]), m=pick([2,5,10]);
      ex = `Worked example (fresh): μs = ${mu}, m = ${m} kg → f_max = μs·mg = ${mu} × ${m*10} = <b>${r2(mu*m*10)} N</b>.`;
      fc = { q:`f_max, μs=${mu}, m=${m} kg`, a:`${r2(mu*m*10)} N` };
    } else if (topic==="Work and Energy"){
      const m=pick([2,3,4]), v=pick([2,3,4]);
      ex = `Worked example (fresh): KE of a ${m} kg body at ${v} m/s = ½mv² = ½ × ${m} × ${v*v} = <b>${r2(0.5*m*v*v)} J</b>.`;
      fc = { q:`KE, m=${m} kg, v=${v} m/s`, a:`${r2(0.5*m*v*v)} J` };
    } else if (topic==="Circular Motion"){
      const r=ri(2,5), v=ri(3,8);
      ex = `Worked example (fresh): a_c = v²/r = ${v*v} ÷ ${r} = <b>${r2(v*v/r)} m/s²</b> (square the speed!).`;
      fc = { q:`a_c, v=${v} m/s, r=${r} m`, a:`${r2(v*v/r)} m/s²` };
    } else if (topic==="Mole Concept & Molarity"){
      const n=ri(2,4), vol=pick([250,500]);
      ex = `Worked example (fresh): ${n} mol in ${vol} mL (= ${vol/1000} L) → M = ${n} ÷ ${vol/1000} = <b>${r2(n/(vol/1000))} M</b>.`;
      fc = { q:`${n} mol in ${vol} mL → M`, a:`${r2(n/(vol/1000))} M` };
    } else if (topic==="Stoichiometry & pH"){
      const o2=ri(2,6);
      ex = `Worked example (fresh): In 2H₂ + O₂ → 2H₂O, ${o2} mol O₂ gives 2 × ${o2} = <b>${o2*2} mol H₂O</b>.`;
      fc = { q:`2H₂+O₂→2H₂O: ${o2} mol O₂ → H₂O`, a:`${o2*2} mol` };
    }
    if (ex) copy.deep = [ex, ...(copy.deep||[])];
    if (fc) copy.flashcards = [fc, ...(copy.flashcards||[])];
    copy._fresh = true;
    return copy;
  }

  return { forQuiz, forSingle, enrichNotes, ri, pick, shuffle, r2 };
})();
