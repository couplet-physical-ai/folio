// src/ai-edits/table-mutation-plan.ts
import { panic } from "better-result";
import { TableMap } from "prosemirror-tables";
var planTableMutations = (candidates, doc) => {
  const tableStructureMutations = new Set;
  const mergeTables = new Set;
  const splitTables = new Set;
  for (const { target } of candidates) {
    switch (target.type) {
      case "tableStructure":
        tableStructureMutations.add(target.tablePosition);
        break;
      case "mergeCells":
        mergeTables.add(target.tablePosition);
        break;
      case "splitCell":
        splitTables.add(target.tablePosition);
        break;
      case "none":
        break;
    }
  }
  const mergeRectanglesByTable = new Map;
  const splitRectanglesByTable = new Map;
  const executable = [];
  const skipped = [];
  for (const candidate of candidates) {
    const { target } = candidate;
    if (target.type === "mergeCells") {
      if (tableStructureMutations.has(target.tablePosition) || splitTables.has(target.tablePosition)) {
        skipped.push({ id: candidate.operationId, reason: "unsupportedBlock" });
        continue;
      }
      const claimedRectangles = mergeRectanglesByTable.get(target.tablePosition) ?? [];
      if (claimedRectangles.some((rectangle) => tableRectanglesEqual(rectangle, target.rectangle))) {
        skipped.push({ id: candidate.operationId, reason: "noopOperation" });
        continue;
      }
      if (claimedRectangles.some((rectangle) => tableRectanglesOverlap(rectangle, target.rectangle))) {
        skipped.push({ id: candidate.operationId, reason: "unsupportedBlock" });
        continue;
      }
      if (claimedRectangles.length > 0 && mergesRemoveRow({
        doc,
        tablePosition: target.tablePosition,
        rectangles: [...claimedRectangles, target.rectangle]
      })) {
        skipped.push({ id: candidate.operationId, reason: "unsupportedBlock" });
        continue;
      }
      claimedRectangles.push(target.rectangle);
      mergeRectanglesByTable.set(target.tablePosition, claimedRectangles);
      executable.push(candidate.item);
      continue;
    }
    if (target.type === "splitCell") {
      if (tableStructureMutations.has(target.tablePosition) || mergeTables.has(target.tablePosition)) {
        skipped.push({ id: candidate.operationId, reason: "unsupportedBlock" });
        continue;
      }
      const claimedRectangles = splitRectanglesByTable.get(target.tablePosition) ?? [];
      if (claimedRectangles.some((rectangle) => tableRectanglesEqual(rectangle, target.rectangle))) {
        skipped.push({ id: candidate.operationId, reason: "noopOperation" });
        continue;
      }
      if (claimedRectangles.some((rectangle) => tableRectanglesOverlap(rectangle, target.rectangle))) {
        skipped.push({ id: candidate.operationId, reason: "unsupportedBlock" });
        continue;
      }
      claimedRectangles.push(target.rectangle);
      splitRectanglesByTable.set(target.tablePosition, claimedRectangles);
      executable.push(candidate.item);
      continue;
    }
    executable.push(candidate.item);
  }
  return { executable, skipped };
};
var mergesRemoveRow = ({
  doc,
  tablePosition,
  rectangles
}) => {
  const table = doc.nodeAt(tablePosition);
  if (table?.type.spec["tableRole"] !== "table") {
    return panic("A planned cell merge lost its table", {
      position: tablePosition
    });
  }
  const map = TableMap.get(table);
  const folded = new Set;
  for (const rectangle of rectangles) {
    const kept = map.map[rectangle.top * map.width + rectangle.left];
    for (const position of map.cellsInRect(rectangle)) {
      if (position !== kept)
        folded.add(position);
    }
  }
  let removesRow = false;
  table.forEach((row, rowOffset) => {
    let remaining = row.childCount;
    row.forEach((_cell, cellOffset) => {
      if (folded.has(rowOffset + 1 + cellOffset))
        remaining--;
    });
    if (row.childCount > 0 && remaining === 0)
      removesRow = true;
  });
  return removesRow;
};
var tableRectanglesOverlap = (left, right) => left.left < right.right && right.left < left.right && left.top < right.bottom && right.top < left.bottom;
var tableRectanglesEqual = (left, right) => left.left === right.left && left.top === right.top && left.right === right.right && left.bottom === right.bottom;
export {
  mergesRemoveRow,
  planTableMutations,
  tableRectanglesEqual,
  tableRectanglesOverlap
};
