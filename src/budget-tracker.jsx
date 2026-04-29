import { useState, useEffect, useCallback } from "react";

// ── Constants ────────────────────────────────────────────────────────────────
const AED_TO_GBP = 0.21;
const STORAGE_KEY = "budget_tracker_v2";

const DEFAULT_CATEGORIES = [
  { id: "fitout",   label: "Fit-out & Decor",     color: "#00ffe7", bg: "#001a17",
    items: ["Flooring","Wall finishes & paint","Ceiling & lighting fixtures","Window treatments","Decorative plants & props","General decor"] },
  { id: "branding", label: "Branding & Signage",  color: "#ff2cf6", bg: "#1a0019",
    items: ["Logo & brand identity","External signage","Internal signage","Printed materials","Packaging & wrapping","Photography"] },
  { id: "tech",     label: "Tech & Software",     color: "#3d9dff", bg: "#00071a",
    items: ["Mac Mini setup","POS system","Website build","Booking software","Accounting software","Other tech"] },
  { id: "studio",   label: "Studio Space",        color: "#ffe600", bg: "#1a1700",
    items: ["Security deposit","First month rent","Legal & contract fees","Insurance","Utilities setup","Cleaning & prep"] },
  { id: "marketing", label: "Marketing & Launch",  color: "#ff7849", bg: "#1a0a00",
    items: ["Social media setup","Launch event","PR & outreach","Paid advertising","Influencer partnerships","Content creation"] },
  { id: "operations", label: "Operations & Admin", color: "#a78bfa", bg: "#0d0a1a",
    items: ["Business registration","Accountant fees","Staff uniforms","Training & onboarding","Office supplies","Miscellaneous"] },
];

const STATUSES     = ["Quoted", "Pending", "Paid"];
const STATUS_COLORS = { Quoted: "#3d9dff", Pending: "#ffe600", Paid: "#00ffe7" };
const MONTHS       = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// ── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (val, cur) =>
  cur === "AED"
    ? `AED ${Math.round(val || 0).toLocaleString()}`
    : `£${Math.round((val || 0) * AED_TO_GBP).toLocaleString()}`;

const rowBg = (est, act) => {
  if (!act || !est) return "transparent";
  const r = act / est;
  if (r <= 0.9) return "#001a10";
  if (r <= 1.0) return "#1a1500";
  return "#1a0005";
};

const initRow = () => ({
  estimated: "", actual: "", note: "", quoteRef: "",
  supplier: "", status: "Quoted", done: false, timeline: ""
});

const buildInitActuals = (cats) => {
  const out = {};
  cats.forEach(cat => cat.items.forEach(item => { out[`${cat.id}_${item}`] = initRow(); }));
  return out;
};

// ── Persist / Load ───────────────────────────────────────────────────────────
const load = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || null; } catch { return null; }
};
const save = (state) => {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
};

// ── Subcomponents ─────────────────────────────────────────────────────────────

const css = String.raw;

const GLOBAL_STYLES = css`
  @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Syne:wght@400;600;700;800&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  :root {
    --bg:        #04040e;
    --surface:   #08081a;
    --surface2:  #0d0d22;
    --border:    rgba(255,255,255,0.06);
    --text:      #dde4ff;
    --muted:     #4a5a80;
    --dim:       #232840;
    --accent:    #00ffe7;
    --font-head: 'Syne', sans-serif;
    --font-mono: 'DM Mono', monospace;
  }

  input, select, button, textarea {
    font-family: var(--font-mono);
  }

  input[type=number]::-webkit-inner-spin-button,
  input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; }

  ::-webkit-scrollbar { width: 4px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: var(--dim); border-radius: 2px; }

  ::selection { background: #00ffe720; color: #fff; }

  .fade-in { animation: fadeIn 0.35s ease forwards; }
  @keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }

  .input-ghost {
    width: 100%;
    background: transparent;
    border: none;
    outline: none;
    color: var(--text);
    font-family: var(--font-mono);
    font-size: 12px;
  }
  .input-ghost::placeholder { color: var(--muted); }

  .cell-input {
    width: 100%;
    padding: 5px 8px;
    background: var(--surface2);
    border: 1px solid var(--border);
    border-radius: 5px;
    color: var(--text);
    font-family: var(--font-mono);
    font-size: 12px;
    outline: none;
    transition: border-color 0.15s, box-shadow 0.15s;
  }
  .cell-input::placeholder { color: var(--muted); }
  .cell-input:focus { border-color: rgba(255,255,255,0.18); box-shadow: 0 0 0 2px rgba(255,255,255,0.04); }

  .cell-select {
    width: 100%;
    padding: 5px 6px;
    background: var(--surface2);
    border: 1px solid var(--border);
    border-radius: 5px;
    color: var(--muted);
    font-family: var(--font-mono);
    font-size: 11px;
    outline: none;
    cursor: pointer;
    appearance: none;
  }

  .tab-btn {
    padding: 7px 18px;
    border: 1px solid rgba(255,255,255,0.08);
    cursor: pointer;
    background: transparent;
    color: var(--muted);
    font-family: var(--font-head);
    font-size: 11px;
    letter-spacing: 1.5px;
    text-transform: uppercase;
    transition: all 0.18s;
  }
  .tab-btn:hover { color: var(--text); }
  .tab-btn.active {
    background: var(--text);
    color: var(--bg);
    font-weight: 700;
    border-color: transparent;
  }
  .tab-btn:first-child { border-radius: 4px 0 0 4px; }
  .tab-btn:last-child  { border-radius: 0 4px 4px 0; }
  .tab-btn + .tab-btn  { border-left: none; }

  .icon-btn {
    background: transparent;
    border: 1px solid var(--border);
    border-radius: 4px;
    color: var(--muted);
    cursor: pointer;
    font-size: 11px;
    padding: 3px 8px;
    font-family: var(--font-mono);
    transition: all 0.15s;
  }
  .icon-btn:hover { color: var(--text); border-color: rgba(255,255,255,0.15); }

  .add-btn {
    background: transparent;
    border: 1px dashed rgba(255,255,255,0.1);
    border-radius: 4px;
    color: var(--muted);
    cursor: pointer;
    font-size: 11px;
    padding: 4px 12px;
    font-family: var(--font-mono);
    letter-spacing: 0.5px;
    transition: all 0.15s;
  }
  .add-btn:hover { color: var(--text); border-color: rgba(255,255,255,0.2); }
`;

// ── Donut ────────────────────────────────────────────────────────────────────
const DonutChart = ({ categories, actuals, customItems, currency }) => {
  const size = 150, r = 55, cx = 75, cy = 75;
  const getAct = (cat) => {
    const keys = [
      ...cat.items.map(i => `${cat.id}_${i}`),
      ...Object.keys(customItems).filter(k => k.startsWith(`${cat.id}_custom_`))
    ];
    return keys.reduce((s, k) => s + (parseFloat(actuals[k]?.actual) || 0), 0);
  };
  const totals = categories.map(c => ({ ...c, val: getAct(c) }));
  const grand  = totals.reduce((s, c) => s + c.val, 0);

  if (!grand) return (
    <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 4 }}>
      <div style={{ width: 40, height: 40, border: "1px solid var(--dim)", borderRadius: "50%" }} />
      <span style={{ fontSize: 10, color: "var(--muted)", letterSpacing: 1 }}>NO DATA</span>
    </div>
  );

  let angle = -Math.PI / 2;
  const slices = totals.map(cat => {
    const a = (cat.val / grand) * 2 * Math.PI;
    const x1 = cx + r * Math.cos(angle), y1 = cy + r * Math.sin(angle);
    angle += a;
    const x2 = cx + r * Math.cos(angle), y2 = cy + r * Math.sin(angle);
    return { ...cat, d: `M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${a > Math.PI ? 1 : 0},1 ${x2},${y2} Z`, a };
  });

  return (
    <svg width={size} height={size}>
      {slices.map(s => s.a > 0.01 && (
        <path key={s.id} d={s.d} fill={s.color} opacity={0.9} stroke="#04040e" strokeWidth={2} />
      ))}
      <circle cx={cx} cy={cy} r={r * 0.52} fill="#04040e" />
      <text x={cx} y={cy - 7} textAnchor="middle" fontSize={9} fill="var(--muted)" fontFamily="'DM Mono', monospace" letterSpacing={1}>SPENT</text>
      <text x={cx} y={cy + 10} textAnchor="middle" fontSize={15} fill="var(--text)" fontFamily="'Syne', sans-serif" fontWeight="700">
        {currency === "AED" ? `${Math.round(grand / 1000)}k` : `£${Math.round(grand * AED_TO_GBP / 1000)}k`}
      </text>
    </svg>
  );
};

// ── Timeline ─────────────────────────────────────────────────────────────────
const TimelineView = ({ actuals, customItems, categories, currency }) => {
  const events = [];
  categories.forEach(cat => {
    const all = [
      ...cat.items.map(item => ({ key: `${cat.id}_${item}`, label: item })),
      ...Object.keys(customItems).filter(k => k.startsWith(`${cat.id}_custom_`)).map(k => ({ key: k, label: customItems[k] || "—" }))
    ];
    all.forEach(({ key, label }) => {
      const row = actuals[key];
      if (row?.timeline !== "" && row?.timeline !== undefined) {
        events.push({ label, cat, month: parseInt(row.timeline), amount: parseFloat(row.estimated) || 0, status: row.status || "Quoted" });
      }
    });
  });
  events.sort((a, b) => a.month - b.month);

  if (!events.length) return (
    <div style={{ padding: "40px 24px", textAlign: "center", color: "var(--muted)", fontSize: 12, letterSpacing: 1 }}>
      SET EXPECTED MONTHS ON LINE ITEMS TO POPULATE THIS VIEW
    </div>
  );

  return (
    <div style={{ padding: "20px 24px" }}>
      {MONTHS.map((m, mi) => {
        const me = events.filter(e => e.month === mi);
        if (!me.length) return null;
        const total = me.reduce((s, e) => s + e.amount, 0);
        return (
          <div key={m} style={{ display: "flex", gap: 20, marginBottom: 20 }}>
            <div style={{ width: 36, flexShrink: 0, paddingTop: 2 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "var(--muted)", letterSpacing: 2, fontFamily: "var(--font-head)" }}>{m.toUpperCase()}</div>
              <div style={{ width: 1, background: "var(--dim)", margin: "6px auto 0", minHeight: 16 }} />
            </div>
            <div style={{ flex: 1 }}>
              {me.map((e, i) => (
                <div key={i} style={{
                  background: "var(--surface)", borderLeft: `2px solid ${e.cat.color}`,
                  borderRadius: "0 6px 6px 0", padding: "9px 14px", marginBottom: 5,
                  display: "flex", justifyContent: "space-between", alignItems: "center",
                }}>
                  <div>
                    <span style={{ fontSize: 12, color: "var(--text)" }}>{e.label}</span>
                    <span style={{ fontSize: 10, color: "var(--muted)", marginLeft: 10, letterSpacing: 0.5 }}>{e.cat.label.toUpperCase()}</span>
                  </div>
                  <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    <span style={{ fontSize: 10, background: STATUS_COLORS[e.status] + "18", color: STATUS_COLORS[e.status], padding: "2px 8px", borderRadius: 3, letterSpacing: 1, fontWeight: 600 }}>{e.status.toUpperCase()}</span>
                    <span style={{ fontSize: 12, color: "var(--text)" }}>{fmt(e.amount, currency)}</span>
                  </div>
                </div>
              ))}
              <div style={{ fontSize: 10, color: "var(--muted)", textAlign: "right", marginTop: 3, letterSpacing: 0.5 }}>
                MONTH TOTAL — {fmt(total, currency)}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ── Export ────────────────────────────────────────────────────────────────────
const exportCSV = (categories, actuals, customItems, itemLabels, catLabels, currency) => {
  const rows = [["Category","Item","Supplier","Estimated","Actual","Status","Month","Quote Ref","Notes","Done"]];
  categories.forEach(cat => {
    const items = [
      ...cat.items.map(i => ({ key: `${cat.id}_${i}`, label: itemLabels[`${cat.id}_${i}`] ?? i })),
      ...Object.keys(customItems).filter(k => k.startsWith(`${cat.id}_custom_`)).map(k => ({ key: k, label: customItems[k] || "" }))
    ];
    items.forEach(({ key, label }) => {
      const r = actuals[key] || {};
      const mo = r.timeline !== "" && r.timeline !== undefined ? MONTHS[parseInt(r.timeline)] : "";
      rows.push([
        catLabels[cat.id] ?? cat.label, label, r.supplier || "",
        r.estimated || "0", r.actual || "0",
        r.status || "Quoted", mo, r.quoteRef || "", r.note || "",
        r.done ? "Yes" : "No"
      ]);
    });
  });
  const csv = rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  a.download = `budget-tracker-${new Date().toISOString().slice(0,10)}.csv`; a.click();
};

const exportJSON = (state) => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  a.download = `budget-tracker-${new Date().toISOString().slice(0,10)}.json`; a.click();
};

// ── Main Component ────────────────────────────────────────────────────────────
export default function BudgetTracker() {
  const [pageTitle,     setPageTitle]     = useState("Setup Budget Planner");
  const [pageSubtitle,  setPageSubtitle]  = useState("Studio Launch");
  const [totalBudget,   setTotalBudget]   = useState(200000);
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput,   setBudgetInput]   = useState("200000");
  const [currency,      setCurrency]      = useState("AED");
  const [activeTab,     setActiveTab]     = useState("tracker");
  const [categories,    setCategories]    = useState(DEFAULT_CATEGORIES);
  const [expanded,      setExpanded]      = useState({ fitout: true });
  const [customItems,   setCustomItems]   = useState({});
  const [itemLabels,    setItemLabels]    = useState({});
  const [catLabels,     setCatLabels]     = useState({});
  const [actuals,       setActuals]       = useState(() => buildInitActuals(DEFAULT_CATEGORIES));
  const [loaded,        setLoaded]        = useState(false);

  // ── Load from localStorage on mount
  useEffect(() => {
    const s = load();
    if (s) {
      if (s.pageTitle)    setPageTitle(s.pageTitle);
      if (s.pageSubtitle) setPageSubtitle(s.pageSubtitle);
      if (s.totalBudget)  setTotalBudget(s.totalBudget);
      if (s.currency)     setCurrency(s.currency);
      if (s.categories)   setCategories(s.categories);
      if (s.expanded)     setExpanded(s.expanded);
      if (s.customItems)  setCustomItems(s.customItems);
      if (s.itemLabels)   setItemLabels(s.itemLabels);
      if (s.catLabels)    setCatLabels(s.catLabels);
      if (s.actuals)      setActuals(s.actuals);
    }
    setLoaded(true);
  }, []);

  // ── Persist on every change
  useEffect(() => {
    if (!loaded) return;
    save({ pageTitle, pageSubtitle, totalBudget, currency, categories, expanded, customItems, itemLabels, catLabels, actuals });
  }, [pageTitle, pageSubtitle, totalBudget, currency, categories, expanded, customItems, itemLabels, catLabels, actuals, loaded]);

  // ── Actuals helpers
  const update = useCallback((key, field, value) => {
    setActuals(p => ({ ...p, [key]: { ...p[key], [field]: value } }));
  }, []);

  const addCustomItem = (catId) => {
    const id = `${catId}_custom_${Date.now()}`;
    setActuals(p => ({ ...p, [id]: initRow() }));
    setCustomItems(p => ({ ...p, [id]: "" }));
  };

  const deleteItem = (key) => {
    setActuals(p => { const n = { ...p }; delete n[key]; return n; });
    setCustomItems(p => { const n = { ...p }; delete n[key]; return n; });
    setItemLabels(p => { const n = { ...p }; delete n[key]; return n; });
  };

  // ── Category helpers
  const addCategory = () => {
    const id = `cat_${Date.now()}`;
    const COLORS = ["#a78bfa","#fb923c","#34d399","#f472b6","#60a5fa"];
    const color = COLORS[categories.length % COLORS.length];
    const newCat = { id, label: "", color, bg: "#0a0a1a", items: [] };
    setCategories(p => [...p, newCat]);
    setExpanded(p => ({ ...p, [id]: true }));
  };

  const deleteCategory = (catId) => {
    setCategories(p => p.filter(c => c.id !== catId));
    setExpanded(p => { const n = { ...p }; delete n[catId]; return n; });
    // remove all associated actuals
    setActuals(p => {
      const n = { ...p };
      Object.keys(n).forEach(k => { if (k.startsWith(catId + "_")) delete n[k]; });
      return n;
    });
    setCustomItems(p => {
      const n = { ...p };
      Object.keys(n).forEach(k => { if (k.startsWith(catId + "_")) delete n[k]; });
      return n;
    });
  };

  const getCatItems = (cat) => [
    ...cat.items.map(item => ({ key: `${cat.id}_${item}`, label: itemLabels[`${cat.id}_${item}`] ?? item, custom: false, builtin: true })),
    ...Object.keys(customItems).filter(k => k.startsWith(`${cat.id}_custom_`)).map(k => ({ key: k, label: customItems[k], custom: true, builtin: false })),
  ];

  const catTotals = (cat) => {
    const items = getCatItems(cat);
    return {
      est: items.reduce((s, i) => s + (parseFloat(actuals[i.key]?.estimated) || 0), 0),
      act: items.reduce((s, i) => s + (parseFloat(actuals[i.key]?.actual)    || 0), 0),
    };
  };

  const grandEst  = categories.reduce((s, c) => s + catTotals(c).est, 0);
  const grandAct  = categories.reduce((s, c) => s + catTotals(c).act, 0);
  const remaining = totalBudget - grandAct;
  const progress  = Math.min((grandAct / totalBudget) * 100, 100);
  const disp      = (v) => fmt(v, currency);

  const fullState = { pageTitle, pageSubtitle, totalBudget, currency, categories, expanded, customItems, itemLabels, catLabels, actuals };

  if (!loaded) return null;

  return (
    <>
      <style>{GLOBAL_STYLES}</style>
      <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)", WebkitFontSmoothing: "antialiased" }}>

        {/* ── HEADER ── */}
        <header style={{ background: "var(--surface)", borderBottom: "1px solid var(--border)", padding: "28px 24px 24px" }}>
          <div style={{ maxWidth: 760, margin: "0 auto" }}>

            {/* Title block */}
            <div style={{ marginBottom: 22 }}>
              <input
                value={pageSubtitle}
                onChange={e => setPageSubtitle(e.target.value)}
                className="input-ghost"
                placeholder="Project subtitle"
                style={{ fontSize: 10, letterSpacing: 4, color: "var(--muted)", textTransform: "uppercase", marginBottom: 8, fontFamily: "var(--font-head)", fontWeight: 600 }}
              />
              <input
                value={pageTitle}
                onChange={e => setPageTitle(e.target.value)}
                className="input-ghost"
                placeholder="Budget title"
                style={{ fontSize: 28, fontWeight: 800, color: "var(--text)", letterSpacing: -1, fontFamily: "var(--font-head)" }}
              />
            </div>

            {/* Controls row */}
            <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", justifyContent: "space-between" }}>

              {/* Budget */}
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 10, color: "var(--muted)", letterSpacing: 2, fontFamily: "var(--font-head)", fontWeight: 600 }}>TOTAL BUDGET</span>
                {editingBudget ? (
                  <input autoFocus type="number" value={budgetInput}
                    onChange={e => setBudgetInput(e.target.value)}
                    onBlur={() => { setTotalBudget(parseFloat(budgetInput) || 200000); setEditingBudget(false); }}
                    onKeyDown={e => { if (e.key === "Enter") { setTotalBudget(parseFloat(budgetInput) || 200000); setEditingBudget(false); } }}
                    style={{ width: 110, padding: "4px 8px", borderRadius: 4, border: "1px solid var(--accent)", fontFamily: "var(--font-mono)", fontSize: 14, background: "var(--surface2)", color: "var(--text)", outline: "none" }}
                  />
                ) : (
                  <button onClick={() => { setEditingBudget(true); setBudgetInput(String(totalBudget)); }}
                    style={{ background: "transparent", border: "none", color: "var(--text)", fontFamily: "var(--font-mono)", fontSize: 16, fontWeight: 500, cursor: "pointer", borderBottom: "1px solid var(--muted)", paddingBottom: 1 }}>
                    {currency === "AED" ? `AED ${totalBudget.toLocaleString()}` : `£${Math.round(totalBudget * AED_TO_GBP).toLocaleString()}`}
                  </button>
                )}
              </div>

              {/* Right controls */}
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                {/* Currency */}
                <div style={{ display: "flex", border: "1px solid var(--border)", borderRadius: 4, overflow: "hidden" }}>
                  {["AED","GBP"].map(c => (
                    <button key={c} onClick={() => setCurrency(c)} className="tab-btn" style={{ padding: "5px 12px", fontSize: 10, letterSpacing: 1.5, borderRadius: 0, border: "none", borderLeft: c === "GBP" ? "1px solid var(--border)" : "none" }}
                      data-active={currency === c}
                    >
                      <span style={{ color: currency === c ? "var(--bg)" : "var(--muted)", fontWeight: currency === c ? 700 : 400, background: currency === c ? "var(--text)" : "transparent", padding: "3px 8px", display: "inline-block", borderRadius: 3 }}>{c}</span>
                    </button>
                  ))}
                </div>
                {/* Export */}
                <button className="icon-btn" onClick={() => exportCSV(categories, actuals, customItems, itemLabels, catLabels, currency)}>↓ CSV</button>
                <button className="icon-btn" onClick={() => exportJSON(fullState)}>↓ JSON</button>
              </div>
            </div>

            {/* Progress */}
            <div style={{ marginTop: 20 }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--muted)", marginBottom: 6, fontFamily: "var(--font-mono)", letterSpacing: 0.3 }}>
                <span>Spent <span style={{ color: "var(--text)" }}>{disp(grandAct)}</span></span>
                <span>{progress.toFixed(1)}%</span>
                <span>Remaining <span style={{ color: "var(--text)" }}>{disp(remaining)}</span></span>
              </div>
              <div style={{ background: "var(--surface2)", borderRadius: 2, height: 3, overflow: "hidden" }}>
                <div style={{
                  height: "100%", width: `${progress}%`,
                  background: progress > 90 ? "#ff2cf6" : "linear-gradient(90deg, var(--accent), #3d9dff)",
                  transition: "width 0.4s ease"
                }} />
              </div>
              <div style={{ display: "flex", gap: 32, marginTop: 14 }}>
                {[["Estimated", grandEst], ["Actual Spent", grandAct]].map(([label, val]) => (
                  <div key={label}>
                    <div style={{ fontSize: 10, color: "var(--muted)", letterSpacing: 2, textTransform: "uppercase", fontFamily: "var(--font-head)", fontWeight: 600 }}>{label}</div>
                    <div style={{ fontSize: 20, color: "var(--text)", fontFamily: "var(--font-head)", fontWeight: 700, letterSpacing: -0.5 }}>{disp(val)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </header>

        {/* ── TABS ── */}
        <div style={{ borderBottom: "1px solid var(--border)", background: "var(--surface)" }}>
          <div style={{ maxWidth: 760, margin: "0 auto", padding: "0 24px", display: "flex", gap: 0 }}>
            {[["tracker","Tracker"],["chart","Chart"],["timeline","Timeline"]].map(([id, label]) => (
              <button key={id} onClick={() => setActiveTab(id)}
                style={{
                  padding: "13px 20px", background: "transparent",
                  border: "none", borderBottom: activeTab === id ? `2px solid var(--text)` : "2px solid transparent",
                  color: activeTab === id ? "var(--text)" : "var(--muted)",
                  fontFamily: "var(--font-head)", fontSize: 12, fontWeight: activeTab === id ? 700 : 400,
                  letterSpacing: 1, textTransform: "uppercase", cursor: "pointer",
                  transition: "all 0.15s", marginBottom: -1,
                }}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* ── CONTENT ── */}
        <main style={{ maxWidth: 760, margin: "0 auto", padding: "24px 24px 60px" }}>

          {/* ── TRACKER ── */}
          {activeTab === "tracker" && (
            <div className="fade-in">
              {categories.map(cat => {
                const { est, act } = catTotals(cat);
                const isOpen = expanded[cat.id];
                const items = getCatItems(cat);
                const over = act > est && est > 0;

                return (
                  <div key={cat.id} style={{ background: "var(--surface)", borderRadius: 8, marginBottom: 10, overflow: "hidden", border: "1px solid var(--border)" }}>

                    {/* Category header */}
                    <div style={{ display: "flex", alignItems: "center", borderLeft: `3px solid ${cat.color}` }}>
                      <div onClick={() => setExpanded(p => ({ ...p, [cat.id]: !p[cat.id] }))}
                        style={{ flex: 1, padding: "13px 16px", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                          <div style={{ width: 7, height: 7, borderRadius: "50%", background: cat.color, flexShrink: 0 }} />
                          <input
                            value={catLabels[cat.id] ?? cat.label}
                            onChange={e => setCatLabels(p => ({ ...p, [cat.id]: e.target.value }))}
                            onClick={e => e.stopPropagation()}
                            placeholder="Category name"
                            style={{ fontWeight: 700, fontSize: 13, border: "none", fontFamily: "var(--font-head)", color: "var(--text)", background: "transparent", outline: "none", letterSpacing: 0.3, cursor: "text", minWidth: 100 }}
                          />
                          <span style={{ fontSize: 10, color: "var(--muted)", fontFamily: "var(--font-mono)" }}>
                            {disp(est)} est · {disp(act)} spent
                            {over && <span style={{ color: "#ff2cf6", marginLeft: 6 }}>↑ {disp(act - est)} over</span>}
                          </span>
                        </div>
                        <span style={{ fontSize: 12, color: "var(--muted)", transform: isOpen ? "rotate(90deg)" : "none", transition: "0.2s", display: "inline-block", marginRight: 8 }}>›</span>
                      </div>
                      <button onClick={() => deleteCategory(cat.id)} className="icon-btn"
                        style={{ margin: "0 12px", fontSize: 10, padding: "2px 7px", color: "var(--dim)" }}
                        title="Delete category">×</button>
                    </div>

                    {isOpen && (
                      <div>
                        {/* Column headers */}
                        <div style={{ display: "grid", gridTemplateColumns: "20px 1fr 88px 88px 82px 72px 20px", gap: 6, padding: "6px 14px", fontSize: 9, color: "var(--muted)", letterSpacing: 1.5, textTransform: "uppercase", borderBottom: "1px solid var(--border)", borderTop: "1px solid var(--border)", fontFamily: "var(--font-head)", fontWeight: 600 }}>
                          <div />
                          <div>Item / Supplier</div>
                          <div style={{ textAlign: "right" }}>Est.</div>
                          <div style={{ textAlign: "right" }}>Actual</div>
                          <div style={{ textAlign: "center" }}>Status</div>
                          <div style={{ textAlign: "center" }}>Month</div>
                          <div />
                        </div>

                        {items.map(({ key, label, custom }) => {
                          const row   = actuals[key] || {};
                          const bg    = rowBg(parseFloat(row.estimated), parseFloat(row.actual));
                          const isDel = custom;
                          return (
                            <div key={key} style={{ borderBottom: "1px solid var(--border)", background: bg }}>
                              <div style={{ display: "grid", gridTemplateColumns: "20px 1fr 88px 88px 82px 72px 20px", gap: 6, padding: "8px 14px", alignItems: "center" }}>

                                {/* Checkbox */}
                                <div onClick={() => update(key, "done", !row.done)}
                                  style={{ width: 16, height: 16, borderRadius: 3, border: `1.5px solid ${row.done ? cat.color : "var(--dim)"}`, background: row.done ? cat.color : "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                  {row.done && <span style={{ color: "#04040e", fontSize: 9, lineHeight: 1 }}>✓</span>}
                                </div>

                                {/* Label only — supplier moved to sub-row */}
                                <input
                                  placeholder="Type here"
                                  value={custom ? (customItems[key] ?? "") : (itemLabels[key] ?? "")}
                                  onChange={e => custom
                                    ? setCustomItems(p => ({ ...p, [key]: e.target.value }))
                                    : setItemLabels(p => ({ ...p, [key]: e.target.value }))
                                  }
                                  className="cell-input"
                                  style={{ fontSize: 12, textDecoration: row.done ? "line-through" : "none", color: row.done ? "var(--muted)" : "var(--text)" }}
                                />

                                {/* Estimated */}
                                <input type="number" placeholder="0" value={row.estimated || ""}
                                  onChange={e => update(key, "estimated", e.target.value)}
                                  className="cell-input" style={{ textAlign: "right" }} />

                                {/* Actual */}
                                <input type="number" placeholder="0" value={row.actual || ""}
                                  onChange={e => update(key, "actual", e.target.value)}
                                  className="cell-input" style={{ textAlign: "right" }} />

                                {/* Status */}
                                <select value={row.status || "Quoted"} onChange={e => update(key, "status", e.target.value)}
                                  className="cell-select"
                                  style={{ color: STATUS_COLORS[row.status || "Quoted"], borderColor: STATUS_COLORS[row.status || "Quoted"] + "40" }}>
                                  {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>

                                {/* Month */}
                                <select value={row.timeline || ""} onChange={e => update(key, "timeline", e.target.value)}
                                  className="cell-select">
                                  <option value="">—</option>
                                  {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
                                </select>

                                {/* Delete (custom) / dot (builtin) */}
                                {isDel ? (
                                  <button onClick={() => deleteItem(key)}
                                    style={{ background: "transparent", border: "none", color: "var(--dim)", cursor: "pointer", fontSize: 14, lineHeight: 1, padding: 0 }}>×</button>
                                ) : (
                                  <div style={{ width: 6, height: 6, borderRadius: "50%", margin: "0 auto",
                                    background: bg === "#001a10" ? "#00ffe7" : bg === "#1a1500" ? "#ffe600" : bg === "#1a0005" ? "#ff2cf6" : "var(--dim)" }} />
                                )}
                              </div>

                              {/* Sub-row: supplier · notes · quote ref — aligned to label column */}
                              <div style={{ display: "grid", gridTemplateColumns: "20px 1fr 1fr 160px 20px", gap: 6, padding: "0 14px 9px" }}>
                                <div />
                                <input placeholder="Supplier" value={row.supplier || ""} onChange={e => update(key, "supplier", e.target.value)}
                                  className="input-ghost" style={{ fontSize: 10, color: "var(--muted)", borderBottom: "1px solid var(--border)", paddingBottom: 2 }} />
                                <input placeholder="Notes" value={row.note || ""} onChange={e => update(key, "note", e.target.value)}
                                  className="input-ghost" style={{ fontSize: 10, color: "var(--muted)", borderBottom: "1px solid var(--border)", paddingBottom: 2 }} />
                                <input placeholder="Quote ref" value={row.quoteRef || ""} onChange={e => update(key, "quoteRef", e.target.value)}
                                  className="input-ghost" style={{ fontSize: 10, color: "var(--muted)", borderBottom: "1px solid var(--border)", paddingBottom: 2, textAlign: "right" }} />
                                <div />
                              </div>
                            </div>
                          );
                        })}

                        {/* Category footer */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", borderTop: "1px solid var(--border)" }}>
                          <button onClick={() => addCustomItem(cat.id)} className="add-btn">+ Add item</button>
                          <span style={{ fontSize: 11, color: "var(--muted)", fontFamily: "var(--font-mono)" }}>
                            Subtotal <span style={{ color: cat.color, fontWeight: 500 }}>{disp(act)}</span>
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Add category */}
              <button onClick={addCategory} className="add-btn" style={{ width: "100%", padding: "10px", marginTop: 4, textAlign: "center" }}>
                + Add category
              </button>
            </div>
          )}

          {/* ── CHART ── */}
          {activeTab === "chart" && (
            <div className="fade-in" style={{ background: "var(--surface)", borderRadius: 8, padding: "24px", border: "1px solid var(--border)" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", letterSpacing: 2, textTransform: "uppercase", fontFamily: "var(--font-head)", marginBottom: 24 }}>Spend by Category</div>

              <div style={{ display: "flex", gap: 32, alignItems: "center", flexWrap: "wrap" }}>
                <DonutChart categories={categories} actuals={actuals} customItems={customItems} currency={currency} />
                <div style={{ flex: 1, minWidth: 200 }}>
                  {categories.map(cat => {
                    const items = getCatItems(cat);
                    const act = items.reduce((s, i) => s + (parseFloat(actuals[i.key]?.actual) || 0), 0);
                    const est = items.reduce((s, i) => s + (parseFloat(actuals[i.key]?.estimated) || 0), 0);
                    const maxAct = Math.max(1, ...categories.map(c => getCatItems(c).reduce((s, i) => s + (parseFloat(actuals[i.key]?.actual) || 0), 0)));
                    return (
                      <div key={cat.id} style={{ marginBottom: 16 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
                          <span style={{ fontSize: 11, color: "var(--text)", fontFamily: "var(--font-head)", fontWeight: 600 }}>{catLabels[cat.id] ?? cat.label}</span>
                          <span style={{ fontSize: 11, color: cat.color, fontFamily: "var(--font-mono)" }}>{disp(act)}</span>
                        </div>
                        <div style={{ background: "var(--surface2)", borderRadius: 2, height: 4, overflow: "hidden" }}>
                          <div style={{ height: "100%", width: `${(act / maxAct) * 100}%`, background: cat.color, transition: "width 0.4s" }} />
                        </div>
                        {est > 0 && <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 3, fontFamily: "var(--font-mono)" }}>Est: {disp(est)}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Legend */}
              <div style={{ display: "flex", gap: 16, flexWrap: "wrap", marginTop: 24, paddingTop: 20, borderTop: "1px solid var(--border)" }}>
                {[["#001a10","#00ffe7","Under estimate"],["#1a1500","#ffe600","Within 10%"],["#1a0005","#ff2cf6","Over estimate"]].map(([bg, col, label]) => (
                  <div key={label} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ width: 10, height: 10, borderRadius: 2, background: bg, border: `1px solid ${col}` }} />
                    <span style={{ fontSize: 11, color: "var(--muted)", fontFamily: "var(--font-head)", letterSpacing: 0.3 }}>{label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── TIMELINE ── */}
          {activeTab === "timeline" && (
            <div className="fade-in" style={{ background: "var(--surface)", borderRadius: 8, overflow: "hidden", border: "1px solid var(--border)" }}>
              <div style={{ padding: "16px 24px", borderBottom: "1px solid var(--border)" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", letterSpacing: 2, textTransform: "uppercase", fontFamily: "var(--font-head)" }}>Payment Timeline</div>
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4, fontFamily: "var(--font-mono)" }}>Set expected months on tracker line items to populate this view</div>
              </div>
              <TimelineView actuals={actuals} customItems={customItems} categories={categories} currency={currency} />
            </div>
          )}

          {/* ── Footer totals ── */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginTop: 16, padding: "20px 24px", background: "var(--surface)", borderRadius: 8, border: "1px solid var(--border)" }}>
            <div>
              <div style={{ fontSize: 10, letterSpacing: 3, color: "var(--muted)", textTransform: "uppercase", fontFamily: "var(--font-head)", fontWeight: 600, marginBottom: 4 }}>Remaining</div>
              <div style={{ fontSize: 30, fontWeight: 800, color: remaining >= 0 ? "var(--accent)" : "#ff2cf6", fontFamily: "var(--font-head)", letterSpacing: -1 }}>{disp(remaining)}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 10, color: "var(--muted)", letterSpacing: 2, textTransform: "uppercase", fontFamily: "var(--font-head)", fontWeight: 600, marginBottom: 4 }}>of {disp(totalBudget)}</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: "var(--text)", fontFamily: "var(--font-head)" }}>{disp(grandAct)} spent</div>
              <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2, fontFamily: "var(--font-mono)" }}>{disp(grandEst)} estimated</div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
