/* Teiman Harvest — shared live-data helpers (Firebase). Public pages read only the
   "public" documents; full records with names live in "entries" (secretary only). */
window.TH = (function () {
  const config = {
    apiKey: "AIzaSyB7mypGNZncGCOom6CWSgOr8G2vf8QNA7I",
    authDomain: "teiman-harvest.firebaseapp.com",
    projectId: "teiman-harvest",
    storageBucket: "teiman-harvest.firebasestorage.app",
    messagingSenderId: "184288436220",
    appId: "1:184288436220:web:9cbf1c5c59f2eb9be0dc79"
  };
  const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  const EVENTS = ["launch", "youth", "men", "women", "annual"];
  /* Harvest-day counting categories (Annual Harvest, Sunday 6 Dec 2026). "day" = must be tied to a day born. */
  const HARVEST_DAY = "2026-12-06";
  const CATS = [
    { k: "chair", n: "Chairman, Co-Chairpersons & Supporters" },
    { k: "envelope", n: "Day-Born Envelopes", day: true },
    { k: "levy", n: "Organisational Levies", org: true },
    { k: "appeal", n: "Appeal for Funds (Day-Born)", day: true },
    { k: "offertory", n: "Offertory", day: true },
    { k: "song", n: "Song Ministration", single: true },
    { k: "digital", n: "MoMo, Bank Transfer & USSD", method: true },
    { k: "pledge", n: "Pledges (promised, not yet paid)" },
    { k: "other", n: "Other" },
    /* Not a counting-pad button: payments keyed in "Add a payment" (with a receipt) dated harvest day */
    { k: "receipt", n: "Payments with receipts (today)", hidden: true }
  ];
  const METHODS = ["MoMo", "Bank Transfer", "USSD Code"];
  const ORGS = ["Women's Fellowship", "Men's Fellowship", "Choir", "Singing Band", "Guild", "MYF", "SUWMA", "Sunday School"];
  /* A record counts unless it is flagged "Needs checking". Older/imported records may have no status
     (or "OK", "counted"), and amounts may be text like "1,200" — count those too. */
  const counted = x => String(x.status || "ok").trim().toLowerCase() !== "check";
  const amt = v => { const n = Number(String(v ?? "").replace(/[^0-9.\-]/g, "")); return isFinite(n) ? n : 0; };
  const norm = (v, list) => { const t = String(v || "").trim().toLowerCase(); return list.find(k => t === k || t.startsWith(k)) || t; };
  let app = null;
  function init() {
    if (!window.firebase) return null;
    if (!app) app = firebase.apps.length ? firebase.app() : firebase.initializeApp(config);
    return app;
  }
  function computeSummary(list) {
    const ev = {};
    EVENTS.forEach(e => ev[e] = { days: Object.fromEntries(DAYS.map(d => [d, 0])), unassigned: 0, total: 0, count: 0 });
    /* What was received on harvest day itself, split by category and by day born */
    const hd = { days: Object.fromEntries(DAYS.map(d => [d, 0])), unassigned: 0, total: 0, count: 0,
      cats: Object.fromEntries(CATS.map(c => [c.k, 0])), orgs: Object.fromEntries(ORGS.map(o => [o, 0])), methods: Object.fromEntries(METHODS.map(m => [m, 0])), pledged: 0, pledgeCount: 0 };
    list.forEach(x => {
      if (!counted(x)) return;
      const a = amt(x.amount);
      x = { ...x, day: norm(x.day, DAYS), event: norm(x.event, EVENTS) };
      if (x.cat === "pledge") { hd.pledged += a; hd.pledgeCount++; return; } /* promises are shown, not counted as money received */
      /* A receipted payment for the Annual Harvest dated harvest day also counts as received today */
      const hcat = x.cat || (x.event === "annual" && String(x.date || "").slice(0, 10) === HARVEST_DAY ? "receipt" : "");
      if (hcat && hd.cats[hcat] !== undefined) {
        x = { ...x, cat: hcat };
        hd.cats[x.cat] += a; hd.total += a; hd.count++;
        if (x.cat === "levy" && x.org) hd.orgs[x.org] = (hd.orgs[x.org] || 0) + a;
        if (x.cat === "digital" && x.method) hd.methods[x.method] = (hd.methods[x.method] || 0) + a;
        if (hd.days[x.day] !== undefined) hd.days[x.day] += a; else hd.unassigned += a;
      }
      if (!ev[x.event]) return;
      const b = ev[x.event];
      if (b.days[x.day] !== undefined) b.days[x.day] += a; else b.unassigned += a;
      b.total += a; b.count++;
    });
    return { events: ev, harvestDay: hd, updatedAt: new Date().toISOString() };
  }
  /* Saturday annual-harvest advance payments, by team-list number (no names) */
  function computeSaturday(list) {
    const groups = {};
    list.map(x => ({ ...x, day: norm(x.day, DAYS), event: norm(x.event, EVENTS) })).filter(x => counted(x) && x.event === "annual" && x.day === "sat" && !x.cat) /* advance payments only; harvest-day counts stay on the main board */.forEach(x => {
      const no = (x.memberNo && String(x.memberNo).trim()) || "group";
      (groups[no] = groups[no] || []).push({ date: x.date || "", amount: amt(x.amount) });
    });
    const rows = Object.keys(groups).sort((a, b) => {
      if (a === "group") return 1; if (b === "group") return -1;
      const na = parseInt(a, 10), nb = parseInt(b, 10);
      return (isNaN(na) || isNaN(nb)) ? a.localeCompare(b) : na - nb;
    }).map(no => ({ no, items: groups[no].sort((p, q) => p.date.localeCompare(q.date)) }));
    return { rows, updatedAt: new Date().toISOString() };
  }
  function watchPublic(onSummary, onSettings, onSaturday) {
    if (!init()) return;
    const db = firebase.firestore();
    if (onSummary) db.doc("public/summary").onSnapshot(s => s.exists && onSummary(s.data()), () => {});
    if (onSettings) db.doc("public/settings").onSnapshot(s => s.exists && onSettings(s.data()), () => {});
    if (onSaturday) db.doc("public/saturday").onSnapshot(s => s.exists && onSaturday(s.data()), () => {});
  }
  return { config, counted, amt, DAYS, EVENTS, CATS, ORGS, METHODS, HARVEST_DAY, init, computeSummary, computeSaturday, watchPublic };
})();
