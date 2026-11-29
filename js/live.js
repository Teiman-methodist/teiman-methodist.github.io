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
  let app = null;
  function init() {
    if (!window.firebase) return null;
    if (!app) app = firebase.apps.length ? firebase.app() : firebase.initializeApp(config);
    return app;
  }
  function computeSummary(list) {
    const ev = {};
    EVENTS.forEach(e => ev[e] = { days: Object.fromEntries(DAYS.map(d => [d, 0])), unassigned: 0, total: 0, count: 0 });
    list.forEach(x => {
      if (x.status !== "ok" || !ev[x.event]) return;
      const b = ev[x.event], a = Number(x.amount) || 0;
      if (b.days[x.day] !== undefined) b.days[x.day] += a; else b.unassigned += a;
      b.total += a; b.count++;
    });
    return { events: ev, updatedAt: new Date().toISOString() };
  }
  /* Saturday annual-harvest advance payments, by team-list number (no names) */
  function computeSaturday(list) {
    const groups = {};
    list.filter(x => x.status === "ok" && x.event === "annual" && x.day === "sat").forEach(x => {
      const no = (x.memberNo && String(x.memberNo).trim()) || "group";
      (groups[no] = groups[no] || []).push({ date: x.date || "", amount: Number(x.amount) || 0 });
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
  return { config, DAYS, EVENTS, init, computeSummary, computeSaturday, watchPublic };
})();
