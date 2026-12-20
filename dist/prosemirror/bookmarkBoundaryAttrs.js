// src/prosemirror/bookmarkBoundaryAttrs.ts
import { panic } from "better-result";
import { isCopyOriginAncestors } from "@stll/docx-core/ops";
var isDisplacedByCustomXml = (value) => value === "next" || value === "prev";
var attrsCache = new WeakMap;
var bookmarkBoundaryDisplacement = (attrs) => attrs.displacedByCustomXml === undefined ? {} : { displacedByCustomXml: attrs.displacedByCustomXml };
var bookmarkBoundaryCopyOrigin = (attrs) => attrs.copyOriginAncestors === undefined ? {} : { copyOriginAncestors: attrs.copyOriginAncestors };
var bookmarkMarkerFromAttrs = (attrs) => attrs.type === "start" ? {
  type: "bookmarkStart",
  id: attrs.id,
  name: attrs.name,
  ...bookmarkBoundaryCopyOrigin(attrs),
  ...attrs.colFirst !== undefined ? { colFirst: attrs.colFirst } : {},
  ...attrs.colLast !== undefined ? { colLast: attrs.colLast } : {},
  ...bookmarkBoundaryDisplacement(attrs)
} : {
  type: "bookmarkEnd",
  id: attrs.id,
  ...bookmarkBoundaryCopyOrigin(attrs),
  ...bookmarkBoundaryDisplacement(attrs)
};
var bookmarkBoundaryAttrsFromMarker = (marker) => marker.type === "bookmarkStart" ? {
  type: "start",
  id: marker.id,
  name: marker.name,
  ...marker.copyOriginAncestors === undefined ? {} : { copyOriginAncestors: marker.copyOriginAncestors },
  ...marker.colFirst === undefined ? {} : { colFirst: marker.colFirst },
  ...marker.colLast === undefined ? {} : { colLast: marker.colLast },
  ...marker.displacedByCustomXml === undefined ? {} : { displacedByCustomXml: marker.displacedByCustomXml }
} : {
  type: "end",
  id: marker.id,
  ...marker.copyOriginAncestors === undefined ? {} : { copyOriginAncestors: marker.copyOriginAncestors },
  ...marker.displacedByCustomXml === undefined ? {} : { displacedByCustomXml: marker.displacedByCustomXml }
};
var readBookmarkBoundaryAttrs = (node) => {
  const issues = [];
  if (node.type.name !== "bookmarkBoundary" && node.type.name !== "blockBookmarkBoundary") {
    issues.push({
      path: "bookmarkBoundary.type.name",
      message: `Expected a bookmark boundary, got ${node.type.name}.`
    });
  }
  const type = node.attrs["type"];
  if (type !== "start" && type !== "end") {
    issues.push({
      path: "bookmarkBoundary.attrs.type",
      message: 'Expected "start" or "end".'
    });
  }
  const id = node.attrs["id"];
  if (typeof id !== "number" || !Number.isInteger(id) || id < 0) {
    issues.push({
      path: "bookmarkBoundary.attrs.id",
      message: "Expected a non-negative integer."
    });
  }
  const name = node.attrs["name"];
  if (type === "start" && (typeof name !== "string" || name.length === 0)) {
    issues.push({
      path: "bookmarkBoundary.attrs.name",
      message: "Expected a non-empty string for a bookmark start."
    });
  }
  const colFirst = node.attrs["colFirst"];
  if (colFirst !== undefined && colFirst !== null && (typeof colFirst !== "number" || !Number.isInteger(colFirst) || colFirst < 0)) {
    issues.push({
      path: "bookmarkBoundary.attrs.colFirst",
      message: "Expected a non-negative integer."
    });
  }
  const colLast = node.attrs["colLast"];
  if (colLast !== undefined && colLast !== null && (typeof colLast !== "number" || !Number.isInteger(colLast) || colLast < 0)) {
    issues.push({
      path: "bookmarkBoundary.attrs.colLast",
      message: "Expected a non-negative integer."
    });
  }
  const displaced = node.attrs["displacedByCustomXml"];
  if (displaced !== undefined && displaced !== null && !isDisplacedByCustomXml(displaced)) {
    issues.push({
      path: "bookmarkBoundary.attrs.displacedByCustomXml",
      message: 'Expected "next" or "prev".'
    });
  }
  const copyOriginAncestors = node.attrs["copyOriginAncestors"];
  if (copyOriginAncestors !== undefined && copyOriginAncestors !== null && !isCopyOriginAncestors(copyOriginAncestors)) {
    issues.push({
      path: "bookmarkBoundary.attrs.copyOriginAncestors",
      message: "Expected a sorted, unique list of safe non-negative ordinals."
    });
  }
  if (issues.length > 0 || typeof id !== "number") {
    return { ok: false, issues };
  }
  const displacement = isDisplacedByCustomXml(displaced) ? { displacedByCustomXml: displaced } : {};
  const copyOrigin = copyOriginAncestors === undefined || copyOriginAncestors === null || !isCopyOriginAncestors(copyOriginAncestors) ? {} : { copyOriginAncestors };
  if (type === "start" && typeof name === "string") {
    return {
      ok: true,
      value: {
        type,
        id,
        name,
        ...copyOrigin,
        ...typeof colFirst === "number" ? { colFirst } : {},
        ...typeof colLast === "number" ? { colLast } : {},
        ...displacement
      }
    };
  }
  return {
    ok: true,
    value: { type: "end", id, ...copyOrigin, ...displacement }
  };
};
var expectBookmarkBoundaryAttrs = (node) => {
  const cached = attrsCache.get(node);
  if (cached) {
    return cached;
  }
  const result = readBookmarkBoundaryAttrs(node);
  if (!result.ok) {
    const details = result.issues.map((issue) => `${issue.path}: ${issue.message}`).join(`
`);
    panic(`Invalid ProseMirror bookmark boundary attrs:
${details}`);
  }
  attrsCache.set(node, result.value);
  return result.value;
};
export {
  bookmarkBoundaryAttrsFromMarker,
  bookmarkBoundaryDisplacement,
  bookmarkMarkerFromAttrs,
  expectBookmarkBoundaryAttrs,
  isDisplacedByCustomXml,
  readBookmarkBoundaryAttrs
};
