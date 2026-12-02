"""Stages 1–8 on a simulated tenant with methods-core, producing the demo data package.

Zones are kept apart in the code as in the platform: zone A only hands out pseudonyms,
dimensions and (in M2) attributes; zone B hands out answers; the trustee (zone C) links,
imputes, weights and runs the privacy gate; zone D only receives the gate output.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import tempfile
import time
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from pathlib import Path

import numpy as np
import pandas as pd
from methods_core import (
    Estimate,
    RakingError,
    apply_gate,
    cronbach_alpha,
    domain_means,
    flag_quality,
    little_mcar_test,
    mean,
    mice,
    missing_summary,
    pool_rubin,
    proportion,
    rake,
    tabulate,
)
from simulator import SimulationConfig, apply_mapping, load_mapping, simulate

from demo_export.tenants import ANSWER_COLS, ITEM_COLS, TenantProfile

MODES = ("M1", "M2")
KS = (3, 5, 10)
DIMS = ("row", "col", "detail")
GATE_EXAMPLE_SIZE = 150

FIELD_LABELS = {
    "duration_seconds": "Bearbeitungszeit",
    "age": "Alter",
    "household_size": "Haushaltsgröße",
    "tenure_months": "Vertragslaufzeit",
    "consumption_kwh": "Verbrauch",
    "churned": "Kündigung",
    "orders_12m": "Bestellungen (12 Monate)",
    "basket_value_eur": "Warenkorbwert",
    "return_rate": "Retourenquote",
}


def _labels(p: TenantProfile, names: list[str]) -> str:
    dims = {name: dim.label for dim, name in zip(p.dimensions, DIMS, strict=True)}
    return ", ".join(dims.get(n) or FIELD_LABELS.get(n, n) for n in names)


@dataclass
class Settings:
    m: int = 20
    n_iter: int = 10
    ks: tuple[int, ...] = KS
    modes: tuple[str, ...] = MODES


@dataclass
class Source:
    """Simulated tenant after stages 1 and 3 (canonical model)."""

    profile: TenantProfile
    config: SimulationConfig
    mapping_columns: dict[str, object]
    customers: pd.DataFrame
    invitations: pd.DataFrame
    responses: pd.DataFrame
    consents: pd.DataFrame
    raw_rows: int
    ingest_ms: int
    harmonize_ms: int


@dataclass
class Timer:
    ms: dict[str, int] = field(default_factory=dict)

    @contextmanager
    def stage(self, stage: str) -> Iterator[None]:
        start = time.perf_counter()
        yield
        self.ms[stage] = self.ms.get(stage, 0) + round((time.perf_counter() - start) * 1000)


def _r(x: float, nd: int = 3) -> float:
    return round(float(x), nd)


def _de(x: float, nd: int = 2) -> str:
    """German number format for log lines."""
    text = f"{x:,.{nd}f}".replace(",", " ").replace(".", ",").replace(" ", ".")
    return text


def _int_de(x: int) -> str:
    return f"{x:,}".replace(",", ".")


def config_hash(data: dict) -> str:
    raw = json.dumps(data, sort_keys=True, ensure_ascii=False, default=str)
    return hashlib.sha256(raw.encode()).hexdigest()[:8]


# --- Stage 1 and 3: ingest via the simulator's source files, harmonise by mapping -----------


def load_source(profile: TenantProfile, config_dir: Path) -> Source:
    cfg = SimulationConfig.from_yaml(config_dir / f"{profile.id}.yaml")
    mapping = load_mapping(config_dir / "mappings" / f"{profile.id}.yaml")
    with tempfile.TemporaryDirectory() as tmp:
        start = time.perf_counter()
        tenant = simulate(cfg)
        tenant.write(tmp)
        raw_rows = sum(len(t) for t in (*tenant.zone_a.values(), *tenant.zone_b.values()))
        ingest_ms = round((time.perf_counter() - start) * 1000)
        start = time.perf_counter()
        tables = apply_mapping(mapping, tmp)
        harmonize_ms = round((time.perf_counter() - start) * 1000)
    customers = tables["customers"].copy()
    for dim, name in zip(profile.dimensions, DIMS, strict=True):
        customers[name] = dim.derive(customers).to_numpy()
    return Source(
        profile=profile,
        config=cfg,
        mapping_columns=mapping.tables["customers"]["columns"],
        customers=customers,
        invitations=tables["invitations"],
        responses=tables["responses"],
        consents=tables["consents"],
        raw_rows=raw_rows,
        ingest_ms=ingest_ms,
        harmonize_ms=harmonize_ms,
    )


# --- Tenant-level zone A and B (independent of the run configuration) -----------------------


def _source_field(spec: object, canonical: str) -> str:
    if isinstance(spec, str):
        return spec
    if isinstance(spec, dict) and "from" in spec:
        return str(spec["from"])
    return canonical


def tenant_zone_a(src: Source) -> dict:
    p = src.profile
    fields = []
    for canonical, spec in src.mapping_columns.items():
        rule = p.fields.get(canonical)
        if rule is None:
            raise ValueError(f"{p.id}: no field rule for '{canonical}'")
        target = canonical
        for dim in p.dimensions:
            if rule.treatment == "generalized" and dim.column == canonical:
                target = dim.key
        fields.append(
            {
                "source": "crm",
                "field": _source_field(spec, canonical),
                "canonical": target,
                "role": rule.role,
                "personal": rule.personal,
                "treatment": rule.treatment,
            }
        )
    return {
        "customers": len(src.customers),
        "sources": [
            {
                "id": "crm",
                "name": p.source_name,
                "system": p.source_system,
                "records": len(src.customers),
            }
        ],
        "fields": fields,
    }


def _quality(src: Source) -> pd.DataFrame:
    flagged = flag_quality(src.responses, list(ANSWER_COLS))
    flagged["excluded"] = flagged["is_speeder"] | flagged["is_straightliner"]
    return flagged


def tenant_zone_b(src: Source) -> dict:
    p = src.profile
    resp = src.responses
    flagged = _quality(src)
    submitted = pd.to_datetime(resp["submitted_at"])
    weeks = submitted.dt.isocalendar()
    order = (weeks["year"] * 100 + weeks["week"]).astype(int)
    by_week = order.value_counts().sort_index()
    cumulative = 0
    responses_by_week = []
    for key, count in by_week.items():
        cumulative += int(count)
        responses_by_week.append(
            {"week": f"KW {key % 100}", "responses": int(count), "cumulative": cumulative}
        )
    consents = src.consents
    return {
        "survey": {
            "title": p.survey_title,
            "fieldStart": str(pd.Timestamp(src.config.reference_date).date()),
            "fieldEnd": str(submitted.max().date()),
            "invited": len(src.invitations),
            "started": len(resp),
            "completed": len(resp),
            "valid": int((~flagged["excluded"]).sum()),
        },
        "responsesByWeek": responses_by_week,
        "consent": {
            "survey": int(consents["survey_consent"].sum()),
            "linkage": int(consents["linkage_consent"].sum()),
            "withdrawn": int((~consents["survey_consent"]).sum()),
        },
        "items": [
            {
                "id": c,
                "label": p.item_labels[c],
                "scale": "0–10" if c == "nps" else "1–5",
            }
            for c in ANSWER_COLS
        ],
        "consentTexts": p.consent_texts,
    }


# --- Stages 2, 4, 5, 6a–6d for one mode -----------------------------------------------------


@dataclass
class ModeResult:
    mode: str
    seed: int
    quality: dict
    valid: int
    consented: int
    linkage: dict
    base: pd.DataFrame  # analysis base (before imputation), dims + answers + predictors
    missing: dict
    little: dict
    imputed: list[pd.DataFrame]
    imputed_values: int
    predictors: list[str]
    weighting: dict
    kpis: list[dict]
    alpha: float
    timer: Timer
    pseudonyms: set[str]


def _pseudonymise(ids: pd.Series, key: bytes) -> pd.Series:
    return ids.astype(str).map(lambda v: hmac.new(key, v.encode(), hashlib.sha256).hexdigest())


def _rake_with_iterations(df: pd.DataFrame, margins: dict) -> tuple[pd.Series, int]:
    for iterations in range(1, 51):
        try:
            return rake(df, margins, max_iter=iterations), iterations
        except RakingError as exc:
            if "converge" not in str(exc):
                raise
    raise RakingError("raking did not converge within 50 iterations")


def _kpi(id_: str, label: str, unit: str, scale: str, est: Estimate, n: int, f=1.0) -> dict:
    low, high = est.ci
    nd = 1 if unit == "index" else 3
    return {
        "id": id_,
        "label": label,
        "unit": unit,
        "scale": scale,
        "value": _r(est.estimate * f, nd),
        "ciLow": _r(low * f, nd),
        "ciHigh": _r(high * f, nd),
        "n": n,
    }


def run_mode(src: Source, mode: str, settings: Settings) -> ModeResult:
    p = src.profile
    timer = Timer()
    seed = src.config.seed
    mode_no = MODES.index(mode) + 1
    rng = np.random.default_rng([seed, mode_no])

    with timer.stage("2"):
        flagged = _quality(src)
        valid = flagged[~flagged["excluded"]]
        quality = {
            "speeders": int(flagged["is_speeder"].sum()),
            "straightliners": int(flagged["is_straightliner"].sum()),
            "attentionFailed": 0,
            "excluded": int(flagged["excluded"].sum()),
        }

    with timer.stage("4"):
        consents = src.consents.set_index("response_id")
        ok = consents["survey_consent"]
        if mode == "M2":
            ok = ok & consents["linkage_consent"]
        consented = valid[valid["response_id"].map(ok).fillna(False).astype(bool)]

    with timer.stage("5"):
        # Zone B hands out the invitation's customer number only as a pseudonym, zone A
        # its customer table keyed by the same pseudonym. The key exists for this run only.
        key = secrets.token_bytes(32)
        inv = src.invitations[["invitation_id", "customer_id"]].copy()
        inv["pseudonym"] = _pseudonymise(inv.pop("customer_id"), key)
        side_b = consented.merge(inv, on="invitation_id", how="left")
        side_a = src.customers.copy()
        side_a["pseudonym"] = _pseudonymise(side_a.pop("customer_id"), key)
        attrs = list(DIMS) + (p.predictors if mode == "M2" else [])
        linked = side_b.merge(side_a[["pseudonym", *attrs]], on="pseudonym", how="inner")
        pseudonyms = set(side_a["pseudonym"])
        matched = len(linked)
        candidates = len(consented)
        dims_text = f"{p.rows.label} × {p.cols.label}"
        if mode == "M1":
            linkage = {
                "method": f"Aggregat-Join über {dims_text} × {p.detail.label}",
                "candidates": candidates,
                "matched": None,
                "matchRate": None,
                "unmatched": None,
            }
        else:
            linkage = {
                "method": "HMAC-SHA256-Pseudonym beim Treuhänder",
                "candidates": candidates,
                "matched": matched,
                "matchRate": _r(matched / candidates, 4) if candidates else None,
                "unmatched": candidates - matched,
            }
        predictors = ["duration_seconds", *DIMS] + (p.predictors if mode == "M2" else [])
        base = linked[["response_id", *DIMS, *ANSWER_COLS, *predictors[len(DIMS) + 1 :]]].copy()
        base["duration_seconds"] = linked["duration_seconds"].astype(float)
        for col in [*ANSWER_COLS, *predictors[len(DIMS) + 1 :]]:
            base[col] = base[col].astype(float)
        base["response_id"] = base["response_id"].astype(str)
        base = base.reset_index(drop=True)

    with timer.stage("6a"):
        summary = missing_summary(base[list(ANSWER_COLS)])
        little = little_mcar_test(base[list(ANSWER_COLS)])
        missing = {
            "items": [
                {
                    "item": c,
                    "label": p.item_labels[c],
                    "refused": int(summary.loc[c, "n_missing"]),
                    "dontKnow": 0,
                    "notApplicable": 0,
                    "breakoff": 0,
                }
                for c in ANSWER_COLS
            ],
            "littleMcar": {
                "chi2": _r(little.statistic, 1),
                "df": int(little.dof),
                "p": _r(little.p_value, 4),
            },
            "assumption": "MAR" if little.p_value < 0.05 else "MCAR",
        }

    with timer.stage("6b"):
        result = mice(
            base, list(ANSWER_COLS), predictors, rng=rng, m=settings.m, n_iter=settings.n_iter
        )
        imputed_values = int(result.flags.to_numpy().sum())

    with timer.stage("6c"):
        margins = {
            name: (src.customers[name].value_counts().reindex(list(dim.values)).fillna(0)).to_dict()
            for dim, name in zip(p.dimensions, DIMS, strict=True)
        }
        weights, iterations = _rake_with_iterations(base, margins)
        w = weights.to_numpy()
        deff = float(len(w) * (w**2).sum() / w.sum() ** 2)
        datasets = []
        for d in result.datasets:
            d = d.copy()
            d["weight"] = w
            datasets.append(d)
        weighting = {
            "method": "Raking",
            "margins": [dim.label for dim in p.dimensions],
            "iterations": iterations,
            "converged": True,
            "designEffect": _r(max(deff, 1.0), 3),
            "effectiveN": round(len(w) / deff),
            "weightRange": [_r(w.min(), 2), _r(w.max(), 2)],
        }

    with timer.stage("6d"):
        n = len(base)
        sat = [mean(d["satisfaction_overall"], d["weight"]) for d in datasets]
        top2 = [proportion(d["satisfaction_overall"] >= 4, d["weight"]) for d in datasets]
        nps_ind = [
            mean(
                (d["nps"] >= 9).astype(float) - (d["nps"] <= 6).astype(float),
                d["weight"],
            )
            for d in datasets
        ]
        alpha = float(np.mean([cronbach_alpha(d[list(ITEM_COLS)]) for d in datasets]))
        main_label = p.item_labels["satisfaction_overall"]
        kpis = [
            _kpi("satisfaction_mean", main_label, "score", "1–5", pool_rubin(sat), n),
            _kpi("top2box", "Zufriedene (Top-2-Box)", "share", "%", pool_rubin(top2), n),
            _kpi("nps", "Net Promoter Score", "index", "−100–100", pool_rubin(nps_ind), n, 100),
            {
                "id": "alpha",
                "label": "Reliabilität (Cronbachs α)",
                "unit": "coefficient",
                "scale": "0–1",
                "value": _r(alpha, 3),
                "ciLow": None,
                "ciHigh": None,
                "n": n,
            },
        ]

    return ModeResult(
        mode=mode,
        seed=seed,
        quality=quality,
        valid=len(valid),
        consented=len(consented),
        linkage=linkage,
        base=base,
        missing=missing,
        little={"chi2": little.statistic, "df": little.dof, "p": little.p_value},
        imputed=datasets,
        imputed_values=imputed_values,
        predictors=predictors,
        weighting=weighting,
        kpis=kpis,
        alpha=alpha,
        timer=timer,
        pseudonyms=pseudonyms,
    )


# --- Stage 7 and 8 for one k ----------------------------------------------------------------


def _pooled_domains(datasets: list[pd.DataFrame], by: list[str]) -> dict[tuple, Estimate]:
    per_dataset = [domain_means(d, "satisfaction_overall", by, weights="weight") for d in datasets]
    pooled: dict[tuple, Estimate] = {}
    for _, row in per_dataset[0].iterrows():
        key = tuple(row[b] for b in by)
        n = int(row["n"])
        if n < 2:
            continue
        ests = []
        for frame in per_dataset:
            match = frame
            for b, v in zip(by, key, strict=True):
                match = match[match[b] == v]
            r = match.iloc[0]
            ests.append(Estimate(float(r["estimate"]), float(r["se"]), n - 1))
        pooled[key] = pool_rubin(ests, dof_complete=n - 1)
    return pooled


def _gate_cells(
    datasets: list[pd.DataFrame], by: list[str], k: int, names: list[str]
) -> tuple[list[dict], dict[str, int]]:
    table = tabulate(datasets[0], by, "satisfaction_overall")
    gated = apply_gate(table, k)
    reasons = {}
    for _, entry in gated.log.iterrows():
        if entry["rule"] == "generalization":
            continue
        reasons[tuple(entry[b] for b in by)] = (
            "secondary" if entry["rule"] == "secondary" else "primary"
        )
    pooled = _pooled_domains(datasets, by)
    cells = []
    counts = {"primary": 0, "secondary": 0, "empty": 0}
    for key, row in gated.table.iterrows():
        key = key if isinstance(key, tuple) else (key,)
        cell = dict(zip(names, key, strict=True))
        est = pooled.get(key)
        if row["suppressed"] or est is None or not np.isfinite(est.estimate):
            reason = reasons.get(key, "primary")
            if not row["suppressed"]:
                counts["empty"] += 1  # n = 0: nothing to publish
            else:
                counts[reason] += 1
            cell |= {
                "n": None,
                "mean": None,
                "ciLow": None,
                "ciHigh": None,
                "suppressed": True,
                "reason": reason,
            }
        else:
            low, high = est.ci
            finite = np.isfinite(low) and np.isfinite(high)
            cell |= {
                "n": int(row["n"]),
                "mean": _r(est.estimate, 2),
                "ciLow": _r(low, 2) if finite else None,
                "ciHigh": _r(high, 2) if finite else None,
                "suppressed": False,
                "reason": None,
            }
        cells.append(cell)
    return cells, counts


def _order(cells: list[dict], p: TenantProfile, detail: bool) -> list[dict]:
    rank_r = {v: i for i, v in enumerate(p.rows.values)}
    rank_c = {v: i for i, v in enumerate(p.cols.values)}
    rank_d = {v: i for i, v in enumerate(p.detail.values)}
    return sorted(
        cells,
        key=lambda c: (
            rank_d[c["ageGroup"]] if detail else 0,
            rank_r[c["row"]],
            rank_c[c["col"]],
        ),
    )


def gate_example(mr: ModeResult, p: TenantProfile, k: int) -> dict:
    rng = np.random.default_rng([mr.seed, MODES.index(mr.mode) + 1, 7])
    data = mr.imputed[0]
    sample = data.iloc[rng.choice(len(data), size=min(GATE_EXAMPLE_SIZE, len(data)), replace=False)]
    table = tabulate(sample, ["row", "detail"], "satisfaction_overall")
    gated = apply_gate(table, k)
    rules = {(e["row"], e["detail"]): e["rule"] for _, e in gated.log.iterrows()}
    before, after = [], []
    for r in p.rows.values:
        for c in p.detail.values:
            if (r, c) not in table.index or table.loc[(r, c), "n"] == 0:
                continue
            row = table.loc[(r, c)]
            before.append({"row": r, "col": c, "n": int(row["n"]), "mean": _r(row["mean"], 2)})
            out = gated.table.loc[(r, c)]
            if out["suppressed"]:
                status = "secondary" if rules.get((r, c)) == "secondary" else "primary"
                after.append({"row": r, "col": c, "n": None, "mean": None, "status": status})
            else:
                after.append(
                    {
                        "row": r,
                        "col": c,
                        "n": int(out["n"]),
                        "mean": _r(out["mean"], 2),
                        "status": "published",
                    }
                )
    return {
        "k": k,
        "quasiIdentifiers": [p.rows.label, p.detail.label],
        "rows": list(p.rows.values),
        "cols": list(p.detail.values),
        "before": before,
        "after": after,
    }


def build_run(src: Source, mr: ModeResult, k: int, settings: Settings, started: datetime) -> dict:
    p = src.profile
    timer = Timer(dict(mr.timer.ms))
    method = f"MICE (PMM), m = {settings.m}"
    weighting = "Raking (" + ", ".join(d.label for d in p.dimensions) + ")"
    cfg = {
        "mode": mr.mode,
        "k": k,
        "minN": k,
        "imputation": method,
        "weighting": weighting,
        "seed": mr.seed,
    }
    chash = config_hash({**cfg, "tenant": p.id, "simulation": src.config.to_dict()})
    cfg["configHash"] = chash
    run_id = f"{p.id}-{mr.mode.lower()}-k{k}"

    with timer.stage("7"):
        cells, main_counts = _gate_cells(mr.imputed, ["row", "col"], k, ["row", "col"])
        detail, detail_counts = _gate_cells(
            mr.imputed, ["row", "col", "detail"], k, ["row", "col", "ageGroup"]
        )
        gate = gate_example(mr, p, k)
    with timer.stage("8"):
        cells = _order(cells, p, detail=False)
        detail = _order(detail, p, detail=True)
        published = sum(not c["suppressed"] for c in [*cells, *detail])
        total = len(cells) + len(detail)
        zone_d = {"analysisBase": len(mr.base), "kpis": mr.kpis, "cells": cells, "detail": detail}

    n = len(mr.base)
    lineage = lambda inputs, outputs: {  # noqa: E731
        "inputs": inputs,
        "outputs": outputs,
        "configHash": chash,
        "seed": mr.seed,
    }
    q = mr.quality
    responses = len(src.responses)
    m1 = mr.mode == "M1"
    link = mr.linkage
    suppressed_main = main_counts["primary"] + main_counts["secondary"]
    suppressed_detail = detail_counts["primary"] + detail_counts["secondary"]
    pipeline = [
        {
            "id": "1",
            "name": "Ingest",
            "zone": "A/B",
            "status": "ok",
            "rowsIn": src.raw_rows,
            "rowsOut": src.raw_rows,
            "durationMs": src.ingest_ms,
            "log": [
                f"Zone A: {_int_de(len(src.customers))} Kundendatensätze aus dem Quellsystem",
                f"Zone B: {_int_de(len(src.invitations))} Einladungen, "
                f"{_int_de(responses)} Antworten, {_int_de(len(src.consents))} Einwilligungen",
                f"Simulator-Konfiguration {p.id}.yaml, Seed {src.config.seed}",
            ],
            "lineage": lineage(
                [f"simulator:{p.id}.yaml"],
                ["raw_a.customers", "raw_b.invitations", "raw_b.responses", "raw_b.consents"],
            ),
        },
        {
            "id": "2",
            "name": "Validierung",
            "zone": "A/B",
            "status": "ok",
            "rowsIn": responses,
            "rowsOut": mr.valid,
            "durationMs": timer.ms.get("2", 0),
            "log": [
                "flag_quality: Speeder < 0,3 × Median-Bearbeitungszeit, Straightliner ≥ 4 Items",
                f"{q['speeders']} Speeder, {q['straightliners']} Straightliner markiert",
                f"{q['excluded']} Fälle ausgeschlossen, {_int_de(mr.valid)} gültig",
            ],
            "lineage": lineage(["raw_b.responses"], ["valid_b.responses", "quality_report"]),
        },
        {
            "id": "3",
            "name": "Harmonisierung",
            "zone": "A/B",
            "status": "ok",
            "rowsIn": responses + len(src.customers),
            "rowsOut": responses + len(src.customers),
            "durationMs": src.harmonize_ms,
            "log": [
                f"Mapping mappings/{p.id}.yaml auf das kanonische Datenmodell angewendet",
                f"Dimensionen: {p.rows.label}, {p.cols.label}, {p.detail.label} (generalisiert)",
                "Fehlende Antworten als Item-Nonresponse gekennzeichnet",
            ],
            "lineage": lineage(
                ["raw_a.customers", "raw_b.responses"],
                ["canon_a.customers", "canon_b.responses"],
            ),
        },
        {
            "id": "4",
            "name": "Consent-Gate",
            "zone": "C",
            "status": "ok",
            "rowsIn": mr.valid,
            "rowsOut": mr.consented,
            "durationMs": timer.ms.get("4", 0),
            "log": [
                "Befragungseinwilligung geprüft",
                "Modus M1: reguläre Befragungseinwilligung genügt"
                if m1
                else "Modus M2: ausdrückliche Einwilligung in die Verknüpfung erforderlich",
                f"{_int_de(mr.consented)} von {_int_de(mr.valid)} Fällen zugelassen",
            ],
            "lineage": lineage(
                ["valid_b.responses", "consent_register"], ["consented_b.responses"]
            ),
        },
        {
            "id": "5",
            "name": "Pseudonymisierung & Linkage",
            "zone": "A/B → C",
            "status": "ok",
            "rowsIn": mr.consented,
            "rowsOut": n,
            "durationMs": timer.ms.get("5", 0),
            "log": [
                "Pseudonyme an der Quelle gebildet (HMAC-SHA256, Schlüssel nur für diesen Lauf)",
                "Aggregat-Join: nur gemeinsame Dimensionen übernommen, keine CRM-Merkmale"
                if m1
                else f"Personen-Join: {link['matched']} von {link['candidates']} verknüpft "
                f"(Match-Rate {_de(100 * (link['matchRate'] or 0), 1)} %)",
                f"Übernommene Merkmale: {_labels(p, mr.predictors[1:])}",
            ],
            "lineage": lineage(["pseud_a.customers", "consented_b.responses"], ["linked_c.cases"]),
        },
        {
            "id": "6a",
            "name": "Missing-Diagnose",
            "zone": "C",
            "status": "ok",
            "rowsIn": n,
            "rowsOut": n,
            "durationMs": timer.ms.get("6a", 0),
            "log": [
                "Item-Nonresponse "
                + _de(100 * min(i["refused"] for i in mr.missing["items"]) / n, 1)
                + "–"
                + _de(100 * max(i["refused"] for i in mr.missing["items"]) / n, 1)
                + " % je Item",
                f"Little's MCAR-Test: χ² = {_de(mr.little['chi2'], 1)}; df = {mr.little['df']}; "
                f"p = {_de(mr.little['p'], 3)}",
                f"Annahme dokumentiert: {mr.missing['assumption']}",
            ],
            "lineage": lineage(["linked_c.cases"], ["missing_report"]),
        },
        {
            "id": "6b",
            "name": "Item-Imputation",
            "zone": "C",
            "status": "ok",
            "rowsIn": n,
            "rowsOut": n,
            "durationMs": timer.ms.get("6b", 0),
            "log": [
                f"{method}, {settings.n_iter} Iterationen, {mr.imputed_values} Werte imputiert",
                "Prädiktoren: " + _labels(p, mr.predictors),
                "Nur Teilnehmende mit gültiger Einwilligung · jeder Wert mit Flag",
            ],
            "lineage": lineage(
                ["linked_c.cases", "missing_report"], [f"imputed_c.cases[1..{settings.m}]"]
            ),
        },
        {
            "id": "6c",
            "name": "Gewichtung",
            "zone": "C",
            "status": "ok",
            "rowsIn": n,
            "rowsOut": n,
            "durationMs": timer.ms.get("6c", 0),
            "log": [
                f"{weighting}, Randverteilungen aus Zone A",
                f"Konvergenz nach {mr.weighting['iterations']} Iterationen (Toleranz 1e-6)",
                f"Designeffekt {_de(mr.weighting['designEffect'])}; "
                f"effektive Fallzahl {_int_de(mr.weighting['effectiveN'])}",
            ],
            "lineage": lineage(
                [f"imputed_c.cases[1..{settings.m}]", "margins_a"], ["weighted_c.cases"]
            ),
        },
        {
            "id": "6d",
            "name": "Skalenbildung & Pooling",
            "zone": "C",
            "status": "ok",
            "rowsIn": n,
            "rowsOut": n,
            "durationMs": timer.ms.get("6d", 0),
            "log": [
                "Mittelwert, Top-2-Box und NPS je Imputation gewichtet geschätzt",
                f"Cronbachs α = {_de(mr.alpha)} (5 Items)",
                "Schätzer nach Rubins Regeln zusammengeführt",
            ],
            "lineage": lineage(["weighted_c.cases"], ["estimates_c"]),
        },
        {
            "id": "7",
            "name": "Statistische Geheimhaltung",
            "zone": "C",
            "status": "ok",
            "rowsIn": total,
            "rowsOut": published,
            "durationMs": timer.ms.get("7", 0),
            "log": [
                f"Schwellenwert k = min-n = {k}; Homogenitätsregel; Sekundärunterdrückung",
                f"Haupttabelle: {main_counts['primary']} primär, "
                f"{main_counts['secondary']} sekundär unterdrückt "
                f"({suppressed_main} von {len(cells)} Zellen)",
                f"Detailtabelle × {p.detail.label}: {suppressed_detail + detail_counts['empty']} "
                f"von {len(detail)} Zellen unterdrückt",
            ],
            "lineage": lineage(["estimates_c", "weighted_c.cases"], ["gate_output"]),
        },
        {
            "id": "8",
            "name": "Bereitstellung",
            "zone": "D",
            "status": "ok",
            "rowsIn": published,
            "rowsOut": published,
            "durationMs": timer.ms.get("8", 0),
            "log": [
                f"Data Mart: fact_satisfaction × dim_{p.rows.key} × dim_{p.cols.key} "
                f"× dim_{p.detail.key}",
                "4 Kennzahlen, davon 3 mit Konfidenzintervall",
                "R1-Prüfung im Export: keine personenbezogenen Spalten, keine Zelle < k",
            ],
            "lineage": lineage(["gate_output"], ["mart_d.fact_satisfaction"]),
        },
    ]

    consents = src.consents
    survey_ok = int(consents["survey_consent"].sum())
    linkage_ok = int((consents["survey_consent"] & consents["linkage_consent"]).sum())
    withdrawn = int((~consents["survey_consent"]).sum())
    clock = started
    audit = []

    def log(actor: str, action: str, detail_text: str, stages: tuple[str, ...] = ()) -> None:
        nonlocal clock
        clock += timedelta(milliseconds=sum(timer.ms.get(s, 0) for s in stages) + 1000)
        audit.append(
            {
                "timestamp": clock.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "actor": actor,
                "action": action,
                "detail": detail_text,
            }
        )

    log(
        "Plattform",
        "run.started",
        f"Lauf {run_id} gestartet (Konfiguration {chash}, Seed {mr.seed})",
    )
    log("Unternehmen", "export.received", "Pseudonymisierter Export aus Zone A empfangen")
    log(
        "Marktforschung", "export.received", "Pseudonymisierter Export aus Zone B empfangen", ("2",)
    )
    log("Treuhänder", "consent.checked", f"Einwilligungen geprüft, {withdrawn} Widerrufe", ("4",))
    log(
        "Treuhänder",
        "linkage.completed",
        "Aggregat-Join abgeschlossen"
        if m1
        else f"Linkage abgeschlossen, Match-Rate {_de(100 * (link['matchRate'] or 0), 1)} %",
        ("5",),
    )
    log(
        "Methoden-Service",
        "methods.completed",
        "Stufen 6a–6d abgeschlossen (methods-core)",
        ("6a", "6b", "6c", "6d"),
    )
    log(
        "Treuhänder",
        "gate.passed",
        f"Privacy Gate: {total - published} von {total} Zellen unterdrückt",
        ("7",),
    )
    log("Plattform", "mart.published", "Data Mart in Zone D veröffentlicht", ("8",))

    zone_c = {
        "consentRegister": {
            "valid": survey_ok,
            "linkageConsent": linkage_ok,
            "withdrawn": withdrawn,
            "byPurpose": [
                {"purpose": "Kundenzufriedenheitsanalyse", "consents": survey_ok},
                {"purpose": "Verknüpfung mit Kundendaten", "consents": linkage_ok},
            ],
        },
        "linkage": mr.linkage,
        "missing": mr.missing,
        "imputation": {
            "method": "MICE (PMM)",
            "m": settings.m,
            "imputedValues": mr.imputed_values,
            "auxiliary": ["Bearbeitungszeit", *(d.label for d in p.dimensions)]
            + ([] if m1 else ["CRM-Merkmale"]),
        },
        "weighting": mr.weighting,
        "audit": audit,
        "subjectRequests": [],
    }
    # M1 exports pseudonym and dimensions only; M2 additionally the attributes.
    dropped = sum(
        1
        for name, rule in p.fields.items()
        if rule.treatment == "dropped"
        or (m1 and rule.treatment != "hashed" and not _is_dimension(p, name))
    )
    return {
        "id": run_id,
        "config": cfg,
        "zoneA": {
            "export": {
                "records": len(src.customers),
                "pseudonym": "HMAC-SHA256(customer_id)",
                "droppedFields": dropped,
            }
        },
        "zoneB": {"quality": mr.quality},
        "zoneC": zone_c,
        "zoneD": zone_d,
        "pipeline": pipeline,
        "gate": gate,
    }


def _is_dimension(p: TenantProfile, field_name: str) -> bool:
    return any(dim.column == field_name for dim in p.dimensions)


def build_tenant(
    profile: TenantProfile, config_dir: Path, settings: Settings
) -> tuple[dict, set[str]]:
    """Run all configurations for one tenant. Returns the tenant entry and identifiers that
    must never appear in zone D (customer numbers, response ids, pseudonyms)."""
    src = load_source(profile, config_dir)
    started = datetime.combine(
        pd.Timestamp(src.responses["submitted_at"].max()).date() + timedelta(days=2),
        datetime.min.time(),
        tzinfo=UTC,
    ) + timedelta(hours=8)
    runs = []
    forbidden = set(src.customers["customer_id"].astype(str)) | set(
        src.responses["response_id"].astype(str)
    )
    for mode in settings.modes:
        mr = run_mode(src, mode, settings)
        forbidden |= mr.pseudonyms
        for k in settings.ks:
            runs.append(build_run(src, mr, k, settings, started))
    tenant = {
        "id": profile.id,
        "name": profile.name,
        "industry": profile.industry,
        "description": profile.description,
        "dimensions": {
            "rows": _dim(profile.rows),
            "cols": _dim(profile.cols),
            "detail": _dim(profile.detail),
        },
        "zoneA": tenant_zone_a(src),
        "zoneB": tenant_zone_b(src),
        "runs": runs,
    }
    return tenant, forbidden


def _dim(dim) -> dict:
    return {"key": dim.key, "label": dim.label, "values": list(dim.values)}
