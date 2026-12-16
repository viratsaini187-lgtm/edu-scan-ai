/* EDU-SCAN AI — knowledge base: misconception library, question bank, notes bank.
   Everything here is deterministic and offline-safe (the demo never needs an API key).
   A real deployment swaps EDU.diagnose() for an LLM call — the data shape stays identical. */
window.EDU = window.EDU || {};

/* ---------------- Misconception library ---------------- */
EDU.MISCONCEPTIONS = {
  ALG_ISO_VAR:       { name:"Cannot isolate a variable",                   concept:"Algebraic manipulation", subj:"Mathematics", remedy:"Practise undoing operations in reverse order, applied to both sides." },
  ALG_SIGN_ERROR:    { name:"Sign / transposition error",                  concept:"Algebraic manipulation", subj:"Mathematics", remedy:"Move terms one at a time and rewrite the whole equation after every step." },
  ALG_DISTRIBUTE:    { name:"Incorrect distribution of a factor",          concept:"Expansion",              subj:"Mathematics", remedy:"Multiply the factor into every term inside the bracket." },
  FRACTION_OP:       { name:"Mixes up fraction operations",                concept:"Fractions",              subj:"Mathematics", remedy:"Find a common denominator before adding; multiply straight across before dividing." },
  ARITH_SLIP:        { name:"Careless arithmetic slip",                    concept:"Computation",            subj:"General",     remedy:"Estimate the answer first, then verify the arithmetic." },
  NL_NETFORCE:       { name:"Ignores net force / wrong free-body diagram", concept:"Newton's Laws",          subj:"Physics",     remedy:"Draw the free-body diagram first and resolve forces before applying F = ma." },
  NL_INERTIA:        { name:"Confuses inertia or third-law pairs",         concept:"Newton's Laws",          subj:"Physics",     remedy:"Inertia is a property of mass (not a force), and third-law pairs always act on two different bodies." },
  FRIC_DIR:          { name:"Wrong friction direction / magnitude",        concept:"Friction",               subj:"Physics",     remedy:"Friction always opposes relative motion; check the limiting value μN first." },
  FRIC_LIMIT:        { name:"Applies kinetic friction before the block moves", concept:"Friction",           subj:"Physics",     remedy:"Compare applied force with the maximum static friction before assuming sliding." },
  WE_SIGN:           { name:"Confuses the sign of work",                   concept:"Work & Energy",          subj:"Physics",     remedy:"Work is negative when the force opposes displacement." },
  WE_KE_MOM:         { name:"Uses momentum in place of kinetic energy",    concept:"Work & Energy",          subj:"Physics",     remedy:"KE = ½mv²; momentum is p = mv. They are different quantities." },
  WE_CONSERVE:       { name:"Misapplies energy conservation",              concept:"Work & Energy",          subj:"Physics",     remedy:"Account for friction losses before writing KE₁ + PE₁ = KE₂ + PE₂." },
  CIRC_VSQ:          { name:"Uses v/r instead of v²/r for centripetal acceleration", concept:"Circular Motion", subj:"Physics",  remedy:"a_c = v²/r = ω²r — square the speed." },
  CIRC_CENTRI:       { name:"Confuses centripetal and centrifugal",        concept:"Circular Motion",        subj:"Physics",     remedy:"In the ground frame the net inward force is real; 'centrifugal' appears only in a rotating frame." },
  CIRC_TENSION:      { name:"Ignores the weight in vertical circular motion", concept:"Circular Motion",     subj:"Physics",     remedy:"At the top, T + mg = mv²/r; at the bottom, T − mg = mv²/r." },
  CHEM_MOLE_MASS:    { name:"Inverts mass / molar mass in mole formula",   concept:"Mole Concept",           subj:"Chemistry",   remedy:"Always check units: n = mass (g) ÷ molar mass (g/mol), so grams cancel out." },
  CHEM_MOLARITY_VOL: { name:"Uses mL instead of litres in molarity",       concept:"Mole Concept",           subj:"Chemistry",   remedy:"Molarity M = moles ÷ volume in LITRES (divide mL by 1000 first)." },
  CHEM_STOICH_RATIO: { name:"Ignores reaction coefficients in stoichiometry", concept:"Stoichiometry & pH",  subj:"Chemistry",   remedy:"Balance the equation first and scale moles using the coefficient ratio." },
  CHEM_PH_SCALE:     { name:"Confuses higher [H⁺] with higher pH",         concept:"Stoichiometry & pH",     subj:"Chemistry",   remedy:"pH = −log₁₀[H⁺] — higher acidity means higher [H⁺] and LOWER pH." },
  UNIT_CVT:          { name:"Unit conversion slip",                        concept:"Units",                  subj:"General",     remedy:"Convert everything to SI before substituting numerical values." },
  UNKNOWN:           { name:"Unclassified reasoning error",                concept:"General reasoning",      subj:"General",     remedy:"Re-attempt slowly and narrate each step aloud." }
};

/* ---------------- Subjects & Chapters ---------------- */
EDU.SUBJECTS = [
  { id:"physics",     name:"Physics" },
  { id:"mathematics", name:"Mathematics" },
  { id:"chemistry",   name:"Chemistry" }
];

EDU.CHAPTERS = {
  physics:     ["Laws of Motion","Friction","Work and Energy","Circular Motion"],
  mathematics: ["Linear Equations","Fractions & Ratio"],
  chemistry:   ["Mole Concept & Molarity","Stoichiometry & pH"]
};

/* ---------------- Question bank ----------------
   distractors: { "<normalised answer>": "<misconception code>" }
   The distractor map is the heart of the deterministic offline diagnoser:
   each wrong option maps to the reasoning flaw that typically produces it. */
EDU.QUESTIONS = [
  /* ---------- Physics · Laws of Motion ---------- */
  { id:"p1", subj:"physics", chapter:"Laws of Motion", difficulty:"easy", type:"mcq",
    prompt:"A 2 kg block rests on a frictionless surface. A horizontal force of 6 N acts on it. What is its acceleration?",
    options:["3 m/s²","12 m/s²","0.33 m/s²","8 m/s²"], answer:"3 m/s²",
    distractors:{ "12 m/s²":"NL_NETFORCE", "0.33 m/s²":"ARITH_SLIP", "8 m/s²":"NL_NETFORCE" },
    explain:"From Newton's second law, a = F/m = 6 ÷ 2 = 3 m/s². Multiply/divide carefully — a common slip is multiplying (12) or inverting (0.33)." },

  { id:"p2", subj:"physics", chapter:"Laws of Motion", difficulty:"medium", type:"numeric", unit:"N",
    prompt:"A 5 kg object is pushed with 20 N to the right while 8 N of friction acts to the left. Find the net force.",
    answer:"12",
    distractors:{ "28":"NL_NETFORCE", "160":"NL_NETFORCE", "4":"ARITH_SLIP" },
    explain:"Net force = 20 − 8 = 12 N (friction opposes motion). Adding the two forces gives 28 N — the classic 'ignore direction' error." },

  { id:"p3", subj:"physics", chapter:"Laws of Motion", difficulty:"medium", type:"mcq",
    prompt:"A book lies at rest on a table. Which statement is physically accurate?",
    options:[
      "Weight and normal force balance on the book (they are NOT a third-law pair)",
      "Weight and normal force are a Newton's third-law action–reaction pair",
      "Inertia keeps the book at rest because inertia is a downward force",
      "The table pushes upward harder than the book's weight"
    ],
    answer:"Weight and normal force balance on the book (they are NOT a third-law pair)",
    distractors:{
      "Weight and normal force are a Newton's third-law action–reaction pair":"NL_INERTIA",
      "Inertia keeps the book at rest because inertia is a downward force":"NL_INERTIA",
      "The table pushes upward harder than the weight":"NL_NETFORCE",
      "The table pushes upward harder than the book's weight":"NL_NETFORCE"
    },
    explain:"Weight and the normal force are equal in magnitude at rest, but they act on the SAME body (the book) — so they are NOT a third-law pair. Newton's third-law pair for weight is the book's gravitational pull on the Earth." },

  /* ---------- Physics · Friction ---------- */
  { id:"p4", subj:"physics", chapter:"Friction", difficulty:"easy", type:"mcq",
    prompt:"A block is pushed along a rough floor to the right. In which direction does kinetic friction act on the block?",
    options:["To the left","To the right","Downwards","No friction acts"], answer:"To the left",
    distractors:{ "To the right":"FRIC_DIR", "Downwards":"FRIC_DIR", "No friction acts":"FRIC_LIMIT" },
    explain:"Kinetic friction always opposes relative sliding, so on a block moving right it acts to the left." },

  { id:"p5", subj:"physics", chapter:"Friction", difficulty:"hard", type:"numeric", unit:"N",
    prompt:"A 10 kg block on a table has μs = 0.4 (g = 10 m/s²). What is the maximum static friction before it slides?",
    answer:"40",
    distractors:{ "100":"FRIC_LIMIT", "4":"UNIT_CVT", "0.4":"FRIC_LIMIT" },
    explain:"Max static friction = μs·N = 0.4 × (10 × 10) = 40 N. Forgetting to multiply by weight (100 N) gives the wrong scale." },

  /* ---------- Physics · Work and Energy ---------- */
  { id:"p6", subj:"physics", chapter:"Work and Energy", difficulty:"medium", type:"mcq",
    prompt:"A force of 50 N is applied against a displacement of 4 m in the opposite direction. What is the work done by this force?",
    options:["−200 J","+200 J","12.5 J","0 J"], answer:"−200 J",
    distractors:{ "+200 J":"WE_SIGN", "12.5 J":"ARITH_SLIP", "0 J":"WE_SIGN" },
    explain:"W = F·d·cosθ. With θ = 180°, cosθ = −1, so W = −200 J. Opposite-direction work is negative." },

  { id:"p7", subj:"physics", chapter:"Work and Energy", difficulty:"medium", type:"numeric", unit:"J",
    prompt:"Find the kinetic energy of a 3 kg body moving at 4 m/s.",
    answer:"24",
    distractors:{ "12":"WE_KE_MOM", "48":"WE_KE_MOM", "9":"ARITH_SLIP" },
    explain:"KE = ½mv² = ½ × 3 × 16 = 24 J. Using mv (=12) or mv² (=48) means kinetic energy is being confused with momentum or missing the ½." },

  { id:"p8", subj:"physics", chapter:"Work and Energy", difficulty:"hard", type:"mcq",
    prompt:"A ball slides down a frictionless ramp from height h. Its speed at the bottom is v. If the ramp were rough, what happens to v?",
    options:["It decreases because some energy becomes heat","It increases","It stays the same","It becomes zero"], answer:"It decreases because some energy becomes heat",
    distractors:{ "It increases":"WE_CONSERVE", "It stays the same":"WE_CONSERVE", "It becomes zero":"WE_CONSERVE" },
    explain:"Friction converts mechanical energy into heat, so less KE remains and the final speed is lower. Energy conservation must include friction losses." },

  /* ---------- Physics · Circular Motion ---------- */
  { id:"p9", subj:"physics", chapter:"Circular Motion", difficulty:"medium", type:"numeric", unit:"m/s²",
    prompt:"A body moves in a circle of radius 2 m at a constant speed of 6 m/s. Find its centripetal acceleration.",
    answer:"18",
    distractors:{ "3":"CIRC_VSQ", "12":"CIRC_VSQ", "36":"CIRC_VSQ" },
    explain:"a_c = v²/r = 36 ÷ 2 = 18 m/s². Using v/r (=3) or forgetting to square v are the usual slips." },

  { id:"p10", subj:"physics", chapter:"Circular Motion", difficulty:"hard", type:"mcq",
    prompt:"A ball on a string moves in a vertical circle. At the highest point, the net force toward the centre is:",
    options:["Tension + weight","Weight − tension","Tension − weight","Tension only"], answer:"Tension + weight",
    distractors:{ "Weight − tension":"CIRC_TENSION", "Tension − weight":"CIRC_TENSION", "Tension only":"CIRC_TENSION" },
    explain:"At the top both tension and weight point downwards (toward the centre), so the net inward force is T + mg = mv²/r." },

  /* ---------- Mathematics · Linear Equations ---------- */
  { id:"m1", subj:"mathematics", chapter:"Linear Equations", difficulty:"easy", type:"numeric", unit:"",
    prompt:"Solve for x:  2x + 5 = 15",
    answer:"5",
    distractors:{ "10":"ALG_ISO_VAR", "20":"ALG_ISO_VAR", "2.5":"ALG_DISTRIBUTE" },
    explain:"Subtract 5 from both sides → 2x = 10; divide by 2 → x = 5. Getting 10 means the division step was skipped." },

  { id:"m2", subj:"mathematics", chapter:"Linear Equations", difficulty:"medium", type:"numeric", unit:"",
    prompt:"Solve for x:  3(x − 2) = 12",
    answer:"6",
    distractors:{ "2":"ALG_DISTRIBUTE", "18":"ALG_ISO_VAR", "4":"ALG_SIGN_ERROR" },
    explain:"Either distribute → 3x − 6 = 12 → x = 6, or divide by 3 first → x − 2 = 4 → x = 6." },

  { id:"m3", subj:"mathematics", chapter:"Linear Equations", difficulty:"hard", type:"numeric", unit:"",
    prompt:"Solve for x:  5x − 3 = 2x + 9",
    answer:"4",
    distractors:{ "-4":"ALG_SIGN_ERROR", "12":"ALG_ISO_VAR", "2":"ALG_SIGN_ERROR" },
    explain:"Collect variables on one side: 5x − 2x = 9 + 3 → 3x = 12 → x = 4. Sign handling is where this usually breaks." },

  { id:"m4", subj:"mathematics", chapter:"Linear Equations", difficulty:"easy", type:"mcq",
    prompt:"Which operation keeps an equation balanced?",
    options:["Do the same operation to both sides","Do the operation only to the left side","Move a term without changing its sign","Square one side only"],
    answer:"Do the same operation to both sides",
    distractors:{ "Do the operation only to the left side":"ALG_ISO_VAR",
                  "Move a term without changing its sign":"ALG_SIGN_ERROR",
                  "Square one side only":"ALG_ISO_VAR" },
    explain:"An equation is a balance: whatever you do to one side must be done to the other, and moving a term across the '=' flips its sign." },

  /* ---------- Mathematics · Fractions & Ratio ---------- */
  { id:"m5", subj:"mathematics", chapter:"Fractions & Ratio", difficulty:"easy", type:"mcq",
    prompt:"What is  1/2 + 1/3 ?",
    options:["5/6","2/5","1/6","2/6"], answer:"5/6",
    distractors:{ "2/5":"FRACTION_OP", "1/6":"FRACTION_OP", "2/6":"FRACTION_OP" },
    explain:"Use a common denominator 6: 3/6 + 2/6 = 5/6. Adding numerators and denominators directly gives the wrong 2/5." },

  { id:"m6", subj:"mathematics", chapter:"Fractions & Ratio", difficulty:"medium", type:"numeric", unit:"",
    prompt:"Simplify:  3/4 × 8/9",
    answer:"2/3",
    distractors:{ "11/13":"FRACTION_OP", "24/36":"FRACTION_OP", "32/27":"FRACTION_OP" },
    explain:"Multiply straight across: (3×8)/(4×9) = 24/36 = 2/3. Cancelling early makes it quicker." },

  /* ---------- Chemistry · Mole Concept & Molarity ---------- */
  { id:"c1", subj:"chemistry", chapter:"Mole Concept & Molarity", difficulty:"easy", type:"numeric", unit:"mol",
    prompt:"How many moles are present in 36 g of water (H₂O, molar mass = 18 g/mol)?",
    answer:"2",
    distractors:{ "0.5":"CHEM_MOLE_MASS", "648":"CHEM_MOLE_MASS", "18":"ARITH_SLIP" },
    explain:"Moles n = mass ÷ molar mass = 36 ÷ 18 = 2 mol. Dividing 18 ÷ 36 (=0.5) inverts the formula." },

  { id:"c2", subj:"chemistry", chapter:"Mole Concept & Molarity", difficulty:"medium", type:"numeric", unit:"M",
    prompt:"2 moles of NaCl are dissolved to make 500 mL of solution. What is its molarity?",
    answer:"4",
    distractors:{ "0.004":"CHEM_MOLARITY_VOL", "1":"ARITH_SLIP", "1000":"CHEM_MOLARITY_VOL" },
    explain:"Convert 500 mL = 0.5 L first. Molarity M = 2 mol ÷ 0.5 L = 4 M. Using 500 mL directly gives 0.004 — the classic mL-vs-L slip." },

  /* ---------- Chemistry · Stoichiometry & pH ---------- */
  { id:"c3", subj:"chemistry", chapter:"Stoichiometry & pH", difficulty:"medium", type:"numeric", unit:"mol",
    prompt:"In  2H₂ + O₂ → 2H₂O, how many moles of H₂O form from 3 moles of O₂ (with excess H₂)?",
    answer:"6",
    distractors:{ "3":"CHEM_STOICH_RATIO", "1.5":"CHEM_STOICH_RATIO", "5":"ARITH_SLIP" },
    explain:"The balanced ratio is 1 mol O₂ : 2 mol H₂O, so 3 mol O₂ yields 3 × 2 = 6 mol H₂O." },

  { id:"c4", subj:"chemistry", chapter:"Stoichiometry & pH", difficulty:"easy", type:"mcq",
    prompt:"Solution A has pH 2 and Solution B has pH 5. Which statement is true?",
    options:[
      "Solution A is more acidic and has higher [H⁺]",
      "Solution B is more acidic and has higher [H⁺]",
      "Solution A has lower [H⁺] because its pH number is smaller",
      "Both solutions have the same [H⁺]"
    ],
    answer:"Solution A is more acidic and has higher [H⁺]",
    distractors:{
      "Solution B is more acidic and has higher [H⁺]":"CHEM_PH_SCALE",
      "Solution A has lower [H⁺] because its pH number is smaller":"CHEM_PH_SCALE",
      "Both solutions have the same [H⁺]":"CHEM_PH_SCALE"
    },
    explain:"Because pH = −log₁₀[H⁺], a lower pH means a much higher hydrogen ion concentration (pH 2 is 1000× more acidic than pH 5)." }
];

/* ---------------- Game content ---------------- */
EDU.GAMES = {
  spotError: {
    label:"Spot the Error", ic:"🔍",
    blurb:"A worked solution hides ONE flaw. Find the exact step where reasoning breaks.",
    data:[
      { prompt:"Solve for x:  2x + 5 = 15", steps:[
          "2x + 5 = 15",
          "2x = 15 + 5   ← moves +5 without changing sign",
          "2x = 20",
          "x = 10"], bad:1,
        why:"A term crossing the equals sign changes sign: it should be 2x = 15 − 5 = 10, so x = 5." },
      { prompt:"Find KE of a 2 kg body at 3 m/s", steps:[
          "KE = ½ m v²",
          "KE = ½ × 2 × 3²",
          "KE = ½ × 2 × 3 = 3 J   ← square missing on v",
          "KE = 3 J"], bad:2,
        why:"v must be squared: 3² = 9, giving KE = ½ × 2 × 9 = 9 J." },
      { prompt:"Centripetal acceleration, r = 2 m, v = 6 m/s", steps:[
          "a = v² / r",
          "a = 6 / 2 = 3 m/s²   ← used v, not v²",
          "a = 3 m/s²"], bad:1,
        why:"a = v²/r = 36/2 = 18 m/s². Squaring the speed is essential." },
      { prompt:"Solve for x:  3(x − 2) = 12", steps:[
          "3(x − 2) = 12",
          "3x − 2 = 12   ← factor applied to only one term",
          "3x = 14",
          "x = 14/3"], bad:1,
        why:"The 3 multiplies BOTH terms: 3x − 6 = 12 → x = 6." },
      { prompt:"Molarity of 2 mol solute in 500 mL solution", steps:[
          "M = moles / Volume",
          "M = 2 / 500 = 0.004 M   ← used mL instead of litres",
          "M = 0.004 M"], bad:1,
        why:"Volume must be in litres: 500 mL = 0.5 L, so M = 2 / 0.5 = 4 M." },
      { prompt:"Work done by 40 N opposing a 3 m displacement", steps:[
          "W = F · d · cosθ",
          "W = 40 × 3 × (+1) = +120 J   ← θ = 180°, not 0°",
          "W = +120 J"], bad:1,
        why:"Force opposes displacement (θ = 180°), so cos(180°) = −1 and W = −120 J." }
    ]
  },
  formula: {
    label:"Formula Fighter", ic:"⚡",
    blurb:"Beat the clock: pick the correct formula or value for each rapid-fire prompt.",
    data:[
      { q:"Centripetal acceleration", a:"v² / r", opts:["v² / r","v / r","v · r","r / v"] },
      { q:"Kinetic energy", a:"½ m v²", opts:["½ m v²","m v","m v²","2 m v"] },
      { q:"Newton's second law", a:"F = m a", opts:["F = m a","F = m v","F = m / a","F = a / m"] },
      { q:"Maximum static friction", a:"μ · N", opts:["μ · N","μ / N","N / μ","μ + N"] },
      { q:"Work done by a force", a:"F · d · cosθ", opts:["F · d · cosθ","F · d · sinθ","F / d","F · d²"] },
      { q:"Momentum", a:"m v", opts:["m v","½ m v²","m a","m / v"] },
      { q:"Molarity (V in litres)", a:"n / V(L)", opts:["n / V(L)","n × V(mL)","V(L) / n","m × M"] },
      { q:"Number of moles n", a:"mass / M", opts:["mass / M","M / mass","mass × M","mass + M"] },
      { q:"Solve  2x + 5 = 15 → x =", a:"5", opts:["5","10","20","2.5"] },
      { q:"1/2 + 1/3 =", a:"5/6", opts:["5/6","2/5","1/6","2/6"] }
    ]
  },
  conceptConnect: {
    label:"Concept Connect", ic:"🔗",
    blurb:"Link each mistake pattern to the concept it reveals.",
    pairs:[
      { left:"Moves '+5' across '=' without flipping the sign", right:"Sign / transposition error" },
      { left:"Answers x = 10 for 2x + 5 = 15", right:"Cannot isolate a variable" },
      { left:"Uses m·v as kinetic energy", right:"Confuses momentum with energy" },
      { left:"Uses v/r for centripetal acceleration", right:"Forgets to square speed" },
      { left:"Friction pointing along the direction of sliding", right:"Wrong friction direction" },
      { left:"Divides moles by mL instead of litres", right:"Molarity volume unit error" },
      { left:"Says pH 5 is more acidic than pH 2", right:"Inverted pH scale intuition" }
    ]
  }
};

/* ---------------- Notes bank ---------------- */
EDU.NOTES = {
  "physics::Laws of Motion": {
    one:["Newton's first law: a body stays at rest or in uniform motion unless a net external force acts.",
         "Newton's second law: net force F = m·a (direction matters).",
         "Newton's third law: forces come in equal, opposite pairs on <em>different</em> bodies."],
    quick:["Inertia is a property of mass — it is not a force.",
           "Always draw the free-body diagram before computing.",
           "Motion questions reduce to: list forces → resolve → apply F = m·a."],
    deep:["Resolve all forces along and perpendicular to the motion; acceleration exists only along the net force.",
          "For connected bodies on a pulley, apply F = m·a to each body and solve the system together.",
          "Friction and tension are constraint forces: their direction is set by the tendency of motion."],
    formulas:["F<sub>net</sub> = m·a","Weight W = m·g","Impulse = F·Δt = Δp"],
    conceptNodes:[
      { label:"Free-Body Diagram", detail:"Isolate the body and draw every real external force acting ON it." },
      { label:"Net Force (ΣF)", detail:"Add forces as vectors — opposing forces subtract!" },
      { label:"F_net = m·a", detail:"Acceleration always points in the direction of the net force." },
      { label:"3rd-Law Pairs", detail:"Equal & opposite forces acting on TWO DIFFERENT objects." }
    ],
    flashcards:[{q:"State Newton's second law",a:"F_net = m·a"}, {q:"Is inertia a force?",a:"No — it is a property of mass."},
                {q:"Third-law pairs act on…",a:"Two different bodies."}],
    misconceptions:["NL_INERTIA","NL_NETFORCE"]
  },
  "physics::Friction": {
    one:["Friction opposes relative motion or its tendency.",
         "Static friction adjusts up to f_max = μs·N; kinetic friction is f = μk·N.",
         "N is the normal force, not always equal to weight on an incline."],
    quick:["Check whether the block actually moves before using kinetic friction.",
           "On a slope: N = mg·cosθ.",
           "μk < μs, so kinetic friction is usually smaller."],
    deep:["Compare the applied force with f_max before choosing the friction model.",
          "Friction can act as a driving force (e.g. walking, rolling).",
          "Direction of friction is opposite to relative sliding between surfaces."],
    formulas:["f_max = μs·N","f_k = μk·N","N = mg·cosθ (incline)"],
    conceptNodes:[
      { label:"Relative Motion", detail:"Friction opposes slipping between surfaces in contact." },
      { label:"Normal Force (N)", detail:"Flat surface: N = mg. Incline: N = mg·cosθ." },
      { label:"Static Limit μs·N", detail:"If F_applied ≤ μs·N, block stays still and f_s = F_applied." },
      { label:"Kinetic μk·N", detail:"Once sliding begins, friction stays steady at μk·N." }
    ],
    flashcards:[{q:"Direction of kinetic friction",a:"Opposite to relative sliding."},{q:"f_max = ?",a:"μs·N"},
                {q:"N on a θ-incline",a:"mg·cosθ"}],
    misconceptions:["FRIC_DIR","FRIC_LIMIT"]
  },
  "physics::Work and Energy": {
    one:["Work W = F·d·cosθ; sign follows the angle between force and displacement.",
         "Work–energy theorem: W_net = ΔKE.",
         "Energy is conserved when friction losses are accounted for."],
    quick:["Opposing force ⇒ negative work.", "KE = ½mv²; PE = mgh.", "Friction converts KE into heat."],
    deep:["Use energy methods when forces vary or are hard to compute directly.",
          "For conservative forces, define a potential energy and track its exchange with KE.",
          "Power P = dW/dt = F·v for constant force."],
    formulas:["W = F·d·cosθ","KE = ½mv²","PE = mgh","P = F·v"],
    conceptNodes:[
      { label:"Angle θ", detail:"θ = 0° gives +F·d; θ = 90° gives 0; θ = 180° gives −F·d." },
      { label:"Kinetic Energy", detail:"Scalar ½mv² — do NOT confuse with vector momentum mv!" },
      { label:"Work-Energy", detail:"Total work done equals the change in kinetic energy." },
      { label:"Heat Loss", detail:"Non-conservative friction turns mechanical energy into thermal energy." }
    ],
    flashcards:[{q:"Work–energy theorem",a:"W_net = ΔKE"},{q:"KE formula",a:"½ m v²"},{q:"Unit of energy",a:"Joule (J)"}],
    misconceptions:["WE_SIGN","WE_KE_MOM","WE_CONSERVE"]
  },
  "physics::Circular Motion": {
    one:["Uniform circular motion needs a net inward (centripetal) force.",
         "a_c = v²/r = ω²r; centripetal force = mv²/r.",
         "In vertical circles gravity joins the tension in providing the centripetal force."],
    quick:["Never forget to square the speed.", "Centrifugal force exists only in a rotating frame.",
           "At the top of a vertical circle: T + mg = mv²/r."],
    deep:["Tangential and centripetal accelerations are perpendicular and independent.",
          "Minimum speed at the top of a loop (T→0): v = √(gr).",
          "Banked roads balance friction and the normal component for the required centripetal force."],
    formulas:["a_c = v²/r = ω²r","F_c = m v²/r","v = ωr","v_min(top) = √(gr)"],
    conceptNodes:[
      { label:"Speed Squared (v²)", detail:"Doubling speed quadruples centripetal acceleration: a_c = v²/r." },
      { label:"Inward Net Force", detail:"Centripetal force isn't a new force — it's the net inward ΣF." },
      { label:"Top of Vertical Loop", detail:"Both T and mg point down toward centre: T + mg = mv²/r." },
      { label:"Bottom of Loop", detail:"T points in, mg points out: T − mg = mv²/r." }
    ],
    flashcards:[{q:"Centripetal acceleration",a:"v²/r"},{q:"Centrifugal force is real in…",a:"A rotating (non-inertial) frame."},
                {q:"v_min at top of loop",a:"√(g r)"}],
    misconceptions:["CIRC_VSQ","CIRC_CENTRI","CIRC_TENSION"]
  },
  "mathematics::Linear Equations": {
    one:["An equation is a balance — do the same operation to both sides.",
         "To isolate x, undo operations in reverse order (addition/subtraction, then multiplication/division).",
         "A term crossing the equals sign changes its sign."],
    quick:["Simplify brackets first.", "Keep variables on one side, constants on the other.", "Always verify by substitution."],
    deep:["For equations like 5x − 3 = 2x + 9, collect like terms: 3x = 12 → x = 4.",
          "Fractions: multiply through by the LCM to clear denominators.",
          "Check for extraneous solutions after squaring or dividing."],
    formulas:["If a = b then a + c = b + c","a(x − b) = ax − ab","Solve ax + b = c → x = (c − b)/a"],
    conceptNodes:[
      { label:"Expand Brackets", detail:"Multiply the outside factor into EVERY term inside: a(x−b) = ax−ab." },
      { label:"Transpose Terms", detail:"Moving a term across '=' flips + to − and − to +." },
      { label:"Isolate Variable", detail:"Divide both sides by the coefficient of x as the final step." },
      { label:"Substitute Back", detail:"Plug your x into the original equation to verify LHS = RHS." }
    ],
    flashcards:[{q:"2x + 5 = 15 ⇒ x =",a:"5"},{q:"Moving a term across '=' …",a:"…flips its sign."},
                {q:"Check a solution by…",a:"Substituting it back into the equation."}],
    misconceptions:["ALG_ISO_VAR","ALG_SIGN_ERROR","ALG_DISTRIBUTE"]
  },
  "mathematics::Fractions & Ratio": {
    one:["To add/subtract fractions, first find a common denominator.",
         "To multiply, multiply numerators and denominators straight across.",
         "To divide by a fraction, multiply by its reciprocal."],
    quick:["Never add numerators and denominators directly.", "Cancel common factors before multiplying.", "Convert mixed numbers to improper fractions first."],
    deep:["Ratios compare quantities of the same kind; scale both parts by the same factor.",
          "A proportion a/b = c/d gives ad = bc (cross-multiplication).",
          "Percentages are fractions with denominator 100 — convert before operating."],
    formulas:["a/b + c/d = (ad + bc)/bd","a/b × c/d = ac/bd","a/b ÷ c/d = ad/bc"],
    conceptNodes:[
      { label:"Common Denominator", detail:"Addition & subtraction require equal slice sizes (LCM of denominators)." },
      { label:"Multiply Straight", detail:"Multiply top×top and bottom×bottom, then reduce by GCD." },
      { label:"Reciprocal Divide", detail:"Dividing by c/d is identical to multiplying by d/c." },
      { label:"Lowest Terms", detail:"Always divide numerator & denominator by their GCD." }
    ],
    flashcards:[{q:"1/2 + 1/3",a:"5/6"},{q:"3/4 × 8/9",a:"2/3"},{q:"Divide by a fraction = …",a:"Multiply by its reciprocal."}],
    misconceptions:["FRACTION_OP"]
  },
  "chemistry::Mole Concept & Molarity": {
    one:["1 mole = 6.022 × 10²³ particles (Avogadro's number).",
         "Number of moles n = given mass (g) ÷ molar mass (g/mol).",
         "Molarity M = moles of solute ÷ volume of solution in LITRES."],
    quick:["Always convert mL to L (÷ 1000) before computing molarity.",
           "Molar mass of H₂O = 18 g/mol; CO₂ = 44 g/mol; NaCl = 58.5 g/mol.",
           "Dilution keeps moles constant: M₁V₁ = M₂V₂."],
    deep:["Track units explicitly: (g) ÷ (g/mol) = mol.",
          "For concentration conversions, start from 1 L of solution and find solute moles first.",
          "Mass % and molality depend on solvent/solution mass, whereas molarity depends on temperature-sensitive volume."],
    formulas:["n = m / M","M = n / V(L)","M₁V₁ = M₂V₂","N = n × N_A"],
    conceptNodes:[
      { label:"Molar Mass (M)", detail:"Sum atomic masses in g/mol (e.g. H₂O = 2×1 + 16 = 18 g/mol)." },
      { label:"Moles (n = m/M)", detail:"Divide mass by molar mass — never invert to M/m!" },
      { label:"Volume in Litres", detail:"Convert 250 mL → 0.25 L or 500 mL → 0.5 L before dividing." },
      { label:"Molarity (M = n/V)", detail:"Moles per litre of total solution (mol/L)." }
    ],
    flashcards:[{q:"n = mass / ?",a:"Molar mass (M)"},{q:"500 mL in litres",a:"0.5 L"},{q:"Dilution equation",a:"M₁V₁ = M₂V₂"}],
    misconceptions:["CHEM_MOLE_MASS","CHEM_MOLARITY_VOL"]
  },
  "chemistry::Stoichiometry & pH": {
    one:["A balanced equation gives exact mole ratios between reactants and products.",
         "Limiting reagent runs out first and sets the maximum product yield.",
         "pH = −log₁₀[H⁺]: lower pH means higher acidity."],
    quick:["Balance atoms before applying mole ratios.",
           "Every 1-unit drop in pH means 10× higher [H⁺].",
           "Neutral water at 25°C has pH = 7 ([H⁺] = 10⁻⁷ M)."],
    deep:["Convert all reactant amounts to moles, then divide by their stoichiometric coefficients to spot the limiting reagent.",
          "For strong acids, [H⁺] equals normality; for pH + pOH = 14 at 25°C.",
          "Percent yield = (actual yield ÷ theoretical yield) × 100%."],
    formulas:["n_B = n_A × (coeff_B / coeff_A)","pH = −log₁₀[H⁺]","pH + pOH = 14 (25°C)"],
    conceptNodes:[
      { label:"Balance First", detail:"Coefficients represent mole ratios, not mass ratios." },
      { label:"Coefficient Ratio", detail:"Scale moles using (target coeff ÷ given coeff)." },
      { label:"[H⁺] Concentration", detail:"More H⁺ ions means a STRONGER acid." },
      { label:"pH = −log[H⁺]", detail:"Inverse log scale: pH 2 is 1000× more acidic than pH 5." }
    ],
    flashcards:[{q:"2H₂ + O₂ → 2H₂O: 3 mol O₂ gives…",a:"6 mol H₂O"},{q:"pH 2 vs pH 5: stronger acid?",a:"pH 2 (1000× higher [H⁺])"},{q:"pH + pOH (25°C) =",a:"14"}],
    misconceptions:["CHEM_STOICH_RATIO","CHEM_PH_SCALE"]
  }
};
