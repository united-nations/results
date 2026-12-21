# /// script
# requires-python = ">=3.13"
# dependencies = ["pypdf>=5"]
# ///
"""Extract the results-based budgeting frameworks of the peacekeeping reports.

Since the 2026/27 cycle the Secretary-General issues one report per mission
with the budget performance for 2024/25 and the proposed budget for 2026/27.
Section I.G "Results-based budgeting frameworks" lists, per component, the
expected accomplishments and their indicators of achievement with a five-year
series: 2022/23–2024/25 actual, 2025/26–2026/27 planned. Brindisi and Entebbe
print some indicators as Word charts with "Planned" and "Actual" series.

Run:  uv run python/15-extract_peacekeeping_results.py [--source DIR]
Writes data/peacekeeping-2026-27.json. Printed text stays as printed (`raw`);
`value` is set only where the text is one number.
"""
import argparse
import hashlib
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(Path(__file__).resolve().parent))
from docx_reader import read  # noqa: E402

DEFAULT_SOURCE = ROOT.parent / "programme-budget-data/data/downloads/pko2026"
OUT = ROOT / "data/peacekeeping-2026-27.json"

CYCLE = "2026/27"

# Where the extracted document is not the Secretary-General's budget report.
DOCUMENTS = {
    "unsoh": {
        "kind": "acabq",
        "title": "ACABQ report on the financing arrangements of UNSOH, 1 October 2025 to 30 June 2026",
        "missing": ["A/80/630", "A/80/860"],
        "note": "The Secretary-General's budget reports for UNSOH (A/80/630, A/80/860), which ACABQ reviews in A/80/604/Add.8, are not in the downloads.",
    },
}
ACTUAL_PERIODS = ("2021/22", "2022/23", "2023/24", "2024/25")
PLANNED_PERIODS = ("2025/26", "2026/27")

# The reports of the cycle (Secretary-General, not ACABQ), except UNSOH:
# A/80/567 is the ACABQ report on its financing arrangements, which has no
# results framework (the Secretary-General's UNSOH budget reports, A/80/630
# and A/80/860, are not in the downloads). Kinds as in Open UN: peacekeeping
# mission, support office (UNSOS, UNSOH) or service centre (RSCE, UNGSC).
MISSIONS = [
    ("A/80/623", "minusca", "MINUSCA", "United Nations Multidimensional Integrated Stabilization Mission in the Central African Republic", "Central African Republic", "mission"),
    ("A/80/624", "monusco", "MONUSCO", "United Nations Organization Stabilization Mission in the Democratic Republic of the Congo", "Democratic Republic of the Congo", "mission"),
    ("A/80/621", "unmiss", "UNMISS", "United Nations Mission in South Sudan", "South Sudan", "mission"),
    ("A/80/614", "unisfa", "UNISFA", "United Nations Interim Security Force for Abyei", "Abyei", "mission"),
    ("A/80/634", "unifil", "UNIFIL", "United Nations Interim Force in Lebanon", "Lebanon", "mission"),
    ("A/80/596", "undof", "UNDOF", "United Nations Disengagement Observer Force", "Golan", "mission"),
    ("A/80/607", "unficyp", "UNFICYP", "United Nations Peacekeeping Force in Cyprus", "Cyprus", "mission"),
    ("A/80/600", "minurso", "MINURSO", "United Nations Mission for the Referendum in Western Sahara", "Western Sahara", "mission"),
    ("A/80/615", "unmik", "UNMIK", "United Nations Interim Administration Mission in Kosovo", "Kosovo", "mission"),
    ("A/80/628", "unsos", "UNSOS", "United Nations Support Office in Somalia", "Somalia", "support-office"),
    ("A/80/567", "unsoh", "UNSOH", "United Nations Support Office in Haiti", "Haiti", "support-office"),
    ("A/80/611", "rsce", "RSCE", "Regional Service Centre in Entebbe", "Entebbe, Uganda", "service-centre"),
    ("A/80/605", "unlb", "UNGSC", "United Nations Global Service Centre (Brindisi and Valencia)", "Brindisi, Italy", "service-centre"),
]

# A period label: "2024/25", "2026/2027" or a calendar year "2024" (UNSOS
# support to UNTMIS), followed by ":" or ";" or, where the colon is missing,
# by the number ("2025/26 ≥ 28.0 per cent").
YEAR = re.compile(r"(?<![/\w])(20\d\d)(?:/(?:20)?(\d\d))?(?![\d/])\s*(?::|;|(?=\s+[≥≤<>]?\s*\d))")
NUMBER = r"\d{1,3}(?:[ , ]\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?"
VALUE = re.compile(
    rf"^(?P<cmp>≥|≤|>|<|at least|at most|up to|maximum of|minimum of)?\s*"
    rf"(?P<num>{NUMBER})\s*"
    r"(?P<unit>per ?cent|%|million|hours?|days?|calendar days|working days)?$",
    re.I,
)
STATES = {
    "not applicable": "not-applicable",
    "not available": "not-available",
    "data not available": "not-available",
    "n/a": "not-applicable",
    "yes": "yes",
    "no": "no",
}


def url(symbol, page=None):
    base = f"https://documents.un.org/api/symbol/access?s={symbol}&l=en&t=pdf"
    return f"{base}#page={page}" if page else base


def parse_value(raw):
    text = raw.strip().rstrip(".;,:").strip()
    # A closing parenthesis ends the value only where none opened in it:
    # "100 per cent (acted upon within 10 working days)" keeps its own.
    while text.endswith(")") and text.count(")") > text.count("("):
        text = text[:-1].rstrip(".;, ")
    out = {"raw": text}
    low = text.casefold()
    if low in STATES:
        out["state"] = STATES[low]
        return out
    m = VALUE.match(text)
    if m:
        num = float(re.sub(r"[ , ]", "", m.group("num")))
        unit = (m.group("unit") or "").casefold()
        if unit == "million":
            num *= 1_000_000
            out["unit"] = "count"
        elif unit in ("per cent", "percent", "%"):
            out["unit"] = "percent"
        elif unit.startswith(("hour",)):
            out["unit"] = "hours"
        elif "day" in unit:
            out["unit"] = "days"
        else:
            out["unit"] = "count"
        out["value"] = int(num) if num == int(num) else num
        if m.group("cmp"):
            out["comparator"] = {"at least": "≥", "minimum of": "≥", "at most": "≤", "maximum of": "≤", "up to": "≤"}.get(m.group("cmp").casefold(), m.group("cmp"))
    return out


def period_kind(period, comparator=None):
    """Actual for the years up to 2024/25 (or calendar 2024), planning figure
    after. A past value printed with ≥ or ≤ reads as a target: 'unclear'.
    Calendar 2025 is unclear (the report does not say if the year is closed)."""
    if "/" in period:
        start = int(period[:4])
        kind = "actual" if start <= 2024 else "planned"
    else:
        year = int(period)
        kind = "actual" if year <= 2024 else ("unclear" if year == 2025 else "planned")
    if kind == "actual" and comparator:
        return "unclear"
    return kind


def label(hit):
    return f"{hit.group(1)}/{hit.group(2)}" if hit.group(2) else hit.group(1)


def parse_series(body):
    """Split '… (2022/23: 1; 2023/24: 2; …)' into the name and the series."""
    hits = list(YEAR.finditer(body))
    if not hits:
        return body.strip(), []
    name = body[: hits[0].start()].rstrip().rstrip("(").rstrip()
    series = []
    for i, hit in enumerate(hits):
        end = hits[i + 1].start() if i + 1 < len(hits) else len(body)
        chunk = body[hit.end() : end].strip()
        chunk = re.sub(r"[;,]\s*$", "", chunk).strip()

        v = parse_value(chunk)
        period = label(hit)
        if period in {e["period"] for e in series}:
            raise ValueError(f"period {period} twice in {body[:80]!r}")
        series.append({"period": period, "kind": period_kind(period, v.get("comparator")), **v})
    return name, series


def chart_value(text, fmt, label=None):
    """A chart value as the report prints it. A hand-typed data label is
    what the reader sees (Brindisi 1.2.1 prints "94%" over a 0.91 bar), so
    it wins. Otherwise fractions in a '0.0%' format become per cent with
    that number of decimals, and a '0.0' format rounds."""
    if label and "[" not in label:  # "[VALUE]" is a field, not typed text
        return re.sub(r"\s*%$", " per cent", label.strip())
    if fmt and re.fullmatch(r"0(\.0+)?", fmt):
        decimals = len(fmt.split(".")[1]) if "." in fmt else 0
        num = round(float(text), decimals)
        return str(int(num)) if decimals == 0 else f"{num:.{decimals}f}"
    if fmt and "%" in fmt:
        decimals = len(fmt.split(".")[1].rstrip("%")) if "." in fmt else 0
        pct = round(float(text) * 100, decimals)
        pct = int(pct) if decimals == 0 else pct
        return f"{pct} per cent"
    num = float(text)
    return str(int(num)) if num == int(num) else str(round(num, 4))


def chart_series(chart):
    """Word chart data: one entry per period, the actual value where there is
    one, with the planned value of the same year beside it."""
    by = {}
    for s in chart["series"]:
        kind = s["name"].strip().casefold()
        if kind not in ("planned", "actual"):
            raise ValueError(f"unknown chart series {s['name']!r} in {chart['part']}")
        labels = {int(k): v for k, v in s.get("labels", {}).items()}
        for idx, (cat, val) in enumerate(zip(s["cat"], s["val"])):
            if val in (None, ""):
                continue
            fmt = s.get("labelFormat") or s.get("format")
            by.setdefault(cat, {})[kind] = chart_value(val, fmt, labels.get(idx))
    out = []
    for period, vals in by.items():
        kind = "actual" if "actual" in vals else "planned"
        entry = {"period": period, "kind": kind, **parse_value(vals.get("actual", vals.get("planned")))}
        if "actual" in vals and "planned" in vals:
            entry["planned"] = parse_value(vals["planned"])
        out.append(entry)
    return out


def split_indicators(cell):
    return [p for p in re.split(r"\n(?=\s*\d+\.\d+\.\d+)", cell) if p.strip()]


def frameworks(items, symbol):
    components, comp = [], None
    inside = False
    for item in items:
        if item[0] == "p":
            text = item[2].strip()
            if re.search(r"Results-based budgeting frameworks\s*$", text) and not text.startswith("|"):
                inside = True
                continue
            if inside and re.match(r"^(II|III)\.\s", text):
                break
            if inside and re.match(r"^Component\b", text):
                comp = {"title": text, "accomplishments": []}
                components.append(comp)
            continue
        if not inside:
            continue
        rows = item[1]
        if not rows or not rows[0] or not rows[0][0].startswith("Expected accomplishment"):
            continue
        if comp is None:  # Brindisi: one framework table without a component heading
            comp = {"title": "Component: support", "accomplishments": []}
            components.append(comp)
        acc = None
        for row in rows[1:]:
            first = row[0].strip()
            if first.startswith("External factors"):
                break
            if first.startswith("Expected accomplishment"):  # header repeated at a page break
                continue
            if first and first not in ("<", "^"):
                m = re.match(r"(\d+\.\d+)\s+(.*)", first, re.S)
                if m:
                    acc = {"id": m.group(1), "text": " ".join(m.group(2).split()), "indicators": []}
                    comp["accomplishments"].append(acc)
            rest = [c for c in row[1:] if c not in ("<", "^")]
            cell = rest[-1] if rest else ""
            if not cell.strip():
                continue
            for part in split_indicators(cell):
                m = re.match(r"\s*(\d+\.\d+\.\d+)\s*(.*)", part, re.S)
                if not m:
                    raise ValueError(f"{symbol}: indicator without number: {part[:80]!r}")
                body = m.group(2)
                chart = None
                cm = re.search(r"\{\{chart:(.*?)\}\}\s*$", body, re.S)
                if cm:
                    chart = json.loads(cm.group(1))
                    body = body[: cm.start()]
                body = " ".join(body.split())
                name, series = parse_series(body)
                if chart:
                    if series:
                        raise ValueError(f"{symbol} {m.group(1)}: both chart and text series")
                    series = chart_series(chart)
                if acc is None:
                    raise ValueError(f"{symbol} {m.group(1)}: indicator before any accomplishment")
                acc["indicators"].append({"id": m.group(1), "text": name, "chart": bool(chart), "series": series})
    for c in components:
        m = re.match(r"Component\s*(\d*)\s*:?\s*(.*)", c["title"])
        c["number"] = int(m.group(1)) if m.group(1) else None
        c["name"] = m.group(2).strip()
        # Only the component named "support" holds the standard mission
        # support indicators; "support for political processes" is substantive.
        c["kind"] = "support" if c["name"].strip().casefold() == "support" else "substantive"
    return components


def implementation(items):
    """The paragraphs of I.B 'Budget implementation for 2024/25'."""
    out, inside = [], False
    for item in items:
        if item[0] != "p":
            continue
        text = item[2].strip()
        if re.match(r"^B\.\s+Budget implementation", text):
            inside = True
            continue
        if inside and re.match(r"^[C-Z]\.\s", text):
            break
        if inside and re.match(r"^\d+\.\s", text):
            out.append(re.sub(r"^\d+\.\s+", "", " ".join(text.split())))
    return out


def find_pages(pdf, components):
    """Page of each indicator in the PDF: its number followed by its first words."""
    from pypdf import PdfReader

    pages = [re.sub(r"\s+", " ", p.extract_text() or "") for p in PdfReader(pdf).pages]
    found = {}
    for comp in components:
        for acc in comp["accomplishments"]:
            for ind in acc["indicators"]:
                words = " ".join(ind["text"].split()[:4])
                pat = re.compile(re.escape(ind["id"]) + r"\s*" + re.escape(words).replace(r"\ ", r"\s*"))
                hits = [i + 1 for i, t in enumerate(pages) if pat.search(t)]
                if hits:
                    found[ind["id"]] = hits[-1]  # the contents page never lists indicators
    return found


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", default=os.environ.get("PEACEKEEPING_SOURCE_DIR", DEFAULT_SOURCE))
    args = ap.parse_args()
    src = Path(args.source)
    missions, sources = [], []
    for symbol, mid, acronym, name, place, kind in MISSIONS:
        stem = symbol.replace("/", "_")
        docx, pdf = src / f"{stem}.docx", src / f"{stem}.pdf"
        items = read(docx)
        comps = frameworks(items, symbol)
        pages = find_pages(pdf, comps) if comps else {}
        n = 0
        for c in comps:
            for a in c["accomplishments"]:
                for ind in a["indicators"]:
                    n += 1
                    if ind["id"] in pages:
                        ind["page"] = pages[ind["id"]]
        sources.append({
            "symbol": symbol,
            "url": url(symbol),
            "sha256Docx": hashlib.sha256(docx.read_bytes()).hexdigest(),
            "sha256Pdf": hashlib.sha256(pdf.read_bytes()).hexdigest(),
        })
        missions.append({
            "id": mid, "acronym": acronym, "name": name, "place": place, "kind": kind,
            "symbol": symbol, "url": url(symbol),
            "implementation": implementation(items),
            "components": comps,
            **({"document": DOCUMENTS[mid]} if mid in DOCUMENTS else {}),
        })
        print(f"{acronym:8} {symbol:9} {len(comps)} components, {n} indicators, {len(pages)} with page", file=sys.stderr)
    out = {
        "meta": {
            "cycle": CYCLE,
            "actualPeriods": list(ACTUAL_PERIODS[1:]),
            "plannedPeriods": list(PLANNED_PERIODS),
            "note": "Section I.G of each report. Values as printed (raw); value only where the text is one number.",
            "sources": sources,
        },
        "missions": missions,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    print(f"wrote {OUT.relative_to(ROOT)}", file=sys.stderr)


if __name__ == "__main__":
    main()
