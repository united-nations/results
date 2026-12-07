import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { carryParams, withCarried } from "../src/lib/carry-params.ts";

// The real sentence keys; sentence-filter.ts uses "@/" imports, so load it
// as tests/sentence-filter.test.mjs does.
const transpile = (source) =>
  `data:text/javascript;base64,${Buffer.from(ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext })).toString("base64")}`;
const searchText = new URL("../src/lib/search-text.ts", import.meta.url).href;
const counts = transpile(
  readFileSync(new URL("../src/lib/result-counts.ts", import.meta.url), "utf8"),
);
const explorer = transpile(
  readFileSync(
    new URL("../src/lib/result-explorer.ts", import.meta.url),
    "utf8",
  ).replace('"./search-text"', JSON.stringify(searchText)),
);
const { sentenceParamKeys: sentence } = await import(
  transpile(
    readFileSync(
      new URL(
        "../src/components/variants/shared/sentence/sentence-filter.ts",
        import.meta.url,
      ),
      "utf8",
    )
      .replaceAll('"@/lib/result-explorer"', JSON.stringify(explorer))
      .replaceAll('"@/lib/result-counts"', JSON.stringify(counts))
      .replaceAll('"@/lib/search-text"', JSON.stringify(searchText)),
  )
);

test("a version switch carries only the sentence keys, not panel keys", () => {
  assert.equal(
    carryParams(
      "?view=n5-finder&about=peace&result=r1&programme=p&by=a&by=b&q=x",
      sentence,
    ),
    "?about=peace&by=a&by=b&q=x",
  );
  assert.equal(carryParams("?view=n5-finder&result=r1", sentence), "");
  assert.equal(carryParams("", sentence), "");
});

test("Results to Deliverables carries only about", () => {
  assert.equal(
    withCarried(
      "/secretariat/deliverables/",
      "?view=n5-finder&show=achieved&about=peace-and-security&for=none",
      ["about"],
    ),
    "/secretariat/deliverables/?about=peace-and-security",
  );
  assert.equal(
    withCarried("/secretariat/deliverables/", "?for=none", ["about"]),
    "/secretariat/deliverables/",
  );
  assert.equal(
    withCarried("/a/#top", "?about=x", ["about"]),
    "/a/?about=x#top",
  );
  assert.throws(() => withCarried("/a/?b=1", "?about=x", ["about"]));
});

test("the Stories view carries the chapter in view as about", () => {
  // Stories has no about in its URL; the page value fills it.
  assert.equal(
    withCarried("/secretariat/deliverables/", "?for=none", ["about"], {
      about: "peace-and-security",
    }),
    "/secretariat/deliverables/?about=peace-and-security",
  );
  // A page value replaces the URL's; keys not carried are ignored.
  assert.equal(
    withCarried("/d/", "?about=a", ["about"], { about: "b", result: "r" }),
    "/d/?about=b",
  );
  assert.equal(withCarried("/d/", "", ["about"], {}), "/d/");
});

test("Country teams keep the country across views", () => {
  assert.equal(
    carryParams("?view=full&country=KEN&x=1", ["country"]),
    "?country=KEN",
  );
});
