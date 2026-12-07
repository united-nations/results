// Loads a TypeScript module of src/ in node (scripts and node --test;
// from Open UN's src/lib/tests/moduleAt.mjs; here also node: built-ins).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import ts from "typescript";
const require = createRequire(import.meta.url);
const cache = new Map();
function moduleUrl(filename) {
  const absolute = path.resolve(filename);
  if (cache.has(absolute)) return cache.get(absolute);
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
          },
        }).outputText;
  source = source.replace(/from ["']([^"']+)["']/g, (match, specifier) => {
    if (specifier.startsWith("node:")) return match;
    // React and its packages load as they are (not transpiled): one copy
    // of React for the component and for react-dom/server.
    if (
      /^(react|react-dom|lucide-react|clsx|tailwind-merge)(\/|$)/.test(
        specifier,
      )
    )
      return (
        "from " + JSON.stringify(pathToFileURL(require.resolve(specifier)).href)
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
  const url =
    "data:text/javascript;base64," + Buffer.from(source).toString("base64");
  cache.set(absolute, url);
  return url;
}
export const moduleAt = (filename) => import(moduleUrl(filename));
