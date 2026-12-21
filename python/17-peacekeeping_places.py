"""Mission places for the peacekeeping map, copied from Open UN.

Open UN (github.com/united-nations/transparency) keeps one reviewed point
per field mission in public/data/secretariat-entities.json (locations[]),
with a note on where the point is and why. This script reads that file at
a pinned commit (git show, so uncommitted changes in the checkout never
leak in) and writes data/peacekeeping-places.json for the 13 reports of
data/peacekeeping-2026-27.json. A missing mission fails the run.

Run:  python3 python/17-peacekeeping_places.py [--open ../open] [--commit SHA]
"""
import argparse
import hashlib
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
COMMIT = "350964c2b62a04c66c3a87745bea50ada834d1ab"  # 16 Dec 2026
FILE = "public/data/secretariat-entities.json"
# Our mission key -> Open UN location code.
CODES = {
    "minusca": "MINUSCA", "monusco": "MONUSCO", "unmiss": "UNMISS",
    "unisfa": "UNISFA", "unifil": "UNIFIL", "undof": "UNDOF",
    "unficyp": "UNFICYP", "minurso": "MINURSO", "unmik": "UNMIK",
    "unsos": "UNSOS", "unsoh": "UNSOH", "rsce": "RSCE", "unlb": "UNLB",
}
KEEP = ("budgetCategory", "area", "areaKind", "iso3", "lat", "long", "certainty", "note", "displayArea")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--open", default=str(ROOT.parent.parent / "open"))
    ap.add_argument("--commit", default=COMMIT)
    args = ap.parse_args()
    raw = subprocess.run(
        ["git", "-C", args.open, "show", f"{args.commit}:{FILE}"],
        check=True, capture_output=True,
    ).stdout
    source = json.loads(raw)
    by_code = {loc["code"]: loc for loc in source["locations"]}
    missions = json.loads((ROOT / "data/peacekeeping-2026-27.json").read_text())["missions"]
    places = {}
    for m in missions:
        code = CODES[m["id"]]
        loc = by_code.get(code)
        if loc is None:
            sys.exit(f"Open UN has no location {code} for {m['id']}")
        places[m["id"]] = {"code": code, "kind": loc["kind"], **{k: loc[k] for k in KEEP if k in loc}}
    out = {
        "meta": {
            "source": f"https://github.com/united-nations/transparency/blob/{args.commit}/{FILE}",
            "commit": args.commit,
            "sha256": hashlib.sha256(raw).hexdigest(),
            "placement": source["map_notes"]["placement"],
        },
        "places": places,
    }
    path = ROOT / "data/peacekeeping-places.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    print(f"wrote {path.relative_to(ROOT)} ({len(places)} places)")


if __name__ == "__main__":
    main()
