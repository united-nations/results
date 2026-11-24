"""Compare local PPB links with the registry's resolved 2027 citation export.

This is a scoped compatibility check, not a production registry count. Re-run:
python scripts/audit-mandate-links.py ../programme-budget-data ../mandates
"""

import csv
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path
from urllib.parse import unquote, urlparse

programme_root = Path(sys.argv[1] if len(sys.argv) > 1 else "../programme-budget-data")
registry_root = Path(sys.argv[2] if len(sys.argv) > 2 else "../mandates")
ppb_path = programme_root / "apps/portal/public/data/ppb/legislative_mandates/2027.json"
registry_path = registry_root / "data/processed/ppb2027/all_mandates_resolved.csv"
source = json.loads(ppb_path.read_text())
rows = [
    {
        key: source["dict"][key][value] if kind == "dict" and value is not None else value
        for key, kind, value in zip(source["columns"], source["types"], row)
    }
    for row in source["rows"]
]
links = []
for row in rows:
    for label, url in json.loads(row["hyperlinks"] or "[]"):
        parsed = urlparse(url)
        if parsed.hostname not in {"docs.un.org", "undocs.org", "www.undocs.org"}:
            continue
        symbol = re.sub(r"^(?:en|fr|es|ar|zh|ru)/", "", unquote(parsed.path).lstrip("/"), flags=re.I).upper()
        links.append({"section": row["section"], "symbol": symbol, "label": label, "url": url, "unit_path": row["unit_path"]})
with registry_path.open() as handle:
    registry = list(csv.DictReader(handle))
legislative = [row for row in registry if row["Part In Document"] == "Legislative mandates"]
source_symbols = {row["symbol"] for row in links}
legislative_symbols = {row["Full Document Symbol"].upper() for row in legislative if row["Full Document Symbol"]}
registry_symbols = {row["Full Document Symbol"].upper() for row in registry if row["Full Document Symbol"]}
summary = {
    "edition": 2027,
    "productionVerified": False,
    "scope": "Local PPB legislative hyperlink targets versus local registry resolved citation rows. Different grains: source blocks/links, citations and distinct documents must not be counted interchangeably.",
    "inputs": [
        {"file": str(path.relative_to(root)), "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}
        for path, root in [(ppb_path, programme_root), (registry_path, registry_root)]
    ],
    "counts": {
        "ppb_blocks": len(rows),
        "ppb_official_document_hyperlinks": len(links),
        "ppb_distinct_linked_symbols": len(source_symbols),
        "registry_legislative_citations": len(legislative),
        "registry_distinct_legislative_symbols": len(legislative_symbols),
        "shared_distinct_legislative_symbols": len(source_symbols & legislative_symbols),
        "ppb_symbols_outside_registry_legislative_list": len(source_symbols - legislative_symbols),
        "registry_legislative_symbols_without_ppb_hyperlink": len(legislative_symbols - source_symbols),
        "ppb_symbols_absent_from_entire_local_registry_export": len(source_symbols - registry_symbols),
        "registry_citation_parts": dict(Counter(row["Part In Document"] for row in registry)),
    },
    "outside_legislative_scope": [
        {"symbol": symbol, "registry_parts": sorted({row["Part In Document"] for row in registry if row["Full Document Symbol"].upper() == symbol})}
        for symbol in sorted(source_symbols - legislative_symbols)
    ],
    "missing_link_examples": sorted(legislative_symbols - source_symbols)[:25],
    "recommendation": {
        "authority": "Use mandates.un.org's public API and returned canonical URLs for displayed symbols, counts and links; do not derive registry counts from raw PPB hyperlinks.",
        "scope": "Resolve ppb2027, stream ppb, section, entity and subprogramme with the registry's /api/v1/programmes rows. Preserve its budget_location row ID and every ancestor.",
        "counts": "Use /api/v1/documents pagination.total for the exact cycle/location scope with group=0. Count distinct documents, not citation rows or hyperlink occurrences. Decide explicitly whether foundational citations are included.",
        "links": "Use returned document pageUrl or the registry's own budget-location URL serialization.",
        "limitation": "The production API was inaccessible in this environment; local export comparisons do not establish the current live totals or the existence of every live detail page.",
    },
}
output = Path("data/mandate-compatibility-audit-2027.json")
output.write_text(json.dumps(summary, indent=2, ensure_ascii=False) + "\n")
print(json.dumps(summary["counts"], indent=2))
