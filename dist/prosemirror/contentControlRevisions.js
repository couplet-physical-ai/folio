// src/prosemirror/contentControlRevisions.ts
import { expectTrackedChangeMarkAttrs } from "./attrs/index.js";
import { INLINE_CONTENT_CONTROL_NODE_NAME } from "./extensions/nodes/SdtExtension.js";
var ENCLOSING_REVISION_IDS_ATTR = "_docxEnclosingRevisionIds";
var isInlineControl = (node) => node.type.name === INLINE_CONTENT_CONTROL_NODE_NAME;
var enclosingRevisionIds = (control) => {
  const ids = control.attrs[ENCLOSING_REVISION_IDS_ATTR];
  return Array.isArray(ids) ? ids.filter((id) => typeof id === "number") : [];
};
var withEnclosingRevision = (control, revisionId) => {
  const ids = enclosingRevisionIds(control);
  return ids.includes(revisionId) ? null : { ...control.attrs, [ENCLOSING_REVISION_IDS_ATTR]: [...ids, revisionId] };
};
var REMOVED_LAYERS = {
  deletion: new Set(["deletion", "moveFrom"]),
  insertion: new Set(["insertion", "moveTo"])
};
var carriesRevision = (mark, removeType, revisionId) => {
  if (mark.type.name !== "insertion" && mark.type.name !== "deletion") {
    return false;
  }
  const attrs = expectTrackedChangeMarkAttrs(mark);
  if (mark.type === removeType && attrs.revisionId === revisionId) {
    return true;
  }
  const removed = removeType.name === "deletion" ? REMOVED_LAYERS.deletion : REMOVED_LAYERS.insertion;
  return (attrs._docxRevisionAncestors ?? []).some((layer) => layer.revisionId === revisionId && removed.has(layer.type));
};
var coveredBy = (node, covers) => {
  if (node.childCount === 0) {
    return false;
  }
  for (let index = 0;index < node.childCount; index += 1) {
    const child = node.child(index);
    if (child.marks.some(covers)) {
      continue;
    }
    if (!isInlineControl(child) || !coveredBy(child, covers)) {
      return false;
    }
  }
  return true;
};
var resolutionRemovesControl = ({
  control,
  removeType,
  resolves
}) => {
  if (removeType === undefined || !isInlineControl(control)) {
    return false;
  }
  return enclosingRevisionIds(control).some((revisionId) => resolves(revisionId) && coveredBy(control, (mark) => carriesRevision(mark, removeType, revisionId)));
};
var withoutResolvedEnclosures = (control, resolved) => {
  const ids = enclosingRevisionIds(control);
  const remaining = ids.filter((revisionId) => !resolved(revisionId));
  if (remaining.length === ids.length) {
    return null;
  }
  return {
    ...control.attrs,
    [ENCLOSING_REVISION_IDS_ATTR]: remaining.length > 0 ? remaining : null
  };
};
var encloseWholeControls = ({
  tr,
  from,
  to,
  revisionId
}) => {
  const enclosed = [];
  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (!isInlineControl(node) || pos < from || pos + node.nodeSize > to) {
      return true;
    }
    const attrs = withEnclosingRevision(node, revisionId);
    if (attrs) {
      enclosed.push({ pos, attrs });
    }
    return true;
  });
  for (const { pos, attrs } of enclosed) {
    tr.setNodeMarkup(pos, undefined, attrs);
  }
};
export {
  ENCLOSING_REVISION_IDS_ATTR,
  encloseWholeControls,
  enclosingRevisionIds,
  resolutionRemovesControl,
  withEnclosingRevision,
  withoutResolvedEnclosures
};
