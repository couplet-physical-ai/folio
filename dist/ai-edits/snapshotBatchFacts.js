// src/ai-edits/snapshotBatchFacts.ts
import { panic } from "better-result";
import { TableMap } from "prosemirror-tables";
import {
  anchoredTextBoxId,
  blockWithItsTextBoxesBefore
} from "../prosemirror/anchoredTextBoxes.js";
import { paragraphEndsItsContainer } from "../prosemirror/containerFinalParagraph.js";
import { holdsOnlyDeletedContent } from "./pendingJoin.js";
import { isEmptyTableCell } from "./table-cell-mutations.js";
var isInsertedPPrMark = (value) => typeof value === "object" && value !== null && "kind" in value && value.kind === "ins";
var isPlainDeletedPPrMark = (value) => typeof value === "object" && value !== null && "kind" in value && value.kind === "del";
var followedOnlyByDeletedParagraphs = (doc, position, deletedByBatch = new Set) => {
  const at = doc.resolve(position);
  let deletes = false;
  for (let index = at.index();index < at.parent.childCount; index++) {
    const node = at.parent.child(index);
    if (anchoredTextBoxId(node) !== undefined)
      continue;
    if (node.type.name !== "paragraph")
      return false;
    const id = node.attrs["paraId"];
    if (typeof id === "string" && deletedByBatch.has(id)) {
      deletes = true;
      continue;
    }
    if (!holdsOnlyDeletedContent(node))
      return false;
    deletes ||= node.content.size > 0 || isPlainDeletedPPrMark(node.attrs["pPrMark"]);
  }
  return deletes;
};
var deletedColumnCells = (doc, { tablePosition, columnIndex }) => {
  const ranges = [];
  const spanned = [];
  const table = doc.nodeAt(tablePosition);
  if (!table || table.type.spec["tableRole"] !== "table") {
    return { ranges, spanned };
  }
  const map = TableMap.get(table);
  const tableStart = tablePosition + 1;
  const seen = new Set;
  for (let row = 0;row < map.height; row++) {
    const relative = map.map[row * map.width + columnIndex];
    if (relative === undefined || seen.has(relative)) {
      continue;
    }
    seen.add(relative);
    const { left, right } = map.findCell(relative);
    const cell = table.nodeAt(relative);
    if (!cell) {
      continue;
    }
    const range = {
      from: tableStart + relative,
      to: tableStart + relative + cell.nodeSize
    };
    if (left === columnIndex && right === columnIndex + 1)
      ranges.push(range);
    else
      spanned.push({ ...range, left, right });
  }
  return { ranges, spanned };
};
var deletedRowAffectedRanges = ({
  doc,
  deletion,
  row
}) => {
  const ranges = [
    { from: deletion.rowPosition, to: deletion.rowPosition + row.nodeSize }
  ];
  const table = doc.nodeAt(deletion.tablePosition);
  if (table?.type.spec["tableRole"] !== "table") {
    return panic("A resolved row deletion lost its table", {
      position: deletion.tablePosition
    });
  }
  const map = TableMap.get(table);
  const seen = new Set;
  for (let column = 0;column < map.width; column++) {
    const relative = map.map[deletion.rowIndex * map.width + column];
    if (relative === undefined || seen.has(relative))
      continue;
    seen.add(relative);
    const position = deletion.tableStart + relative;
    if (position >= deletion.rowPosition)
      continue;
    const cell = table.nodeAt(relative);
    if (cell)
      ranges.push({ from: position, to: position + cell.nodeSize });
  }
  return ranges;
};
var foldedBlankCellRanges = (doc, {
  tablePosition,
  rectangle
}) => {
  const table = doc.nodeAt(tablePosition);
  if (table?.type.spec["tableRole"] !== "table") {
    return panic("A resolved cell merge lost its table", {
      position: tablePosition
    });
  }
  const map = TableMap.get(table);
  const tableStart = tablePosition + 1;
  const kept = map.map[rectangle.top * map.width + rectangle.left];
  return map.cellsInRect(rectangle).flatMap((relative) => {
    const cell = relative === kept ? null : table.nodeAt(relative);
    return cell && isEmptyTableCell(cell) ? [
      {
        from: tableStart + relative,
        to: tableStart + relative + cell.nodeSize
      }
    ] : [];
  });
};
var paragraphsBeforeFinal = ($paragraph, paragraph) => {
  const paragraphs = [];
  let position = $paragraph.pos;
  for (let index = $paragraph.index() - 1;index >= 0; index--) {
    const node = $paragraph.parent.child(index);
    position -= node.nodeSize;
    if (anchoredTextBoxId(node) !== undefined)
      continue;
    if (node.type !== paragraph.type)
      break;
    const mark = node.attrs["pPrMark"];
    if (isPlainDeletedPPrMark(mark) && holdsOnlyDeletedContent(node))
      continue;
    paragraphs.push({ block: position, keepsBreak: mark == null });
  }
  return paragraphs;
};
var snapshotBatchClaim = ({
  item,
  doc,
  producesTrackedChanges
}) => {
  switch (item.type) {
    case "text":
    case "annotation":
    case "split":
    case "rewriteBlock":
    case "paragraphProperties":
    case "merge":
    case "insertion":
      return item;
    case "deleteBlock": {
      const at = doc.resolve(item.block);
      const endsItsContainer = paragraphEndsItsContainer(at, item.node.type.name);
      const keepsParagraph = producesTrackedChanges ? endsItsContainer : endsItsContainer && blockWithItsTextBoxesBefore(at)?.node.type.name !== item.node.type.name;
      return {
        type: "deleteBlock",
        block: item.block,
        end: item.end,
        keepsParagraph,
        endsContainer: endsItsContainer,
        paragraphsBefore: producesTrackedChanges && endsItsContainer ? paragraphsBeforeFinal(at, item.node) : []
      };
    }
    case "deleteTable":
      return {
        type: "tableRemoval",
        table: item.position,
        wholeTable: true,
        axis: "table",
        ranges: [
          { from: item.position, to: item.position + item.node.nodeSize }
        ]
      };
    case "deleteTableRow":
      return {
        type: "tableRemoval",
        table: item.deletion.tablePosition,
        wholeTable: item.table.childCount === 1,
        axis: "row",
        ranges: item.table.childCount === 1 ? [
          {
            from: item.deletion.tablePosition,
            to: item.deletion.tablePosition + item.table.nodeSize
          }
        ] : deletedRowAffectedRanges({
          doc,
          deletion: item.deletion,
          row: item.row
        })
      };
    case "deleteTableColumn": {
      const { ranges, spanned } = deletedColumnCells(doc, item.deletion);
      return {
        type: "tableRemoval",
        table: item.deletion.tablePosition,
        wholeTable: false,
        axis: "column",
        ranges,
        column: { index: item.deletion.columnIndex, spanned }
      };
    }
    case "tableStructure":
      return {
        type: "tableStructure",
        table: item.target.tablePosition,
        axis: item.axis,
        folded: item.target.type === "mergeCells" ? foldedBlankCellRanges(doc, item.target) : []
      };
  }
};
export {
  followedOnlyByDeletedParagraphs,
  isInsertedPPrMark,
  isPlainDeletedPPrMark,
  snapshotBatchClaim
};
