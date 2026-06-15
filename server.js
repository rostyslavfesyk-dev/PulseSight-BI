import "dotenv/config";
import express from "express";
import OpenAI from "openai";
import fs from "fs";
import path from "path";

const app = express();
const port = process.env.PORT || 3000;
const model = process.env.OPENAI_MODEL || "gpt-4o-2024-08-06";
const aiMode = (process.env.AI_MODE || "").toLowerCase(); // "openai" | "mock"
const chatkitWorkflowId = process.env.OPENAI_CHATKIT_WORKFLOW_ID;

const apiKey = process.env.OPENAI_API_KEY;
const client = apiKey ? new OpenAI({ apiKey }) : null;
/* ─── Composite Dashboard Catalog (read by AI router) ──────────────────── */
const COMPOSITE_CATALOG = [
  {
    id: "population_health",
    description: "Population-level health analytics: geographic risk distribution by region, patient cohort segmentation and risk scoring, condition-risk heatmap (Diabetes/COPD/CHF/CKD/Hypertension by risk level), health equity disparities across demographic groups, care gap tracking, and high-risk patient identification. Best for questions about population risk, demographics, cohort analysis, equity, care gaps, community health patterns.",
    widgets: ["Population Map", "Cohort Builder", "Cohort Heat Map", "Risk Distribution", "Trend by Region", "Equity Comparison", "High-Risk Cohorts"]
  },
  {
    id: "ranked_outlier",
    description: "Facility performance benchmarking and outlier detection: readmission rate rankings across facilities, quality score vs operating margin analysis, multi-metric facility comparison, and payer mix composition by facility. Best for questions about which facilities are best/worst, facility rankings, performance outliers, benchmarking, and comparative facility analysis.",
    widgets: ["Readmission Ranking", "Quality vs Margin", "Metric Comparison", "Payer Mix by Facility"]
  },
  {
    id: "dialysis_quality",
    description: "In-center dialysis quality and clinical operations: clinic quality radar profiling, quality KPI scorecards vs targets, hospitalization rate trends, bloodstream and CLABSI infection control trends, vascular access mix (fistula/graft/catheter), missed treatment calendar patterns, facility quality outlier detection, and quality driver waterfall analysis. Best for questions about dialysis quality, infection rates, clinical operations, treatment compliance, vascular access.",
    widgets: ["Clinic Quality Map", "KPI Scorecards", "Hospitalization Trend", "Infection Control", "Vascular Access Mix", "Missed Treatment Heatmap", "Facility Outlier", "Driver Waterfall"]
  },
  {
    id: "home_dialysis",
    description: "Home dialysis program performance: regional adoption rates and targets, modality conversion funnel (eligible → referred → trained → active → retained), training capacity utilization by facility, retention trends over time, home vs in-center outcome comparison, and candidate cohort identification. Best for questions about home dialysis adoption, peritoneal dialysis, modality conversion, patient training, home program growth.",
    widgets: ["Adoption Map by Region", "Modality Conversion Funnel", "Training Capacity", "Retention Trend", "Home vs In-Center Outcomes", "Candidate Cohort List"]
  },
  {
    id: "revenue_leakage",
    description: "Revenue leakage and bad debt risk analysis: bad debt KPIs (rate, amount, per-treatment cost, write-offs, collection rate, denial impact, net collection), regional bad debt distribution, facility-level financial risk ranking, and bad debt trend over time. Best for questions about bad debt, revenue leakage, write-offs, collection problems, financial risk, unpaid claims, delinquent accounts.",
    widgets: ["Bad Debt KPI Strip", "Regional Bad Debt Map", "Facility Risk Ranking", "Bad Debt Trend"]
  },
  {
    id: "revenue_cycle",
    description: "Revenue cycle operations and claims: clean claims rate, days in AR, first pass yield, denial rates, claim mix, revenue trends. Best for questions about claims processing, accounts receivable, denial management, billing efficiency, clean claims.",
    widgets: ["Revenue Cycle KPIs", "Claim Outcome Mix", "Claims Clean Rate Trend", "Net Revenue Trend ($M)", "First Pass Yield Trend"]
  },
  {
    id: "facility",
    description: "Facility performance comparison: quality scores, quality vs margin, capacity utilization, facility benchmarking. Best for questions about facility comparison, which facility performs best, capacity, quality scores across facilities.",
    widgets: ["Quality Scores by Facility", "Quality vs Margin", "Capacity Utilization", "Readmission by Facility"]
  },
  {
    id: "service_line",
    description: "Service line analysis: discharge distribution, margin comparison by service line, volume share, service mix. Best for questions about service lines, which services are most profitable, discharge volumes, service line margins.",
    widgets: ["Service Line — Discharge Distribution", "Operating Margin by Service Line", "Volume vs Margin — Service Lines", "Discharge Volume — Treemap", "Profit vs Loss — Top & Bottom 5"]
  }
];

/* ─── Composite Affinity Map (fallback supporting relationships) ─────────── */
const COMPOSITE_AFFINITY = {
  population_health: ["ranked_outlier", "dialysis_quality"],
  ranked_outlier:    ["population_health", "revenue_leakage"],
  dialysis_quality:  ["ranked_outlier", "population_health"],
  home_dialysis:     ["population_health", "dialysis_quality"],
  revenue_leakage:   ["revenue_cycle", "ranked_outlier"],
  revenue_cycle:     ["revenue_leakage", "facility"],
  facility:          ["ranked_outlier", "revenue_cycle"],
  service_line:      ["facility", "revenue_cycle"]
};

/* ─── AI Composite Router (uses OpenAI to pick the best composite + explain why) */
async function selectCompositeWithAI(message) {
  if (!client || aiMode === "mock") {
    return { ...selectCompositeHeuristic(message), reasoning: null, clarification: null };
  }

  const catalogText = COMPOSITE_CATALOG
    .map(c => `- ${c.id}: ${c.description}\n  Widgets: ${c.widgets.join(", ")}`)
    .join("\n");

  try {
    const resp = await client.responses.create({
      model: "gpt-4o-mini",
      input: [
        {
          role: "system",
          content:
            "You are an analytical reasoning engine for a healthcare BI dashboard. " +
            "Given a user's query, pick the PRIMARY composite dashboard that best answers it, " +
            "plus 1-2 SUPPORTING composites that provide useful context.\n\n" +
            "Rules:\n" +
            "- primary: the single best-matching composite. Pick a primary if one composite is clearly the best match. " +
            "Prefer showing a focused view over a generic executive overview. Only use null when clarifying OR for truly vague queries like 'overview'.\n" +
            "- CLARIFICATION (IMPORTANT — check this FIRST): If the query could reasonably map to 2+ DIFFERENT composites " +
            "and there is no clear winner, you MUST return a clarification object instead of guessing. " +
            "Set primary to null, supporting to [], and provide clarification with a short question and 2-3 option strings. " +
            "Each option should be specific enough that choosing it clearly points to one composite.\n" +
            "  Examples of ambiguous queries that MUST clarify:\n" +
            "  * 'revenue' or 'show me revenue' → could be revenue_leakage (bad debt) OR revenue_cycle (claims/AR)\n" +
            "  * 'dialysis' → could be dialysis_quality (clinical ops) OR home_dialysis (adoption program)\n" +
            "  * 'facility' or 'facilities' → could be ranked_outlier (rankings) OR facility (comparison)\n" +
            "  Examples of clear queries that should NOT clarify:\n" +
            "  * 'bad debt analysis' → clearly revenue_leakage\n" +
            "  * 'claims processing efficiency' → clearly revenue_cycle\n" +
            "  * 'readmission trends' → clearly ranked_outlier\n" +
            "- supporting: 1-2 composites that add context to the primary (never repeat primary)\n" +
            "- If primary is null, supporting should be empty []\n" +
            "- relevant_widgets: pick 3-6 specific widget labels that most directly answer the SPECIFIC query. " +
            "Use EXACT labels from the widget lists. Rules for widget selection:\n" +
            "  * Prioritize PRIMARY composite widgets — most (3-4) should come from primary\n" +
            "  * Only include supporting widgets if they directly address the user's question\n" +
            "  * Match the query's SPECIFIC intent, not just the general domain. " +
            "E.g. 'demographic segmentation' → Cohort Builder, Equity Comparison, Risk Distribution (demographics-focused); " +
            "NOT Readmission Ranking or Quality vs Margin (those are facility-focused)\n" +
            "  * If the query contains '— specifically:', focus widgets tightly on the part after 'specifically'\n" +
            "  * Fewer is better — only include what helps answer the question\n" +
            "- OFF-TOPIC DETECTION: If the query is NOT related to healthcare, hospitals, clinical operations, " +
            "revenue cycle, patient care, medical facilities, or health system analytics — return primary: null, " +
            "supporting: [], clarification: null, relevant_widgets: [], and set the FIRST reasoning item to exactly " +
            "'OFF_TOPIC: [brief reason]'. Examples of off-topic: general knowledge, history, math, coding, weather, " +
            "entertainment, politics, personal advice.\n" +
            "- Return 3-4 short reasoning steps (each 6-12 words) showing your thought process\n" +
            "- Write like an analyst thinking out loud, not like a system log. Use plain language.\n\n" +
            "Available composite dashboards:\n" + catalogText
        },
        { role: "user", content: message }
      ],
      temperature: 0.1,
      text: {
        format: {
          type: "json_schema",
          name: "composite_routing",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["primary", "supporting", "reasoning", "relevant_widgets", "clarification"],
            properties: {
              primary: {
                type: ["string", "null"],
                enum: [
                  "population_health", "ranked_outlier",
                  "dialysis_quality", "home_dialysis",
                  "revenue_leakage", "revenue_cycle",
                  "facility", "service_line", null
                ]
              },
              supporting: {
                type: "array",
                items: {
                  type: "string",
                  enum: [
                    "population_health", "ranked_outlier",
                    "dialysis_quality", "home_dialysis",
                    "revenue_leakage", "revenue_cycle",
                    "facility", "service_line"
                  ]
                }
              },
              reasoning: {
                type: "array",
                items: { type: "string" }
              },
              relevant_widgets: {
                type: "array",
                items: { type: "string" }
              },
              clarification: {
                type: ["object", "null"],
                properties: {
                  question: { type: "string" },
                  options: { type: "array", items: { type: "string" } }
                },
                required: ["question", "options"],
                additionalProperties: false
              }
            }
          }
        }
      }
    });

    const parsed = JSON.parse(resp.output_text);
    console.log("[AI Router] raw response:", JSON.stringify(parsed, null, 2));

    // AI-driven clarification: short-circuit before any fallback logic
    if (parsed.clarification) {
      return { primary: null, supporting: [], reasoning: parsed.reasoning || [], relevant_widgets: [], clarification: parsed.clarification };
    }

    let primary = parsed.primary;
    let supporting = parsed.supporting || [];

    // Hybrid fallback: if AI returned null but heuristic has a strong match, use heuristic
    if (!primary) {
      const heuristic = selectCompositeHeuristic(message);
      if (heuristic.primary) {
        primary = heuristic.primary;
        supporting = heuristic.supporting;
      }
    }

    // Affinity fallback: if primary chosen but empty/insufficient supporting, fill from affinity map
    if (primary && supporting.length === 0) {
      supporting = (COMPOSITE_AFFINITY[primary] || []).slice(0, 2);
    } else if (primary && supporting.length === 1) {
      const affinity = (COMPOSITE_AFFINITY[primary] || []).filter(id => id !== supporting[0]);
      if (affinity.length) supporting.push(affinity[0]);
    }

    return { primary, supporting, reasoning: parsed.reasoning, relevant_widgets: parsed.relevant_widgets || [], clarification: null };
  } catch (e) {
    console.error("Composite routing AI error, falling back:", e.message);
    return { ...selectCompositeHeuristic(message), reasoning: null, clarification: null };
  }
}

/* ─── Off-Topic Heuristic (fast pre-check before expensive AI calls) ───── */
function isOffTopicHeuristic(message) {
  const t = (message || "").toLowerCase();
  // Healthcare domain keywords — if NONE present, likely off-topic
  const healthcareKeywords = /hospital|patient|readmis|revenue|facilit|service.?line|quality|margin|discharg|claim|payer|cohort|care.?gap|dialysis|population|health|clinical|kpi|metric|cost|bed|nurs|doctor|treat|medicat|surgery|infect|mortal|icu|emergency|pharma|diagnos|insur|medic|denial|bad.?debt|collection|ar\s|a\/r|reimburse|staffing|capacity|los\b|length.?of.?stay|equity|risk.?score|composite/;
  if (healthcareKeywords.test(t)) return false;

  // General knowledge patterns — strong off-topic signals
  const offTopicPatterns = /^(who|what|when|where|how|why)\s+(is|was|are|were|did|does|do|has|had|have|will|would|can|could|should)\s/;
  const triviaPatterns = /capital\s+of|president|born\s+in|died|invented|discovered|created|founded|population\s+of|weather|recipe|movie|song|book|game|sport|play|cook|travel|code|program|python|javascript/;

  if (offTopicPatterns.test(t) && !healthcareKeywords.test(t)) return true;
  if (triviaPatterns.test(t)) return true;

  return false;
}

/* ─── Heuristic Fallback (mock mode / AI error) ────────────────────────── */
function selectCompositeHeuristic(message) {
  const metric = extractQueryMetric(message);
  const intent = classifyIntent(message);
  const t = (message || "").toLowerCase();

  const scores = {
    population_health: 0, ranked_outlier: 0, dialysis_quality: 0,
    home_dialysis: 0, revenue_leakage: 0, revenue_cycle: 0,
    facility: 0, service_line: 0
  };

  // Direct keyword boost (domain-specific terms the existing classifiers miss)
  if (/leakage|bad\s*debt|write.?off|uncollect|delinqu|collection\s*rate/.test(t))          scores.revenue_leakage += 3;
  if (/home\s*dialysis|peritoneal|pd\s*program|modality\s*conv|home\s*program/.test(t))      scores.home_dialysis += 3;
  if (/dialysis\s*quality|vascular\s*access|clabsi|missed\s*treat|fistula/.test(t))           scores.dialysis_quality += 3;
  if (/population\s*health|health\s*equity|cohort\s*seg|risk\s*distribut|demograph/.test(t))  scores.population_health += 3;
  if (/facility\s*rank|facility\s*bench|outlier\s*detect|which\s*facilit/.test(t))            scores.ranked_outlier += 3;
  if (/claims?\s*process|days?\s*in\s*ar|first\s*pass|clean\s*claim|billing/.test(t))         scores.revenue_cycle += 3;
  if (/facility\s*compar|facility\s*performance|capacity\s*util/.test(t))                     scores.facility += 3;
  if (/service\s*line|discharge\s*distribut|service\s*mix/.test(t))                           scores.service_line += 3;
  if (/\brevenue\b|net\s*rev|financial\s*perform/.test(t))                                   { scores.revenue_leakage += 2; scores.revenue_cycle += 2; }

  // Metric relevance (from existing extractQueryMetric)
  if (metric === "denials" || metric === "cost")      { scores.revenue_leakage += 3; scores.revenue_cycle += 1; }
  if (metric === "margin")                             { scores.revenue_leakage += 2; scores.service_line += 1; }
  if (metric === "infection")                          scores.dialysis_quality += 3;
  if (metric === "quality")                            { scores.dialysis_quality += 2; scores.facility += 1; }
  if (metric === "hospitalization")                    scores.dialysis_quality += 2;
  if (metric === "careGaps")                           scores.population_health += 3;
  if (metric === "readmission")                        { scores.ranked_outlier += 2; scores.dialysis_quality += 1; }
  if (metric === "capacity")                           { scores.ranked_outlier += 2; scores.facility += 1; }

  // Intent boost (from existing classifyIntent)
  if (intent === "rank")                               scores.ranked_outlier += 2;

  const sorted = Object.entries(scores)
    .map(([id, score]) => ({ id, score }))
    .sort((a, b) => b.score - a.score);

  const primary = sorted[0].score >= 3 ? sorted[0].id : null;

  let supporting = sorted
    .slice(1)
    .filter(s => s.score >= 2)
    .slice(0, 2)
    .map(s => s.id);

  // Affinity fallback: if primary chosen but no supporting, fill from affinity map
  if (primary && supporting.length === 0) {
    supporting = (COMPOSITE_AFFINITY[primary] || []).slice(0, 2);
  } else if (primary && supporting.length === 1) {
    const affinity = (COMPOSITE_AFFINITY[primary] || []).filter(id => id !== supporting[0]);
    if (affinity.length) supporting.push(affinity[0]);
  }

  return { primary, supporting, relevant_widgets: [], clarification: null };
}

/* ─── Data-driven reasoning for mock/heuristic mode ────────────────────── */
function buildHeuristicReasoning(message, intent, ctx, compositeDomain) {
  const steps = [];
  const alerts = ctx.kpiAlerts || [];
  const trends = ctx.trendDirections || [];
  const facilities = ctx.facilityScores || [];
  const ad = ctx.analysisData || {};

  // Step 1: What the user is asking about
  const intentLabels = {
    rank: "Looking for rankings and outliers in the data",
    investigate: "Investigating root causes and contributing factors",
    compare: "Comparing entities to find differences",
    trend: "Analyzing trends and changes over time",
    summarize: "Building an overview of current performance"
  };
  steps.push(intentLabels[intent] || "Analyzing the query");

  // Step 2: What the data shows (real insights)
  if (alerts.length > 0) {
    const topAlert = alerts[0];
    const name = topAlert.metric.replace(/([A-Z])/g, " $1").trim().toLowerCase();
    steps.push(`Found ${alerts.length} metrics off target — ${name} is ${topAlert.gap} from goal`);
  } else {
    steps.push("All tracked KPIs are within target thresholds");
  }

  if (intent === "rank" && ad.ranked) {
    const worst = ad.ranked[0];
    const label = worst?.name || worst?.cohort || worst?.service || worst?.gap || "top item";
    steps.push(`${ad.ranked.length} items ranked — ${label} needs closest attention`);
  } else if (facilities.length > 0) {
    const worst = facilities[0];
    const best = facilities[facilities.length - 1];
    steps.push(`${facilities.length} facilities scored — ${worst.name} (${worst.composite}) to ${best.name} (${best.composite})`);
  }

  // Step 3: Why this dashboard
  if (compositeDomain) {
    const catalog = COMPOSITE_CATALOG.find(c => c.id === compositeDomain);
    const name = catalog ? catalog.id.replace(/_/g, " ") : compositeDomain;
    steps.push(`Best answered by the ${name} dashboard`);
  } else {
    steps.push("No single domain matches — showing full executive overview");
  }

  return steps;
}

const DATA_PATH = path.join(process.cwd(), "public", "data.json");
let cachedData = null;
let cachedMtime = 0;

app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

const loadBackendData = () => {
  try {
    const stat = fs.statSync(DATA_PATH);
    if (!cachedData || stat.mtimeMs > cachedMtime) {
      cachedData = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
      cachedMtime = stat.mtimeMs;
    }
    return cachedData || {};
  } catch (error) {
    console.error("Failed to load data.json:", error);
    return {};
  }
};

app.get("/api/chatkit/config", (req, res) => {
  return res.json({
    enabled: Boolean(chatkitWorkflowId && process.env.OPENAI_API_KEY)
  });
});

app.post("/api/chatkit/session", async (req, res) => {
  if (!chatkitWorkflowId) {
    return res.status(400).json({ error: "ChatKit workflow id not set" });
  }
  if (!process.env.OPENAI_API_KEY) {
    return res.status(400).json({ error: "OPENAI_API_KEY not set" });
  }

  const user = req.body?.user || "local-user";

  try {
    const response = await fetch("https://api.openai.com/v1/chatkit/sessions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "OpenAI-Beta": "chatkit_beta=v1"
      },
      body: JSON.stringify({
        workflow: { id: chatkitWorkflowId },
        user
      })
    });

    const payload = await response.json();
    if (!response.ok) {
      return res.status(response.status).json(payload);
    }

    return res.json({ client_secret: payload.client_secret });
  } catch (error) {
    console.error("ChatKit session error:", error);
    return res.status(500).json({ error: "Failed to create ChatKit session" });
  }
});

const DEFAULT_VIZ_FOR_DATA = {
  kpis: "table",
  trends: "line",
  payerMix: "bar",
  serviceLines: "bar",
  facilities: "table",
  quality: "table",
  operations: "table",
  revenueCycle: "bar",
  careGaps: "table",
  populationHealth: "bar"
};

const DEFAULT_DATA_FOR_VIZ = {
  line: "trends",
  bar: "payerMix",
  table: "facilities",
  note: "careGaps"
};

const makeData = (overrides) => ({
  value: null,
  trend: null,
  labels: null,
  series: null,
  columns: null,
  rows: null,
  notes: null,
  segments: null,
  items: null,
  points: null,
  ...overrides
});

const kpiToTable = (widget) => {
  if (!widget || widget.type !== "kpi") return widget;
  return {
    type: "table",
    title: widget.title || "Summary",
    data: makeData({
      columns: ["Metric", "Value"],
      rows: [[widget.title || "Value", widget.data?.value ?? ""]],
      notes: widget.data?.trend ? [widget.data.trend] : null
    })
  };
};

const sanitizeWidgets = (widgets = []) =>
  widgets
    .map((widget) => (widget?.type === "kpi" ? kpiToTable(widget) : widget))
    .filter(Boolean);

const normalizePreferences = (preferences = {}) => {
  const dataKey = preferences?.dataKey || "auto";
  const vizType = preferences?.vizType === "kpi" ? "table" : preferences?.vizType || "auto";
  const hasPreference = dataKey !== "auto" || vizType !== "auto";
  return { dataKey, vizType, hasPreference };
};

const inferDataKey = (message = "") => {
  const msg = message.toLowerCase();
  if (msg.includes("readmission") || msg.includes("trend") || msg.includes("revenue")) return "trends";
  if (msg.includes("los") || msg.includes("length of stay")) return "trends";
  if (msg.includes("payer") || msg.includes("mix")) return "payerMix";
  if (msg.includes("facility") || msg.includes("benchmark") || msg.includes("margin")) return "facilities";
  if (msg.includes("service line") || msg.includes("service")) return "serviceLines";
  if (msg.includes("quality") || msg.includes("safety")) return "quality";
  if (msg.includes("operations") || msg.includes("ed wait") || msg.includes("bed")) return "operations";
  if (msg.includes("revenue cycle") || msg.includes("claims") || msg.includes("denial") || msg.includes("ar")) {
    return "revenueCycle";
  }
  if (msg.includes("care gap") || msg.includes("gap")) return "careGaps";
  if (msg.includes("population") || msg.includes("cohort") || msg.includes("risk distribution") || msg.includes("equity")) return "populationHealth";
  if (msg.includes("satisfaction") || msg.includes("kpi")) return "kpis";
  return "trends";
};

const inferVizType = (message = "", dataKey = "trends") => {
  const msg = message.toLowerCase();
  if (msg.includes("trend") || msg.includes("over time") || msg.includes("timeline")) return "line";
  if (msg.includes("line chart") || msg.includes("line graph")) return "line";
  if (msg.includes("bar") || msg.includes("compare") || msg.includes("breakdown")) return "bar";
  if (dataKey === "trends") return "line";
  return "bar";
};

const buildVisualWidget = (data, dataKey, vizType, message = "") => {
  const type = vizType === "line" ? "line" : "bar";
  const trends = data?.trends || {};
  const months = trends.months || [];
  const readm = trends.readmissionRate || [];
  const netRevenue = trends.netRevenue || [];
  const los = trends.averageLosDays || [];
  const payer = data?.payerMix || [];
  const facilities = data?.facilities || [];
  const serviceLines = data?.serviceLines || [];
  const quality = data?.quality || [];
  const operations = data?.operations || {};
  const revenueCycle = data?.revenueCycle || {};
  const careGaps = data?.careGaps || [];
  const kpis = data?.kpis || {};

  if (dataKey === "trends") {
    const msg = message.toLowerCase();
    if (msg.includes("readmission") && months.length && readm.length) {
      return { type: "line", title: "Readmission Rate Trend", data: { labels: months, series: readm } };
    }
    if (msg.includes("length of stay") || msg.includes("los")) {
      if (months.length && los.length) {
        return { type: "line", title: "Average LOS Trend", data: { labels: months, series: los } };
      }
    }
    if (months.length && netRevenue.length) {
      return { type: "line", title: "Net Revenue Trend", data: { labels: months, series: netRevenue } };
    }
    if (months.length && readm.length) {
      return { type: "line", title: "Readmission Rate Trend", data: { labels: months, series: readm } };
    }
  }

  if (dataKey === "payerMix" && payer.length) {
    return {
      type,
      title: "Payer Mix (%)",
      data: { labels: payer.map((p) => p.payer), series: payer.map((p) => p.share) }
    };
  }

  if (dataKey === "facilities" && facilities.length) {
    const msg = message.toLowerCase();
    if (msg.includes("quality")) {
      return {
        type,
        title: "Facility Quality Scores",
        data: { labels: facilities.map((f) => f.name), series: facilities.map((f) => f.qualityScore ?? 0) }
      };
    }
    if (msg.includes("capacity")) {
      return {
        type,
        title: "Facility Capacity (%)",
        data: { labels: facilities.map((f) => f.name), series: facilities.map((f) => f.capacity ?? 0) }
      };
    }
    return {
      type,
      title: "Facility Margins",
      data: { labels: facilities.map((f) => f.name), series: facilities.map((f) => f.margin ?? 0) }
    };
  }

  if (dataKey === "serviceLines" && serviceLines.length) {
    return {
      type,
      title: "Service Line Discharges",
      data: { labels: serviceLines.map((s) => s.service), series: serviceLines.map((s) => s.discharges) }
    };
  }

  if (dataKey === "quality" && quality.length) {
    return {
      type,
      title: "Quality Metrics",
      data: { labels: quality.map((q) => q.metric), series: quality.map((q) => q.value) }
    };
  }

  if (dataKey === "operations") {
    return {
      type,
      title: "Operations Snapshot",
      data: {
        labels: ["ED Wait", "Bed Turnover", "Staffing Var", "Overtime"],
        series: [
          operations.edWaitTimeMinutes ?? 0,
          operations.bedTurnoverHours ?? 0,
          Math.abs(operations.staffingVariancePct ?? 0),
          operations.overtimeHours ?? 0
        ]
      }
    };
  }

  if (dataKey === "revenueCycle") {
    return {
      type,
      title: "Revenue Cycle KPIs",
      data: {
        labels: ["Clean Claims", "Days in AR", "First Pass", "Denial Rate"],
        series: [
          revenueCycle.claimsCleanRate ?? 0,
          revenueCycle.daysInAr ?? 0,
          revenueCycle.firstPassYield ?? 0,
          revenueCycle.denialRate ?? 0
        ]
      }
    };
  }

  if (dataKey === "careGaps" && careGaps.length) {
    return {
      type,
      title: "Care Gaps (Members)",
      data: { labels: careGaps.map((g) => g.gap), series: careGaps.map((g) => g.members) }
    };
  }

  if (dataKey === "kpis") {
    return {
      type,
      title: "KPI Snapshot",
      data: {
        labels: ["Operating Margin", "Avg LOS", "Readmission"],
        series: [kpis.operatingMargin ?? 0, kpis.averageLosDays ?? 0, kpis.readmissionRate ?? 0]
      }
    };
  }

  if (dataKey === "populationHealth") {
    const ph = data?.populationHealth || {};
    const risk = ph.riskDistribution || [];
    if (risk.length) {
      return {
        type,
        title: "Population Risk Distribution",
        data: {
          labels: risk.map((r) => r.bucket),
          series: risk.map((r) => r.patients)
        }
      };
    }
  }

  return null;
};

app.post("/api/widgets", (req, res) => {
  const { message = "", preferences = {} } = req.body || {};
  const data = loadBackendData();
  const normalized = normalizePreferences(preferences);
  const resolvedDataKey = normalized.dataKey !== "auto" ? normalized.dataKey : inferDataKey(message);
  const resolvedVizType = normalized.vizType !== "auto" ? normalized.vizType : inferVizType(message, resolvedDataKey);
  const widget = buildVisualWidget(data, resolvedDataKey, resolvedVizType, message);

  if (!widget) {
    return res.json({ kind: "widgets", widgets: [] });
  }

  return res.json({ kind: "widgets", widgets: [widget] });
});

const buildWidgetForData = (data, dataKey, vizType) => {
  const type = vizType === "auto" ? DEFAULT_VIZ_FOR_DATA[dataKey] || "table" : vizType;

  const trends = data?.trends || {};
  const periods = trends.months || ["Aug", "Sep", "Oct", "Nov", "Dec", "Jan"];
  const readm = trends.readmissionRate || [11.2, 10.7, 10.1, 9.9, 9.8, 9.6];
  const payerArray = data?.payerMix || [
    { payer: "Medicare", share: 42 },
    { payer: "Medicaid", share: 28 },
    { payer: "Commercial", share: 24 },
    { payer: "Self Pay", share: 6 }
  ];
  const payer = Object.fromEntries(payerArray.map((p) => [p.payer, p.share]));
  const facilities = data?.facilities || [];
  const kpis = data?.kpis || {};
  const serviceLines = data?.serviceLines || [];
  const quality = data?.quality || [];
  const operations = data?.operations || {};
  const revenueCycle = data?.revenueCycle || {};
  const careGaps = data?.careGaps || [];

  switch (dataKey) {
    case "kpis": {
      if (type === "table") {
        return {
          type: "table",
          title: "KPI Summary",
          data: makeData({
            columns: ["Metric", "Value"],
            rows: [
              ["Net Patient Revenue", `$${(kpis.netPatientRevenue / 1_000_000).toFixed(1)}M`],
              ["Operating Margin", `${kpis.operatingMargin ?? 0}%`],
              ["Average LOS", `${kpis.averageLosDays ?? 0} days`],
              ["Readmission Rate", `${kpis.readmissionRate ?? 0}%`]
            ]
          })
        };
      }
      if (type === "bar") {
        return {
          type: "bar",
          title: "KPI Snapshot",
          data: makeData({
            labels: ["Margin %", "LOS", "Readmit %"],
            series: [kpis.operatingMargin ?? 0, kpis.averageLosDays ?? 0, kpis.readmissionRate ?? 0]
          })
        };
      }
      return null;
    }
    case "trends": {
      if (type === "line") {
        return {
          type: "line",
          title: "Readmission Rate Trend",
          data: makeData({ labels: periods, series: readm })
        };
      }
      if (type === "bar") {
        const netRevenue = trends.netRevenue || [];
        return {
          type: "bar",
          title: "Net Revenue by Month",
          data: makeData({ labels: periods, series: netRevenue })
        };
      }
      return null;
    }
    case "payerMix": {
      if (type === "bar") {
        return {
          type: "bar",
          title: "Payer Mix (%)",
          data: makeData({
            labels: Object.keys(payer),
            series: Object.keys(payer).map((k) => payer[k])
          })
        };
      }
      if (type === "table") {
        return {
          type: "table",
          title: "Payer Mix",
          data: makeData({
            columns: ["Payer", "Share"],
            rows: payerArray.map((p) => [p.payer, `${p.share}%`])
          })
        };
      }
      return null;
    }
    case "serviceLines": {
      if (type === "bar") {
        return {
          type: "bar",
          title: "Service Line Discharges",
          data: makeData({
            labels: serviceLines.map((s) => s.service),
            series: serviceLines.map((s) => s.discharges)
          })
        };
      }
      if (type === "table") {
        return {
          type: "table",
          title: "Service Line Performance",
          data: makeData({
            columns: ["Service", "Discharges", "Margin"],
            rows: serviceLines.map((s) => [s.service, s.discharges, `${s.margin}%`])
          })
        };
      }
      return null;
    }
    case "facilities": {
      if (type === "table") {
        return {
          type: "table",
          title: "Facility Benchmarks",
          data: makeData({
            columns: ["Facility", "Quality", "Margin"],
            rows: facilities.slice(0, 6).map((f) => [f.name, f.qualityScore ?? f.quality, `${f.margin}%`])
          })
        };
      }
      if (type === "bar") {
        return {
          type: "bar",
          title: "Facility Margins",
          data: makeData({
            labels: facilities.map((f) => f.name),
            series: facilities.map((f) => f.margin)
          })
        };
      }
      return null;
    }
    case "quality": {
      if (type === "table") {
        return {
          type: "table",
          title: "Quality Metrics",
          data: makeData({
            columns: ["Metric", "Value", "Target"],
            rows: quality.map((q) => [q.metric, `${q.value}%`, `${q.target}%`])
          })
        };
      }
      return null;
    }
    case "operations": {
      if (type === "table") {
        return {
          type: "table",
          title: "Operations Snapshot",
          data: makeData({
            columns: ["Metric", "Value"],
            rows: [
              ["ED Wait Time", `${operations.edWaitTimeMinutes ?? 0} min`],
              ["Bed Turnover", `${operations.bedTurnoverHours ?? 0} hrs`],
              ["Staffing Variance", `${operations.staffingVariancePct ?? 0}%`],
              ["Overtime Hours", `${operations.overtimeHours ?? 0}`]
            ]
          })
        };
      }
      return null;
    }
    case "revenueCycle": {
      if (type === "bar") {
        return {
          type: "bar",
          title: "Revenue Cycle KPIs",
          data: makeData({
            labels: ["Clean Claims", "Days in AR", "First Pass", "Denial Rate"],
            series: [
              revenueCycle.claimsCleanRate ?? 0,
              revenueCycle.daysInAr ?? 0,
              revenueCycle.firstPassYield ?? 0,
              revenueCycle.denialRate ?? 0
            ]
          })
        };
      }
      if (type === "table") {
        return {
          type: "table",
          title: "Revenue Cycle Metrics",
          data: makeData({
            columns: ["Metric", "Value"],
            rows: [
              ["Clean Claims", `${revenueCycle.claimsCleanRate ?? 0}%`],
              ["Days in AR", `${revenueCycle.daysInAr ?? 0}`],
              ["First Pass Yield", `${revenueCycle.firstPassYield ?? 0}%`],
              ["Denial Rate", `${revenueCycle.denialRate ?? 0}%`]
            ]
          })
        };
      }
      return null;
    }
    case "careGaps": {
      if (type === "table") {
        return {
          type: "table",
          title: "Care Gaps",
          data: makeData({
            columns: ["Gap", "Members", "Trend"],
            rows: careGaps.map((g) => [g.gap, g.members, g.trend])
          })
        };
      }
      if (type === "bar") {
        return {
          type: "bar",
          title: "Care Gaps (Members)",
          data: makeData({
            labels: careGaps.map((g) => g.gap),
            series: careGaps.map((g) => g.members)
          })
        };
      }
      return null;
    }
    default:
      return null;
  }
};

const buildPreferredWidget = (data, preferences) => {
  const { dataKey, vizType, hasPreference } = normalizePreferences(preferences);
  if (!hasPreference) return null;
  const resolvedDataKey = dataKey !== "auto" ? dataKey : DEFAULT_DATA_FOR_VIZ[vizType] || "trends";
  return buildWidgetForData(data, resolvedDataKey, vizType);
};

const resolveDashboardMode = (text) => {
  const t = text.toLowerCase();
  if (t.includes("revenue") || t.includes("claims")) return "revenue";
  if (t.includes("operation") || t.includes("staffing")) return "operations";
  if (t.includes("quality") || t.includes("safety")) return "quality";
  if (t.includes("population") || t.includes("care gap")) return "population";
  return "executive";
};

/* ─── Layer 1: Intent Classifier ──────────────────────────────────────── */
function classifyIntent(message) {
  const t = (message || "").toLowerCase();
  if (/top\s*\d+|rank|worst|best|highest|lowest|outlier|bottom/.test(t)) return "rank";
  if (/driv|caus|why|increas|decreas|spike|drop|factor|contrib|investigat/.test(t)) return "investigate";
  if (/compar|vs\.?|versus|differ|between/.test(t)) return "compare";
  if (/trend|month|over time|quarter|trajectory|history/.test(t)) return "trend";
  return "summarize";
}

/* ─── Layer 2: Analytics Engine ───────────────────────────────────────── */
function computeFacilityScores(data) {
  const facilities = data?.facilities || [];
  return facilities.map(f => {
    const quality = f.qualityScore ?? 0;
    const readmInv = 100 - (f.readmissionRate ?? 0);
    const satisfaction = (data?.kpis?.patientSatisfaction ?? 0) * 20; // scale 5→100
    const composite = Math.round((quality + readmInv + satisfaction) / 3 * 10) / 10;
    return { name: f.name, composite, quality, readmissionRate: f.readmissionRate ?? 0, margin: f.margin ?? 0, capacity: f.capacity ?? 0 };
  }).sort((a, b) => a.composite - b.composite);
}

function computeKpiAlerts(data) {
  const alerts = [];
  const ek = data?.executiveKpis || {};
  for (const [key, obj] of Object.entries(ek)) {
    if (!obj || typeof obj !== "object" || !("value" in obj)) continue;
    const { value, target, previous } = obj;
    if (target != null && value != null) {
      const lowerIsBetter = ["hospitalizationRate", "bloodstreamInfectionRate", "badDebtRate", "clinicsNeedingAttention"].includes(key);
      const missed = lowerIsBetter ? value > target : value < target;
      if (missed) {
        const gap = Math.abs(value - target);
        const change = previous != null ? value - previous : null;
        alerts.push({ metric: key, value, target, gap: Math.round(gap * 100) / 100, change, lowerIsBetter });
      }
    }
  }
  // Also check quality metrics
  (data?.quality || []).forEach(q => {
    if (q.value < q.target) {
      alerts.push({ metric: q.metric, value: q.value, target: q.target, gap: Math.round((q.target - q.value) * 100) / 100, change: null, lowerIsBetter: false });
    }
  });
  return alerts;
}

function computeTrendDirections(data) {
  const regions = data?.populationHealth?.regions || [];
  return regions.map(r => {
    const trend = r.trend || [];
    const recent = trend.slice(-3);
    let direction = "flat";
    if (recent.length >= 2) {
      const first = recent[0];
      const last = recent[recent.length - 1];
      const delta = last - first;
      if (delta > 1) direction = "up";
      else if (delta < -1) direction = "down";
    }
    return { region: r.name, patients: r.patients, avgRisk: r.avgRisk, direction, latest: trend[trend.length - 1] ?? 0 };
  });
}

function extractQueryMetric(message) {
  const t = (message || "").toLowerCase();
  if (/readmi|readm/.test(t)) return "readmission";
  if (/cost|expense|spend/.test(t)) return "cost";
  if (/quality|score/.test(t)) return "quality";
  if (/margin|profit|revenue/.test(t)) return "margin";
  if (/capacity|bed|occupancy/.test(t)) return "capacity";
  if (/los|length of stay/.test(t)) return "los";
  if (/satisfaction/.test(t)) return "satisfaction";
  if (/hospital|admission/.test(t)) return "hospitalization";
  if (/infection|clabsi|sepsis/.test(t)) return "infection";
  if (/denial|claim|ar\b/.test(t)) return "denials";
  if (/care gap|gap|screening/.test(t)) return "careGaps";
  if (/payer|medicare|medicaid/.test(t)) return "payerMix";
  return "general";
}

function buildDataContext(data, intent, message) {
  const facilityScores = computeFacilityScores(data);
  const kpiAlerts = computeKpiAlerts(data);
  const trendDirections = computeTrendDirections(data);
  const metric = extractQueryMetric(message);
  const period = data?.meta?.period || "FY2026 YTD";

  const base = { intent, period, metric, facilityScores, kpiAlerts, trendDirections };

  const ek = data?.executiveKpis || {};
  const kpis = data?.kpis || {};
  const trends = data?.trends || {};
  const facilities = data?.facilities || [];
  const serviceLines = data?.serviceLines || [];
  const cohorts = data?.populationHealth?.highRiskCohorts || [];
  const careGaps = data?.careGaps || [];
  const quality = data?.quality || [];
  const revenueCycle = data?.revenueCycle || {};
  const payerMix = data?.payerMix || [];

  switch (intent) {
    case "rank": {
      // Sort facilities/serviceLines/cohorts by the relevant metric
      let ranked = [];
      if (metric === "quality") {
        ranked = [...facilities].sort((a, b) => (a.qualityScore ?? 0) - (b.qualityScore ?? 0));
      } else if (metric === "margin" || metric === "revenue") {
        ranked = [...serviceLines].sort((a, b) => (a.margin ?? 0) - (b.margin ?? 0));
      } else if (metric === "readmission" || metric === "hospitalization") {
        ranked = cohorts.length
          ? [...cohorts].sort((a, b) => (b.readmission ?? 0) - (a.readmission ?? 0))
          : [...facilities].sort((a, b) => (b.readmissionRate ?? 0) - (a.readmissionRate ?? 0));
      } else if (metric === "cost") {
        ranked = [...cohorts].sort((a, b) => (b.costPerMember ?? 0) - (a.costPerMember ?? 0));
      } else if (metric === "careGaps") {
        ranked = [...careGaps].sort((a, b) => (b.members ?? 0) - (a.members ?? 0));
      } else {
        // Default: rank facilities by composite score
        ranked = facilityScores;
      }
      // Extract top N from message or default to 10
      const nMatch = message.match(/top\s*(\d+)/i);
      const n = nMatch ? parseInt(nMatch[1], 10) : 10;
      base.analysisData = { ranked: ranked.slice(0, n), totalItems: ranked.length, topN: n };
      break;
    }
    case "investigate": {
      // Find what's changing and what correlates
      const trendData = {
        months: trends.months || [],
        readmissionRate: trends.readmissionRate || [],
        netRevenue: trends.netRevenue || [],
        averageLosDays: trends.averageLosDays || []
      };
      const cohortAnalysis = cohorts.map(c => ({
        cohort: c.cohort, riskScore: c.riskScore, readmission: c.readmission, costPerMember: c.costPerMember
      })).sort((a, b) => b.readmission - a.readmission);
      base.analysisData = { trendData, cohortAnalysis, kpiAlerts, qualityGaps: quality.filter(q => q.value < q.target) };
      break;
    }
    case "compare": {
      // Extract two entities to compare
      const entityNames = [];
      const allEntities = [
        ...facilities.map(f => ({ ...f, entityType: "facility" })),
        ...serviceLines.map(s => ({ ...s, name: s.service, entityType: "serviceLine" }))
      ];
      const words = message.toLowerCase();
      for (const e of allEntities) {
        if (words.includes((e.name || e.service || "").toLowerCase())) {
          entityNames.push(e);
        }
      }
      // If we can't find explicit entities, compare top 2 by metric
      if (entityNames.length < 2) {
        const sorted = [...serviceLines].sort((a, b) => (b.discharges ?? 0) - (a.discharges ?? 0));
        base.analysisData = { entities: sorted.slice(0, 2).map(s => ({ name: s.service, discharges: s.discharges, margin: s.margin })), compareType: "serviceLines" };
      } else {
        base.analysisData = { entities: entityNames.slice(0, 2), compareType: entityNames[0]?.entityType || "mixed" };
      }
      break;
    }
    case "trend": {
      const trendSeries = {
        months: trends.months || [],
        readmissionRate: trends.readmissionRate || [],
        netRevenue: trends.netRevenue || [],
        averageLosDays: trends.averageLosDays || [],
        caseMixIndex: trends.caseMixIndex || []
      };
      // Add payer mix if relevant
      if (metric === "payerMix") {
        trendSeries.payerMix = payerMix;
        trendSeries.regionTrends = trendDirections;
      }
      // Compute YoY deltas
      const computeDelta = (arr) => {
        if (!arr || arr.length < 2) return null;
        const latest = arr[arr.length - 1];
        const first = arr[0];
        return { latest, first, change: Math.round((latest - first) * 100) / 100, changePct: first !== 0 ? Math.round(((latest - first) / first) * 1000) / 10 : 0 };
      };
      trendSeries.deltas = {
        readmission: computeDelta(trends.readmissionRate),
        revenue: computeDelta(trends.netRevenue),
        los: computeDelta(trends.averageLosDays)
      };
      base.analysisData = trendSeries;
      break;
    }
    case "summarize":
    default: {
      // Top alerts + opportunities + key metrics
      const topAlerts = kpiAlerts.slice(0, 3);
      const opportunities = [...serviceLines].sort((a, b) => (b.margin ?? 0) - (a.margin ?? 0)).slice(0, 3).map(s => ({ service: s.service, margin: s.margin, discharges: s.discharges }));
      const worstFacility = facilityScores[0] || null;
      const bestFacility = facilityScores[facilityScores.length - 1] || null;
      const gapsWorsening = careGaps.filter(g => g.trend === "up");
      base.analysisData = {
        topAlerts,
        opportunities,
        worstFacility,
        bestFacility,
        gapsWorsening,
        keyMetrics: {
          readmissionRate: kpis.readmissionRate,
          operatingMargin: kpis.operatingMargin,
          patientSatisfaction: kpis.patientSatisfaction,
          avgLos: kpis.averageLosDays
        },
        revenueCycle: {
          denialRate: revenueCycle.denialRate,
          daysInAr: revenueCycle.daysInAr,
          cleanClaims: revenueCycle.claimsCleanRate
        }
      };
      break;
    }
  }

  return base;
}

/* ─── Layer 3: Agent Response Builder (data-driven mock) ──────────────── */
function buildAgentResponse(data, intent, message, context, options = {}) {
  const kpis = data?.kpis || {};
  const ek = data?.executiveKpis || {};
  const trends = data?.trends || {};
  const months = trends.months || [];
  const facilities = data?.facilities || [];
  const serviceLines = data?.serviceLines || [];
  const cohorts = data?.populationHealth?.highRiskCohorts || [];
  const careGaps = data?.careGaps || [];
  const payerMix = data?.payerMix || [];
  const revenueCycle = data?.revenueCycle || {};
  const quality = data?.quality || [];
  const riskDist = data?.populationHealth?.riskDistribution || [];
  const equity = data?.populationHealth?.equity || [];
  const regions = data?.populationHealth?.regions || [];
  const ad = context.analysisData || {};

  const fmtPct = (v) => `${v ?? 0}%`;
  const fmtNum = (v) => v != null ? (typeof v === "number" && v >= 1000 ? v.toLocaleString() : String(v)) : "—";
  const fmtDollar = (v) => v != null ? `$${Number(v).toLocaleString()}` : "—";
  const changePfx = (v) => (v > 0 ? "+" : "") + v;

  // Rich KPI builder (matches frontend renderKpis status-bar format)
  const richKpi = (label, value, subtitle, changeText, target, status, barPct, targetPct, lowerIsBetter = false) => ({
    label, value, subtitle, changeText, target, status, barPct, targetPct, lowerIsBetter
  });
  const simpleKpi = (label, value) => ({ label, value, direction: "up", trendText: "" });

  // Infer driver & action for ranked entities
  const inferDriver = (entity) => {
    if (entity.readmissionRate > 10) return "High readmission rate";
    if (entity.margin < 0) return "Negative operating margin";
    if (entity.capacity > 85) return "Near capacity limits";
    if ((entity.qualityScore || entity.quality || 100) < 85) return "Below quality threshold";
    if (entity.riskScore > 75) return "Elevated risk score";
    return "Multiple factors";
  };
  const inferAction = (entity) => {
    if (entity.readmissionRate > 12) return "Initiate care transition audit";
    if (entity.readmissionRate > 10) return "Review discharge protocols";
    if (entity.margin < -2) return "Cost structure review needed";
    if (entity.margin < 0) return "Evaluate service line viability";
    if (entity.capacity > 90) return "Plan capacity expansion";
    if ((entity.qualityScore || entity.quality || 100) < 85) return "Schedule quality improvement review";
    if (entity.riskScore > 80) return "Escalate to care management";
    if (entity.riskScore > 70) return "Increase monitoring frequency";
    return "Continue standard monitoring";
  };

  let kpiStrip = [];
  let widgets = [];
  let answerText = "";
  let answerRich = null;

  switch (intent) {
    case "rank": {
      const ranked = ad.ranked || [];
      const total = ad.totalItems || ranked.length;
      const topN = ad.topN || 10;
      const isServiceLines = ranked.length > 0 && ranked[0]?.service != null;
      const isCohorts = ranked.length > 0 && ranked[0]?.cohort != null;
      const isCareGaps = ranked.length > 0 && ranked[0]?.gap != null;

      if (isCohorts) {
        const worst = ranked[0] || {};
        const avgReadm = Math.round(ranked.reduce((s, c) => s + (c.readmission ?? 0), 0) / (ranked.length || 1) * 10) / 10;
        const avgCost = Math.round(ranked.reduce((s, c) => s + (c.costPerMember ?? 0), 0) / (ranked.length || 1));
        kpiStrip = [
          richKpi("Total Cohorts", fmtNum(total), null, `Top ${topN} shown`, `${topN}`, "yellow", Math.round(topN / total * 100), 100),
          richKpi("Highest Readmission", fmtPct(worst.readmission ?? 0), worst.cohort, `Risk score ${worst.riskScore ?? 0}`, "< 15%", worst.readmission > 20 ? "red" : "yellow", Math.min(Math.round((worst.readmission ?? 0) / 30 * 100), 100), 50, true),
          richKpi("Avg Readmission", fmtPct(avgReadm), null, `Across ${ranked.length} cohorts`, "< 15%", avgReadm > 15 ? "red" : avgReadm > 12 ? "yellow" : "green", Math.min(Math.round(avgReadm / 30 * 100), 100), 50, true),
          richKpi("Avg Cost/Member", fmtDollar(avgCost), null, `Range $${((ranked[ranked.length-1]?.costPerMember ?? 0)/1000).toFixed(0)}k–$${((worst.costPerMember ?? 0)/1000).toFixed(0)}k`, "< $20,000", avgCost > 25000 ? "red" : "yellow", Math.min(Math.round(avgCost / 40000 * 100), 100), 50, true)
        ];
        widgets = [
          // Carousel charts
          { type: "bar", title: "Readmission Rate by Cohort", data: makeData({ labels: ranked.map(c => c.cohort), series: ranked.map(c => c.readmission ?? 0) }) },
          { type: "donut", title: "Cost Distribution by Cohort", data: makeData({ segments: ranked.map(c => ({ label: c.cohort, value: c.costPerMember ?? 0, color: null })) }) },
          { type: "scatter", title: "Risk vs Readmission", data: makeData({ points: ranked.map(c => ({ x: c.riskScore ?? 0, y: c.readmission ?? 0, label: c.cohort })) }) },
          { type: "treemap", title: "Cohort Size by Members", data: makeData({ segments: ranked.map(c => ({ label: c.cohort, value: c.members ?? 0, color: null })) }) },
          // Enriched ranked table
          { type: "table", title: `Top ${topN} High-Risk Cohorts — Outlier Review`, data: makeData({ columns: ["Cohort", "Members", "Risk Score", "Readmission", "Cost/Member", "Primary Driver", "Recommended Action"], rows: ranked.map(c => [c.cohort, c.members, c.riskScore, `${c.readmission}%`, fmtDollar(c.costPerMember), inferDriver(c), inferAction(c)]) }) }
        ];
        answerText = `Analyzed ${total} patient cohorts and surfaced the top ${ranked.length} by composite risk. ${worst.cohort} stands out with ${worst.readmission}% readmission and ${fmtDollar(worst.costPerMember)} cost per member — well above the system average of ${fmtPct(avgReadm)} readmission and ${fmtDollar(avgCost)} per member. ${ranked.length > 2 ? `The bottom chart and scatter plot show how risk scores correlate with readmission rates across cohorts — ` : ""}consider targeted care management for the highest-risk groups to reduce avoidable readmissions.`;
        answerRich = {
          headline: `${ranked.length} high-risk cohorts identified`,
          findings: [
            { label: "Highest Risk", text: `${worst.cohort} — ${worst.readmission}% readmission, ${fmtDollar(worst.costPerMember)}/member`, status: "red" },
            { label: "System Average", text: `Avg readmission ${fmtPct(avgReadm)} across ${ranked.length} cohorts`, status: avgReadm > 15 ? "red" : "yellow" },
            { label: "Cost Impact", text: `Avg cost/member ${fmtDollar(avgCost)}, range to ${fmtDollar(worst.costPerMember)}`, status: avgCost > 25000 ? "red" : "yellow" }
          ],
          context: `Top ${topN} of ${total} cohorts shown, ranked by composite risk score.`
        };
      } else if (isCareGaps) {
        const worseningCount = ranked.filter(g => g.trend === "up").length;
        const improvingCount = ranked.filter(g => g.trend === "down").length;
        const totalMembers = ranked.reduce((s, g) => s + (g.members ?? 0), 0);
        kpiStrip = [
          richKpi("Care Gaps", fmtNum(total), null, `${worseningCount} worsening`, "0", worseningCount > 2 ? "red" : "yellow", Math.round(worseningCount / total * 100), 0, true),
          richKpi("Total Members", fmtNum(totalMembers), null, `Across ${total} gaps`, "0", "yellow", 60, 0, true),
          richKpi("Worsening", fmtNum(worseningCount), null, `${ranked.filter(g => g.trend === "up").map(g => g.gap).join(", ").slice(0, 30)}`, "0", worseningCount > 0 ? "red" : "green", Math.round(worseningCount / total * 100), 0, true),
          richKpi("Improving", fmtNum(improvingCount), null, `${ranked.filter(g => g.trend === "down").map(g => g.gap).join(", ").slice(0, 30)}`, `${total}`, improvingCount >= total ? "green" : "yellow", Math.round(improvingCount / total * 100), 100)
        ];
        widgets = [
          { type: "bar", title: "Care Gaps by Affected Members", data: makeData({ labels: ranked.map(g => g.gap), series: ranked.map(g => g.members ?? 0) }) },
          { type: "donut", title: "Gap Distribution", data: makeData({ segments: ranked.map(g => ({ label: g.gap, value: g.members ?? 0, color: null })) }) },
          { type: "line", title: "Member Count Change", data: makeData({ labels: ranked.map(g => g.gap), series: ranked.map(g => g.members ?? 0) }) },
          { type: "table", title: "Care Gap Outlier Details", data: makeData({ columns: ["Gap", "Members", "Previous", "Change", "Trend", "Primary Driver", "Recommended Action"], rows: ranked.map(g => { const change = (g.members ?? 0) - (g.previousMembers ?? g.members ?? 0); return [g.gap, g.members, g.previousMembers ?? "—", changePfx(change), g.trend, g.trend === "up" ? "Screening compliance gap" : "Outreach program impact", g.trend === "up" ? "Expand outreach campaign" : "Continue current protocol"]; }) }) }
        ];
        answerText = `Tracking ${ranked.length} care gaps affecting ${fmtNum(totalMembers)} members total. ${worseningCount > 0 ? `${worseningCount} gap${worseningCount !== 1 ? "s are" : " is"} trending worse — ${ranked.filter(g => g.trend === "up").map(g => g.gap).slice(0, 2).join(" and ")} should be prioritized for outreach.` : "No gaps are currently worsening."} ${improvingCount > 0 ? `${improvingCount} gap${improvingCount !== 1 ? "s are" : " is"} improving, suggesting current interventions are working.` : ""} ${ranked[0]?.gap} has the largest affected population at ${fmtNum(ranked[0]?.members)} members. The charts below break down gap severity and member distribution.`;
        answerRich = {
          headline: `${ranked.length} care gaps tracked — ${worseningCount} worsening`,
          findings: [
            { label: "Most Affected", text: `${ranked[0]?.gap} — ${ranked[0]?.members} members`, status: "red" },
            { label: "Worsening", text: `${worseningCount} gaps trending up`, status: worseningCount > 0 ? "red" : "green" },
            { label: "Improving", text: `${improvingCount} gaps trending down`, status: improvingCount > 0 ? "green" : "yellow" }
          ],
          context: `${totalMembers} total members affected across ${total} care gaps.`
        };
      } else if (isServiceLines) {
        const avgMargin = Math.round(ranked.reduce((s, r) => s + (r.margin ?? 0), 0) / (ranked.length || 1) * 10) / 10;
        const totalDischarges = ranked.reduce((s, r) => s + (r.discharges ?? 0), 0);
        const negativeCount = ranked.filter(r => (r.margin ?? 0) < 0).length;
        kpiStrip = [
          richKpi("Service Lines", fmtNum(total), null, `${negativeCount} negative margin`, `${total}`, negativeCount > 3 ? "red" : "yellow", Math.round((total - negativeCount) / total * 100), 100),
          richKpi("Avg Margin", fmtPct(avgMargin), null, `Range ${ranked[0]?.margin ?? 0}% – ${ranked[ranked.length-1]?.margin ?? 0}%`, "> 3%", avgMargin < 0 ? "red" : avgMargin < 3 ? "yellow" : "green", Math.round(Math.max(avgMargin + 5, 0) / 15 * 100), 53),
          richKpi("Total Discharges", fmtNum(totalDischarges), null, `${ranked.length} service lines`, "—", "yellow", 70, 100),
          richKpi("Unprofitable Lines", fmtNum(negativeCount), null, ranked.filter(r => r.margin < 0).map(r => r.service).join(", ").slice(0, 40), "0", negativeCount > 0 ? "red" : "green", Math.round(negativeCount / total * 100), 0, true)
        ];
        widgets = [
          { type: "bar", title: "Service Line Margins (%)", data: makeData({ labels: ranked.map(s => s.service), series: ranked.map(s => s.margin ?? 0) }) },
          { type: "treemap", title: "Discharge Volume by Service Line", data: makeData({ segments: ranked.map(s => ({ label: s.service, value: s.discharges ?? 0, color: null })) }) },
          { type: "donut", title: "Discharge Mix", data: makeData({ segments: ranked.slice(0, 6).map(s => ({ label: s.service, value: s.discharges ?? 0, color: null })) }) },
          { type: "table", title: "Service Line Outlier Review", data: makeData({ columns: ["Service Line", "Discharges", "Margin", "Volume Share", "Primary Driver", "Recommended Action"], rows: ranked.map(s => { const share = Math.round((s.discharges ?? 0) / (totalDischarges || 1) * 1000) / 10; return [s.service, fmtNum(s.discharges), `${s.margin}%`, `${share}%`, s.margin < 0 ? "High cost structure" : s.margin > 5 ? "Strong payer mix" : "Volume-driven", s.margin < 0 ? "Review cost allocation" : s.margin > 5 ? "Expand capacity" : "Optimize throughput"]; }) }) }
        ];
        answerText = `Ranked ${ranked.length} of ${total} service lines by operating margin. ${negativeCount > 0 ? `${negativeCount} line${negativeCount !== 1 ? "s are" : " is"} operating at a loss — ${ranked.filter(r => r.margin < 0).slice(0, 2).map(r => r.service).join(" and ")} ${negativeCount > 2 ? "among others" : ""} need cost structure review.` : "All lines are margin-positive."} System average margin is ${fmtPct(avgMargin)} across ${fmtNum(totalDischarges)} total discharges. ${ranked[ranked.length - 1]?.margin > 5 ? `${ranked[ranked.length - 1]?.service} leads at ${ranked[ranked.length - 1]?.margin}% — a potential expansion opportunity.` : ""} The treemap below shows volume distribution to help weigh margin against scale.`;
        answerRich = {
          headline: `${ranked.length} service lines ranked — ${negativeCount} with negative margins`,
          findings: [
            { label: "Lowest Margin", text: `${ranked[0]?.service} at ${ranked[0]?.margin}%`, status: "red" },
            { label: "System Average", text: `Avg margin ${fmtPct(avgMargin)} across ${ranked.length} lines`, status: avgMargin < 0 ? "red" : avgMargin < 3 ? "yellow" : "green" },
            { label: "Volume", text: `${fmtNum(totalDischarges)} total discharges`, status: "yellow" }
          ],
          context: `${total} service lines total. Margin = (revenue − cost) / revenue.`
        };
      } else {
        // Facility ranking (default)
        const scores = context.facilityScores || [];
        const worst = scores[0] || {};
        const best = scores[scores.length - 1] || {};
        const avgScore = Math.round(scores.reduce((s, f) => s + f.composite, 0) / (scores.length || 1) * 10) / 10;
        const belowThreshold = scores.filter(f => f.composite < 90).length;
        kpiStrip = [
          richKpi("Facilities", fmtNum(facilities.length), null, `${belowThreshold} below threshold`, `${facilities.length}`, belowThreshold > 0 ? "yellow" : "green", Math.round((facilities.length - belowThreshold) / facilities.length * 100), 100),
          richKpi("Avg Composite", fmtNum(avgScore), "Quality + Safety + Readmission", `Range ${worst.composite} – ${best.composite}`, "> 90", avgScore >= 90 ? "green" : avgScore >= 85 ? "yellow" : "red", Math.round(avgScore / 100 * 100), 90),
          richKpi("Needs Review", worst.name || "—", null, `Score: ${worst.composite}`, "> 90", "red", Math.round(worst.composite / 100 * 100), 90),
          richKpi("Best Performer", best.name || "—", null, `Score: ${best.composite}`, "> 90", "green", Math.round(best.composite / 100 * 100), 90)
        ];
        // Prepare region data for facilities (infer from data)
        const regionNames = ["North", "East", "South", "West"];
        widgets = [
          { type: "bar", title: "Composite Clinical Scores", data: makeData({ labels: scores.map(f => f.name), series: scores.map(f => f.composite) }) },
          { type: "scatter", title: "Quality vs Margin", data: makeData({ points: scores.map(f => ({ x: f.quality, y: f.margin, label: f.name })) }) },
          { type: "donut", title: "Capacity Utilization", data: makeData({ segments: facilities.map(f => ({ label: f.name, value: f.capacity ?? 0, color: null })) }) },
          { type: "treemap", title: "Facility Revenue Share", data: makeData({ segments: facilities.filter(f => f.netRevenueMillion).map(f => ({ label: f.name, value: f.netRevenueMillion ?? 1, color: null })) }) },
          { type: "line", title: "Readmission Rate Trend", data: makeData({ labels: months, series: trends.readmissionRate || [] }) },
          // Enriched outlier table
          { type: "table", title: "Facility Outlier Review", data: makeData({ columns: ["Facility", "Region", "Capacity", "Quality", "Readmission", "Margin", "Primary Driver", "Recommended Action"], rows: scores.map((f, i) => [f.name, regionNames[i % regionNames.length], fmtPct(f.capacity), f.quality, fmtPct(f.readmissionRate), `${f.margin}%`, inferDriver(f), inferAction(f)]) }) }
        ];
        answerText = `Ranked ${scores.length} facilities by a composite score combining quality, safety, and readmission metrics. ${worst.name} scores lowest at ${worst.composite} — ${inferDriver(worst).toLowerCase()} — and should be prioritized for review. ${best.name} leads the system at ${best.composite}. ${belowThreshold > 0 ? `${belowThreshold} of ${facilities.length} facilities fall below the 90-point threshold (avg composite: ${avgScore}), suggesting a system-wide quality improvement opportunity.` : `All facilities are above the 90-point threshold — strong overall performance.`} The scatter plot below maps quality against margin to identify where operational efficiency may be lagging.`;
        answerRich = {
          headline: `${scores.length} facilities ranked by composite clinical score`,
          findings: [
            { label: "Needs Review", text: `${worst.name} scores lowest at ${worst.composite} — ${inferDriver(worst).toLowerCase()}`, status: "red" },
            { label: "Top Performer", text: `${best.name} leads at ${best.composite}`, status: "green" },
            { label: "Below Threshold", text: `${belowThreshold} of ${facilities.length} facilities score below 90`, status: belowThreshold > 2 ? "red" : "yellow" }
          ],
          context: `Composite = quality + safety + readmission weighted score. ${facilities.length} facilities total.`
        };
      }
      break;
    }

    case "investigate": {
      const trendData = ad.trendData || {};
      const cohortAnalysis = ad.cohortAnalysis || [];
      const qualityGaps = ad.qualityGaps || [];

      const topCohort = cohortAnalysis[0] || {};
      const readmTrend = trendData.readmissionRate || [];
      const revTrend = trendData.netRevenue || [];
      const losTrend = trendData.averageLosDays || [];
      const latestReadm = readmTrend[readmTrend.length - 1] ?? kpis.readmissionRate ?? 0;
      const prevReadm = readmTrend[0] ?? latestReadm;
      const readmChange = Math.round((latestReadm - prevReadm) * 100) / 100;
      const targetReadm = ek.hospitalizationRate?.target ?? 12;

      kpiStrip = [
        richKpi("Readmission Rate", fmtPct(latestReadm), null, `${changePfx(readmChange)}% over period`, `< ${targetReadm}%`, latestReadm > targetReadm ? "red" : latestReadm > targetReadm * 0.9 ? "yellow" : "green", Math.min(Math.round(latestReadm / 20 * 100), 100), Math.round(targetReadm / 20 * 100), true),
        richKpi("Top Driver", topCohort.cohort || "—", null, `Readmission: ${topCohort.readmission ?? 0}%`, "< 15%", (topCohort.readmission ?? 0) > 20 ? "red" : "yellow", Math.min(Math.round((topCohort.readmission ?? 0) / 30 * 100), 100), 50, true),
        richKpi("Quality Gaps", fmtNum(qualityGaps.length), null, qualityGaps.slice(0, 2).map(q => q.metric).join(", ").slice(0, 35) || "None", "0", qualityGaps.length > 2 ? "red" : qualityGaps.length > 0 ? "yellow" : "green", Math.round(qualityGaps.length / 5 * 100), 0, true),
        richKpi("Avg Cost/Member", fmtDollar(Math.round(cohortAnalysis.reduce((s, c) => s + (c.costPerMember ?? 0), 0) / (cohortAnalysis.length || 1))), null, `${cohortAnalysis.length} cohorts analyzed`, "< $20,000", "yellow", 60, 50, true)
      ];

      widgets = [
        // Carousel charts
        { type: "line", title: "Readmission Rate Trend (6mo)", data: makeData({ labels: trendData.months || months, series: readmTrend }) },
        { type: "bar", title: "Contributing Factors — Cohort Readmission", data: makeData({ labels: cohortAnalysis.slice(0, 6).map(c => c.cohort), series: cohortAnalysis.slice(0, 6).map(c => c.readmission) }) },
        { type: "scatter", title: "Cost vs Readmission Correlation", data: makeData({ points: cohortAnalysis.map(c => ({ x: c.costPerMember ?? 0, y: c.readmission ?? 0, label: c.cohort })) }) },
        { type: "donut", title: "Risk Score Distribution", data: makeData({ segments: cohortAnalysis.slice(0, 6).map(c => ({ label: c.cohort, value: c.riskScore ?? 0, color: null })) }) },
        { type: "line", title: "Net Revenue Trend ($M)", data: makeData({ labels: trendData.months || months, series: revTrend }) },
        // Enriched investigation table
        { type: "table", title: "Root Cause Analysis — Cohort Detail", data: makeData({ columns: ["Cohort", "Members", "Risk Score", "Readmission", "Cost/Member", "Δ Impact", "Primary Driver", "Recommended Action"], rows: cohortAnalysis.slice(0, 8).map(c => [c.cohort, fmtNum(c.members ?? 0), c.riskScore, `${c.readmission}%`, fmtDollar(c.costPerMember), c.readmission > 20 ? "High" : c.readmission > 15 ? "Medium" : "Low", inferDriver(c), inferAction(c)]) }) }
      ];
      answerText = `Current readmission rate sits at ${fmtPct(latestReadm)}, ${latestReadm > targetReadm ? `above the ${fmtPct(targetReadm)} target` : `within the ${fmtPct(targetReadm)} target`} — ${readmChange > 0 ? `up ${changePfx(readmChange)}%` : `down ${Math.abs(readmChange)}%`} over ${(trendData.months || months).length} months. Root cause analysis across ${cohortAnalysis.length} cohorts points to ${topCohort.cohort} as the primary driver at ${topCohort.readmission ?? 0}% readmission rate. ${qualityGaps.length > 0 ? `${qualityGaps.length} quality gap${qualityGaps.length !== 1 ? "s were" : " was"} identified${qualityGaps.length ? " (" + qualityGaps.slice(0, 2).map(q => q.metric).join(", ") + ")" : ""} that may be contributing.` : "No quality gaps were flagged."} The trend line and cohort breakdown below show where to focus intervention efforts.`;
      answerRich = {
        headline: `Readmission at ${fmtPct(latestReadm)} — ${readmChange > 0 ? "trending up" : "improving"} over period`,
        findings: [
          { label: "Primary Driver", text: `${topCohort.cohort} — ${topCohort.readmission ?? 0}% readmission rate`, status: (topCohort.readmission ?? 0) > 20 ? "red" : "yellow" },
          { label: "Trend", text: `${changePfx(readmChange)}% over ${(trendData.months || months).length} months`, status: readmChange > 0 ? "red" : "green" },
          { label: "Quality Gaps", text: `${qualityGaps.length} gap${qualityGaps.length !== 1 ? "s" : ""} identified${qualityGaps.length ? ": " + qualityGaps.slice(0, 2).map(q => q.metric).join(", ") : ""}`, status: qualityGaps.length > 2 ? "red" : qualityGaps.length > 0 ? "yellow" : "green" }
        ],
        context: `Root cause analysis across ${cohortAnalysis.length} cohorts. Target readmission < ${targetReadm}%.`
      };
      break;
    }

    case "compare": {
      const entities = ad.entities || [];
      const a = entities[0] || {};
      const b = entities[1] || {};
      const aName = a.name || a.service || "Entity A";
      const bName = b.name || b.service || "Entity B";
      const aMargin = a.margin ?? 0;
      const bMargin = b.margin ?? 0;
      const delta = Math.round((aMargin - bMargin) * 10) / 10;

      kpiStrip = [
        richKpi(aName, a.margin != null ? fmtPct(aMargin) : fmtNum(a.discharges ?? 0), null, `${a.discharges ? fmtNum(a.discharges) + " discharges" : ""}`, "> 3%", aMargin > 3 ? "green" : aMargin > 0 ? "yellow" : "red", Math.round(Math.max(aMargin + 5, 0) / 15 * 100), 53),
        richKpi(bName, b.margin != null ? fmtPct(bMargin) : fmtNum(b.discharges ?? 0), null, `${b.discharges ? fmtNum(b.discharges) + " discharges" : ""}`, "> 3%", bMargin > 3 ? "green" : bMargin > 0 ? "yellow" : "red", Math.round(Math.max(bMargin + 5, 0) / 15 * 100), 53),
        richKpi("Delta", `${changePfx(delta)}%`, null, `${aName} vs ${bName}`, "0%", delta > 0 ? "green" : "red", Math.round(Math.abs(delta) / 10 * 100), 50),
        simpleKpi("Category", ad.compareType || "—")
      ];

      // Build detailed comparison
      const compRows = [];
      if (a.discharges != null) compRows.push(["Discharges", fmtNum(a.discharges), fmtNum(b.discharges ?? 0), changePfx((a.discharges ?? 0) - (b.discharges ?? 0))]);
      if (a.margin != null) compRows.push(["Margin", fmtPct(aMargin), fmtPct(bMargin), `${changePfx(delta)}%`]);
      if (a.qualityScore != null) compRows.push(["Quality Score", fmtNum(a.qualityScore), fmtNum(b.qualityScore ?? 0), changePfx((a.qualityScore ?? 0) - (b.qualityScore ?? 0))]);
      if (a.readmissionRate != null) compRows.push(["Readmission", fmtPct(a.readmissionRate), fmtPct(b.readmissionRate ?? 0), `${changePfx(Math.round(((a.readmissionRate ?? 0) - (b.readmissionRate ?? 0)) * 10) / 10)}%`]);
      if (a.capacity != null) compRows.push(["Capacity", fmtPct(a.capacity), fmtPct(b.capacity ?? 0), `${changePfx((a.capacity ?? 0) - (b.capacity ?? 0))}%`]);
      if (compRows.length === 0) compRows.push(["Discharges", fmtNum(a.discharges ?? 0), fmtNum(b.discharges ?? 0), "—"]);

      widgets = [
        { type: "bar", title: `${aName} vs ${bName} — Key Metrics`, data: makeData({ labels: [aName, bName], series: [aMargin, bMargin] }) },
        { type: "donut", title: "Volume Share", data: makeData({ segments: [{ label: aName, value: a.discharges ?? 0, color: null }, { label: bName, value: b.discharges ?? 0, color: null }] }) },
        { type: "line", title: "System Readmission Trend", data: makeData({ labels: months, series: trends.readmissionRate || [] }) },
        { type: "table", title: `Head-to-Head Comparison`, data: makeData({ columns: ["Metric", aName, bName, "Delta"], rows: compRows }) }
      ];
      answerText = `Head-to-head comparison of ${aName} and ${bName} across ${compRows.length} metrics. ${aMargin > bMargin ? aName : bName} leads on margin at ${fmtPct(Math.max(aMargin, bMargin))} vs ${fmtPct(Math.min(aMargin, bMargin))} — a ${Math.abs(delta)}% gap.${a.discharges != null && b.discharges != null ? ` On volume, ${(a.discharges ?? 0) > (b.discharges ?? 0) ? aName : bName} handles more discharges (${fmtNum(Math.max(a.discharges ?? 0, b.discharges ?? 0))} vs ${fmtNum(Math.min(a.discharges ?? 0, b.discharges ?? 0))}).` : ""}${a.readmissionRate != null ? ` Readmission rates: ${aName} at ${fmtPct(a.readmissionRate)} vs ${bName} at ${fmtPct(b.readmissionRate ?? 0)}.` : ""} The table below breaks down each metric side-by-side.`;
      answerRich = {
        headline: `${aName} vs ${bName} — ${Math.abs(delta)}% margin gap`,
        findings: [
          { label: aName, text: `Margin ${fmtPct(aMargin)}${a.discharges ? ", " + fmtNum(a.discharges) + " discharges" : ""}`, status: aMargin > 3 ? "green" : aMargin > 0 ? "yellow" : "red" },
          { label: bName, text: `Margin ${fmtPct(bMargin)}${b.discharges ? ", " + fmtNum(b.discharges) + " discharges" : ""}`, status: bMargin > 3 ? "green" : bMargin > 0 ? "yellow" : "red" },
          { label: "Gap", text: `${aMargin > bMargin ? aName : bName} leads by ${Math.abs(delta)}%`, status: Math.abs(delta) > 3 ? "red" : "yellow" }
        ],
        context: `Head-to-head comparison on ${compRows.length} metrics. Category: ${ad.compareType || "general"}.`
      };
      break;
    }

    case "trend": {
      const trendMonths = ad.months || months;
      const deltas = ad.deltas || {};
      const readmDelta = deltas.readmission || {};
      const revDelta = deltas.revenue || {};
      const losDelta = deltas.los || {};
      const latestReadm = readmDelta.latest ?? kpis.readmissionRate ?? 0;
      const targetReadm = ek.hospitalizationRate?.target ?? 12;

      kpiStrip = [
        richKpi("Readmission", fmtPct(latestReadm), null, `${changePfx(readmDelta.change ?? 0)}% period`, `< ${targetReadm}%`, latestReadm > targetReadm ? "red" : "green", Math.min(Math.round(latestReadm / 20 * 100), 100), Math.round(targetReadm / 20 * 100), true),
        richKpi("Net Revenue", `$${(revDelta.latest ?? 0).toFixed(1)}M`, null, `${changePfx(revDelta.changePct ?? 0)}% growth`, "> $18M", (revDelta.latest ?? 0) > 18 ? "green" : "yellow", Math.round((revDelta.latest ?? 0) / 25 * 100), 72),
        richKpi("Avg LOS", `${(losDelta.latest ?? kpis.averageLosDays ?? 0).toFixed(1)} days`, null, `${changePfx(losDelta.change ?? 0)} days`, "< 4.0", (losDelta.latest ?? 5) <= 4 ? "green" : "yellow", Math.round((losDelta.latest ?? 4) / 6 * 100), 67, true),
        richKpi("Case Mix Index", `${(trends.caseMixIndex?.[trends.caseMixIndex.length - 1] ?? 0).toFixed(2)}`, null, `${trendMonths.length}-month trend`, "> 1.5", (trends.caseMixIndex?.[trends.caseMixIndex.length - 1] ?? 0) >= 1.5 ? "green" : "yellow", Math.round((trends.caseMixIndex?.[trends.caseMixIndex.length - 1] ?? 0) / 2 * 100), 75)
      ];

      widgets = [
        // Carousel charts
        { type: "line", title: "Readmission Rate Trend", data: makeData({ labels: trendMonths, series: ad.readmissionRate || trends.readmissionRate || [] }) },
        { type: "line", title: "Net Revenue Trend ($M)", data: makeData({ labels: trendMonths, series: ad.netRevenue || trends.netRevenue || [] }) },
        { type: "bar", title: "Average LOS by Month", data: makeData({ labels: trendMonths, series: ad.averageLosDays || trends.averageLosDays || [] }) },
        { type: "donut", title: "Current Payer Mix", data: makeData({ segments: payerMix.map(p => ({ label: p.payer, value: p.share, color: null })) }) },
        { type: "line", title: "Case Mix Index Trajectory", data: makeData({ labels: trendMonths, series: trends.caseMixIndex || [] }) },
        // Summary table
        { type: "table", title: "Trend Summary — Period Metrics", data: makeData({ columns: ["Metric", "Start", "Latest", "Change", "Target", "Status"], rows: [
          ["Readmission Rate", fmtPct(readmDelta.first ?? 0), fmtPct(readmDelta.latest ?? 0), `${changePfx(readmDelta.change ?? 0)}%`, `< ${targetReadm}%`, latestReadm <= targetReadm ? "On Track" : "Needs Attention"],
          ["Net Revenue ($M)", `$${(revDelta.first ?? 0).toFixed(1)}`, `$${(revDelta.latest ?? 0).toFixed(1)}`, `${changePfx(revDelta.changePct ?? 0)}%`, "> $18M", (revDelta.latest ?? 0) > 18 ? "On Track" : "Below Target"],
          ["Avg LOS (days)", (losDelta.first ?? 0).toFixed(1), (losDelta.latest ?? 0).toFixed(1), `${changePfx(losDelta.change ?? 0)}`, "< 4.0", (losDelta.latest ?? 5) <= 4 ? "On Track" : "Needs Attention"],
          ["Case Mix Index", (trends.caseMixIndex?.[0] ?? 0).toFixed(2), (trends.caseMixIndex?.[trends.caseMixIndex.length - 1] ?? 0).toFixed(2), changePfx(Math.round(((trends.caseMixIndex?.[trends.caseMixIndex.length - 1] ?? 0) - (trends.caseMixIndex?.[0] ?? 0)) * 100) / 100), "> 1.50", (trends.caseMixIndex?.[trends.caseMixIndex.length - 1] ?? 0) >= 1.5 ? "On Track" : "Below Target"]
        ] }) }
      ];

      answerText = `Over the past ${trendMonths.length} months (${trendMonths[0] || "start"} – ${trendMonths[trendMonths.length - 1] || "latest"}), the key trends are: readmission ${readmDelta.change > 0 ? "rose" : "fell"} by ${Math.abs(readmDelta.change ?? 0)}% to ${fmtPct(readmDelta.latest ?? 0)} ${(readmDelta.latest ?? 0) <= targetReadm ? "(on target)" : `(above ${fmtPct(targetReadm)} target)`}. Net revenue is at $${(revDelta.latest ?? 0).toFixed(1)}M, ${(revDelta.changePct ?? 0) > 0 ? "up" : "down"} ${Math.abs(revDelta.changePct ?? 0)}% over the period. Average length of stay sits at ${(losDelta.latest ?? 0).toFixed(1)} days${(losDelta.latest ?? 5) <= 4 ? " (within target)" : " (above 4.0 target)"}. The charts below let you drill into each metric's trajectory and spot inflection points.`;
      answerRich = {
        headline: `${trendMonths.length}-month trends — revenue ${(revDelta.changePct ?? 0) > 0 ? "growing" : "declining"}`,
        findings: [
          { label: "Readmission", text: `${fmtPct(readmDelta.latest ?? 0)} (${changePfx(readmDelta.change ?? 0)}%)`, status: (readmDelta.latest ?? 0) > targetReadm ? "red" : "green" },
          { label: "Revenue", text: `$${(revDelta.latest ?? 0).toFixed(1)}M (${changePfx(revDelta.changePct ?? 0)}%)`, status: (revDelta.latest ?? 0) > 18 ? "green" : "yellow" },
          { label: "Avg LOS", text: `${(losDelta.latest ?? 0).toFixed(1)} days (${changePfx(losDelta.change ?? 0)})`, status: (losDelta.latest ?? 5) <= 4 ? "green" : "yellow" }
        ],
        context: `Period: ${trendMonths[0] || "start"} — ${trendMonths[trendMonths.length - 1] || "latest"}. ${trendMonths.length} data points.`
      };
      break;
    }

    case "summarize":
    default: {
      const topAlerts = ad.topAlerts || [];
      const opps = ad.opportunities || [];
      const worstF = ad.worstFacility || {};
      const bestF = ad.bestFacility || {};
      const km = ad.keyMetrics || {};
      const rc = ad.revenueCycle || {};
      const gapsW = ad.gapsWorsening || [];

      const targetReadm = ek.hospitalizationRate?.target ?? 12;
      const targetMargin = 5;

      kpiStrip = [
        richKpi("Readmission", fmtPct(km.readmissionRate ?? 0), null, `Target < ${targetReadm}%`, `< ${targetReadm}%`, (km.readmissionRate ?? 0) <= targetReadm ? "green" : "red", Math.min(Math.round((km.readmissionRate ?? 0) / 20 * 100), 100), Math.round(targetReadm / 20 * 100), true),
        richKpi("Operating Margin", fmtPct(km.operatingMargin ?? 0), null, `Target ${targetMargin}%`, `${targetMargin}%`, (km.operatingMargin ?? 0) >= targetMargin ? "green" : (km.operatingMargin ?? 0) >= 3 ? "yellow" : "red", Math.round(Math.max((km.operatingMargin ?? 0) + 2, 0) / 12 * 100), Math.round((targetMargin + 2) / 12 * 100)),
        richKpi("Avg LOS", `${km.avgLos ?? 0} days`, null, `Target < 4.0`, "< 4.0 days", (km.avgLos ?? 5) <= 4 ? "green" : "yellow", Math.round((km.avgLos ?? 4) / 6 * 100), 67, true),
        richKpi("Satisfaction", `${km.patientSatisfaction ?? 0}/5`, null, `${topAlerts.length} alerts active`, "> 4.5", (km.patientSatisfaction ?? 0) >= 4.5 ? "green" : "yellow", Math.round((km.patientSatisfaction ?? 0) / 5 * 100), 90)
      ];

      // Alert rows with enriched columns
      const alertRows = topAlerts.map(a => {
        const name = a.metric.replace(/([A-Z])/g, " $1").trim();
        return [name, fmtNum(a.value), fmtNum(a.target), `${changePfx(a.gap)}`, a.lowerIsBetter ? "Lower is better" : "Higher is better", a.change != null ? changePfx(Math.round(a.change * 100) / 100) : "—", a.value > a.target * 1.2 || a.value < a.target * 0.8 ? "Immediate review" : "Monitor closely"];
      });
      if (gapsW.length) {
        gapsW.forEach(g => alertRows.push([`Care Gap: ${g.gap}`, fmtNum(g.members), "—", "—", "Worsening", `+${(g.members ?? 0) - (g.previousMembers ?? g.members)}`, "Expand outreach"]));
      }

      // Revenue cycle donut
      const rcSegments = [
        { label: "Clean Claims", value: rc.cleanClaims ?? revenueCycle.claimsCleanRate ?? 0, color: null },
        { label: "First Pass Yield", value: revenueCycle.firstPassYield ?? 0, color: null },
        { label: "Net Collection", value: revenueCycle.netCollectionRate ?? 0, color: null }
      ];

      widgets = [
        // Carousel charts
        { type: "line", title: "Readmission Rate Trend (6mo)", data: makeData({ labels: months, series: trends.readmissionRate || [] }) },
        { type: "bar", title: "Top Revenue Opportunities (Margin %)", data: makeData({ labels: opps.map(o => o.service), series: opps.map(o => o.margin) }) },
        { type: "donut", title: "Revenue Cycle Performance", data: makeData({ segments: rcSegments }) },
        { type: "treemap", title: "Service Line Volume", data: makeData({ segments: serviceLines.slice(0, 8).map(s => ({ label: s.service, value: s.discharges, color: null })) }) },
        { type: "scatter", title: "Facility Quality vs Margin", data: makeData({ points: facilities.map(f => ({ x: f.qualityScore ?? 0, y: f.margin ?? 0, label: f.name })) }) },
        // Enriched alerts table
        { type: "table", title: "Executive Action Items", data: makeData({ columns: ["Metric", "Actual", "Target", "Gap", "Direction", "Δ vs Prior", "Recommended Action"], rows: alertRows.length ? alertRows : [["All metrics on track", "—", "—", "—", "—", "—", "Continue monitoring"]] }) }
      ];

      const alertCount = topAlerts.length + gapsW.length;
      answerText = `Across ${facilities.length} facilities and ${serviceLines.length} service lines, ${alertCount} metric${alertCount !== 1 ? "s" : ""} need executive attention. ${worstF.name ? `${worstF.name} has the lowest composite score at ${worstF.composite} and should be prioritized for review. ` : ""}Key system metrics: readmission at ${fmtPct(km.readmissionRate ?? 0)}${(km.readmissionRate ?? 0) <= targetReadm ? " (on target)" : ` (above ${targetReadm}% target)`}, operating margin ${fmtPct(km.operatingMargin ?? 0)}, LOS ${km.avgLos ?? 0} days. ${opps[0] ? `${opps[0].service} stands out as the top margin opportunity at ${opps[0].margin}%.` : ""}${gapsW.length > 0 ? ` ${gapsW.length} care gap${gapsW.length !== 1 ? "s are" : " is"} trending worse — worth immediate review.` : ""} The dashboard below surfaces the action items and trends driving these numbers.`;
      {
        const richFindings = [];
        if (worstF.name) richFindings.push({ label: "Weakest Facility", text: `${worstF.name} — composite score ${worstF.composite}`, status: "red" });
        if (opps[0]) richFindings.push({ label: "Top Opportunity", text: `${opps[0].service} at ${opps[0].margin}% margin`, status: "green" });
        if (gapsW.length) richFindings.push({ label: "Care Gaps", text: `${gapsW.length} worsening gap${gapsW.length !== 1 ? "s" : ""}`, status: "red" });
        richFindings.push({ label: "Key Metrics", text: `Readmission ${fmtPct(km.readmissionRate ?? 0)}, margin ${fmtPct(km.operatingMargin ?? 0)}, LOS ${km.avgLos ?? 0}d`, status: (km.readmissionRate ?? 0) > targetReadm ? "yellow" : "green" });
        answerRich = {
          headline: `${alertCount} metric${alertCount !== 1 ? "s" : ""} flagged for executive attention`,
          findings: richFindings,
          context: `Executive summary across ${facilities.length} facilities, ${serviceLines.length} service lines.`
        };
      }
      break;
    }
  }

  return {
    kind: "both",
    message: `Agent analysis (${intent})`,
    answer_text: answerText,
    answer_rich: answerRich,
    widgets: options.skipWidgets ? [] : sanitizeWidgets(widgets),
    dashboard_mode: null,
    agent_kpis: kpiStrip
  };
}

function buildMockResponse(message, data, preferences, mode) {
  const text = String(message || "").toLowerCase();

  // Layer 7: Agent mode — use analytics engine + heuristic composite routing
  if (mode === "agent") {
    const intent = classifyIntent(message);
    const ctx = buildDataContext(data, intent, message);
    const response = buildAgentResponse(data, intent, message, ctx);
    const routing = selectCompositeHeuristic(message);
    response.composite_domain = routing.primary;
    response.supporting_composites = routing.supporting || [];
    response.relevant_widgets = routing.relevant_widgets || [];
    response.reasoning = buildHeuristicReasoning(message, intent, ctx, response.composite_domain);
    return response;
  }

  const isDashboardRequest =
    text.includes("widget") ||
    text.includes("dashboard") ||
    text.includes("chart") ||
    text.includes("kpi") ||
    text.includes("readmission") ||
    text.includes("payer") ||
    text.includes("facility") ||
    text.includes("benchmark") ||
    text.includes("margin") ||
    text.includes("los") ||
    text.includes("trend");

  const { hasPreference } = normalizePreferences(preferences);

  const dashboardMode = null;

  if (!isDashboardRequest && !hasPreference) {
    return {
      kind: "text",
      message: "Mock response mode",
      answer_text:
        "I can answer general questions once the OpenAI API call is enabled. In mock mode, I can only generate example dashboard widgets. If you'd like, ask me to create a KPI, trend line, payer mix bar chart, or a facility table.",
      widgets: null,
      dashboard_mode: dashboardMode
    };
  }

  if (hasPreference) {
    const preferred = buildPreferredWidget(data, preferences);
    if (preferred) {
      return {
        kind: "widgets",
        message: "Mock response mode",
        answer_text: "Generated with your selected data and visualization type.",
        widgets: sanitizeWidgets([preferred]),
        dashboard_mode: dashboardMode
      };
    }
  }

  const periods = data?.trends?.months || ["Aug", "Sep", "Oct", "Nov", "Dec", "Jan"];
  const readm = data?.trends?.readmissionRate || [11.2, 10.7, 10.1, 9.9, 9.8, 9.6];
  const payerArray = data?.payerMix || [
    { payer: "Medicare", share: 42 },
    { payer: "Medicaid", share: 28 },
    { payer: "Commercial", share: 24 },
    { payer: "Self Pay", share: 6 }
  ];
  const payer = Object.fromEntries(payerArray.map((p) => [p.payer, p.share]));
  const facilities = data?.facilities || [];

  const widgets = [];

  // Always return something useful so the UI doesn't look broken.
  widgets.push({
    type: "note",
    title: "AI Mode (Mock)",
    data: {
      value: null,
      trend: null,
      labels: null,
      series: null,
      columns: null,
      rows: null,
      notes: [
        "OpenAI API is not enabled yet (billing/trial credits).",
        "This is a local mock response so you can preview the experience.",
        "When you're ready, enable billing and set AI_MODE=openai."
      ]
    }
  });

  if (text.includes("readmission") || text.includes("trend") || text.includes("los")) {
    widgets.push({
      type: "line",
      title: "Readmission Rate Trend",
      data: {
        value: null,
        trend: null,
        labels: periods,
        series: readm,
        columns: null,
        rows: null,
        notes: null
      }
    });
  }

  if (text.includes("payer") || text.includes("mix")) {
    const labels = Object.keys(payer);
    const series = labels.map((k) => payer[k]);
    widgets.push({
      type: "bar",
      title: "Payer Mix (%)",
      data: {
        value: null,
        trend: null,
        labels,
        series,
        columns: null,
        rows: null,
        notes: null
      }
    });
  }

  if (text.includes("facility") || text.includes("benchmark") || text.includes("margin")) {
    widgets.push({
      type: "table",
      title: "Facility Benchmarks",
      data: {
        value: null,
        trend: null,
        labels: null,
        series: null,
        columns: ["Facility", "Quality", "Margin"],
        rows: facilities.slice(0, 6).map((f) => [f.name, f.qualityScore ?? f.quality, `${f.margin}%`]),
        notes: null
      }
    });
  }

  if (widgets.length === 1) {
    widgets.push(
      {
        type: "kpi",
        title: "Readmission Rate (Latest)",
        data: {
          value: `${readm[readm.length - 1] ?? 0}%`,
          trend: "Mocked from sample data",
          labels: null,
          series: null,
          columns: null,
          rows: null,
          notes: null
        }
      },
      {
        type: "bar",
        title: "Payer Mix (%)",
        data: {
          value: null,
          trend: null,
          labels: Object.keys(payer),
          series: Object.keys(payer).map((k) => payer[k]),
          columns: null,
          rows: null,
          notes: null
        }
      }
    );
  }

  return {
    kind: "both",
    message: "Mock response mode",
    answer_text:
      "I can generate real answers once the OpenAI API project has billing/trial credits enabled. For now, here are mocked widgets based on your prompt.",
    widgets: sanitizeWidgets(widgets),
    dashboard_mode: dashboardMode
  };
}

app.post("/api/ai", async (req, res) => {
  const { message, preferences, mode } = req.body || {};
  const data = req.body?.data && Object.keys(req.body.data).length ? req.body.data : loadBackendData();

  if (!message) {
    return res.status(400).json({ error: "Missing message" });
  }

  try {
    const { hasPreference } = normalizePreferences(preferences);
    const preferred = buildPreferredWidget(data, preferences);

    if (hasPreference && preferred) {
      return res.json({
        kind: "widgets",
        message: "Selection enforced",
        answer_text: "Generated with your selected data and visualization type.",
        widgets: [preferred],
        dashboard_mode: null
      });
    }

    // Agent mode: analytics engine + AI composite routing in parallel
    if (mode === "agent") {
      // Off-topic guardrail: fast heuristic check before expensive AI calls
      const alreadyClarified = message.includes(" — specifically:");
      if (isOffTopicHeuristic(message) && !alreadyClarified) {
        return res.json({
          kind: "off_topic",
          message: "I'm a healthcare analytics assistant — I work with clinical, financial, and operational data for your health system.",
          suggestions: [
            "Show me readmission trends",
            "Rank facilities by quality",
            "Revenue cycle overview"
          ]
        });
      }

      const routingPromise = selectCompositeWithAI(message);

      const intent = classifyIntent(message);
      const ctx = buildDataContext(data, intent, message);
      const response = buildAgentResponse(data, intent, message, ctx, { skipWidgets: true });

      const routing = await routingPromise;

      // AI-driven off-topic detection (from reasoning marker)
      const aiOffTopic = routing.reasoning?.[0]?.startsWith("OFF_TOPIC:");
      if (aiOffTopic) {
        return res.json({
          kind: "off_topic",
          message: "I'm a healthcare analytics assistant — I work with clinical, financial, and operational data for your health system.",
          suggestions: [
            "Show me readmission trends",
            "Rank facilities by quality",
            "Revenue cycle overview"
          ]
        });
      }

      // AI-driven clarification: return early so the frontend can show options
      // But never re-clarify if the user already answered a previous clarification
      if (routing.clarification && !alreadyClarified) {
        return res.json({
          kind: "clarification",
          clarification: routing.clarification,
          reasoning: routing.reasoning || []
        });
      }

      // If clarification was suppressed, fall back to heuristic routing
      const effectiveRouting = (routing.clarification && alreadyClarified)
        ? { ...selectCompositeHeuristic(message), reasoning: routing.reasoning }
        : routing;

      response.composite_domain = effectiveRouting.primary;
      response.supporting_composites = effectiveRouting.supporting || [];
      response.relevant_widgets = effectiveRouting.relevant_widgets || [];

      // AI-generated reasoning or data-driven fallback
      response.reasoning = effectiveRouting.reasoning || buildHeuristicReasoning(message, intent, ctx, response.composite_domain);
      console.log("[Agent] composite routing:", { query: message, primary: response.composite_domain, supporting: response.supporting_composites, relevant_widgets: response.relevant_widgets, intent });

      // AI-generated analytical summary (replaces hardcoded template)
      if (client && aiMode !== "mock") {
        try {
          const summaryResp = await client.responses.create({
            model: "gpt-4o-mini",
            input: [
              {
                role: "system",
                content:
                  "You are a healthcare BI analyst writing a brief for a hospital executive. " +
                  "Write 3–5 sentences that analyze the data, highlight what matters most, and point out what to look at on the dashboard below. " +
                  "Be specific with numbers from the provided data — never invent figures. " +
                  "Use **bold** (double asterisks) to highlight key numbers, metric names, and facility/service names — typically 3–6 bold spans per response. " +
                  "Break the text into 2–3 short paragraphs using blank lines between them. Each paragraph should be 1–2 sentences. " +
                  "Do not use bullet points, numbered lists, headings, or any other markdown besides **bold**. " +
                  "Do not start with 'I' or 'Here is'. Write in a confident, direct analytical tone."
              },
              {
                role: "user",
                content:
                  `User asked: "${message}"\n\n` +
                  `Analysis type: ${intent}\n` +
                  `Headline: ${response.answer_rich?.headline || ""}\n` +
                  `Data summary: ${response.answer_text}\n` +
                  `Context: ${response.answer_rich?.context || ""}\n` +
                  `Key findings: ${JSON.stringify(response.answer_rich?.findings || [])}`
              }
            ],
            temperature: 0.4,
            max_output_tokens: 300
          });
          const aiSummary = summaryResp.output_text?.trim();
          if (aiSummary) response.answer_text = aiSummary;
        } catch (e) {
          console.log("[Agent] Summary AI call failed, using template fallback:", e.message);
        }
      }

      return res.json(response);
    }

    const useMock = aiMode === "mock" || !client;
    if (useMock) {
      return res.json(buildMockResponse(message, data, preferences, mode));
    }

    const baseSystemPrompt =
      "You are a healthcare BI dashboard assistant embedded in a web dashboard. " +
      "Decide whether to respond with text, widgets, or both based on the user's request. " +
      "If the user asks general questions unrelated to the dashboard/data, respond with kind='text' and put the answer in answer_text; set widgets=null and dashboard_mode=null. " +
      "If the user asks for dashboard visuals/widgets, respond with kind='widgets' and set widgets to the widget array; set answer_text to a short explanation (or null). " +
      "If both are helpful, use kind='both'. " +
      "Return between 1-3 widgets depending on request complexity; simple KPI requests can be 1, trends/comparisons should include 2-3 supporting widgets. " +
      "If preferences are provided (data_key and viz_type), you MUST follow them. " +
      "When viz_type is not 'auto', output widgets of that type and set kind='widgets' or 'both'. " +
      "Do NOT use widget type 'kpi'. Use table or note instead. " +
      "IMPORTANT: answer_text must be written in plain, conversational language — 1-2 sentences max. " +
      "Never list raw numbers, never enumerate metrics with values. " +
      "Instead summarise what the data means in plain English (e.g. 'Revenue is trending up while readmissions are improving — overall a positive picture.'). " +
      "Return ONLY valid JSON that matches the schema. For any unused widget data fields, return null (not omitted).";

    const agentAddendum =
      " You are in agent mode — building an analytical dashboard. " +
      "Set dashboard_mode to null (you are building a custom analytical dashboard, not selecting a preset). " +
      "Build 3-6 widgets that directly answer the user's question using the pre-computed context. " +
      "Every number in your response MUST come from the provided context — do not invent data. " +
      "You may also return agent_kpis (array of {label, value} objects) to populate the KPI strip above the dashboard.";

    const systemPrompt = mode === "agent"
      ? baseSystemPrompt + agentAddendum
      : baseSystemPrompt + " Set dashboard_mode to null.";

    // For agent mode, send computed context instead of raw data
    let userContent;
    if (mode === "agent") {
      const intent = classifyIntent(message);
      const computedContext = buildDataContext(data, intent, message);
      userContent =
        `User request: ${message}\n\n` +
        `Intent: ${intent}\n` +
        `Period: ${computedContext.period}\n\n` +
        `Preferences: data_key=${preferences?.dataKey || "auto"}, viz_type=${
          preferences?.vizType || "auto"
        }\n\n` +
        `Computed Context: ${JSON.stringify(computedContext).slice(0, 4000)}`;
    } else {
      userContent =
        `User request: ${message}\n\n` +
        `Preferences: data_key=${preferences?.dataKey || "auto"}, viz_type=${
          preferences?.vizType || "auto"
        }\n\n` +
        `Data (JSON): ${JSON.stringify(data).slice(0, 6000)}`;
    }

    const response = await client.responses.create({
      model,
      input: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent }
      ],
      temperature: 0.2,
      // Responses API: structured output moved from `response_format` to `text.format`.
      text: {
        format: {
          type: "json_schema",
          name: "dashboard_response",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["kind", "message", "answer_text", "widgets", "dashboard_mode"],
            properties: {
              kind: { type: "string", enum: ["text", "widgets", "both"] },
              message: { type: "string" },
              answer_text: { type: ["string", "null"] },
              dashboard_mode: {
                type: ["string", "null"],
                enum: ["executive", "revenue", "operations", "quality", "population", null]
              },
              widgets: {
                type: ["array", "null"],
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: ["type", "title", "data"],
                  properties: {
                    type: {
                      type: "string",
                      enum: ["kpi", "line", "bar", "table", "note", "donut", "list", "scatter", "treemap"]
                    },
                    title: { type: "string" },
                    data: {
                      type: "object",
                      additionalProperties: false,
                      // OpenAI strict schema requires `required` to include every key in `properties`.
                      required: ["value", "trend", "labels", "series", "columns", "rows", "notes", "segments", "items", "points"],
                      properties: {
                        value: { type: ["string", "null"] },
                        trend: { type: ["string", "null"] },
                        labels: { type: ["array", "null"], items: { type: "string" } },
                        series: { type: ["array", "null"], items: { type: "number" } },
                        columns: { type: ["array", "null"], items: { type: "string" } },
                        rows: {
                          type: ["array", "null"],
                          items: {
                            type: "array",
                            items: { type: ["string", "number"] }
                          }
                        },
                        notes: { type: ["array", "null"], items: { type: "string" } },
                        segments: {
                          type: ["array", "null"],
                          items: {
                            type: "object",
                            additionalProperties: false,
                            required: ["label", "value", "color"],
                            properties: {
                              label: { type: "string" },
                              value: { type: "number" },
                              color: { type: ["string", "null"] }
                            }
                          }
                        },
                        items: {
                          type: ["array", "null"],
                          items: {
                            type: "object",
                            additionalProperties: false,
                            required: ["label", "value"],
                            properties: {
                              label: { type: "string" },
                              value: { type: "string" }
                            }
                          }
                        },
                        points: {
                          type: ["array", "null"],
                          items: {
                            type: "object",
                            additionalProperties: false,
                            required: ["x", "y", "label"],
                            properties: {
                              x: { type: "number" },
                              y: { type: "number" },
                              label: { type: "string" }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    const output = response.output_text;
    const parsed = JSON.parse(output);
    if (Array.isArray(parsed.widgets)) {
      parsed.widgets = sanitizeWidgets(parsed.widgets);
    }
    return res.json(parsed);
  } catch (error) {
    const status = error?.status || error?.response?.status;
    const code = error?.code || error?.error?.code;
    const msg =
      error?.message ||
      error?.error?.message ||
      "AI request failed. Check server logs for details.";

    console.error("AI request failed:", { status, code, msg });

    // If the user hasn't enabled billing, fall back to mock so the UI keeps working.
    if (String(code || "").includes("insufficient_quota") || status === 429) {
      return res.json(buildMockResponse(message, data, preferences, mode));
    }

    return res.status(500).json({ error: "AI request failed", message: msg });
  }
});

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
