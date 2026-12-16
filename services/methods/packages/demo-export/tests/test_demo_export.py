import copy
import json

import pytest
from demo_export import export as export_module
from demo_export.__main__ import main
from demo_export.checks import ExportError, check_release, validate_schema
from demo_export.export import build_package, repo_root
from demo_export.pipeline import Settings

SCHEMA = repo_root() / "contracts" / "demo-data" / "demo-data.schema.json"
FAST = Settings(m=2, n_iter=2, ks=(3, 10))


@pytest.fixture(scope="module")
def built():
    return build_package(FAST, tenants=["stadtwerke_musterstadt"], evaluation=None)


def _published(package):
    run = package["tenants"][0]["runs"][0]
    return run, next(c for c in run["zoneD"]["detail"] if not c["suppressed"])


def test_package_is_valid_and_passes_r1(built):
    package, forbidden = built
    validate_schema(package, SCHEMA)
    check_release(package, forbidden)
    tenant = package["tenants"][0]
    assert [(r["config"]["mode"], r["config"]["k"]) for r in tenant["runs"]] == [
        ("M1", 3),
        ("M1", 10),
        ("M2", 3),
        ("M2", 10),
    ]
    assert package["meta"]["source"] == "pipeline"


def test_m2_links_on_pseudonyms_and_m1_does_not(built):
    runs = built[0]["tenants"][0]["runs"]
    m1, m2 = runs[0]["zoneC"]["linkage"], runs[2]["zoneC"]["linkage"]
    assert m1["matchRate"] is None
    assert m2["matched"] == m2["candidates"] and m2["matchRate"] == 1.0
    assert runs[2]["zoneD"]["analysisBase"] < runs[0]["zoneD"]["analysisBase"]


def test_suppression_grows_with_k(built):
    runs = built[0]["tenants"][0]["runs"]
    primary = [sum(c["reason"] == "primary" for c in r["zoneD"]["detail"]) for r in runs]
    assert primary[0] <= primary[1] and primary[2] <= primary[3]


def test_zone_d_contains_no_identifiers(built):
    package, forbidden = built
    text = json.dumps([r["zoneD"] for r in package["tenants"][0]["runs"]])
    assert not any(token in text for token in list(forbidden)[:500])


@pytest.mark.parametrize(
    "manipulate",
    [
        lambda run, cell: cell.update(n=run["config"]["k"] - 1),
        lambda run, cell: cell.update(suppressed=True, reason="primary"),
        lambda run, cell: cell.update(customer_id="K0000001"),
        lambda run, cell: run["zoneD"]["kpis"][0].update(n=1),
    ],
    ids=["cell-below-k", "suppressed-with-values", "identifier-column", "kpi-below-k"],
)
def test_r1_rejects_manipulated_output(built, manipulate):
    package, forbidden = copy.deepcopy(built[0]), built[1]
    manipulate(*_published(package))
    with pytest.raises(ExportError, match="R1"):
        check_release(package, forbidden)


def test_r1_rejects_leaked_identifier(built):
    package, forbidden = copy.deepcopy(built[0]), built[1]
    run, cell = _published(package)
    cell["row"] = next(iter(forbidden))
    with pytest.raises(ExportError, match="identifier"):
        check_release(package, forbidden)


def test_export_aborts_without_writing(built, monkeypatch, tmp_path, capsys):
    package, forbidden = copy.deepcopy(built[0]), built[1]
    run, cell = _published(package)
    cell["n"] = run["config"]["k"] - 1
    monkeypatch.setattr(export_module, "build_package", lambda *a, **kw: (package, forbidden))
    with pytest.raises(SystemExit) as exc:
        main(["--out", str(tmp_path)])
    assert exc.value.code == 1
    assert "R1 check failed" in capsys.readouterr().err
    assert not any(tmp_path.iterdir())


def test_export_writes_valid_package(built, monkeypatch, tmp_path):
    monkeypatch.setattr(export_module, "build_package", lambda *a, **kw: built)
    path = export_module.export(tmp_path)
    data = json.loads(path.read_text(encoding="utf-8"))
    assert data["meta"]["schemaVersion"].startswith("1.")
    assert path.stat().st_size < 5 * 1024 * 1024


def test_real_data_evaluation_comes_first(tmp_path):
    example = repo_root() / "contracts" / "demo-data" / "example" / "demo-data.json"
    real = copy.deepcopy(json.loads(example.read_text(encoding="utf-8"))["evaluation"])
    real["tenant"] = "gss_1972_2024"
    real["dataSource"] = {
        "id": "gss",
        "label": "General Social Survey 1972–2024",
        "kind": "real",
        "description": "Echte Befragte als Grundgesamtheit.",
        "population": 60_000,
        "invited": 5_000,
        "target": {
            "variable": "satfin",
            "label": "Zufriedenheit mit der finanziellen Lage",
            "scaleMin": 1,
            "scaleMax": 3,
            "topBox": "Top-Box",
        },
        "roles": [{"role": "Segmente", "value": "Region × Bildung"}],
        "url": "https://gss.norc.org/get-the-data",
    }
    path = tmp_path / "evaluation.json"
    path.write_text(json.dumps(real), encoding="utf-8")
    package, _ = build_package(
        FAST, tenants=["stadtwerke_musterstadt"], evaluation=None, evaluation_real=path
    )
    validate_schema(package, SCHEMA)
    assert [e["tenant"] for e in package["evaluations"]][0] == "gss_1972_2024"
    assert package["evaluations"][1] == package["evaluation"]
    assert package["meta"]["schemaVersion"] == "1.2.0"
