"""Import source deliverable leaves without summing overlapping parent totals."""
import argparse
import csv
from datetime import datetime, timezone
import hashlib
import io
import json
import math
from pathlib import Path
import re
import subprocess
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]


def normalize(value):
    value = re.sub(r"^(?:[IVXLCDM]+|\d+)\.\s*", "", value.strip())
    return re.sub(r"[^a-z0-9]+", " ", value.casefold()).strip()


# Printed unit names that differ from the entity's name in data/ppb-2027.json.
# The same three special political missions need the results importer's
# nameAliases (scripts/import-programme-budget.mjs).
SOURCE_UNIT_ALIASES = {
    normalize(name): identifier for name, identifier in [
        # The 2027 Section 3/Add.2 fascicle documents the mission's rename.
        ("Mission of the Secretary-General’s Good Offices in Cyprus", "gom-cyprus"),
        ("Support for the implementation of Security Council resolution 1559 (2004)", "osesg-scres1559"),
        ("Office of the Focal Point for Delisting", "focal-point"),
    ]
}


def match_name(name, candidates):
    key = normalize(name)
    if not key:
        return []
    alias = SOURCE_UNIT_ALIASES.get(key)
    return [entity for entity in candidates
            if entity["id"] == alias or normalize(entity["name"]) == key or normalize(entity["code"] or "") == key]


def select_entity(row, candidates, unit_path=""):
    label = row["entity"].strip()
    names = [normalize(label), normalize(row["table_title"].split(":")[0])]
    matches = [entity for entity in candidates if normalize(entity["name"]) in names or normalize(entity["code"] or "") in [name for name in names if name]]
    if not matches:
        matches = match_name(label, candidates)
    if len(matches) == 1:
        return matches[0]
    # The innermost printed unit that names an entity owns the table: a
    # special political mission under its cluster heading ("III. Special
    # political missions > 7. United Nations Verification Mission in
    # Colombia"), or the Office of the High Commissioner for its
    # cross-cutting table (A/81/6 (Sect. 24), Table 24.1).
    for name in reversed(unit_path.split(" > ") if unit_path else []):
        found = match_name(name, candidates)
        if len(found) == 1:
            return found[0]
    # Named units in shared documents must never be replaced by a section host.
    if not label and row["subprogramme_no"]:
        hosts = {"3": "dppa", "5": "dpo", "8": "ola", "18": "eca", "24": "ohchr", "27": "ocha"}
        host = next((entity for entity in candidates if entity["id"] == hosts.get(row["section"])), None)
        if host:
            return host
    if len(candidates) == 1 and (not label or normalize(candidates[0]["name"]) == normalize(label)):
        return candidates[0]
    return None


# The parts of data/ppb-2027.json the mapping reads: the entities without
# their results (performance, planned, origin) and the budget sections.
# Its sha256 binds the deliverables to the snapshot; a new results import
# that leaves this projection unchanged does not need a new mapping run
# (tests/secretariat-deliverables.test.mjs computes the same hash).
RESULT_KEYS = {"performance", "planned", "origin"}


def mapping_projection_sha256(snapshot):
    def strip(value):
        if isinstance(value, list):
            return [strip(item) for item in value]
        if isinstance(value, dict):
            return {key: strip(item) for key, item in value.items() if key not in RESULT_KEYS}
        return value

    text = json.dumps({"entities": strip(snapshot["entities"]), "budgetSections": snapshot["budgetSections"]},
                      ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def read_hierarchy_export(directory, snapshot):
    """Use the same hash-bound source context as the Results snapshot."""
    manifest_bytes = (directory / "manifest.json").read_bytes()
    manifest_sha = hashlib.sha256(manifest_bytes).hexdigest()
    manifest = json.loads(manifest_bytes)
    outputs = {item["path"]: item["sha256"] for item in manifest["outputs"]}
    inputs = []

    def dataset(name):
        relative = f"portal-data/ppb/{name}/2027.json"
        content = (directory / relative).read_bytes()
        digest = hashlib.sha256(content).hexdigest()
        if outputs.get(relative) != digest:
            raise ValueError(f"Source hierarchy checksum mismatch: {name}")
        # The same dataset as the Results snapshot (the mapping reads only
        # these two datasets of the export; other exports may differ).
        if snapshot["hashes"].get(name) != digest:
            raise ValueError(f"Deliverables hierarchy and Results use different {name}")
        inputs.append({"path": relative, "sha256": digest})
        data = json.loads(content)
        return [
            {key: data["dict"][key][value] if kind == "dict" and value is not None else value
             for key, kind, value in zip(data["columns"], data["types"], values)}
            for values in data["rows"]
        ]

    outline = dataset("document_outline")
    objectives = dataset("results_objectives")
    table_contexts = {}
    for row in outline:
        if row["node_kind"] not in {"heading", "table_caption"}:
            continue
        match = re.match(r"^Table\s+([^\s:]+)", row["text"] or "", re.I)
        if match:
            table_contexts.setdefault((row["symbol"], match[1]), set()).add(row["unit_path"] or "")
    component_names = {}
    for entity in snapshot["entities"]:
        for programme in entity["subprogrammes"]:
            for section in programme["sections"]:
                name = section.get("component")
                if not name:
                    continue
                numbers = {str(row["unit_no"]) for row in objectives
                           if row["symbol"] == section["symbol"] and row["unit_type"] == "component"
                           and normalize(row["unit_name"] or "") == normalize(name)}
                for number in numbers:
                    component_names.setdefault((entity["id"], programme["id"], number), set()).add(name)
    return table_contexts, component_names, {"manifestSha256": manifest_sha, "inputs": inputs}


def hierarchy_context(row, entity, table_contexts, component_names, sections):
    paths = table_contexts.get((row["symbol"], row["table_id"]), set())
    if len(paths) > 1:
        raise ValueError(f"Ambiguous table hierarchy: {row['symbol']} Table {row['table_id']}")
    path = next(iter(paths), "")
    source_programme = None
    source_component = None
    for label in path.split(" > "):
        match = re.match(r"^Subprogramme\s+(\d+)\s*[–—.:-]\s*(.+)$", label, re.I)
        if match:
            source_programme = (match[1], match[2])
        match = re.match(r"^Component\s+(\d+)\s*[–—.:-]\s*(.+)$", label, re.I)
        if match:
            source_component = (match[1], match[2])
    number = source_programme[0] if source_programme else row["subprogramme_no"]
    programme = None
    if number:
        candidates = [p for p in entity["subprogrammes"] if str(p["number"]) == number]
        printed_name = source_programme[1] if source_programme else row["subprogramme_label"].strip()
        if re.fullmatch(r"component\s+\d+[.]?", printed_name, re.I):
            printed_name = ""
        matches = [p for p in candidates if normalize(p["name"]) == normalize(printed_name)]
        if len(matches) == 1:
            programme = {"id": matches[0]["id"], "name": matches[0]["name"]}
        elif not printed_name and len(candidates) == 1:
            programme = {"id": candidates[0]["id"], "name": candidates[0]["name"]}
        elif printed_name:
            # Some historical annexes contain deliverables but no result stories.
            # Keep their printed names separate from a differently named current
            # subprogramme with the same number, using the Results ID convention.
            identifier = f"{row['section'].lower()}-sp-{number}"
            if candidates:
                identifier += "-" + re.sub(r"[^a-z0-9]+", "-", printed_name.casefold()).strip("-")
            programme = {"id": identifier, "name": printed_name}
        else:
            raise ValueError(f"Missing descriptive subprogramme: {row['symbol']} Table {row['table_id']}")
    component_number = source_component[0] if source_component else row["component_no"] or None
    component = source_component[1] if source_component else None
    if component_number and not component:
        names = component_names.get((entity["id"], programme["id"] if programme else None, component_number), set())
        if len(names) != 1:
            raise ValueError(f"Missing or ambiguous component title: {row['symbol']} Table {row['table_id']}")
        component = next(iter(names))
    section = sections[row["section"]]
    return {"budgetSection": {"id": f"section:{row['section']}", "number": row["section"], "name": section["title"],
                              "programme": section.get("programme")},
            **({"subprogramme": programme} if programme else {}),
            "component": component, "componentNumber": component_number,
            "sourceUnitPath": path}


def export_identity(results_export, source):
    """A repo-relative path when the export lives in the source checkout;
    otherwise nothing: a local working folder is no provenance, and the
    input hashes already tie the export to the results snapshot."""
    try:
        return {"path": str(results_export.resolve().relative_to(source.resolve()))}
    except ValueError:
        return {}


def main(source, results_export=None):
    mapping_bytes = (ROOT / "data/ppb-2027.json").read_bytes()
    snapshot = json.loads(mapping_bytes)
    results_export = results_export or source / "data/processed/ppb2027/results-export-advisory-components"
    table_contexts, component_names, hierarchy_evidence = read_hierarchy_export(results_export, snapshot)
    sections = {section["section"]: section for section in snapshot["budgetSections"]}
    entities = snapshot["entities"]
    canonical_entity_ids = {entity["id"] for entity in entities}
    by_symbol = {}
    for entity in entities:
        for section in entity["overview"] + [s for p in entity["subprogrammes"] for s in p["sections"]]:
            by_symbol.setdefault(section["symbol"], {})[entity["id"]] = entity
    files = [source / "data/processed/ppb2027/extracted" / name for name in ["deliverables.csv", "deliverables_narrative.csv"]]
    input_bytes = [path.read_bytes() for path in files]
    readers = [csv.DictReader(io.StringIO(content.decode("utf-8"))) for content in input_bytes]
    for path, reader in zip(files, readers):
        if "standardized_subcategory" not in (reader.fieldnames or []):
            raise ValueError(f"{path.name} lacks standardized_subcategory. Regenerate the programme-budget-data deliverables export.")
    quantified, narratives = map(list, readers)
    grouped = {}
    for row in quantified:
        grouped.setdefault((row["table_uid"], row["row_seq"]), []).append(row)
    parents = {(row["table_uid"], row["parent_seq"]) for row in quantified if row["parent_seq"]}
    leaves = [(rows[0], rows, "numeric") for key, rows in grouped.items() if key not in parents]
    leaves += [(row, [], "narrative") for row in narratives]
    records = []
    unresolved = {}
    for row, values, kind in leaves:
        candidates = list(by_symbol.get(row["symbol"], {}).values())
        label = row["entity"].strip()
        unit_paths = table_contexts.get((row["symbol"], row["table_id"]), set())
        entity = select_entity(row, candidates, next(iter(unit_paths)) if len(unit_paths) == 1 else "")
        if not entity:
            name = re.sub(r"^[IVXLCDM]+\.\s*", "", label) or row["table_title"]
            identifier = "source-" + hashlib.sha256(f"{row['symbol']}:{name}".encode()).hexdigest()[:12]
            entity = {"id": identifier, "name": name, "code": None, "mainPriority": "Other budget units", "subprogrammes": []}
            unresolved[identifier] = {"name": name, "symbol": row["symbol"]}
        context = hierarchy_context(row, entity, table_contexts, component_names, sections)
        details_available = entity["id"] in canonical_entity_ids and (
            not context.get("subprogramme") or any(
                programme["id"] == context["subprogramme"]["id"]
                for programme in entity["subprogrammes"]
            )
        )
        programme_label = context["subprogramme"]["name"] if context.get("subprogramme") else "Programme-wide deliverables" if row["level"] == "programme" else "Entity-wide deliverables"
        observations = []
        for value in values:
            number = float(value["value_num"]) if value["value_num"] else None
            if number is not None and not math.isfinite(number):
                raise ValueError(f"Non-finite deliverable value in {row['table_uid']}:{row['row_seq']}")
            if any(entry["year"] == int(value["calendar_year"]) and entry["measure"] == value["measure"] for entry in observations):
                raise ValueError(f"Duplicate year/measure in {row['table_uid']}:{row['row_seq']}")
            observations.append({"year": int(value["calendar_year"]), "measure": value["measure"], "value": number,
                                 "raw": value["value_raw"], "note": value["value_note"]})
        # A narrative line is its own title. Its subcategory_label is the
        # heading it sits under, never the text of another line.
        if kind == "narrative":
            title = row.get("text") or row.get("item_label") or row["category_label"]
        else:
            title = row.get("item_label") or row.get("subgroup_label") or row.get("subcategory_label") or row["category_label"]
        identifier = f"{kind}:{row['table_uid']}:{row['row_seq']}"
        records.append({"id": identifier, "kind": kind, "title": title, "description": row.get("text", ""),
                        "unit": row.get("unit", ""), "entity": {"id": entity["id"], "name": entity["name"], "code": entity["code"]},
                        "priority": entity["mainPriority"] or "Other budget units", "programme": programme_label,
                        "sourceLevel": row["level"], **context, "detailsAvailable": details_available,
                        "standardizedSubcategory": row["standardized_subcategory"] or None,
                        "category": row["category_label"], "categoryCode": row["category_code"], "hierarchy": row["hierarchy_path"],
                        "table": row["table_id"], "symbol": row["symbol"], "observations": observations,
                        "source": "https://documents.un.org/api/symbol/access?" + urlencode({"s": row["symbol"], "l": "en", "t": "pdf"}),
                        "attribution": "source-unit" if entity["id"].startswith("source-") else "matched-entity"})
    output = {"edition": 2027, "retrievedAt": datetime.now(timezone.utc).isoformat(),
              "sourceRepository": "https://github.com/united-nations/programme-budget-data", "records": records}
    target = ROOT / "public/data/secretariat-deliverables-2027.json"
    target.write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n")
    try:
        revision = subprocess.check_output(["git", "-C", str(source), "rev-parse", "HEAD"], text=True).strip()
    except (OSError, subprocess.CalledProcessError):
        revision = None
    evidence = {"edition": 2027, "retrievedAt": output["retrievedAt"], "sourceRevision": revision,
                "inputs": [{"path": str(path.relative_to(source)), "sha256": hashlib.sha256(content).hexdigest()} for path, content in zip(files, input_bytes)],
                "mappingSnapshotSha256": hashlib.sha256(mapping_bytes).hexdigest(),
                "mappingProjectionSha256": mapping_projection_sha256(snapshot),
                "hierarchySource": export_identity(results_export, source) | hierarchy_evidence,
                "numericLeaves": sum(r["kind"] == "numeric" for r in records), "narrativeLeaves": len(narratives),
                "unmatchedSourceUnits": list(unresolved.values()), "basis": "Leaf rows only. No aggregation of subtotals and their components; unmatched units retain their printed identity."}
    (ROOT / "data/secretariat-deliverables-sources.json").write_text(json.dumps(evidence, indent=2) + "\n")
    print(f"Imported {len(records)} deliverables: {evidence['numericLeaves']} numerical, {len(narratives)} narrative; {len(unresolved)} unmatched source units retained by printed name.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=ROOT.parent / "programme-budget-data")
    parser.add_argument("--results-export", type=Path)
    args = parser.parse_args()
    main(args.source, args.results_export)
