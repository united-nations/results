// Sources overlay (?sources=1): the API copied from Open UN (open/r1-sources
// af6e284) and the stated totals of the Organizations page aggregates.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import ts from "typescript";
import { moduleAt } from "./moduleAt.mjs";

const { SRC_KINDS, srcAttrs, sourcesOn, withSources } = await moduleAt(
  "src/lib/sources/attrs.ts",
);
const {
  PARTS_FAMILIES,
  partsAttrs,
  partsId,
  partsVersion,
  readParts,
  hasParts,
  lazySrcAttrs,
  subscribeParts,
  checkParts,
  assertParts,
} = await moduleAt("src/lib/sources/parts.ts");
const { withPdfSha256, resultPageFrom } = await moduleAt(
  "src/lib/system-results.ts",
);

const json = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

test("srcAttrs sets kind, from and an optional note", () => {
  assert.deepEqual(srcAttrs("data", "a.json · x"), {
    "data-src-kind": "data",
    "data-src-from": "a.json · x",
  });
  assert.deepEqual(srcAttrs("quote", "A/81/6 PDF p. 3", "verbatim"), {
    "data-src-kind": "quote",
    "data-src-from": "A/81/6 PDF p. 3",
    "data-src-note": "verbatim",
  });
  assert.throws(() => srcAttrs("repo", "  "), /empty "from"/);
});

test("sourcesOn is true only for an explicit sources=1", () => {
  assert.equal(sourcesOn("?sources=1"), true);
  assert.equal(sourcesOn("?view=n6-stories&sources=1"), true);
  assert.equal(sourcesOn(""), false);
  assert.equal(sourcesOn("?sources=0"), false);
  assert.equal(sourcesOn("?sources"), false);
});

test("withSources keeps the other query keys and the hash", () => {
  assert.equal(
    withSources("/system/organizations/?org=UNDP#x", true),
    "/system/organizations/?org=UNDP&sources=1#x",
  );
  assert.equal(withSources("/?sources=1&view=a", false), "/?view=a");
});

test("kinds, meanings and colours match Open UN and Mandates", () => {
  assert.deepEqual(Object.keys(SRC_KINDS).sort(), [
    "agent",
    "ai",
    "data",
    "quote",
    "repo",
  ]);
  assert.equal(SRC_KINDS.ai.color, "#b8135a");
  assert.equal(SRC_KINDS.agent.color, "#6b3fb5");
  assert.equal(
    SRC_KINDS.repo.meaning,
    "Text that already existed in the repository",
  );
});

test("without ?sources=1 nothing registers or builds", () => {
  assert.ok(PARTS_FAMILIES.includes("system-groups"));
  assert.equal(
    partsId("system-groups", "sdg-3", null),
    "system-groups:sdg-3:-",
  );
  const fail = () => {
    throw new Error("must not build");
  };
  assert.deepEqual(partsAttrs("system-groups:x", fail), {
    "data-src-kind": "data",
    "data-src-parts": "system-groups:x",
  });
  assert.equal(hasParts("system-groups:x"), false);
  assert.deepEqual(lazySrcAttrs("data", fail), {});
  globalThis.window = { location: { search: "?org=UNDP" } };
  try {
    partsAttrs("system-groups:y", fail);
    assert.equal(hasParts("system-groups:y"), false);
    assert.deepEqual(lazySrcAttrs("data", fail), {});
  } finally {
    delete globalThis.window;
  }
});

test("with ?sources=1 parts register, notify once and build on read", async () => {
  globalThis.window = { location: { search: "?sources=1" } };
  try {
    let notified = 0;
    const unsubscribe = subscribeParts(() => notified++);
    let built = 0;
    const before = partsVersion();
    for (const label of ["z", "z2"])
      partsAttrs("system-groups:z", () => {
        built++;
        return { label, total: 1, unit: "USD", parts: [] };
      });
    assert.equal(built, 0);
    assert.equal(partsVersion(), before + 2);
    await Promise.resolve();
    assert.equal(notified, 1);
    assert.equal(readParts("system-groups:z").label, "z2");
    assert.equal(built, 1);
    unsubscribe();
  } finally {
    delete globalThis.window;
  }
});

test("markers pass all props and the ref through", async () => {
  const require = createRequire(import.meta.url);
  globalThis.__sourcedImports = {
    react: require("react"),
    "@/lib/sources/attrs": await moduleAt("src/lib/sources/attrs.ts"),
    "@/lib/sources/parts": await moduleAt("src/lib/sources/parts.ts"),
  };
  const source = ts
    .transpileModule(
      fs.readFileSync("src/components/sources/Sourced.tsx", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
        },
      },
    )
    .outputText.replace(
      /import\s*\{([^}]*)\}\s*from\s*"([^"]+)";/g,
      (_match, names, specifier) =>
        `const {${names}} = globalThis.__sourcedImports[${JSON.stringify(specifier)}];`,
    );
  const { Src, SrcAggregate } = await import(
    "data:text/javascript;base64," + Buffer.from(source).toString("base64")
  );
  const ref = { current: null };
  const aggregate = SrcAggregate({
    as: "h3",
    partsId: "system-results-2025:UNDP",
    build: () => ({ label: "p", total: 0, unit: "count", parts: [] }),
    ref,
    id: "panel-results-2025",
    children: "Results in 2025",
  });
  assert.equal(aggregate.type, "h3");
  assert.equal(aggregate.props.ref, ref);
  assert.equal(aggregate.props.id, "panel-results-2025");
  assert.equal(aggregate.props["data-src-parts"], "system-results-2025:UNDP");
  assert.equal("partsId" in aggregate.props, false);
  const plain = Src({ kind: "agent", from: "f", as: "p", ref });
  assert.equal(plain.type, "p");
  assert.equal(plain.props["data-src-kind"], "agent");
});

test("checkParts: ok or mismatch against a stated total, else derived", () => {
  const part = (value) => ({ label: "p", value, from: "f" });
  const stated = (value) => ({ value, from: "meta.total" });
  const base = { label: "t", total: 3, unit: "USD" };
  assert.equal(
    checkParts({ ...base, parts: [part(1), part(2)] }).status,
    "derived",
  );
  assert.equal(
    checkParts({ ...base, parts: [part(1), part(2)], stated: stated(3) })
      .status,
    "ok",
  );
  assert.throws(
    () => assertParts("x", { ...base, parts: [part(1)], stated: stated(3) }),
    /difference -2/,
  );
});

/* Stated totals of the Organizations page aggregates
 * (src/components/system-orgs/sources.ts). model.ts imports React icons, so
 * the members are rebuilt here from the same files and rules. */
const entities = json("data/system-entities.json");
const functions = json("data/system-entity-functions-2025.json");
const model = fs.readFileSync("src/components/system-orgs/model.ts", "utf8");
const check = (label, parts, value, from) =>
  assertParts(label, {
    label,
    total: value,
    unit: "USD",
    parts: parts.map((amount) => ({ label: "x", value: amount, from: "f" })),
    stated: { value, from },
    tolerance: 1,
  });

test("headline: organizations sum to the CEB function export total", () => {
  check(
    "system-entities:total",
    // With the CEB rows that left the page (not on the Mandates list).
    [...entities.entities, ...entities.removed].map(
      (entity) => entity.spending,
    ),
    functions.totalSpending,
    "functions.totalSpending",
  );
});

// Parts are all non-zero amounts: the list on the page leaves out negative
// ones (sdg-5 has one of -86,000), the aggregate card does not.
test("each Goal's amounts sum to the Goal total of the SDG export", () => {
  for (const goal of entities.goals) {
    const amounts = [...entities.entities, ...entities.removed]
      .map((entity) => entity.sdgSpending[String(goal.number)] ?? 0)
      .filter((amount) => amount !== 0);
    check(`sdg-${goal.number}`, amounts, goal.spending, "goals[].spending");
  }
});

test("each CEB function's amounts sum to the function total", () => {
  // The same merge as model.ts (UNODC and Peacekeeping Operations are
  // shown as part of the UN Secretariat: entities.mergedInto).
  assert.match(model, /const mergedInto[^=]*= snapshot\.mergedInto;/);
  const merged = {};
  for (const [code, record] of Object.entries(functions.entities)) {
    const target = entities.mergedInto[code] ?? code;
    merged[target] ??= {};
    for (const [key, value] of Object.entries(record.spending))
      merged[target][key] = (merged[target][key] ?? 0) + value;
  }
  for (const item of functions.functions) {
    const amounts = [...entities.entities, ...entities.removed]
      .map((entity) => merged[entity.code]?.[item.key] ?? 0)
      .filter((amount) => amount !== 0);
    check(`function-${item.key}`, amounts, item.spending, "functions[]");
  }
});

test("every 2025 result cites its PDF page and sha256, or its web page and text fragment", () => {
  const file = json("data/system-results-2025.json");
  const cited = withPdfSha256(file.results, file.sources);
  assert.equal(cited.length, file.results.length);
  const pdf = cited.filter((result) => !result.sourceUrl);
  const web = cited.filter((result) => result.sourceUrl);
  assert.ok(pdf.length > 0 && web.length > 0);
  for (const result of pdf) {
    assert.match(result.pdfSha256, /^[0-9a-f]{64}$/);
    assert.equal(
      resultPageFrom(result),
      `${result.reportUrl} · PDF p. ${result.page} · sha256 ${result.pdfSha256}`,
    );
  }
  for (const result of web)
    assert.equal(
      resultPageFrom(result),
      `${result.sourceUrl} · web page “${result.sourceTitle}” · text fragment ${result.textFragment}`,
    );
  const firstPdf = file.results.find((result) => !result.sourceUrl);
  const firstWeb = file.results.find((result) => result.sourceUrl);
  assert.throws(
    () =>
      withPdfSha256(
        [{ ...firstPdf, reportUrl: "https://example.org/x.pdf" }],
        file.sources,
      ),
    /no sources\[\]\.report\.pdfSha256/,
  );
  assert.throws(() => resultPageFrom(firstPdf), /no pdfSha256/);
  assert.throws(
    () => withPdfSha256([{ ...firstWeb, textFragment: undefined }], []),
    /needs sourceUrl, textFragment/,
  );
  const { page, ...noPage } = firstPdf;
  assert.ok(page);
  assert.throws(() => resultPageFrom(noPage), /no PDF page and no web source/);
});
