// src/ai-edits/table-geometry.ts
import {
  DOCUMENT_OP_TYPES
} from "@stll/docx-core/ops";
import {
  expectTableAttrs,
  expectTableCellAttrs,
  expectTableRowAttrs
} from "../prosemirror/attrs/index.js";
import {
  tableCellRejectAttrPatch,
  tableRejectAttrPatch,
  tableRowRejectAttrPatch
} from "../prosemirror/commands/propertyChangeScope.js";
import {
  cellMarginsToAttrs,
  renderedCellMargins,
  rowExceptionCellMargins
} from "../prosemirror/conversion/effectiveTableCellFormatting.js";
import {
  tableAttrsToFormatting,
  tableCellAttrsToFormatting,
  tableRowAttrsToFormatting
} from "../prosemirror/conversion/fromProseDoc.js";
import { markStructuralChange } from "../prosemirror/paragraphChangeTrackerMeta.js";
import { canonicalJson } from "../utils/canonicalJson.js";
var ORIGINAL_FORMATTING = "_originalFormatting";
var withoutOriginalFormatting = (keys) => keys.filter((key) => key !== ORIGINAL_FORMATTING);
var TABLE_SCOPED_ATTRS = withoutOriginalFormatting(Object.keys(tableRejectAttrPatch(undefined)));
var ROW_SCOPED_ATTRS = withoutOriginalFormatting(Object.keys(tableRowRejectAttrPatch(undefined)));
var CELL_SCOPED_ATTRS = withoutOriginalFormatting(Object.keys(tableCellRejectAttrPatch(undefined, undefined)));
var scopedAttrs = (attrs, keys) => {
  const scoped = {};
  for (const key of keys) {
    const value = attrs[key];
    scoped[key] = value === false ? null : value ?? null;
  }
  return scoped;
};
var childPositions = (node, start) => {
  const positions = [];
  let offset = start + 1;
  node.forEach((child) => {
    positions.push(offset);
    offset += child.nodeSize;
  });
  return positions;
};
var cellAttrsOf = (node) => ({
  ...effectiveAttrs(node),
  colspan: typeof node.attrs["colspan"] === "number" ? node.attrs["colspan"] : 1,
  rowspan: typeof node.attrs["rowspan"] === "number" ? node.attrs["rowspan"] : 1
});
var effectiveAttrs = (node) => ({
  ...node.attrs,
  _resolvedBorders: null,
  _resolvedMargins: null,
  _resolvedVerticalAlign: null,
  _resolvedCellMargins: null
});
var TABLE_SCOPE = {
  operation: (address, patch) => ({
    ...address,
    type: DOCUMENT_OP_TYPES.SET_TABLE_PROPS,
    patch
  }),
  keys: TABLE_SCOPED_ATTRS,
  signatureOf: (node) => formattingProjection(tableAttrsToFormatting(effectiveAttrs(node))),
  formattingOf: (node) => tableAttrsToFormatting(effectiveAttrs(node)),
  rejectPatch: (previousFormatting) => tableRejectAttrPatch(previousFormatting),
  changeAttr: "tblPrChange",
  changeType: "tablePropertyChange"
};
var ROW_SCOPE = {
  operation: (address, patch) => ({
    ...address,
    type: DOCUMENT_OP_TYPES.SET_ROW_PROPS,
    patch
  }),
  keys: ROW_SCOPED_ATTRS,
  signatureOf: (node) => scopedValues(node.attrs, ROW_SCOPED_ATTRS),
  formattingOf: (node) => tableRowAttrsToFormatting(node.attrs),
  rejectPatch: (previousFormatting) => tableRowRejectAttrPatch(previousFormatting),
  changeAttr: "trPrChange",
  changeType: "tableRowPropertyChange"
};
var CELL_SCOPE = {
  operation: (address, patch) => ({
    ...address,
    type: DOCUMENT_OP_TYPES.SET_CELL_PROPS,
    patch
  }),
  keys: CELL_SCOPED_ATTRS,
  signatureOf: (node) => scopedValues(node.attrs, CELL_SCOPED_ATTRS),
  formattingOf: (node) => tableCellAttrsToFormatting(cellAttrsOf(node)),
  rejectPatch: (previousFormatting, liveFormatting) => tableCellRejectAttrPatch(previousFormatting, liveFormatting),
  changeAttr: "tcPrChange",
  changeType: "tableCellPropertyChange"
};
var GEOMETRY_SCOPES = {
  tablePropertyChange: TABLE_SCOPE,
  tableRowPropertyChange: ROW_SCOPE,
  tableCellPropertyChange: CELL_SCOPE
};
var scopedValues = (attrs, keys) => canonicalJson(scopedAttrs(attrs, keys));
var semanticFormatting = (formatting) => {
  const {
    sourceXml: _sourceXml,
    gridSourceXml: _gridSourceXml,
    cellMargins,
    ...properties
  } = formatting ?? {};
  return {
    ...properties,
    cellMargins: renderedCellMargins({
      cell: undefined,
      table: cellMargins && cellMarginsToAttrs(cellMargins)
    })
  };
};
var formattingProjection = (formatting) => canonicalJson(semanticFormatting(formatting));
var cellProjection = (cell, tableMargins) => canonicalJson({
  colspan: cell.attrs["colspan"],
  rowspan: cell.attrs["rowspan"],
  ...scopedAttrs(cell.attrs, CELL_SCOPED_ATTRS),
  margins: renderedCellMargins({
    cell: expectTableCellAttrs(cell).margins,
    table: tableMargins
  })
});
var rowProjection = (row, tableMargins) => {
  const margins = rowExceptionCellMargins(tableMargins, expectTableRowAttrs(row)._tablePropertyExceptions?.cellMargins);
  const cells = [];
  row.forEach((cell) => {
    cells.push(cellProjection(cell, margins));
  });
  return `${canonicalJson(scopedAttrs(row.attrs, ROW_SCOPED_ATTRS))}|${cells.join("|")}`;
};
var projectTableGeometry = (tables) => tables.map(({ node }) => {
  const rows = [];
  const { cellMargins } = expectTableAttrs(node);
  node.forEach((row) => {
    rows.push(rowProjection(row, cellMargins));
  });
  return `${formattingProjection(TABLE_SCOPE.formattingOf(node))}#${rows.join("#")}`;
});
var propertyChangeFor = ({
  base,
  target,
  position,
  scope,
  anchorParaId
}) => {
  const live = scopedValues(base.attrs, scope.keys);
  const previousFormatting = scope.formattingOf(base);
  const targetFormatting = scope.formattingOf(target);
  if (scope.signatureOf(base) === scope.signatureOf(target)) {
    return null;
  }
  if (scopedValues(scope.rejectPatch(previousFormatting, previousFormatting), scope.keys) !== live) {
    return null;
  }
  return {
    position,
    attrs: {
      ...scopedAttrs(target.attrs, scope.keys),
      [ORIGINAL_FORMATTING]: targetFormatting ?? null
    },
    changeAttr: scope.changeAttr,
    changeType: scope.changeType,
    previousFormatting,
    modelOperation: (address) => scope.operation(address, patchTo({
      live: previousFormatting,
      target: targetFormatting,
      fixed: FIXED_KEYS[scope.changeType]
    })),
    anchorParaId
  };
};
var cellAnchorParaId = (cell) => {
  let paraId;
  cell.descendants((node) => {
    if (node.type.name === "table")
      return false;
    if (node.type.name !== "paragraph")
      return true;
    const id = node.attrs["paraId"];
    if (typeof id === "string")
      paraId = id;
    return false;
  });
  return paraId;
};
var planTableGeometry = ({
  baseTables,
  targetTables,
  pairings
}) => {
  const baseByIndex = new Map(baseTables.map((table) => [table.index, table]));
  const targets = [];
  const claimed = new Set;
  const consider = (options) => {
    if (claimed.has(options.position))
      return;
    claimed.add(options.position);
    const change = propertyChangeFor(options);
    if (change)
      targets.push(change);
  };
  for (const { base, target } of pairings) {
    const baseTable = baseByIndex.get(base.tableIndex);
    const targetTable = targetTables.get(target.tableIndex);
    if (!baseTable || !targetTable) {
      continue;
    }
    const baseRow = baseTable.node.maybeChild(base.rowIndex);
    const targetRow = targetTable.maybeChild(target.rowIndex);
    const rowPosition = childPositions(baseTable.node, baseTable.start)[base.rowIndex];
    if (!baseRow || !targetRow || rowPosition === undefined) {
      continue;
    }
    const baseCell = baseRow.maybeChild(base.cellIndex);
    const targetCell = targetRow.maybeChild(target.cellIndex);
    const cellPosition = childPositions(baseRow, rowPosition)[base.cellIndex];
    if (!baseCell || !targetCell || cellPosition === undefined) {
      continue;
    }
    const anchorParaId = cellAnchorParaId(baseCell);
    consider({
      base: baseTable.node,
      target: targetTable,
      position: baseTable.start,
      scope: GEOMETRY_SCOPES.tablePropertyChange,
      anchorParaId
    });
    consider({
      base: baseRow,
      target: targetRow,
      position: rowPosition,
      scope: GEOMETRY_SCOPES.tableRowPropertyChange,
      anchorParaId
    });
    consider({
      base: baseCell,
      target: targetCell,
      position: cellPosition,
      scope: GEOMETRY_SCOPES.tableCellPropertyChange,
      anchorParaId
    });
  }
  return targets;
};
var matchTableGeometry = ({
  tr,
  baseTables,
  targetTables,
  pairings,
  revision
}) => {
  const targets = planTableGeometry({ baseTables, targetTables, pairings });
  let revisionId = revision.idSeed;
  for (const target of targets) {
    const node = tr.doc.nodeAt(target.position);
    if (!node) {
      continue;
    }
    tr.setNodeMarkup(target.position, undefined, {
      ...node.attrs,
      ...target.attrs,
      [target.changeAttr]: [
        {
          type: target.changeType,
          info: {
            id: revisionId,
            author: revision.author,
            date: revision.date
          },
          ...target.previousFormatting != null && {
            previousFormatting: target.previousFormatting
          }
        }
      ]
    });
    revisionId += 1;
  }
  if (revisionId > revision.idSeed) {
    markStructuralChange(tr);
  }
  return { nextRevisionId: revisionId, matched: targets.length };
};
var FIXED_KEYS = {
  tablePropertyChange: [
    "sourceXml",
    "gridSourceXml",
    "gridChange",
    "preserved"
  ],
  tableRowPropertyChange: ["sourceXml", "gridBefore", "gridAfter", "preserved"],
  tableCellPropertyChange: ["sourceXml", "gridSpan", "vMerge", "preserved"]
};
var patchTo = ({
  live,
  target,
  fixed
}) => {
  const patch = {};
  for (const key in { ...live, ...target }) {
    if (fixed.includes(key))
      continue;
    Reflect.set(patch, key, target === undefined ? null : Reflect.get(target, key) ?? null);
  }
  return patch;
};
var matchTableGeometryOperations = ({
  story,
  baseTables,
  targetTables,
  pairings,
  revision
}) => {
  const targets = planTableGeometry({ baseTables, targetTables, pairings });
  const operations = [];
  let revisionId = revision.idSeed;
  for (const target of targets) {
    if (target.anchorParaId === undefined)
      return { status: "unaddressable" };
    const address = {
      story,
      blockId: target.anchorParaId,
      revision: {
        id: revisionId,
        author: revision.author,
        date: revision.date
      }
    };
    operations.push(target.modelOperation(address));
    revisionId += 1;
  }
  return { status: "matched", operations, nextRevisionId: revisionId };
};
export {
  matchTableGeometry,
  matchTableGeometryOperations,
  projectTableGeometry
};
