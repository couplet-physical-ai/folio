// src/prosemirror/revisionRangeQueries.ts
import {
  expectRunPropertyChangeMarkAttrs,
  expectTrackedChangeMarkAttrs
} from "./attrs/index.js";
import { enclosingRevisionIds } from "./contentControlRevisions.js";
import { INLINE_CONTENT_CONTROL_NODE_NAME } from "./extensions/nodes/SdtExtension.js";
import { getFolioNodeRevisionCarriers } from "./revisionCarriers.js";
import { getTableCellMergeChange } from "./tableCellMergeRevision.js";
function isTableRowRevisionAttr(value) {
  return typeof value === "object" && value !== null && "revisionId" in value && typeof value.revisionId === "number";
}
function isTableCellRevisionAttr(value) {
  if (typeof value !== "object" || value === null || !("kind" in value) || !("info" in value)) {
    return false;
  }
  if (value.kind !== "ins" && value.kind !== "del" && value.kind !== "merge") {
    return false;
  }
  const info = value.info;
  return typeof info === "object" && info !== null && "revisionId" in info && typeof info.revisionId === "number";
}
function findAIEditRevisionRange(state, revisionIds) {
  const insertionType = state.schema.marks["insertion"];
  const deletionType = state.schema.marks["deletion"];
  const runPropertyChangeType = state.schema.marks["runPropertyChange"];
  const idSet = new Set(typeof revisionIds === "number" ? [revisionIds] : revisionIds);
  const range = { from: null, to: null };
  const includeRange = (from, to) => {
    if (range.from === null || from < range.from) {
      range.from = from;
    }
    if (range.to === null || to > range.to) {
      range.to = to;
    }
  };
  state.doc.descendants((node, pos) => {
    for (const carrier of getFolioNodeRevisionCarriers(node, pos)) {
      if (idSet.has(carrier.id)) {
        includeRange(carrier.from, carrier.to);
      }
    }
    if (node.type.name === INLINE_CONTENT_CONTROL_NODE_NAME && enclosingRevisionIds(node).some((id) => idSet.has(id))) {
      includeRange(pos, pos + node.nodeSize);
    }
    if (node.type.name === "tableRow") {
      for (const attrName of ["trIns", "trDel"]) {
        const marker = node.attrs[attrName];
        if (isTableRowRevisionAttr(marker) && idSet.has(marker.revisionId)) {
          includeRange(pos, pos + node.nodeSize);
          return false;
        }
      }
    }
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      const marker = node.attrs["cellMarker"];
      const hasDirectRevision = isTableCellRevisionAttr(marker) && idSet.has(marker.info.revisionId);
      const continuationCells = node.attrs["_docxVMergeContinuationCells"];
      const hasCollapsedRevision = Array.isArray(continuationCells) && continuationCells.some((cell) => {
        const change = getTableCellMergeChange(cell);
        return change !== null && idSet.has(change.info.id);
      });
      if (hasDirectRevision || hasCollapsedRevision) {
        includeRange(pos, pos + node.nodeSize);
        return false;
      }
    }
    if (!node.isInline) {
      return;
    }
    for (const mark of node.marks) {
      if (mark.type === runPropertyChangeType && expectRunPropertyChangeMarkAttrs(mark).changes.some((change) => idSet.has(change.info.id))) {
        includeRange(pos, pos + node.nodeSize);
        break;
      }
      if ((mark.type === insertionType || mark.type === deletionType) && (idSet.has(expectTrackedChangeMarkAttrs(mark).revisionId) || (expectTrackedChangeMarkAttrs(mark)._docxRevisionAncestors ?? []).some((ancestor) => idSet.has(ancestor.revisionId)))) {
        includeRange(pos, pos + node.nodeSize);
        break;
      }
    }
    return;
  });
  if (range.from === null || range.to === null) {
    return null;
  }
  return { from: range.from, to: range.to };
}
export {
  findAIEditRevisionRange,
  isTableCellRevisionAttr,
  isTableRowRevisionAttr
};
