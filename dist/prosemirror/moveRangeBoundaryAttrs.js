// src/prosemirror/moveRangeBoundaryAttrs.ts
import { panic } from "better-result";
import { isCopyOriginAncestors } from "@stll/docx-core/ops";
var MOVE_RANGE_START_TYPES = new Set([
  "moveFromRangeStart",
  "moveToRangeStart"
]);
var MOVE_RANGE_END_TYPES = new Set(["moveFromRangeEnd", "moveToRangeEnd"]);
var isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var isNonNegativeSafeInteger = (value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
var displacementOf = (value) => value === "next" || value === "prev" ? value : undefined;
var withoutUntrustedCopyOrigin = (value) => {
  if (!isRecord(value))
    return value;
  const sanitized = {};
  for (const [key, field] of Object.entries(value)) {
    if (key !== "copyOriginAncestors")
      sanitized[key] = field;
  }
  return sanitized;
};
var moveRangeMarkerForDom = (marker, internalClipboardToken) => {
  if (internalClipboardToken !== undefined || marker.copyOriginAncestors === undefined) {
    return marker;
  }
  const {
    copyOriginAncestors: _copyOriginAncestors,
    ...markerWithoutCopyOrigin
  } = marker;
  return markerWithoutCopyOrigin;
};
var readMoveRangeMarker = (value, path = "moveRangeBoundary.attrs.marker") => {
  const issues = [];
  if (!isRecord(value)) {
    return {
      ok: false,
      issues: [{ path, message: "Expected a move range marker object." }]
    };
  }
  const type = value["type"];
  const isStart = typeof type === "string" && MOVE_RANGE_START_TYPES.has(type);
  const isEnd = typeof type === "string" && MOVE_RANGE_END_TYPES.has(type);
  if (!isStart && !isEnd) {
    issues.push({
      path: `${path}.type`,
      message: "Expected a move range marker type."
    });
  }
  const id = value["id"];
  if (!isNonNegativeSafeInteger(id)) {
    issues.push({
      path: `${path}.id`,
      message: "Expected a non-negative safe integer."
    });
  }
  const displacedByCustomXml = displacementOf(value["displacedByCustomXml"]);
  if (value["displacedByCustomXml"] !== undefined && displacedByCustomXml === undefined) {
    issues.push({
      path: `${path}.displacedByCustomXml`,
      message: 'Expected "next" or "prev".'
    });
  }
  const name = value["name"];
  const author = value["author"];
  const date = value["date"];
  const colFirst = value["colFirst"];
  const colLast = value["colLast"];
  const copyOriginAncestors = value["copyOriginAncestors"];
  if (copyOriginAncestors !== undefined && !isCopyOriginAncestors(copyOriginAncestors)) {
    issues.push({
      path: `${path}.copyOriginAncestors`,
      message: "Expected a sorted, unique list of safe non-negative ordinals."
    });
  }
  if (isStart) {
    if (typeof name !== "string" || name.trim().length === 0) {
      issues.push({
        path: `${path}.name`,
        message: "Expected a non-empty string."
      });
    }
    if (typeof author !== "string" || author.trim().length === 0) {
      issues.push({
        path: `${path}.author`,
        message: "Expected a non-empty string."
      });
    }
    if (date !== undefined && typeof date !== "string") {
      issues.push({ path: `${path}.date`, message: "Expected a string." });
    }
    for (const [key, column] of [
      ["colFirst", colFirst],
      ["colLast", colLast]
    ]) {
      if (column !== undefined && !isNonNegativeSafeInteger(column)) {
        issues.push({
          path: `${path}.${key}`,
          message: "Expected a non-negative safe integer."
        });
      }
    }
  }
  if (issues.length > 0 || !isNonNegativeSafeInteger(id) || !isStart && !isEnd) {
    return { ok: false, issues };
  }
  const displacement = displacedByCustomXml === undefined ? {} : { displacedByCustomXml };
  const copyOrigin = copyOriginAncestors !== undefined && isCopyOriginAncestors(copyOriginAncestors) ? { copyOriginAncestors } : {};
  if (type === "moveFromRangeEnd" || type === "moveToRangeEnd") {
    return { ok: true, value: { type, id, ...copyOrigin, ...displacement } };
  }
  if (type !== "moveFromRangeStart" && type !== "moveToRangeStart" || typeof name !== "string" || typeof author !== "string") {
    return { ok: false, issues };
  }
  return {
    ok: true,
    value: {
      type,
      id,
      name,
      author,
      ...typeof date === "string" ? { date } : {},
      ...typeof colFirst === "number" ? { colFirst } : {},
      ...typeof colLast === "number" ? { colLast } : {},
      ...copyOrigin,
      ...displacement
    }
  };
};
var attrsCache = new WeakMap;
var readMoveRangeBoundaryAttrs = (node) => {
  const result = readMoveRangeMarker(node.attrs["marker"]);
  if (node.type.name === "moveRangeBoundary" || node.type.name === "blockMoveRangeBoundary") {
    return result;
  }
  const issue = {
    path: "moveRangeBoundary.type.name",
    message: `Expected moveRangeBoundary or blockMoveRangeBoundary, got ${node.type.name}.`
  };
  return result.ok ? { ok: false, issues: [issue] } : { ok: false, issues: [issue, ...result.issues] };
};
var expectMoveRangeBoundaryAttrs = (node) => {
  const cached = attrsCache.get(node);
  if (cached) {
    return cached;
  }
  const result = readMoveRangeBoundaryAttrs(node);
  if (!result.ok) {
    const details = result.issues.map((issue) => `${issue.path}: ${issue.message}`).join(`
`);
    panic(`Invalid ProseMirror move range boundary attrs:
${details}`);
  }
  attrsCache.set(node, result.value);
  return result.value;
};
export {
  expectMoveRangeBoundaryAttrs,
  moveRangeMarkerForDom,
  readMoveRangeBoundaryAttrs,
  readMoveRangeMarker,
  withoutUntrustedCopyOrigin
};
