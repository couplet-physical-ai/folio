// src/prosemirror/markupViewProjection.ts
import { EditorState, Selection } from "prosemirror-state";
import { indexedPositionMap } from "../internal/indexedPositionMap.js";
import { expectTableCellAttrs, expectTableRowAttrs } from "./attrs/index.js";
import { canonicalMarkupDocument } from "./canonicalMarkupDocument.js";
import { markupViewPositionMap } from "./markupViewPositionMap.js";
import { createDocumentNumberingPlugin } from "./plugins/documentNumbering.js";
import { createDocumentStyleContextPlugin } from "./plugins/documentStyles.js";
import { getFolioNodeRevisionCarriers } from "./revisionCarriers.js";
import { getTableCellMergeChange } from "./tableCellMergeRevision.js";
var MARKUP_VIEW_RESOLUTIONS = {
  "all-markup": { type: "authored" },
  "simple-markup": {
    type: "resolved",
    mode: "accept",
    indicators: "change-bars"
  },
  "no-markup": { type: "resolved", mode: "accept", indicators: "none" },
  original: { type: "resolved", mode: "reject", indicators: "none" }
};
var AUTHORED = { type: "authored" };
var projectionCache = new WeakMap;
var documentViews = new WeakMap;
var hasStoredMergeRevision = (cells) => Array.isArray(cells) && cells.some(getTableCellMergeChange);
var retainedTableChange = (node) => {
  switch (node.type.name) {
    case "tableRow":
      return expectTableRowAttrs(node).trIns == null ? undefined : (retained) => retained.type === node.type && expectTableRowAttrs(retained).trIns == null;
    case "tableCell":
    case "tableHeader": {
      const { cellMarker, rowspan, _docxVMergeContinuationCells } = expectTableCellAttrs(node);
      const inserted = cellMarker?.kind === "ins";
      const storedRevision = hasStoredMergeRevision(_docxVMergeContinuationCells);
      if (!inserted && rowspan <= 1 && !storedRevision)
        return;
      return (retained) => {
        if (retained.type !== node.type)
          return false;
        const after = expectTableCellAttrs(retained);
        return inserted && after.cellMarker?.kind !== "ins" || rowspan > after.rowspan || storedRevision && !hasStoredMergeRevision(after._docxVMergeContinuationCells);
      };
    }
    default:
      return;
  }
};
var changeBars = (before, { doc, positionMap }) => {
  const toView = indexedPositionMap(positionMap);
  const changed = [];
  const tableChanges = new Map;
  before.descendants((node, position) => {
    const tableChange = retainedTableChange(node);
    if (tableChange !== undefined) {
      const from = toView(position, 1);
      if (toView(position + 1, -1) === from + 1)
        tableChanges.set(from, tableChange);
    }
    if (node.type.name !== "paragraph")
      return true;
    let hasRevision = getFolioNodeRevisionCarriers(node, position).length > 0;
    node.forEach((child) => {
      hasRevision ||= child.marks.some(({ type }) => type.name === "insertion" || type.name === "deletion" || type.name === "runPropertyChange");
    });
    if (hasRevision) {
      const from = toView(position, 1);
      const to = toView(position + node.nodeSize, -1);
      if (from < to)
        changed.push({ from, to });
    }
    return false;
  });
  if (tableChanges.size > 0)
    doc.descendants((node, position) => {
      if (tableChanges.get(position)?.(node))
        changed.push({ from: position, to: position + node.nodeSize });
      return node.type.name !== "paragraph";
    });
  return changed.filter(({ from, to }) => from >= 0 && to <= doc.content.size);
};
var viewForDecision = (state, decision) => {
  let views = documentViews.get(state);
  if (views === undefined) {
    views = new Map;
    documentViews.set(state, views);
  }
  const cached = views.get(decision);
  if (cached !== undefined)
    return cached;
  const resolved = canonicalMarkupDocument({ state, decision });
  const view = resolved.doc.eq(state.doc) ? null : {
    ...resolved,
    positionMap: resolved.positionMap ?? markupViewPositionMap({
      before: state.doc,
      after: resolved.doc,
      decision
    })
  };
  views.set(decision, view);
  return view;
};
var markupViewResolutionMode = (view) => {
  const resolution = MARKUP_VIEW_RESOLUTIONS[view];
  return resolution.type === "resolved" ? resolution.mode : null;
};
var projectMarkupView = (state, view) => {
  const resolution = MARKUP_VIEW_RESOLUTIONS[view];
  if (resolution.type === "authored") {
    return AUTHORED;
  }
  let byView = projectionCache.get(state);
  const cached = byView?.get(view);
  if (cached) {
    return cached;
  }
  const result = viewForDecision(state, resolution.mode);
  const projection = result === null ? AUTHORED : {
    type: "resolved",
    doc: result.doc,
    positionMap: result.positionMap,
    toView: indexedPositionMap(result.positionMap),
    toEditor: indexedPositionMap(result.positionMap.invert()),
    changeBarRanges: resolution.indicators === "change-bars" ? result.changeBarRanges ?? changeBars(state.doc, result) : [],
    completeness: result.partial ? "partial" : "complete"
  };
  if (!byView) {
    byView = new Map;
    projectionCache.set(state, byView);
  }
  byView.set(view, projection);
  return projection;
};
var visibleCaretPosition = (projection, position) => {
  if (projection.type === "authored") {
    return position;
  }
  const { pos: viewPosition, deletedAcross } = projection.toView.mapResult(position, -1);
  if (!deletedAcross) {
    return position;
  }
  const bounded = Math.max(0, Math.min(viewPosition, projection.doc.content.size));
  const near = Selection.near(projection.doc.resolve(bounded), -1);
  return projection.toEditor(near.head, -1);
};
var storyProjectionStates = new WeakMap;
var projectStoryMarkupView = ({
  doc,
  markupView,
  styles,
  numbering
}) => {
  if (markupView === "all-markup")
    return AUTHORED;
  const cached = storyProjectionStates.get(doc);
  if (cached && cached.styles === styles && cached.numbering === numbering) {
    return projectMarkupView(cached.state, markupView);
  }
  const state = EditorState.create({
    doc,
    plugins: [
      createDocumentNumberingPlugin(numbering),
      createDocumentStyleContextPlugin(styles)
    ]
  });
  storyProjectionStates.set(doc, { styles, numbering, state });
  return projectMarkupView(state, markupView);
};
export {
  markupViewResolutionMode,
  projectMarkupView,
  projectStoryMarkupView,
  visibleCaretPosition
};
