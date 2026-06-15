/* ─── Opening Animation ──────────────────────────────────────────────────── */
(function initSplash() {
  const splash = document.getElementById("splash");
  if (!splash) return;

  // Spawn floating particles
  const container = document.getElementById("splash-particles");
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  const count = 28;

  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "splash-particle";

    // Random position near center
    const angle = Math.random() * Math.PI * 2;
    const radius = 60 + Math.random() * 140;
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;

    // Random drift outward
    const driftAngle = angle + (Math.random() - 0.5) * 0.8;
    const driftDist = 80 + Math.random() * 160;
    const dx = Math.cos(driftAngle) * driftDist;
    const dy = Math.sin(driftAngle) * driftDist;

    el.style.left = x + "px";
    el.style.top  = y + "px";
    el.style.setProperty("--dx", dx + "px");
    el.style.setProperty("--dy", dy + "px");
    el.style.setProperty("--dur", (1.8 + Math.random() * 1.4).toFixed(2) + "s");
    el.style.setProperty("--delay", (0.3 + Math.random() * 1.2).toFixed(2) + "s");

    // Vary size and color slightly
    const size = 2 + Math.random() * 3;
    el.style.width  = size + "px";
    el.style.height = size + "px";
    const blue = Math.random() > 0.4;
    el.style.background = blue
      ? `rgba(${100 + Math.round(Math.random()*50)}, ${160 + Math.round(Math.random()*60)}, 255, 0.8)`
      : `rgba(251, ${100 + Math.round(Math.random()*30)}, ${100 + Math.round(Math.random()*40)}, 0.7)`;

    container.appendChild(el);
  }

  function exitSplash(fast) {
    if (splash.classList.contains("splash-exit")) return;
    if (fast) splash.style.animationDuration = "0.3s";
    // Trigger content reveal at the same moment splash starts fading
    document.body.classList.add("dashboard-entering");
    splash.classList.add("splash-exit");
    splash.addEventListener("animationend", () => splash.remove(), { once: true });
  }

  // Auto-dismiss after animation completes
  const TOTAL_MS = 3300;
  setTimeout(() => exitSplash(false), TOTAL_MS);

  // Click anywhere to skip
  splash.addEventListener("click", () => exitSplash(true));
})();
/* ─── End Opening Animation ──────────────────────────────────────────────── */

const aiFab = document.getElementById("ai-fab");
const aiPanel = document.getElementById("ai-panel");
const aiClose = document.getElementById("ai-close");
const aiHome = document.getElementById("ai-home");
const aiChat = document.getElementById("ai-chat");
const aiChatKit = document.getElementById("ai-chatkit");
const aiBody = document.getElementById("ai-body");
const aiForm = document.getElementById("ai-form"); // home composer
const aiMessage = document.getElementById("ai-message"); // textarea
const aiChips = document.getElementById("ai-chips");
const aiChatForm = document.getElementById("ai-chat-form");
const aiChatMessage = document.getElementById("ai-chat-message");
const dataSelect = document.getElementById("ai-data-select");
const vizSelect = document.getElementById("ai-viz-select");
const chatDataSelect = document.getElementById("ai-chat-data");
const chatVizSelect = document.getElementById("ai-chat-viz");
const widgetTarget = document.getElementById("ai-widgets");
const chatkitRoot = document.getElementById("chatkit-root");
const chatkitFallback = document.getElementById("chatkit-fallback");
const notifyToggle = document.getElementById("notify-toggle");
const notifyPopover = document.getElementById("notify-popover");
const reportsToggle = document.getElementById("reports-toggle");
const reportsPopover = document.getElementById("reports-popover");
const actionDock = document.getElementById("action-dock");
const alertsToggle = document.getElementById("alerts-toggle");
const alertsPopover = document.getElementById("alerts-popover");
const alertsList = document.getElementById("alerts-list");
const alertsBadge = document.getElementById("alerts-badge");
const dashboardKpis = document.getElementById("dashboard-kpis");
const dashboardGrid = document.getElementById("dashboard-grid");
const modeButtons = document.querySelectorAll("[data-dashboard-mode]");
const customBuilder = document.getElementById("custom-builder");
const customBuilderTitle = document.getElementById("custom-builder-title");
const customBuilderName = document.getElementById("custom-builder-name");
const customBuilderInput = document.getElementById("custom-builder-input");
const customBuilderApply = document.getElementById("custom-builder-apply");
const customBuilderDelete = document.getElementById("custom-builder-delete");
const addWidgetButton = document.getElementById("add-widget");
const widgetPicker = document.getElementById("widget-picker");
const widgetPickerGrid = document.getElementById("widget-picker-grid");
const reportOverlay = document.getElementById("report-overlay");
const reportOverlayTitle = document.getElementById("report-overlay-title");
const reportAiMessages = document.getElementById("report-ai-messages");
const reportAiStatus = document.getElementById("report-ai-status");
const reportGenerator = document.getElementById("report-generator");
const reportGeneratorOpen = document.getElementById("report-generator-open");
const reportGeneratorSelected = document.getElementById("report-generator-selected");
const reportGeneratorChips = document.getElementById("report-generator-chips");
const reportGeneratorSubmit = document.getElementById("report-generator-submit");
const aiSuggestHome = document.getElementById("ai-suggest-home");
const aiSuggestChat = document.getElementById("ai-suggest-chat");

const AI_WIDGET_PLACEMENT = "chat";

const preferences = {
  dataKey: "auto",
  vizType: "auto",
  period: "12m"
};

const visualsOnly = false;
const showInsights = true;

let chatkitInitialized = false;
let chatkitEnabled = false;
let chatkitInitAttempted = false;

let dataStore = null;
const chartRegistry = {}; // keyed by chartId, stores scrubber data for line charts
let echartsInstances = [];
let usaGeoCache = null;
const disposeAllEcharts = () => {
  echartsInstances.forEach(c => { try { c.dispose(); } catch(_) {} });
  echartsInstances = [];
};
let currentDashboardMode = "executive";
let currentDashboardConfig = null;
let reportTimers = [];
let customWidgetCount = 0;
let customDashboards = [];
let activeCustomDashboardId = null;
let editingCustomId = null;
let selectedReportType = null;
let selectedReportData = new Set();
let pendingClarification = null;
let pendingAgentClarification = null; // { originalQuery: string } or null
let suggestionIndex = [
  "readmission rate",
  "length of stay",
  "operating margin",
  "net revenue",
  "payer mix",
  "case mix index",
  "quality composite",
  "ED wait time",
  "bed turnover",
  "staffing variance",
  "denial rate",
  "days in AR",
  "first pass yield",
  "care gaps",
  "health equity",
  "SDOH screening",
  "pajama time",
  "clinic no-shows",
  "OR utilization",
  "turnaround time",
  "service line",
  "facility benchmark"
];

const loadData = async () => {
  try {
    const response = await fetch("/data.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Data fetch failed");
    dataStore = await response.json();
  } catch (error) {
    console.warn("Using fallback data. Reason:", error?.message || error);
    dataStore = {
      meta: { system: "PulseSight Health", period: "FY2026 YTD" },
      trends: {
        months: ["Aug", "Sep", "Oct", "Nov", "Dec", "Jan"],
        readmissionRate: [12.6, 10.1, 12.0, 9.2, 11.4, 9.0]
      },
      payerMix: [
        { payer: "Medicare", share: 42 },
        { payer: "Medicaid", share: 28 },
        { payer: "Commercial", share: 24 },
        { payer: "Self Pay", share: 6 }
      ],
      facilities: [
        { name: "Northview Medical", margin: 6.4, qualityScore: 92 },
        { name: "Eastwood Memorial", margin: 4.8, qualityScore: 88 },
        { name: "Harborline", margin: -1.2, qualityScore: 94 }
      ]
    };
  }
};

const formatCurrency = (value, compact = true) => {
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  const abs = Math.abs(value);
  if (compact) {
    if (abs >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(1)}B`;
    if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `$${(value / 1_000).toFixed(1)}k`;
  }
  return `$${value.toLocaleString()}`;
};

const formatPercent = (value) => {
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  const digits = Math.abs(value) >= 10 ? 0 : 1;
  return `${Number(value).toFixed(digits)}%`;
};

const formatNumber = (value, digits = 1) => {
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  return Number(value).toFixed(digits);
};

const formatSigned = (value, formatted) => {
  if (value === null || value === undefined || Number.isNaN(value)) return "--";
  return `${value >= 0 ? "+" : "-"}${formatted}`;
};

const trendDirection = (delta, lowerIsBetter = false) => {
  const isGood = lowerIsBetter ? delta <= 0 : delta >= 0;
  return isGood ? "up" : "down";
};

const computeDelta = (series = []) => {
  if (!Array.isArray(series) || series.length < 2) return { delta: 0, pct: 0 };
  const last = Number(series[series.length - 1]) || 0;
  const prev = Number(series[series.length - 2]) || 0;
  const delta = last - prev;
  const pct = prev !== 0 ? (delta / prev) * 100 : 0;
  return { delta, pct };
};

const setDeltaEl = (el, pct, prefix = "") => {
  if (!el) return;
  const isUp = pct >= 0;
  el.classList.toggle("up", isUp);
  el.classList.toggle("down", !isUp);
  const valueEl = el.querySelector("span");
  if (valueEl) valueEl.textContent = `${prefix}${isUp ? "+" : ""}${formatPercent(pct)}`;
};

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const downloadSvg = (svgString, filename) => {
  const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 300);
};

/* ─── Period Filtering Utility ──────────────────────────────────────────── */
const PERIOD_MONTHS = { "12m": 12, "6m": 6, "3m": 3, "1m": 1 };

const sliceDataByPeriod = (data, period) => {
  const n = PERIOD_MONTHS[period];
  if (!n || !data) return data;

  /* ── helpers ─────────────────────────────────────────── */
  const sliceArr = (arr) => Array.isArray(arr) ? arr.slice(-n) : arr;
  const avg = (arr) => {
    const s = Array.isArray(arr) ? arr.slice(-n) : [];
    return s.length ? +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(2) : null;
  };
  const sum = (arr) => {
    const s = Array.isArray(arr) ? arr.slice(-n) : [];
    return s.length ? +(s.reduce((a, b) => a + b, 0)).toFixed(2) : null;
  };
  const fullAvg = (arr) => {
    if (!Array.isArray(arr) || !arr.length) return null;
    return arr.reduce((a, b) => a + b, 0) / arr.length;
  };
  // Ratio of period average to full-year average (for proportional scaling)
  const trendRatio = (arr) => {
    const full = fullAvg(arr);
    const pAvg = avg(arr);
    return (full && pAvg != null) ? pAvg / full : 1;
  };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const round1 = (v) => +(+v).toFixed(1);
  const round2 = (v) => +(+v).toFixed(2);

  const t = data.trends || {};

  /* ── 1. Slice ALL trend arrays ───────────────────────── */
  const trends = data.trends ? Object.fromEntries(
    Object.entries(data.trends).map(([k, v]) => [k, sliceArr(v)])
  ) : data.trends;

  /* ── 2. Core KPIs ────────────────────────────────────── */
  const sumRev = sum(t.netRevenue);
  const avgRev = avg(t.netRevenue);
  const monthlyCost = data.kpis ? (data.kpis.netPatientRevenue / 12 / 1_000_000) * (1 - data.kpis.operatingMargin / 100) : 0;
  const periodMargin = avgRev != null ? +((avgRev - monthlyCost) / avgRev * 100).toFixed(1) : (data.kpis?.operatingMargin ?? 0);
  const kpis = data.kpis ? {
    ...data.kpis,
    readmissionRate: avg(t.readmissionRate) ?? data.kpis.readmissionRate,
    averageLosDays: avg(t.averageLosDays) ?? data.kpis.averageLosDays,
    netPatientRevenue: sumRev != null ? Math.round(sumRev * 1_000_000) : data.kpis.netPatientRevenue,
    operatingMargin: periodMargin,
    patientSatisfaction: avg(t.patientSatisfaction) ?? data.kpis.patientSatisfaction
  } : data.kpis;

  /* ── 3. Revenue Cycle — ALL fields ───────────────────── */
  const revenueCycle = data.revenueCycle ? {
    ...data.revenueCycle,
    claimsCleanRate: avg(t.claimsCleanRate) ?? data.revenueCycle.claimsCleanRate,
    firstPassYield: avg(t.firstPassYield) ?? data.revenueCycle.firstPassYield,
    denialRate: avg(t.denialRate) ?? data.revenueCycle.denialRate,
    daysInAr: avg(t.daysInAr) != null ? Math.round(avg(t.daysInAr)) : data.revenueCycle.daysInAr,
    netCollectionRate: avg(t.netCollectionRate) ?? data.revenueCycle.netCollectionRate
  } : data.revenueCycle;

  /* ── 4. Operations — ALL fields ──────────────────────── */
  const operations = data.operations ? {
    ...data.operations,
    edWaitTimeMinutes: avg(t.edWaitTimeMinutes) != null ? Math.round(avg(t.edWaitTimeMinutes)) : data.operations.edWaitTimeMinutes,
    overtimeHours: avg(t.overtimeHours) != null ? Math.round(avg(t.overtimeHours)) : data.operations.overtimeHours,
    bedTurnoverHours: avg(t.bedTurnoverHours) ?? data.operations.bedTurnoverHours,
    staffingVariancePct: avg(t.staffingVariancePct) ?? data.operations.staffingVariancePct
  } : data.operations;

  /* ── 5. Executive KPIs — ALL fields ──────────────────── */
  let executiveKpis = data.executiveKpis;
  if (executiveKpis) {
    const recompute = (kpiObj, trendArr) => {
      const v = avg(trendArr);
      return v != null ? { ...kpiObj, value: v } : kpiObj;
    };
    const recomputeSum = (kpiObj, trendArr) => {
      const v = sum(trendArr);
      return v != null ? { ...kpiObj, value: Math.round(v) } : kpiObj;
    };
    // Scaling for metrics without direct trends
    const readmR = trendRatio(t.readmissionRate);
    executiveKpis = {
      ...executiveKpis,
      patientsTreated: recomputeSum(executiveKpis.patientsTreated, t.patientsTreated),
      treatmentsCompleted: recomputeSum(executiveKpis.treatmentsCompleted, t.treatmentsCompleted),
      hospitalizationRate: recompute(executiveKpis.hospitalizationRate, t.hospitalizationRate),
      bloodstreamInfectionRate: recompute(executiveKpis.bloodstreamInfectionRate, t.bloodstreamInfectionRate),
      homeDialysisAdoption: recompute(executiveKpis.homeDialysisAdoption, t.homeDialysisAdoption),
      badDebtRate: recompute(executiveKpis.badDebtRate, t.badDebtRate),
      clinicsNeedingAttention: { ...executiveKpis.clinicsNeedingAttention,
        value: clamp(Math.round(executiveKpis.clinicsNeedingAttention.value / readmR), 0, executiveKpis.clinicsNeedingAttention.total || 999)
      },
      qipRiskIndex: { ...executiveKpis.qipRiskIndex,
        value: clamp(Math.round(executiveKpis.qipRiskIndex.value * readmR), 0, 100)
      }
    };
  }

  /* ── 6. Scale facilities[] proportionally ────────────── */
  const readmRatio = trendRatio(t.readmissionRate);
  const marginDelta = periodMargin - (data.kpis?.operatingMargin ?? 0);
  const revSumRatio = (sumRev ?? 0) / ((fullAvg(t.netRevenue) ?? 1) * 12);
  const facilities = data.facilities ? data.facilities.map(f => ({
    ...f,
    readmissionRate: round1(f.readmissionRate * readmRatio),
    qualityScore: clamp(Math.round(100 - (100 - f.qualityScore) * readmRatio), 0, 100),
    margin: round1(f.margin + marginDelta),
    netRevenueMillion: round1(f.netRevenueMillion * (revSumRatio || 1))
  })) : data.facilities;

  /* ── 7. Scale quality[] metrics ──────────────────────── */
  const sepsisR = trendRatio(t.sepsisResponse);
  const clabsiR = trendRatio(t.clabsiRate);
  const quality = data.quality ? data.quality.map(q => {
    const m = q.metric.toLowerCase();
    if (m.includes("sepsis"))    return { ...q, value: round1(clamp(q.value * sepsisR, 0, 100)) };
    if (m.includes("discharge")) return { ...q, value: round1(clamp(q.value * sepsisR, 0, 100)) };
    if (m.includes("hygiene"))   return { ...q, value: round1(clamp(q.value * sepsisR, 0, 100)) };
    if (m.includes("falls"))     return { ...q, value: round2(q.value * readmRatio) };
    if (m.includes("clabsi"))    return { ...q, value: round2(q.value * clabsiR) };
    return q;
  }) : data.quality;

  /* ── 8. Scale careGaps[] members ─────────────────────── */
  const careGaps = data.careGaps ? data.careGaps.map(g => ({
    ...g,
    members: Math.round(g.members * readmRatio)
  })) : data.careGaps;

  /* ── 9. Scale serviceLines[] ─────────────────────────── */
  const slVolumeR = revSumRatio || 1;
  const serviceLines = data.serviceLines ? data.serviceLines.map(s => ({
    ...s,
    discharges: Math.round(s.discharges * slVolumeR),
    margin: round1(s.margin + marginDelta * 0.6)
  })) : data.serviceLines;

  /* ── 10. PopulationHealth — all sections ─────────────── */
  let populationHealth = data.populationHealth;
  if (populationHealth) {
    const ph = populationHealth;
    populationHealth = {
      ...ph,
      regions: (ph.regions || []).map(r => ({
        ...r,
        trend: r.trend ? sliceArr(r.trend) : r.trend,
        avgRisk: round1(r.avgRisk * readmRatio),
        patients: Math.round(r.patients * (revSumRatio || 1))
      })),
      highRiskCohorts: (ph.highRiskCohorts || []).map(c => ({
        ...c,
        riskScore: clamp(Math.round(c.riskScore * readmRatio), 0, 100),
        members: Math.round(c.members * readmRatio),
        readmission: round1(c.readmission * readmRatio),
        costPerMember: Math.round(c.costPerMember * trendRatio(t.netRevenue))
      })),
      riskDistribution: (ph.riskDistribution || []).map((b, i, arr) => {
        const shift = (1 - readmRatio) * 0.3;
        const weights = [1 + shift * 2, 1 + shift, 1, 1 - shift, 1 - shift * 2];
        return { ...b, patients: Math.round(b.patients * (weights[i] || 1)) };
      }),
      equity: (ph.equity || []).map(e => ({
        ...e,
        avgRisk: round1(e.avgRisk * readmRatio),
        readmissionRate: round1(e.readmissionRate * readmRatio),
        edVisitRate: Math.round(e.edVisitRate * readmRatio)
      })),
      regionBadDebtRisk: (ph.regionBadDebtRisk || []).map(r => ({
        ...r,
        rate: round1(r.rate * trendRatio(t.badDebtRate)),
        amount: Math.round(r.amount * trendRatio(t.badDebtRate) * (revSumRatio || 1))
      })),
      cohortHeatmap: ph.cohortHeatmap ? {
        ...ph.cohortHeatmap,
        values: ph.cohortHeatmap.values.map(row =>
          row.map((v, ci) => {
            const shift = (1 - readmRatio) * 0.3;
            const w = [1 + shift, 1, 1 - shift * 0.5, 1 - shift][ci] || 1;
            return Math.round(v * w);
          })
        )
      } : ph.cohortHeatmap
    };
  }

  /* ── 11. HomeDialysis — all sections ─────────────────── */
  const hdAdoptR = trendRatio(t.homeDialysisAdoption);
  const hdRetR = trendRatio(t.homeDialysisRetention);
  let homeDialysis = data.homeDialysis;
  if (homeDialysis) {
    const hd = homeDialysis;
    homeDialysis = {
      ...hd,
      funnelStages: (hd.funnelStages || []).map(s => ({
        ...s, value: Math.round(s.value * hdAdoptR)
      })),
      trainingCapacity: (hd.trainingCapacity || []).map(tc => ({
        ...tc, filled: clamp(Math.round(tc.filled * hdAdoptR), 0, tc.slots)
      })),
      regionAdoption: (hd.regionAdoption || []).map(r => ({
        ...r,
        rate: round1(r.rate * hdAdoptR),
        patients: Math.round(r.patients * hdAdoptR * (revSumRatio || 1))
      })),
      candidateCohorts: (hd.candidateCohorts || []).map(c => ({
        ...c,
        count: Math.round(c.count * readmRatio),
        conversion: Math.round(c.conversion * hdAdoptR)
      })),
      homeVsInCenterOutcomes: (hd.homeVsInCenterOutcomes || []).map(o => {
        const m = o.metric.toLowerCase();
        if (m.includes("hospital") || m.includes("infection") || m.includes("readmission"))
          return { ...o, home: round1(o.home * readmRatio), inCenter: round1(o.inCenter * readmRatio) };
        if (m.includes("satisfaction") || m.includes("adherence"))
          return { ...o, home: round1(clamp(o.home * (1/readmRatio), 0, 100)), inCenter: round1(clamp(o.inCenter * (1/readmRatio), 0, 100)) };
        return o;
      })
    };
  }

  /* ── 12. QualityDetail — scale gap drivers ───────────── */
  let qualityDetail = data.qualityDetail;
  if (qualityDetail) {
    qualityDetail = {
      ...qualityDetail,
      qualityGapDrivers: (qualityDetail.qualityGapDrivers || []).map(d => ({
        ...d, value: round1(d.value * readmRatio)
      }))
    };
  }

  /* ── 13. PayerMix — keep proportions, scale implied volume */
  const payerMix = data.payerMix; // Shares stay same, only total patients change

  return {
    ...data, trends, kpis, revenueCycle, operations, executiveKpis,
    facilities, quality, careGaps, serviceLines,
    populationHealth, homeDialysis, qualityDetail, payerMix
  };
};

const buildLineSvgForDownload = (title, labels = [], series = []) => {
  if (!series.length) return "";
  const width = 800;
  const height = 360;
  const pad = { top: 44, right: 32, bottom: 56, left: 52 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const count = Math.max(series.length, 1);
  let min = Math.min(...series, 0);
  let max = Math.max(...series, 1);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const range = max - min;
  const scaleX = (idx) => pad.left + (idx / (count - 1 || 1)) * innerW;
  const scaleY = (val) => pad.top + innerH - ((val - min) / range) * innerH;

  const points = series.map((value, idx) => `${scaleX(idx)} ${scaleY(value)}`).join(" ");
  const areaPath =
    `M${pad.left} ${pad.top + innerH} ` +
    series.map((value, idx) => `L${scaleX(idx)} ${scaleY(value)}`).join(" ") +
    ` L${pad.left + innerW} ${pad.top + innerH} Z`;

  const yTicks = 4;
  const gridLines = Array.from({ length: yTicks + 1 })
    .map((_, idx) => {
      const y = pad.top + (innerH / yTicks) * idx;
      return `<line x1="${pad.left}" y1="${y}" x2="${pad.left + innerW}" y2="${y}" />`;
    })
    .join("");

  const xLabels = labels.length ? labels : series.map((_, idx) => `P${idx + 1}`);
  const step = Math.max(1, Math.ceil(xLabels.length / 6));
  const xTicks = xLabels
    .map((label, idx) => {
      if (idx % step !== 0 && idx !== xLabels.length - 1) return "";
      const x = scaleX(idx);
      const y = pad.top + innerH + 24;
      return `<text x="${x}" y="${y}" text-anchor="middle">${escapeHtml(label)}</text>`;
    })
    .join("");

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(
    title
  )}">
      <rect width="100%" height="100%" fill="#ffffff" />
      <text x="${pad.left}" y="26" font-size="16" font-family="Arial" fill="#0f172a" font-weight="600">${escapeHtml(
    title
  )}</text>
      <g stroke="#e2e8f0" stroke-width="1">${gridLines}</g>
      <path d="${areaPath}" fill="rgba(56,189,248,0.25)" />
      <polyline fill="none" stroke="#0f766e" stroke-width="3" points="${points}" />
      <g fill="#64748b" font-size="11" font-family="Arial">${xTicks}</g>
    </svg>
  `.trim();
};

const buildBarSvgForDownload = (title, labels = [], series = []) => {
  if (!series.length) return "";
  const width = 800;
  const height = 360;
  const pad = { top: 44, right: 24, bottom: 70, left: 48 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const count = Math.max(series.length, 1);
  const maxVal = Math.max(...series, 1);
  const barArea = innerW / count;
  const barWidth = Math.min(56, barArea * 0.6);
  const barGap = barArea - barWidth;

  const bars = series
    .map((value, idx) => {
      const heightPct = Math.max(0, value) / maxVal;
      const barHeight = innerH * heightPct;
      const x = pad.left + idx * barArea + barGap / 2;
      const y = pad.top + innerH - barHeight;
      const label = labels[idx] || `P${idx + 1}`;
      const shortLabel = label.length > 12 ? `${label.slice(0, 10)}…` : label;
      return `
        <g>
          <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" fill="#2563eb" rx="6" />
          <text x="${x + barWidth / 2}" y="${y - 6}" text-anchor="middle" font-size="11" fill="#0f172a">${escapeHtml(
        value
      )}</text>
          <text x="${x + barWidth / 2}" y="${pad.top + innerH + 26}" text-anchor="middle" font-size="11" fill="#64748b">${escapeHtml(
        shortLabel
      )}</text>
        </g>
      `;
    })
    .join("");

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(
    title
  )}">
      <rect width="100%" height="100%" fill="#ffffff" />
      <text x="${pad.left}" y="26" font-size="16" font-family="Arial" fill="#0f172a" font-weight="600">${escapeHtml(
    title
  )}</text>
      <line x1="${pad.left}" y1="${pad.top + innerH}" x2="${pad.left + innerW}" y2="${
    pad.top + innerH
  }" stroke="#e2e8f0" />
      ${bars}
    </svg>
  `.trim();
};

const downloadWidgetChart = (widget) => {
  if (!widget) return;
  const labels = widget.labels || [];
  const series = (widget.series || []).map((value) => Number(value) || 0);
  const title = widget.title || "ai-chart";
  const safeTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

  let svgString = "";
  if (widget.kind === "line_chart") {
    svgString = buildLineSvgForDownload(title, labels, series);
  }
  if (widget.kind === "bar_chart") {
    svgString = buildBarSvgForDownload(title, labels, series);
  }

  if (!svgString) return;
  downloadSvg(svgString, `${safeTitle || "ai-chart"}.svg`);
};

const buildClarifyingQuestions = (message) => {
  const steps = [
    {
      id: "facility",
      label: "Facility",
      question: "Which facility or system should I use?",
      chips: []
    },
    {
      id: "period",
      label: "Time period",
      question: "What time period should I analyze?",
      chips: ["FY2026 YTD", "Last 30 days", "Last quarter"]
    },
    {
      id: "output",
      label: "Output",
      question: "Preferred output: summary, table, or chart?",
      chips: ["Summary", "Table", "Chart"]
    }
  ];

  if (dataStore?.facilities?.length) {
    steps[0].chips = dataStore.facilities.slice(0, 4).map((facility) => facility.name);
  }

  if (message.toLowerCase().includes("facility")) {
    steps[0].chips.unshift("All facilities");
  }

  return steps;
};

const renderClarifyingMessage = ({ question, chips = [], index = 0, total = 1 }, targetEl) => {
  const wrapper = targetEl || document.createElement("div");
  wrapper.className = "message ai clarify";
  wrapper.innerHTML = `
    <div class="clarify-title">Quick clarifier ${total > 1 ? `${index + 1}/${total}` : ""}</div>
    <div class="clarify-question">${question}</div>
    <div class="clarify-hint">Reply with a quick answer or tap a suggestion.</div>
    ${
      chips.length
        ? `<div class="suggestion-pills">${chips
            .map(
              (chip) =>
                `<button class="suggestion-pill" type="button" data-suggestion="${chip.replace(
                  /"/g,
                  "&quot;"
                )}">${chip}</button>`
            )
            .join("")}</div>`
        : ""
    }
  `;
  if (!targetEl) {
    aiBody.appendChild(wrapper);
  }
  aiBody.scrollTop = aiBody.scrollHeight;
};

/* ─── Agent Mode: AI-driven clarification (Claude-style) ──────────────── */
const renderAgentClarification = (thinkingBubble, clarification, originalQuery) => {
  const { question, options = [] } = clarification;

  // 1. Transform thinking bubble → simple AI question message
  thinkingBubble.className = "message ai";
  thinkingBubble.textContent = question;
  aiBody.scrollTop = aiBody.scrollHeight;

  // 2. Remove any previous strip
  removeAgentClarifyStrip();

  // 3. Build options list inside the composer block
  const composer = aiChat?.querySelector(".ai-chat-composer");
  if (!composer) return;

  const strip = document.createElement("div");
  strip.className = "agent-clarify-strip";
  strip.innerHTML = options.map((opt, i) =>
    `<button class="agent-clarify-row${i === 0 ? " selected" : ""}" type="button" data-suggestion="${opt.replace(/"/g, "&quot;")}" data-index="${i}">` +
      `<span class="agent-clarify-num">${i + 1}</span>` +
      `<span class="agent-clarify-label">${opt}</span>` +
    `</button>`
  ).join("");

  // Insert at the top of composer (before textarea)
  composer.insertBefore(strip, composer.firstChild);

  // 4. Store state: selected index + original placeholder; bypass required validation
  const origPlaceholder = aiChatMessage.placeholder;
  aiChatMessage.placeholder = "Write your own option…";
  aiChatMessage.removeAttribute("required");
  pendingAgentClarification = { originalQuery, selectedIndex: 0, origPlaceholder };

  // 5. Click handler on option rows
  strip.addEventListener("click", (e) => {
    const row = e.target.closest(".agent-clarify-row");
    if (!row) return;
    const answer = row.dataset.suggestion || row.textContent.trim();
    handleAgentClarificationAnswer(answer, originalQuery);
  });

  // 6. Focus textarea so keyboard works immediately
  aiChatMessage.focus();
};

const moveClarifySelection = (delta) => {
  if (!pendingAgentClarification) return;
  const rows = Array.from(aiChat?.querySelectorAll(".agent-clarify-row") || []);
  if (!rows.length) return;

  const current = pendingAgentClarification.selectedIndex;
  if (current >= 0) rows[current]?.classList.remove("selected");

  let next;
  if (current === -1) {
    // From input → ArrowDown=first option, ArrowUp=last option
    next = delta > 0 ? 0 : rows.length - 1;
  } else {
    next = current + delta;
    // Past edges → deselect all, focus stays on input
    if (next < 0 || next >= rows.length) {
      pendingAgentClarification.selectedIndex = -1;
      return;
    }
  }

  pendingAgentClarification.selectedIndex = next;
  rows[next]?.classList.add("selected");
};

const getSelectedClarifyOption = () => {
  if (!pendingAgentClarification) return null;
  const rows = aiChat?.querySelectorAll(".agent-clarify-row");
  const row = rows?.[pendingAgentClarification.selectedIndex];
  return row?.dataset.suggestion || row?.textContent.trim() || null;
};

const removeAgentClarifyStrip = () => {
  aiChat?.querySelector(".agent-clarify-strip")?.remove();
  // Restore original placeholder + required
  if (pendingAgentClarification?.origPlaceholder) {
    aiChatMessage.placeholder = pendingAgentClarification.origPlaceholder;
  }
  aiChatMessage.setAttribute("required", "");
};

const dismissAgentClarification = () => {
  removeAgentClarifyStrip();
  pendingAgentClarification = null;
  // Show status message in chat
  const status = document.createElement("div");
  status.className = "message ai clarify-dismissed";
  status.textContent = "Choice dismissed";
  aiBody.appendChild(status);
  aiBody.scrollTop = aiBody.scrollHeight;
};

const handleAgentClarificationAnswer = (answer, originalQuery) => {
  removeAgentClarifyStrip();
  pendingAgentClarification = null;
  const enrichedMessage = `${originalQuery} — specifically: ${answer}`;
  sendMessage(enrichedMessage);
};

const createThinkingBubble = () => {
  const bubble = document.createElement("div");
  bubble.className = "message ai thinking";
  bubble.innerHTML = `
    <div class="thinking-label">Thinking...</div>
    <div class="thinking-skeleton">
      <div class="thinking-bar"></div>
      <div class="thinking-bar short"></div>
    </div>
  `;
  return bubble;
};

const buildSuggestionIndex = (data) => {
  const items = new Set(suggestionIndex);
  const safePush = (value) => {
    if (!value) return;
    items.add(String(value));
  };

  data?.facilities?.forEach((facility) => safePush(facility?.name));
  data?.payerMix?.forEach((payer) => safePush(payer?.payer));
  data?.serviceLines?.forEach((line) => safePush(line?.service));
  data?.quality?.forEach((metric) => safePush(metric?.metric));
  data?.careGaps?.forEach((gap) => safePush(gap?.gap));

  if (data?.kpis) {
    safePush("net patient revenue");
    safePush("operating margin");
    safePush("average LOS");
    safePush("readmission rate");
  }

  if (data?.operations) {
    safePush("ED wait time");
    safePush("bed turnover");
    safePush("staffing variance");
    safePush("overtime hours");
  }

  if (data?.revenueCycle) {
    safePush("clean claims");
    safePush("days in AR");
    safePush("first pass yield");
    safePush("denial rate");
  }

  suggestionIndex = Array.from(items);
};

const getFragmentInfo = (inputEl) => {
  const value = inputEl.value || "";
  const cursor = inputEl.selectionStart ?? value.length;
  const start = Math.max(value.lastIndexOf(" ", cursor - 1), value.lastIndexOf("\n", cursor - 1), value.lastIndexOf(",", cursor - 1));
  const tokenStart = start === -1 ? 0 : start + 1;
  const fragment = value.slice(tokenStart, cursor);
  return { value, cursor, tokenStart, fragment };
};

const findSuggestions = (fragment) => {
  const text = fragment.trim().toLowerCase();
  if (text.length < 2) return [];
  const starts = [];
  const contains = [];

  suggestionIndex.forEach((item) => {
    const lower = item.toLowerCase();
    if (lower.startsWith(text)) {
      starts.push(item);
    } else if (lower.includes(text)) {
      contains.push(item);
    }
  });

  return [...starts, ...contains].slice(0, 3);
};

const renderPredictSuggestions = (popover, suggestions) => {
  if (!popover) return;
  if (!suggestions.length) {
    popover.hidden = true;
    popover.currentSuggestions = [];
    popover.currentIndex = 0;
    return;
  }

  popover.hidden = false;
  popover.currentSuggestions = suggestions;
  popover.currentIndex = 0;
  popover.innerHTML = suggestions
    .map(
      (suggestion, idx) => `
        <button class="ai-suggest-btn${idx === 0 ? " active" : ""}" type="button" data-suggestion="${escapeHtml(
        suggestion
      )}">
          <span class="ai-suggest-label">${escapeHtml(suggestion)}</span>
          <span class="ai-suggest-hint">${idx === 0 ? "Tab to apply" : "Click"}</span>
        </button>
      `
    )
    .join("");
};

const highlightSuggestion = (popover, index) => {
  if (!popover) return;
  const buttons = Array.from(popover.querySelectorAll(".ai-suggest-btn"));
  if (!buttons.length) return;
  const safeIndex = ((index % buttons.length) + buttons.length) % buttons.length;
  buttons.forEach((btn, idx) => btn.classList.toggle("active", idx === safeIndex));
  popover.currentIndex = safeIndex;
};

const getCaretCoordinates = (inputEl) => {
  if (!inputEl) return { x: 0, y: 0 };
  const caretIndex = inputEl.selectionStart ?? (inputEl.value || "").length;
  const isTextarea = inputEl.tagName === "TEXTAREA";
  const style = window.getComputedStyle(inputEl);
  const mirror = document.createElement("div");
  const props = [
    "boxSizing",
    "width",
    "height",
    "overflowX",
    "overflowY",
    "borderTopWidth",
    "borderRightWidth",
    "borderBottomWidth",
    "borderLeftWidth",
    "paddingTop",
    "paddingRight",
    "paddingBottom",
    "paddingLeft",
    "fontStyle",
    "fontVariant",
    "fontWeight",
    "fontStretch",
    "fontSize",
    "fontFamily",
    "lineHeight",
    "letterSpacing",
    "textTransform",
    "textIndent",
    "textAlign"
  ];

  props.forEach((prop) => {
    mirror.style[prop] = style[prop];
  });
  mirror.style.position = "fixed";
  mirror.style.top = "-9999px";
  mirror.style.left = "-9999px";
  mirror.style.whiteSpace = isTextarea ? "pre-wrap" : "pre";
  mirror.style.wordWrap = isTextarea ? "break-word" : "normal";
  mirror.style.overflow = "auto";

  const value = inputEl.value || "";
  const before = value.slice(0, caretIndex);
  const after = value.slice(caretIndex);
  mirror.textContent = before;

  const span = document.createElement("span");
  span.textContent = after || ".";
  mirror.appendChild(span);
  document.body.appendChild(mirror);

  mirror.scrollTop = inputEl.scrollTop;
  mirror.scrollLeft = inputEl.scrollLeft;

  const spanRect = span.getBoundingClientRect();
  const mirrorRect = mirror.getBoundingClientRect();
  const x = spanRect.left - mirrorRect.left;
  const y = spanRect.top - mirrorRect.top;
  mirror.remove();

  return { x, y };
};

const positionPredictPopover = (inputEl, popover) => {
  if (!inputEl || !popover || popover.hidden) return;
  const container = popover.parentElement;
  if (!container) return;
  const inputRect = inputEl.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();
  const { x, y } = getCaretCoordinates(inputEl);
  const lineHeight = parseFloat(window.getComputedStyle(inputEl).lineHeight) || 20;
  const leftRaw = inputRect.left - containerRect.left + x;
  const top = inputRect.top - containerRect.top + y + lineHeight + 4;
  const maxLeft = container.clientWidth - popover.offsetWidth - 8;
  const left = Math.min(Math.max(leftRaw, 8), Math.max(maxLeft, 8));
  popover.style.left = `${left}px`;
  popover.style.top = `${top}px`;
};

const applySuggestion = (inputEl, suggestion) => {
  if (!inputEl || !suggestion) return;
  const { value, cursor, tokenStart } = getFragmentInfo(inputEl);
  const before = value.slice(0, tokenStart);
  const after = value.slice(cursor);
  const spacer = after.startsWith(" ") ? "" : " ";
  const nextValue = `${before}${suggestion}${spacer}${after}`;
  inputEl.value = nextValue;
  const caretPos = before.length + suggestion.length + spacer.length;
  inputEl.setSelectionRange(caretPos, caretPos);
  inputEl.dispatchEvent(new Event("input", { bubbles: true }));
};

const setupSuggestions = (inputEl, popover) => {
  if (!inputEl || !popover) return;

  const update = () => {
    const { fragment } = getFragmentInfo(inputEl);
    const suggestions = findSuggestions(fragment);
    renderPredictSuggestions(popover, suggestions);
    positionPredictPopover(inputEl, popover);
  };

  inputEl.addEventListener("input", update);
  inputEl.addEventListener("focus", update);
  inputEl.addEventListener("scroll", update);
  window.addEventListener("resize", update);
  inputEl.addEventListener("blur", () => {
    setTimeout(() => {
      if (popover) popover.hidden = true;
    }, 120);
  });

  inputEl.addEventListener("keydown", (event) => {
    if (!popover || popover.hidden) return;
    const suggestions = popover.currentSuggestions || [];
    if (!suggestions.length) return;

    if (event.key === "Tab" && !event.shiftKey) {
      event.preventDefault();
      const idx = popover.currentIndex ?? 0;
      applySuggestion(inputEl, suggestions[idx] || suggestions[0]);
      popover.hidden = true;
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      highlightSuggestion(popover, (popover.currentIndex ?? 0) + 1);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      highlightSuggestion(popover, (popover.currentIndex ?? 0) - 1);
      return;
    }

    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const idx = popover.currentIndex ?? 0;
      applySuggestion(inputEl, suggestions[idx] || suggestions[0]);
      popover.hidden = true;
    }
  });

  popover.addEventListener("click", (event) => {
    const btn = event.target.closest(".ai-suggest-btn");
    if (!btn) return;
    const suggestion = btn.dataset.suggestion;
    applySuggestion(inputEl, suggestion);
    popover.hidden = true;
    inputEl.focus();
  });
};

const buildNotifyChart = (labels = [], series = []) => {
  const canvas = document.getElementById("notify-chart-canvas");
  if (!canvas || !series.length) return;

  const svgW = 500;
  const svgH = 160;
  const padTop = 8;
  const padBottom = 4;
  const innerH = svgH - padTop - padBottom;

  const rawValues = series.map((v) => Number(v) || 0);
  const rawMax = Math.max(...rawValues);
  const rawMin = Math.min(...rawValues);
  const span = rawMax - rawMin || 1;
  const yPad = span * 0.12;
  const max = rawMax + yPad;
  const min = rawMin - yPad;
  const range = max - min || 1;
  const count = rawValues.length;

  const scaleX = (idx) => (idx / (count - 1 || 1)) * svgW;
  const scaleY = (val) => padTop + innerH - ((val - min) / range) * innerH;

  // 5 horizontal grid lines + y-axis labels
  const gridCount = 5;
  const gridLines = [];
  const yLabels = [];
  for (let i = 0; i < gridCount; i++) {
    const val = max - (range / (gridCount - 1)) * i;
    const y = scaleY(val).toFixed(1);
    const pct = (scaleY(val) / svgH * 100).toFixed(1);
    gridLines.push(`<line x1="0" y1="${y}" x2="${svgW}" y2="${y}" stroke="#eaecf0" stroke-width="1" />`);
    yLabels.push(`<span style="top:${pct}%">$${val.toFixed(0)}M</span>`);
  }

  // Vertical grid lines at each data point
  const vGridLines = rawValues.map((_, i) => {
    const x = scaleX(i).toFixed(1);
    return `<line x1="${x}" y1="0" x2="${x}" y2="${svgH}" stroke="#eef1f6" stroke-width="0.75" />`;
  }).join('');

  // Average line
  const avg = rawValues.reduce((s, v) => s + v, 0) / (rawValues.length || 1);
  const avgY = scaleY(avg).toFixed(1);

  // Line and area paths
  const pts = rawValues.map((v, i) => [scaleX(i), scaleY(v)]);
  const linePath = 'M ' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ');
  const bottomY = padTop + innerH;
  const areaPath = `${linePath} L ${scaleX(count - 1).toFixed(1)},${bottomY} L 0,${bottomY} Z`;

  // X-axis labels
  const xLabelHtml = labels.map((label, i) => {
    const xPct = (scaleX(i) / svgW * 100).toFixed(2);
    if (i === 0) return `<span style="position:absolute;left:0">${label}</span>`;
    if (i === labels.length - 1) return `<span style="position:absolute;right:0">${label}</span>`;
    return `<span style="position:absolute;left:${xPct}%;transform:translateX(-50%)">${label}</span>`;
  }).join('');

  canvas.innerHTML = `
    <div class="chart-wrap">
      <div class="chart-y-labels" style="height:${svgH}px">${yLabels.join('')}</div>
      <div class="chart-plot">
        <div class="chart-canvas notify-chart-canvas-inner">
          <svg viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="none" aria-label="Net revenue chart">
            <defs>
              <linearGradient id="notifyFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#2563eb" stop-opacity="0.1" />
                <stop offset="100%" stop-color="#2563eb" stop-opacity="0" />
              </linearGradient>
            </defs>
            ${gridLines.join('')}
            ${vGridLines}
            <path d="${areaPath}" fill="url(#notifyFill)" />
            <path d="${linePath}" fill="none" stroke="#2563eb" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            <line x1="0" y1="${avgY}" x2="${svgW}" y2="${avgY}" stroke="#64748b" stroke-width="1" stroke-dasharray="4 3" />
          </svg>
        </div>
        <div class="chart-x-labels">${xLabelHtml}</div>
      </div>
    </div>
  `;

  // Position the HTML avg label over the dashed line (inside chart-plot for correct alignment)
  const avgLabel = document.getElementById("notify-avg-label");
  if (avgLabel) {
    const chartPlot = canvas.querySelector(".chart-plot");
    if (chartPlot) {
      chartPlot.style.position = "relative";
      chartPlot.appendChild(avgLabel);
    }
    const avgPct = (Number(avgY) / svgH * 100).toFixed(1);
    avgLabel.style.top = `${avgPct}%`;
    avgLabel.hidden = false;
  }
};

const updateNotifyPanel = () => {
  if (!dataStore) return;
  const trends = dataStore.trends || {};
  const kpis = dataStore.kpis || {};
  const months = trends.months || [];
  const netRevenue = trends.netRevenue || [];
  const readmission = trends.readmissionRate || [];
  const los = trends.averageLosDays || [];
  const cmi = trends.caseMixIndex || [];
  const operatingMargin = kpis.operatingMargin ?? 0;
  const operatingMarginPrev = 4.5; // target baseline
  const operatingMarginDelta = ((operatingMargin - operatingMarginPrev) / (operatingMarginPrev || 1) * 100);

  const metricMap = [
    {
      key: "metric-1",
      label: "Operating Margin",
      badge: "OM",
      value: operatingMargin,
      valueFormatter: (val) => `${formatNumber(val, 1)}%`,
      delta: operatingMarginDelta
    },
    {
      key: "metric-2",
      label: "Readmission Rate",
      badge: "RR",
      value: readmission[readmission.length - 1],
      valueFormatter: (val) => formatPercent(val),
      delta: computeDelta(readmission).pct
    },
    {
      key: "metric-3",
      label: "Average LOS",
      badge: "LOS",
      value: los[los.length - 1],
      valueFormatter: (val) => `${formatNumber(val, 1)} days`,
      delta: computeDelta(los).pct
    },
    {
      key: "metric-4",
      label: "Case Mix Index",
      badge: "CMI",
      value: cmi[cmi.length - 1],
      valueFormatter: (val) => formatNumber(val, 2),
      delta: computeDelta(cmi).pct
    }
  ];

  metricMap.forEach((metric) => {
    const labelEl = document.querySelector(`[data-notify-label="${metric.key}"]`);
    const badgeEl = document.querySelector(`[data-notify-badge="${metric.key}"]`);
    const valueEl = document.querySelector(`[data-notify-value="${metric.key}"]`);
    const deltaEl = document.querySelector(`[data-notify-delta="${metric.key}"]`);
    if (labelEl) labelEl.textContent = metric.label;
    if (badgeEl) badgeEl.textContent = metric.badge;
    if (valueEl) valueEl.textContent = metric.valueFormatter(metric.value);
    setDeltaEl(deltaEl, metric.delta);
  });

  const chartTitle = document.querySelector("[data-notify-chart-title]");
  const chartValue = document.querySelector("[data-notify-chart-value]");
  const chartDelta = document.querySelector("[data-notify-chart-delta]");
  if (chartTitle) chartTitle.textContent = "Net Revenue";
  if (chartValue) {
    const last = netRevenue[netRevenue.length - 1] || 0;
    chartValue.textContent = formatCurrency(last * 1_000_000);
  }
  if (chartDelta) setDeltaEl(chartDelta, computeDelta(netRevenue).pct);

  buildNotifyChart(months, netRevenue);
};

const generateSmartAlerts = (data) => {
  if (!data) return [];
  const alerts = [];

  // Quality metrics vs targets
  const quality = data.quality || [];
  quality.forEach((q) => {
    const name = (q.metric || "").toLowerCase();
    const lowerIsBetter = name.includes("falls") || name.includes("clabsi") || name.includes("mortality") || name.includes("infection");
    const isBad = lowerIsBetter ? q.value > q.target : q.value < q.target;
    if (!isBad) return;
    const isSafety = name.includes("falls") || name.includes("clabsi") || name.includes("mortality");
    alerts.push({
      severity: isSafety ? "critical" : "warning",
      area: "Quality & Safety",
      title: `${q.metric} ${lowerIsBetter ? "Above" : "Below"} Target`,
      body: `Current ${q.value} vs ${q.target} target. Immediate review recommended.`,
      role: "CMO",
      time: "Today"
    });
  });

  // Care gaps trending upward
  const careGaps = data.careGaps || [];
  careGaps.filter((g) => g.trend === "up").forEach((g) => {
    const added = (g.members || 0) - (g.previousMembers || 0);
    alerts.push({
      severity: "warning",
      area: "Population Health",
      title: `${g.gap} Gap Widening`,
      body: `${g.members} members at risk — up ${added} from prior period. Outreach campaign recommended.`,
      role: "CNO",
      time: "Today"
    });
  });

  // Facilities with negative margin
  const facilities = data.facilities || [];
  facilities.filter((f) => f.margin < 0).forEach((f) => {
    alerts.push({
      severity: "critical",
      area: "Facilities",
      title: `${f.name} Margin Negative`,
      body: `Operating margin at ${f.margin}%. Cost structure review required.`,
      role: "CFO",
      time: "This week"
    });
  });

  // Denial rate improving → opportunity
  const rc = data.revenueCycle || {};
  if (rc.denialRate != null && rc.previous?.denialRate != null) {
    const improvement = rc.previous.denialRate - rc.denialRate;
    if (improvement > 0.3) {
      alerts.push({
        severity: "opportunity",
        area: "Revenue Cycle",
        title: "Denial Rate Improving",
        body: `Down ${improvement.toFixed(1)}% from prior period to ${rc.denialRate}%. First-pass yield also up ${rc.firstPassYield - rc.previous.firstPassYield}%.`,
        role: "CFO",
        time: "This week"
      });
    }
  }

  // ED wait time improving → opportunity
  const ops = data.operations || {};
  if (ops.edWaitTimeMinutes != null && ops.previous?.edWaitTimeMinutes != null) {
    const improvement = ops.previous.edWaitTimeMinutes - ops.edWaitTimeMinutes;
    if (improvement >= 3) {
      alerts.push({
        severity: "opportunity",
        area: "Operations",
        title: "ED Wait Times Improving",
        body: `Down ${improvement} min vs prior period (${ops.previous.edWaitTimeMinutes} → ${ops.edWaitTimeMinutes} min). Bed turnover rate also improved.`,
        role: "COO",
        time: "This week"
      });
    }
  }

  // Days in A/R above target
  if (rc.daysInAr != null && rc.targets?.daysInAr != null && rc.daysInAr > rc.targets.daysInAr) {
    const excess = rc.daysInAr - rc.targets.daysInAr;
    alerts.push({
      severity: "info",
      area: "Revenue Cycle",
      title: "A/R Days Above Target",
      body: `${rc.daysInAr} days vs ${rc.targets.daysInAr}-day target — ${excess} days over. Focus on clean claim submission.`,
      role: "CFO",
      time: "3 days ago"
    });
  }

  // Sort: critical → warning → opportunity → info
  const order = { critical: 0, warning: 1, opportunity: 2, info: 3 };
  return alerts.sort((a, b) => (order[a.severity] ?? 4) - (order[b.severity] ?? 4));
};

const renderSmartAlerts = (alerts) => {
  if (!alertsList || !alertsBadge) return;
  alertsBadge.hidden = false;
  alertsBadge.textContent = String(alerts.length);
  if (!alerts.length) {
    alertsList.innerHTML = `<div style="text-align:center;padding:24px 0;color:var(--muted);font-size:13px;">All clear — no alerts at this time.</div>`;
    return;
  }
  alertsList.innerHTML = alerts.map((a) => `
    <div class="alert-item alert-item--${a.severity}">
      <span class="alert-dot"></span>
      <div class="alert-content">
        <div class="alert-meta">
          <span class="alert-area">${a.area}</span>
          <span class="alert-role-tag">${a.role}</span>
        </div>
        <div class="alert-title">${a.title}</div>
        <div class="alert-body">${a.body}</div>
        <div class="alert-time">${a.time}</div>
      </div>
    </div>
  `).join("");
};

const getLatest = (series = []) => series[series.length - 1] ?? 0;
const getPrev = (series = []) => series[series.length - 2] ?? series[series.length - 1] ?? 0;
const getDeltaPct = (series = []) => {
  const last = Number(getLatest(series)) || 0;
  const prev = Number(getPrev(series)) || 0;
  if (!prev) return 0;
  return ((last - prev) / prev) * 100;
};

const formatCompactNumber = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return value ?? "--";
  const abs = Math.abs(num);
  if (abs >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(num / 1_000).toFixed(1)}k`;
  if (abs >= 100) return `${num.toFixed(0)}`;
  if (abs >= 10) return `${num.toFixed(1)}`;
  return `${num.toFixed(2)}`;
};

const buildPercentSegments = (labels = [], values = []) => {
  const numeric = values.map((value) => Number(value) || 0);
  const total = numeric.reduce((sum, value) => sum + value, 0) || 1;
  const segments = labels.map((label, idx) => ({
    label,
    value: Math.round((numeric[idx] / total) * 100)
  }));
  const sum = segments.reduce((acc, seg) => acc + seg.value, 0);
  if (segments.length && sum !== 100) {
    segments[segments.length - 1].value = Math.max(0, segments[segments.length - 1].value + (100 - sum));
  }
  return segments;
};

const donutLegendTypes = ["primary", "secondary", "accent", "neutral"];
const buildDonutList = (segments = []) =>
  segments.map((seg, idx) => ({
    label: seg.label,
    value: `${seg.value}%`,
    type: donutLegendTypes[idx % donutLegendTypes.length]
  }));

const buildDashboardAiSummary = (card = {}) => {
  const title = card.title || "This widget";
  if (card.type === "line") {
    const labels = card.labels || [];
    const series = (card.series || []).map((value) => Number(value)).filter(Number.isFinite);
    if (!series.length) return `Trendline for ${title}.`;
    const first = series[0];
    const last = series[series.length - 1];
    const dir = last > first ? "upward" : last < first ? "downward" : "flat";
    const maxVal = Math.max(...series);
    const maxIdx = series.indexOf(maxVal);
    const maxLabel = labels[maxIdx] || "mid-period";
    const rangeText = labels.length ? `${labels[0]}–${labels[labels.length - 1]}` : "the period";
    return `${title} is ${dir} across ${rangeText}, moving from ${formatCompactNumber(
      first
    )} to ${formatCompactNumber(last)}. Peak at ${maxLabel} (${formatCompactNumber(maxVal)}).`;
  }
  if (card.type === "bar") {
    const labels = card.labels || [];
    const series = (card.series || []).map((value) => Number(value)).filter(Number.isFinite);
    if (!series.length) return `Category comparison for ${title}.`;
    const maxVal = Math.max(...series);
    const maxIdx = series.indexOf(maxVal);
    const topLabel = labels[maxIdx] || "Top category";
    const suffix = (card.options && card.options.suffix) || "";
    return `${title} compares ${labels.length} categories. ${topLabel} leads at ${formatCompactNumber(maxVal)}${suffix}.`;
  }
  if (card.type === "donut") {
    const segments = card.segments || [];
    if (!segments.length) return `Distribution breakdown for ${title}.`;
    const values = segments.map((seg) => Number(seg.value) || 0);
    const total = values.reduce((sum, val) => sum + val, 0) || 1;
    const maxVal = Math.max(...values);
    const maxIdx = values.indexOf(maxVal);
    const topLabel = segments[maxIdx]?.label || "Top segment";
    const share = Math.round((maxVal / total) * 100);
    return `${title} is led by ${topLabel} at ${share}% share.`;
  }
  if (card.type === "table") {
    const rows = card.rows || [];
    const columns = card.columns || [];
    const topRow = rows[0] || [];
    const topLabel = topRow[0] || "Top row";
    return `${title} shows ${rows.length} rows across ${columns.length} columns. First entry: ${topLabel}.`;
  }
  if (card.type === "list") {
    const items = card.items || [];
    if (!items.length) return `Highlights for ${title}.`;
    const first = items[0];
    return `${title} highlights ${first.label} at ${first.value}.`;
  }
  if (card.type === "composite") {
    const widgets = card.widgets || [];
    if (!widgets.length) return `Multi-view analysis for ${title}.`;
    const labels = widgets.map(w => w.label).filter(Boolean);
    const shown = labels.slice(0, 2).join(", ");
    const rest = labels.length > 2 ? ` and ${labels.length - 2} more` : "";
    return `${widgets.length} views — ${shown}${rest}.`;
  }
  if (card.type === "sankey") {
    const sources = card.sources || [];
    const targets = card.targets || [];
    if (!sources.length || !targets.length) return `Flow analysis for ${title}.`;
    const topSource = sources.reduce((a, b) => (b.value > a.value ? b : a), sources[0]);
    const topTarget = targets.reduce((a, b) => (b.value > a.value ? b : a), targets[0]);
    return `${topSource.label} is the largest source, ${topTarget.label} the top destination.`;
  }
  if (card.type === "scatter") {
    return `Scatter analysis for ${title} — look for clusters and outliers.`;
  }
  if (card.type === "treemap") {
    const tiles = card.tiles || [];
    if (!tiles.length) return `Proportional breakdown for ${title}.`;
    const top = tiles.reduce((a, b) => (b.value > a.value ? b : a), tiles[0]);
    return `${top.label} is the largest segment in ${title}.`;
  }
  if (card.type === "echart-solo") {
    return `Interactive chart for ${title}.`;
  }
  return "";
};

const makeKpi = (label, value, trendText, direction = "up", spark = [], pct = "") => ({
  label,
  value,
  trendText,
  direction,
  spark,
  pct
});

const kpiStatus = (value, target, lowerIsBetter = false) => {
  if (lowerIsBetter) {
    if (value <= target) return "green";
    if (value <= target * 1.15) return "yellow";
    return "red";
  }
  if (value >= target) return "green";
  if (value >= target * 0.85) return "yellow";
  return "red";
};

const barScale = (value, target) => {
  const max = Math.max(value, target) * 1.25 || 1;
  return {
    barPct: Math.round(Math.min((value / max) * 100, 100)),
    targetPct: Math.round(Math.min((target / max) * 100, 100))
  };
};

const makeExecKpi = (label, value, subtitle, changeText, target, status, bar, lowerIsBetter = false) => ({
  label, value, subtitle, changeText, target, status, ...bar, lowerIsBetter
});

const buildSparkSvg = (data, direction, uid) => {
  const nums = (data || []).map(Number).filter(v => !isNaN(v));
  if (nums.length < 2) return "";
  const W = 120, H = 56;
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const range = max - min || 1;
  const pts = nums.map((v, i) => [
    (i / (nums.length - 1)) * W,
    H - ((v - min) / range) * (H - 6) - 3
  ]);
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area = `${line} L${W},${H} L0,${H} Z`;
  const stroke = direction === "up" ? "#16a34a" : "#dc2626";
  return `<svg class="kpi-spark-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    <path d="${line}" fill="none" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
};

const renderKpis = (kpis = []) => {
  if (!dashboardKpis) return;
  dashboardKpis.innerHTML = "";
  kpis.forEach((kpi, i) => {
    const el = document.createElement("article");
    el.className = "kpi";

    if (kpi.status) {
      const num = parseFloat(kpi.changeText);
      const arrow = num > 0 ? "↑" : num < 0 ? "↓" : "→";
      const isImproving = kpi.lowerIsBetter ? num <= 0 : num >= 0;
      const trendClass = num === 0 ? "neutral" : isImproving ? "up" : "down";
      el.innerHTML = `
        <div class="kpi-top">
          <span class="kpi-label">${kpi.label}</span>
          <strong>${kpi.value}</strong>
          ${kpi.subtitle ? `<span class="kpi-subtitle">${kpi.subtitle}</span>` : ""}
        </div>
        <div class="kpi-bottom">
          <div class="kpi-meta">
            <span class="kpi-trend ${trendClass}">${arrow} ${kpi.changeText}</span>
            <span class="kpi-target">Target: ${kpi.target}</span>
          </div>
          <div class="kpi-bar">
            <div class="kpi-bar-fill" style="width: ${kpi.barPct ?? 0}%"></div>
            <div class="kpi-bar-target" style="left: ${kpi.targetPct ?? 0}%"></div>
          </div>
        </div>
      `;
    } else {
      const [delta = "", vsPart = ""] = (kpi.trendText || "").split(" vs ");
      const arrow = kpi.direction === "up" ? "↑" : "↓";
      el.innerHTML = `
        <span class="kpi-label">${kpi.label}</span>
        <strong>${kpi.value}</strong>
        <span class="kpi-trend ${kpi.direction}">${arrow} ${delta}${vsPart ? ` <span class="kpi-vs-inline">vs ${vsPart}</span>` : ""}</span>
      `;
    }

    dashboardKpis.appendChild(el);
  });
};

const buildLineSvg = (labels, series, options = {}) => {
  const svgW = 640;
  const svgH = 200;
  const padTop = 8;
  const padBottom = 4;
  const innerH = svgH - padTop - padBottom;

  const rawValues = Array.isArray(series) && series.length
    ? series.map((v) => Number(v) || 0)
    : [0];
  const rawLabels = Array.isArray(labels) ? labels : [];

  // Interpolate sparse data to a denser series for realistic point density
  const DENSE_TARGET = 24;
  let denseValues = rawValues;
  let originalPositions = rawValues.map((_, i) => i);
  if (rawValues.length >= 2 && rawValues.length < DENSE_TARGET) {
    const segments = rawValues.length - 1;
    const stepsPerSeg = Math.round((DENSE_TARGET - 1) / segments);
    denseValues = [];
    originalPositions = [0];
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < stepsPerSeg; j++) {
        const t = j / stepsPerSeg;
        denseValues.push(rawValues[i] + (rawValues[i + 1] - rawValues[i]) * t);
      }
      originalPositions.push(denseValues.length);
    }
    denseValues.push(rawValues[rawValues.length - 1]);

    // Add realistic micro-fluctuations to interpolated (non-original) points
    const dataSpan = (Math.max(...rawValues) - Math.min(...rawValues)) || 1;
    const noiseAmp = dataSpan * 0.055;
    const originalSet = new Set(originalPositions);
    // Deterministic noise: stable per data set, uses index + data fingerprint as seed
    const seed = rawValues.reduce((s, v, i) => s + v * (i + 1), 0);
    const noise = (i) => {
      const x = Math.sin(i * 127.1 + seed * 0.01) * 43758.5453;
      return (x - Math.floor(x)) * 2 - 1;
    };
    denseValues = denseValues.map((v, i) => originalSet.has(i) ? v : v + noise(i) * noiseAmp);
  }

  const values = denseValues;
  const count = Math.max(values.length, 1);

  const rawMax = Math.max(...rawValues);
  const rawMin = Math.min(...rawValues);
  const safeMax = Number.isFinite(rawMax) ? rawMax : 1;
  const safeMin = Number.isFinite(rawMin) ? rawMin : 0;
  const span = safeMax - safeMin || 1;
  const yPad = span * 0.12;
  const max = safeMax + yPad;
  const min = safeMin - yPad;
  const range = max - min || 1;

  const scaleX = (idx) => (idx / (count - 1 || 1)) * svgW;
  const scaleY = (val) => padTop + innerH - ((val - min) / range) * innerH;

  const defaultYFormatter = (val) => {
    const abs = Math.abs(val);
    if (abs >= 100) return Number(val).toFixed(0);
    if (abs >= 10) return Number(val).toFixed(1);
    return Number(val).toFixed(2);
  };
  const yFormatter = options.yFormatter || defaultYFormatter;
  const xFormatter = options.xFormatter || ((label) => `${label ?? ""}`);

  const pts = values.map((v, idx) => [scaleX(idx), scaleY(v)]);

  // Straight line segments between data points (realistic, matches reference style)
  const linePath = 'M ' + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ');
  const bottomY = padTop + innerH;
  const areaPath = `${linePath} L ${scaleX(count - 1).toFixed(1)},${bottomY} L 0,${bottomY} Z`;

  const gradId = `dash-line-${Math.random().toString(36).slice(2, 8)}`;
  const lineColor = options.lineColor || "#2563eb";
  const fillColor = options.fillColor || "#2563eb";

  const target = options.targetSeries || null;
  let targetPath = "";
  if (Array.isArray(target) && target.length) {
    const tpts = target.map((v, idx) => [scaleX(idx), scaleY(Number(v) || 0)]);
    const tPath = 'M ' + tpts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' L ');
    targetPath = `<path d="${tPath}" fill="none" stroke="#ef4444" stroke-width="2" stroke-dasharray="6 6" />`;
  }

  // 5 horizontal grid lines + vertical lines at original data positions
  const gridCount = 5;
  const gridSvgLines = [];
  const yLabelItems = [];
  for (let i = 0; i < gridCount; i++) {
    const val = max - (range / (gridCount - 1)) * i;
    const y = scaleY(val).toFixed(1);
    const pct = (scaleY(val) / svgH * 100).toFixed(1);
    gridSvgLines.push(`<line x1="0" y1="${y}" x2="${svgW}" y2="${y}" stroke="#eef1f6" stroke-width="0.75" />`);
    yLabelItems.push(`<span style="top:${pct}%">${yFormatter(val)}</span>`);
  }
  const vGridLines = originalPositions.map(pos => {
    const x = scaleX(pos).toFixed(1);
    return `<line x1="${x}" y1="0" x2="${x}" y2="${svgH}" stroke="#eef1f6" stroke-width="0.75" />`;
  }).join('');

  // HTML dots layered over SVG — perfect circles unaffected by preserveAspectRatio="none"
  const dotsHtml = pts.map(([x, y]) => {
    const xPct = (x / svgW * 100).toFixed(2);
    const yPct = (y / svgH * 100).toFixed(2);
    return `<span class="chart-dot" style="left:${xPct}%;top:${yPct}%;border-color:${lineColor}"></span>`;
  }).join('');

  // X labels: absolutely positioned at each original data point
  const xLabelHtml = originalPositions.map((pos, i) => {
    const xPct = (scaleX(pos) / svgW * 100).toFixed(2);
    const label = rawLabels[i] != null ? xFormatter(rawLabels[i]) : '';
    if (i === 0) return `<span style="position:absolute;left:0">${label}</span>`;
    if (i === originalPositions.length - 1) return `<span style="position:absolute;right:0">${label}</span>`;
    return `<span style="position:absolute;left:${xPct}%;transform:translateX(-50%)">${label}</span>`;
  }).join('');

  // Register scrubber data so attachChartScrubber can access it by ID
  const chartId = `chart-${Math.random().toString(36).slice(2, 8)}`;
  chartRegistry[chartId] = {
    pcts: pts.map(([x, y]) => [+(x / svgW * 100).toFixed(2), +(y / svgH * 100).toFixed(2)]),
    values: denseValues,
    labels: rawLabels,
    orig: originalPositions,
    color: lineColor,
  };

  return `
    <div class="chart-wrap">
      <div class="chart-y-labels" style="height:${svgH}px">${yLabelItems.join('')}</div>
      <div class="chart-plot">
        <div class="chart-canvas" data-chart-id="${chartId}">
          <svg viewBox="0 0 ${svgW} ${svgH}" preserveAspectRatio="none" aria-label="Line chart">
            <defs>
              <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="${fillColor}" stop-opacity="0.08" />
                <stop offset="100%" stop-color="${fillColor}" stop-opacity="0.01" />
              </linearGradient>
            </defs>
            ${gridSvgLines.join('')}
            ${vGridLines}
            <path d="${areaPath}" fill="url(#${gradId})" />
            <path d="${linePath}" fill="none" stroke="${lineColor}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            ${targetPath}
          </svg>
          <div class="chart-dots-layer">${dotsHtml}</div>
        </div>
        <div class="chart-x-labels">${xLabelHtml}</div>
      </div>
    </div>
  `;
};

const buildBarChart = (labels = [], series = [], options = {}) => {
  const paired = labels.map((label, i) => ({ label, val: Number(series[i]) || 0 }));
  paired.sort((a, b) => b.val - a.val);
  const sortedLabels = paired.map((p) => p.label);
  const vals = paired.map((p) => p.val);
  labels = sortedLabels;
  const max = Math.max(...vals, 1);
  const formatter = options.valueFormatter || ((v) => `${v}${options.suffix || ""}`);

  // Gradient fills for a professional data-viz look
  const palette = ["linear-gradient(90deg, var(--accent) 0%, #60a5fa 100%)"];

  // Vertical grid lines at 25%, 50%, 75% of track width
  const gridLines = [25, 50, 75, 100].map(p =>
    `<div class="hbar-vline" style="left:${p}%"></div>`
  ).join("");

  // X-axis tick labels using actual values at each grid position
  const xTicks = [0, 25, 50, 75, 100].map((p, i) => {
    const rawVal = (max * p) / 100;
    const label = p === 0 ? "0" : formatter(rawVal, 0).replace(/\.0+(%|$)/, "$1");
    const pos = i === 0 ? "left:0" : i === 4 ? "right:0" : `left:${p}%;transform:translateX(-50%)`;
    return `<span style="position:absolute;${pos}">${label}</span>`;
  }).join("");

  const bars = labels.map((label, idx) => {
    const value = vals[idx];
    const widthPct = ((value / max) * 100).toFixed(2);
    const color = palette[idx % palette.length];
    return `
      <div class="hbar-row">
        <div class="hbar-meta">
          <span class="hbar-label">${label}</span>
          <span class="hbar-val">${formatter(value, idx)}</span>
        </div>
        <div class="hbar-track">
          <div class="hbar-fill" style="width:${widthPct}%;background:${color}"></div>
        </div>
      </div>`;
  }).join("");

  return `
    <div class="hbar-chart">
      <div class="hbar-body">
        <div class="hbar-vlines" aria-hidden="true">${gridLines}</div>
        <div class="hbar-rows">${bars}</div>
      </div>
      <div class="hbar-xaxis">${xTicks}</div>
    </div>`;
};

const buildDonut = (segments = [], totalLabel = "", centerLabel = "discharges") => {
  const r = 68;
  const sw = 12; // ring stroke width
  const circumference = 2 * Math.PI * r;
  let offset = 0;
  // Match legend dot colors: primary, secondary, accent, neutral
  const colors = ["var(--accent)", "#60a5fa", "#6366f1", "#94a3b8"];
  const segs = [];
  const dividers = [];

  const addDivider = (angle) => {
    const inner = r - sw / 2 - 1;
    const outer = r + sw / 2 + 1;
    const x1 = (100 + inner * Math.cos(angle)).toFixed(2);
    const y1 = (100 + inner * Math.sin(angle)).toFixed(2);
    const x2 = (100 + outer * Math.cos(angle)).toFixed(2);
    const y2 = (100 + outer * Math.sin(angle)).toFixed(2);
    dividers.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="white" stroke-width="4" stroke-linecap="butt" />`);
  };

  segments.forEach((seg, idx) => {
    const value = Number(seg.value) || 0;
    const pct = value / 100;
    const segLen = pct * circumference;
    const dash = `${segLen} ${circumference}`;
    const style = `stroke:${colors[idx % colors.length]}; stroke-dasharray:${dash}; stroke-dashoffset:${-offset};`;
    segs.push(`<circle class="donut-seg" cx="100" cy="100" r="${r}" style="${style}" />`);
    // Divider at the start of every segment (angle=0 for idx=0 gives the top divider)
    addDivider((offset / circumference) * 2 * Math.PI);
    offset += segLen;
  });

  return `
    <div class="donut">
      <svg viewBox="0 0 200 200" aria-label="Donut chart">
        <circle class="donut-base" cx="100" cy="100" r="${r}" />
        ${segs.join("")}
        ${dividers.join("")}
      </svg>
      <div class="donut-center">
        <strong>${totalLabel}</strong>
        <span>${centerLabel}</span>
      </div>
    </div>
  `;
};

const MAX_VISIBLE_TABLE_ROWS = 6;

const buildTable = (columns = [], rows = []) => {
  const visibleRows = rows.slice(0, MAX_VISIBLE_TABLE_ROWS);
  return `
    <div class="table">
      <div class="table-row header">
        ${columns.map((col) => `<span>${col}</span>`).join("")}
      </div>
      ${visibleRows
        .map(
          (row) =>
            `<div class="table-row">${row
              .map((cell) => `<span>${cell}</span>`)
              .join("")}</div>`
        )
        .join("")}
    </div>
  `;
};

const buildList = (items = []) =>
  `<ul class="list">${items
    .map((item) => {
      const label = item.type
        ? `<span><i class="dot ${item.type}"></i>${item.label}</span>`
        : `<span>${item.label}</span>`;
      return `<li>${label}<strong>${item.value}</strong></li>`;
    })
    .join("")}</ul>`;

const buildTreemap = (tiles, opts = {}) => {
  const W = 1000;
  const H = 200;
  const outerGap = 3;
  const innerGap = 2;
  const PALETTE = [
    ['#1e3a8a', '#1e40af', '#2563eb', '#1d4ed8', '#3b82f6'],
    ['#0c4a6e', '#075985', '#0369a1', '#0284c7', '#0ea5e9'],
    ['#134e4a', '#115e59', '#0f766e', '#0d9488', '#0891b2'],
    ['#3b0764', '#4c1d95', '#6d28d9', '#5b21b6', '#7c3aed']
  ];
  const formatValue = opts.formatValue || ((v) => `$${parseFloat(v).toFixed(1)}M`);
  const sorted = [...tiles].sort((a, b) => b.value - a.value);
  const total = sorted.reduce((s, t) => s + t.value, 0);
  if (!total) return '';

  const binaryLayout = (items, x, y, w, h) => {
    const rects = [];
    const recurse = (its, rx, ry, rw, rh) => {
      if (!its.length) return;
      if (its.length === 1) { rects.push({ item: its[0], x: rx, y: ry, w: rw, h: rh }); return; }
      const iTotal = its.reduce((s, i) => s + i.value, 0);
      let runSum = 0, splitIdx = 1;
      for (let i = 0; i < its.length - 1; i++) {
        runSum += its[i].value;
        if (runSum >= iTotal / 2) { splitIdx = i + 1; break; }
      }
      const ratio = its.slice(0, splitIdx).reduce((s, i) => s + i.value, 0) / iTotal;
      if (rw >= rh) {
        recurse(its.slice(0, splitIdx), rx, ry, rw * ratio, rh);
        recurse(its.slice(splitIdx), rx + rw * ratio, ry, rw * (1 - ratio), rh);
      } else {
        recurse(its.slice(0, splitIdx), rx, ry, rw, rh * ratio);
        recurse(its.slice(splitIdx), rx, ry + rh * ratio, rw, rh * (1 - ratio));
      }
    };
    recurse(items, x, y, w, h);
    return rects;
  };

  // Helpers: convert viewBox coords → CSS percentage strings
  const px = (v) => `${(v / W * 100).toFixed(3)}%`;
  const py = (v) => `${(v / H * 100).toFixed(3)}%`;
  const labelDiv = (lx, ly, lw, lh, lines) =>
    `<div style="position:absolute;left:${px(lx)};top:${py(ly)};width:${px(lw)};height:${py(lh)};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;pointer-events:none;overflow:hidden;padding:3px">${lines}</div>`;

  const parentRects = binaryLayout(sorted, 0, 0, W, H);
  let svgRects = '';
  let htmlLabels = '';

  parentRects.forEach((r) => {
    const { item, x, y, w, h } = r;
    const colorIdx = sorted.findIndex(s => s === item);
    const palette = PALETTE[colorIdx % PALETTE.length];
    const ox = x + outerGap / 2, oy = y + outerGap / 2;
    const ow = w - outerGap, oh = h - outerGap;

    svgRects += `<rect x="${ox.toFixed(1)}" y="${oy.toFixed(1)}" width="${ow.toFixed(1)}" height="${oh.toFixed(1)}" fill="${palette[0]}" rx="3"/>`;

    const hasChildren = item.children && item.children.length > 0;
    if (hasChildren && ow > 60 && oh > 70) {
      const headerH = Math.min(32, oh * 0.22);
      const pad = 4;
      const ca = { x: ox + pad, y: oy + headerH + pad, w: ow - pad * 2, h: oh - headerH - pad * 2 };

      if (ca.w > 8 && ca.h > 8) {
        const sortedC = [...item.children].sort((a, b) => b.value - a.value);
        binaryLayout(sortedC, ca.x, ca.y, ca.w, ca.h).forEach((cr, ci) => {
          const cpx = cr.x + innerGap / 2, cpy = cr.y + innerGap / 2;
          const cpw = Math.max(cr.w - innerGap, 0), cph = Math.max(cr.h - innerGap, 0);
          svgRects += `<rect x="${cpx.toFixed(1)}" y="${cpy.toFixed(1)}" width="${cpw.toFixed(1)}" height="${cph.toFixed(1)}" fill="${palette[1 + ci]}" rx="2"/>`;
          const showL = cpw > 55 && cph > 22;
          const showV = cpw > 70 && cph > 42;
          if (showL) {
            const nameSpan = `<span style="font-size:11px;font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;text-align:center">${cr.item.label}</span>`;
            const valSpan = showV ? `<span style="font-size:10px;color:rgba(255,255,255,0.8);white-space:nowrap">${formatValue(cr.item.value)}</span>` : '';
            htmlLabels += labelDiv(cpx, cpy, cpw, cph, nameSpan + valSpan);
          }
        });
      }

      // Facility header
      if (ow > 55) {
        const showFacVal = ow > 130;
        const nameSpan = `<span style="font-size:12px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;text-align:center">${item.label}</span>`;
        const valSpan = showFacVal ? `<span style="font-size:10px;color:rgba(255,255,255,0.75);white-space:nowrap">${formatValue(item.value)}</span>` : '';
        htmlLabels += labelDiv(ox, oy, ow, headerH, nameSpan + valSpan);
      }
    } else {
      const showL = ow > 50 && oh > 25;
      const showV = ow > 65 && oh > 45;
      if (showL) {
        const nameSpan = `<span style="font-size:12px;font-weight:600;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;text-align:center">${item.label}</span>`;
        const valSpan = showV ? `<span style="font-size:10px;color:rgba(255,255,255,0.82);white-space:nowrap">${formatValue(item.value)}</span>` : '';
        htmlLabels += labelDiv(ox, oy, ow, oh, nameSpan + valSpan);
      }
    }
  });

  return `<div style="position:relative;border-radius:4px;overflow:hidden;flex:1;min-height:${H}px">
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">${svgRects}</svg>
    ${htmlLabels}
  </div>`;
};

const buildScatterPlot = (points, opts = {}) => {
  if (!points.length) return '';
  const xLabel = opts.xLabel || 'X';
  const yLabel = opts.yLabel || 'Y';

  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  const xMin = Math.min(...xs);
  const xMax = Math.max(...xs);
  const yRaw = { min: Math.min(...ys), max: Math.max(...ys) };
  // Extend y range to include 0 and add padding
  const yMin = Math.min(yRaw.min, 0) - 1;
  const yMax = yRaw.max + 1;
  const xRange = xMax - xMin || 1;
  const yRange = yMax - yMin || 1;

  // Map data → percentage within plot area
  const toXPct = (v) => ((v - xMin) / xRange * 100).toFixed(2);
  const toYPct = (v) => (100 - (v - yMin) / yRange * 100).toFixed(2);

  // Grid lines for y axis (nice values)
  const yTickCount = 5;
  const yStep = yRange / yTickCount;
  const yTicks = [];
  for (let i = 0; i <= yTickCount; i++) {
    const val = yMin + i * yStep;
    yTicks.push(val);
  }

  // X axis ticks (3-4 labels)
  const xTickCount = 4;
  const xStep = xRange / xTickCount;
  const xTicks = [];
  for (let i = 0; i <= xTickCount; i++) {
    xTicks.push(xMin + i * xStep);
  }

  // Build SVG grid + axes
  const gridLines = yTicks.map(v => {
    const yp = toYPct(v);
    const isZero = Math.abs(v) < yStep * 0.1;
    return `<line x1="0" y1="${yp}%" x2="100%" y2="${yp}%" stroke="${isZero ? 'var(--text-muted)' : 'var(--border)'}" stroke-width="${isZero ? 1.5 : 0.8}" stroke-dasharray="${isZero ? 'none' : '4,4'}"/>`;
  }).join('');

  const yAxisLabels = yTicks.map(v => {
    const yp = parseFloat(toYPct(v));
    const label = v >= 0 ? `+${v.toFixed(1)}%` : `${v.toFixed(1)}%`;
    return `<div class="scatter-y-label" style="bottom:calc(${100 - yp}% - 8px)">${label}</div>`;
  }).join('');

  const xAxisLabels = xTicks.map(v => {
    const xp = parseFloat(toXPct(v));
    const label = v >= 1000 ? `${(v / 1000).toFixed(1)}k` : Math.round(v).toString();
    return `<div class="scatter-x-label" style="left:${xp}%">${label}</div>`;
  }).join('');

  // Dots
  const dots = points.map(p => {
    const xp = toXPct(p.x);
    const yp = toYPct(p.y);
    const positive = p.y >= 0;
    const colorClass = positive ? 'scatter-dot--pos' : 'scatter-dot--neg';
    const xVal = p.x >= 1000 ? `${(p.x / 1000).toFixed(1)}k` : p.x;
    const tipHtml = `<div class="scatter-tip"><strong>${p.label}</strong><span>${yLabel}: ${p.y >= 0 ? '+' : ''}${p.y}%</span><span>${xLabel}: ${xVal}</span></div>`;
    return `<div class="scatter-dot ${colorClass}" style="left:${xp}%;top:${yp}%">${tipHtml}</div>`;
  }).join('');

  return `
  <div class="scatter-wrap">
    <div class="scatter-y-axis">${yAxisLabels}</div>
    <div class="scatter-area">
      <svg class="scatter-grid" style="position:absolute;inset:0;width:100%;height:100%;overflow:visible">${gridLines}</svg>
      ${dots}
      <div class="scatter-x-axis">${xAxisLabels}</div>
    </div>
    <div class="scatter-x-title">${xLabel}</div>
    <div class="scatter-y-title">${yLabel}</div>
  </div>`;
};

const buildSankey = (sources, targets) => {
  if (!sources.length || !targets.length) return '';

  const W = 520, H = 220, nodeW = 8, gap = 5;
  const srcX = 65, tgtX = W - 90;
  const srcColors = ['#2563eb', '#7c3aed', '#059669', '#d97706'];

  const srcTotal = sources.reduce((a, s) => a + s.value, 0);
  const tgtTotal = targets.reduce((a, t) => a + t.value, 0);
  const srcAvail = H - (sources.length - 1) * gap;
  const tgtAvail = H - (targets.length - 1) * gap;

  let y = 0;
  const srcNodes = sources.map((s, i) => {
    const h = Math.max((s.value / srcTotal) * srcAvail, 4);
    const n = { label: s.label, value: s.value, x: srcX, y, h, color: srcColors[i % srcColors.length] };
    y += h + gap;
    return n;
  });

  y = 0;
  const tgtNodes = targets.map((t) => {
    const h = Math.max((t.value / tgtTotal) * tgtAvail, 4);
    const n = { label: t.label, value: t.value, x: tgtX, y, h, color: '#475569' };
    y += h + gap;
    return n;
  });

  const srcOffsets = srcNodes.map(() => 0);
  const tgtOffsets = tgtNodes.map(() => 0);
  const paths = [];

  srcNodes.forEach((src, si) => {
    tgtNodes.forEach((tgt, ti) => {
      const hSrc = (tgt.value / tgtTotal) * src.h;
      const hTgt = (src.value / srcTotal) * tgt.h;
      const x0 = src.x + nodeW, y0 = src.y + srcOffsets[si];
      const x1 = tgt.x, y1 = tgt.y + tgtOffsets[ti];
      const cpx = (x0 + x1) / 2;
      paths.push(`<path d="M${x0},${y0} C${cpx},${y0} ${cpx},${y1} ${x1},${y1} L${x1},${y1+hTgt} C${cpx},${y1+hTgt} ${cpx},${y0+hSrc} ${x0},${y0+hSrc} Z" fill="${src.color}" opacity="0.38"/>`);
      srcOffsets[si] += hSrc;
      tgtOffsets[ti] += hTgt;
    });
  });

  const nodesSvg = [
    ...srcNodes.map(n => `<rect x="${n.x}" y="${n.y}" width="${nodeW}" height="${n.h}" fill="${n.color}" rx="1.5"/>`),
    ...tgtNodes.map(n => `<rect x="${n.x}" y="${n.y}" width="${nodeW}" height="${n.h}" fill="${n.color}" rx="1.5"/>`)
  ].join('');

  const fmtSrc = (v) => `${v}%`;
  const fmtTgt = (v) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v);

  const labelsSvg = [
    ...srcNodes.map(n => `<text x="${n.x - 5}" y="${n.y + n.h / 2 - 1}" text-anchor="end" font-family="inherit"><tspan fill="var(--text-secondary)" font-size="8">${n.label}</tspan><tspan x="${n.x - 5}" dy="9" fill="var(--muted)" font-size="7">${fmtSrc(n.value)}</tspan></text>`),
    ...tgtNodes.map(n => `<text x="${n.x + nodeW + 5}" y="${n.y + n.h / 2 - 1}" font-family="inherit"><tspan fill="var(--text-secondary)" font-size="8">${n.label}</tspan><tspan x="${n.x + nodeW + 5}" dy="9" fill="var(--muted)" font-size="7">${fmtTgt(n.value)}</tspan></text>`)
  ].join('');

  return `<div class="sankey-wrap"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" style="display:block;width:100%;height:100%">${paths.join('')}${nodesSvg}${labelsSvg}</svg></div>`;
};

/* ── Population Health: Composite mini-widget builders ─── */

const mountRiskHistogram = (el, buckets) => {
  if (!buckets || !buckets.length) return;
  const total = buckets.reduce((s, b) => s + b.patients, 0);
  const barColors = ["#22c55e", "#84cc16", "#eab308", "#f97316", "#ef4444"];
  const barColorsFade = ["#bbf7d0", "#d9f99d", "#fef08a", "#fed7aa", "#fecaca"];
  const avg = Math.round(total / buckets.length);

  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    tooltip: {
      trigger: "axis", axisPointer: { type: "shadow" },
      formatter: p => {
        const b = buckets[p[0].dataIndex];
        const pct = ((b.patients / total) * 100).toFixed(1);
        return `<strong>${b.bucket} Risk</strong><br/>${b.patients.toLocaleString()} patients (${pct}%)`;
      }
    },
    grid: { left: 40, right: 16, top: 16, bottom: 28 },
    xAxis: {
      type: "category",
      data: buckets.map(b => b.bucket),
      axisLabel: { fontSize: 11, color: "#334155", fontWeight: 500 },
      axisLine: { lineStyle: { color: "#e2e8f0" } },
      axisTick: { show: false }
    },
    yAxis: {
      type: "value",
      axisLabel: { fontSize: 10, color: "#94a3b8", formatter: v => v >= 1000 ? `${(v/1000).toFixed(1)}k` : v },
      splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
      axisLine: { show: false }
    },
    series: [
      {
        name: "Capacity", type: "bar", barWidth: "60%", barGap: "-100%", z: 1, silent: true,
        data: buckets.map((b, i) => ({
          value: Math.max(...buckets.map(x => x.patients)) * 1.05,
          itemStyle: { color: barColorsFade[i], opacity: 0.35, borderRadius: [6, 6, 0, 0] }
        })),
        animation: false
      },
      {
        name: "Patients", type: "bar", barWidth: "60%", z: 2,
        data: buckets.map((b, i) => ({
          value: b.patients,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: barColors[i] },
              { offset: 0.85, color: barColors[i] + "cc" }
            ]),
            borderRadius: [6, 6, 0, 0]
          }
        })),
        label: {
          show: true, position: "inside", fontSize: 12, fontWeight: 700, color: "#fff",
          formatter: p => {
            const pct = ((p.value / total) * 100).toFixed(0);
            return `${p.value.toLocaleString()}\n${pct}%`;
          }
        },
        markLine: {
          silent: true,
          symbol: "none",
          lineStyle: { color: "#475569", type: "dashed", width: 1.5 },
          label: { fontSize: 10, color: "#475569", formatter: `avg ${avg.toLocaleString()}` },
          data: [{ yAxis: avg }]
        },
        animationDelay: (idx) => idx * 100
      }
    ]
  });
  echartsInstances.push(chart);
};

const mountRegionBars = (el, regions) => {
  if (!regions || !regions.length) return;
  const sorted = [...regions].sort((a, b) => b.avgRisk - a.avgRisk);
  const riskColor = (v) => {
    if (v >= 48) return ["#dc2626", "#f87171"];
    if (v >= 38) return ["#f59e0b", "#fbbf24"];
    if (v >= 32) return ["#3b82f6", "#60a5fa"];
    return ["#22c55e", "#4ade80"];
  };
  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      formatter: p => {
        const d = sorted[p[0].dataIndex];
        return `<strong>${d.name}</strong><br/>Avg Risk: ${d.avgRisk}<br/>${d.patients.toLocaleString()} patients`;
      }
    },
    grid: { left: 8, right: 40, top: 10, bottom: 10, containLabel: true },
    xAxis: {
      type: "value",
      max: 60,
      axisLabel: { show: false },
      splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
      axisLine: { show: false }
    },
    yAxis: {
      type: "category",
      data: sorted.map(r => r.name),
      axisLabel: { fontSize: 11, color: "#334155", fontWeight: 500 },
      axisLine: { show: false },
      axisTick: { show: false }
    },
    series: [{
      type: "bar",
      data: sorted.map(r => {
        const [c1, c2] = riskColor(r.avgRisk);
        return {
          value: r.avgRisk,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
              { offset: 0, color: c1 },
              { offset: 1, color: c2 }
            ]),
            borderRadius: [0, 4, 4, 0]
          }
        };
      }),
      barWidth: "55%",
      label: { show: true, position: "right", fontSize: 12, fontWeight: 700, color: "#0f172a" },
      animationDelay: (idx) => idx * 80
    }]
  });
  echartsInstances.push(chart);
};

const mountRegionMap = (el, regions) => {
  if (!regions || !regions.length) return;
  const riskColor = (v) => {
    if (v >= 48) return "#ef4444";
    if (v >= 38) return "#f59e0b";
    if (v >= 32) return "#3b82f6";
    return "#22c55e";
  };
  const maxPatients = Math.max(...regions.map(r => r.patients));

  const renderMap = (geoJson) => {
    if (!echarts.getMap("USA")) echarts.registerMap("USA", geoJson);
    const chart = echarts.init(el, null, { renderer: "svg" });
    chart.setOption({
      tooltip: {
        trigger: "item",
        formatter: p => {
          if (!p.data || !p.data.info) return "";
          const r = p.data.info;
          return `<strong>${r.name}</strong><br/>Avg Risk Score: <strong>${r.avgRisk}</strong><br/>${r.patients.toLocaleString()} patients`;
        }
      },
      geo: {
        map: "USA",
        roam: false,
        zoom: 1.8,
        center: [-96, 38.5],
        top: 10,
        bottom: 10,
        left: 10,
        right: 10,
        itemStyle: { areaColor: "#f1f5f9", borderColor: "#cbd5e1", borderWidth: 0.4 },
        emphasis: { disabled: true },
        silent: true,
        label: { show: false }
      },
      series: [{
        type: "effectScatter",
        coordinateSystem: "geo",
        data: regions.map(r => ({
          name: r.name,
          value: [r.lng, r.lat, r.avgRisk],
          info: r,
          symbolSize: 6 + (r.patients / maxPatients) * 8,
          itemStyle: {
            color: riskColor(r.avgRisk),
            shadowBlur: 6,
            shadowColor: riskColor(r.avgRisk) + "44"
          }
        })),
        rippleEffect: { brushType: "stroke", scale: 2, period: 5 },
        label: {
          show: true,
          formatter: p => p.data.info.name.replace(" District", ""),
          position: "top",
          distance: 6,
          fontSize: 9,
          color: "#475569",
          fontWeight: 600
        }
      }]
    });
    echartsInstances.push(chart);
  };

  if (usaGeoCache) { renderMap(usaGeoCache); return; }

  fetch("/usa-geo.json")
    .then(r => r.json())
    .then(json => { usaGeoCache = json; renderMap(json); })
    .catch(() => mountRegionBars(el, regions));
};

const mountCohortHeatmap = (el, heatmap) => {
  const conditions = heatmap.conditions || [];
  const riskLevels = heatmap.riskLevels || [];
  const values = heatmap.values || [];
  if (!conditions.length || !values.length) return;
  const data = [];
  values.forEach((row, ri) => row.forEach((v, ci) => data.push([ci, ri, v])));
  const flat = values.flat();
  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    tooltip: {
      position: "top",
      formatter: p => `${conditions[p.value[1]]} × ${riskLevels[p.value[0]]}<br/><strong>${p.value[2]}</strong> patients`
    },
    grid: { left: 90, right: 12, top: 8, bottom: 36 },
    xAxis: {
      type: "category",
      data: riskLevels,
      position: "bottom",
      axisLabel: { fontSize: 11, color: "#64748b", fontWeight: 600 },
      axisLine: { show: false },
      axisTick: { show: false },
      splitArea: { show: false }
    },
    yAxis: {
      type: "category",
      data: conditions,
      axisLabel: { fontSize: 11, color: "#334155" },
      axisLine: { show: false },
      axisTick: { show: false },
      splitArea: { show: false }
    },
    visualMap: {
      min: Math.min(...flat),
      max: Math.max(...flat),
      calculable: false,
      orient: "horizontal",
      left: "center",
      bottom: 0,
      itemWidth: 12,
      itemHeight: 60,
      textStyle: { fontSize: 10, color: "#94a3b8" },
      inRange: { color: ["#eff6ff", "#93c5fd", "#3b82f6", "#1e40af"] }
    },
    series: [{
      type: "heatmap",
      data: data,
      label: { show: true, fontSize: 12, fontWeight: 700, color: "#1e293b" },
      emphasis: { itemStyle: { shadowBlur: 6, shadowColor: "rgba(0,0,0,0.15)" } },
      itemStyle: { borderWidth: 3, borderColor: "#fff", borderRadius: 4 }
    }]
  });
  echartsInstances.push(chart);
};

const mountRegionTrends = (el, regions) => {
  if (!regions || !regions.length) return;
  const months = ["Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan"];
  const palette = multiSeriesPalette.slice(0, 5);
  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    tooltip: { trigger: "axis" },
    legend: {
      bottom: 0,
      textStyle: { fontSize: 10, color: "#64748b" },
      itemWidth: 12,
      itemHeight: 8,
      itemGap: 10
    },
    grid: { left: 8, right: 8, top: 8, bottom: 40, containLabel: true },
    xAxis: {
      type: "category",
      data: months,
      boundaryGap: false,
      axisLabel: { fontSize: 10, color: "#94a3b8" },
      axisLine: { lineStyle: { color: "#e2e8f0" } }
    },
    yAxis: {
      type: "value",
      axisLabel: { fontSize: 10, color: "#94a3b8" },
      splitLine: { lineStyle: { color: "#f1f5f9" } }
    },
    series: regions.map((r, i) => ({
      name: r.name,
      type: "line",
      smooth: true,
      symbol: "circle",
      symbolSize: 5,
      data: r.trend,
      lineStyle: { width: 2, color: palette[i % palette.length] },
      itemStyle: { color: palette[i % palette.length] },
      areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
        { offset: 0, color: palette[i % palette.length] + "18" },
        { offset: 1, color: palette[i % palette.length] + "02" }
      ])}
    }))
  });
  echartsInstances.push(chart);
};

const mountEquityBars = (el, equity) => {
  if (!equity || !equity.length) return;
  const hasEd = equity[0] && equity[0].edVisitRate != null;
  const chart = echarts.init(el, null, { renderer: "svg" });
  const series = [
    {
      name: "Avg Risk",
      type: "bar",
      data: equity.map(e => e.avgRisk),
      barWidth: hasEd ? "26%" : "35%",
      itemStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
          { offset: 0, color: "#3b82f6" },
          { offset: 1, color: "#60a5fa" }
        ]),
        borderRadius: [0, 3, 3, 0]
      },
      label: { show: true, position: "right", fontSize: 10, color: "#334155" }
    },
    {
      name: "Readmission %",
      type: "bar",
      data: equity.map(e => e.readmissionRate),
      barWidth: hasEd ? "26%" : "35%",
      itemStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
          { offset: 0, color: "#ef4444" },
          { offset: 1, color: "#f87171" }
        ]),
        borderRadius: [0, 3, 3, 0]
      },
      label: { show: true, position: "right", fontSize: 10, color: "#334155", formatter: p => p.value + "%" }
    }
  ];
  if (hasEd) {
    series.push({
      name: "ED Visits / 1k",
      type: "bar",
      data: equity.map(e => e.edVisitRate),
      barWidth: "26%",
      itemStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
          { offset: 0, color: "#f59e0b" },
          { offset: 1, color: "#fbbf24" }
        ]),
        borderRadius: [0, 3, 3, 0]
      },
      label: { show: true, position: "right", fontSize: 10, color: "#334155" }
    });
  }
  chart.setOption({
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    legend: {
      bottom: 0,
      textStyle: { fontSize: 10, color: "#64748b" },
      itemWidth: 12,
      itemHeight: 8
    },
    grid: { left: 8, right: 16, top: 8, bottom: 36, containLabel: true },
    yAxis: {
      type: "category",
      data: equity.map(e => e.group),
      axisLabel: { fontSize: 11, color: "#334155" },
      axisLine: { show: false },
      axisTick: { show: false }
    },
    xAxis: {
      type: "value",
      axisLabel: { fontSize: 10, color: "#94a3b8" },
      splitLine: { lineStyle: { color: "#f1f5f9" } }
    },
    series
  });
  echartsInstances.push(chart);
};

const buildMiniTable = (columns, rows) => {
  if (!columns || !rows) return "";
  const colCount = columns.length;
  const gridCols = colCount <= 3 ? "1.6fr 1fr 1fr" : colCount === 4 ? "1.6fr 1fr 1fr 1fr" : `1.8fr repeat(${colCount - 1},1fr)`;
  const header = `<div class="mtbl-row mtbl-header" style="grid-template-columns:${gridCols}">${columns.map((c) => `<span>${c}</span>`).join("")}</div>`;
  const body = rows
    .map(
      (r) =>
        `<div class="mtbl-row" style="grid-template-columns:${gridCols}">${r.map((cell, ci) => `<span${ci === 2 ? ' class="mtbl-accent"' : ""}>${cell}</span>`).join("")}</div>`
    )
    .join("");
  return `<div class="mtbl">${header}${body}</div>`;
};

/* ═══ Generic ECharts mount helpers (reusable across all dashboards) ═══ */

/* Monochrome palette — for donuts, treemaps where shades are enough */
const echartPalette = ["#3b82f6", "#60a5fa", "#6366f1", "#0ea5e9", "#818cf8", "#38bdf8", "#93c5fd", "#475569", "#64748b", "#94a3b8"];
/* Distinct palette — for multi-series: radar, stacked bars, multi-line */
const multiSeriesPalette = ["#3b82f6", "#8b5cf6", "#10b981", "#f59e0b", "#64748b", "#ef4444", "#0ea5e9"];

const mountEBar = (el, labels, values, opts = {}) => {
  if (!labels || !labels.length) return;
  const { suffix = "", horizontal = false, colorFn, gradient = true, sorted = false } = opts;
  let data = labels.map((l, i) => ({ label: l, value: values[i] ?? 0 }));
  if (sorted) data = [...data].sort((a, b) => a.value - b.value);
  const defaultColor = (v, i) => {
    if (colorFn) return colorFn(v, i);
    return "#3b82f6";
  };
  const chart = echarts.init(el, null, { renderer: "svg" });
  const catAxis = { type: "category", data: data.map(d => d.label), axisLabel: { fontSize: 10, color: "#334155", fontWeight: 500, width: horizontal ? 90 : 60, overflow: "truncate" }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } };
  const valAxis = { type: "value", axisLabel: { fontSize: 10, color: "#94a3b8", formatter: v => `${v}${suffix}` }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { show: false } };
  chart.setOption({
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, formatter: p => `<strong>${p[0].name}</strong><br/>${p[0].value}${suffix}` },
    grid: horizontal ? { left: 8, right: 40, top: 10, bottom: 10, containLabel: true } : { left: 40, right: 16, top: 16, bottom: 28 },
    xAxis: horizontal ? valAxis : catAxis,
    yAxis: horizontal ? catAxis : valAxis,
    series: [{ type: "bar", barWidth: "55%", data: data.map((d, i) => { const c = defaultColor(d.value, i); return { value: d.value, itemStyle: gradient ? { color: new echarts.graphic.LinearGradient(0, 0, horizontal ? 1 : 0, horizontal ? 0 : 1, [{ offset: 0, color: c }, { offset: 1, color: c + "aa" }]), borderRadius: horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0] } : { color: c, borderRadius: horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0] } }; }),
      label: { show: true, position: horizontal ? "right" : "top", fontSize: 10, fontWeight: 600, color: "#0f172a", formatter: p => `${p.value}${suffix}` },
      animationDelay: (idx) => idx * 80 }]
  });
  echartsInstances.push(chart);
};

const mountELine = (el, labels, values, opts = {}) => {
  if (!labels || !labels.length) return;
  const { color = "#3b82f6", areaFill = true, smooth = true } = opts;
  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    tooltip: { trigger: "axis" },
    grid: { left: 40, right: 16, top: 16, bottom: 28 },
    xAxis: { type: "category", data: labels, axisLabel: { fontSize: 10, color: "#334155" }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
    yAxis: { type: "value", axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { show: false } },
    series: [{ type: "line", smooth, data: values, symbol: "circle", symbolSize: 6, lineStyle: { color, width: 2.5 }, itemStyle: { color, borderColor: "#fff", borderWidth: 2 },
      areaStyle: areaFill ? { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: color + "30" }, { offset: 1, color: color + "05" }]) } : undefined,
      animationDuration: 800 }]
  });
  echartsInstances.push(chart);
};

const mountEDonut = (el, segments, opts = {}) => {
  if (!segments || !segments.length) return;
  const { totalLabel = "", centerLabel = "" } = opts;
  const total = segments.reduce((s, seg) => s + (seg.value || 0), 0);
  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    title: totalLabel ? { text: totalLabel, subtext: centerLabel, left: "center", top: "34%", textStyle: { fontSize: 18, fontWeight: 700, color: "#0f172a" }, subtextStyle: { fontSize: 10, color: "#94a3b8" } } : undefined,
    tooltip: { trigger: "item", formatter: p => `<strong>${p.name}</strong><br/>${p.value.toLocaleString()} (${((p.value / total) * 100).toFixed(1)}%)` },
    legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 10, color: "#64748b" }, itemGap: 6 },
    series: [{ type: "pie", radius: totalLabel ? ["30%", "65%"] : ["0%", "70%"], center: ["50%", totalLabel ? "42%" : "46%"],
      itemStyle: { borderColor: "#fff", borderWidth: 2, borderRadius: 4 },
      data: segments.map((s, i) => ({ name: s.label, value: s.value, itemStyle: { color: echartPalette[i % echartPalette.length] } })),
      label: { show: true, fontSize: 10, color: "#334155", formatter: p => `${p.name}\n{b|${((p.value / total) * 100).toFixed(0)}%}`, rich: { b: { fontSize: 11, fontWeight: 700, color: "#0f172a", lineHeight: 14 } } },
      labelLine: { length: 6, length2: 10, lineStyle: { color: "#cbd5e1" } },
      emphasis: { itemStyle: { shadowBlur: 10, shadowColor: "rgba(0,0,0,0.12)" } },
      animationType: "scale", animationEasing: "elasticOut" }]
  });
  echartsInstances.push(chart);
};

const mountEScatter = (el, points, opts = {}) => {
  if (!points || !points.length) return;
  const { xLabel = "", yLabel = "", colorFn } = opts;
  const defColor = (p, i) => colorFn ? colorFn(p, i) : echartPalette[i % echartPalette.length];
  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    tooltip: { trigger: "item", formatter: p => `<strong>${p.data[2]}</strong><br/>${xLabel || "X"}: ${p.data[0]}<br/>${yLabel || "Y"}: ${p.data[1]}` },
    grid: { left: 48, right: 16, top: 16, bottom: 36 },
    xAxis: { name: xLabel, nameLocation: "center", nameGap: 22, nameTextStyle: { fontSize: 10, color: "#94a3b8" }, axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { lineStyle: { color: "#e2e8f0" } } },
    yAxis: { name: yLabel, nameLocation: "center", nameGap: 34, nameTextStyle: { fontSize: 10, color: "#94a3b8" }, axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { lineStyle: { color: "#e2e8f0" } } },
    series: [{ type: "scatter", symbolSize: (d) => Math.max(8, Math.min(22, Math.abs(d[0]) / (Math.max(...points.map(p => Math.abs(p.x))) / 20 || 1))),
      data: points.map(p => [p.x, p.y, p.label]),
      itemStyle: { color: (p) => defColor(p.data, p.dataIndex), opacity: 0.85 },
      label: { show: points.length <= 12, fontSize: 9, color: "#475569", position: "top", formatter: p => p.data[2].length > 12 ? p.data[2].slice(0, 10) + "…" : p.data[2] },
      emphasis: { itemStyle: { shadowBlur: 8, shadowColor: "rgba(0,0,0,0.15)" } } }]
  });
  echartsInstances.push(chart);
};

/* ═══ Dashboard Composite Builders ═══ */

const buildRevenueCycleWidgets = (data) => {
  const rc = data.revenueCycle || {};
  const rcPrev = rc.previous || {};
  const trends = data.trends || {};
  const months = trends.months || [];
  const netRevenue = trends.netRevenue || [];
  const claimsTrend = trends.claimsCleanRate || months.map(() => rc.claimsCleanRate ?? 0);
  const fpTrend = trends.firstPassYield || months.map(() => rc.firstPassYield ?? 0);
  const labels = ["Claims Clean", "First Pass Yield", "Net Collection", "Denial Rate"];
  const values = [rc.claimsCleanRate ?? 0, rc.firstPassYield ?? 0, rc.netCollectionRate ?? 0, rc.denialRate ?? 0];
  const deniedPct = rc.denialRate ?? 0;
  const cleanPct = rc.claimsCleanRate ?? 0;
  const otherPct = Math.max(100 - cleanPct - deniedPct, 0);

  return [
    { label: "Revenue Cycle KPIs", type: "echart", mount: (el) => mountEBar(el, labels, values, { suffix: "%" }) },
    { label: "Claim Outcome Mix", type: "echart", mount: (el) => mountEDonut(el, [{ label: "Clean", value: cleanPct }, { label: "Denied", value: deniedPct }, { label: "Pending", value: otherPct }], { totalLabel: `${cleanPct}%`, centerLabel: "clean rate" }) },
    { label: "Claims Clean Rate Trend", type: "echart", mount: (el) => mountELine(el, months, claimsTrend, { color: "#10b981" }) },
    { label: "Net Revenue Trend ($M)", type: "echart", mount: (el) => mountELine(el, months, netRevenue, { color: "#3b82f6" }) },
    { label: "First Pass Yield Trend", type: "echart", mount: (el) => mountELine(el, months, fpTrend, { color: "#8b5cf6" }) }
  ];
};

const buildFacilityWidgets = (data) => {
  const facilities = data.facilities || [];
  const names = facilities.map(f => f.name);
  const qualityScores = facilities.map(f => f.qualityScore ?? 0);
  const capacitySegs = facilities.map(f => ({ label: f.name, value: f.capacity ?? 0 }));
  const scatterPts = facilities.map(f => ({ label: f.name, x: f.qualityScore ?? 0, y: f.margin ?? 0 }));
  const avgCap = Math.round(facilities.reduce((s, f) => s + (f.capacity ?? 0), 0) / (facilities.length || 1));

  return [
    { label: "Quality Scores by Facility", type: "echart", mount: (el) => mountEBar(el, names, qualityScores, { horizontal: true, sorted: true }) },
    { label: "Quality vs Margin", type: "echart", mount: (el) => mountEScatter(el, scatterPts, { xLabel: "Quality Score", yLabel: "Margin %" }) },
    { label: "Capacity Utilization", type: "echart", mount: (el) => mountEDonut(el, capacitySegs, { totalLabel: `${avgCap}%`, centerLabel: "avg capacity" }) },
    { label: "Readmission by Facility", type: "echart", mount: (el) => mountEBar(el, names, facilities.map(f => f.readmissionRate ?? 0), { suffix: "%", horizontal: true, colorFn: (v) => v > 10 ? "#ef4444" : v > 9 ? "#f59e0b" : "#22c55e" }) }
  ];
};

const buildOperationsWidgets = (data) => {
  const ops = data.operations || {};
  const opsPrev = ops.previous || {};
  const trends = data.trends || {};
  const months = trends.months || [];
  const los = trends.averageLosDays || [];
  const serviceLines = data.serviceLines || [];
  const facilities = data.facilities || [];
  const careGaps = data.careGaps || [];
  const edTrend = trends.edWaitTimeMinutes || months.map(() => ops.edWaitTimeMinutes ?? 0);
  const scatterPts = serviceLines.map(s => ({ label: s.service, x: s.discharges, y: s.margin }));

  return [
    { label: "Throughput — LOS Trend", type: "echart", mount: (el) => mountELine(el, months, los, { color: "#8b5cf6" }) },
    { label: "ED Wait Time Trend", type: "echart", mount: (el) => mountELine(el, months, edTrend, { color: "#f59e0b" }) },
    { label: "Service Line Scatter (Vol × Margin)", type: "echart", mount: (el) => mountEScatter(el, scatterPts, { xLabel: "Discharges", yLabel: "Margin %" }) },
    { label: "Capacity by Facility", type: "echart", mount: (el) => mountEDonut(el, facilities.map(f => ({ label: f.name, value: f.capacity ?? 0 })), { totalLabel: `${Math.round(facilities.reduce((s, f) => s + (f.capacity ?? 0), 0) / (facilities.length || 1))}%`, centerLabel: "avg" }) },
    { label: "Care Gap Overview", type: "echart", mount: (el) => mountEBar(el, careGaps.map(g => g.gap), careGaps.map(g => g.members), { horizontal: true }) },
    { label: "Overtime Trend", type: "echart", mount: (el) => mountELine(el, months, trends.overtimeHours || months.map(() => ops.overtimeHours ?? 0), { color: "#ef4444" }) }
  ];
};

const buildQualityOverviewWidgets = (data) => {
  const trends = data.trends || {};
  const months = trends.months || [];
  const readm = trends.readmissionRate || [];
  const quality = data.quality || [];
  const facilities = data.facilities || [];
  const careGaps = data.careGaps || [];
  const find = (key) => quality.find(q => q.metric.toLowerCase().includes(key)) || { value: 0, target: 0 };
  const sepsisTrend = trends.sepsisResponse || months.map(() => find("sepsis").value ?? 0);
  const atTarget = quality.filter(q => (q.value ?? 0) >= (q.target ?? 0)).length;
  const belowTarget = quality.filter(q => (q.value ?? 0) < (q.target ?? 0)).length;

  return [
    { label: "Readmission Rate Trend", type: "echart", mount: (el) => mountELine(el, months, readm, { color: "#ef4444" }) },
    { label: "Sepsis Response Trend", type: "echart", mount: (el) => mountELine(el, months, sepsisTrend, { color: "#f59e0b" }) },
    { label: "Quality Metrics vs Target", type: "echart", mount: (el) => mountEBar(el, quality.map(q => q.metric.replace(/\s*\(.*\)/, "").slice(0, 20)), quality.map(q => q.value ?? 0), { suffix: "%", horizontal: true, colorFn: (v, i) => (quality[i]?.value ?? 0) >= (quality[i]?.target ?? 0) ? "#22c55e" : "#ef4444" }) },
    { label: "Target Attainment", type: "echart", mount: (el) => mountEDonut(el, [{ label: "At/Above Target", value: atTarget }, { label: "Below Target", value: belowTarget }], { totalLabel: `${atTarget}/${quality.length}`, centerLabel: "on target" }) },
    { label: "Facility Quality Scores", type: "echart", mount: (el) => mountEBar(el, facilities.map(f => f.name), facilities.map(f => f.qualityScore ?? 0), { horizontal: true, sorted: true }) },
    { label: "Care Gap Members", type: "echart", mount: (el) => mountEBar(el, careGaps.map(g => g.gap), careGaps.map(g => g.members), { horizontal: true }) }
  ];
};

const buildCareGapTrendsWidgets = (data) => {
  const careGaps = data.careGaps || [];
  const trends = data.trends || {};
  const months = trends.months || [];
  const cmi = trends.caseMixIndex || [];
  const readm = trends.readmissionRate || [];
  const payerMix = data.payerMix || [];
  const serviceLines = data.serviceLines || [];
  const total = careGaps.reduce((s, g) => s + (g.members || 0), 0);
  const worsening = careGaps.filter(g => g.trend === "up");
  const improving = careGaps.filter(g => g.trend === "down");

  return [
    { label: "Care Gaps by Members", type: "echart", mount: (el) => mountEBar(el, careGaps.map(g => g.gap), careGaps.map(g => g.members), { horizontal: true, colorFn: (v, i) => careGaps[i]?.trend === "up" ? "#ef4444" : careGaps[i]?.trend === "down" ? "#22c55e" : "#f59e0b" }) },
    { label: "Care Gap Distribution", type: "echart", mount: (el) => mountEDonut(el, careGaps.map(g => ({ label: g.gap, value: g.members })), { totalLabel: `${total}`, centerLabel: "members" }) },
    { label: "Case Mix Index Trend", type: "echart", mount: (el) => mountELine(el, months, cmi, { color: "#8b5cf6" }) },
    { label: "Readmission Rate Trend", type: "echart", mount: (el) => mountELine(el, months, readm, { color: "#ef4444" }) },
    { label: "Payer Mix", type: "echart", mount: (el) => mountEDonut(el, payerMix.map(p => ({ label: p.payer, value: p.share })), { totalLabel: "100%", centerLabel: "payer mix" }) },
    { label: "Service Line Margins (Top & Bottom)", type: "echart", mount: (el) => mountServiceLineDiverging(el, serviceLines) }
  ];
};

/* ── Service Line ECharts mount functions ── */

const mountServiceLineDiverging = (el, serviceLines) => {
  if (!serviceLines || !serviceLines.length) return;
  const sorted = [...serviceLines].sort((a, b) => a.margin - b.margin);
  const top10 = [...sorted.slice(0, 5), ...sorted.slice(-5)].sort((a, b) => a.margin - b.margin);
  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, formatter: p => { const s = top10[p[0].dataIndex]; return `<strong>${s.service}</strong><br/>Margin: ${s.margin}%<br/>${(s.discharges || 0).toLocaleString()} discharges`; } },
    grid: { left: 8, right: 48, top: 10, bottom: 10, containLabel: true },
    xAxis: { type: "value", axisLabel: { fontSize: 10, color: "#94a3b8", formatter: "{value}%" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { show: false } },
    yAxis: { type: "category", data: top10.map(s => s.service), axisLabel: { fontSize: 10, color: "#334155", fontWeight: 500, width: 100, overflow: "truncate" }, axisLine: { show: false }, axisTick: { show: false } },
    series: [{ type: "bar", data: top10.map(s => ({ value: s.margin, itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 1, 0, s.margin >= 0 ? [{ offset: 0, color: "#22c55e" }, { offset: 1, color: "#4ade80" }] : [{ offset: 0, color: "#f87171" }, { offset: 1, color: "#ef4444" }]), borderRadius: s.margin >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4] } })),
      barWidth: "60%",
      label: { show: true, position: "right", fontSize: 10, fontWeight: 600, color: "#0f172a", formatter: p => `${p.value}%` },
      markLine: { silent: true, symbol: "none", lineStyle: { color: "#94a3b8", type: "dashed", width: 1 }, label: { show: false }, data: [{ xAxis: 0 }] },
      animationDelay: (idx) => idx * 60 }]
  });
  echartsInstances.push(chart);
};

const mountServiceLineDonut = (el, serviceLines) => {
  if (!serviceLines || !serviceLines.length) return;
  const sorted = [...serviceLines].sort((a, b) => b.discharges - a.discharges);
  const top6 = sorted.slice(0, 6);
  const otherVal = sorted.slice(6).reduce((s, sl) => s + (sl.discharges || 0), 0);
  const pieData = [...top6.map(s => ({ name: s.service, value: s.discharges || 0 }))];
  if (otherVal > 0) pieData.push({ name: "Other", value: otherVal });
  const total = pieData.reduce((s, d) => s + d.value, 0);
  const palette = ["#3b82f6", "#60a5fa", "#6366f1", "#0ea5e9", "#818cf8", "#38bdf8", "#94a3b8"];
  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    title: {
      text: total.toLocaleString(),
      subtext: "discharges",
      left: "center", top: "34%",
      textStyle: { fontSize: 18, fontWeight: 700, color: "#0f172a" },
      subtextStyle: { fontSize: 10, color: "#94a3b8" }
    },
    tooltip: {
      trigger: "item",
      formatter: p => `<strong>${p.name}</strong><br/>${p.value.toLocaleString()} discharges<br/>${((p.value / total) * 100).toFixed(1)}%`
    },
    legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 10, color: "#64748b" }, itemGap: 6 },
    series: [{
      type: "pie", radius: ["30%", "65%"], center: ["50%", "42%"],
      itemStyle: { borderColor: "#fff", borderWidth: 2, borderRadius: 4 },
      data: pieData.map((d, i) => ({
        ...d,
        itemStyle: { color: palette[i % palette.length] }
      })),
      label: { show: true, fontSize: 10, color: "#334155", formatter: p => `${p.name}\n{bold|${((p.value / total) * 100).toFixed(0)}%}`, rich: { bold: { fontSize: 12, fontWeight: 700, color: "#0f172a", lineHeight: 16 } } },
      labelLine: { length: 6, length2: 10, lineStyle: { color: "#cbd5e1" } },
      emphasis: { itemStyle: { shadowBlur: 10, shadowColor: "rgba(0,0,0,0.12)" } },
      animationType: "scale", animationEasing: "elasticOut"
    }]
  });
  echartsInstances.push(chart);
};

const mountServiceLineMargins = (el, serviceLines) => {
  if (!serviceLines || !serviceLines.length) return;
  const sorted = [...serviceLines].sort((a, b) => a.margin - b.margin);
  const marginColor = (v) => {
    if (v < 0) return ["#dc2626", "#f87171"];
    if (v < 3) return ["#f59e0b", "#fbbf24"];
    if (v < 6) return ["#3b82f6", "#60a5fa"];
    return ["#059669", "#34d399"];
  };
  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    tooltip: {
      trigger: "axis", axisPointer: { type: "shadow" },
      formatter: p => {
        const d = sorted[p[0].dataIndex];
        return `<strong>${d.service}</strong><br/>Margin: ${d.margin}%<br/>${(d.discharges || 0).toLocaleString()} discharges`;
      }
    },
    grid: { left: 8, right: 48, top: 10, bottom: 10, containLabel: true },
    xAxis: {
      type: "value",
      splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
      axisLabel: { formatter: "{value}%", fontSize: 10, color: "#94a3b8" },
      axisLine: { show: false }
    },
    yAxis: {
      type: "category",
      data: sorted.map(s => s.service),
      axisLabel: { fontSize: 10, color: "#334155", fontWeight: 500, width: 100, overflow: "truncate" },
      axisLine: { show: false }, axisTick: { show: false }
    },
    series: [{
      type: "bar",
      data: sorted.map(s => {
        const [c1, c2] = marginColor(s.margin);
        return { value: s.margin, itemStyle: { color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [{ offset: 0, color: c1 }, { offset: 1, color: c2 }]), borderRadius: s.margin >= 0 ? [0, 4, 4, 0] : [4, 0, 0, 4] } };
      }),
      barWidth: "60%",
      label: { show: true, position: "right", fontSize: 10, fontWeight: 600, color: "#0f172a", formatter: p => `${p.value}%` },
      animationDelay: (idx) => idx * 50
    }]
  });
  echartsInstances.push(chart);
};

const mountServiceLineScatter = (el, serviceLines) => {
  if (!serviceLines || !serviceLines.length) return;
  const marginColor = (v) => v < 0 ? "#ef4444" : v < 3 ? "#f59e0b" : v < 6 ? "#3b82f6" : "#22c55e";
  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    tooltip: {
      trigger: "item",
      formatter: p => `<strong>${p.data[2]}</strong><br/>Discharges: ${p.data[0].toLocaleString()}<br/>Margin: ${p.data[1]}%`
    },
    grid: { left: 48, right: 24, top: 16, bottom: 36, containLabel: false },
    xAxis: {
      name: "Discharges", nameLocation: "center", nameGap: 22, nameTextStyle: { fontSize: 10, color: "#94a3b8" },
      axisLabel: { fontSize: 10, color: "#94a3b8", formatter: v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v },
      splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
      axisLine: { lineStyle: { color: "#e2e8f0" } }
    },
    yAxis: {
      name: "Margin %", nameLocation: "center", nameGap: 32, nameTextStyle: { fontSize: 10, color: "#94a3b8" },
      axisLabel: { fontSize: 10, color: "#94a3b8", formatter: "{value}%" },
      splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } },
      axisLine: { lineStyle: { color: "#e2e8f0" } }
    },
    series: [{
      type: "scatter", symbolSize: (d) => Math.max(8, Math.min(24, d[0] / 200)),
      data: serviceLines.map(s => [s.discharges || 0, s.margin || 0, s.service]),
      itemStyle: { color: (p) => marginColor(p.data[1]), opacity: 0.85 },
      label: { show: true, fontSize: 9, color: "#475569", position: "top", formatter: p => p.data[2].length > 10 ? p.data[2].slice(0, 8) + "…" : p.data[2] },
      emphasis: { itemStyle: { shadowBlur: 8, shadowColor: "rgba(0,0,0,0.15)" }, label: { fontSize: 11, fontWeight: 600 } },
      animationDelay: (idx) => idx * 60
    }]
  });
  echartsInstances.push(chart);
};

const mountServiceLineTreemap = (el, serviceLines) => {
  if (!serviceLines || !serviceLines.length) return;
  const palette = ["#3b82f6", "#60a5fa", "#6366f1", "#0ea5e9", "#818cf8", "#38bdf8", "#93c5fd", "#475569", "#64748b", "#94a3b8"];
  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    tooltip: { formatter: p => `<strong>${p.name}</strong><br/>${p.value.toLocaleString()} discharges` },
    series: [{
      type: "treemap", roam: false, width: "96%", height: "92%", left: "2%", top: "2%",
      breadcrumb: { show: false },
      label: { show: true, fontSize: 11, fontWeight: 600, color: "#fff", formatter: p => `${p.name}\n${p.value.toLocaleString()}` },
      itemStyle: { borderColor: "#fff", borderWidth: 2, gapWidth: 2 },
      levels: [{ itemStyle: { borderWidth: 0, gapWidth: 3 }, upperLabel: { show: false } }],
      data: [...serviceLines].sort((a, b) => b.discharges - a.discharges).map((s, i) => ({
        name: s.service, value: s.discharges || 0,
        itemStyle: { color: palette[i % palette.length] }
      })),
      animationDuration: 800, animationEasing: "cubicOut"
    }]
  });
  echartsInstances.push(chart);
};

const buildServiceLineWidgets = (data) => {
  const serviceLines = data.serviceLines || [];
  const total = serviceLines.reduce((s, sl) => s + (sl.discharges || 0), 0);
  const negCount = serviceLines.filter(s => (s.margin || 0) < 0).length;

  return [
    {
      label: "Service Line — Discharge Distribution",
      type: "echart",
      mount: (el) => mountServiceLineDonut(el, serviceLines)
    },
    {
      label: "Operating Margin by Service Line",
      type: "echart",
      mount: (el) => mountServiceLineMargins(el, serviceLines)
    },
    {
      label: "Volume vs Margin — Service Lines",
      type: "echart",
      mount: (el) => mountServiceLineScatter(el, serviceLines)
    },
    {
      label: "Discharge Volume — Treemap",
      type: "echart",
      mount: (el) => mountServiceLineTreemap(el, serviceLines)
    },
    {
      label: `Profit vs Loss — Top & Bottom 5`,
      type: "echart",
      mount: (el) => mountServiceLineDiverging(el, serviceLines)
    }
  ];
};

const mountHighRiskBubble = (el, cohorts) => {
  if (!cohorts || !cohorts.length) return;
  const maxMbr = Math.max(...cohorts.map(c => c.members));
  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    tooltip: { trigger: "item",
      formatter: p => {
        const c = cohorts[p.dataIndex];
        return `<strong>${c.cohort}</strong><br/>Risk Score: ${c.riskScore}<br/>Readmission: ${c.readmission}%<br/>Members: ${c.members}<br/>Cost: $${(c.costPerMember/1000).toFixed(1)}k/member`;
      }
    },
    grid: { left: 48, right: 20, top: 16, bottom: 36 },
    xAxis: { name: "Risk Score", nameLocation: "center", nameGap: 22, nameTextStyle: { fontSize: 10, color: "#94a3b8" }, axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { lineStyle: { color: "#e2e8f0" } } },
    yAxis: { name: "Readmission %", nameLocation: "center", nameGap: 34, nameTextStyle: { fontSize: 10, color: "#94a3b8" }, axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { lineStyle: { color: "#e2e8f0" } } },
    series: [{
      type: "scatter",
      data: cohorts.map((c, i) => [c.riskScore, c.readmission, c.members, c.cohort]),
      symbolSize: (d) => Math.max(14, (d[2] / maxMbr) * 40),
      itemStyle: { color: (p) => {
        const risk = p.data[0];
        return risk >= 80 ? "#ef4444" : risk >= 75 ? "#f59e0b" : risk >= 70 ? "#3b82f6" : "#10b981";
      }, opacity: 0.8 },
      label: { show: true, fontSize: 9, color: "#334155", position: "top",
        formatter: p => p.data[3].length > 14 ? p.data[3].slice(0, 12) + "…" : p.data[3]
      },
      emphasis: { itemStyle: { shadowBlur: 10, shadowColor: "rgba(0,0,0,0.2)" }, label: { fontSize: 11, fontWeight: 600 } }
    }]
  });
  echartsInstances.push(chart);
};

const mountCohortBuilder = (el, cohorts) => {
  if (!cohorts || !cohorts.length) return;
  const sorted = [...cohorts].sort((a, b) => b.riskScore - a.riskScore);
  const chart = echarts.init(el, null, { renderer: "svg" });
  chart.setOption({
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" },
      formatter: p => {
        const c = sorted[p[0].dataIndex];
        return `<strong>${c.cohort}</strong><br/>Members: ${c.members}<br/>Risk: ${c.riskScore}<br/>Readmission: ${c.readmission}%<br/>Cost/member: $${(c.costPerMember/1000).toFixed(1)}k`;
      }
    },
    grid: { left: 8, right: 40, top: 10, bottom: 10, containLabel: true },
    xAxis: { type: "value", name: "Risk Score", nameLocation: "center", nameGap: 22, nameTextStyle: { fontSize: 10, color: "#94a3b8" }, axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { lineStyle: { color: "#e2e8f0" } } },
    yAxis: { type: "category", data: sorted.map(c => c.cohort), axisLabel: { fontSize: 10, color: "#334155", fontWeight: 500, width: 100, overflow: "truncate" }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
    series: [{
      type: "bar", barWidth: "55%",
      data: sorted.map((c, i) => ({
        value: c.riskScore,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: c.riskScore >= 80 ? "#ef4444" : c.riskScore >= 70 ? "#f59e0b" : "#3b82f6" },
            { offset: 1, color: c.riskScore >= 80 ? "#fca5a5" : c.riskScore >= 70 ? "#fde68a" : "#93c5fd" }
          ]),
          borderRadius: [0, 4, 4, 0]
        }
      })),
      label: { show: true, position: "right", fontSize: 10, fontWeight: 600, color: "#0f172a",
        formatter: p => { const c = sorted[p.dataIndex]; return `${c.riskScore} · ${c.members} mbrs`; }
      },
      animationDelay: (idx) => idx * 80
    }]
  });
  echartsInstances.push(chart);
};

const buildPopulationHealthWidgets = (data) => {
  const ph = data.populationHealth || {};
  const risk = ph.riskDistribution || [];
  const regions = ph.regions || [];
  const heatmap = ph.cohortHeatmap || {};
  const equity = ph.equity || [];
  const cohorts = ph.highRiskCohorts || [];

  return [
    {
      label: "Population Map",
      type: "echart",
      mount: (el) => mountRegionMap(el, regions)
    },
    {
      label: "Cohort Builder",
      type: "echart",
      mount: (el) => mountCohortBuilder(el, cohorts)
    },
    {
      label: "Cohort Heat Map",
      type: "echart",
      mount: (el) => mountCohortHeatmap(el, heatmap)
    },
    {
      label: "Risk Distribution",
      type: "echart",
      mount: (el) => mountRiskHistogram(el, risk)
    },
    {
      label: "Trend by Region",
      type: "echart",
      mount: (el) => mountRegionTrends(el, regions)
    },
    {
      label: "Equity Comparison",
      type: "echart",
      mount: (el) => mountEquityBars(el, equity)
    },
    {
      label: "High-Risk Cohorts",
      type: "echart",
      mount: (el) => mountHighRiskBubble(el, cohorts)
    }
  ];
};

const buildCompositeCarousel = (widgets) => {
  if (!widgets || !widgets.length) return "";
  const slides = widgets
    .map((w, i) => {
      let body;
      if (w.type === "echart") {
        body = `<div class="echart-container" data-widget-idx="${i}"></div>`;
      } else {
        body = w.render();
      }
      return `<div class="composite-slide${i === 0 ? " active" : ""}" data-slide="${i}">
          <div class="composite-slide-body">${body}</div>
        </div>`;
    })
    .join("");
  const arrowLeft = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`;
  const arrowRight = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>`;
  return `<div class="composite-carousel" data-total="${widgets.length}">
    <div class="composite-nav">
      <span class="composite-label" data-composite-label>${widgets[0].label}</span>
      <div class="composite-arrows">
        <button class="composite-arrow" data-composite-prev type="button" aria-label="Previous">${arrowLeft}</button>
        <span class="composite-counter" data-composite-counter>1 / ${widgets.length}</span>
        <button class="composite-arrow" data-composite-next type="button" aria-label="Next">${arrowRight}</button>
      </div>
    </div>
    <div class="composite-slides">${slides}</div>
  </div>`;
};

const buildDonutListMarkup = (items = [], header = null) => {
  if (!items.length && !header) return "";
  const renderTrend = (trend) => {
    if (trend == null) return "";
    const up = trend >= 0;
    const arrow = up ? "M5 1L9 8H1L5 1Z" : "M5 8L1 1H9L5 8Z";
    return `<span class="donut-stat-trend ${up ? "up" : "down"}"><svg width="8" height="8" viewBox="0 0 10 10" fill="none"><path d="${arrow}" fill="currentColor"/></svg>${Math.abs(trend).toFixed(1)}%</span>`;
  };
  const renderStat = (s) => `
    <div class="donut-stat">
      <span class="donut-stat-label">${s.label}</span>
      <div class="donut-stat-row">
        <strong class="donut-stat-value">${s.value}</strong>
        ${renderTrend(s.trend)}
      </div>
    </div>`;
  const stats = header ? (Array.isArray(header) ? header : [header]) : [];
  const headerHtml = stats.length ? `<div class="donut-list-header">${stats.map(renderStat).join("")}</div>` : "";
  return `
    <div class="donut-list-wrap">
      ${headerHtml}
      <ul class="donut-list">
        ${items.map((item) => `
          <li>
            <span class="donut-list-label">
              <i class="dot ${item.type || "primary"}"></i>
              ${item.label}
            </span>
            <strong class="donut-list-value">${item.value}</strong>
          </li>`).join("")}
      </ul>
    </div>
  `;
};

const attachChartScrubber = (canvas) => {
  const data = chartRegistry[canvas.dataset.chartId];
  if (!data || !data.pcts.length) return;
  const { pcts, values, labels, orig, color } = data;

  // Snap-to-nearest label helper
  const labelFor = (denseIdx) => {
    let best = 0, minD = Infinity;
    orig.forEach((pos, i) => { const d = Math.abs(pos - denseIdx); if (d < minD) { minD = d; best = i; } });
    return labels[best] || '';
  };

  // Crosshair vertical line
  const crosshair = document.createElement('div');
  crosshair.className = 'chart-crosshair';
  canvas.appendChild(crosshair);

  // Tooltip card
  const tooltip = document.createElement('div');
  tooltip.className = 'chart-tooltip';
  tooltip.innerHTML = '<div class="chart-tooltip-label"></div><div class="chart-tooltip-value"></div>';
  canvas.appendChild(tooltip);

  const dots = canvas.querySelectorAll('.chart-dot');
  let lastIdx = -1;

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const xRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));

    // Find nearest point by x percentage
    let idx = 0, minD = Infinity;
    pcts.forEach(([xp], i) => { const d = Math.abs(xp / 100 - xRatio); if (d < minD) { minD = d; idx = i; } });
    if (idx === lastIdx) return;
    lastIdx = idx;

    const [xPct, yPct] = pcts[idx];

    // Crosshair
    crosshair.style.cssText = `display:block;left:${xPct}%`;

    // Tooltip content
    tooltip.querySelector('.chart-tooltip-label').textContent = labelFor(idx);
    tooltip.querySelector('.chart-tooltip-value').textContent = formatCompactNumber(values[idx]);

    // Tooltip position — clamp to canvas edges
    const shift = xPct < 14 ? 'translateX(0)' : xPct > 86 ? 'translateX(-100%)' : 'translateX(-50%)';
    tooltip.style.cssText = `display:block;left:${xPct}%;top:${yPct}%;transform:${shift} translateY(calc(-100% - 10px))`;

    // Highlight active dot
    dots.forEach((dot, i) => {
      if (i === idx) {
        dot.style.cssText = `left:${pcts[i][0]}%;top:${pcts[i][1]}%;width:8px;height:8px;background:${color};border-color:${color}`;
      } else {
        dot.style.left = `${pcts[i][0]}%`;
        dot.style.top = `${pcts[i][1]}%`;
        dot.style.width = '6px';
        dot.style.height = '6px';
        dot.style.background = 'white';
      }
    });
  });

  canvas.addEventListener('mouseleave', () => {
    crosshair.style.display = 'none';
    tooltip.style.display = 'none';
    lastIdx = -1;
    dots.forEach((dot, i) => {
      dot.style.left = `${pcts[i][0]}%`;
      dot.style.top = `${pcts[i][1]}%`;
      dot.style.width = '6px';
      dot.style.height = '6px';
      dot.style.background = 'white';
    });
  });
};

const buildLineFooterContent = (card) => {
  const series = (card.series || []).map((v) => Number(v) || 0).filter(Number.isFinite);
  const labels = card.labels || [];
  if (series.length < 2) return null;
  const first = series[0];
  const last = series[series.length - 1];
  const change = last - first;
  const changePct = first !== 0 ? Math.abs((change / first) * 100).toFixed(1) : null;
  const maxVal = Math.max(...series);
  const minVal = Math.min(...series);
  const maxIdx = series.indexOf(maxVal);
  const minIdx = series.indexOf(minVal);
  const firstLabel = labels[0] || "";
  const lastLabel = labels[labels.length - 1] || "";
  const maxLabel = labels[maxIdx] || "";
  const minLabel = labels[minIdx] || "";
  const period = firstLabel && lastLabel ? `${firstLabel}–${lastLabel}` : "the period";
  const metric = card.title || "Value";
  let title, body;
  if (change > 0) {
    const pct = changePct ? `${changePct}%` : "positive";
    title = `${pct} growth ${period}`;
    body = maxIdx === series.length - 1
      ? `${metric} rose consistently from ${formatCompactNumber(first)} to ${formatCompactNumber(last)}, reaching its highest point at period end.`
      : `${metric} grew from ${formatCompactNumber(first)} to ${formatCompactNumber(last)}, peaking at ${formatCompactNumber(maxVal)} in ${maxLabel}.`;
  } else if (change < 0) {
    const pct = changePct ? `${changePct}%` : "declining";
    title = `${pct} decline ${period}`;
    body = `${metric} dropped from ${formatCompactNumber(first)} to ${formatCompactNumber(last)}, hitting a low of ${formatCompactNumber(minVal)} in ${minLabel}.`;
  } else {
    title = `Stable performance`;
    body = `${metric} remained steady at around ${formatCompactNumber(first)} throughout ${period}.`;
  }
  return { title, body };
};

const buildCard = (card) => {
  const el = document.createElement("div");
  el.className = `card${card.wide ? " wide" : ""}${card.fullwidth ? " fullwidth" : ""}`;
  const chevron = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;
  const headerRight = card.meta ? `<button class="meta-btn">${card.meta}${chevron}</button>` : "";
  const legend = card.legend && card.legend.length > 1
    ? `<div class="legend">${card.legend
        .map((item) => `<span><i class="dot ${item.type}"></i>${item.label}</span>`)
        .join("")}</div>`
    : "";

  let body = "";
  if (card.type === "line") {
    body = buildLineSvg(card.labels, card.series, card.options);
  } else if (card.type === "bar") {
    body = buildBarChart(card.labels, card.series, card.options || {});
  } else if (card.type === "donut") {
    const donutList = buildDonutListMarkup(card.list || [], card.header || null);
    body = `<div class="donut-layout">${buildDonut(card.segments, card.totalLabel, card.centerLabel)}${donutList}</div>`;
  } else if (card.type === "table") {
    body = buildTable(card.columns, card.rows);
  } else if (card.type === "list") {
    body = buildList(card.items || []);
  } else if (card.type === "treemap") {
    body = buildTreemap(card.tiles || [], card.options || {});
  } else if (card.type === "scatter") {
    body = buildScatterPlot(card.points || [], card.options || {});
  } else if (card.type === "sankey") {
    body = buildSankey(card.sources || [], card.targets || []);
  } else if (card.type === "echart-solo") {
    body = `<div class="echart-container"></div>`;
  } else if (card.type === "composite") {
    body = buildCompositeCarousel(card.widgets || []);
  }

  let footerData = card.footer || null;
  if (footerData && card.type === "line") {
    const generated = buildLineFooterContent(card);
    if (generated) footerData = { ...footerData, title: generated.title, body: generated.body };
  }
  const footer = footerData
    ? `<div class="chart-footer"><div><span class="chart-footer-badge">Insight</span><h4>${footerData.title}</h4><p>${footerData.body}</p></div><button class="ghost">Read insight</button></div>`
    : "";
  el.innerHTML = `
    <div class="card-header">
      <div class="card-title">
        <h3>${card.title}</h3>
      </div>
      ${legend || headerRight}
    </div>
    ${body}
    <div class="ai-insight ai-insight--pending" style="opacity:0;transition:opacity 0.4s ease">
      <p class="ai-context"></p>
    </div>
    ${footer}
  `;
  if (card.type === "line") {
    const canvas = el.querySelector('[data-chart-id]');
    if (canvas) attachChartScrubber(canvas);
  }
  if (card.type === "composite" && card.widgets && card.widgets.length) {
    const carousel = el.querySelector(".composite-carousel");
    if (carousel) {
      const labels = card.widgets.map((w) => w.label);
      const widgets = card.widgets;
      let idx = 0;
      const total = labels.length;
      const mounted = new Set();

      const mountSlide = (i) => {
        if (mounted.has(i)) {
          const existing = carousel.querySelector(`.echart-container[data-widget-idx="${i}"]`);
          if (existing) {
            const inst = echarts.getInstanceByDom(existing);
            if (inst) inst.resize();
          }
          return;
        }
        const container = carousel.querySelector(`.echart-container[data-widget-idx="${i}"]`);
        if (container && widgets[i] && widgets[i].type === "echart" && widgets[i].mount) {
          widgets[i].mount(container);
          mounted.add(i);
        }
      };

      const update = () => {
        carousel.querySelectorAll(".composite-slide").forEach((s, si) => s.classList.toggle("active", si === idx));
        const lbl = carousel.querySelector("[data-composite-label]");
        const ctr = carousel.querySelector("[data-composite-counter]");
        if (lbl) lbl.textContent = labels[idx];
        if (ctr) ctr.textContent = `${idx + 1} / ${total}`;
        requestAnimationFrame(() => mountSlide(idx));
      };

      carousel.querySelector("[data-composite-prev]")?.addEventListener("click", () => { idx = (idx - 1 + total) % total; update(); });
      carousel.querySelector("[data-composite-next]")?.addEventListener("click", () => { idx = (idx + 1) % total; update(); });

      requestAnimationFrame(() => mountSlide(0));
    }
  }
  if (card.type === "echart-solo" && card.mount) {
    const container = el.querySelector(".echart-container");
    if (container) {
      requestAnimationFrame(() => card.mount(container));
    }
  }
  return el;
};

const renderCards = (cards = []) => {
  if (!dashboardGrid) return;
  disposeAllEcharts();
  dashboardGrid.innerHTML = "";
  cards.forEach((card) => dashboardGrid.appendChild(buildCard(card)));
  fetchCardInsights(cards);
};

const fetchCardInsights = async (cards) => {
  if (!cards?.length || !dataStore || !dashboardGrid) return;
  const titles = cards.map(c => c.title).filter(Boolean);
  if (!titles.length) return;

  const cacheKey = `ai-insights:${titles.join("|")}`;
  const slots = dashboardGrid.querySelectorAll(".ai-insight--pending");

  const applyInsights = (insights) => {
    insights.forEach((text, i) => {
      if (text && slots[i]) {
        const p = slots[i].querySelector(".ai-context");
        if (p) p.textContent = text;
        slots[i].classList.remove("ai-insight--pending");
        slots[i].style.opacity = "1";
      }
    });
  };

  // Check cache first
  try {
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) { applyInsights(JSON.parse(cached)); return; }
  } catch {}

  // Fetch from API
  try {
    const resp = await fetch("/api/card-insights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ titles, data: dataStore })
    });
    if (!resp.ok) return;
    const { insights } = await resp.json();
    if (!Array.isArray(insights)) return;

    applyInsights(insights);
    try { sessionStorage.setItem(cacheKey, JSON.stringify(insights)); } catch {}
  } catch (err) {
    console.log("[card-insights] Fetch error:", err.message);
  }
};

const buildQualityOpsWidgets = (data) => {
  const facilities = data.facilities || [];
  const quality = data.quality || [];
  const ops = data.operations || {};
  const ek = data.executiveKpis || {};
  const trends = data.trends || {};
  const months = trends.months || [];

  // Hospitalization trend
  const hospTrend = trends.hospitalizationRate || months.map(() => (ek.hospitalizationRate?.value ?? 12.8));

  // Infection control trends (BSI + CLABSI)
  const bsiTrend = trends.bloodstreamInfectionRate || months.map(() => (ek.bloodstreamInfectionRate?.value ?? 1.3));
  const clabsiTrend = trends.clabsiRate || months.map(() => ((quality.find(q => q.metric.toLowerCase().includes("clabsi"))?.value ?? 0.8)));

  // Access mix (dialysis-specific)
  const qd = data.qualityDetail || {};
  const accessMix = qd.accessMix || [
    { label: "AV Fistula", value: 64 },
    { label: "AV Graft", value: 18 },
    { label: "Catheter", value: 18 }
  ];

  // Missed treatment calendar data (from stored daily values)
  const rawMissed = qd.missedTreatments || [];
  const calendarData = [];
  const now = new Date();
  let mtIdx = rawMissed.length - 1;
  for (let day = 0; day <= 180 && mtIdx >= 0; day++) {
    const dt = new Date(now);
    dt.setDate(dt.getDate() - day);
    if (dt.getDay() === 0) continue;
    calendarData.unshift([dt.toISOString().slice(0, 10), rawMissed[mtIdx--]]);
  }

  // Driver waterfall data (factors contributing to quality score gap)
  const avgQuality = facilities.reduce((s, f) => s + (f.qualityScore ?? 0), 0) / (facilities.length || 1);
  const targetQuality = 95;
  const gap = targetQuality - avgQuality;
  const drivers = (qd.qualityGapDrivers || [
    { name: "Sepsis Response", value: -(gap * 0.28) },
    { name: "Falls Rate", value: -(gap * 0.22) },
    { name: "CLABSI", value: -(gap * 0.18) },
    { name: "Hand Hygiene", value: -(gap * 0.15) },
    { name: "Discharge Plan", value: -(gap * 0.10) },
    { name: "Other", value: -(gap * 0.07) }
  ]).map(d => ({ ...d, value: Number(d.value.toFixed(1)) }));

  return [
    {
      label: "Clinic Quality Map",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        const dims = ["Quality", "Capacity", "Margin", "Low Readm."];
        const maxReadm = Math.max(...facilities.map(f => f.readmissionRate ?? 0), 15);
        const colors = multiSeriesPalette;
        chart.setOption({
          tooltip: { trigger: "item" },
          legend: { bottom: 0, textStyle: { fontSize: 10, color: "#64748b" }, itemWidth: 10, itemHeight: 10 },
          radar: { indicator: dims.map(d => ({ name: d, max: 100 })), radius: "62%", center: ["50%", "46%"],
            axisName: { fontSize: 10, color: "#475569" },
            splitArea: { areaStyle: { color: ["#f8fafc", "#f1f5f9", "#e2e8f0", "#cbd5e1"] } },
            splitLine: { lineStyle: { color: "#e2e8f0" } }
          },
          series: [{ type: "radar",
            data: facilities.map((f, i) => ({
              name: f.name,
              value: [
                f.qualityScore ?? 0,
                f.capacity ?? 0,
                Math.max(0, Math.min(100, ((f.margin ?? 0) + 5) * 10)),
                Math.max(0, (1 - (f.readmissionRate ?? 0) / maxReadm) * 100)
              ],
              lineStyle: { color: colors[i % colors.length], width: 2 },
              itemStyle: { color: colors[i % colors.length] },
              areaStyle: { color: colors[i % colors.length] + "20" }
            }))
          }]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "KPI Scorecards",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        const names = quality.map(q => q.metric.replace(/\s*<.*/, "").slice(0, 18));
        chart.setOption({
          tooltip: { trigger: "axis",
            formatter: p => p.map(s => `${s.seriesName}: ${s.value}`).join("<br/>")
          },
          legend: { bottom: 0, textStyle: { fontSize: 10, color: "#64748b" }, itemWidth: 10, itemHeight: 10 },
          grid: { left: 8, right: 16, top: 16, bottom: 34, containLabel: true },
          xAxis: { type: "value", axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } } },
          yAxis: { type: "category", data: names, axisLabel: { fontSize: 10, color: "#334155", fontWeight: 500 }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
          series: [
            { name: "Actual", type: "bar", barGap: "10%", barWidth: "35%",
              data: quality.map(q => ({ value: q.value ?? 0, itemStyle: { color: (q.value ?? 0) >= (q.target ?? 0) ? "#22c55e" : "#ef4444", borderRadius: [0, 4, 4, 0] } })),
              label: { show: true, position: "right", fontSize: 10, fontWeight: 600, color: "#0f172a" }
            },
            { name: "Target", type: "bar", barWidth: "35%",
              data: quality.map(q => ({ value: q.target ?? 0, itemStyle: { color: "#e2e8f0", borderRadius: [0, 4, 4, 0] } })),
              label: { show: true, position: "right", fontSize: 9, color: "#94a3b8" }
            }
          ]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "Hospitalization Trend",
      type: "echart",
      mount: (el) => mountELine(el, months, hospTrend, { color: "#ef4444" })
    },
    {
      label: "Infection Control",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        chart.setOption({
          tooltip: { trigger: "axis" },
          legend: { bottom: 0, textStyle: { fontSize: 10, color: "#64748b" }, itemWidth: 10, itemHeight: 10 },
          grid: { left: 40, right: 16, top: 16, bottom: 34 },
          xAxis: { type: "category", data: months, axisLabel: { fontSize: 10, color: "#334155" }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
          yAxis: { type: "value", axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { show: false } },
          series: [
            { name: "BSI Rate", type: "line", smooth: true, data: bsiTrend, symbol: "circle", symbolSize: 5, lineStyle: { color: "#ef4444", width: 2 }, itemStyle: { color: "#ef4444" },
              areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: "#ef444430" }, { offset: 1, color: "#ef444405" }]) } },
            { name: "CLABSI Rate", type: "line", smooth: true, data: clabsiTrend, symbol: "circle", symbolSize: 5, lineStyle: { color: "#f59e0b", width: 2 }, itemStyle: { color: "#f59e0b" },
              areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: "#f59e0b30" }, { offset: 1, color: "#f59e0b05" }]) } }
          ]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "Vascular Access Mix",
      type: "echart",
      mount: (el) => mountEDonut(el, accessMix, { totalLabel: "64%", centerLabel: "fistula rate" })
    },
    {
      label: "Missed Treatment Heatmap",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        const startDate = calendarData[0][0];
        const endDate = calendarData[calendarData.length - 1][0];
        chart.setOption({
          tooltip: { formatter: p => `${p.data[0]}<br/>Missed: ${p.data[1]}%` },
          visualMap: { min: 0, max: 8, show: true, orient: "horizontal", left: "center", bottom: 0,
            inRange: { color: ["#dcfce7", "#86efac", "#fde68a", "#fca5a5", "#ef4444"] },
            textStyle: { fontSize: 9, color: "#94a3b8" } },
          calendar: { top: 16, left: 40, right: 16, bottom: 34,
            range: [startDate, endDate],
            cellSize: ["auto", 13],
            itemStyle: { borderWidth: 2, borderColor: "#fff" },
            dayLabel: { fontSize: 9, color: "#94a3b8", nameMap: ["S", "M", "T", "W", "T", "F", "S"] },
            monthLabel: { fontSize: 10, color: "#334155" },
            yearLabel: { show: false },
            splitLine: { show: false }
          },
          series: [{ type: "heatmap", coordinateSystem: "calendar", data: calendarData,
            emphasis: { itemStyle: { shadowBlur: 6, shadowColor: "rgba(0,0,0,0.15)" } } }]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "Facility Outlier",
      type: "echart",
      mount: (el) => {
        const avgQ = facilities.reduce((s, f) => s + (f.qualityScore ?? 0), 0) / (facilities.length || 1);
        const deltas = facilities.map(f => ({ name: f.name, delta: Number(((f.qualityScore ?? 0) - avgQ).toFixed(1)), quality: f.qualityScore ?? 0, margin: f.margin, readm: f.readmissionRate }));
        deltas.sort((a, b) => a.delta - b.delta);
        const chart = echarts.init(el, null, { renderer: "svg" });
        chart.setOption({
          tooltip: { trigger: "axis", axisPointer: { type: "shadow" },
            formatter: p => {
              const d = deltas[p[0].dataIndex];
              return `<strong>${d.name}</strong><br/>Quality: ${d.quality} (${d.delta > 0 ? "+" : ""}${d.delta} vs avg)<br/>Margin: ${d.margin}%<br/>Readmission: ${d.readm}%`;
            }
          },
          grid: { left: 8, right: 16, top: 10, bottom: 10, containLabel: true },
          xAxis: { type: "value", axisLabel: { fontSize: 10, color: "#94a3b8", formatter: v => `${v > 0 ? "+" : ""}${v}` }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { lineStyle: { color: "#475569" } } },
          yAxis: { type: "category", data: deltas.map(d => d.name), axisLabel: { fontSize: 11, color: "#334155", fontWeight: 500 }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
          series: [{
            type: "bar", barWidth: "45%",
            data: deltas.map(d => ({
              value: d.delta,
              itemStyle: {
                color: d.delta < 0
                  ? new echarts.graphic.LinearGradient(1, 0, 0, 0, [{ offset: 0, color: "#ef4444" }, { offset: 1, color: "#fca5a5" }])
                  : new echarts.graphic.LinearGradient(0, 0, 1, 0, [{ offset: 0, color: "#86efac" }, { offset: 1, color: "#22c55e" }]),
                borderRadius: d.delta < 0 ? [4, 0, 0, 4] : [0, 4, 4, 0]
              }
            })),
            label: { show: true, position: (p) => p.value < 0 ? "left" : "right", fontSize: 11, fontWeight: 600, color: "#0f172a",
              formatter: p => `${p.value > 0 ? "+" : ""}${p.value}`
            }
          }]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "Driver Waterfall",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        // Build waterfall: start at target, subtract each driver, end at actual
        const items = [{ name: "Target", value: targetQuality }, ...drivers, { name: "Actual", value: avgQuality }];
        let running = targetQuality;
        const transparent = [];
        const negative = [];
        const positive = [];
        items.forEach((item, i) => {
          if (i === 0) { transparent.push(0); positive.push(item.value); negative.push(0); }
          else if (i === items.length - 1) { transparent.push(0); positive.push(item.value); negative.push(0); }
          else { running += item.value; transparent.push(running); negative.push(Math.abs(item.value)); positive.push(0); }
        });
        chart.setOption({
          tooltip: { trigger: "axis", axisPointer: { type: "shadow" },
            formatter: p => {
              const idx = p[0].dataIndex;
              if (idx === 0) return `<strong>Target</strong>: ${targetQuality}`;
              if (idx === items.length - 1) return `<strong>Actual</strong>: ${avgQuality.toFixed(1)}`;
              return `<strong>${items[idx].name}</strong><br/>Impact: ${items[idx].value}`;
            }
          },
          grid: { left: 8, right: 16, top: 16, bottom: 28, containLabel: true },
          xAxis: { type: "category", data: items.map(i => i.name), axisLabel: { fontSize: 9, color: "#334155", fontWeight: 500, rotate: 30 }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
          yAxis: { type: "value", min: Math.floor(avgQuality - 2), axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { show: false } },
          series: [
            { name: "Base", type: "bar", stack: "wf", data: transparent, itemStyle: { color: "transparent" }, emphasis: { itemStyle: { color: "transparent" } } },
            { name: "Loss", type: "bar", stack: "wf", data: negative.map((v, i) => ({ value: v, itemStyle: { color: i === 0 || i === items.length - 1 ? "#3b82f6" : "#ef4444", borderRadius: [4, 4, 0, 0] } })),
              label: { show: true, position: "top", fontSize: 10, fontWeight: 600, color: "#ef4444", formatter: p => p.dataIndex > 0 && p.dataIndex < items.length - 1 && p.value > 0 ? `-${p.value}` : "" }
            },
            { name: "Total", type: "bar", stack: "wf", data: positive.map((v, i) => ({ value: v, itemStyle: { color: "#3b82f6", borderRadius: [4, 4, 0, 0] } })),
              label: { show: true, position: "top", fontSize: 10, fontWeight: 600, color: "#3b82f6", formatter: p => p.value > 0 ? p.value.toFixed(1) : "" }
            }
          ]
        });
        echartsInstances.push(chart);
      }
    }
  ];
};

const buildHomeDialysisWidgets = (data) => {
  const ek = data.executiveKpis || {};
  const hda = ek.homeDialysisAdoption || {};
  const regions = (data.populationHealth || {}).regions || [];
  const facilities = data.facilities || [];
  const trends = data.trends || {};
  const months = trends.months || [];
  const adoptionVal = hda.value ?? 22.1;
  const adoptionPrev = hda.previous ?? 20.6;
  const adoptionTarget = hda.target ?? 25;

  // Adoption trend by month
  const adoptionTrend = trends.homeDialysisAdoption || months.map(() => adoptionVal);

  // Regional adoption rates
  const hd = data.homeDialysis || {};
  const regionAdoption = hd.regionAdoption || regions.map(r => ({
    name: r.name,
    rate: adoptionVal,
    patients: Math.round(r.patients * (adoptionVal / 100))
  }));

  // Funnel stages
  const totalPatients = regions.reduce((s, r) => s + r.patients, 0);
  const funnelData = hd.funnelStages || [
    { name: "Eligible Patients", value: totalPatients },
    { name: "Referred for Evaluation", value: Math.round(totalPatients * 0.42) },
    { name: "Completed Training", value: Math.round(totalPatients * 0.28) },
    { name: "Active Home Dialysis", value: Math.round(totalPatients * (adoptionVal / 100)) },
    { name: "Retained > 6 months", value: Math.round(totalPatients * (adoptionVal / 100) * 0.78) }
  ];

  // Training capacity per facility
  const trainingData = hd.trainingCapacity || facilities.map(f => ({
    name: f.name,
    slots: Math.round((f.capacity ?? 70) * 0.12),
    filled: Math.round((f.capacity ?? 70) * 0.12 * 0.75)
  }));

  // Retention trend
  const retentionTrend = trends.homeDialysisRetention || months.map((_, i) => Number((74 + i * 1.2).toFixed(1)));

  // Home vs In-center outcomes
  const outcomes = hd.homeVsInCenterOutcomes || [
    { metric: "Hospitalization Rate", home: 9.4, inCenter: 12.8 },
    { metric: "Infection Rate", home: 0.6, inCenter: 1.3 },
    { metric: "Patient Satisfaction", home: 4.7, inCenter: 4.2 },
    { metric: "Readmission %", home: 7.1, inCenter: 9.6 },
    { metric: "Treatment Adherence", home: 94, inCenter: 87 }
  ];

  // Candidate cohort (patients suitable for home dialysis)
  const candidateData = hd.candidateCohorts || [
    { group: "Age < 50, Low Risk", count: 312, conversion: 38 },
    { group: "Stable CKD Stage 4", count: 248, conversion: 29 },
    { group: "Post-Training Drop", count: 87, conversion: 12 },
    { group: "Rural / Access Gap", count: 164, conversion: 22 },
    { group: "Caregiver Available", count: 203, conversion: 34 }
  ];

  return [
    {
      label: "Adoption Map by Region",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        const sorted = [...regionAdoption].sort((a, b) => b.rate - a.rate);
        chart.setOption({
          tooltip: { trigger: "axis", axisPointer: { type: "shadow" },
            formatter: p => { const r = sorted[p[0].dataIndex]; return `<strong>${r.name}</strong><br/>Adoption: ${r.rate}%<br/>Home patients: ${r.patients}`; }
          },
          grid: { left: 8, right: 40, top: 16, bottom: 10, containLabel: true },
          xAxis: { type: "value", max: Math.ceil(adoptionTarget * 1.2), axisLabel: { fontSize: 10, color: "#94a3b8", formatter: v => `${v}%` }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } } },
          yAxis: { type: "category", data: sorted.map(r => r.name), axisLabel: { fontSize: 10, color: "#334155", fontWeight: 500 }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
          series: [{
            type: "bar", barWidth: "50%",
            data: sorted.map(r => ({
              value: r.rate,
              itemStyle: { color: r.rate >= adoptionTarget ? "#22c55e" : r.rate >= adoptionTarget * 0.8 ? "#f59e0b" : "#ef4444", borderRadius: [0, 4, 4, 0] }
            })),
            markLine: { silent: true, symbol: "none", lineStyle: { color: "#475569", type: "dashed", width: 1.5 },
              label: { fontSize: 10, color: "#475569", formatter: `target ${adoptionTarget}%` }, data: [{ xAxis: adoptionTarget }] },
            label: { show: true, position: "right", fontSize: 10, fontWeight: 600, color: "#0f172a", formatter: p => `${p.value}%` }
          }]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "Modality Conversion Funnel",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        chart.setOption({
          tooltip: { trigger: "item", formatter: p => `<strong>${p.name}</strong><br/>${p.value.toLocaleString()} patients<br/>${((p.value / funnelData[0].value) * 100).toFixed(1)}% of eligible` },
          series: [{
            type: "funnel", left: 40, right: 40, top: 10, bottom: 10,
            width: "70%", min: 0, max: funnelData[0].value,
            minSize: "15%", maxSize: "100%",
            sort: "descending", gap: 4,
            label: { show: true, position: "right", fontSize: 10, color: "#334155",
              formatter: p => `${p.name}\n{b|${p.value.toLocaleString()}}`,
              rich: { b: { fontSize: 12, fontWeight: 700, color: "#0f172a", lineHeight: 16 } }
            },
            itemStyle: { borderColor: "#fff", borderWidth: 2 },
            data: funnelData.map((d, i) => ({
              name: d.name, value: d.value,
              itemStyle: { color: ["#1d4ed8", "#3b82f6", "#60a5fa", "#93c5fd", "#bfdbfe"][i] }
            })),
            emphasis: { label: { fontSize: 12 } }
          }]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "Training Capacity",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        chart.setOption({
          tooltip: { trigger: "axis", formatter: p => `<strong>${p[0].name}</strong><br/>Filled: ${p[0].value}<br/>Total slots: ${p[1] ? p[0].value + p[1].value : p[0].value}` },
          legend: { bottom: 0, textStyle: { fontSize: 10, color: "#64748b" }, itemWidth: 10, itemHeight: 10 },
          grid: { left: 8, right: 16, top: 16, bottom: 34, containLabel: true },
          xAxis: { type: "value", axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } } },
          yAxis: { type: "category", data: trainingData.map(t => t.name), axisLabel: { fontSize: 10, color: "#334155", fontWeight: 500 }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
          series: [
            { name: "Filled", type: "bar", stack: "cap", barWidth: "45%",
              data: trainingData.map(t => ({ value: t.filled, itemStyle: { color: "#3b82f6", borderRadius: [0, 0, 0, 0] } })),
              label: { show: true, position: "inside", fontSize: 10, fontWeight: 600, color: "#fff" }
            },
            { name: "Available", type: "bar", stack: "cap",
              data: trainingData.map(t => ({ value: t.slots - t.filled, itemStyle: { color: "#e2e8f0", borderRadius: [0, 4, 4, 0] } }))
            }
          ]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "Retention Trend",
      type: "echart",
      mount: (el) => mountELine(el, months, retentionTrend, { color: "#10b981" })
    },
    {
      label: "Home vs In-Center Outcomes",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        chart.setOption({
          tooltip: { trigger: "axis" },
          legend: { bottom: 0, textStyle: { fontSize: 10, color: "#64748b" }, itemWidth: 10, itemHeight: 10 },
          grid: { left: 8, right: 16, top: 16, bottom: 34, containLabel: true },
          xAxis: { type: "value", axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } } },
          yAxis: { type: "category", data: outcomes.map(o => o.metric), axisLabel: { fontSize: 10, color: "#334155", fontWeight: 500, width: 100, overflow: "truncate" }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
          series: [
            { name: "Home", type: "bar", barGap: "15%", barWidth: "30%",
              data: outcomes.map(o => ({ value: o.home, itemStyle: { color: "#22c55e", borderRadius: [0, 4, 4, 0] } })),
              label: { show: true, position: "right", fontSize: 9, fontWeight: 600, color: "#16a34a" }
            },
            { name: "In-Center", type: "bar", barWidth: "30%",
              data: outcomes.map(o => ({ value: o.inCenter, itemStyle: { color: "#94a3b8", borderRadius: [0, 4, 4, 0] } })),
              label: { show: true, position: "right", fontSize: 9, fontWeight: 600, color: "#64748b" }
            }
          ]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "Candidate Cohort List",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        const sorted = [...candidateData].sort((a, b) => b.count - a.count);
        chart.setOption({
          tooltip: { trigger: "axis", axisPointer: { type: "shadow" },
            formatter: p => { const c = sorted[p[0].dataIndex]; return `<strong>${c.group}</strong><br/>Candidates: ${c.count}<br/>Conversion potential: ${c.conversion}%`; }
          },
          grid: { left: 8, right: 40, top: 16, bottom: 10, containLabel: true },
          xAxis: { type: "value", axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } } },
          yAxis: { type: "category", data: sorted.map(c => c.group), axisLabel: { fontSize: 10, color: "#334155", fontWeight: 500, width: 110, overflow: "truncate" }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
          series: [{
            type: "bar", barWidth: "50%",
            data: sorted.map((c, i) => ({
              value: c.count,
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
                  { offset: 0, color: "#3b82f6" },
                  { offset: 1, color: "#3b82f688" }
                ]),
                borderRadius: [0, 4, 4, 0]
              }
            })),
            label: { show: true, position: "right", fontSize: 10, fontWeight: 600, color: "#0f172a",
              formatter: p => { const c = sorted[p.dataIndex]; return `${c.count} · ${c.conversion}% conv`; }
            }
          }]
        });
        echartsInstances.push(chart);
      }
    }
  ];
};

const buildRevenueLeakageWidgets = (data) => {
  const ek = data.executiveKpis || {};
  const rc = data.revenueCycle || {};
  const facilities = data.facilities || [];
  const trends = data.trends || {};
  const months = trends.months || [];
  const bdr = ek.badDebtRate || {};
  const badDebtRate = bdr.value ?? 4.1;
  const badDebtPrev = bdr.previous ?? 3.8;
  const netRevM = (data.kpis || {}).netPatientRevenue ?? 18200000;
  const badDebtAmt = Math.round(netRevM * (badDebtRate / 100));
  const treatmentsTotal = (ek.treatmentsCompleted || {}).value ?? 48190;
  const badDebtPerTx = Number((badDebtAmt / treatmentsTotal).toFixed(0));
  const arOver90 = rc.daysInAr ?? 42;
  const denialRate = rc.denialRate ?? 6.1;
  const collectionRate = rc.netCollectionRate ?? 94;

  // Bad debt trend (monthly)
  const bdTrend = trends.badDebtRate || months.map((_, i) => Number((badDebtPrev + (badDebtRate - badDebtPrev) * ((i + 1) / months.length)).toFixed(2)));

  // Regional bad debt risk (per region)
  const regions = (data.populationHealth || {}).regions || [];
  const regionRisk = (data.populationHealth || {}).regionBadDebtRisk || regions.map(r => {
    const riskFactor = r.avgRisk / 50;
    return { name: r.name, rate: Number((badDebtRate * riskFactor).toFixed(1)), patients: r.patients, amount: Math.round(r.patients * badDebtPerTx * riskFactor) };
  });

  // Facility financial risk
  const regionMap = { "Northview Medical": "North", "Eastwood Memorial": "East", "Harborline": "South", "Summit Rehab": "West", "Lakeside Community": "Central", "Valley Children's": "North", "Metro Behavioral": "East" };
  const facilityRisk = facilities.map(f => {
    const selfPayPct = (f.payerMix || []).find(p => p.payer === "Self Pay")?.share ?? 0;
    const treatments = Math.round(((f.capacity ?? 70) / 100) * treatmentsTotal / facilities.length);
    const bdAmt = Math.round(treatments * badDebtPerTx * (1 + selfPayPct / 50));
    const bdPerTx = Math.round(bdAmt / treatments);
    const ar90 = Math.round(arOver90 + (selfPayPct - 8) * 1.2);
    const facDenial = Number((denialRate + (selfPayPct - 8) * 0.15).toFixed(1));
    const payerStr = (f.payerMix || []).map(p => `${p.payer} ${p.share}%`).join(", ");
    const driver = selfPayPct > 15 ? "High self-pay exposure" : facDenial > 7 ? "Elevated denial rate" : (f.margin ?? 0) < 0 ? "Negative margin pressure" : ar90 > 45 ? "Slow A/R collection" : "Within acceptable range";
    const action = selfPayPct > 15 ? "Deploy financial counseling" : facDenial > 7 ? "Audit denial root causes" : (f.margin ?? 0) < 0 ? "Renegotiate payer contracts" : ar90 > 45 ? "Accelerate follow-up cadence" : "Continue monitoring";
    return { name: f.name, region: regionMap[f.name] || "—", treatments, bdAmt, bdPerTx, ar90, denial: facDenial, selfPay: selfPayPct, payerStr, driver, action };
  }).sort((a, b) => b.bdPerTx - a.bdPerTx);

  return [
    {
      label: "Bad Debt KPI Strip",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        const kpis = [
          { name: "Bad Debt Amt", pct: 70, fmt: `$${(badDebtAmt / 1000).toFixed(0)}k` },
          { name: "Bad Debt Rate", pct: Math.min(100, badDebtRate * 12), fmt: `${badDebtRate}%` },
          { name: "BD % of Revenue", pct: Math.min(100, badDebtRate * 12), fmt: `${badDebtRate}%` },
          { name: "BD / Treatment", pct: Math.min(100, badDebtPerTx * 5), fmt: `$${badDebtPerTx}` },
          { name: "A/R > 90 days", pct: Math.min(100, arOver90 * 1.5), fmt: `${arOver90}d` },
          { name: "Denial Rate", pct: Math.min(100, denialRate * 10), fmt: `${denialRate}%` },
          { name: "Collection Rate", pct: collectionRate, fmt: `${collectionRate}%` }
        ];
        chart.setOption({
          tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
          grid: { left: 8, right: 32, top: 10, bottom: 10, containLabel: true },
          xAxis: { type: "value", max: 100, show: false },
          yAxis: { type: "category", data: kpis.map(k => k.name).reverse(), axisLabel: { fontSize: 10, color: "#334155", fontWeight: 500 }, axisLine: { show: false }, axisTick: { show: false } },
          series: [{
            type: "bar", barWidth: "40%",
            data: kpis.map((k, i) => ({
              value: k.pct,
              itemStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
                  { offset: 0, color: "#3b82f6" },
                  { offset: 1, color: "#3b82f688" }
                ]),
                borderRadius: [0, 4, 4, 0]
              }
            })).reverse(),
            label: { show: true, position: "right", fontSize: 11, fontWeight: 700, color: "#0f172a",
              formatter: p => kpis[kpis.length - 1 - p.dataIndex].fmt
            }
          }]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "Regional Bad Debt Map",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        const maxAmt = Math.max(...regionRisk.map(r => r.amount));
        chart.setOption({
          tooltip: { trigger: "item",
            formatter: p => `<strong>${p.data[3]}</strong><br/>Bad debt rate: ${p.data[2]}%<br/>Amount: $${(p.data[4] / 1000).toFixed(0)}k<br/>Patients: ${p.data[5].toLocaleString()}`
          },
          grid: { left: 48, right: 20, top: 16, bottom: 36 },
          xAxis: { name: "Patients", nameLocation: "center", nameGap: 22, nameTextStyle: { fontSize: 10, color: "#94a3b8" }, axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { lineStyle: { color: "#e2e8f0" } } },
          yAxis: { name: "Bad Debt Rate %", nameLocation: "center", nameGap: 34, nameTextStyle: { fontSize: 10, color: "#94a3b8" }, axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { lineStyle: { color: "#e2e8f0" } } },
          series: [{
            type: "scatter",
            data: regionRisk.map(r => [r.patients, r.rate, r.rate, r.name, r.amount, r.patients]),
            symbolSize: (d) => Math.max(18, (d[4] / maxAmt) * 45),
            itemStyle: { color: (p) => p.data[2] > badDebtRate ? "#ef4444" : p.data[2] > badDebtRate * 0.8 ? "#f59e0b" : "#22c55e", opacity: 0.8 },
            label: { show: true, fontSize: 10, fontWeight: 500, color: "#334155", position: "top", formatter: p => p.data[3] },
            emphasis: { itemStyle: { shadowBlur: 10, shadowColor: "rgba(0,0,0,0.2)" } }
          }]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "Facility Risk Ranking",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        chart.setOption({
          tooltip: { trigger: "axis", axisPointer: { type: "shadow" },
            formatter: p => {
              const f = facilityRisk[facilityRisk.length - 1 - p[0].dataIndex];
              return `<strong>${f.name}</strong> (${f.region})<br/>BD/Treatment: $${f.bdPerTx}<br/>Bad Debt: $${(f.bdAmt/1000).toFixed(0)}k<br/>A/R >90d: ${f.ar90}d<br/>Denial: ${f.denial}%<br/>Self-Pay: ${f.selfPay}%<br/><br/><em>Driver: ${f.driver}</em><br/><em>Action: ${f.action}</em>`;
            }
          },
          grid: { left: 8, right: 40, top: 10, bottom: 10, containLabel: true },
          xAxis: { type: "value", axisLabel: { fontSize: 10, color: "#94a3b8", formatter: v => `$${v}` }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } } },
          yAxis: { type: "category", data: [...facilityRisk].reverse().map(f => f.name), axisLabel: { fontSize: 11, color: "#334155", fontWeight: 500 }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
          series: [{
            type: "bar", barWidth: "50%",
            data: [...facilityRisk].reverse().map(f => ({
              value: f.bdPerTx,
              itemStyle: {
                color: f.bdPerTx > badDebtPerTx * 1.2 ? "#ef4444" : f.bdPerTx > badDebtPerTx ? "#f59e0b" : "#22c55e",
                borderRadius: [0, 4, 4, 0]
              }
            })),
            markLine: { silent: true, symbol: "none", lineStyle: { color: "#475569", type: "dashed", width: 1.5 },
              label: { fontSize: 10, color: "#475569", formatter: `avg $${badDebtPerTx}` }, data: [{ xAxis: badDebtPerTx }] },
            label: { show: true, position: "right", fontSize: 11, fontWeight: 600, color: "#0f172a",
              formatter: p => `$${p.value}/tx`
            }
          }]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "Bad Debt Trend",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        chart.setOption({
          tooltip: { trigger: "axis" },
          grid: { left: 40, right: 16, top: 16, bottom: 28 },
          xAxis: { type: "category", data: months, axisLabel: { fontSize: 10, color: "#334155" }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
          yAxis: { type: "value", axisLabel: { fontSize: 10, color: "#94a3b8", formatter: v => `${v}%` }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { show: false } },
          series: [
            { name: "Bad Debt Rate", type: "line", smooth: true, data: bdTrend, symbol: "circle", symbolSize: 6,
              lineStyle: { color: "#ef4444", width: 2.5 }, itemStyle: { color: "#ef4444", borderColor: "#fff", borderWidth: 2 },
              areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: "#ef444430" }, { offset: 1, color: "#ef444405" }]) },
              markLine: { silent: true, symbol: "none", lineStyle: { color: "#22c55e", type: "dashed", width: 1.5 },
                label: { fontSize: 10, color: "#22c55e", formatter: `target ${bdr.target ?? 3}%` },
                data: [{ yAxis: bdr.target ?? 3 }]
              }
            }
          ]
        });
        echartsInstances.push(chart);
      }
    }
  ];
};

const buildRankedOutlierWidgets = (data) => {
  const facilities = data.facilities || [];
  const avgReadm = facilities.reduce((s, f) => s + (f.readmissionRate ?? 0), 0) / (facilities.length || 1);
  const ranked = [...facilities].sort((a, b) => (b.readmissionRate ?? 0) - (a.readmissionRate ?? 0));

  return [
    {
      label: "Readmission Ranking",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        chart.setOption({
          tooltip: { trigger: "axis", axisPointer: { type: "shadow" },
            formatter: p => {
              const f = ranked[p[0].dataIndex];
              const delta = ((f.readmissionRate ?? 0) - avgReadm).toFixed(1);
              return `<strong>${f.name}</strong><br/>Readmission: ${f.readmissionRate}%<br/>Δ vs avg: ${delta > 0 ? "+" : ""}${delta}%<br/>Quality: ${f.qualityScore}<br/>Margin: ${f.margin}%`;
            }
          },
          grid: { left: 8, right: 40, top: 10, bottom: 10, containLabel: true },
          xAxis: { type: "value", axisLabel: { fontSize: 10, color: "#94a3b8", formatter: v => `${v}%` }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { lineStyle: { color: "#e2e8f0" } } },
          yAxis: { type: "category", data: ranked.map(f => f.name), axisLabel: { fontSize: 11, color: "#334155", fontWeight: 500 }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
          series: [{
            type: "bar", barWidth: "50%",
            data: ranked.map(f => ({
              value: f.readmissionRate ?? 0,
              itemStyle: { color: (f.readmissionRate ?? 0) > avgReadm ? "#ef4444" : "#22c55e", borderRadius: [0, 4, 4, 0] }
            })),
            markLine: { silent: true, symbol: "none", lineStyle: { color: "#475569", type: "dashed", width: 1.5 }, label: { fontSize: 10, color: "#475569", formatter: `avg ${avgReadm.toFixed(1)}%` }, data: [{ xAxis: avgReadm }] },
            label: { show: true, position: "right", fontSize: 11, fontWeight: 600, color: "#0f172a", formatter: p => `${p.value}%` }
          }]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "Quality vs Margin",
      type: "echart",
      mount: (el) => mountEScatter(el, facilities.map(f => ({ label: f.name, x: f.qualityScore ?? 0, y: f.margin ?? 0 })), { xLabel: "Quality Score", yLabel: "Margin %", colorFn: (p) => (p[1] < 0 ? "#ef4444" : "#22c55e") })
    },
    {
      label: "Metric Comparison",
      type: "echart",
      mount: (el) => {
        const chart = echarts.init(el, null, { renderer: "svg" });
        const names = facilities.map(f => f.name);
        chart.setOption({
          tooltip: { trigger: "axis" },
          legend: { bottom: 0, textStyle: { fontSize: 10, color: "#64748b" }, itemWidth: 10, itemHeight: 10 },
          grid: { left: 40, right: 16, top: 16, bottom: 34 },
          xAxis: { type: "category", data: names, axisLabel: { fontSize: 10, color: "#334155", fontWeight: 500 }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
          yAxis: { type: "value", axisLabel: { fontSize: 10, color: "#94a3b8" }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } }, axisLine: { show: false } },
          series: [
            { name: "Quality", type: "bar", barGap: "10%", data: facilities.map(f => f.qualityScore ?? 0), itemStyle: { color: "#3b82f6", borderRadius: [4, 4, 0, 0] } },
            { name: "Capacity", type: "bar", data: facilities.map(f => f.capacity ?? 0), itemStyle: { color: "#8b5cf6", borderRadius: [4, 4, 0, 0] } }
          ]
        });
        echartsInstances.push(chart);
      }
    },
    {
      label: "Payer Mix by Facility",
      type: "echart",
      mount: (el) => {
        const withPayer = facilities.filter(f => f.payerMix && f.payerMix.length);
        if (!withPayer.length) return;
        const payers = ["Medicare", "Medicaid", "Commercial", "Self Pay"];
        const colors = multiSeriesPalette.slice(0, 4);
        const chart = echarts.init(el, null, { renderer: "svg" });
        chart.setOption({
          tooltip: { trigger: "axis" },
          legend: { bottom: 0, textStyle: { fontSize: 10, color: "#64748b" }, itemWidth: 10, itemHeight: 10 },
          grid: { left: 8, right: 16, top: 16, bottom: 34, containLabel: true },
          xAxis: { type: "value", max: 100, axisLabel: { fontSize: 10, color: "#94a3b8", formatter: v => `${v}%` }, splitLine: { lineStyle: { color: "#f1f5f9", type: "dashed" } } },
          yAxis: { type: "category", data: withPayer.map(f => f.name), axisLabel: { fontSize: 10, color: "#334155", fontWeight: 500 }, axisLine: { lineStyle: { color: "#e2e8f0" } }, axisTick: { show: false } },
          series: payers.map((payer, pi) => ({
            name: payer, type: "bar", stack: "total", barWidth: "50%",
            data: withPayer.map(f => { const pm = (f.payerMix || []).find(p => p.payer === payer); return pm ? pm.share : 0; }),
            itemStyle: { color: colors[pi] },
            label: { show: true, fontSize: 9, color: "#fff", formatter: p => p.value > 8 ? `${p.value}%` : "" }
          }))
        });
        echartsInstances.push(chart);
      }
    }
  ];
};

const buildRankedOutlierTable = (data) => {
  return {
    type: "composite",
    title: "Ranked Outlier Table — Facilities by Risk",
    wide: true,
    widgets: buildRankedOutlierWidgets(data)
  };
};

const buildExecutiveConfig = (data) => {
  const trends = data.trends || {};
  const months = trends.months || [];
  const netRevenue = trends.netRevenue || [];
  const readm = trends.readmissionRate || [];
  const los = trends.averageLosDays || [];
  const serviceLines = data.serviceLines || [];
  const revenueCycle = data.revenueCycle || {};
  const facilities = data.facilities || [];
  const payerMix = data.payerMix || [];
  const ek = data.executiveKpis || {};

  const pt = ek.patientsTreated || {};
  const tc = ek.treatmentsCompleted || {};
  const cna = ek.clinicsNeedingAttention || {};
  const hr = ek.hospitalizationRate || {};
  const bsi = ek.bloodstreamInfectionRate || {};
  const qip = ek.qipRiskIndex || {};
  const hda = ek.homeDialysisAdoption || {};
  const bdr = ek.badDebtRate || {};

  const fmtDelta = (cur, prev, suffix = "", useLocale = false) => {
    const d = cur - prev;
    const sign = d > 0 ? "+" : "";
    const val = useLocale
      ? Math.abs(d).toLocaleString()
      : formatNumber(Math.abs(d), d % 1 === 0 ? 0 : 1);
    return `${sign}${d < 0 ? "-" : ""}${val}${suffix} vs last quarter`;
  };

  const kpiItems = [
    makeExecKpi(
      "Patients Treated",
      (pt.value ?? 0).toLocaleString(),
      null,
      fmtDelta(pt.value ?? 0, pt.previous ?? 0, "", true),
      (pt.target ?? 0).toLocaleString(),
      kpiStatus(pt.value ?? 0, pt.target ?? 1),
      barScale(pt.value ?? 0, pt.target ?? 0)
    ),
    makeExecKpi(
      "Hospitalization Rate",
      `${hr.value ?? 0}%`,
      null,
      fmtDelta(hr.value ?? 0, hr.previous ?? 0, "%"),
      `< ${hr.target ?? 0}%`,
      kpiStatus(hr.value ?? 0, hr.target ?? 1, true),
      barScale(hr.value ?? 0, hr.target ?? 0),
      true
    ),
    makeExecKpi(
      "Bloodstream Infection Rate",
      `${bsi.value ?? 0}`,
      "per 100 patient-months",
      fmtDelta(bsi.value ?? 0, bsi.previous ?? 0),
      `< ${bsi.target ?? 0}`,
      kpiStatus(bsi.value ?? 0, bsi.target ?? 1, true),
      barScale(bsi.value ?? 0, bsi.target ?? 0),
      true
    ),
    makeExecKpi(
      "Home Dialysis Adoption",
      `${hda.value ?? 0}%`,
      null,
      fmtDelta(hda.value ?? 0, hda.previous ?? 0, "%"),
      `${hda.target ?? 0}%`,
      kpiStatus(hda.value ?? 0, hda.target ?? 1),
      barScale(hda.value ?? 0, hda.target ?? 0)
    ),
  ];

  return {
    kpis: kpiItems,
    cards: [
      {
        type: "composite",
        title: "Population Health & Cohorts",
        wide: true,
        widgets: buildPopulationHealthWidgets(data)
      },
      buildRankedOutlierTable(data),
      {
        type: "composite",
        title: "Dialysis Quality & Operations",
        wide: true,
        widgets: buildQualityOpsWidgets(data)
      },
      {
        type: "composite",
        title: "Home Dialysis Program",
        wide: true,
        widgets: buildHomeDialysisWidgets(data)
      },
      {
        type: "composite",
        title: "Revenue Cycle",
        wide: true,
        widgets: buildRevenueCycleWidgets(data)
      },
      {
        type: "composite",
        title: "Revenue Leakage & Bad Debt Risk",
        wide: true,
        widgets: buildRevenueLeakageWidgets(data)
      },
      {
        type: "composite",
        title: "Facility Performance",
        wide: true,
        widgets: buildFacilityWidgets(data)
      },
      {
        type: "sankey",
        title: "Patient Flow",
        wide: true,
        meta: "Payer → Service Line",
        sources: payerMix.map((p) => ({ label: p.payer, value: p.share })),
        targets: serviceLines
          .slice()
          .sort((a, b) => b.discharges - a.discharges)
          .slice(0, 5)
          .map((s) => ({ label: s.service, value: s.discharges }))
      }
    ]
  };
};

const buildRevenueConfig = (data) => {
  const trends = data.trends || {};
  const months = trends.months || [];
  const netRevenue = trends.netRevenue || [];
  const revenueCycle = data.revenueCycle || {};
  const payerMix = data.payerMix || [];
  const facilities = data.facilities || [];
  const rcPrev = revenueCycle.previous || {};
  const rcTargets = revenueCycle.targets || {};

  const claimsCleanDelta = (revenueCycle.claimsCleanRate ?? 0) - (rcPrev.claimsCleanRate ?? 0);
  const daysArTarget = rcTargets.daysInAr ?? 40;
  const daysArDelta = (revenueCycle.daysInAr ?? 0) - daysArTarget;
  const firstPassDelta = (revenueCycle.firstPassYield ?? 0) - (rcPrev.firstPassYield ?? 0);
  const denialDelta = (revenueCycle.denialRate ?? 0) - (rcPrev.denialRate ?? 0);

  const denialMixSegments = buildPercentSegments(
    ["Clean", "Denied", "Other"],
    [
      revenueCycle.claimsCleanRate ?? 0,
      revenueCycle.denialRate ?? 0,
      Math.max(100 - (revenueCycle.claimsCleanRate ?? 0) - (revenueCycle.denialRate ?? 0), 0)
    ]
  );
  const arBase = revenueCycle.daysInAr ?? 0;
  const arTrend = months.map((_, idx) => Number((arBase + (idx - 2) * 0.8).toFixed(1)));
  const claimsBase = revenueCycle.claimsCleanRate ?? 0;
  const claimsTrend = months.map((_, idx) => Number((claimsBase - 1.0 + idx * 0.33).toFixed(1)));
  const firstPassBase = revenueCycle.firstPassYield ?? 0;
  const firstPassTrend = months.map((_, idx) => Number((firstPassBase - 0.8 + idx * 0.27).toFixed(1)));
  const denialBase = revenueCycle.denialRate ?? 0;
  const denialTrend = months.map((_, idx) => Number((denialBase + 0.3 - idx * 0.1).toFixed(1)));

  return {
    kpis: [
      makeKpi("Claims Clean", `${revenueCycle.claimsCleanRate ?? 0}%`,
        `${formatSigned(claimsCleanDelta, formatNumber(Math.abs(claimsCleanDelta), 1))}% vs last month`,
        trendDirection(claimsCleanDelta), claimsTrend),
      makeKpi("Days in AR", `${revenueCycle.daysInAr ?? 0}`,
        `${formatSigned(daysArDelta, formatNumber(Math.abs(daysArDelta), 0))} days vs target`,
        trendDirection(daysArDelta, true), arTrend),
      makeKpi("First Pass Yield", `${revenueCycle.firstPassYield ?? 0}%`,
        `${formatSigned(firstPassDelta, formatNumber(Math.abs(firstPassDelta), 1))}% vs last month`,
        trendDirection(firstPassDelta), firstPassTrend),
      makeKpi("Denial Rate", `${revenueCycle.denialRate ?? 0}%`,
        `${formatSigned(denialDelta, formatNumber(Math.abs(denialDelta), 1))}% vs last month`,
        trendDirection(denialDelta, true), denialTrend)
    ],
    cards: [
      {
        type: "composite",
        title: "Revenue Cycle Metrics",
        wide: true,
        widgets: buildRevenueCycleWidgets(data)
      },
      {
        type: "treemap",
        title: "Revenue by Facility & Payer",
        meta: "Current period",
        tiles: facilities
          .filter(f => f.netRevenueMillion)
          .map(f => ({
            label: f.name,
            value: f.netRevenueMillion,
            children: (f.payerMix || payerMix).map(p => ({
              label: p.payer,
              value: parseFloat((f.netRevenueMillion * p.share / 100).toFixed(2))
            }))
          })),
        options: { formatValue: (v) => `$${parseFloat(v).toFixed(1)}M` }
      },
      {
        type: "composite",
        title: "Facility Performance",
        wide: true,
        widgets: buildFacilityWidgets(data)
      }
    ]
  };
};

const buildOperationsConfig = (data) => {
  const trends = data.trends || {};
  const months = trends.months || [];
  const los = trends.averageLosDays || [];
  const operations = data.operations || {};
  const facilities = data.facilities || [];
  const careGaps = data.careGaps || [];
  const serviceLines = data.serviceLines || [];
  const opsPrev = operations.previous || {};

  const edWaitDelta = (operations.edWaitTimeMinutes ?? 0) - (opsPrev.edWaitTimeMinutes ?? 0);
  const bedTurnoverDelta = (operations.bedTurnoverHours ?? 0) - (opsPrev.bedTurnoverHours ?? 0);
  const staffingVarDelta = operations.staffingVariancePct ?? 0;
  const overtimeDelta = (operations.overtimeHours ?? 0) - (opsPrev.overtimeHours ?? 0);

  const capacitySegments = buildPercentSegments(
    facilities.map((f) => f.name),
    facilities.map((f) => f.capacity ?? 0)
  );
  const avgCapacity =
    facilities.reduce((sum, f) => sum + (f.capacity ?? 0), 0) / Math.max(facilities.length, 1);
  const edBase = operations.edWaitTimeMinutes ?? 0;
  const edTrend = months.map((_, idx) => Number((edBase + (idx - 2) * 1.4).toFixed(1)));
  const bedBase = operations.bedTurnoverHours ?? 0;
  const bedTrend = months.map((_, idx) => Number((bedBase + (idx - 2) * 0.3).toFixed(1)));
  const staffBase = operations.staffingVariancePct ?? 0;
  const staffTrend = months.map((_, idx) => Number((staffBase - 0.4 + idx * 0.13).toFixed(1)));
  const overtimeBase = operations.overtimeHours ?? 0;
  const overtimeTrend = months.map((_, idx) => Number((overtimeBase + (idx - 2) * 8).toFixed(0)));

  return {
    kpis: [
      makeKpi("ED Wait", `${operations.edWaitTimeMinutes ?? 0} min`,
        `${formatSigned(edWaitDelta, formatNumber(Math.abs(edWaitDelta), 0))} min vs last month`,
        trendDirection(edWaitDelta, true), edTrend),
      makeKpi("Bed Turnover", `${operations.bedTurnoverHours ?? 0} hrs`,
        `${formatSigned(bedTurnoverDelta, formatNumber(Math.abs(bedTurnoverDelta), 1))} hrs vs last month`,
        trendDirection(bedTurnoverDelta, true), bedTrend),
      makeKpi("Staffing Var", `${operations.staffingVariancePct ?? 0}%`,
        `${formatSigned(staffingVarDelta, formatNumber(Math.abs(staffingVarDelta), 1))}% vs target`,
        "down", staffTrend),
      makeKpi("Overtime", `${operations.overtimeHours ?? 0} hrs`,
        `${formatSigned(overtimeDelta, formatNumber(Math.abs(overtimeDelta), 0))} hrs vs last month`,
        trendDirection(overtimeDelta, true), overtimeTrend)
    ],
    cards: [
      {
        type: "composite",
        title: "Operations Trends & Performance",
        wide: true,
        widgets: buildOperationsWidgets(data)
      },
      {
        type: "composite",
        title: "Service Line Performance",
        wide: true,
        widgets: buildServiceLineWidgets(data)
      }
    ]
  };
};

const buildQualityConfig = (data) => {
  const trends = data.trends || {};
  const months = trends.months || [];
  const readm = trends.readmissionRate || [];
  const quality = data.quality || [];
  const facilities = data.facilities || [];
  const careGaps = data.careGaps || [];

  const findMetric = (key) =>
    quality.find((q) => q.metric.toLowerCase().includes(key)) || { value: 0, target: 0 };

  const readmDelta = computeDelta(readm).delta;
  const sepsisMetric = findMetric("sepsis");
  const sepsisDelta = (sepsisMetric.value ?? 0) - (sepsisMetric.target ?? 0);
  const dischargeMetric = findMetric("discharge");
  const dischargeDelta = (dischargeMetric.value ?? 0) - (dischargeMetric.target ?? 0);
  const fallsMetric = findMetric("falls");
  const fallsDelta = (fallsMetric.value ?? 0) - (fallsMetric.target ?? 0);

  const statusSegments = buildPercentSegments(
    ["At/Above Target", "Below Target"],
    [
      quality.filter((q) => (q.value ?? 0) >= (q.target ?? 0)).length,
      quality.filter((q) => (q.value ?? 0) < (q.target ?? 0)).length
    ]
  );
  const sepsisBase = sepsisMetric.value ?? 0;
  const sepsisTrend = months.map((_, idx) => Number((sepsisBase - 1.2 + idx * 0.4).toFixed(1)));
  const dischargeBase = dischargeMetric.value ?? 0;
  const dischargeTrend = months.map((_, idx) => Number((dischargeBase - 2.0 + idx * 0.67).toFixed(1)));
  const fallsBase = fallsMetric.value ?? 0;
  const fallsTrend = months.map((_, idx) => Number((fallsBase + 0.3 - idx * 0.1).toFixed(1)));

  return {
    kpis: [
      makeKpi("Readmission", `${getLatest(readm).toFixed(1)}%`,
        `${formatSigned(readmDelta, formatNumber(Math.abs(readmDelta), 1))}% vs last month`,
        trendDirection(readmDelta, true), readm),
      makeKpi("Sepsis Response", `${sepsisMetric.value}%`,
        `${formatSigned(sepsisDelta, formatNumber(Math.abs(sepsisDelta), 0))}% vs target`,
        trendDirection(sepsisDelta), sepsisTrend),
      makeKpi("Discharge Plan", `${dischargeMetric.value}%`,
        `${formatSigned(dischargeDelta, formatNumber(Math.abs(dischargeDelta), 0))}% vs target`,
        trendDirection(dischargeDelta), dischargeTrend),
      makeKpi("Falls / 1k", `${fallsMetric.value}`,
        `${formatSigned(fallsDelta, formatNumber(Math.abs(fallsDelta), 1))} vs target`,
        trendDirection(fallsDelta, true), fallsTrend)
    ],
    cards: [
      {
        type: "composite",
        title: "Quality & Safety Metrics",
        wide: true,
        widgets: buildQualityOverviewWidgets(data)
      },
      {
        type: "composite",
        title: "Care Gap Analysis",
        wide: true,
        widgets: buildCareGapTrendsWidgets(data)
      }
    ]
  };
};

const buildPopulationConfig = (data) => {
  const trends = data.trends || {};
  const months = trends.months || [];
  const cmi = trends.caseMixIndex || [];
  const readm = trends.readmissionRate || [];
  const payerMix = data.payerMix || [];
  const careGaps = data.careGaps || [];
  const serviceLines = data.serviceLines || [];
  const kpis = data.kpis || {};

  const careGapTotal = careGaps.reduce((sum, g) => sum + (g.members || 0), 0);
  const careGapPrevTotal = careGaps.reduce((sum, g) => sum + (g.previousMembers || g.members || 0), 0);
  const careGapDelta = careGapTotal - careGapPrevTotal;
  const careGapSegments = buildPercentSegments(
    careGaps.map((g) => g.gap),
    careGaps.map((g) => g.members || 0)
  );

  const kpisPrev = kpis.previous || {};
  const satisfactionDelta = (kpis.patientSatisfaction ?? 0) - (kpisPrev.patientSatisfaction ?? 0);
  const cmiDelta = computeDelta(cmi).delta;
  const readmDelta = computeDelta(readm).delta;
  const satisfactionBase = kpis.patientSatisfaction ?? 0;
  const satisfactionTrend = months.map((_, idx) => Number((satisfactionBase - 0.1 + idx * 0.033).toFixed(2)));
  const careGapTrend = months.map((_, idx) => Math.round(careGapTotal - 10 + idx * 3));

  return {
    kpis: [
      makeKpi("Patient Satisfaction", `${kpis.patientSatisfaction ?? 0} / 5`,
        `${formatSigned(satisfactionDelta, formatNumber(Math.abs(satisfactionDelta), 1))} vs last survey`,
        trendDirection(satisfactionDelta), satisfactionTrend),
      makeKpi("Care Gaps", `${careGapTotal}`,
        `${formatSigned(careGapDelta, formatNumber(Math.abs(careGapDelta), 0))} members vs last month`,
        trendDirection(careGapDelta, true), careGapTrend),
      makeKpi("Case Mix Index", `${getLatest(cmi).toFixed(2)}`,
        `${formatSigned(cmiDelta, formatNumber(Math.abs(cmiDelta), 2))} vs last month`,
        trendDirection(cmiDelta), cmi),
      makeKpi("Readmission", `${kpis.readmissionRate ?? 0}%`,
        `${formatSigned(readmDelta, formatNumber(Math.abs(readmDelta), 1))}% vs last month`,
        trendDirection(readmDelta, true), readm)
    ],
    cards: [
      {
        type: "composite",
        title: "Population Health & Cohorts",
        wide: true,
        widgets: buildPopulationHealthWidgets(data)
      },
      {
        type: "composite",
        title: "Care Gap Analysis",
        wide: true,
        widgets: buildCareGapTrendsWidgets(data)
      },
      {
        type: "composite",
        title: "Service Line Performance",
        wide: true,
        widgets: buildServiceLineWidgets(data)
      }
    ]
  };
};

const buildDashboardConfig = (modeKey, data) => {
  switch (modeKey) {
    case "revenue":
      return buildRevenueConfig(data);
    case "operations":
      return buildOperationsConfig(data);
    case "quality":
      return buildQualityConfig(data);
    case "population":
      return buildPopulationConfig(data);
    default:
      return buildExecutiveConfig(data);
  }
};

/* ─── Period Filter Pills ───────────────────────────────────────────────── */
const PERIOD_OPTIONS = [
  { value: "12m", label: "Full Year" },
  { value: "6m",  label: "6M" },
  { value: "3m",  label: "3M" },
  { value: "1m",  label: "1M" }
];

const getPeriodRangeLabel = (period) => {
  const months = dataStore?.trends?.months;
  if (!months || !months.length) return "";
  const n = PERIOD_MONTHS[period];
  if (!n || n >= 12) return `${months[0]} – ${months[months.length - 1]}`;
  const sliced = months.slice(-n);
  return sliced.length === 1 ? sliced[0] : `${sliced[0]} – ${sliced[sliced.length - 1]}`;
};

const renderPeriodPills = () => {
  const host = document.querySelector(".dashboard-modes");
  if (!host || host.querySelector(".period-filter")) return;

  const wrap = document.createElement("div");
  wrap.className = "period-filter";

  const pills = document.createElement("div");
  pills.className = "period-pills";

  PERIOD_OPTIONS.forEach(({ value, label: text }) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "period-pill" + (value === preferences.period ? " active" : "");
    btn.dataset.period = value;
    btn.textContent = text;
    btn.addEventListener("click", () => setPeriod(value));
    pills.appendChild(btn);
  });

  const rangeLabel = document.createElement("span");
  rangeLabel.className = "period-range-label";
  rangeLabel.textContent = getPeriodRangeLabel(preferences.period);

  const debugEl = document.createElement("span");
  debugEl.id = "period-debug";
  debugEl.style.cssText = "font-size:11px;color:#e11d48;font-weight:600;font-family:monospace;";
  debugEl.textContent = `[12m] full year`;

  wrap.appendChild(pills);
  wrap.appendChild(rangeLabel);
  wrap.appendChild(debugEl);
  host.appendChild(wrap);
};

const setPeriod = (period) => {
  if (!PERIOD_MONTHS[period]) return;
  preferences.period = period;
  syncPeriodPill(period);
  // DEBUG — visible indicator of filtered values
  const fd = sliceDataByPeriod(dataStore, period);
  const dbg = document.getElementById("period-debug");
  if (dbg) dbg.textContent = `[${period}] Claims=${fd?.revenueCycle?.claimsCleanRate}% Denial=${fd?.revenueCycle?.denialRate}% BadDebt=${fd?.executiveKpis?.badDebtRate?.value} Rev=$${(fd?.kpis?.netPatientRevenue/1e6).toFixed(1)}M`;
  renderDashboard(currentDashboardMode);
};

const syncPeriodPill = (period) => {
  document.querySelectorAll(".period-pill").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.period === period);
  });
  const rangeEl = document.querySelector(".period-range-label");
  if (rangeEl) rangeEl.textContent = getPeriodRangeLabel(period);
};

const renderDashboard = (modeKey, options = {}) => {
  if (!dataStore) return;
  const filteredData = sliceDataByPeriod(dataStore, preferences.period);
  const config = buildDashboardConfig(modeKey, filteredData);
  currentDashboardConfig = config;
  renderKpis(config.kpis);
  renderCards(config.cards);
  revealDashboardBlocks();
  currentDashboardMode = modeKey;
};

const invalidInput = (el) => {
  if (!el) return;
  el.classList.add("custom-input-invalid");
  el.focus();
  setTimeout(() => el.classList.remove("custom-input-invalid"), 600);
};

const buildDashboardFromQuery = (query) => {
  const filteredData = sliceDataByPeriod(dataStore || {}, preferences.period);
  const base = buildExecutiveConfig(filteredData);
  const modeMatch = resolveModeFromQuery(query);
  if (modeMatch) {
    const modeConfig = buildDashboardConfig(modeMatch, filteredData);
    base.kpis = modeConfig.kpis;
    base.cards = modeConfig.cards;
  } else {
    const queryCard = buildCustomCardFromQuery(query);
    if (queryCard && base.cards[queryCard.index]) {
      base.cards[queryCard.index] = queryCard.card;
    }
  }
  return base;
};

const renderCustomTabs = () => {
  const modeActions = document.querySelector(".mode-actions");
  if (!modeActions) return;
  modeActions.querySelectorAll(".custom-tab-item").forEach((el) => el.remove());
  const anchor = modeActions.querySelector('[data-dashboard-mode="custom"]');
  customDashboards.forEach((dashboard) => {
    const item = document.createElement("div");
    item.className = "custom-tab-item" + (activeCustomDashboardId === dashboard.id ? " active" : "");
    item.dataset.customId = dashboard.id;

    const nameBtn = document.createElement("button");
    nameBtn.type = "button";
    nameBtn.className = "custom-tab-name";
    nameBtn.textContent = dashboard.name;
    nameBtn.addEventListener("click", () => switchToCustomDashboard(dashboard.id));

    const controls = document.createElement("div");
    controls.className = "custom-tab-controls";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "custom-tab-ctrl custom-tab-edit";
    editBtn.title = "Edit dashboard";
    editBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`;
    editBtn.addEventListener("click", (e) => { e.stopPropagation(); openCustomBuilderForEdit(dashboard.id); });

    controls.appendChild(editBtn);
    item.appendChild(nameBtn);
    item.appendChild(controls);
    if (anchor) modeActions.insertBefore(item, anchor);
    else modeActions.appendChild(item);
  });
};

const switchToCustomDashboard = (id) => {
  const dashboard = customDashboards.find((d) => d.id === id);
  if (!dashboard) return;
  activeCustomDashboardId = id;
  currentDashboardConfig = dashboard.config;
  currentDashboardMode = "custom";
  modeButtons.forEach((btn) => btn.classList.remove("active"));
  document.querySelectorAll(".custom-tab-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.customId === id);
  });
  renderKpis(dashboard.config.kpis);
  renderCards(dashboard.config.cards);
  revealDashboardBlocks();
};

const deleteCustomDashboard = (id) => {
  const idx = customDashboards.findIndex((d) => d.id === id);
  if (idx === -1) return;
  customDashboards.splice(idx, 1);
  if (activeCustomDashboardId === id) {
    activeCustomDashboardId = null;
    setActiveModeButton("executive");
    renderDashboard("executive");
  }
  renderCustomTabs();
};

const openCustomBuilder = () => {
  editingCustomId = null;
  if (customBuilderTitle) customBuilderTitle.textContent = "New Dashboard";
  if (customBuilderName) customBuilderName.value = "";
  if (customBuilderInput) customBuilderInput.value = "";
  if (customBuilderApply) customBuilderApply.textContent = "Create dashboard";
  if (customBuilderDelete) customBuilderDelete.hidden = true;
  if (customBuilder) customBuilder.hidden = false;
  if (typeof lucide !== "undefined") lucide.createIcons();
  if (customBuilderName) customBuilderName.focus();
};

const openCustomBuilderForEdit = (id) => {
  const dashboard = customDashboards.find((d) => d.id === id);
  if (!dashboard) return;
  editingCustomId = id;
  if (customBuilderTitle) customBuilderTitle.textContent = "Edit Dashboard";
  if (customBuilderName) customBuilderName.value = dashboard.name;
  if (customBuilderInput) customBuilderInput.value = dashboard.query;
  if (customBuilderApply) customBuilderApply.textContent = "Save changes";
  if (customBuilderDelete) customBuilderDelete.hidden = false;
  if (customBuilder) customBuilder.hidden = false;
  if (typeof lucide !== "undefined") lucide.createIcons();
  if (customBuilderName) customBuilderName.focus();
};

const closeCustomBuilder = () => {
  if (customBuilder) customBuilder.hidden = true;
  if (customBuilderDelete) customBuilderDelete.hidden = true;
  editingCustomId = null;
  if (customBuilderApply) customBuilderApply.textContent = "Create dashboard";
};

const applyCustomBuilder = () => {
  const name = customBuilderName?.value?.trim();
  const query = customBuilderInput?.value?.trim();
  if (!name) { invalidInput(customBuilderName); return; }
  if (!query) { invalidInput(customBuilderInput); return; }

  const id = editingCustomId || `custom_${Date.now()}`;
  const config = buildDashboardFromQuery(query);

  if (editingCustomId) {
    const idx = customDashboards.findIndex((d) => d.id === editingCustomId);
    if (idx !== -1) customDashboards[idx] = { id, name, query, config };
  } else {
    customDashboards.push({ id, name, query, config });
  }

  renderCustomTabs();
  switchToCustomDashboard(id);
  closeCustomBuilder();
};

const buildNewWidgetCard = () => {
  customWidgetCount += 1;
  return {
    type: "list",
    title: `Custom Widget ${customWidgetCount}`,
    meta: "New",
    items: [
      { label: "Status", value: "Draft" },
      { label: "Data", value: preferences.dataKey },
      { label: "Viz", value: preferences.vizType }
    ]
  };
};

const addCustomWidget = () => {
  if (!dataStore) return;
  const base =
    currentDashboardConfig || buildDashboardConfig(currentDashboardMode, dataStore);
  base.cards = Array.isArray(base.cards) ? base.cards : [];
  base.cards.push(buildNewWidgetCard());
  currentDashboardConfig = base;
  renderCards(base.cards);
  revealDashboardBlocks();
};

const getWidgetTemplates = () => {
  if (!dataStore) return [];
  const months = dataStore?.trends?.months || [];
  const netRevenue = dataStore?.trends?.netRevenue || [];
  const readm = dataStore?.trends?.readmissionRate || [];
  const payer = dataStore?.payerMix || [];
  const facilities = dataStore?.facilities || [];
  const serviceLines = dataStore?.serviceLines || [];
  const careGaps = dataStore?.careGaps || [];

  const serviceTotal = serviceLines.reduce((sum, s) => sum + (s.discharges || 0), 0);
  const topSegments = serviceLines.slice(0, 3).map((s) => ({
    label: s.service,
    value: Math.round(((s.discharges || 0) / (serviceTotal || 1)) * 100)
  }));
  const other = 100 - topSegments.reduce((sum, seg) => sum + seg.value, 0);
  const segments = [...topSegments, { label: "Other", value: Math.max(other, 0) }];

  return [
    {
      id: "net-revenue",
      label: "Net Revenue Trend",
      card: {
        type: "line",
        title: "Net Revenue Trend",
        labels: months,
        series: netRevenue,
        options: { lineColor: "#2563eb", fillColor: "#2563eb" }
      }
    },
    {
      id: "readmission",
      label: "Readmission Rate Trend",
      card: {
        type: "line",
        title: "Readmission Rate Trend",
        labels: months,
        series: readm,
        options: { lineColor: "#2563eb", fillColor: "#2563eb" }
      }
    },
    {
      id: "payer-mix",
      label: "Payer Mix",
      card: {
        type: "bar",
        title: "Payer Mix",
        labels: payer.map((p) => p.payer),
        series: payer.map((p) => p.share),
        options: { suffix: "%" }
      }
    },
    {
      id: "service-line",
      label: "Service Line Mix",
      card: {
        type: "donut",
        title: "Service Line Mix",
        segments,
        totalLabel: serviceTotal.toLocaleString(),
        list: buildDonutList(segments)
      }
    },
    {
      id: "facility-benchmark",
      label: "Facility Benchmarking",
      card: {
        type: "table",
        title: "Facility Benchmarking",
        columns: ["Facility", "Capacity", "Quality Score", "Margin"],
        rows: facilities.slice(0, 3).map((f) => [
          f.name,
          `${f.capacity}%`,
          f.qualityScore,
          `${f.margin > 0 ? "+" : ""}${f.margin}%`
        ])
      }
    },
    {
      id: "care-gaps",
      label: "Care Gaps",
      card: {
        type: "list",
        title: "Care Gaps",
        items: careGaps.map((g) => ({ label: g.gap, value: g.members }))
      }
    }
  ];
};

const cloneCard = (card) => {
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(card);
    } catch (error) {
      return JSON.parse(JSON.stringify(card));
    }
  }
  return JSON.parse(JSON.stringify(card));
};

const addWidgetFromTemplate = (card) => {
  if (!dataStore) return;
  const base =
    currentDashboardConfig || buildDashboardConfig(currentDashboardMode, dataStore);
  base.cards = Array.isArray(base.cards) ? base.cards : [];
  base.cards.push(cloneCard(card));
  currentDashboardConfig = base;
  renderCards(base.cards);
  revealDashboardBlocks();
};

const closeWidgetPicker = () => {
  if (!widgetPicker) return;
  widgetPicker.hidden = true;
};

const openWidgetPicker = async () => {
  if (!widgetPicker || !widgetPickerGrid) return;
  if (!dataStore) await loadData();
  widgetPickerGrid.innerHTML = "";
  getWidgetTemplates().forEach((template) => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "widget-option";
    const preview = buildCard(template.card);
    preview.classList.add("widget-preview-card");
    option.appendChild(preview);
    option.addEventListener("click", () => {
      addWidgetFromTemplate(template.card);
      closeWidgetPicker();
    });
    widgetPickerGrid.appendChild(option);
  });
  widgetPicker.hidden = false;
};

const resolveModeFromQuery = (query = "") => {
  const text = query.toLowerCase();
  if (text.includes("revenue") || text.includes("claims") || text.includes("ar")) return "revenue";
  if (text.includes("operations") || text.includes("throughput") || text.includes("staffing"))
    return "operations";
  if (text.includes("quality") || text.includes("safety") || text.includes("readmission"))
    return "quality";
  if (text.includes("population") || text.includes("care gap") || text.includes("payer"))
    return "population";
  return null;
};

const buildCustomCardFromQuery = (query = "") => {
  const text = query.toLowerCase();
  const data = dataStore || {};
  const trends = data.trends || {};
  const months = trends.months || [];
  if (text.includes("payer")) {
    const payer = data.payerMix || [];
    return {
      index: 1,
      card: {
        type: "bar",
        title: "Payer Mix",
        meta: "Current",
        labels: payer.map((p) => p.payer),
        series: payer.map((p) => p.share)
      }
    };
  }
  if (text.includes("readmission")) {
    return {
      index: 0,
      card: {
        type: "line",
        title: "Readmission Rate Trend",
        wide: true,
        labels: months,
        series: trends.readmissionRate || [],
        options: { lineColor: "#2563eb", fillColor: "#2563eb" }
      }
    };
  }
  if (text.includes("los")) {
    return {
      index: 0,
      card: {
        type: "line",
        title: "Average LOS Trend",
        wide: true,
        labels: months,
        series: trends.averageLosDays || [],
        options: { lineColor: "#2563eb", fillColor: "#2563eb" }
      }
    };
  }
  if (text.includes("revenue cycle") || text.includes("claims")) {
    const rev = data.revenueCycle || {};
    return {
      index: 2,
      card: {
        type: "bar",
        title: "Revenue Cycle KPIs",
        meta: "Weekly",
        labels: ["Claims Clean", "Days in AR", "First Pass", "Denial Rate"],
        series: [rev.claimsCleanRate ?? 0, rev.daysInAr ?? 0, rev.firstPassYield ?? 0, rev.denialRate ?? 0],
        options: {
          valueFormatter: (value, idx) => (idx === 1 ? `${value}` : `${value}%`)
        }
      }
    };
  }
  if (text.includes("facility") || text.includes("benchmark")) {
    const facilities = data.facilities || [];
    return {
      index: 3,
      card: {
        type: "table",
        title: "Facility Benchmarking",
        meta: "Current",
        wide: true,
        columns: ["Facility", "Capacity", "Quality Score", "Margin"],
        rows: facilities.map((f) => [
          f.name,
          `${f.capacity}%`,
          f.qualityScore,
          `${f.margin > 0 ? "+" : ""}${f.margin}%`
        ])
      }
    };
  }
  if (text.includes("care gap")) {
    const careGaps = data.careGaps || [];
    return {
      index: 2,
      card: {
        type: "list",
        title: "Care Gaps",
        meta: "Members",
        items: careGaps.map((g) => ({ label: g.gap, value: g.members }))
      }
    };
  }
  if (text.includes("service line")) {
    const serviceLines = data.serviceLines || [];
    const total = serviceLines.reduce((sum, s) => sum + (s.discharges || 0), 0);
    const segments = serviceLines.slice(0, 3).map((s) => ({
      label: s.service,
      value: Math.round(((s.discharges || 0) / (total || 1)) * 100)
    }));
    return {
      index: 1,
      card: {
        type: "donut",
        title: "Service Line Mix",
        meta: "30 days",
        segments,
        totalLabel: total.toLocaleString(),
        list: buildDonutList(segments)
      }
    };
  }
  return null;
};

const applyCustomRequest = (query) => {
  if (!query) return;
  const modeMatch = resolveModeFromQuery(query);
  if (modeMatch) {
    setActiveModeButton(modeMatch);
    renderDashboard(modeMatch);
    return;
  }

  const base = currentDashboardConfig || buildExecutiveConfig(dataStore);
  const custom = buildCustomCardFromQuery(query);
  if (custom && base.cards[custom.index]) {
    base.cards[custom.index] = custom.card;
    currentDashboardConfig = base;
  }
  renderCards(base.cards);
  revealDashboardBlocks();
  currentDashboardMode = "custom";
};

const clearReportTimers = () => {
  reportTimers.forEach((timer) => clearTimeout(timer));
  reportTimers = [];
};

const closeReportOverlay = () => {
  if (!reportOverlay) return;
  reportOverlay.hidden = true;
  clearReportTimers();
};

const openReportOverlay = (title = "Report") => {
  if (!reportOverlay) return;
  reportOverlay.hidden = false;
  if (reportOverlayTitle) reportOverlayTitle.textContent = title;
  if (reportAiMessages) reportAiMessages.innerHTML = "";
  if (reportAiStatus) reportAiStatus.textContent = "Thinking…";

  const steps = [
    {
      key: "s1",
      message:
        "This frames the core problem: the gap between health potential and daily behavior."
    },
    {
      key: "s2",
      message:
        "The report stresses that behavior change needs both motivation and tools, not just awareness campaigns."
    },
    {
      key: "s3",
      message:
        "Rising chronic disease costs make prevention and lifestyle interventions higher-leverage."
    },
    {
      key: "s4",
      message:
        "Accountability and transparency are positioned as prerequisites for system-level trust."
    },
    {
      key: "s5",
      message:
        "Aligning incentives with consumer behavior is highlighted as the path to sustained outcomes."
    }
  ];

  reportTimers.push(
    setTimeout(() => {
      if (reportAiStatus) reportAiStatus.textContent = "Reviewing…";
    }, 600)
  );

  steps.forEach((step, idx) => {
    reportTimers.push(
      setTimeout(() => {
        const target = document.querySelector(`[data-report-sentence="${step.key}"]`);
        document.querySelectorAll(".report-sentence").forEach((el) => el.classList.remove("highlight"));
        if (target) target.classList.add("highlight");
        if (reportAiMessages) {
          const msg = document.createElement("div");
          msg.className = "report-ai-message";
          msg.textContent = step.message;
          reportAiMessages.appendChild(msg);
          reportAiMessages.scrollTop = reportAiMessages.scrollHeight;
        }
        if (idx === steps.length - 1 && reportAiStatus) {
          reportAiStatus.textContent = "Summary ready";
        }
      }, 1400 + idx * 1400)
    );
  });
};

const updateReportGeneratorSummary = () => {
  if (reportGeneratorSelected) {
    reportGeneratorSelected.textContent = selectedReportType
      ? `Selected: ${selectedReportType}`
      : "Select a report type to continue.";
  }

  if (reportGeneratorChips) {
    reportGeneratorChips.innerHTML = "";
    const dataPacks = Array.from(selectedReportData);
    if (dataPacks.length === 0) {
      const empty = document.createElement("span");
      empty.className = "report-generator-chip muted";
      empty.textContent = "No data packs selected";
      reportGeneratorChips.appendChild(empty);
    } else {
      dataPacks.forEach((pack) => {
        const chip = document.createElement("span");
        chip.className = "report-generator-chip";
        chip.textContent = pack;
        reportGeneratorChips.appendChild(chip);
      });
    }
  }

  if (reportGeneratorSubmit) {
    reportGeneratorSubmit.disabled = !selectedReportType;
  }
};

const resetReportGenerator = () => {
  selectedReportType = null;
  selectedReportData = new Set();
  document.querySelectorAll("[data-report-type], [data-report-data]").forEach((card) => {
    card.classList.remove("selected");
  });
  updateReportGeneratorSummary();
};

const openReportGenerator = () => {
  if (!reportGenerator) return;
  reportGenerator.hidden = false;
  resetReportGenerator();
};

const closeReportGenerator = () => {
  if (!reportGenerator) return;
  reportGenerator.hidden = true;
};

const addRecentReport = (title) => {
  const reportsList = document.querySelector(".reports-list");
  if (!reportsList) return;

  const now = new Date();
  const dateLabel = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(now);

  const entry = document.createElement("div");
  entry.className = "reports-file";
  entry.innerHTML = `
    <span class="reports-file-icon pdf" aria-hidden="true">PDF</span>
    <div class="reports-file-content">
      <div class="reports-file-name">${title}</div>
      <div class="reports-file-meta">PDF · ${dateLabel} · 1.6 MB</div>
    </div>
    <div class="reports-file-actions">
      <button class="reports-file-more" type="button" aria-label="More options">⋯</button>
    </div>
  `;

  entry.addEventListener("click", () => openReportOverlay(title));

  const anchor = reportsList.querySelector(".reports-file");
  if (anchor) {
    reportsList.insertBefore(entry, anchor);
  } else {
    reportsList.appendChild(entry);
  }

  const countEl = document.querySelector(".dock-count");
  if (countEl) {
    const total = document.querySelectorAll(".reports-file").length;
    countEl.textContent = String(total);
    countEl.setAttribute("aria-label", `${total} reports`);
  }
};

const setActiveModeButton = (modeKey) => {
  modeButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.dashboardMode === modeKey);
  });
};

// ─── Chat Memory ─────────────────────────────────────────────────────────────
const CHATS_STORAGE_KEY = "pulsesight_chats";
let chatSessions = [];
let activeChatId = null;
let chatSearchQuery = "";
const chatListEl = document.getElementById("chat-list");
const chatNewBtn = document.getElementById("chat-new-btn");
const chatSearchEl = document.getElementById("chat-search");

const loadChatSessions = () => {
  try {
    const raw = localStorage.getItem(CHATS_STORAGE_KEY);
    chatSessions = raw ? JSON.parse(raw) : [];
  } catch { chatSessions = []; }
};

const saveChatSessions = () => {
  try { localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(chatSessions)); } catch {}
};

const createChatSession = () => {
  const id = `chat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
  const session = { id, title: "New Chat", messages: [], createdAt: Date.now(), updatedAt: Date.now() };
  chatSessions.unshift(session);
  activeChatId = id;
  saveChatSessions();
  renderChatSidebar();
  return session;
};

const ensureActiveSession = () => {
  if (!activeChatId || !chatSessions.find((s) => s.id === activeChatId)) createChatSession();
};

const addMessageToActiveSession = (text, role) => {
  const session = chatSessions.find((s) => s.id === activeChatId);
  if (!session) return;
  session.messages.push({ role, text, timestamp: Date.now() });
  session.updatedAt = Date.now();
  if (role === "user" && session.title === "New Chat")
    session.title = text.length > 48 ? text.slice(0, 48) + "…" : text;
  saveChatSessions();
  renderChatSidebar();
};

const switchToSession = (id) => {
  activeChatId = id;
  const session = chatSessions.find((s) => s.id === id);
  if (!session) return;
  aiBody.innerHTML = "";
  pendingClarification = null;
  pendingAgentClarification = null;
  removeAgentClarifyStrip();
  session.messages.forEach((msg) => {
    const el = document.createElement("div");
    el.className = `message ${msg.role}`;
    el.textContent = msg.text;
    aiBody.appendChild(el);
  });
  aiBody.scrollTop = aiBody.scrollHeight;
  setMode(session.messages.length ? "chat" : "home");
  renderChatSidebar();
};

const deleteSession = (id) => {
  chatSessions = chatSessions.filter((s) => s.id !== id);
  saveChatSessions();
  if (activeChatId === id) {
    activeChatId = null;
    aiBody.innerHTML = "";
    pendingClarification = null;
    pendingAgentClarification = null;
    removeAgentClarifyStrip();
    chatSessions.length ? switchToSession(chatSessions[0].id) : setMode("home");
  }
  renderChatSidebar();
};

const groupSessionsByDate = (sessions = chatSessions) => {
  const startOfToday = new Date(); startOfToday.setHours(0, 0, 0, 0);
  const startOfYesterday = new Date(startOfToday - 86400000);
  const groups = [{ label: "Today", items: [] }, { label: "Yesterday", items: [] }, { label: "Older", items: [] }];
  sessions.forEach((s) => {
    if (s.updatedAt >= startOfToday.getTime()) groups[0].items.push(s);
    else if (s.updatedAt >= startOfYesterday.getTime()) groups[1].items.push(s);
    else groups[2].items.push(s);
  });
  return groups.filter((g) => g.items.length > 0);
};

const renderChatSidebar = () => {
  if (!chatListEl) return;
  chatListEl.innerHTML = "";
  const query = chatSearchQuery.trim().toLowerCase();
  const filtered = query
    ? chatSessions.filter((s) => s.title.toLowerCase().includes(query))
    : chatSessions;
  const groups = groupSessionsByDate(filtered);
  if (!groups.length) {
    const empty = document.createElement("p");
    empty.className = "chat-list-empty";
    empty.textContent = query ? "No matching chats" : "No chats yet";
    chatListEl.appendChild(empty);
    return;
  }
  groups.forEach(({ label, items }) => {
    const groupEl = document.createElement("div");
    groupEl.className = "chat-group";
    const labelEl = document.createElement("div");
    labelEl.className = "chat-group-label";
    labelEl.textContent = label;
    groupEl.appendChild(labelEl);
    items.forEach((session) => {
      const item = document.createElement("button");
      item.className = "chat-item" + (session.id === activeChatId ? " active" : "");
      item.type = "button";
      const titleEl = document.createElement("span");
      titleEl.className = "chat-item-title";
      titleEl.textContent = session.title;
      const deleteBtn = document.createElement("button");
      deleteBtn.className = "chat-item-delete";
      deleteBtn.type = "button";
      deleteBtn.setAttribute("aria-label", "Delete chat");
      deleteBtn.innerHTML = `<svg data-lucide="trash-2" width="13" height="13"></svg>`;
      deleteBtn.addEventListener("click", (e) => { e.stopPropagation(); deleteSession(session.id); });
      item.appendChild(titleEl);
      item.appendChild(deleteBtn);
      item.addEventListener("click", () => switchToSession(session.id));
      groupEl.appendChild(item);
    });
    chatListEl.appendChild(groupEl);
  });
  if (typeof lucide !== "undefined") lucide.createIcons();
};

loadChatSessions();
renderChatSidebar();

chatSearchEl?.addEventListener("input", (e) => {
  chatSearchQuery = e.target.value;
  renderChatSidebar();
});

chatNewBtn?.addEventListener("click", () => {
  activeChatId = null;
  aiBody.innerHTML = "";
  pendingClarification = null;
  pendingAgentClarification = null;
  removeAgentClarifyStrip();
  if (chatSearchEl) { chatSearchEl.value = ""; chatSearchQuery = ""; }
  setMode("home");
  renderChatSidebar();
});
// ─── End Chat Memory ──────────────────────────────────────────────────────────

const addMessage = (text, role) => {
  if (visualsOnly) return;
  const message = document.createElement("div");
  message.className = `message ${role}`;
  message.textContent = text;
  aiBody.appendChild(message);
  aiBody.scrollTop = aiBody.scrollHeight;
  addMessageToActiveSession(text, role);
};

const buildSuggestions = (message = "") => {
  const text = message.toLowerCase();
  const fallback = [
    "Show key drivers behind this change",
    "Compare to the previous quarter",
    "Highlight any outliers or risks"
  ];

  if (text.includes("revenue") || text.includes("margin")) {
    return [
      "Break revenue down by facility",
      "Compare net revenue vs operating margin",
      "Show month-over-month change"
    ];
  }
  if (text.includes("payer") || text.includes("mix")) {
    return [
      "Show payer mix by facility",
      "Highlight Medicaid share changes",
      "Compare payer mix to last quarter"
    ];
  }
  if (text.includes("readmission") || text.includes("quality") || text.includes("safety")) {
    return [
      "Compare readmissions by facility",
      "Overlay LOS vs readmission trend",
      "List top quality risks this month"
    ];
  }
  if (text.includes("operations") || text.includes("throughput") || text.includes("staffing")) {
    return [
      "Show ED wait vs staffing variance",
      "Compare bed turnover by facility",
      "Highlight operational bottlenecks"
    ];
  }
  if (text.includes("care gap") || text.includes("population")) {
    return [
      "Break care gaps by segment",
      "Show top 3 gaps trending up",
      "Compare care gaps to last month"
    ];
  }
  if (text.includes("facility") || text.includes("benchmark")) {
    return [
      "Rank facilities by margin",
      "Add quality score trend by site",
      "Flag sites below target thresholds"
    ];
  }
  return fallback;
};

const renderSuggestions = (suggestions = []) => {
  if (visualsOnly || !aiBody) return;
  const wrapper = document.createElement("div");
  wrapper.className = "message ai suggestion-block";
  wrapper.innerHTML = `
    <div class="suggestion-text">Want to develop this further?</div>
    <div class="suggestion-pills">
      ${suggestions
        .slice(0, 3)
        .map(
          (suggestion) =>
            `<button class="suggestion-pill" type="button" data-suggestion="${suggestion.replace(
              /"/g,
              "&quot;"
            )}">${suggestion}</button>`
        )
        .join("")}
    </div>
  `;
  aiBody.appendChild(wrapper);
  aiBody.scrollTop = aiBody.scrollHeight;
};

const setMode = (mode) => {
  const isChat = mode === "chat";
  const isHome = mode === "home";
  const isChatKit = mode === "chatkit";
  aiPanel.dataset.mode = mode;
  aiChat.hidden = !isChat;
  aiHome.hidden = !isHome;
  if (aiChatKit) aiChatKit.hidden = !isChatKit;
  if (isChat) setTimeout(() => aiChatMessage.focus(), 0);
  if (isHome) setTimeout(() => aiMessage.focus(), 0);
};

const togglePanel = (open) => {
  aiPanel.classList.toggle("open", open);
  if (open) {
    const hasHistory = aiBody.children.length > 0;
    setMode(hasHistory ? "chat" : "home");
    initChatKit();
  }
};

aiFab?.addEventListener("click", () => togglePanel(true));
aiClose?.addEventListener("click", () => togglePanel(false));

/* ─── Voice input (Web Speech API) ──────────────────────────────────────── */
(function initVoiceInput() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return; // browser doesn't support it — button stays inert

  const recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = "en-US";

  document.querySelectorAll('[aria-label="Voice input"]').forEach((btn) => {
    const textarea = btn.closest("form")?.querySelector("textarea, input[type=text]");
    if (!textarea) return;

    let recording = false;

    btn.addEventListener("click", () => {
      if (recording) {
        recognition.stop();
        return;
      }
      recognition.start();
    });

    recognition.addEventListener("start", () => {
      recording = true;
      btn.classList.add("recording");
      btn.setAttribute("aria-label", "Stop recording");
    });

    recognition.addEventListener("result", (e) => {
      const transcript = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join(" ")
        .trim();
      textarea.value = (textarea.value + (textarea.value ? " " : "") + transcript).trim();
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      textarea.focus();
    });

    recognition.addEventListener("end", () => {
      recording = false;
      btn.classList.remove("recording");
      btn.setAttribute("aria-label", "Voice input");
    });

    recognition.addEventListener("error", () => {
      recording = false;
      btn.classList.remove("recording");
      btn.setAttribute("aria-label", "Voice input");
    });
  });
})();

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") togglePanel(false);
});

if (window.lucide && window.lucide.createIcons) {
  window.lucide.createIcons();
} else {
  window.addEventListener("load", () => {
    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
    }
  });
}

const dockPopovers = [
  { toggle: notifyToggle, popover: notifyPopover },
  { toggle: alertsToggle, popover: alertsPopover },
  { toggle: reportsToggle, popover: reportsPopover },
];

const closeAllDockPopovers = () => {
  dockPopovers.forEach(({ toggle, popover }) => {
    if (!popover) return;
    popover.hidden = true;
    toggle?.setAttribute("aria-expanded", "false");
  });
};

dockPopovers.forEach(({ toggle, popover }) => {
  if (!toggle || !popover) return;

  toggle.addEventListener("click", (event) => {
    event.stopPropagation();
    const willOpen = popover.hidden;
    closeAllDockPopovers();
    if (willOpen) {
      popover.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
    }
  });

  document.addEventListener("click", (event) => {
    if (!popover.hidden && !popover.contains(event.target) && event.target !== toggle) {
      popover.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeAllDockPopovers();
  });
});

const closeReportsBtn = reportsPopover?.querySelector(".reports-close");
closeReportsBtn?.addEventListener("click", () => closeAllDockPopovers());

const closeNotifyBtn = notifyPopover?.querySelector(".notify-close");
closeNotifyBtn?.addEventListener("click", () => closeAllDockPopovers());

const closeAlertsBtn = alertsPopover?.querySelector(".alerts-close");
closeAlertsBtn?.addEventListener("click", () => closeAllDockPopovers());

if (reportGeneratorOpen) {
  reportGeneratorOpen.addEventListener("click", () => {
    if (reportsPopover && reportsToggle) {
      reportsPopover.hidden = true;
      reportsToggle.setAttribute("aria-expanded", "false");
    }
    openReportGenerator();
  });
}

document.querySelectorAll("[data-report-generator-close]").forEach((btn) => {
  btn.addEventListener("click", closeReportGenerator);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && reportGenerator && !reportGenerator.hidden) {
    closeReportGenerator();
  }
});

const reportTypeCards = document.querySelectorAll("[data-report-type]");
const reportDataCards = document.querySelectorAll("[data-report-data]");

reportTypeCards.forEach((card) => {
  card.addEventListener("click", () => {
    const next = card.dataset.reportType || null;
    reportTypeCards.forEach((el) => el.classList.remove("selected"));
    card.classList.add("selected");
    selectedReportType = next;
    updateReportGeneratorSummary();
  });
});

reportDataCards.forEach((card) => {
  card.addEventListener("click", () => {
    const key = card.dataset.reportData || "";
    if (!key) return;
    if (selectedReportData.has(key)) {
      selectedReportData.delete(key);
      card.classList.remove("selected");
    } else {
      selectedReportData.add(key);
      card.classList.add("selected");
    }
    updateReportGeneratorSummary();
  });
});

reportGeneratorSubmit?.addEventListener("click", () => {
  if (!selectedReportType) return;
  const dataPacks = Array.from(selectedReportData);
  const params = new URLSearchParams();
  params.set("type", selectedReportType);
  if (dataPacks.length) params.set("data", dataPacks.join(","));
  const url = `report.html?${params.toString()}`;
  closeReportGenerator();
  addRecentReport(selectedReportType);
  window.open(url, "_blank", "noopener");
});

setupSuggestions(aiMessage, aiSuggestHome);
setupSuggestions(aiChatMessage, aiSuggestChat);

/* ─── AI Mode Pill Dropdown (Ask / Agent) ──────────────────────────────── */
let aiRequestMode = "agent"; // "ask" or "agent"

const syncModePills = () => {
  document.querySelectorAll(".ai-mode-pill-label").forEach((el) => {
    el.textContent = aiRequestMode === "agent" ? "Agent" : "Ask";
  });
  document.querySelectorAll(".ai-mode-option").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.aiMode === aiRequestMode);
  });
};

document.querySelectorAll(".ai-mode-pill").forEach((pill) => {
  const trigger = pill.querySelector(".ai-mode-pill-btn");
  const dropdown = pill.querySelector(".ai-mode-dropdown");
  if (!trigger || !dropdown) return;

  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = !dropdown.hidden;
    document.querySelectorAll(".ai-mode-dropdown").forEach((d) => d.hidden = true);
    dropdown.hidden = isOpen;
  });

  dropdown.addEventListener("click", (e) => {
    const opt = e.target.closest(".ai-mode-option");
    if (!opt) return;
    aiRequestMode = opt.dataset.aiMode;
    syncModePills();
    dropdown.hidden = true;
  });
});

document.addEventListener("click", () => {
  document.querySelectorAll(".ai-mode-dropdown").forEach((d) => d.hidden = true);
});

// Ensure a predictable initial state.
syncModePills();
setMode("home");
window.addEventListener("resize", () => echartsInstances.forEach(c => c.resize()));

loadData().then(() => {
  updateNotifyPanel();
  renderSmartAlerts(generateSmartAlerts(dataStore));
  renderDashboard("executive");
  renderPeriodPills();
  buildSuggestionIndex(dataStore);
});

const syncSelects = () => {
  if (preferences.vizType === "kpi") preferences.vizType = "table";
  if (dataSelect) dataSelect.value = preferences.dataKey;
  if (chatDataSelect) chatDataSelect.value = preferences.dataKey;
  if (vizSelect) vizSelect.value = preferences.vizType;
  if (chatVizSelect) chatVizSelect.value = preferences.vizType;
};

const revealDashboardBlocks = () => {
  const blocks = document.querySelectorAll(
    ".content .topbar, .content .section-header, .content .kpi, .content .card"
  );
  blocks.forEach((el, idx) => {
    el.classList.add("fade-in");
    el.style.animationDelay = `${idx * 60}ms`;
  });
};

/* ─── Agent Mode: Dashboard loading state (dim in-place) ───────────────── */
let agentRequestId = 0;
const contentEl = document.querySelector(".content");

const dimDashboard = () => {
  contentEl?.classList.add("dashboard-loading");
};

const undimDashboard = () => {
  contentEl?.classList.remove("dashboard-loading");
};

/* ─── Agent Mode: Build composite carousel from card configs ───────────── */
const buildAgentComposite = (cards, title) => {
  // Convert card configs into composite carousel widget objects
  const compositeWidgets = cards.map(card => ({
    label: card.title || "Chart",
    type: "html",
    render: () => {
      if (card.type === "line") return buildLineSvg(card.labels || [], card.series || [], card.options || {});
      if (card.type === "bar") return buildBarChart(card.labels || [], card.series || [], card.options || {});
      if (card.type === "donut") {
        const list = buildDonutListMarkup(card.list || []);
        return `<div class="donut-layout">${buildDonut(card.segments || [], card.totalLabel || "", card.centerLabel || "")}${list}</div>`;
      }
      if (card.type === "table") return buildTable(card.columns || [], card.rows || []);
      if (card.type === "treemap") return buildTreemap(card.tiles || [], card.options || {});
      if (card.type === "scatter") return buildScatterPlot(card.points || [], card.options || {});
      if (card.type === "list") return buildList(card.items || []);
      return `<p>${card.title || ""}</p>`;
    }
  }));
  return {
    type: "composite",
    title: title || "Analysis",
    wide: true,
    widgets: compositeWidgets
  };
};

/* ─── Home Button (return from Agent mode) ────────────────────────────── */
const showHomeButton = (visible) => {
  let btn = document.getElementById("home-btn");
  if (visible) {
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "home-btn";
      btn.className = "home-btn";
      btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg> Executive Dashboard`;
      btn.addEventListener("click", goHome);
      dashboardKpis.parentElement.insertBefore(btn, dashboardKpis);
    }
    btn.style.display = "";
  } else if (btn) {
    btn.style.display = "none";
  }
};

const goHome = () => {
  showHomeButton(false);
  disposeAllEcharts();
  const filteredData = sliceDataByPeriod(dataStore || {}, preferences.period);
  const config = buildExecutiveConfig(filteredData);
  currentDashboardConfig = config;
  currentDashboardMode = "executive";
  renderKpis(config.kpis);
  renderCards(config.cards);
  revealDashboardBlocks();
};

/* ─── Composite Builders Map (for AI-routed composite rendering) ───────── */
const compositeBuilders = {
  revenue_leakage:   { title: "Revenue Leakage & Bad Debt Risk",  builder: buildRevenueLeakageWidgets },
  home_dialysis:     { title: "Home Dialysis Program",            builder: buildHomeDialysisWidgets },
  dialysis_quality:  { title: "Dialysis Quality & Operations",    builder: buildQualityOpsWidgets },
  ranked_outlier:    { title: "Ranked Outlier Table",             builder: null },
  population_health: { title: "Population Health & Cohorts",      builder: buildPopulationHealthWidgets },
  revenue_cycle:     { title: "Revenue Cycle",                    builder: buildRevenueCycleWidgets },
  facility:          { title: "Facility Performance",             builder: buildFacilityWidgets },
  service_line:      { title: "Service Line Analysis",            builder: buildServiceLineWidgets }
};

/* ─── Composite Card Builder (hero or supporting) ─────────────────────── */
const buildCompositeCard = (compositeId, wide = true) => {
  const filteredData = sliceDataByPeriod(dataStore, preferences.period);
  if (compositeId === "ranked_outlier") {
    const card = buildRankedOutlierTable(filteredData);
    card.wide = wide;
    return card;
  }
  const entry = compositeBuilders[compositeId];
  if (!entry || !entry.builder) return null;
  return { type: "composite", title: entry.title, wide, widgets: entry.builder(filteredData) };
};

/* ─── Agent Mode: Render rebuilt dashboard ─────────────────────────────── */
const renderAgentDashboard = (payload, originalQuery) => {
  const filteredData = sliceDataByPeriod(dataStore, preferences.period);
  let config = null;

  // Strategy 0: Flatten composites — show only relevant sub-widgets as standalone cards
  // — primary composite sub-widgets filtered by AI-selected labels
  // — 1-2 supporting composites (max 2 widgets each) for context
  // — when primary is null → full executive dashboard (lazy build)
  {
    const primaryId = payload.composite_domain;
    const supportingIds = (payload.supporting_composites || []).filter(id => id !== primaryId);
    const primaryMatch = primaryId && compositeBuilders[primaryId];
    const relevantLabels = (payload.relevant_widgets || []).map(l => l.toLowerCase());

    // Helper: get sub-widgets from a composite builder
    const getSubWidgets = (compositeId) => {
      if (compositeId === "ranked_outlier") return buildRankedOutlierWidgets(filteredData);
      const entry = compositeBuilders[compositeId];
      if (!entry || !entry.builder) return [];
      return entry.builder(filteredData);
    };

    // Helper: filter widgets by relevance, fallback to all
    const filterRelevant = (widgets) => {
      if (!relevantLabels.length) return widgets;
      const matched = widgets.filter(w => relevantLabels.includes(w.label.toLowerCase()));
      return matched.length ? matched : widgets;
    };

    // Helper: convert sub-widget to standalone card
    const toSoloCard = (widget) => ({
      type: "echart-solo",
      title: widget.label,
      mount: widget.mount
    });

    let cards;
    if (primaryMatch) {
      const primaryWidgets = filterRelevant(getSubWidgets(primaryId)).map(toSoloCard);
      const supportWidgets = supportingIds.flatMap(id => {
        const all = getSubWidgets(id);
        const filtered = filterRelevant(all);
        return filtered.slice(0, 2).map(toSoloCard);
      });
      cards = [...primaryWidgets, ...supportWidgets].filter(Boolean);
      config = { kpis: [], cards };
    } else {
      // No specific composite → full executive dashboard (lazy — only built when needed)
      const base = buildExecutiveConfig(filteredData);
      cards = base.cards;
      config = { kpis: [], cards };
    }
  }

  // Strategy 3: client-side inference from query
  if (!config) {
    config = buildDashboardFromQuery(originalQuery);
  }

  if (!config) {
    config = buildExecutiveConfig(filteredData);
  }

  currentDashboardConfig = config;
  disposeAllEcharts();
  showHomeButton(true);
  renderKpis(config.kpis);
  renderCards(config.cards);
  revealDashboardBlocks();

  // Update mode label if a preset was matched
  if (payload.dashboard_mode) {
    currentDashboardMode = payload.dashboard_mode;
    setActiveModeButton(payload.dashboard_mode);
  }
};

const handleSelectChange = (event) => {
  const target = event.target;
  if (!target) return;

  if (target === dataSelect || target === chatDataSelect) {
    preferences.dataKey = target.value;
  }

  if (target === vizSelect || target === chatVizSelect) {
    preferences.vizType = target.value === "kpi" ? "table" : target.value;
  }

  syncSelects();
};

dataSelect?.addEventListener("change", handleSelectChange);
vizSelect?.addEventListener("change", handleSelectChange);
chatDataSelect?.addEventListener("change", handleSelectChange);
chatVizSelect?.addEventListener("change", handleSelectChange);
syncSelects();
revealDashboardBlocks();

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const mode = button.dataset.dashboardMode || "executive";
    if (mode === "custom") {
      openCustomBuilder();
      return;
    }
    activeCustomDashboardId = null;
    document.querySelectorAll(".custom-tab-item").forEach((el) => el.classList.remove("active"));
    setActiveModeButton(mode);
    renderDashboard(mode);
  });
});

addWidgetButton?.addEventListener("click", () => {
  openWidgetPicker();
});

document.querySelectorAll("[data-widget-close]").forEach((btn) => {
  btn.addEventListener("click", closeWidgetPicker);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && widgetPicker && !widgetPicker.hidden) {
    closeWidgetPicker();
  }
});


customBuilderApply?.addEventListener("click", applyCustomBuilder);

document.querySelectorAll("[data-custom-close]").forEach((btn) => {
  btn.addEventListener("click", closeCustomBuilder);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && customBuilder && !customBuilder.hidden) {
    closeCustomBuilder();
  }
});

customBuilderDelete?.addEventListener("click", () => {
  if (editingCustomId) {
    deleteCustomDashboard(editingCustomId);
    closeCustomBuilder();
  }
});

document.querySelectorAll(".reports-file").forEach((item) => {
  item.addEventListener("click", () => {
    const title = item.querySelector(".reports-file-name")?.textContent?.trim() || "Report";
    openReportOverlay(title);
  });
});

document.querySelectorAll("[data-report-close]").forEach((btn) => {
  btn.addEventListener("click", closeReportOverlay);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && reportOverlay && !reportOverlay.hidden) {
    closeReportOverlay();
  }
});

const getChatKitUserId = () => {
  const key = "chatkit_user_id";
  const existing = localStorage.getItem(key);
  if (existing) return existing;
  const next =
    (typeof crypto !== "undefined" && crypto.randomUUID && crypto.randomUUID()) ||
    `user-${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem(key, next);
  return next;
};

const initChatKit = async () => {
  if (!chatkitRoot || chatkitInitAttempted) return;
  chatkitInitAttempted = true;

  try {
    const configRes = await fetch("/api/chatkit/config");
    const config = await configRes.json();
    chatkitEnabled = Boolean(config.enabled);

    if (!chatkitEnabled) {
      if (chatkitFallback) chatkitFallback.hidden = false;
      return;
    }

    if (chatkitFallback) chatkitFallback.hidden = true;

    const user = getChatKitUserId();

    const tryInit = () => {
      if (!chatkitRoot.setOptions) return false;
      chatkitRoot.setOptions({
        api: {
          async getClientSecret() {
            const response = await fetch("/api/chatkit/session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ user })
            });
            const payload = await response.json();
            if (payload.error) {
              throw new Error(payload.error);
            }
            return payload.client_secret;
          }
        }
      });
      chatkitInitialized = true;
      setMode("chatkit");
      return true;
    };

    if (!tryInit()) {
      const interval = setInterval(() => {
        if (tryInit()) clearInterval(interval);
      }, 200);
      setTimeout(() => clearInterval(interval), 6000);
    }
  } catch (error) {
    console.warn("ChatKit init failed:", error);
    if (chatkitFallback) chatkitFallback.hidden = false;
  }
};

/* ─── Backward-compat: legacy {type,data} → {kind,...} block adapter ──── */
const legacyWidgetToBlock = (w) => {
  if (!w) return null;
  if (w.kind) return w; // Already new format
  const d = w.data || {};
  const map = { line: "line_chart", bar: "bar_chart", donut: "donut_chart",
    table: "table", note: "note", scatter: "scatter_chart", treemap: "treemap_chart", list: "list", kpi: "table" };
  const kind = map[w.type] || "bar_chart";
  if (w.type === "kpi") {
    return { kind: "table", title: w.title || "Summary", columns: ["Metric", "Value"], rows: [[w.title || "Value", d.value ?? ""]] };
  }
  return { kind, title: w.title, ...d };
};

/* ─── Agent Mode: Map AI block → dashboard card format ────────────────── */
const mapAiWidgetToCard = (widget) => {
  if (!widget || !widget.kind) return null;
  switch (widget.kind) {
    case "line_chart":
      return {
        type: "line",
        title: widget.title || "Trend",
        labels: widget.labels || [],
        series: widget.series || [],
        wide: true,
        options: { lineColor: "#2563eb", fillColor: "#2563eb" }
      };
    case "bar_chart":
      return {
        type: "bar",
        title: widget.title || "Chart",
        labels: widget.labels || [],
        series: widget.series || []
      };
    case "table":
      return {
        type: "table",
        title: widget.title || "Table",
        columns: widget.columns || [],
        rows: widget.rows || []
      };
    case "note":
      return {
        type: "list",
        title: widget.title || "Notes",
        items: (widget.notes || []).map((n) => ({ label: n, value: "" }))
      };
    case "donut_chart": {
      const segs = (widget.segments || []).map(s => ({ label: s.label, value: s.value }));
      const total = segs.reduce((sum, s) => sum + (s.value || 0), 0);
      return {
        type: "donut",
        title: widget.title || "Distribution",
        segments: segs,
        totalLabel: total.toLocaleString(),
        centerLabel: "",
        list: segs.map(s => ({ label: s.label, value: `${s.value}%` }))
      };
    }
    case "list":
      return {
        type: "list",
        title: widget.title || "List",
        items: (widget.items || []).map(it => ({ label: it.label || "", value: it.value || "" }))
      };
    case "scatter_chart":
      return {
        type: "scatter",
        title: widget.title || "Scatter",
        points: (widget.points || []).map(p => ({ x: p.x, y: p.y, label: p.label || "" })),
        options: { xLabel: widget.xLabel || "", yLabel: widget.yLabel || "" }
      };
    case "treemap_chart":
      return {
        type: "treemap",
        title: widget.title || "Treemap",
        tiles: (widget.segments || []).map(s => ({ label: s.label, value: s.value, color: s.color || null }))
      };
    default:
      return {
        type: "bar",
        title: widget.title || "Chart",
        labels: widget.labels || [],
        series: widget.series || []
      };
  }
};

const buildWidgetCard = (widget) => {
  const card = document.createElement("div");
  card.className = "card ai-widget-card";
  widget = legacyWidgetToBlock(widget) || widget;
  const showInsightsFlag = showInsights;

  const headerHtml = (title, downloadable = false) => `
    <div class="card-header">
      <h3>${title}</h3>
      ${downloadable ? `<button class="ai-download" type="button">Download</button>` : ""}
    </div>
  `;

  const formatCompact = (value) => {
    if (value === null || value === undefined || Number.isNaN(value)) return "";
    const abs = Math.abs(value);
    if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
    if (abs >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
    if (abs >= 100) return `${value.toFixed(0)}`;
    if (abs >= 10) return `${value.toFixed(1)}`;
    return `${value.toFixed(2)}`;
  };

  const formatPercent = (value) => {
    if (!Number.isFinite(value)) return "";
    const rounded = Math.abs(value) >= 10 ? value.toFixed(0) : value.toFixed(1);
    return `${rounded}%`;
  };

  const buildLineInsights = (labels, series) => {
    if (!series.length) return { context: "", summary: "" };
    const first = series[0];
    const last = series[series.length - 1];
    const change = last - first;
    const pct = first !== 0 ? (change / first) * 100 : null;
    const maxVal = Math.max(...series);
    const minVal = Math.min(...series);
    const maxIdx = series.indexOf(maxVal);
    const minIdx = series.indexOf(minVal);
    const firstLabel = labels[0] || "start";
    const lastLabel = labels[labels.length - 1] || "end";
    const maxLabel = labels[maxIdx] || `P${maxIdx + 1}`;
    const minLabel = labels[minIdx] || `P${minIdx + 1}`;

    const pctStr = pct !== null ? ` ${Math.abs(Math.round(pct))}%` : "";
    let context;
    if (Math.abs(change) < 0.01) {
      context = `Stayed flat from ${firstLabel} to ${lastLabel}.`;
    } else if (change > 0) {
      context = `Up${pctStr} from ${firstLabel} to ${lastLabel} — peaked in ${maxLabel}.`;
    } else {
      context = `Down${pctStr} from ${firstLabel} to ${lastLabel} — lowest in ${minLabel}.`;
    }

    return { context, summary: "" };
  };

  const buildBarInsights = (labels, series) => {
    if (!series.length) return { context: "", summary: "" };
    const maxVal = Math.max(...series);
    const maxIdx = series.indexOf(maxVal);
    const total = series.reduce((sum, val) => sum + (Number(val) || 0), 0);
    const topLabel = labels[maxIdx] || `P${maxIdx + 1}`;
    const share = total > 0 ? (maxVal / total) * 100 : null;
    const shareStr = share !== null ? `, making up ${Math.round(share)}% of the total` : "";
    const context = `${topLabel} leads${shareStr}.`;
    return { context, summary: "" };
  };

  const insightFromServer = (w) => {
    if (!showInsightsFlag || !w.insight) return "";
    return `<div class="ai-insight"><p class="ai-context">${w.insight}</p></div>`;
  };

  if (widget.kind === "kpi") {
    const trendStr = String(widget.trend ?? "");
    const trendDir =
      widget.trendDirection === "down" || trendStr.startsWith("-") ? "down" : "up";
    card.innerHTML = `
      ${headerHtml(widget.title)}
      <strong class="ai-kpi-value">${widget.value ?? ""}</strong>
      <p class="trend ${trendDir}">${trendStr}</p>
      ${insightFromServer(widget)}
    `;
  }

  if (widget.kind === "note") {
    const notes = (widget.notes || []).map((note) => `<li>${note}</li>`).join("");
    card.innerHTML = `
      ${headerHtml(widget.title)}
      <ul class="list">${notes}</ul>
      ${insightFromServer(widget)}
    `;
  }

  if (widget.kind === "bar_chart") {
    const labels = widget.labels || [];
    const series = widget.series || [];
    const bars = labels
      .map((label, idx) => {
        const value = series[idx] ?? 0;
        return `
          <div class="bar" style="--value: ${Math.min(value, 100)}%">
            <span>${label}</span>
            <strong>${value}</strong>
          </div>
        `;
      })
      .join("");

    const insightText = widget.insight || buildBarInsights(labels, series).context;
    const insightHtml = showInsightsFlag && insightText
      ? `<div class="ai-insight"><p class="ai-context">${insightText}</p></div>`
      : "";
    card.innerHTML = `
      ${headerHtml(widget.title, true)}
      <div class="bar-chart">${bars}</div>
      ${insightHtml}
    `;
  }

  if (widget.kind === "line_chart") {
    const labels = widget.labels || [];
    const series = (widget.series || []).map((value) => Number(value) || 0);
    const width = 640;
    const height = 220;
    const pad = { top: 16, right: 16, bottom: 40, left: 46 };
    const innerW = width - pad.left - pad.right;
    const innerH = height - pad.top - pad.bottom;
    const count = Math.max(series.length, 1);
    let min = Math.min(...series, 0);
    let max = Math.max(...series, 1);
    if (min === max) {
      min -= 1;
      max += 1;
    }
    const range = max - min;

    const scaleX = (idx) => pad.left + (idx / (count - 1 || 1)) * innerW;
    const scaleY = (val) => pad.top + innerH - ((val - min) / range) * innerH;

    const points = series.map((value, idx) => `${scaleX(idx)} ${scaleY(value)}`).join(" ");
    const areaPath =
      `M${pad.left} ${pad.top + innerH} ` +
      series.map((value, idx) => `L${scaleX(idx)} ${scaleY(value)}`).join(" ") +
      ` L${pad.left + innerW} ${pad.top + innerH} Z`;

    const yTicks = 4;
    const formatVal = (val) => {
      if (Math.abs(val) >= 1000) return `${(val / 1000).toFixed(1)}k`;
      if (Math.abs(val) >= 100) return `${val.toFixed(0)}`;
      return `${val.toFixed(1)}`;
    };
    const gridLines = Array.from({ length: yTicks + 1 })
      .map((_, idx) => {
        const y = pad.top + (innerH / yTicks) * idx;
        const value = max - (range / yTicks) * idx;
        return `
          <g class="ai-line-grid">
            <line x1="${pad.left}" y1="${y}" x2="${pad.left + innerW}" y2="${y}" />
            <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end">${formatVal(value)}</text>
          </g>
        `;
      })
      .join("");

    const xLabels = labels.length ? labels : series.map((_, idx) => `P${idx + 1}`);
    const step = Math.max(1, Math.ceil(xLabels.length / 6));
    const xTicks = xLabels
      .map((label, idx) => {
        if (idx % step !== 0 && idx !== xLabels.length - 1) return "";
        const x = scaleX(idx);
        const y = pad.top + innerH + 18;
        return `<text class="ai-line-xlabel" x="${x}" y="${y}" text-anchor="middle">${label}</text>`;
      })
      .join("");

    const insightText = widget.insight || buildLineInsights(xLabels, series).context;
    const insightHtml = showInsightsFlag && insightText
      ? `<div class="ai-insight"><p class="ai-context">${insightText}</p></div>`
      : "";
    const gradId = `ai-line-fill-${Math.random().toString(36).slice(2, 8)}`;
    card.innerHTML = `
      ${headerHtml(widget.title, true)}
      <div class="ai-line-chart">
        <svg viewBox="0 0 ${width} ${height}" aria-label="Line chart">
          <defs>
            <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.35" />
              <stop offset="100%" stop-color="var(--accent)" stop-opacity="0" />
            </linearGradient>
          </defs>
          ${gridLines}
          <path d="${areaPath}" fill="url(#${gradId})" />
          <polyline fill="none" stroke="var(--accent)" stroke-width="3" points="${points}" />
          ${series
            .map((value, idx) => `<circle class="ai-line-dot" cx="${scaleX(idx)}" cy="${scaleY(value)}" r="3" />`)
            .join("")}
          ${xTicks}
        </svg>
      </div>
      ${insightHtml}
    `;
  }

  if (widget.kind === "table") {
    const columns = widget.columns || [];
    const rows = widget.rows || [];
    const header = `<div class="row ai-table-header">${columns
      .map((col) => `<span>${col}</span>`)
      .join("")}</div>`;
    const body = rows
      .map(
        (row) => `<div class="row">${row.map((cell) => `<span>${cell}</span>`).join("")}</div>`
      )
      .join("");

    card.innerHTML = `
      ${headerHtml(widget.title)}
      <div class="ai-table">${header}${body}</div>
      ${insightFromServer(widget)}
    `;
  }

  const downloadBtn = card.querySelector(".ai-download");
  if (downloadBtn) {
    downloadBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      downloadWidgetChart(widget);
    });
  }

  return card;
};

const buildAiSummaryText = (answerText, widgets = [], options = {}) => {
  const includeAnswer = options.includeAnswer !== false;

  const isLowerBetterMetric = (t) => /readmission|wait|length of stay|delay|denial|error|complication|mortality/i.test(t);
  const isPositiveMetric = (t) => /revenue|margin|collection|satisfaction|score|admission|volume/i.test(t);

  // Returns an array of per-widget summary strings (2–3 sentences each)
  const blocks = [];

  widgets.forEach((widget) => {
    if (!widget || !widget.kind) return;
    const title = widget.title || "This metric";
    const parts = [];

    if (widget.kind === "line_chart") {
      const labels = widget.labels || [];
      const series = (widget.series || []).map((v) => Number(v) || 0);
      if (series.length < 2) return;

      const first = series[0];
      const last = series[series.length - 1];
      const change = last - first;
      const pct = first !== 0 ? (change / first) * 100 : null;
      const maxIdx = series.indexOf(Math.max(...series));
      const startLabel = labels[0] || "the start";
      const endLabel = labels[labels.length - 1] || "the end";
      const peakLabel = labels[maxIdx] || `point ${maxIdx + 1}`;
      const lowerBetter = isLowerBetterMetric(title);
      const goodMetric = isPositiveMetric(title);

      // 1. Direction + period
      if (Math.abs(change) < 0.01) {
        parts.push(`${title} remained flat from ${startLabel} to ${endLabel}.`);
      } else {
        const verb = change > 0 ? "climbed" : "declined";
        const pctStr = pct !== null ? ` around ${Math.abs(Math.round(pct))}%` : "";
        parts.push(`${title} ${verb}${pctStr} from ${startLabel} to ${endLabel}.`);
      }

      // 2. Peak or notable point
      if (maxIdx !== 0 && maxIdx !== series.length - 1) {
        parts.push(`It peaked in ${peakLabel} before shifting direction.`);
      } else if (maxIdx === series.length - 1) {
        parts.push(`The most recent reading in ${peakLabel} is the strongest in the entire period.`);
      }

      // 3. Interpretation (only when direction has clear meaning)
      if (change < 0 && lowerBetter) {
        parts.push(`For this metric, a decline is a positive sign.`);
      } else if (change > 0 && goodMetric) {
        parts.push(`Overall a healthy direction for this metric.`);
      } else if (change < 0 && goodMetric) {
        parts.push(`This downward move is worth keeping an eye on.`);
      } else if (change > 0 && lowerBetter) {
        parts.push(`Rising values here may warrant a closer look.`);
      }
    }

    if (widget.kind === "bar_chart") {
      const labels = widget.labels || [];
      const series = (widget.series || []).map((v) => Number(v) || 0);
      if (!series.length) return;

      const maxIdx = series.indexOf(Math.max(...series));
      const minIdx = series.indexOf(Math.min(...series));
      const topLabel = labels[maxIdx] || "Top category";
      const bottomLabel = labels[minIdx] || "Lowest category";
      const total = series.reduce((a, b) => a + b, 0);
      const topShare = total > 0 ? Math.round((series[maxIdx] / total) * 100) : null;
      const sorted = [...series].sort((a, b) => b - a);
      const secondIdx = series.findIndex((v, i) => v === sorted[1] && i !== maxIdx);
      const secondLabel = secondIdx >= 0 ? labels[secondIdx] : null;
      const isClose = sorted[1] > 0 && series[maxIdx] / sorted[1] < 1.15;

      // 1. Leader + share
      const shareStr = topShare !== null ? ` with about ${topShare}% of the total` : "";
      parts.push(`${topLabel} leads in ${title.toLowerCase()}${shareStr}.`);

      // 2. Competition or runner-up
      if (isClose && secondLabel) {
        parts.push(`${secondLabel} is close behind, making the top two fairly competitive.`);
      } else if (bottomLabel !== topLabel) {
        parts.push(`${bottomLabel} sits at the lower end and may be worth monitoring.`);
      }
    }

    if (widget.kind === "note") {
      (widget.notes || []).slice(0, 2).forEach((note) => { if (note) parts.push(note); });
    }

    if (parts.length) blocks.push(parts.join(" "));
  });

  if (includeAnswer && answerText) blocks.unshift(answerText.trim());
  return blocks;
};

/* ─── Animate reasoning steps in the thinking bubble ───────────────────── */
const animateReasoning = (bubble, reasoning) => {
  return new Promise((resolve) => {
    if (!Array.isArray(reasoning) || !reasoning.length) { resolve(); return; }

    bubble.className = "message ai thinking reasoning-active";
    bubble.innerHTML = "";

    const label = document.createElement("div");
    label.className = "thinking-label";
    label.textContent = "Reasoning…";
    bubble.appendChild(label);

    const stepsEl = document.createElement("div");
    stepsEl.className = "reasoning-steps";
    bubble.appendChild(stepsEl);

    let i = 0;
    const showNext = () => {
      if (i >= reasoning.length) {
        setTimeout(resolve, 400);
        return;
      }
      const step = reasoning[i];
      const row = document.createElement("div");
      row.className = "reasoning-step";
      // Support both string and {icon, text} formats
      const text = typeof step === "string" ? step : (step.text || "");
      row.textContent = text;
      stepsEl.appendChild(row);
      bubble.closest(".ai-body")?.scrollTo({ top: bubble.closest(".ai-body").scrollHeight, behavior: "smooth" });
      i++;
      setTimeout(showNext, 500);
    };
    showNext();
  });
};

const renderCombinedAiMessage = (messageEl, answerText, widgets, suggestions) => {
  if (!messageEl) return;
  messageEl.className = "message ai combined";
  messageEl.innerHTML = "";

  const textBlock = document.createElement("div");
  textBlock.className = "ai-combined-text";

  if (answerText) {
    const answer = document.createElement("p");
    answer.textContent = answerText;
    textBlock.appendChild(answer);
    addMessageToActiveSession(answerText, "ai");
  }

  const summaryBlocks = buildAiSummaryText("", widgets, { includeAnswer: false });
  summaryBlocks.forEach((block) => {
    const p = document.createElement("p");
    p.className = "ai-widget-summary";
    p.textContent = block;
    textBlock.appendChild(p);
  });

  if (textBlock.childNodes.length) {
    messageEl.appendChild(textBlock);
  }

  if (suggestions && suggestions.length) {
    const wrapper = document.createElement("div");
    wrapper.className = "suggestion-block";
    wrapper.innerHTML = `
      <div class="suggestion-text">Want to develop this further?</div>
      <div class="suggestion-pills">
        ${suggestions
          .slice(0, 2)
          .map(
            (suggestion) =>
              `<button class="suggestion-pill" type="button" data-suggestion="${suggestion.replace(
                /"/g,
                "&quot;"
              )}">${suggestion}</button>`
          )
          .join("")}
      </div>
    `;
    messageEl.appendChild(wrapper);
  }
};

const typewriterReveal = (container, onDone, speed = 18) => {
  const entries = [];
  const textNodes = [];
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) textNodes.push(walker.currentNode);

  textNodes.forEach(node => {
    const fullText = node.textContent;
    if (!fullText.trim()) return;
    const words = fullText.match(/\S+\s*/g) || [];
    if (!words.length) return;
    const wrapper = document.createElement("span");
    wrapper.style.display = "inline";
    node.parentNode.replaceChild(wrapper, node);
    words.forEach(word => entries.push({ wrapper, word }));
  });

  if (!entries.length) { onDone?.(); return; }

  let i = 0;
  const tick = () => {
    if (i >= entries.length) { onDone?.(); return; }
    const { wrapper, word } = entries[i];
    const span = document.createElement("span");
    span.className = "tw-word";
    span.textContent = word;
    wrapper.appendChild(span);
    i++;
    if (aiBody) aiBody.scrollTop = aiBody.scrollHeight;
    setTimeout(tick, speed);
  };
  tick();
};

const buildAgentBodyHtml = (bodyText) => {
  const bodyWrap = document.createElement("div");
  bodyWrap.className = "agent-answer-body";
  const escHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const boldify = (s) => escHtml(s.trim()).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  const paragraphs = bodyText.split(/\n\n+/).filter(Boolean);
  paragraphs.forEach(raw => {
    const lines = raw.trim().split("\n");
    const bulletLines = lines.filter(l => /^[-•]\s/.test(l.trim()));
    if (bulletLines.length >= 2) {
      const nonBullets = lines.filter(l => !/^[-•]\s/.test(l.trim()));
      if (nonBullets.length) {
        const p = document.createElement("p");
        p.innerHTML = boldify(nonBullets.join(" "));
        bodyWrap.appendChild(p);
      }
      const ul = document.createElement("ul");
      ul.className = "agent-answer-list";
      bulletLines.forEach(l => {
        const li = document.createElement("li");
        li.innerHTML = boldify(l.trim().replace(/^[-•]\s+/, ""));
        ul.appendChild(li);
      });
      bodyWrap.appendChild(ul);
    } else {
      const p = document.createElement("p");
      p.innerHTML = boldify(raw.trim());
      bodyWrap.appendChild(p);
    }
  });
  return bodyWrap;
};

const renderAgentRichAnswer = (messageEl, answerRich, answerText, suggestions) => {
  if (!messageEl) return;
  messageEl.className = "message ai combined";
  messageEl.innerHTML = "";

  const container = document.createElement("div");
  container.className = "agent-answer";

  // 1. Headline — instant
  if (answerRich.headline) {
    const h = document.createElement("div");
    h.className = "agent-answer-headline";
    h.textContent = answerRich.headline;
    container.appendChild(h);
  }

  // 2. Body — typewriter reveal
  const bodyText = answerText || answerRich.headline || "";
  let bodyWrap = null;
  if (bodyText) {
    bodyWrap = buildAgentBodyHtml(bodyText);
    container.appendChild(bodyWrap);
  }

  // 3. Context footer — hidden until typewriter finishes
  let ctxEl = null;
  if (answerRich.context) {
    ctxEl = document.createElement("div");
    ctxEl.className = "agent-answer-context";
    ctxEl.textContent = answerRich.context;
    ctxEl.style.opacity = "0";
    container.appendChild(ctxEl);
  }

  // 4. Suggestion pills — hidden until typewriter finishes
  let sugEl = null;
  if (suggestions && suggestions.length) {
    sugEl = document.createElement("div");
    sugEl.className = "suggestion-block";
    sugEl.style.opacity = "0";
    sugEl.innerHTML = `
      <div class="suggestion-pills">
        ${suggestions.slice(0, 2).map(s =>
          `<button class="suggestion-pill" type="button" data-suggestion="${s.replace(/"/g, "&quot;")}">${s}</button>`
        ).join("")}
      </div>
    `;
    container.appendChild(sugEl);
  }

  messageEl.appendChild(container);

  // Start typewriter on body, then fade in context + suggestions
  const revealDeferred = () => {
    if (ctxEl) { ctxEl.style.transition = "opacity 0.3s"; ctxEl.style.opacity = "1"; }
    if (sugEl) { sugEl.style.transition = "opacity 0.4s ease 0.15s"; sugEl.style.opacity = "1"; }
  };
  if (bodyWrap) {
    typewriterReveal(bodyWrap, revealDeferred);
  } else {
    revealDeferred();
  }

  // Save plain text to session history
  addMessageToActiveSession(answerText || answerRich.headline || "", "ai");

};

const renderWidgets = (widgets) => {
  if (AI_WIDGET_PLACEMENT === "chat") return;
  widgetTarget.innerHTML = "";

  if (!widgets || widgets.length === 0) {
    const empty = document.createElement("div");
    empty.className = "card placeholder";
    empty.innerHTML = "<h3>No widgets returned</h3><p>Try a different prompt.</p>";
    widgetTarget.appendChild(empty);
    return;
  }

  widgets.forEach((widget) => widgetTarget.appendChild(buildWidgetCard(widget)));
};

const renderWidgetsToChat = (widgets, answerText) => {
  if (!widgets || widgets.length === 0) return;

  if (visualsOnly) {
    aiBody.innerHTML = "";
  }

  const wrapper = document.createElement("div");
  wrapper.className = "message ai widgets";
  const grid = document.createElement("div");
  grid.className = "ai-widget-grid";
  widgets.slice(0, 2).forEach((widget) => grid.appendChild(buildWidgetCard(widget)));
  wrapper.appendChild(grid);
  aiBody.appendChild(wrapper);
  aiBody.scrollTop = aiBody.scrollHeight;
};

const buildFallbackWidget = (prefs = {}) => {
  if (!dataStore) return null;
  const dataKey = prefs.dataKey || "auto";
  const vizType = prefs.vizType || "auto";

  const months = dataStore?.trends?.months || [];
  const netRevenue = dataStore?.trends?.netRevenue || [];
  const readm = dataStore?.trends?.readmissionRate || [];
  const payer = dataStore?.payerMix || [];
  const facilities = dataStore?.facilities || [];
  const serviceLines = dataStore?.serviceLines || [];
  const quality = dataStore?.quality || [];
  const operations = dataStore?.operations || {};
  const revenueCycle = dataStore?.revenueCycle || {};
  const careGaps = dataStore?.careGaps || [];
  const kpis = dataStore?.kpis || {};

  const makeLine = (title, labels, series) => ({
    kind: "line_chart",
    title,
    labels,
    series
  });
  const makeBar = (title, labels, series) => ({
    kind: "bar_chart",
    title,
    labels,
    series
  });

  const chooseViz = (labels, series) => {
    if (vizType === "line") return makeLine("Trend", labels, series);
    if (vizType === "bar") return makeBar("Comparison", labels, series);
    return makeLine("Trend", labels, series);
  };

  if (dataKey === "trends" || dataKey === "auto") {
    if (months.length && netRevenue.length) {
      return makeLine("Net Revenue Trend", months, netRevenue);
    }
    if (months.length && readm.length) {
      return makeLine("Readmission Rate Trend", months, readm);
    }
  }

  if (dataKey === "payerMix" && payer.length) {
    return makeBar(
      "Payer Mix (%)",
      payer.map((p) => p.payer),
      payer.map((p) => p.share)
    );
  }

  if (dataKey === "facilities" && facilities.length) {
    return makeBar(
      "Facility Margins",
      facilities.map((f) => f.name),
      facilities.map((f) => f.margin)
    );
  }

  if (dataKey === "serviceLines" && serviceLines.length) {
    return makeBar(
      "Service Line Discharges",
      serviceLines.map((s) => s.service),
      serviceLines.map((s) => s.discharges)
    );
  }

  if (dataKey === "quality" && quality.length) {
    return makeBar(
      "Quality Metrics",
      quality.map((q) => q.metric),
      quality.map((q) => q.value)
    );
  }

  if (dataKey === "operations") {
    return makeBar(
      "Operations Snapshot",
      ["ED Wait", "Bed Turnover", "Staffing Var", "Overtime"],
      [
        operations.edWaitTimeMinutes ?? 0,
        operations.bedTurnoverHours ?? 0,
        Math.abs(operations.staffingVariancePct ?? 0),
        operations.overtimeHours ?? 0
      ]
    );
  }

  if (dataKey === "revenueCycle") {
    return makeBar(
      "Revenue Cycle KPIs",
      ["Clean Claims", "Days in AR", "First Pass", "Denial Rate"],
      [
        revenueCycle.claimsCleanRate ?? 0,
        revenueCycle.daysInAr ?? 0,
        revenueCycle.firstPassYield ?? 0,
        revenueCycle.denialRate ?? 0
      ]
    );
  }

  if (dataKey === "careGaps" && careGaps.length) {
    return makeBar(
      "Care Gaps (Members)",
      careGaps.map((g) => g.gap),
      careGaps.map((g) => g.members)
    );
  }

  if (dataKey === "kpis") {
    return makeBar(
      "KPI Snapshot",
      ["Operating Margin", "Avg LOS", "Readmission"],
      [kpis.operatingMargin ?? 0, kpis.averageLosDays ?? 0, kpis.readmissionRate ?? 0]
    );
  }

  if (months.length && netRevenue.length) {
    return makeLine("Net Revenue Trend", months, netRevenue);
  }
  if (payer.length) {
    return makeBar(
      "Payer Mix (%)",
      payer.map((p) => p.payer),
      payer.map((p) => p.share)
    );
  }

  return null;
};

const sendMessage = async (message) => {
  ensureActiveSession();
  try {
    const isFirstChatMessage = !aiBody?.querySelector(".message.user");
    addMessage(message, "user");

    if (!dataStore) {
      await loadData();
    }

    if (pendingClarification) {
      const normalized = message.trim().toLowerCase();
      const skipValue = normalized === "skip" || normalized === "none" || normalized === "n/a";
      const step = pendingClarification.steps[pendingClarification.stepIndex];
      if (step) {
        pendingClarification.answers[step.id] = skipValue ? "" : message.trim();
        pendingClarification.stepIndex += 1;
      }

      if (pendingClarification.stepIndex < pendingClarification.steps.length) {
        const nextStep = pendingClarification.steps[pendingClarification.stepIndex];
        const wrapper = document.createElement("div");
        aiBody.appendChild(wrapper);
        renderClarifyingMessage(
          {
            question: nextStep.question,
            chips: nextStep.chips || [],
            index: pendingClarification.stepIndex,
            total: pendingClarification.steps.length
          },
          wrapper
        );
        return;
      }

      const answers = pendingClarification.answers || {};
      const clarifications = Object.entries(answers)
        .filter(([, value]) => value && value.trim())
        .map(([key, value]) => `${key}: ${value}`)
        .join("; ");
      const combinedMessage = clarifications
        ? `${pendingClarification.query}\n\nClarifications: ${clarifications}`
        : pendingClarification.query;

      if (
        pendingClarification?.placeholder?.isConnected &&
        pendingClarification.placeholder.classList.contains("thinking")
      ) {
        pendingClarification.placeholder.remove();
      }
      pendingClarification = null;
      pendingAgentClarification = null;
      removeAgentClarifyStrip();
      message = combinedMessage;
    } else if (isFirstChatMessage && aiRequestMode !== "agent") {
      const steps = buildClarifyingQuestions(message);
      const placeholder = createThinkingBubble();
      aiBody.appendChild(placeholder);
      aiBody.scrollTop = aiBody.scrollHeight;

      const token = `clarify-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      pendingClarification = {
        token,
        query: message,
        steps,
        stepIndex: 0,
        answers: {},
        placeholder
      };

      const delay = 1000 + Math.random() * 2000;
      setTimeout(() => {
        if (!pendingClarification || pendingClarification.token !== token) return;
        const step = pendingClarification.steps[pendingClarification.stepIndex];
        renderClarifyingMessage(
          {
            question: step.question,
            chips: step.chips || [],
            index: pendingClarification.stepIndex,
            total: pendingClarification.steps.length
          },
          pendingClarification.placeholder || placeholder
        );
      }, delay);
      return;
    }

    const thinkingBubble = createThinkingBubble();
    aiBody.appendChild(thinkingBubble);
    aiBody.scrollTop = aiBody.scrollHeight;

    const effectivePreferences = { ...preferences };

    /* ── Agent mode: rebuild dashboard on the left side ──────────────────── */
    if (aiRequestMode === "agent") {
      const myRequestId = ++agentRequestId;

      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, preferences: effectivePreferences, mode: "agent" })
      });
      const payload = await response.json();

      // Guard: abort if a newer request was fired
      if (myRequestId !== agentRequestId) {
        return;
      }

      if (payload.error) {
        thinkingBubble.textContent = payload.message || payload.error;
        return;
      }

      // Off-topic guardrail response
      if (payload.kind === "off_topic") {
        thinkingBubble.className = "message ai combined";
        thinkingBubble.innerHTML = "";

        const container = document.createElement("div");
        container.className = "agent-answer";

        const headline = document.createElement("div");
        headline.className = "agent-answer-headline";
        headline.textContent = payload.message;
        container.appendChild(headline);

        if (payload.suggestions?.length) {
          const pillsWrap = document.createElement("div");
          pillsWrap.className = "agent-offtopic-suggestions";
          pillsWrap.innerHTML = `<span class="agent-offtopic-hint">Try asking:</span>` +
            payload.suggestions.map(s =>
              `<button class="suggestion-pill" type="button" data-suggestion="${s.replace(/"/g, "&quot;")}">${s}</button>`
            ).join("");
          container.appendChild(pillsWrap);
        }

        thinkingBubble.appendChild(container);
        addMessageToActiveSession(payload.message, "ai");
        return;
      }

      // Check for AI-driven clarification — don't touch the dashboard at all
      if (payload.kind === "clarification" && payload.clarification) {
        pendingAgentClarification = { originalQuery: message };
        renderAgentClarification(thinkingBubble, payload.clarification, message);
        return;
      }

      // 1. Dim existing dashboard in-place (only when we have real data to render)
      dimDashboard();

      // 2. Animate reasoning steps in the thinking bubble
      await animateReasoning(thinkingBubble, payload.reasoning);

      // 3. Undim → render new dashboard with fade-in
      undimDashboard();
      renderAgentDashboard(payload, message);

      // 3b. Sync period pill if backend detected a period from the query
      if (payload.detected_period && PERIOD_MONTHS[payload.detected_period]) {
        preferences.period = payload.detected_period;
        syncPeriodPill(payload.detected_period);
      }

      // 4. Transition thinking bubble to answer text
      const suggestions = buildSuggestions(message);
      if (payload.insight) {
        renderAgentRichAnswer(thinkingBubble, payload.insight, payload.answer_text, suggestions);
      } else {
        const answer = payload.answer_text || payload.message || "Dashboard updated.";
        renderCombinedAiMessage(thinkingBubble, answer, [], suggestions);
      }

      return;
    }

    /* ── Ask mode: original chat-only flow (unchanged) ───────────────────── */
    const response = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message, data: dataStore, preferences: effectivePreferences, mode: "ask" })
    });

    const payload = await response.json();
    const lastMessage = thinkingBubble;

    if (payload.error) {
      if (lastMessage) {
        lastMessage.textContent = payload.message || payload.error;
      }
      return;
    }

    const widgets = (Array.isArray(payload.blocks) ? payload.blocks : Array.isArray(payload.widgets) ? payload.widgets : []).map(b => legacyWidgetToBlock(b)).filter(Boolean);
    const answer = payload.answer_text || payload.message || "Here you go.";
    const suggestions = buildSuggestions(message);

    if ((payload.kind === "widgets" || payload.kind === "both") && widgets.length) {
      if (AI_WIDGET_PLACEMENT !== "chat") {
        renderWidgets(widgets);
      }
      renderWidgetsToChat(widgets, answer);
      if (lastMessage) {
        renderCombinedAiMessage(lastMessage, answer, widgets, suggestions);
        aiBody.appendChild(lastMessage);
      }
    } else if (lastMessage) {
      renderCombinedAiMessage(lastMessage, answer, widgets, suggestions);
    }
  } catch (error) {
    const lastMessage = aiBody.lastElementChild;
    if (lastMessage) lastMessage.textContent = "Something went wrong.";
  }
};

const autosizeTextarea = (el) => {
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
};

aiMessage.addEventListener("input", () => autosizeTextarea(aiMessage));
autosizeTextarea(aiMessage);

aiMessage.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    aiForm.requestSubmit();
  }
});

aiForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = aiMessage.value.trim();
  if (!message) return;
  aiMessage.value = "";
  autosizeTextarea(aiMessage);
  setMode("chat");
  await sendMessage(message);
});

aiChatMessage.addEventListener("input", () => autosizeTextarea(aiChatMessage));
autosizeTextarea(aiChatMessage);

aiChatMessage.addEventListener("keydown", (event) => {
  // Agent clarification keyboard navigation
  if (pendingAgentClarification) {
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      moveClarifySelection(event.key === "ArrowUp" ? -1 : 1);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      dismissAgentClarification();
      return;
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const typed = aiChatMessage.value.trim();
      const answer = typed || (pendingAgentClarification.selectedIndex >= 0 ? getSelectedClarifyOption() : null);
      if (answer) {
        aiChatMessage.value = "";
        autosizeTextarea(aiChatMessage);
        handleAgentClarificationAnswer(answer, pendingAgentClarification.originalQuery);
      }
      return;
    }
  }
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    aiChatForm.requestSubmit();
  }
});

aiChatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = aiChatMessage.value.trim();

  // Intercept: if agent clarification is pending
  if (pendingAgentClarification) {
    const answer = message || getSelectedClarifyOption();
    if (answer) {
      aiChatMessage.value = "";
      autosizeTextarea(aiChatMessage);
      handleAgentClarificationAnswer(answer, pendingAgentClarification.originalQuery);
    }
    return;
  }

  if (!message) return;
  aiChatMessage.value = "";
  autosizeTextarea(aiChatMessage);
  await sendMessage(message);
});

aiChips?.addEventListener("click", (event) => {
  const btn = event.target?.closest?.("button.ai-chip");
  if (!btn) return;
  aiMessage.value = btn.dataset.query || btn.textContent.trim();
  autosizeTextarea(aiMessage);
  aiMessage.focus();
});

aiBody?.addEventListener("click", (event) => {
  const btn = event.target?.closest?.(".suggestion-pill");
  if (!btn) return;
  const suggestion = btn.dataset.suggestion || btn.textContent.trim();
  if (!suggestion) return;
  setMode("chat");
  sendMessage(suggestion);
});
