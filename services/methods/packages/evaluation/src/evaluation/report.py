"""Tables, figures, hypothesis checks and the JSON export for the web frontend."""

from __future__ import annotations

import json
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402

from evaluation.design import (  # noqa: E402
    BASE_SEED,
    ESTIMAND_LABELS,
    K_VALUES,
    MECHANISMS,
    METHOD_LABELS,
    METHODS,
    MODES,
    SIMULATOR,
    SOURCES,
    FixedParameters,
    PlasmodeParameters,
    RunSettings,
    Source,
)
from evaluation.metrics import block_a_metrics, block_b_metrics, summarise_theta3  # noqa: E402

TENANT = SIMULATOR.tenant
WEB_EXPORT = Path("web") / "evaluation.json"
"""Path of the frontend export relative to the results directory (used by the demo export)."""
WALKTHROUGH_REPS = 5
"""Replications (MAR) shown step by step in the web view."""

DATA_SOURCES = {
    "simulator": {
        "kind": "synthetic",
        "description": (
            "Fiktiver Mandant Stadtwerke Musterstadt mit 10 000 Kund:innen aus dem eigenen "
            "Simulator. Alle Werte, auch die Zusammenhänge, folgen einem angenommenen Modell."
        ),
        "target": {
            "variable": "satisfaction_overall",
            "label": "Gesamtzufriedenheit",
            "scaleMin": 1,
            "scaleMax": 5,
            "topBox": "Top-2-Box: Bewertung 4 oder 5",
        },
        "roles": [
            {"role": "Segmente (θ₃)", "value": "Region (5) × Tarif (4) = 20 Segmente"},
            {
                "role": "Merkmale aus dem Fragebogen (M1)",
                "value": "Region, Tarif, Altersgruppe, Vertragslaufzeit-Klasse",
            },
            {
                "role": "CRM-Merkmale (nur M2)",
                "value": "Alter, Vertragslaufzeit in Monaten, Verbrauch",
            },
            {"role": "Raking", "value": "Region, Tarif, Altersgruppe"},
            {"role": "weitere Antworten", "value": "NPS, fünf Likert-Items"},
        ],
    },
    "gss": {
        "kind": "real",
        "description": (
            "Echte Befragte des General Social Survey (USA) 1972–2024. Sie bilden die "
            "Grundgesamtheit: Ihre echten Antworten sind die Wahrheit. Simuliert werden nur "
            "Einladung, Teilnahme, Einwilligung und Lücken."
        ),
        "target": {
            "variable": "satfin",
            "label": "Zufriedenheit mit der finanziellen Lage",
            "scaleMin": 1,
            "scaleMax": 3,
            "topBox": "Top-Box: „pretty well satisfied“ (3)",
        },
        "roles": [
            {
                "role": "Segmente (θ₃)",
                "value": "Region (4 Census-Regionen) × Bildungsabschluss (5) = 20 Segmente",
            },
            {
                "role": "Merkmale aus dem Fragebogen (M1)",
                "value": "Region, Bildungsabschluss, Altersgruppe, Einkommensklasse, Geschlecht",
            },
            {
                "role": "CRM-Merkmale (nur M2)",
                "value": "Alter, Schuljahre, Familieneinkommen (konstante Dollar)",
            },
            {"role": "Raking", "value": "Region, Bildungsabschluss, Altersgruppe, Geschlecht"},
            {
                "role": "weitere Antworten",
                "value": "happy, finrela, finalter, class (echte GSS-Antworten)",
            },
        ],
        "license": (
            "Frei herunterladbar nach den Nutzungsbedingungen von NORC; keine offene Lizenz "
            "für die Weitergabe. Die Rohdaten liegen deshalb nicht im Repository."
        ),
    },
}

STATEMENTS = {
    "H1": (
        "Unter MAR reduziert MICE mit CRM-Hilfsvariablen den Bias gegenüber CC und gegenüber "
        "MICE ohne CRM.",
        "Bias θ₁, θ₂, θ₃ in Block A, MAR",
    ),
    "H2": (
        "Unter MCAR sind alle Verfahren annähernd unverzerrt; CRM-gestützte Imputation "
        "verbessert vor allem den RMSE.",
        "Bias und RMSE, MCAR",
    ),
    "H3": (
        "Unter MNAR verringert CRM-gestützte Imputation den Bias nur teilweise; keine Methode "
        "erreicht die nominale Abdeckung.",
        "Bias und Abdeckung, MNAR",
    ),
    "H4": (
        "Raking allein reduziert den Bias unter MAR deutlich, aber weniger als MICE mit CRM, "
        "weil nur Randverteilungen genutzt werden.",
        "Bias, MAR, Gewichtung ja/nein",
    ),
    "H5": (
        "Mit Privacy Gate bleibt die Offenlegungsrate für k ≥ 5 bei null – auch nach "
        "CRM-gestützter Imputation. Ohne Gate ist sie deutlich größer als null.",
        "Offenlegungsrate, Block B",
    ),
    "H6": (
        "Der Anteil unterdrückter Zellen steigt mit k und ist in M2 höher als in M1, weil nur "
        "Teilnehmende mit Einwilligung verknüpft werden.",
        "Anteil unterdrückter Zellen, Block B",
    ),
}


# --------------------------------------------------------------------------- block A


def summary_a(metrics: pd.DataFrame) -> pd.DataFrame:
    """θ1, θ2 and the θ3 summary per condition."""
    overall = metrics[metrics.estimand != "theta3"]
    return pd.concat([overall, summarise_theta3(metrics)], ignore_index=True).sort_values(
        ["mechanism", "weighting", "method", "estimand"],
        key=lambda s: s.map(_order) if s.name in ("mechanism", "method") else s,
        ignore_index=True,
    )


def _order(value):
    for seq in (MECHANISMS, METHODS):
        if value in seq:
            return seq.index(value)
    return value


def _get(summary: pd.DataFrame, mechanism, method, weighting, estimand) -> pd.Series:
    sel = summary[
        (summary.mechanism == mechanism)
        & (summary.method == method)
        & (summary.weighting == weighting)
        & (summary.estimand == estimand)
    ]
    return sel.iloc[0]


def _smaller(a: pd.Series, b: pd.Series) -> bool:
    """|bias| of a is smaller than of b beyond two combined MCSE."""
    return abs(a.bias) + 2 * np.hypot(a.mcse_bias, b.mcse_bias) < abs(b.bias)


def _verdict(checks: list[bool]) -> str:
    if all(checks):
        return "supported"
    return "partially" if any(checks) else "rejected"


def check_hypotheses_a(summary: pd.DataFrame) -> dict[str, dict]:
    """Decision rules for H1–H4 (documented in docs/ERGEBNISSE.md)."""
    est = ["theta1", "theta2", "theta3"]
    out = {}

    # H1: MAR, without weighting; MICE+CRM has smaller |bias| than CC and than MICE.
    checks, notes = [], []
    for e in est:
        crm = _get(summary, "MAR", "mice_crm", False, e)
        for ref in ("cc", "mice"):
            ok = _smaller(crm, _get(summary, "MAR", ref, False, e))
            checks.append(ok)
            notes.append(f"{ESTIMAND_LABELS[e]} vs. {METHOD_LABELS[ref]}: {'ja' if ok else 'nein'}")
    out["H1"] = {"verdict": _verdict(checks), "checks": notes}

    # H2: MCAR; standardised bias |bias|/EmpSE < 0.4 (Collins et al. 2001) for all methods;
    # MICE+CRM has RMSE below CC (relative efficiency < 1).
    checks, notes = [], []
    unbiased = all(
        abs(r.bias) < 0.4 * r.emp_se
        for r in summary[(summary.mechanism == "MCAR")].itertuples()
        if r.estimand != "theta3"
    )
    theta3_ok = all(
        r.bias < 0.4 * r.emp_se
        for r in summary[
            (summary.mechanism == "MCAR") & (summary.estimand == "theta3")
        ].itertuples()
    )
    checks.append(unbiased and theta3_ok)
    notes.append(
        f"alle Verfahren unverzerrt (|Bias| < 0,4 · EmpSE): {'ja' if checks[-1] else 'nein'}"
    )
    for e in est:
        r = _get(summary, "MCAR", "mice_crm", False, e)
        ok = r.rel_efficiency + 2 * r.mcse_rel_efficiency < 1
        checks.append(ok)
        notes.append(f"RMSE MICE mit CRM < CC bei {ESTIMAND_LABELS[e]}: {'ja' if ok else 'nein'}")
    out["H2"] = {"verdict": _verdict(checks), "checks": notes}

    # H3: MNAR; MICE+CRM reduces |bias| vs CC but stays biased; no coverage reaches 95 %.
    checks, notes = [], []
    for e in est:
        crm, cc = _get(summary, "MNAR", "mice_crm", False, e), _get(summary, "MNAR", "cc", False, e)
        ok = _smaller(crm, cc) and abs(crm.bias) > 2 * crm.mcse_bias
        checks.append(ok)
        notes.append(
            f"{ESTIMAND_LABELS[e]}: Bias nur teilweise reduziert: {'ja' if ok else 'nein'}"
        )
    mnar = summary[summary.mechanism == "MNAR"]
    below = bool((mnar.coverage + 2 * mnar.mcse_coverage < 0.95).all())
    checks.append(below)
    notes.append(f"keine Bedingung erreicht 95 % Abdeckung: {'ja' if below else 'nein'}")
    out["H3"] = {"verdict": _verdict(checks), "checks": notes}

    # H4: MAR, CC; raking reduces |bias| clearly (by at least half) but less than MICE+CRM.
    checks, notes = [], []
    for e in est:
        plain, raked = _get(summary, "MAR", "cc", False, e), _get(summary, "MAR", "cc", True, e)
        crm = _get(summary, "MAR", "mice_crm", False, e)
        clear = _smaller(raked, plain) and abs(raked.bias) <= 0.5 * abs(plain.bias)
        weaker = _smaller(crm, raked)
        checks += [clear, weaker]
        notes.append(f"{ESTIMAND_LABELS[e]}: Raking halbiert Bias: {'ja' if clear else 'nein'}")
        notes.append(
            f"{ESTIMAND_LABELS[e]}: MICE mit CRM besser als Raking: {'ja' if weaker else 'nein'}"
        )
    out["H4"] = {"verdict": _verdict(checks), "checks": notes}
    return out


def nested_loop_plot(summary: pd.DataFrame, path: Path, source: Source = SIMULATOR) -> None:
    """Nested loop plot (Rücker & Schwarzer 2014): mechanism > weighting > method."""
    order = [(mech, w, m) for mech in MECHANISMS for w in (False, True) for m in METHODS]
    x = np.arange(len(order))
    fig, axes = plt.subplots(
        3, 1, figsize=(11, 8.5), sharex=True, gridspec_kw={"height_ratios": [3, 3, 1.4]}
    )
    colors = {"theta1": "#2b6cb0", "theta2": "#c05621", "theta3": "#2f855a"}
    labels = {
        "theta1": "θ₁ Mittelwert",
        "theta2": f"θ₂ {source.top_label}",
        "theta3": "θ₃ Segmente (mittl. |Bias|)",
    }
    for e in ("theta1", "theta2", "theta3"):
        rows = [_get(summary, mech, m, w, e) for mech, w, m in order]
        bias = [r.bias for r in rows]
        cov = [r.coverage for r in rows]
        axes[0].step(x, bias, where="mid", color=colors[e], label=labels[e])
        axes[1].step(x, cov, where="mid", color=colors[e], label=labels[e])
    axes[0].axhline(0, color="grey", lw=0.8)
    axes[0].set_ylabel("Bias")
    axes[0].legend(loc="upper left", fontsize=8)
    axes[1].axhline(0.95, color="grey", lw=0.8, ls="--")
    axes[1].set_ylabel("Abdeckung 95-%-KI")
    axes[1].set_ylim(0, 1.02)

    ax = axes[2]
    levels = [
        ("Mechanismus", [MECHANISMS.index(o[0]) for o in order], MECHANISMS),
        ("Raking", [int(o[1]) for o in order], ("nein", "ja")),
        ("Methode", [METHODS.index(o[2]) for o in order], [METHOD_LABELS[m] for m in METHODS]),
    ]
    for i, (name, codes, names) in enumerate(levels):
        base = -i * 1.6
        y = base + np.array(codes) / max(len(names) - 1, 1)
        ax.step(x, y, where="mid", color="black", lw=1)
        ax.text(-0.8, base + 0.5, name, ha="right", va="center", fontsize=8)
    ax.set_yticks([])
    ax.set_xticks(x)
    ax.set_xticklabels([METHOD_LABELS[o[2]] for o in order], rotation=90, fontsize=7)
    for spine in ("left", "right", "top"):
        ax.spines[spine].set_visible(False)
    fig.suptitle(
        f"Block A: Bias und Abdeckung über alle 24 Bedingungen – {source.label}", fontsize=11
    )
    fig.tight_layout()
    fig.savefig(path, dpi=150)
    plt.close(fig)


# --------------------------------------------------------------------------- block B


def check_hypotheses_b(metrics: pd.DataFrame) -> dict[str, dict]:
    out = {}
    notes, checks = [], []
    gated = metrics[metrics.k >= 5]
    zero = bool((gated.max_disclosure_with_gate == 0).all())
    checks.append(zero)
    notes.append(
        f"mit Gate (k ≥ 5) in keiner Replikation eine Offenlegung: {'ja' if zero else 'nein'}"
    )
    open_rate = metrics.disclosure_without_gate - 2 * metrics.mcse_disclosure_without_gate
    positive = bool((open_rate > 0).all())
    checks.append(positive)
    notes.append(f"ohne Gate Offenlegungsrate signifikant > 0: {'ja' if positive else 'nein'}")
    out["H5"] = {"verdict": _verdict(checks), "checks": notes}

    notes, checks = [], []
    for mode in MODES:
        for method in metrics[metrics["mode"] == mode].method.unique():
            s = metrics[(metrics["mode"] == mode) & (metrics.method == method)].sort_values("k")
            ok = bool(np.all(np.diff(s.suppressed_share) > 0))
            checks.append(ok)
            notes.append(f"{mode}, {METHOD_LABELS[method]}: steigt mit k: {'ja' if ok else 'nein'}")
    for k in K_VALUES:
        for m1, m2 in (("cc", "cc"), ("mice", "mice_crm")):
            a = metrics[(metrics["mode"] == "M1") & (metrics.method == m1) & (metrics.k == k)]
            b = metrics[(metrics["mode"] == "M2") & (metrics.method == m2) & (metrics.k == k)]
            ok = bool(b.suppressed_share.iloc[0] > a.suppressed_share.iloc[0])
            checks.append(ok)
            notes.append(f"k = {k}, {METHOD_LABELS[m1]}: M2 > M1: {'ja' if ok else 'nein'}")
    out["H6"] = {"verdict": _verdict(checks), "checks": notes}
    return out


def suppression_plot(metrics: pd.DataFrame, path: Path, source: Source = SIMULATOR) -> None:
    fig, ax = plt.subplots(figsize=(7.5, 5))
    markers = {"M1": "o", "M2": "s"}
    colors = {3: "#c05621", 5: "#2b6cb0", 10: "#2f855a"}
    for row in metrics.itertuples():
        ax.scatter(
            row.suppressed_share,
            row.disclosure_with_gate,
            marker=markers[row.mode],
            color=colors[row.k],
            s=60,
        )
        ax.scatter(
            0,
            row.disclosure_without_gate,
            marker=markers[row.mode],
            facecolors="none",
            edgecolors="grey",
            s=60,
        )
    for k, c in colors.items():
        ax.scatter([], [], color=c, label=f"k = {k} (mit Gate)")
    for mode, mk in markers.items():
        ax.scatter([], [], marker=mk, color="black", label=mode)
    ax.scatter([], [], facecolors="none", edgecolors="grey", label="ohne Gate")
    ax.set_xlabel("Anteil unterdrückter Zellen")
    ax.set_ylabel("Offenlegungsrate")
    ax.set_xlim(-0.03, 1)
    ax.legend(fontsize=8)
    ax.set_title(f"Block B: Unterdrückung vs. Offenlegung (MAR)\n{source.label}", fontsize=10)
    fig.tight_layout()
    fig.savefig(path, dpi=150)
    plt.close(fig)


# --------------------------------------------------------------------------- output


def report_block_a(raw: pd.DataFrame, out: Path, source: Source = SIMULATOR) -> pd.DataFrame:
    metrics = block_a_metrics(raw)
    summary = summary_a(metrics)
    metrics[metrics.estimand == "theta3"].to_csv(out / "metrics_cells.csv", index=False)
    summary.to_csv(out / "metrics.csv", index=False)
    (out / "figures").mkdir(exist_ok=True)
    nested_loop_plot(summary, out / "figures" / "nested_loop.png", source)
    return summary


def report_block_b(raw: pd.DataFrame, out: Path, source: Source = SIMULATOR) -> pd.DataFrame:
    metrics = block_b_metrics(raw)
    metrics.to_csv(out / "metrics.csv", index=False)
    (out / "figures").mkdir(exist_ok=True)
    suppression_plot(metrics, out / "figures" / "suppression_vs_disclosure.png", source)
    return metrics


def _r(x: float, digits: int = 4) -> float:
    return round(float(x), digits)


def settings_from_meta(meta: dict) -> RunSettings:
    """Run settings as recorded in meta.json (runs before #64 have no source: simulator)."""
    recorded = meta["settings"]
    source = recorded.get("source", "simulator")
    fixed_type = PlasmodeParameters if source == "gss" else FixedParameters
    return RunSettings(
        reps=recorded["reps"],
        m=recorded["m"],
        n_iter=recorded["n_iter"],
        fixed=fixed_type(**recorded["fixed"]),
        source=source,
    )


def data_available(settings: RunSettings) -> bool:
    if settings.source != "gss":
        return True
    from evaluation import gss

    return (gss.data_dir() / gss.POPULATION).exists()


def walkthrough(raw_a: pd.DataFrame, settings: RunSettings, reps: int = WALKTHROUGH_REPS):
    """Some replications under MAR step by step: case counts and θ1 per method vs. truth.

    The counts are recomputed from the (deterministic) data of the replication; the
    estimates come from the raw results. Returns None if the source data are missing.
    """
    if not data_available(settings):
        return None
    from evaluation.replication import load

    out = []
    for rep in range(min(reps, settings.reps)):
        data = load("MAR", rep, settings)
        rows = raw_a[(raw_a.mechanism == "MAR") & (raw_a.rep == rep) & (raw_a.estimand == "theta1")]
        out.append(
            {
                "rep": rep + 1,
                "seed": BASE_SEED + rep,
                **data.funnel,
                "truth": _r(data.truth.theta1),
                "estimates": [
                    {
                        "method": METHOD_LABELS[r.method],
                        "weighting": bool(r.weighting),
                        "estimate": _r(r.estimate),
                    }
                    for r in rows.itertuples()
                ],
            }
        )
    return out


def data_source(settings: RunSettings, meta: dict) -> dict:
    """`dataSource` object of the web export (origin, roles of the variables)."""
    spec = settings.spec
    info = DATA_SOURCES[spec.name]
    out = {
        "id": spec.name,
        "label": spec.label,
        "kind": info["kind"],
        "description": info["description"],
        "population": int(meta.get("source", {}).get("population", 0))
        or int(getattr(settings.fixed, "n_customers", 0)),
        "invited": int(getattr(settings.fixed, "invited", 0))
        or round(settings.fixed.n_customers * settings.fixed.invitation_share),
        "target": info["target"],
        "roles": info["roles"],
    }
    if spec.name == "gss":
        from evaluation import gss

        out |= {
            "citation": gss.CITATION,
            "url": gss.LANDING_PAGE,
            "release": gss.RELEASE,
            "license": info["license"],
        }
    return out


def web_export(
    summary_a: pd.DataFrame,
    metrics_b: pd.DataFrame,
    reps: dict[str, int],
    source: Source = SIMULATOR,
    extra: dict | None = None,
) -> dict:
    """`evaluation` object of contracts/demo-data/demo-data.schema.json."""
    block_a = [
        {
            "mechanism": r.mechanism,
            "method": METHOD_LABELS[r.method],
            "weighting": bool(r.weighting),
            "estimand": ESTIMAND_LABELS[r.estimand],
            "bias": _r(r.bias),
            "rmse": _r(r.rmse),
            "coverage": _r(r.coverage),
            "mcseBias": _r(r.mcse_bias),
            "mcseCoverage": _r(r.mcse_coverage),
        }
        for r in summary_a.itertuples()
    ]
    block_b = [
        {
            "mode": r.mode,
            "k": int(r.k),
            "method": METHOD_LABELS[r.method],
            "suppressedShare": _r(r.suppressed_share),
            "informationLoss": _r(r.population_share_suppressed),
            "disclosureWithGate": _r(r.disclosure_with_gate),
            "disclosureWithoutGate": _r(r.disclosure_without_gate),
        }
        for r in metrics_b.itertuples()
    ]
    checks = check_hypotheses_a(summary_a) | check_hypotheses_b(metrics_b)
    hypotheses = [
        {"id": h, "statement": s, "test": t, "verdict": checks[h]["verdict"]}
        for h, (s, t) in STATEMENTS.items()
    ]
    return {
        "tenant": source.tenant,
        "replications": {"blockA": int(reps["block-a"]), "blockB": int(reps["block-b"])},
        "blockA": block_a,
        "blockB": block_b,
        "hypotheses": hypotheses,
        **(extra or {}),
    }


def markdown_table(df: pd.DataFrame, cols: dict[str, str], digits: int = 3) -> str:
    head = "| " + " | ".join(cols.values()) + " |"
    sep = "|" + "|".join("---" for _ in cols) + "|"
    lines = [head, sep]
    for row in df.itertuples():
        cells = []
        for c in cols:
            v = getattr(row, c)
            if isinstance(v, (bool, np.bool_)):
                cells.append("ja" if v else "nein")
            elif isinstance(v, float):
                cells.append(f"{v:.{digits}f}".replace(".", ","))
            else:
                cells.append(str(METHOD_LABELS.get(v, ESTIMAND_LABELS.get(v, v))))
        lines.append("| " + " | ".join(cells) + " |")
    return "\n".join(lines)


def write_report(results: Path) -> dict | None:
    """Rebuild tables, figures, hypothesis checks and the web export from raw results."""
    a_dir, b_dir = results / "block-a", results / "block-b"
    metas = {
        b: json.loads((results / b / "meta.json").read_text())
        for b in ("block-a", "block-b")
        if (results / b / "meta.json").exists()
    }
    settings = {b: settings_from_meta(m) for b, m in metas.items()}
    sources = {s.source for s in settings.values()}
    if len(sources) > 1:
        raise SystemExit(f"{results} mixes data sources {sorted(sources)}")
    source = SOURCES[sources.pop()] if sources else SIMULATOR
    summary, metrics_b, raw_a = None, None, None
    if (a_dir / "raw.parquet").exists():
        raw_a = pd.read_parquet(a_dir / "raw.parquet")
        summary = report_block_a(raw_a, a_dir, source)
    if (b_dir / "raw.parquet").exists():
        metrics_b = report_block_b(pd.read_parquet(b_dir / "raw.parquet"), b_dir, source)
    if summary is None or metrics_b is None:
        return None
    reps = {b: s.reps for b, s in settings.items()}
    extra = {"dataSource": data_source(settings["block-a"], metas["block-a"])}
    steps = walkthrough(raw_a, settings["block-a"])
    target = results / WEB_EXPORT
    if steps is None and target.exists():  # source data missing: keep the previous steps
        steps = json.loads(target.read_text()).get("walkthrough")
    if steps:
        extra["walkthrough"] = steps
    export = web_export(summary, metrics_b, reps, source, extra)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(export, indent=2, ensure_ascii=False) + "\n")
    checks = check_hypotheses_a(summary) | check_hypotheses_b(metrics_b)
    (results / "hypotheses.json").write_text(
        json.dumps(checks, indent=2, ensure_ascii=False) + "\n"
    )
    return checks
