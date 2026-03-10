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
  careGaps: "table"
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

function buildMockResponse(message, data, preferences) {
  const text = String(message || "").toLowerCase();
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

  if (!isDashboardRequest && !hasPreference) {
    return {
      kind: "text",
      message: "Mock response mode",
      answer_text:
        "I can answer general questions once the OpenAI API call is enabled. In mock mode, I can only generate example dashboard widgets. If you'd like, ask me to create a KPI, trend line, payer mix bar chart, or a facility table.",
      widgets: null
    };
  }

  if (hasPreference) {
    const preferred = buildPreferredWidget(data, preferences);
    if (preferred) {
      return {
        kind: "widgets",
        message: "Mock response mode",
        answer_text: "Generated with your selected data and visualization type.",
        widgets: sanitizeWidgets([preferred])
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
    widgets: sanitizeWidgets(widgets)
  };
}

app.post("/api/ai", async (req, res) => {
  const { message, data, preferences } = req.body || {};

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
        widgets: [preferred]
      });
    }

    const useMock = aiMode === "mock" || !client;
    if (useMock) {
      return res.json(buildMockResponse(message, data, preferences));
    }

    const systemPrompt =
      "You are a healthcare BI dashboard assistant embedded in a web dashboard. " +
      "Decide whether to respond with text, widgets, or both based on the user's request. " +
      "If the user asks general questions unrelated to the dashboard/data, respond with kind='text' and put the answer in answer_text; set widgets=null. " +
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

    const response = await client.responses.create({
      model,
      input: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content:
            `User request: ${message}\n\n` +
            `Preferences: data_key=${preferences?.dataKey || "auto"}, viz_type=${
              preferences?.vizType || "auto"
            }\n\n` +
            `Data (JSON): ${JSON.stringify(data).slice(0, 6000)}`
        }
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
            required: ["kind", "message", "answer_text", "widgets"],
            properties: {
              kind: { type: "string", enum: ["text", "widgets", "both"] },
              message: { type: "string" },
              answer_text: { type: ["string", "null"] },
              widgets: {
                type: ["array", "null"],
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: ["type", "title", "data"],
                  properties: {
                    type: {
                      type: "string",
                      enum: ["kpi", "line", "bar", "table", "note"]
                    },
                    title: { type: "string" },
                    data: {
                      type: "object",
                      additionalProperties: false,
                      // OpenAI strict schema requires `required` to include every key in `properties`.
                      required: ["value", "trend", "labels", "series", "columns", "rows", "notes"],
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
                        notes: { type: ["array", "null"], items: { type: "string" } }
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
      return res.json(buildMockResponse(message, data, preferences));
    }

    return res.status(500).json({ error: "AI request failed", message: msg });
  }
});

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`);
});
