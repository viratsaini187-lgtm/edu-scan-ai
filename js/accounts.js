/* EDU-SCAN AI — Local Account System (offline, browser-only).
   Profiles live in localStorage. Passwords are stored as a salted one-way hash
   (djb2/fnv-style — fine for an offline demo, NOT cryptographic security).
   Each member gets a private data namespace for progress, copilot & extras.
   Guests (and signed-out visitors) share the legacy un-namespaced keys. */
window.EDU = window.EDU || {};

EDU.Accounts = (function () {
  const ACCOUNTS_KEY = "eduscan_accounts_v2";
  const SESSION_KEY = "eduscan_session_v2";
  const NAMESPACED = ["eduscan_progress_v1", "eduscan_copilot_v1", "eduscan_extras_v1"];
  const GOALS = ["JEE / NEET", "Class 11–12 Boards", "Foundation (Class 8–10)", "CUET / Competitive", "Self-learner"];

  let accounts = loadAccounts();
  let session = loadSession();

  function loadAccounts() {
    try { const a = JSON.parse(localStorage.getItem(ACCOUNTS_KEY)); if (Array.isArray(a)) return a; } catch (e) {}
    return [];
  }
  function loadSession() {
    try { const s = JSON.parse(localStorage.getItem(SESSION_KEY)); if (s && (s.guest || s.id)) return s; } catch (e) {}
    return null;
  }
  function saveAccounts() { try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts)); } catch (e) {} }
  function saveSession() { try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) {} }

  function hashPass(salt, pw) {
    const str = salt + "::" + pw;
    let h1 = 0x811c9dc5, h2 = 5381;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 ^= c; h1 = Math.imul(h1, 0x01000193);
      h2 = (((h2 << 5) + h2 + c) ^ (h1 >>> 8)) >>> 0;
    }
    return (h1 >>> 0).toString(36) + "-" + h2.toString(36);
  }
  function uid() {
    return "u_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function normEmail(e) { return String(e || "").trim().toLowerCase(); }

  const guest = () => ({ id: "guest", guest: true, name: "Guest Explorer", email: "", target: "JEE / NEET", createdAt: Date.now() });

  function current() {
    if (!session) return null;
    if (session.guest) return guest();
    const u = accounts.find(a => a.id === session.id);
    if (!u) { session = null; saveSession(); return null; }
    return u;
  }
  function isMember() { const u = current(); return !!(u && !u.guest); }
  function isGuest() { return !!(session && session.guest); }
  function needsAuth() { return !session; }

  /* Dynamic storage key: members get their own namespace, guests use legacy keys. */
  function dataKey(base) {
    const u = current();
    if (!u || u.guest) return base;
    return base + "::" + u.id;
  }

  function list() {
    return accounts.map(a => ({ id: a.id, name: a.name, email: a.email, target: a.target, createdAt: a.createdAt }));
  }

  function signup({ name, email, password, target, importGuest }) {
    name = String(name || "").trim();
    email = normEmail(email);
    password = String(password || "");
    if (name.length < 2) return { ok: false, error: "Please enter your name (at least 2 characters)." };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Please enter a valid email address." };
    if (password.length < 4) return { ok: false, error: "Password should be at least 4 characters." };
    if (accounts.some(a => normEmail(a.email) === email)) return { ok: false, error: "An account with this email already exists on this device — sign in instead." };
    const salt = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    const user = {
      id: uid(), name, email, target: target || GOALS[0],
      salt, passHash: hashPass(salt, password), createdAt: Date.now(),
      prefs: null
    };
    accounts.push(user);
    saveAccounts();
    if (importGuest) {
      try {
        NAMESPACED.forEach(base => {
          const raw = localStorage.getItem(base);
          if (raw) localStorage.setItem(base + "::" + user.id, raw);
        });
      } catch (e) {}
    }
    session = { id: user.id };
    saveSession();
    return { ok: true, user };
  }

  function login(email, password) {
    email = normEmail(email);
    const user = accounts.find(a => normEmail(a.email) === email);
    if (!user) return { ok: false, error: "No profile with that email on this device. Create one below." };
    if (hashPass(user.salt, String(password || "")) !== user.passHash) return { ok: false, error: "That password doesn't match. Try again." };
    session = { id: user.id };
    saveSession();
    return { ok: true, user };
  }

  function continueAsGuest() {
    session = { guest: true };
    saveSession();
    return guest();
  }

  function logout() {
    session = null;
    saveSession();
  }

  function update(patch) {
    const u = current();
    if (!u || u.guest) return false;
    if (typeof patch.name === "string" && patch.name.trim().length >= 2) u.name = patch.name.trim();
    if (typeof patch.target === "string" && patch.target) u.target = patch.target;
    saveAccounts();
    return true;
  }

  function deleteAccount(id) {
    const u = current();
    if (!u || u.guest || u.id !== id) return false;
    accounts = accounts.filter(a => a.id !== id);
    saveAccounts();
    NAMESPACED.forEach(base => { try { localStorage.removeItem(base + "::" + id); } catch (e) {} });
    session = null; saveSession();
    return true;
  }

  function initials(name) {
    return String(name || "G").trim().split(/\s+/).slice(0, 2).map(w => w[0].toUpperCase()).join("") || "G";
  }
  /* avatar gradient index 0..5 */
  function tone(name) {
    let h = 0; const s = String(name || "x");
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h % 6;
  }

  return {
    GOALS, current, isMember, isGuest, needsAuth, dataKey, list,
    signup, login, continueAsGuest, logout, update, deleteAccount, initials, tone,
    refresh: () => { accounts = loadAccounts(); session = loadSession(); }
  };
})();
