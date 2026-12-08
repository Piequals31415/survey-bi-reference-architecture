# Notebooks

| Notebook | Inhalt |
|---|---|
| [warum-naiver-join-scheitert.ipynb](warum-naiver-join-scheitert.ipynb) | Vier Szenarien, an denen naives Zusammenführen von Befragungs- und CRM-Daten rechtlich und statistisch scheitert: Direkt-Join, Selektionsbias durch die Verknüpfungseinwilligung, Re-Identifikation ohne Privacy Gate, Massenimputation auf den Kundenstamm |

Die Notebooks sind mit Ausgaben und Grafiken gespeichert, GitHub zeigt sie direkt im Browser an. Sie verwenden die Pakete aus [`services/methods`](../services/methods/README.md) mit festem Seed (`20260`) und laufen reproduzierbar durch.

## Ausführen

Aus dem Wurzelverzeichnis des Repositorys. Jupyter und Matplotlib werden nur für den Aufruf ergänzt; `services/methods/uv.lock` bleibt unverändert.

```bash
# erneut ausführen und Ausgaben speichern (≈ 2 Minuten)
uv run --project services/methods --with jupyter --with matplotlib \
  jupyter nbconvert --to notebook --execute --inplace \
  --ExecutePreprocessor.timeout=1200 notebooks/warum-naiver-join-scheitert.ipynb

# interaktiv
uv run --project services/methods --with jupyter --with matplotlib jupyter lab notebooks/
```

## HTML-Fassung

Die Weboberfläche liefert eine statische HTML-Fassung mit allen Ausgaben und Grafiken aus ([`apps/web/public/notebooks/`](../apps/web/public/notebooks/), [online](https://piequals31415.github.io/survey-bi-reference-architecture/notebooks/warum-naiver-join-scheitert.html)). Nach Änderungen am Notebook neu erzeugen und mit einchecken:

```bash
notebooks/export-html.sh
```

Das Skript führt das Notebook nicht aus, sondern übernimmt die gespeicherten Ausgaben. Nur der Formelsatz (MathJax) wird beim Ansehen aus dem Netz nachgeladen.

Lint: `uv run --project services/methods ruff check --config services/methods/pyproject.toml notebooks/`
