import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { moduleAt } from "./moduleAt.mjs";

const { buildMatrix, hasColumn, matrixColumns, wordsCell } = await moduleAt(
  "src/components/deliverable-variants/d2-matrix/model.ts",
);
const { records } = JSON.parse(
  readFileSync("public/data/secretariat-deliverables-2027.json", "utf8"),
);
const matrix = buildMatrix(records, { priorities: [], entities: {} });

test("the zoomed tables together hold every deliverable once", () => {
  const seen = [];
  for (const category of matrix.categories)
    for (const column of matrixColumns(matrix, category))
      for (const office of matrix.offices) {
        if (column.kind === "words")
          for (const entry of wordsCell(office, column))
            seen.push(...entry.rows);
        else
          for (const type of column.types ?? [column.type])
            seen.push(...(office.cells.get(type.key)?.lines ?? []));
      }
  assert.equal(seen.length, records.length);
  assert.equal(new Set(seen.map((row) => row.id)).size, records.length);
});

test("the overview shows every entity and every category", () => {
  const columns = matrixColumns(matrix, null);
  assert.deepEqual(
    [...new Set(columns.map((column) => column.category))],
    matrix.categories.map((category) => category.code),
  );
  for (const office of matrix.offices)
    assert.ok(
      columns.some((column) => hasColumn(office, column)),
      office.id,
    );
});
