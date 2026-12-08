/* Prototype: two versions of the page header, switched site-wide with
 * ?header=a|b (r10, 8 Dec 2026; the owner dropped C and made B the
 * default). The choice is kept in localStorage and
 * set as `data-header` on <html> by an inline script before the first
 * paint. Both intros are in the HTML; CSS in globals.css shows one.
 * No attribute (no JS, nothing chosen) shows the default version.
 * No imports: node tests load this file directly. */

export type HeaderVersionId = "a" | "b";

export type HeaderVersion = {
  id: HeaderVersionId;
  label: string;
  description: string;
};

export const headerVersions: readonly HeaderVersion[] = [
  {
    id: "a",
    label: "A",
    description:
      "Three layers, calmer: the section band with a short colour key, then a smaller page title. The masthead underline is UN blue in all versions.",
  },
  {
    id: "b",
    label: "B",
    description:
      "The sister-site pattern: underline tabs, then the page title. No band, no colour in the frame.",
  },
];

export const defaultHeaderVersion: HeaderVersionId = "b";
export const headerParam = "header";
export const headerStorageKey = "results-header";
/** The attribute on <html>. */
export const headerAttribute = "data-header";

export const isHeaderVersion = (
  value: string | null | undefined,
): value is HeaderVersionId =>
  headerVersions.some((version) => version.id === value);

const ids = JSON.stringify(headerVersions.map((version) => version.id));

/** Runs during HTML parsing, before the first paint: reads ?header=, else
 * the stored choice, and sets the attribute. An unknown value or a storage
 * that throws (private mode) is reported with console.error; the page then
 * shows the default version. */
export const headerScript = `(function(){var ids=${ids},k=${JSON.stringify(headerStorageKey)},v=null,p=new URLSearchParams(location.search).get(${JSON.stringify(headerParam)});if(p!==null){if(ids.indexOf(p)>=0){v=p;try{localStorage.setItem(k,p)}catch(e){console.error("Header version: the choice cannot be stored",e)}}else{console.error('Header version: unknown ?${headerParam}="'+p+'"; use one of '+ids.join(", "))}}if(v===null){try{var s=localStorage.getItem(k);if(s!==null){if(ids.indexOf(s)>=0)v=s;else console.error('Header version: unknown stored value "'+s+'"')}}catch(e){console.error("Header version: the stored choice cannot be read",e)}}if(v!==null)document.documentElement.setAttribute(${JSON.stringify(headerAttribute)},v)})()`;
