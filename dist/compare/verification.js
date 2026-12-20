// src/compare/verification.ts
import { panic } from "better-result";
import {
  PARAGRAPH_MARK_CHANGE_KINDS
} from "@stll/docx-core/model";
import { paragraphIndentationEqual } from "../prosemirror/paragraphIndentation.js";
import { paragraphSpacingEqual } from "../prosemirror/paragraphSpacing.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import { sameFolioContentStatedNumbering } from "./content-types.js";
import { sameFolioContentOutlineLevel } from "./content.js";
var COMPARE_VERIFICATION_INVARIANTS = Object.freeze([
  "accept-reproduces-target",
  "reject-reproduces-base"
]);
var COMPARE_VERIFICATION_CAUSES = Object.freeze([
  "invisible-structure",
  "block-count",
  "container",
  "inline-structure",
  "table-geometry",
  "section-properties",
  "style",
  "list-level",
  "numbering-source",
  "alignment",
  "spacing",
  "indentation",
  "inline-formatting",
  "whitespace",
  "text"
]);
var sameContainer = (left, right) => {
  if (!left || !right) {
    return left === right;
  }
  return left.outerTableIndex === right.outerTableIndex && left.tableIndex === right.tableIndex && left.rowIndex === right.rowIndex && left.cellIndex === right.cellIndex && left.gridColumnIndex === right.gridColumnIndex && left.columnSpan === right.columnSpan && left.rowSpan === right.rowSpan && left.paragraphIndex === right.paragraphIndex;
};
var sameStructuralBoundaries = (left, right) => {
  const leftLength = left?.length ?? 0;
  if (leftLength !== (right?.length ?? 0)) {
    return false;
  }
  if (leftLength === 0) {
    return true;
  }
  if (left === undefined || right === undefined) {
    return false;
  }
  for (let index = 0;index < leftLength; index++) {
    const boundary = left[index];
    const other = right[index];
    if (boundary === undefined || other === undefined || boundary.offset !== other.offset) {
      return false;
    }
    if (boundary.type === "pageBreak") {
      if (other.type !== "pageBreak" || boundary.clear !== other.clear) {
        return false;
      }
    } else if (other.type !== "noteReference" || boundary.noteType !== other.noteType || boundary.length !== other.length) {
      return false;
    }
  }
  return true;
};
var sameClassification = (left, right) => left.kind === right.kind && left.headingLevel === right.headingLevel;
var sameProjectedNumbering = (left, right) => {
  switch (left.kind) {
    case "diagnostic":
      return right.kind === "diagnostic";
    case "paragraph":
    case "heading":
    case "listItem":
      return right.kind !== "diagnostic" && sameFolioContentStatedNumbering(left.statedNumbering, right.statedNumbering);
    default: {
      const unreachable = left;
      return panic("Unhandled projected block kind", { block: unreachable });
    }
  }
};
var sameProjectedListReference = (left, right) => {
  switch (left.kind) {
    case "diagnostic":
      return right.kind === "diagnostic";
    case "paragraph":
    case "heading":
    case "listItem":
      return right.kind !== "diagnostic" && left.listReference?.numId === right.listReference?.numId && left.listReference?.level === right.listReference?.level;
    default: {
      const unreachable = left;
      return panic("Unhandled projected block kind", { block: unreachable });
    }
  }
};
var sameProjectedStructuralBoundaries = (left, right) => {
  switch (left.kind) {
    case "diagnostic":
      return right.kind === "diagnostic";
    case "paragraph":
    case "heading":
    case "listItem":
      return right.kind !== "diagnostic" && sameStructuralBoundaries(left.structuralBoundaries, right.structuralBoundaries);
    default: {
      const unreachable = left;
      return panic("Unhandled projected block kind", { block: unreachable });
    }
  }
};
var sameProjectedParagraphFormatting = (left, right, compare) => {
  switch (left.kind) {
    case "diagnostic":
      return right.kind === "diagnostic";
    case "paragraph":
    case "heading":
    case "listItem":
      return right.kind !== "diagnostic" && compare(left, right);
    default: {
      const unreachable = left;
      return panic("Unhandled projected block kind", { block: unreachable });
    }
  }
};
var directValueOf = (block, read) => {
  if (block.kind === "diagnostic")
    return "none";
  const value = read(block);
  return value === undefined || value === null ? "none" : canonicalJson(value);
};
var directValues = (left, right, read) => `: got ${directValueOf(left, read)}, expected ${directValueOf(right, read)}`;
var sameProjectedBlock = (left, right) => sameContainer(left.table, right.table) && sameClassification(left, right) && sameProjectedStructuralBoundaries(left, right) && left.styleId === right.styleId && sameProjectedParagraphFormatting(left, right, (a, b) => sameFolioContentOutlineLevel(a.directOutlineLevel, b.directOutlineLevel)) && sameProjectedListReference(left, right) && sameProjectedNumbering(left, right) && sameProjectedParagraphFormatting(left, right, (a, b) => a.directAlignment === b.directAlignment) && sameProjectedParagraphFormatting(left, right, (a, b) => paragraphSpacingEqual(a.directSpacing, b.directSpacing)) && sameProjectedParagraphFormatting(left, right, (a, b) => paragraphIndentationEqual(a.directIndentation, b.directIndentation)) && left.text === right.text;
var containerKind = (container) => container ? "cell" : "body";
var CONTAINER_COORDINATES = [
  "outerTableIndex",
  "tableIndex",
  "rowIndex",
  "cellIndex",
  "gridColumnIndex",
  "columnSpan",
  "rowSpan",
  "paragraphIndex"
];
var describeContainer = (container) => container ? `table ${String(container.tableIndex)} row ${String(container.rowIndex)} cell ${String(container.cellIndex)}` : "the body";
var containerDifference = (left, right) => {
  if (!left || !right)
    return "";
  const differing = CONTAINER_COORDINATES.filter((key) => left[key] !== right[key]).map((key) => `${key} ${String(left[key])} against ${String(right[key])}`);
  return differing.length === 0 ? "" : ` (${differing.join(", ")})`;
};
var withCellParagraphOrdinals = (entries) => {
  const counts = new Map;
  return entries.map((entry) => {
    const container = entry.table;
    if (!container)
      return entry;
    const cellKey = `${String(container.outerTableIndex)}:${String(container.tableIndex)}:${String(container.rowIndex)}:${String(container.cellIndex)}`;
    const paragraphIndex = counts.get(cellKey) ?? 0;
    counts.set(cellKey, paragraphIndex + 1);
    return paragraphIndex === container.paragraphIndex ? entry : { ...entry, table: { ...container, paragraphIndex } };
  });
};
var collapseWhitespace = (text) => text.replace(/\s+/gu, " ").trim();
var sameBlockProjection = (left, right) => left.length === right.length && left.every((entry, index) => {
  const other = right[index];
  return other !== undefined && sameProjectedBlock(entry, other);
});
var sameStringProjection = (left, right) => left.length === right.length && left.every((entry, index) => entry === right[index]);
var byVisibleOrdinal = (entries) => {
  const ordinals = new Map;
  const counts = new Map;
  const ordinalWithin = (scope, index) => {
    const key = `${scope}:${index}`;
    const existing = ordinals.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const next = counts.get(scope) ?? 0;
    counts.set(scope, next + 1);
    ordinals.set(key, next);
    return next;
  };
  const paragraphCounts = new Map;
  return entries.map((entry) => {
    const container = entry.table;
    if (!container) {
      return entry;
    }
    const outerTableOrdinal = ordinalWithin("t", String(container.outerTableIndex));
    const tableOrdinal = ordinalWithin("t", String(container.tableIndex));
    const rowScope = `r${String(tableOrdinal)}`;
    const rowOrdinal = ordinalWithin(rowScope, String(container.rowIndex));
    const cellScope = `c${String(tableOrdinal)}.${String(rowOrdinal)}`;
    const cellOrdinal = ordinalWithin(cellScope, String(container.cellIndex));
    const cellKey = `${cellScope}:${String(container.cellIndex)}`;
    const paragraphOrdinal = paragraphCounts.get(cellKey) ?? 0;
    paragraphCounts.set(cellKey, paragraphOrdinal + 1);
    return {
      ...entry,
      table: {
        ...container,
        outerTableIndex: outerTableOrdinal,
        tableIndex: tableOrdinal,
        rowIndex: rowOrdinal,
        cellIndex: cellOrdinal,
        paragraphIndex: paragraphOrdinal
      }
    };
  });
};
var firstDivergence = (actual, expected) => {
  const shared = Math.min(actual.length, expected.length);
  for (let index = 0;index < shared; index++) {
    const left = actual[index];
    const right = expected[index];
    if (left !== undefined && right !== undefined && !sameProjectedBlock(left, right)) {
      return {
        index,
        actual: left,
        expected: right
      };
    }
  }
  return {
    index: shared,
    actual: actual.at(shared) ?? null,
    expected: expected.at(shared) ?? null
  };
};
var classifyGeometryMismatch = ({
  invariant,
  story,
  actual,
  expected
}) => {
  if (sameStringProjection(actual, expected)) {
    return null;
  }
  const detail = actual.length === expected.length ? `table ${String(actual.findIndex((entry, index) => entry !== expected[index]))} of ${String(actual.length)} carries different properties` : `${String(actual.length)} tables against ${String(expected.length)}`;
  return { invariant, cause: "table-geometry", story, detail };
};
var classifyProjectionMismatch = ({
  invariant,
  story,
  actual: actualBlocks,
  expected: expectedBlocks
}) => {
  const actual = withCellParagraphOrdinals(actualBlocks);
  const expected = withCellParagraphOrdinals(expectedBlocks);
  if (sameBlockProjection(actual, expected)) {
    return null;
  }
  const failure = (cause, detail) => ({
    invariant,
    cause,
    story,
    detail
  });
  if (sameBlockProjection(byVisibleOrdinal(actual), byVisibleOrdinal(expected))) {
    return failure("invisible-structure", `every block matches once table coordinates count visible blocks (${String(expected.length)} blocks)`);
  }
  const divergence = firstDivergence(actual, expected);
  const at = `at block ${String(divergence.index)}/${String(expected.length)}`;
  const counts = `${String(actual.length)} blocks against ${String(expected.length)}`;
  if (divergence.actual === null || divergence.expected === null) {
    const side = actual.length > expected.length ? "more" : "fewer";
    return failure("block-count", `${side} blocks than expected (${counts}), diverging ${at}`);
  }
  const { actual: left, expected: right } = divergence;
  if (!sameContainer(left.table, right.table)) {
    return failure("container", `a block sits in ${describeContainer(left.table)} where it is expected in ${describeContainer(right.table)}${containerDifference(left.table, right.table)}, ${at} (${counts})`);
  }
  if (left.kind === right.kind && !sameProjectedStructuralBoundaries(left, right)) {
    return failure("inline-structure", `a block's zero-width inline structure does not match ${at} (${counts})`);
  }
  if (left.text === right.text && left.styleId !== right.styleId) {
    return failure("style", `the paragraph style did not move ${at} (${counts})`);
  }
  if (left.kind === right.kind && left.text === right.text && !sameProjectedParagraphFormatting(left, right, (a, b) => sameFolioContentOutlineLevel(a.directOutlineLevel, b.directOutlineLevel))) {
    return failure("style", `the direct outline level did not move ${at}${directValues(left, right, (block) => block.directOutlineLevel)} (${counts})`);
  }
  if (left.kind === right.kind && left.text === right.text && !sameProjectedListReference(left, right)) {
    return failure("list-level", `the numbering reference did not move ${at} (${counts})`);
  }
  if (left.kind === right.kind && left.text === right.text && !sameProjectedNumbering(left, right)) {
    return failure("numbering-source", `the authored numbering state did not move ${at} (${counts})`);
  }
  if (left.text === right.text && !sameClassification(left, right)) {
    return left.kind === "heading" || right.kind === "heading" ? failure("style", `the heading classification did not move ${at} (${counts})`) : failure("list-level", `the list membership did not move ${at} (${counts})`);
  }
  if (left.kind === right.kind && left.text === right.text && !sameProjectedParagraphFormatting(left, right, (a, b) => a.directAlignment === b.directAlignment)) {
    return failure("alignment", `the direct paragraph alignment did not move ${at}${directValues(left, right, (block) => block.directAlignment)} (${counts})`);
  }
  if (left.kind === right.kind && left.text === right.text && !sameProjectedParagraphFormatting(left, right, (a, b) => paragraphSpacingEqual(a.directSpacing, b.directSpacing))) {
    return failure("spacing", `the direct paragraph spacing did not move ${at}${directValues(left, right, (block) => block.directSpacing)} (${counts})`);
  }
  if (left.kind === right.kind && left.text === right.text && !sameProjectedParagraphFormatting(left, right, (a, b) => paragraphIndentationEqual(a.directIndentation, b.directIndentation))) {
    return failure("indentation", `the direct paragraph indentation did not move ${at}${directValues(left, right, (block) => block.directIndentation)} (${counts})`);
  }
  if (collapseWhitespace(left.text) === collapseWhitespace(right.text)) {
    return failure("whitespace", `a block's text differs only in whitespace ${at} (${counts})`);
  }
  if (actual.length !== expected.length) {
    return failure("block-count", `${counts}, first differing ${at}`);
  }
  return failure("text", `a ${containerKind(left.table)} block's text does not match ${at}, ` + `length ${String(left.text.length)} against ${String(right.text.length)} (${counts})`);
};
var isAParagraphMarkChangeKind = (value) => PARAGRAPH_MARK_CHANGE_KINDS.some((kind) => kind === value);
var isRecord = (value) => typeof value === "object" && value !== null;
var isParagraph = (value) => isRecord(value) && value["type"] === "paragraph";
var tableStructureOf = (value, enclosing) => {
  const change = value["structuralChange"];
  const type = isRecord(change) ? change["type"] : undefined;
  if (type === "tableRowDeletion" || type === "tableCellDeletion")
    return "removed";
  if (type === "tableRowInsertion" || type === "tableCellInsertion")
    return enclosing === "removed" ? enclosing : "added";
  return enclosing;
};
var goesWithTableStructure = (structure, kind) => {
  switch (structure) {
    case "none":
      return false;
    case "removed":
      return true;
    case "added":
      return kind === "ins";
    default: {
      const unreachable = structure;
      return unreachable;
    }
  }
};
var revisedFinalParagraphMarks = (packageModel, { since = 0 } = {}) => {
  const found = [];
  const trail = ["package"];
  const pathOf = () => {
    let path = "";
    for (const segment of trail) {
      path += typeof segment === "number" ? `[${String(segment)}]` : `.${segment}`;
    }
    return path.slice(1);
  };
  const visit = (value, structure) => {
    if (Array.isArray(value)) {
      const last = value.at(-1);
      const mark = isParagraph(last) ? last["pPrMark"] : undefined;
      const kind = isRecord(mark) ? mark["kind"] : undefined;
      const info = isRecord(mark) ? mark["info"] : undefined;
      const revisionId = isRecord(info) ? info["id"] : undefined;
      const isOurs = typeof revisionId === "number" ? revisionId >= since : true;
      if (isAParagraphMarkChangeKind(kind) && isOurs && !goesWithTableStructure(structure, kind)) {
        found.push({
          container: pathOf(),
          paragraphIndex: value.length - 1,
          kind
        });
      }
      for (const [index, item] of value.entries()) {
        trail.push(index);
        visit(item, structure);
        trail.pop();
      }
      return;
    }
    if (value instanceof Map) {
      for (const [key, item] of value) {
        trail.push(String(key));
        visit(item, structure);
        trail.pop();
      }
      return;
    }
    if (!isRecord(value) || value instanceof Date || ArrayBuffer.isView(value)) {
      return;
    }
    const inStructure = tableStructureOf(value, structure);
    for (const [key, item] of Object.entries(value)) {
      if (key === "sections" && Array.isArray(value["content"]))
        continue;
      trail.push(key);
      visit(item, inStructure);
      trail.pop();
    }
  };
  visit(packageModel, "none");
  return found;
};
export {
  COMPARE_VERIFICATION_CAUSES,
  COMPARE_VERIFICATION_INVARIANTS,
  classifyGeometryMismatch,
  classifyProjectionMismatch,
  revisedFinalParagraphMarks
};
