// Fills that carry white text on the Results page ("See all N results",
// the programme tiles) use --area-strong. White text on it must reach WCAG
// AA (4.5:1) for every area colour, also "Other" (G2, 18 Dec 2026).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (file) =>
  readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const areaSource = read("src/components/look/area.ts");

const hex = (value) =>
  [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16) / 255);
const toLinear = (c) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const fromLinear = (c) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;

// sRGB → OKLab and back (Björn Ottosson's matrices, as CSS Color 4).
function toOklab([r, g, b]) {
  const [R, G, B] = [r, g, b].map(toLinear);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function fromOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => Math.min(1, Math.max(0, fromLinear(c))));
}
const luminance = (rgb) => {
  const [r, g, b] = rgb.map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** color-mix(in oklab, color P%, black). */
const mixBlack = (color, percent) =>
  fromOklab(toOklab(hex(color)).map((v) => (v * percent) / 100));

test("white text on --area-strong reaches 4.5:1 for every area", () => {
  const strong = areaSource.match(
    /"--area-strong": `color-mix\(in oklab, \$\{color\} (\d+)%, black\)`/,
  );
  assert.ok(strong, "areaStyle sets --area-strong as a mix with black");
  const percent = Number(strong[1]);
  const vivid = areaSource.match(/vividColors[^=]*= \{([\s\S]*?)\n\};/);
  assert.ok(vivid, "vividColors not found");
  const colors = [...vivid[1].matchAll(/"(#[0-9a-f]{6})"/gi)].map((m) => m[1]);
  const other = areaSource.match(/otherAreaColor = "(#[0-9a-f]{6})"/i);
  assert.ok(other, "otherAreaColor not found");
  colors.push(other[1]);
  assert.equal(colors.length, 10, "nine areas and Other");
  for (const color of colors) {
    const ratio = contrast(mixBlack(color, percent), [1, 1, 1]);
    assert.ok(ratio >= 4.5, `${color}: ${ratio.toFixed(2)}:1`);
  }
});

test("area fills with white text on the Results page use --area-strong", () => {
  const css = read("src/components/variants/n6-stories/stories.module.css");
  for (const selector of [
    '.band .allResults[data-variant="primary"] {',
    ".band .programmeCard {",
  ]) {
    const start = css.indexOf(selector);
    assert.ok(start >= 0, selector);
    const block = css.slice(start, css.indexOf("}", start));
    assert.match(block, /color: white/, selector);
    assert.match(block, /background: var\(--area-strong\)/, selector);
  }
});
