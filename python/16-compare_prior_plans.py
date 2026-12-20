# /// script
# requires-python = ">=3.13"
# dependencies = ["pypdf>=5"]
# ///
"""Compare each 2024/25 actual with the planning figure for 2024/25 in the
previous cycle's report (the 2025/26 budgets, A/79/7xx).

Match rule: the same indicator wording after normalization (lower case,
letters and digits only) within the same mission. No fuzzy matches: a
reworded indicator stays unmatched. Output data/peacekeeping-prior-plans-2024-25.json:
per mission and indicator the prior symbol, id, page and printed plan.

The site uses it for two things: the plan beside the actual, and a neutral
note where the "actual" prints exactly the old planning figure.

Run:  uv run python/16-compare_prior_plans.py [--source DIR]
"""
import argparse
import hashlib
import importlib.util
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from docx_reader import read  # noqa: E402

spec = importlib.util.spec_from_file_location("extract", HERE / "15-extract_peacekeeping_results.py")
extract = importlib.util.module_from_spec(spec)
spec.loader.exec_module(extract)

DEFAULT_SOURCE = ROOT.parent / "programme-budget-data/data/downloads/pko2025"
CURRENT = ROOT / "data/peacekeeping-2026-27.json"
OUT = ROOT / "data/peacekeeping-prior-plans-2024-25.json"

# The 2025/26 budget report of each mission (Secretary-General).
PRIOR = {
    "minusca": "A/79/765", "monusco": "A/79/744", "unmiss": "A/79/750",
    "unisfa": "A/79/741", "unifil": "A/79/752", "undof": "A/79/761",
    "unficyp": "A/79/733", "minurso": "A/79/736", "unmik": "A/79/735",
    "unsos": "A/79/755", "rsce": "A/79/751", "unlb": "A/79/767",
}


def norm(text):
    return re.sub(r"[^a-z0-9]+", " ", text.casefold()).strip()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--source", default=os.environ.get("PEACEKEEPING_PRIOR_DIR", DEFAULT_SOURCE))
    args = ap.parse_args()
    src = Path(args.source)
    current = json.loads(CURRENT.read_text())
    # The old reports print "2023/24: actual; 2024/25: plan; 2025/26: plan":
    # read the periods without the current cycle's actual/planned rule.
    extract.period_kind = lambda period, comparator=None: "prior"
    out, sources = {}, []
    for mission in current["missions"]:
        symbol = PRIOR.get(mission["id"])
        if not symbol:
            continue
        stem = symbol.replace("/", "_")
        docx, pdf = src / f"{stem}.docx", src / f"{stem}.pdf"
        comps = extract.frameworks(read(docx), symbol)
        pages = extract.find_pages(pdf, comps)
        old = {}
        for c in comps:
            for a in c["accomplishments"]:
                for i in a["indicators"]:
                    key = norm(i["text"])
                    if key in old:  # two indicators with one wording: no match
                        old[key] = None
                    else:
                        old[key] = i
        matches = {}
        for c in mission["components"]:
            for a in c["accomplishments"]:
                for i in a["indicators"]:
                    o = old.get(norm(i["text"]))
                    if not o:
                        continue
                    plan = next((e for e in o["series"] if e["period"] == "2024/25"), None)
                    if not plan:
                        continue
                    matches[i["id"]] = {
                        "priorId": o["id"],
                        "page": pages.get(o["id"]),
                        "plan": {k: v for k, v in plan.items() if k not in ("period", "kind")},
                    }
        out[mission["id"]] = {"symbol": symbol, "url": extract.url(symbol), "indicators": matches}
        sources.append({"symbol": symbol, "sha256Docx": hashlib.sha256(docx.read_bytes()).hexdigest()})
        print(f"{mission['acronym']:8} {symbol}: {len(matches)} matched", file=sys.stderr)
    OUT.write_text(json.dumps({
        "meta": {
            "note": "Planning figure for 2024/25 in the 2025/26 budget report, for indicators with the same wording. Exact matches only.",
            "sources": sources,
        },
        "missions": out,
    }, ensure_ascii=False, indent=1) + "\n")
    print(f"wrote {OUT.relative_to(ROOT)}", file=sys.stderr)


if __name__ == "__main__":
    main()
