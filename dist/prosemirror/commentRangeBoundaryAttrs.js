// src/prosemirror/commentRangeBoundaryAttrs.ts
import { panic } from "better-result";
import { isDisplacedByCustomXml } from "./bookmarkBoundaryAttrs.js";
var attrsCache = new WeakMap;
var isCommentRangeBoundaryNode = (node) => node.type.name === "commentRangeBoundary" || node.type.name === "blockCommentRangeBoundary";
var isRecord = (value) => typeof value === "object" && value !== null;
var readCommentRangeBoundaryMarker = (value) => {
  if (!isRecord(value))
    return;
  const marker = value;
  const type = marker["type"];
  const id = marker["id"];
  const displacedByCustomXml = marker["displacedByCustomXml"];
  if (type !== "commentRangeStart" && type !== "commentRangeEnd" || typeof id !== "number" || !Number.isSafeInteger(id) || id < 0 || displacedByCustomXml !== undefined && !isDisplacedByCustomXml(displacedByCustomXml)) {
    return;
  }
  return {
    type,
    id,
    ...displacedByCustomXml === undefined ? {} : { displacedByCustomXml }
  };
};
var readCommentRangeBoundaryAttrs = (node) => {
  const issues = [];
  if (!isCommentRangeBoundaryNode(node)) {
    issues.push({
      path: "commentRangeBoundary.type.name",
      message: `Expected commentRangeBoundary or blockCommentRangeBoundary, got ${node.type.name}.`
    });
  }
  const marker = readCommentRangeBoundaryMarker(node.attrs["marker"]);
  if (!marker) {
    issues.push({
      path: "commentRangeBoundary.attrs.marker",
      message: "Expected a comment range start or end marker."
    });
  }
  if (issues.length > 0 || !marker)
    return { ok: false, issues };
  return { ok: true, value: { marker } };
};
var expectCommentRangeBoundaryAttrs = (node) => {
  const cached = attrsCache.get(node);
  if (cached)
    return cached;
  const result = readCommentRangeBoundaryAttrs(node);
  if (!result.ok) {
    const details = result.issues.map((issue) => `${issue.path}: ${issue.message}`).join(`
`);
    panic(`Invalid ProseMirror comment range boundary attrs:
${details}`);
  }
  attrsCache.set(node, result.value);
  return result.value;
};
export {
  expectCommentRangeBoundaryAttrs,
  isCommentRangeBoundaryNode,
  readCommentRangeBoundaryAttrs,
  readCommentRangeBoundaryMarker
};
