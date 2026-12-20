// src/docx/commentAnchorHistory.ts
import { survivingComments } from "@stll/docx-core/ops";
import { FOLIO_REVIEW_HISTORY_NAMESPACE } from "./reviewHistoryNamespace.js";
import { getAttributeByNamespaceUri } from "./xmlParser.js";
var HISTORY_NAMESPACES = new Set([FOLIO_REVIEW_HISTORY_NAMESPACE]);
var POINT_ANCHOR_ATTRIBUTE = "pointAnchor";
var hasPointHistory = (element) => getAttributeByNamespaceUri(element, HISTORY_NAMESPACES, POINT_ANCHOR_ATTRIBUTE) === "1";
var coveredRoots = (document) => {
  const body = document.package.document;
  const comments = (body.comments ?? []).map((comment) => comment.parentId === undefined ? {
    id: comment.id,
    author: comment.author,
    content: comment.content,
    anchorKind: "range"
  } : comment);
  const ranges = {
    ...document,
    package: { ...document.package, document: { ...body, comments } }
  };
  return new Set(survivingComments(ranges).map(({ id }) => id));
};
export {
  POINT_ANCHOR_ATTRIBUTE,
  coveredRoots,
  hasPointHistory
};
