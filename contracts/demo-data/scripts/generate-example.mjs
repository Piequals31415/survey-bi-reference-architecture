#!/usr/bin/env node
// Generates the example demo data package (contracts/demo-data/example/demo-data.json).
//
// The numbers are plausible but illustrative: they follow the simulator's categories
// (services/methods/packages/simulator) and the evaluation design, yet do NOT come from a
// pipeline run. The real export (#18) replaces this file and must validate against the
// same schema. Output is deterministic (fixed seed).

import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const outFile = path.resolve(here, "../example/demo-data.json");

// --- deterministic helpers -------------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let rand = mulberry32(20260);
const uniform = (lo, hi) => lo + (hi - lo) * rand();
const normal = () => {
  const u = Math.max(rand(), 1e-12);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
};
const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

// --- tenants ---------------------------------------------------------------------------

const TENANTS = [
  {
    id: "stadtwerke_musterstadt",
    name: "Stadtwerke Musterstadt",
    industry: "Energieversorgung",
    description:
      "Kommunaler Energieversorger mit rund 10 000 Haushaltskund:innen. Befragung zur Kundenzufriedenheit nach Tarifwechsel und Servicekontakt.",
    customers: 10000,
    invitationShare: 0.5,
    responseRate: 0.25,
    linkageConsent: 0.6,
    base: 3.42,
    rows: {
      key: "region",
      label: "Region",
      values: [
        ["Altstadt", 0.25, 0.1],
        ["Nordviertel", 0.25, 0.0],
        ["Südstadt", 0.2, -0.1],
        ["Westend", 0.2, 0.15],
        ["Gewerbepark", 0.1, -0.25],
      ],
    },
    cols: {
      key: "tariff",
      label: "Tarif",
      values: [
        ["Grundversorgung", 0.35, -0.4],
        ["Fix12", 0.25, 0.0],
        ["Fix24", 0.2, 0.2],
        ["Öko", 0.2, 0.3],
      ],
    },
    sources: [
      {
        id: "crm",
        name: "CRM Kundenstamm",
        system: "CRM",
        records: 10000,
        fields: [
          ["customer_no", "customer_key", "identifier", "hashed"],
          ["full_name", "name", "identifier", "dropped"],
          ["street", "address", "identifier", "dropped"],
          ["email", "email", "identifier", "dropped"],
          ["birth_date", "age_group", "quasi", "generalized"],
          ["district", "region", "quasi", "exported"],
          ["household_size", "household_size", "attribute", "exported"],
        ],
      },
      {
        id: "billing",
        name: "Abrechnung (ERP)",
        system: "ERP",
        records: 10000,
        fields: [
          ["customer_no", "customer_key", "identifier", "hashed"],
          ["iban", "bank_account", "identifier", "dropped"],
          ["tariff_code", "tariff", "quasi", "exported"],
          ["contract_start", "tenure_class", "quasi", "generalized"],
          ["annual_kwh", "consumption", "attribute", "exported"],
          ["annual_revenue_eur", "revenue", "attribute", "exported"],
          ["churn_flag", "churn", "attribute", "exported"],
        ],
      },
      {
        id: "portal",
        name: "Kundenportal",
        system: "Web",
        records: 6230,
        fields: [
          ["customer_no", "customer_key", "identifier", "hashed"],
          ["login_email", "email", "identifier", "dropped"],
          ["last_login", "portal_activity", "attribute", "generalized"],
          ["ip_address", "ip_address", "identifier", "dropped"],
        ],
      },
    ],
    survey: "Kundenzufriedenheit 2026",
  },
  {
    id: "online_shop",
    name: "Online-Shop GmbH",
    industry: "E-Commerce",
    description:
      "Online-Händler für Haushalt und Freizeit mit rund 24 000 aktiven Kund:innen. Nachkauf-Befragung zu Lieferung, Sortiment und Service.",
    customers: 24000,
    invitationShare: 0.25,
    responseRate: 0.23,
    linkageConsent: 0.52,
    base: 3.71,
    rows: {
      key: "segment",
      label: "Kundensegment",
      values: [
        ["Neukunde", 0.3, -0.15],
        ["Gelegenheit", 0.32, 0.0],
        ["Stammkunde", 0.28, 0.2],
        ["Premium", 0.1, 0.35],
      ],
    },
    cols: {
      key: "category",
      label: "Hauptkategorie",
      values: [
        ["Wohnen", 0.24, 0.05],
        ["Küche", 0.2, 0.1],
        ["Garten", 0.16, -0.05],
        ["Sport", 0.22, 0.0],
        ["Technik", 0.18, -0.2],
      ],
    },
    sources: [
      {
        id: "shop",
        name: "Shopsystem",
        system: "E-Commerce",
        records: 24000,
        fields: [
          ["account_id", "customer_key", "identifier", "hashed"],
          ["email", "email", "identifier", "dropped"],
          ["shipping_address", "address", "identifier", "dropped"],
          ["zip", "zip_region", "quasi", "generalized"],
          ["segment", "segment", "quasi", "exported"],
          ["year_of_birth", "age_group", "quasi", "generalized"],
        ],
      },
      {
        id: "erp",
        name: "Warenwirtschaft (ERP)",
        system: "ERP",
        records: 81250,
        fields: [
          ["account_id", "customer_key", "identifier", "hashed"],
          ["order_id", "order_key", "identifier", "dropped"],
          ["main_category", "category", "quasi", "exported"],
          ["order_value_eur", "revenue", "attribute", "exported"],
          ["returns", "return_rate", "attribute", "exported"],
        ],
      },
      {
        id: "newsletter",
        name: "Newsletter-Tool",
        system: "Marketing",
        records: 15110,
        fields: [
          ["email", "email", "identifier", "dropped"],
          ["opt_in_date", "newsletter_tenure", "attribute", "generalized"],
          ["open_rate", "engagement", "attribute", "exported"],
        ],
      },
    ],
    survey: "Nachkauf-Befragung Q3/2026",
  },
];

const ITEMS = [
  ["satisfaction_overall", "Gesamtzufriedenheit", "1–5"],
  ["nps", "Weiterempfehlung (NPS)", "0–10"],
  ["item_1", "Preis-Leistung", "1–5"],
  ["item_2", "Erreichbarkeit Service", "1–5"],
  ["item_3", "Verständlichkeit Rechnung", "1–5"],
  ["item_4", "Digitale Angebote", "1–5"],
  ["item_5", "Vertrauen", "1–5"],
];

const AGE_GROUPS = ["18–34", "35–49", "50–64", "65+"];
const AGE_SHARES = [0.22, 0.27, 0.29, 0.22];
const AGE_EFFECTS = [-0.12, -0.04, 0.05, 0.14];
const MODES = ["M1", "M2"];
const KS = [3, 5, 10];

// --- per-tenant fixed survey facts -------------------------------------------------------

function surveyFacts(t) {
  const invited = Math.round(t.customers * t.invitationShare);
  const started = Math.round(invited * (t.responseRate + 0.03));
  const completed = Math.round(invited * t.responseRate);
  const speeders = Math.round(completed * 0.05);
  const straightliners = Math.round(completed * 0.03);
  const attentionFailed = Math.round(completed * 0.012);
  const excluded =
    speeders + Math.round(straightliners * 0.6) + attentionFailed;
  const valid = completed - excluded;
  const linkageConsent = Math.round(valid * t.linkageConsent);
  const withdrawn = 7 + Math.floor(rand() * 6);
  const weeks = [0.38, 0.29, 0.21, 0.12];
  let cum = 0;
  const responsesByWeek = weeks.map((w, i) => {
    const n =
      i === weeks.length - 1 ? completed - cum : Math.round(completed * w);
    cum += n;
    return { week: `KW ${41 + i}`, responses: n, cumulative: cum };
  });
  return {
    invited,
    started,
    completed,
    speeders,
    straightliners,
    attentionFailed,
    excluded,
    valid,
    linkageConsent,
    withdrawn,
    responsesByWeek,
  };
}

// --- gate (secondary suppression) ----------------------------------------------------------

function applyGate(cells, k, rowValues, colValues) {
  const status = new Map(
    cells.map((c) => [`${c.row}|${c.col}`, c.n < k ? "primary" : "published"]),
  );
  const key = (r, c) => `${r}|${c}`;
  // Iterate until every row and column has either zero or at least two suppressed cells,
  // so that no suppressed value can be recomputed from published margins.
  let changed = true;
  while (changed) {
    changed = false;
    const lines = [
      ...rowValues.map((r) => colValues.map((c) => key(r, c))),
      ...colValues.map((c) => rowValues.map((r) => key(r, c))),
    ];
    for (const line of lines) {
      const suppressed = line.filter((id) => status.get(id) !== "published");
      if (suppressed.length === 1) {
        const candidates = line
          .filter((id) => status.get(id) === "published")
          .map((id) => cells.find((c) => key(c.row, c.col) === id))
          .sort((a, b) => a.n - b.n);
        if (candidates.length > 0) {
          status.set(key(candidates[0].row, candidates[0].col), "secondary");
          changed = true;
        }
      }
    }
  }
  return status;
}

// --- run ------------------------------------------------------------------------------------

function buildRun(t, facts, mode, k, seed, cellEffects, gateSeed) {
  const base =
    mode === "M1" ? facts.valid : Math.round(facts.linkageConsent * 0.978);
  const rowVals = t.rows.values.map((v) => v[0]);
  const colVals = t.cols.values.map((v) => v[0]);
  const deff = mode === "M1" ? 1.18 : 1.27;

  const rawCells = [];
  for (const [r, rShare, rEff] of t.rows.values) {
    for (const [c, cShare, cEff] of t.cols.values) {
      const ce = cellEffects[`${r}|${c}`];
      const n = Math.max(0, Math.round(base * rShare * cShare * ce.size));
      const mean =
        t.base + 0.85 * (rEff + cEff) + ce.noise + (mode === "M2" ? 0.03 : 0);
      const half = n > 1 ? (1.96 * 0.98 * Math.sqrt(deff)) / Math.sqrt(n) : 0;
      rawCells.push({
        row: r,
        col: c,
        n,
        mean: round(mean),
        ciLow: round(mean - half),
        ciHigh: round(mean + half),
      });
    }
  }
  const status = applyGate(rawCells, k, rowVals, colVals);
  const cells = rawCells.map((c) => {
    const s = status.get(`${c.row}|${c.col}`);
    return s === "published"
      ? { ...c, suppressed: false, reason: null }
      : {
          row: c.row,
          col: c.col,
          n: null,
          mean: null,
          ciLow: null,
          ciHigh: null,
          suppressed: true,
          reason: s,
        };
  });
  // Detail table rows x cols x age group, gate applied per age-group slice.
  const detail = [];
  AGE_GROUPS.forEach((a, ai) => {
    const slice = [];
    for (const [r, rShare, rEff] of t.rows.values) {
      for (const [c, cShare, cEff] of t.cols.values) {
        const ce = cellEffects[`${r}|${c}|${a}`];
        const n = Math.max(
          0,
          Math.round(base * rShare * cShare * AGE_SHARES[ai] * ce.size),
        );
        const mean = t.base + 0.85 * (rEff + cEff) + AGE_EFFECTS[ai] + ce.noise;
        const half = n > 1 ? (1.96 * 0.98 * Math.sqrt(deff)) / Math.sqrt(n) : 0;
        slice.push({
          row: r,
          col: c,
          n,
          mean: round(mean),
          ciLow: round(mean - half),
          ciHigh: round(mean + half),
        });
      }
    }
    const st = applyGate(slice, k, rowVals, colVals);
    for (const c of slice) {
      const s = st.get(`${c.row}|${c.col}`);
      detail.push(
        s === "published"
          ? { ...c, ageGroup: a, suppressed: false, reason: null }
          : {
              row: c.row,
              col: c.col,
              ageGroup: a,
              n: null,
              mean: null,
              ciLow: null,
              ciHigh: null,
              suppressed: true,
              reason: s,
            },
      );
    }
  });
  const detailSuppressed = detail.filter((c) => c.suppressed).length;
  const primary = cells.filter((c) => c.reason === "primary").length;
  const secondary = cells.filter((c) => c.reason === "secondary").length;

  const overall = t.base + 0.06 + (mode === "M2" ? 0.04 : 0);
  const se = (0.98 * Math.sqrt(deff)) / Math.sqrt(base);
  const top2 = 0.52 + (t.base - 3.42) * 0.3 + (mode === "M2" ? 0.012 : 0);
  const seTop2 = Math.sqrt((top2 * (1 - top2) * deff) / base);
  const nps = Math.round((t.base - 3.42) * 40 + 8 + (mode === "M2" ? 1 : 0));

  const kpis = [
    {
      id: "satisfaction_mean",
      label: "Gesamtzufriedenheit",
      unit: "score",
      scale: "1–5",
      value: round(overall),
      ciLow: round(overall - 1.96 * se),
      ciHigh: round(overall + 1.96 * se),
      n: base,
    },
    {
      id: "top2box",
      label: "Zufriedene (Top-2-Box)",
      unit: "share",
      scale: "%",
      value: round(top2, 3),
      ciLow: round(top2 - 1.96 * seTop2, 3),
      ciHigh: round(top2 + 1.96 * seTop2, 3),
      n: base,
    },
    {
      id: "nps",
      label: "Net Promoter Score",
      unit: "index",
      scale: "−100–100",
      value: nps,
      ciLow: nps - 5,
      ciHigh: nps + 5,
      n: base,
    },
    {
      id: "alpha",
      label: "Reliabilität (Cronbachs α)",
      unit: "coefficient",
      scale: "0–1",
      value: 0.81,
      ciLow: null,
      ciHigh: null,
      n: base,
    },
  ];

  const matched =
    mode === "M2" ? Math.round(facts.linkageConsent * 0.978) : null;
  const linkage =
    mode === "M1"
      ? {
          method: `Aggregat-Join über ${t.rows.label} × ${t.cols.label}`,
          candidates: facts.valid,
          matched: null,
          matchRate: null,
          unmatched: null,
        }
      : {
          method: "HMAC-SHA256 auf Kundennummer (Schlüssel beim Treuhänder)",
          candidates: facts.linkageConsent,
          matched,
          matchRate: round(matched / facts.linkageConsent, 3),
          unmatched: facts.linkageConsent - matched,
        };

  const itemMissing = ITEMS.map(([id, label]) => {
    const refused = Math.round(facts.valid * uniform(0.02, 0.06));
    return {
      item: id,
      label,
      refused,
      dontKnow:
        id === "nps" ? 0 : Math.round(facts.valid * uniform(0.01, 0.04)),
      notApplicable: id === "item_4" ? Math.round(facts.valid * 0.11) : 0,
      breakoff: Math.round(facts.valid * uniform(0.004, 0.012)),
    };
  });
  const imputedValues = itemMissing.reduce(
    (s, m) => s + m.refused + m.breakoff,
    0,
  );
  const auxiliary =
    mode === "M2"
      ? [
          t.rows.label,
          t.cols.label,
          "Altersgruppe",
          "Vertragslaufzeit",
          "Umsatz",
          "Paradaten",
        ]
      : [t.rows.label, t.cols.label, "Altersgruppe", "Paradaten"];

  const ts = (min) => {
    const d = new Date(Date.UTC(2026, 10, 3, 8, 0, 0) + min * 60000);
    return d.toISOString().replace(".000Z", "Z");
  };
  const runId = `${t.id}-${mode.toLowerCase()}-k${k}`;
  const cfgHash = ((seed * 2654435761) >>> 0).toString(16).padStart(8, "0");

  const S = (
    id,
    name,
    zone,
    rowsIn,
    rowsOut,
    durationMs,
    log,
    inputs,
    outputs,
  ) => ({
    id,
    name,
    zone,
    status: "ok",
    rowsIn,
    rowsOut,
    durationMs,
    log,
    lineage: { inputs, outputs, configHash: cfgHash, seed },
  });
  const srcRecords = t.sources.reduce((s, x) => s + x.records, 0);
  const pipeline = [
    S(
      "1",
      "Ingest",
      "A/B",
      srcRecords + facts.started,
      srcRecords + facts.started,
      1840,
      [
        `${t.sources.length} Quellen aus Zone A geladen (${srcRecords.toLocaleString("de-DE")} Datensätze)`,
        `${facts.started.toLocaleString("de-DE")} Befragungsdatensätze aus Zone B geladen`,
        "Rohdaten getrennt je Zone abgelegt (raw_a, raw_b)",
      ],
      ["quelle:" + t.sources.map((s) => s.id).join(","), "befragung:responses"],
      ["raw_a.*", "raw_b.responses"],
    ),
    S(
      "2",
      "Validierung",
      "A/B",
      facts.started,
      facts.valid,
      920,
      [
        `Schemaprüfung bestanden (${ITEMS.length} Items, ${t.sources.length} Quellschemas)`,
        `${facts.started - facts.completed} Abbrüche vor Mindestbearbeitung entfernt`,
        `${facts.speeders} Speeder, ${Math.round(facts.straightliners * 0.6)} Straightliner, ${facts.attentionFailed} Attention-Check-Fehler ausgeschlossen`,
      ],
      ["raw_b.responses"],
      ["valid_b.responses", "quality_report"],
    ),
    S(
      "3",
      "Harmonisierung",
      "A/B",
      facts.valid,
      facts.valid,
      610,
      [
        "Felder auf kanonisches Datenmodell abgebildet (Codebuch v1.3)",
        "Missing-Codes vergeben: −1 verweigert, −2 weiß nicht, −3 nicht zutreffend, −4 Abbruch",
        `${t.cols.label} und ${t.rows.label} auf gemeinsame Kategorien vereinheitlicht`,
      ],
      ["valid_b.responses", "raw_a.*"],
      ["canon_a.customers", "canon_b.responses"],
    ),
    S(
      "4",
      "Consent-Gate",
      "C",
      facts.valid,
      mode === "M1" ? facts.valid : facts.linkageConsent,
      140,
      [
        `${facts.withdrawn} Widerrufe vor dem Lauf berücksichtigt`,
        mode === "M1"
          ? "Modus M1: reguläre Befragungseinwilligung genügt, keine Personenverknüpfung"
          : `Modus M2: ${facts.linkageConsent} Fälle mit ausdrücklicher Verknüpfungseinwilligung`,
        "Zweckbindung „Kundenzufriedenheitsanalyse“ geprüft",
      ],
      ["canon_b.responses", "consent_register"],
      ["consented_b.responses"],
    ),
    S(
      "5",
      "Pseudonymisierung & Linkage",
      "A/B → C",
      mode === "M1" ? facts.valid : facts.linkageConsent,
      base,
      380,
      mode === "M1"
        ? [
            "Pseudonyme an der Quelle gebildet (HMAC-SHA256)",
            `Aggregat-Join über ${t.rows.label} × ${t.cols.label}: ${rowVals.length * colVals.length} Zellen`,
            "Keine Verknüpfung auf Personenebene",
          ]
        : [
            "Pseudonyme an der Quelle gebildet (HMAC-SHA256)",
            `${matched} von ${facts.linkageConsent} Pseudonymen zugeordnet (Match-Rate ${((100 * matched) / facts.linkageConsent).toLocaleString("de-DE", { maximumFractionDigits: 1 })} %)`,
            "Nicht zugeordnete Fälle markiert, Selektivität geprüft (χ² n. s.)",
          ],
      ["pseud_a.customers", "consented_b.responses"],
      ["linked_c.cases"],
    ),
    S(
      "6a",
      "Missing-Diagnose",
      "C",
      base,
      base,
      260,
      [
        `Item-Nonresponse 2,1–6,4 % je Item`,
        "Little's MCAR-Test: χ² = 48,3; df = 31; p = 0,025 → MCAR unplausibel",
        "Annahme dokumentiert: MAR (gegeben Hilfsvariablen)",
      ],
      ["linked_c.cases"],
      ["missing_report"],
    ),
    S(
      "6b",
      "Item-Imputation",
      "C",
      base,
      base,
      mode === "M2" ? 4120 : 3380,
      [
        `MICE (PMM), m = 20 Imputationen, ${imputedValues} Werte imputiert`,
        `Hilfsvariablen: ${auxiliary.join(", ")}`,
        "Nur Teilnehmende mit gültiger Einwilligung · jeder Wert mit Flag",
      ],
      ["linked_c.cases", "missing_report"],
      ["imputed_c.cases[1..20]"],
    ),
    S(
      "6c",
      "Gewichtung",
      "C",
      base,
      base,
      210,
      [
        `Raking auf ${t.rows.label}, ${t.cols.label}, Altersgruppe (Randverteilungen aus Zone A)`,
        "Konvergenz nach 7 Iterationen (Toleranz 1e-6)",
        `Designeffekt ${deff.toLocaleString("de-DE")}; effektive Fallzahl ${Math.round(base / deff)}`,
      ],
      ["imputed_c.cases[1..20]", "margins_a"],
      ["weighted_c.cases"],
    ),
    S(
      "6d",
      "Skalenbildung & Pooling",
      "C",
      base,
      base,
      330,
      [
        "NPS, Top-2-Box und Zufriedenheitsindex berechnet",
        "Cronbachs α = 0,81 (5 Items)",
        "Schätzer nach Rubins Regeln zusammengeführt",
      ],
      ["weighted_c.cases"],
      ["estimates_c"],
    ),
    S(
      "7",
      "Statistische Geheimhaltung",
      "C",
      rawCells.length + detail.length,
      rawCells.length + detail.length - primary - secondary - detailSuppressed,
      95,
      [
        `Schwellenwert k = min-n = ${k}`,
        `${primary} Zellen primär unterdrückt (n < ${k})`,
        `${secondary} Zellen sekundär unterdrückt (Schutz vor Rückrechnung über Randsummen)`,
        `Detailtabelle × Altersgruppe: ${detailSuppressed} von ${detail.length} Zellen unterdrückt`,
      ],
      ["estimates_c"],
      ["gate_output"],
    ),
    S(
      "8",
      "Bereitstellung",
      "D",
      rawCells.length + detail.length - primary - secondary - detailSuppressed,
      rawCells.length + detail.length - primary - secondary - detailSuppressed,
      170,
      [
        "Sternschema geladen: fact_satisfaction × dim_" +
          t.rows.key +
          " × dim_" +
          t.cols.key,
        "Semantic Layer aktualisiert (4 Kennzahlen mit Konfidenzintervall)",
        "R1-Prüfung: keine personenbezogenen Spalten, keine Zelle < k",
      ],
      ["gate_output"],
      ["mart_d.fact_satisfaction"],
    ),
  ];

  const audit = [
    [
      0,
      "Plattform",
      "run.started",
      `Lauf ${runId} gestartet (Konfiguration ${cfgHash}, Seed ${seed})`,
    ],
    [
      1,
      "Unternehmen",
      "export.received",
      `Pseudonymisierter Export aus Zone A empfangen`,
    ],
    [
      2,
      "Marktforschung",
      "export.received",
      `Pseudonymisierter Export aus Zone B empfangen`,
    ],
    [
      3,
      "Treuhänder",
      "consent.checked",
      `Einwilligungsregister geprüft, ${facts.withdrawn} Widerrufe angewendet`,
    ],
    [
      4,
      "Treuhänder",
      "linkage.completed",
      mode === "M1"
        ? "Aggregat-Join abgeschlossen"
        : `Linkage abgeschlossen, Match-Rate ${linkage.matchRate}`,
    ],
    [9, "Methoden-Service", "methods.completed", "Stufen 6a–6d abgeschlossen"],
    [
      10,
      "Treuhänder",
      "gate.passed",
      `Privacy Gate: ${primary + secondary + detailSuppressed} von ${rawCells.length + detail.length} Zellen unterdrückt`,
    ],
    [11, "Plattform", "mart.published", "Data Mart in Zone D veröffentlicht"],
  ].map(([m, actor, action, detail]) => ({
    timestamp: ts(m),
    actor,
    action,
    detail,
  }));

  // Synthetic small table for the gate explanation: rows x age groups.
  const gateRand = mulberry32(gateSeed);
  const gateBefore = [];
  for (const r of rowVals) {
    for (const a of AGE_GROUPS) {
      const n = Math.floor(gateRand() * 16) + (gateRand() < 0.3 ? 0 : 3);
      gateBefore.push({
        row: r,
        col: a,
        n,
        mean: round(2.6 + gateRand() * 1.8),
      });
    }
  }
  const gStatus = applyGate(gateBefore, k, rowVals, AGE_GROUPS);
  const gateAfter = gateBefore.map((c) => {
    const s = gStatus.get(`${c.row}|${c.col}`);
    return s === "published"
      ? { ...c, status: s }
      : { row: c.row, col: c.col, n: null, mean: null, status: s };
  });

  return {
    id: runId,
    config: {
      mode,
      k,
      minN: k,
      imputation: "MICE (PMM), m = 20",
      weighting: `Raking (${t.rows.label}, ${t.cols.label}, Altersgruppe)`,
      seed,
      configHash: cfgHash,
    },
    zoneA: {
      export: {
        records: t.customers,
        pseudonym: "HMAC-SHA256(customer_key)",
        droppedFields: t.sources
          .flatMap((s) => s.fields)
          .filter((f) => f[3] === "dropped").length,
      },
    },
    zoneB: {
      quality: {
        speeders: facts.speeders,
        straightliners: facts.straightliners,
        attentionFailed: facts.attentionFailed,
        excluded: facts.excluded,
      },
    },
    zoneC: {
      consentRegister: {
        valid: facts.valid,
        linkageConsent: facts.linkageConsent,
        withdrawn: facts.withdrawn,
        byPurpose: [
          { purpose: "Kundenzufriedenheitsanalyse", consents: facts.valid },
          {
            purpose: "Verknüpfung mit Kundendaten",
            consents: facts.linkageConsent,
          },
        ],
      },
      linkage,
      missing: {
        items: itemMissing,
        littleMcar: { chi2: 48.3, df: 31, p: 0.025 },
        assumption: "MAR",
      },
      imputation: { method: "MICE (PMM)", m: 20, imputedValues, auxiliary },
      weighting: {
        method: "Raking",
        margins: [t.rows.label, t.cols.label, "Altersgruppe"],
        iterations: 7,
        converged: true,
        designEffect: deff,
        effectiveN: Math.round(base / deff),
        weightRange: [
          round(0.41 + uniform(-0.05, 0.05)),
          round(2.86 + uniform(-0.2, 0.2)),
        ],
      },
      audit,
      subjectRequests: [
        {
          id: "BA-2026-014",
          type: "Auskunft",
          received: "2026-10-12",
          status: "erledigt",
        },
        {
          id: "BA-2026-017",
          type: "Widerruf",
          received: "2026-10-19",
          status: "erledigt",
        },
        {
          id: "BA-2026-021",
          type: "Löschung",
          received: "2026-10-28",
          status: "in Bearbeitung",
        },
      ],
    },
    zoneD: { kpis, cells, detail, analysisBase: base },
    pipeline,
    gate: {
      k,
      quasiIdentifiers: [t.rows.label, "Altersgruppe"],
      rows: rowVals,
      cols: AGE_GROUPS,
      before: gateBefore,
      after: gateAfter,
    },
  };
}

function buildTenant(t, tenantIndex) {
  const facts = surveyFacts(t);
  const cellEffects = {};
  for (const [r] of t.rows.values) {
    for (const [c] of t.cols.values) {
      cellEffects[`${r}|${c}`] = {
        size: Math.exp(normal() * 0.35),
        noise: normal() * 0.08,
      };
      AGE_GROUPS.forEach((a) => {
        cellEffects[`${r}|${c}|${a}`] = {
          size: Math.exp(normal() * 0.6),
          noise: normal() * 0.15,
        };
      });
    }
  }
  const runs = [];
  MODES.forEach((mode, mi) => {
    KS.forEach((k, ki) =>
      runs.push(
        buildRun(
          t,
          facts,
          mode,
          k,
          42 + tenantIndex * 100 + mi * 10 + ki,
          cellEffects,
          900 + tenantIndex,
        ),
      ),
    );
  });
  const fieldRows = t.sources.flatMap((s) =>
    s.fields.map(([field, canonical, role, treatment]) => ({
      source: s.id,
      field,
      canonical,
      role,
      personal: role !== "attribute",
      treatment,
    })),
  );
  return {
    id: t.id,
    name: t.name,
    industry: t.industry,
    description: t.description,
    dimensions: {
      rows: {
        key: t.rows.key,
        label: t.rows.label,
        values: t.rows.values.map((v) => v[0]),
      },
      cols: {
        key: t.cols.key,
        label: t.cols.label,
        values: t.cols.values.map((v) => v[0]),
      },
    },
    zoneA: {
      sources: t.sources.map(({ id, name, system, records }) => ({
        id,
        name,
        system,
        records,
      })),
      fields: fieldRows,
      customers: t.customers,
    },
    zoneB: {
      survey: {
        title: t.survey,
        fieldStart: "2026-10-05",
        fieldEnd: "2026-11-01",
        invited: facts.invited,
        started: facts.started,
        completed: facts.completed,
        valid: facts.valid,
      },
      responsesByWeek: facts.responsesByWeek,
      consent: {
        survey: facts.valid,
        linkage: facts.linkageConsent,
        withdrawn: facts.withdrawn,
      },
      items: ITEMS.map(([id, label, scale]) => ({ id, label, scale })),
      consentTexts: [
        {
          version: "v2.1",
          purpose: "Teilnahme an der Befragung",
          validFrom: "2026-01-15",
        },
        {
          version: "v1.4",
          purpose: "Verknüpfung mit Kundendaten (pseudonymisiert)",
          validFrom: "2026-03-01",
        },
      ],
    },
    runs,
  };
}

// --- evaluation (illustrative, consistent with H1–H6) --------------------------------------

function buildEvaluation() {
  rand = mulberry32(777);
  const methods = ["CC", "Hot-Deck", "MICE ohne CRM", "MICE mit CRM"];
  const biasBase = {
    MCAR: [0.004, 0.003, 0.002, 0.001],
    MAR: [0.118, 0.071, 0.052, 0.012],
    MNAR: [0.196, 0.152, 0.139, 0.088],
  };
  const rmseBase = {
    MCAR: [0.041, 0.039, 0.036, 0.029],
    MAR: [0.124, 0.08, 0.063, 0.031],
    MNAR: [0.2, 0.158, 0.146, 0.097],
  };
  const blockA = [];
  for (const mech of ["MCAR", "MAR", "MNAR"]) {
    methods.forEach((method, i) => {
      for (const weighting of [false, true]) {
        const wf = weighting
          ? mech === "MAR"
            ? 0.45
            : mech === "MNAR"
              ? 0.8
              : 1
          : 1;
        const wfi = method === "MICE mit CRM" && weighting ? 0.9 : wf;
        for (const [estimand, scale] of [
          ["θ1", 1],
          ["θ2", 0.11],
        ]) {
          const bias =
            biasBase[mech][i] * wfi * scale + normal() * 0.002 * scale;
          const rmse = Math.max(
            Math.abs(bias),
            rmseBase[mech][i] * Math.sqrt(wfi) * scale,
          );
          const cov =
            mech === "MCAR"
              ? 0.945 + uniform(-0.006, 0.004)
              : mech === "MAR"
                ? Math.min(
                    0.952,
                    0.95 -
                      (Math.abs(bias) / scale) * 4.2 +
                      uniform(-0.004, 0.004),
                  )
                : Math.min(
                    0.9,
                    0.93 -
                      (Math.abs(bias) / scale) * 3.6 +
                      uniform(-0.01, 0.01),
                  );
          blockA.push({
            mechanism: mech,
            method,
            weighting,
            estimand,
            bias: round(bias, 4),
            rmse: round(rmse, 4),
            coverage: round(Math.max(0.2, cov), 3),
            mcseBias: round((rmse / Math.sqrt(1000)) * 1.0, 4),
            mcseCoverage: round(Math.sqrt((cov * (1 - cov)) / 1000), 4),
          });
        }
      }
    });
  }
  const blockB = [];
  for (const mode of ["M1", "M2"]) {
    for (const k of [3, 5, 10]) {
      for (const method of [
        "CC",
        mode === "M1" ? "MICE ohne CRM" : "MICE mit CRM",
      ]) {
        const sup =
          { 3: 0.06, 5: 0.12, 10: 0.27 }[k] *
          (mode === "M2" ? 1.55 : 1) *
          (method === "CC" ? 1.08 : 1);
        blockB.push({
          mode,
          k,
          method,
          suppressedShare: round(Math.min(0.75, sup + uniform(-0.01, 0.01)), 3),
          informationLoss: round(0.02 + sup * 0.18, 3),
          disclosureWithGate: k >= 5 ? 0 : round(uniform(0.0008, 0.0024), 4),
          disclosureWithoutGate: round(
            (mode === "M2" ? 0.142 : 0.091) + uniform(-0.01, 0.01),
            3,
          ),
        });
      }
    }
  }
  const hypotheses = [
    [
      "H1",
      "Unter MAR reduziert MICE mit CRM-Hilfsvariablen den Bias gegenüber CC und gegenüber MICE ohne CRM.",
      "Bias θ₁, θ₂, θ₃ in Block A, MAR",
      "supported",
    ],
    [
      "H2",
      "Unter MCAR sind alle Verfahren annähernd unverzerrt; CRM-gestützte Imputation verbessert vor allem den RMSE.",
      "Bias und RMSE, MCAR",
      "supported",
    ],
    [
      "H3",
      "Unter MNAR verringert CRM-gestützte Imputation den Bias nur teilweise; keine Methode erreicht die nominale Abdeckung.",
      "Bias und Abdeckung, MNAR",
      "supported",
    ],
    [
      "H4",
      "Raking allein reduziert den Bias unter MAR deutlich, aber weniger als MICE mit CRM.",
      "Bias, MAR, Gewichtung ja/nein",
      "supported",
    ],
    [
      "H5",
      "Mit Privacy Gate bleibt die Offenlegungsrate für k ≥ 5 bei null – auch nach CRM-gestützter Imputation.",
      "Offenlegungsrate, Block B",
      "supported",
    ],
    [
      "H6",
      "Der Anteil unterdrückter Zellen steigt mit k und ist in M2 höher als in M1.",
      "Anteil unterdrückter Zellen, Block B",
      "supported",
    ],
  ].map(([id, statement, test, verdict]) => ({ id, statement, test, verdict }));
  return {
    tenant: "stadtwerke_musterstadt",
    replications: { blockA: 1000, blockB: 200 },
    blockA,
    blockB,
    hypotheses,
  };
}

const data = {
  $schema: "../demo-data.schema.json",
  meta: {
    schemaVersion: "1.0.0",
    generatedAt: "2026-11-30T00:00:00Z",
    source: "example",
    generator: "contracts/demo-data/scripts/generate-example.mjs",
  },
  tenants: TENANTS.map(buildTenant),
  evaluation: buildEvaluation(),
};

writeFileSync(outFile, JSON.stringify(data, null, 1) + "\n");
console.log(
  `wrote ${path.relative(process.cwd(), outFile)} (${(JSON.stringify(data).length / 1024).toFixed(0)} KiB)`,
);
