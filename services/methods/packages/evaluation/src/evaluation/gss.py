"""General Social Survey (GSS) 1972–2024 as real population (plasmode simulation).

Download with checksum, preparation with documented filters and loading as
`simulator.PlasmodePopulation`. Citation, licence and variable mapping: docs/DATENQUELLE.md.
The raw data are not part of the repository; `evaluate gss-data` fetches and prepares them.
"""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import urllib.request
import zipfile
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd
from simulator import PlasmodePopulation

from evaluation.design import AGE_BINS, GSS

URL = "https://gss.norc.org/content/dam/gss/get-the-data/documents/stata/GSS_stata.zip"
ZIP_NAME = "GSS_stata.zip"
ZIP_SHA256 = "d4fd4e5057d53d6023e55d5114685430321c3ab00ef2bc11099c2358efc65dfe"
DTA_MEMBER = "GSS_stata/gss7224_r3a.dta"
RELEASE = "GSS 1972–2024 Cross-Sectional Cumulative Data, Release 3a (Juli 2026)"
CITATION = (
    "Davern, Michael; Bautista, Rene; Freese, Jeremy; Herd, Pamela; and Morgan, Stephen L. "
    "General Social Survey 1972–2024. [Machine-readable data file]. Principal Investigator, "
    "Michael Davern; Co-Principal Investigators, Rene Bautista, Jeremy Freese, Pamela Herd "
    "and Stephen L. Morgan. NORC ed. Chicago, 2026. 1 datafile and 1 codebook "
    "(2024 Release 3a)."
)
LANDING_PAGE = "https://gss.norc.org/get-the-data"
POPULATION = "population.parquet"
POPULATION_META = "population.json"

RAW_COLUMNS = (
    "year",
    "id",
    "region",
    "sex",
    "age",
    "degree",
    "educ",
    "realinc",
    "satfin",
    "happy",
    "finrela",
    "finalter",
    "class",
)
"""Variables read from the cumulative file (GSS mnemonics)."""

REGIONS = {1: "Nordosten", 2: "Mittlerer Westen", 3: "Sueden", 4: "Westen"}
"""Census regions in Release 3a (`region`; the nine divisions end in 2022)."""
SEXES = {1: "maennlich", 2: "weiblich"}
DEGREES = {
    0: "unter High School",
    1: "High School",
    2: "Junior College",
    3: "Bachelor",
    4: "Graduate",
}
INCOME_GROUPS = ("unteres Drittel", "mittleres Drittel", "oberes Drittel")

# Recodes so that larger values are better (satisfied, happy, better off).
SATFIN = {1: 3, 2: 2, 3: 1}  # pretty well / more or less / not at all satisfied
HAPPY = {1: 3, 2: 2, 3: 1}  # very / pretty / not too happy
FINALTER = {1: 3, 3: 2, 2: 1}  # better / stayed same / worse
FINRELA = {1: 1, 2: 2, 3: 3, 4: 4, 5: 5}  # far below ... far above average
CLASS = {1: 1, 2: 2, 3: 3, 4: 4}  # lower ... upper class; 5 "no class" counts as missing

SCALES = {"satfin": (1, 3), "happy": (1, 3), "finrela": (1, 5), "finalter": (1, 3)}
SCALES["social_class"] = (1, 4)


def repo_root() -> Path:
    for base in (Path(__file__).resolve(), Path.cwd().resolve()):
        for parent in (base, *base.parents):
            if (parent / "contracts").is_dir() and (parent / "services").is_dir():
                return parent
    return Path.cwd()


def data_dir() -> Path:
    """`$GSS_DATA_DIR`, else `data/gss/` in the repository (ignored by git)."""
    env = os.environ.get("GSS_DATA_DIR")
    return Path(env) if env else repo_root() / "data" / "gss"


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def fetch(target: Path, log=print) -> Path:
    """Download the Stata file of the cumulative GSS and verify its SHA-256."""
    target.mkdir(parents=True, exist_ok=True)
    archive = target / ZIP_NAME
    if not archive.exists():
        log(f"Lade {URL} …")
        tmp = archive.with_suffix(".part")
        with urllib.request.urlopen(URL, timeout=120) as response, tmp.open("wb") as fh:
            shutil.copyfileobj(response, fh)
        tmp.replace(archive)
    actual = sha256(archive)
    if actual != ZIP_SHA256:
        raise SystemExit(
            f"Prüfsumme von {archive} stimmt nicht: {actual} statt {ZIP_SHA256}. "
            "NORC hat vermutlich ein neues Release veröffentlicht; Datei löschen und "
            "Release, Prüfsumme und docs/DATENQUELLE.md anpassen."
        )
    log(f"Prüfsumme ok: {actual}")
    return archive


def read_raw(archive: Path) -> pd.DataFrame:
    """Read the variables in RAW_COLUMNS (numeric codes, missing codes as NaN)."""
    work = archive.parent / "extract"
    with zipfile.ZipFile(archive) as zf:
        zf.extract(DTA_MEMBER, work)
    try:
        raw = pd.read_stata(
            work / DTA_MEMBER, columns=list(RAW_COLUMNS), convert_categoricals=False
        )
    finally:
        shutil.rmtree(work)
    return raw


def build_population(raw: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """Filters and recodes (documented in docs/DATENQUELLE.md); returns data and a log.

    All years 1972–2024 are kept. A person is part of the population if all variables are
    valid; GSS weights are not used, the population is the set of these respondents.
    """
    steps = [("GSS 1972–2024, alle Befragten", len(raw))]
    df = raw.copy()
    df["class"] = df["class"].where(df["class"].isin(list(CLASS)))
    checks = [
        ("satfin gültig", "satfin", SATFIN),
        ("region gültig", "region", REGIONS),
        ("sex gültig", "sex", SEXES),
        ("degree gültig", "degree", DEGREES),
        ("happy, finrela, finalter, class gültig", ("happy", "finrela", "finalter", "class"), None),
        ("age, educ, realinc gültig", ("age", "educ", "realinc"), None),
    ]
    for label, cols, codes in checks:
        cols = [cols] if isinstance(cols, str) else list(cols)
        keep = df[cols].notna().all(axis=1)
        if codes is not None:
            keep &= df[cols[0]].isin(list(codes))
        df = df[keep]
        steps.append((label, len(df)))
    df = df.sort_values(["year", "id"]).reset_index(drop=True)

    age = df["age"].astype(int)
    realinc = df["realinc"].astype(float)
    pop = pd.DataFrame(
        {
            "customer_id": "G"
            + df["year"].astype(int).astype(str)
            + "-"
            + df["id"].astype(int).astype(str).str.zfill(5),
            "year": df["year"].astype(int),
            "region": df["region"].astype(int).map(REGIONS),
            "sex": df["sex"].astype(int).map(SEXES),
            "age": age,
            "age_group": pd.cut(age, list(AGE_BINS)).astype(str),
            "degree": df["degree"].astype(int).map(DEGREES),
            "educ": df["educ"].astype(int),
            "realinc": realinc.round(1),
            "log_income": np.log(realinc).round(6),
            "income_group": pd.qcut(realinc, 3, labels=list(INCOME_GROUPS)).astype(str),
            "satfin": df["satfin"].astype(int).map(SATFIN),
            "happy": df["happy"].astype(int).map(HAPPY),
            "finrela": df["finrela"].astype(int).map(FINRELA),
            "finalter": df["finalter"].astype(int).map(FINALTER),
            "social_class": df["class"].astype(int).map(CLASS),
        }
    )
    if pop.isna().any().any():
        raise ValueError("unexpected codes in the GSS file")
    if pop["customer_id"].duplicated().any():
        raise ValueError("year and id do not identify respondents uniquely")
    return pop, {"filters": [{"step": s, "n": n} for s, n in steps]}


def digest(population: pd.DataFrame) -> str:
    """Content hash of the prepared population (independent of the parquet writer)."""
    hashed = pd.util.hash_pandas_object(population, index=False).to_numpy()
    return hashlib.sha256(hashed.tobytes()).hexdigest()


def prepare_data(target: Path | None = None, log=print) -> dict:
    """Download (if needed), verify, prepare and write population.parquet + population.json."""
    target = target or data_dir()
    archive = fetch(target, log)
    population, meta = build_population(read_raw(archive))
    population.to_parquet(target / POPULATION, index=False)
    meta = {
        "release": RELEASE,
        "url": URL,
        "zip_sha256": ZIP_SHA256,
        "n": len(population),
        "years": [int(population.year.min()), int(population.year.max())],
        "population_sha256": digest(population),
        **meta,
    }
    (target / POPULATION_META).write_text(json.dumps(meta, indent=2, ensure_ascii=False) + "\n")
    log(json.dumps(meta, indent=2, ensure_ascii=False))
    return meta


def _zscore(x: np.ndarray) -> np.ndarray:
    return (x - x.mean()) / x.std()


def as_population(pop: pd.DataFrame) -> PlasmodePopulation:
    """Zone-A attributes, real answers and the drivers of participation and item nonresponse.

    MAR participation mirrors the simulator (0.5 · age + 0.3 · tenure + 0.3 · eco tariff):
    0.5 · age + 0.3 · log income + 0.3 · bachelor or higher (all standardised).
    """
    answers = pop[list(GSS.answers)].astype(int)
    customers = pop.drop(columns=list(GSS.answers))
    age_z = _zscore(pop["age"].to_numpy(float))
    income_z = _zscore(pop["log_income"].to_numpy(float))
    academic = pop["degree"].isin(["Bachelor", "Graduate"]).to_numpy(float)
    return PlasmodePopulation(
        customers=customers,
        answers=answers,
        target=GSS.target,
        scales={c: SCALES[c] for c in GSS.answers},
        items=GSS.items,
        mar_part=0.5 * age_z + 0.3 * income_z + 0.3 * academic,
        item_covariate=age_z,
    )


@lru_cache(maxsize=2)
def _load(path: str) -> tuple[PlasmodePopulation, str]:
    pop = pd.read_parquet(path)
    return as_population(pop), digest(pop)


def load_population(directory: Path | None = None) -> tuple[PlasmodePopulation, str]:
    """Prepared population and its content hash (cached per process)."""
    path = (directory or data_dir()) / POPULATION
    if not path.exists():
        raise SystemExit(
            f"{path} fehlt. Zuerst `uv run --project services/methods evaluate gss-data` "
            "ausführen (lädt die GSS-Kumulativdatei und bereitet sie auf)."
        )
    return _load(str(path.resolve()))
