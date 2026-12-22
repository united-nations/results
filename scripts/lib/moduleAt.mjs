// Loads a TypeScript module of src/ in node (scripts and node --test;
// from Open UN's src/lib/tests/moduleAt.mjs; here also node: built-ins).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import ts from "typescript";
const require = createRequire(import.meta.url);
// src/lib/site-variant.ts reads the profile that next.config.ts embeds.
// In node it is SITE_VARIANT, else extended: tests check the whole site
// (a build without SITE_VARIANT is public, config/site-variants.mjs);
// a test or script sets NEXT_PUBLIC_SITE_VARIANT itself before its first
// moduleAt call to load a module as another profile.
process.env.NEXT_PUBLIC_SITE_VARIANT ??= process.env.SITE_VARIANT || "extended";
const cache = new Map();
// Each transpiled module is a file in a temp directory, linked by file URL.
// (Nested base64 data URLs held each module's whole dependency tree, again
// at each import level: about 2.8 GB for the budget modules.)
const out = fs.mkdtempSync(path.join(os.tmpdir(), "module-at-"));
process.on("exit", () => fs.rmSync(out, { recursive: true, force: true }));
let count = 0;
function moduleUrl(filename) {
  const absolute = path.resolve(filename);
  if (cache.has(absolute)) return cache.get(absolute);
  const target = path.join(out, `${count++}.mjs`);
  const url = pathToFileURL(target).href;
  // In the cache before the imports are read, so import cycles resolve.
  cache.set(absolute, url);
  // A CSS module becomes its class names (styles.cite === "cite"), so a
  // component renders in node with react-dom/server.
  let source = absolute.endsWith(".module.css")
    ? "export default new Proxy({}, { get: (_, name) => String(name) });"
    : absolute.endsWith(".json")
      ? "export default " + fs.readFileSync(absolute, "utf8")
      : ts.transpileModule(fs.readFileSync(absolute, "utf8"), {
          compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
            jsx: ts.JsxEmit.ReactJSX,
            // A comment such as `from "For whom"` must not read as an import.
            removeComments: true,
          },
        }).outputText;
  // A stylesheet imported for its effect has none in node.
  source = source.replace(/import ["'][^"']+\.css["'];?/g, "");
  source = source.replace(/from ["']([^"']+)["']/g, (match, specifier) => {
    if (specifier.startsWith("node:")) return match;
    // React and its packages load as they are (not transpiled): one copy
    // of React for the component and for react-dom/server. exceljs is
    // CommonJS (the download writer). Radix and next/image: the side panel
    // (SidePanel) of the download pill.
    if (
      /^(react|react-dom|lucide-react|clsx|tailwind-merge|exceljs|@radix-ui\/[^/]+|next\/image)(\/|$)/.test(
        specifier,
      )
    )
      return (
        "from " +
        JSON.stringify(
          // Radix: its ESM build (the CommonJS build hides its exports).
          specifier.startsWith("@radix-ui/")
            ? import.meta.resolve(specifier)
            : pathToFileURL(require.resolve(specifier)).href,
        )
      );
    let dependency = specifier.startsWith("@/")
      ? path.resolve("src", specifier.slice(2))
      : specifier.startsWith(".")
        ? path.resolve(path.dirname(absolute), specifier)
        : require.resolve(specifier);
    if (!fs.existsSync(dependency))
      dependency += fs.existsSync(dependency + ".tsx") ? ".tsx" : ".ts";
    return "from " + JSON.stringify(moduleUrl(dependency));
  });
  fs.writeFileSync(target, source);
  return url;
}
export const moduleAt = (filename) => import(moduleUrl(filename));
