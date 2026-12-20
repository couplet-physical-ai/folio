// src/compare/content.ts
import {
  panic,
  Result,
  TaggedError
} from "better-result";
import { isNumberingReference } from "@stll/docx-core/model";
import {
  createWordDiffSession,
  WORD_DIFF_GRANULARITIES
} from "../ai-edits/word-diff.js";
import { outlineLevelFromAttrValue } from "../prosemirror/outlineLevelAttr.js";
import { paragraphIndentationEqual } from "../prosemirror/paragraphIndentation.js";
import { PARAGRAPH_ALIGNMENT_VALUES } from "../types/documentEnumValues.js";
import {
  alignFolioContentStructure,
  contentBlocksShareContainer,
  createFolioContentAlignmentWorkSession
} from "./content-alignment.js";
import { sameFolioContentStatedNumbering } from "./content-types.js";
import { inlineFormattingSegments } from "./formatting.js";
var FOLIO_CONTENT_COMPARISON_LIMITS = Object.freeze({
  blocksPerSnapshot: 1e5,
  changes: 1e4,
  blockCodeUnits: 1048576,
  textCodeUnitsPerSnapshot: 8000000,
  previewRunsPerBlock: 65536,
  previewRunsPerSnapshot: 1e6,
  containerDepth: 64,
  containerEntriesPerSnapshot: 1e6,
  attributeCodeUnits: 16384,
  attributeCodeUnitsPerSnapshot: 8000000
});
var MOVE_MINIMUM_WORD_COUNT = 3;
var MAX_MOVE_CANDIDATES_PER_TEXT = 64;
var MAX_MOVE_SIMILARITY_COMPARISONS = 20000;
var MAX_MOVE_SIMILARITY_TOKEN_LOOKUPS = 4000000;
var MOVE_SIMILARITY_THRESHOLD = 0.8;
var MAX_MOVE_PROFILE_TOKENS = 16384;
var MAX_MOVE_PROFILE_CODE_UNITS = 1048576;
var InvalidFolioContentComparisonErrorBase = TaggedError("InvalidFolioContentComparisonError");

class InvalidFolioContentComparisonError extends InvalidFolioContentComparisonErrorBase {
}
var FolioContentComparisonLimitErrorBase = TaggedError("FolioContentComparisonLimitError");

class FolioContentComparisonLimitError extends FolioContentComparisonLimitErrorBase {
}
var FolioContentInlinePresentationProjectionErrorBase = TaggedError("FolioContentInlinePresentationProjectionError");

class FolioContentInlinePresentationProjectionError extends FolioContentInlinePresentationProjectionErrorBase {
}
var sameFolioContentOutlineLevel = (left, right) => left?.kind === right?.kind && (left?.kind !== "heading" || right?.kind === "heading" && left.level === right.level);
var createContentComparisonWorkSession = (granularity) => ({
  alignment: createFolioContentAlignmentWorkSession(),
  remainingMoveComparisons: MAX_MOVE_SIMILARITY_COMPARISONS,
  remainingMoveTokenLookups: MAX_MOVE_SIMILARITY_TOKEN_LOOKUPS,
  diffText: createWordDiffSession({ ...granularity && { granularity } }).diff
});
var invalidInput = (input, field, message, blockIndex) => new InvalidFolioContentComparisonError({
  message,
  input,
  field,
  ...blockIndex !== undefined && { blockIndex }
});
var limitExceeded = ({
  input,
  limit,
  maximum,
  actual,
  blockIndex,
  field
}) => new FolioContentComparisonLimitError({
  message: `The ${input} content exceeds the ${limit} comparison limit.`,
  input,
  limit,
  maximum,
  actual,
  ...blockIndex !== undefined && { blockIndex },
  ...field !== undefined && { field }
});
var isFiniteInteger = (value) => typeof value === "number" && Number.isSafeInteger(value);
var isNonNegativeInteger = (value) => isFiniteInteger(value) && value >= 0;
var isFiniteNumber = (value) => typeof value === "number" && Number.isFinite(value);
var isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var validStatedNumbering = (value) => {
  if (!isRecord(value) || typeof value["kind"] !== "string")
    return false;
  switch (value["kind"]) {
    case "inherit":
    case "none":
      return true;
    case "levelOnly":
      return isFiniteInteger(value["ilvl"]) && value["ilvl"] >= 0;
    case "reference":
      return isNonNegativeInteger(value["numId"]) && isNumberingReference(value["numId"]) && (value["ilvl"] === undefined || isFiniteInteger(value["ilvl"]) && value["ilvl"] >= 0);
    default:
      return false;
  }
};
var hasRecordShape = (value) => isRecord(value);
var PARAGRAPH_ALIGNMENTS = new Set(PARAGRAPH_ALIGNMENT_VALUES);
var isParagraphContentBlock = (block) => {
  switch (block.kind) {
    case "paragraph":
    case "heading":
    case "listItem":
      return "statedNumbering" in block;
    case "diagnostic":
    default:
      return false;
  }
};
var validateRunFormatting = (block, side, blockIndex) => {
  for (const [runIndex, run] of (block.previewRuns ?? []).entries()) {
    if (run.directFormatting !== undefined && !isRecord(run.directFormatting)) {
      return invalidInput(side, `blocks[${String(blockIndex)}].previewRuns[${String(runIndex)}].directFormatting`, "Direct inline formatting must be an object.", blockIndex);
    }
    for (const property of ["bold", "italic", "underline", "strike"]) {
      if (run[property] !== undefined && typeof run[property] !== "boolean") {
        return invalidInput(side, `blocks[${String(blockIndex)}].previewRuns[${String(runIndex)}].${property}`, "Inline boolean formatting must be boolean.", blockIndex);
      }
      const direct = run.directFormatting?.[property];
      if (direct !== undefined && typeof direct !== "boolean") {
        return invalidInput(side, `blocks[${String(blockIndex)}].previewRuns[${String(runIndex)}].directFormatting.${property}`, "Direct inline boolean formatting must be boolean.", blockIndex);
      }
    }
    for (const property of ["fontFamily", "color"]) {
      const effective = run[property];
      if (effective !== undefined && typeof effective !== "string") {
        return invalidInput(side, `blocks[${String(blockIndex)}].previewRuns[${String(runIndex)}].${property}`, "Inline string formatting must be a string.", blockIndex);
      }
      const direct = run.directFormatting?.[property];
      if (direct !== undefined && direct !== null && typeof direct !== "string") {
        return invalidInput(side, `blocks[${String(blockIndex)}].previewRuns[${String(runIndex)}].directFormatting.${property}`, "Direct inline string formatting must be a string or null.", blockIndex);
      }
    }
    if (run.fontSizePt !== undefined && (!isFiniteNumber(run.fontSizePt) || run.fontSizePt < 0)) {
      return invalidInput(side, `blocks[${String(blockIndex)}].previewRuns[${String(runIndex)}].fontSizePt`, "Inline font size must be a non-negative finite number.", blockIndex);
    }
    const directSize = run.directFormatting?.fontSizePt;
    if (directSize !== undefined && directSize !== null && (!isFiniteNumber(directSize) || directSize < 0)) {
      return invalidInput(side, `blocks[${String(blockIndex)}].previewRuns[${String(runIndex)}].directFormatting.fontSizePt`, "Direct inline font size must be a non-negative finite number or null.", blockIndex);
    }
  }
  return null;
};
var validateParagraphFormatting = (block, side, blockIndex) => {
  for (const property of ["styleId", "displayLabel"]) {
    if (block[property] !== undefined && typeof block[property] !== "string") {
      return invalidInput(side, `blocks[${String(blockIndex)}].${property}`, "Optional block labels and style ids must be strings.", blockIndex);
    }
  }
  if (block.headingLevel !== undefined && (!isFiniteInteger(block.headingLevel) || block.headingLevel < 1)) {
    return invalidInput(side, `blocks[${String(blockIndex)}].headingLevel`, "Heading levels must be positive integers.", blockIndex);
  }
  if (block.kind === "diagnostic") {
    for (const field of ["statedNumbering", "listReference"]) {
      if (Object.hasOwn(block, field))
        return invalidInput(side, `blocks[${String(blockIndex)}].${field}`, "Diagnostics cannot state paragraph numbering.", blockIndex);
    }
    return null;
  }
  if (!isParagraphContentBlock(block) || !validStatedNumbering(block.statedNumbering)) {
    return invalidInput(side, `blocks[${String(blockIndex)}].statedNumbering`, "Stated paragraph numbering must be a recognized authored override or inherit.", blockIndex);
  }
  if (block.directAlignment !== undefined && !PARAGRAPH_ALIGNMENTS.has(block.directAlignment)) {
    return invalidInput(side, `blocks[${String(blockIndex)}].directAlignment`, "Paragraph alignment is not recognized.", blockIndex);
  }
  if (block.directOutlineLevel !== undefined && outlineLevelFromAttrValue(block.directOutlineLevel) === null) {
    return invalidInput(side, `blocks[${String(blockIndex)}].directOutlineLevel`, "Direct outline level is not recognized.", blockIndex);
  }
  const spacing = block.directSpacing;
  if (spacing === undefined)
    return null;
  if (!isRecord(spacing)) {
    return invalidInput(side, `blocks[${String(blockIndex)}].directSpacing`, "Direct paragraph spacing must be an object.", blockIndex);
  }
  for (const property of [
    "spaceBefore",
    "spaceAfter",
    "lineSpacing"
  ]) {
    if (spacing[property] !== undefined && !isFiniteNumber(spacing[property])) {
      return invalidInput(side, `blocks[${String(blockIndex)}].directSpacing.${property}`, "Paragraph spacing values must be finite numbers.", blockIndex);
    }
  }
  for (const property of ["beforeAutospacing", "afterAutospacing"]) {
    if (spacing[property] !== undefined && typeof spacing[property] !== "boolean") {
      return invalidInput(side, `blocks[${String(blockIndex)}].directSpacing.${property}`, "Paragraph auto-spacing values must be boolean.", blockIndex);
    }
  }
  if (spacing.lineSpacingRule !== undefined && spacing.lineSpacingRule !== "auto" && spacing.lineSpacingRule !== "exact" && spacing.lineSpacingRule !== "atLeast") {
    return invalidInput(side, `blocks[${String(blockIndex)}].directSpacing.lineSpacingRule`, "Paragraph line-spacing rule is not recognized.", blockIndex);
  }
  return null;
};
var validateTableLocation = (table, side, blockIndex) => {
  if (!isRecord(table)) {
    return invalidInput(side, `blocks[${String(blockIndex)}].table`, "A table location must be an object.", blockIndex);
  }
  for (const field of [
    "outerTableIndex",
    "tableIndex",
    "rowIndex",
    "cellIndex",
    "gridColumnIndex",
    "paragraphIndex"
  ]) {
    if (!isFiniteInteger(table[field]) || table[field] < 0) {
      return invalidInput(side, `blocks[${String(blockIndex)}].table.${field}`, "Table indexes must be non-negative integers.", blockIndex);
    }
  }
  for (const field of ["columnSpan", "rowSpan"]) {
    if (!isFiniteInteger(table[field]) || table[field] < 1) {
      return invalidInput(side, `blocks[${String(blockIndex)}].table.${field}`, "Table spans must be positive integers.", blockIndex);
    }
  }
  const gridColumnIndex = table["gridColumnIndex"];
  const columnSpan = table["columnSpan"];
  const right = typeof gridColumnIndex === "number" && typeof columnSpan === "number" ? gridColumnIndex + columnSpan : Number.NaN;
  if (!Number.isSafeInteger(right)) {
    return invalidInput(side, `blocks[${String(blockIndex)}].table.columnSpan`, "A table cell's ending grid column must be a safe integer.", blockIndex);
  }
  const rowIndex = table["rowIndex"];
  const rowSpan = table["rowSpan"];
  const bottom = typeof rowIndex === "number" && typeof rowSpan === "number" ? rowIndex + rowSpan : Number.NaN;
  if (!Number.isSafeInteger(bottom)) {
    return invalidInput(side, `blocks[${String(blockIndex)}].table.rowSpan`, "A table cell's ending row must be a safe integer.", blockIndex);
  }
  return null;
};
var overlappingTableCellBlockIndex = (cells) => {
  if (cells.length < 2)
    return null;
  const columns = [
    ...new Set(cells.flatMap(({ left, right }) => [left, right]))
  ].toSorted((left, right) => left - right);
  if (columns.length < 2)
    return null;
  const columnIndex = new Map(columns.map((column, index) => [column, index]));
  const intervalCount = columns.length - 1;
  const maximum = new Int32Array(intervalCount * 4);
  const pending = new Int32Array(intervalCount * 4);
  const add = (node, nodeLeft, nodeRight, rangeLeft, rangeRight, amount) => {
    if (rangeLeft <= nodeLeft && nodeRight <= rangeRight) {
      maximum[node] = (maximum[node] ?? 0) + amount;
      pending[node] = (pending[node] ?? 0) + amount;
      return;
    }
    const middle = nodeLeft + Math.floor((nodeRight - nodeLeft) / 2);
    if (rangeLeft <= middle) {
      add(node * 2, nodeLeft, middle, rangeLeft, rangeRight, amount);
    }
    if (rangeRight > middle) {
      add(node * 2 + 1, middle + 1, nodeRight, rangeLeft, rangeRight, amount);
    }
    maximum[node] = (pending[node] ?? 0) + Math.max(maximum[node * 2] ?? 0, maximum[node * 2 + 1] ?? 0);
  };
  const events = cells.flatMap((cell) => [
    { row: cell.top, amount: 1, cell },
    { row: cell.bottom, amount: -1, cell }
  ]);
  events.sort((left, right) => left.row - right.row || left.amount - right.amount || left.cell.left - right.cell.left || left.cell.blockIndex - right.cell.blockIndex);
  for (const { amount, cell } of events) {
    const left = columnIndex.get(cell.left);
    const right = columnIndex.get(cell.right);
    if (left === undefined || right === undefined || left >= right) {
      return panic("A validated table cell has no coordinate-compression interval");
    }
    add(1, 0, intervalCount - 1, left, right - 1, amount);
    if (amount > 0 && (maximum[1] ?? 0) > 1) {
      return cell.blockIndex;
    }
  }
  return null;
};
var chargeAttributeString = ({
  value,
  side,
  blockIndex,
  field,
  usage
}) => {
  if (value === undefined || value === null) {
    return null;
  }
  if (value.length > FOLIO_CONTENT_COMPARISON_LIMITS.attributeCodeUnits) {
    return limitExceeded({
      input: side,
      limit: "attributeCodeUnits",
      maximum: FOLIO_CONTENT_COMPARISON_LIMITS.attributeCodeUnits,
      actual: value.length,
      blockIndex,
      field
    });
  }
  usage.attributeCodeUnits += value.length;
  if (usage.attributeCodeUnits > FOLIO_CONTENT_COMPARISON_LIMITS.attributeCodeUnitsPerSnapshot) {
    return limitExceeded({
      input: side,
      limit: "attributeCodeUnitsPerSnapshot",
      maximum: FOLIO_CONTENT_COMPARISON_LIMITS.attributeCodeUnitsPerSnapshot,
      actual: usage.attributeCodeUnits,
      blockIndex,
      field
    });
  }
  return null;
};
var validateSnapshot = (snapshot, side) => {
  if (!snapshot || !Array.isArray(snapshot.blocks)) {
    return invalidInput(side, "blocks", "A content snapshot must contain an ordered blocks array.");
  }
  if (snapshot.blocks.length > FOLIO_CONTENT_COMPARISON_LIMITS.blocksPerSnapshot) {
    return limitExceeded({
      input: side,
      limit: "blocksPerSnapshot",
      maximum: FOLIO_CONTENT_COMPARISON_LIMITS.blocksPerSnapshot,
      actual: snapshot.blocks.length
    });
  }
  const usage = {
    textCodeUnits: 0,
    previewRuns: 0,
    containerEntries: 0,
    attributeCodeUnits: 0
  };
  const ids = new Set;
  const lastCoordinateByTable = new Map;
  const geometryByCell = new Map;
  const cellsByTable = new Map;
  const outerTableByTableIndex = new Map;
  let lastOuterTableIndex = -1;
  let activeOuterTableIndex = null;
  for (const [blockIndex, block] of snapshot.blocks.entries()) {
    if (!hasRecordShape(block)) {
      return invalidInput(side, `blocks[${String(blockIndex)}]`, "Every content block must be an object.", blockIndex);
    }
    if (typeof block.id !== "string" || block.id.length === 0) {
      return invalidInput(side, `blocks[${String(blockIndex)}].id`, "Every content block needs a non-empty id.", blockIndex);
    }
    const idLimit = chargeAttributeString({
      value: block.id,
      side,
      blockIndex,
      field: `blocks[${String(blockIndex)}].id`,
      usage
    });
    if (idLimit)
      return idLimit;
    if (ids.has(block.id)) {
      return invalidInput(side, `blocks[${String(blockIndex)}].id`, "Content block ids must be unique within a snapshot.", blockIndex);
    }
    ids.add(block.id);
    if (typeof block.kind !== "string" || block.kind.length === 0) {
      return invalidInput(side, `blocks[${String(blockIndex)}].kind`, "Every content block needs a non-empty kind.", blockIndex);
    }
    const kindLimit = chargeAttributeString({
      value: block.kind,
      side,
      blockIndex,
      field: `blocks[${String(blockIndex)}].kind`,
      usage
    });
    if (kindLimit)
      return kindLimit;
    if (typeof block.text !== "string") {
      return invalidInput(side, `blocks[${String(blockIndex)}].text`, "Content block text must be a string.", blockIndex);
    }
    if (block.text.length > FOLIO_CONTENT_COMPARISON_LIMITS.blockCodeUnits) {
      return limitExceeded({
        input: side,
        limit: "blockCodeUnits",
        maximum: FOLIO_CONTENT_COMPARISON_LIMITS.blockCodeUnits,
        actual: block.text.length,
        blockIndex,
        field: `blocks[${String(blockIndex)}].text`
      });
    }
    usage.textCodeUnits += block.text.length;
    if (usage.textCodeUnits > FOLIO_CONTENT_COMPARISON_LIMITS.textCodeUnitsPerSnapshot) {
      return limitExceeded({
        input: side,
        limit: "textCodeUnitsPerSnapshot",
        maximum: FOLIO_CONTENT_COMPARISON_LIMITS.textCodeUnitsPerSnapshot,
        actual: usage.textCodeUnits,
        blockIndex,
        field: `blocks[${String(blockIndex)}].text`
      });
    }
    if (block.idStability !== undefined && block.idStability !== "stable" && block.idStability !== "positional") {
      return invalidInput(side, `blocks[${String(blockIndex)}].idStability`, "Block id stability must be stable or positional.", blockIndex);
    }
    if (block.previewRuns !== undefined) {
      if (!Array.isArray(block.previewRuns)) {
        return invalidInput(side, `blocks[${String(blockIndex)}].previewRuns`, "Preview runs must be an array of text runs.", blockIndex);
      }
      if (block.previewRuns.length > FOLIO_CONTENT_COMPARISON_LIMITS.previewRunsPerBlock) {
        return limitExceeded({
          input: side,
          limit: "previewRunsPerBlock",
          maximum: FOLIO_CONTENT_COMPARISON_LIMITS.previewRunsPerBlock,
          actual: block.previewRuns.length,
          blockIndex,
          field: `blocks[${String(blockIndex)}].previewRuns`
        });
      }
      usage.previewRuns += block.previewRuns.length;
      if (usage.previewRuns > FOLIO_CONTENT_COMPARISON_LIMITS.previewRunsPerSnapshot) {
        return limitExceeded({
          input: side,
          limit: "previewRunsPerSnapshot",
          maximum: FOLIO_CONTENT_COMPARISON_LIMITS.previewRunsPerSnapshot,
          actual: usage.previewRuns,
          blockIndex,
          field: `blocks[${String(blockIndex)}].previewRuns`
        });
      }
      let runTextOffset = 0;
      for (const [runIndex, run] of block.previewRuns.entries()) {
        if (!hasRecordShape(run) || typeof run.text !== "string") {
          return invalidInput(side, `blocks[${String(blockIndex)}].previewRuns`, "Preview runs must be an array of text runs.", blockIndex);
        }
        if (!block.text.startsWith(run.text, runTextOffset)) {
          return invalidInput(side, `blocks[${String(blockIndex)}].previewRuns`, "Preview-run text must reconstruct the block text exactly.", blockIndex);
        }
        runTextOffset += run.text.length;
        for (const property of ["fontFamily", "color"]) {
          for (const [suffix, value] of [
            [property, run[property]],
            [`directFormatting.${property}`, run.directFormatting?.[property]]
          ]) {
            const formattingLimit = chargeAttributeString({
              value: typeof value === "string" ? value : undefined,
              side,
              blockIndex,
              field: `blocks[${String(blockIndex)}].previewRuns[${String(runIndex)}].${suffix}`,
              usage
            });
            if (formattingLimit)
              return formattingLimit;
          }
        }
      }
      if (runTextOffset !== block.text.length) {
        return invalidInput(side, `blocks[${String(blockIndex)}].previewRuns`, "Preview-run text must reconstruct the block text exactly.", blockIndex);
      }
    }
    const paragraphError = validateParagraphFormatting(block, side, blockIndex);
    if (paragraphError) {
      return paragraphError;
    }
    const runError = validateRunFormatting(block, side, blockIndex);
    if (runError) {
      return runError;
    }
    for (const property of ["styleId", "displayLabel"]) {
      const propertyLimit = chargeAttributeString({
        value: block[property],
        side,
        blockIndex,
        field: `blocks[${String(blockIndex)}].${property}`,
        usage
      });
      if (propertyLimit)
        return propertyLimit;
    }
    if (block.containerPath !== undefined) {
      if (!Array.isArray(block.containerPath)) {
        return invalidInput(side, `blocks[${String(blockIndex)}].containerPath`, "Container paths require non-empty kind and id values.", blockIndex);
      }
      if (block.containerPath.length > FOLIO_CONTENT_COMPARISON_LIMITS.containerDepth) {
        return limitExceeded({
          input: side,
          limit: "containerDepth",
          maximum: FOLIO_CONTENT_COMPARISON_LIMITS.containerDepth,
          actual: block.containerPath.length,
          blockIndex,
          field: `blocks[${String(blockIndex)}].containerPath`
        });
      }
      usage.containerEntries += block.containerPath.length;
      if (usage.containerEntries > FOLIO_CONTENT_COMPARISON_LIMITS.containerEntriesPerSnapshot) {
        return limitExceeded({
          input: side,
          limit: "containerEntriesPerSnapshot",
          maximum: FOLIO_CONTENT_COMPARISON_LIMITS.containerEntriesPerSnapshot,
          actual: usage.containerEntries,
          blockIndex,
          field: `blocks[${String(blockIndex)}].containerPath`
        });
      }
      for (const [pathIndex, entry] of block.containerPath.entries()) {
        if (!hasRecordShape(entry) || typeof entry.kind !== "string" || entry.kind.length === 0 || typeof entry.id !== "string" || entry.id.length === 0) {
          return invalidInput(side, `blocks[${String(blockIndex)}].containerPath`, "Container paths require non-empty kind and id values.", blockIndex);
        }
        for (const property of ["kind", "id"]) {
          const pathLimit = chargeAttributeString({
            value: entry[property],
            side,
            blockIndex,
            field: `blocks[${String(blockIndex)}].containerPath[${String(pathIndex)}].${property}`,
            usage
          });
          if (pathLimit)
            return pathLimit;
        }
      }
    }
    if (block.table !== undefined) {
      const error = validateTableLocation(block.table, side, blockIndex);
      if (error) {
        return error;
      }
      const table = block.table;
      if (table.tableIndex < table.outerTableIndex) {
        return invalidInput(side, `blocks[${String(blockIndex)}].table.tableIndex`, "An inner table cannot precede its outer table in document order.", blockIndex);
      }
      const knownOuterTableIndex = outerTableByTableIndex.get(table.tableIndex);
      if (knownOuterTableIndex !== undefined && knownOuterTableIndex !== table.outerTableIndex) {
        return invalidInput(side, `blocks[${String(blockIndex)}].table.tableIndex`, "A table index must identify only one outer table.", blockIndex);
      }
      outerTableByTableIndex.set(table.tableIndex, table.outerTableIndex);
      if (table.outerTableIndex < lastOuterTableIndex || table.outerTableIndex === lastOuterTableIndex && activeOuterTableIndex !== table.outerTableIndex) {
        return invalidInput(side, `blocks[${String(blockIndex)}].table`, "Each outer table must occupy one contiguous position in document order.", blockIndex);
      }
      lastOuterTableIndex = table.outerTableIndex;
      activeOuterTableIndex = table.outerTableIndex;
      const tableKey = `${String(table.outerTableIndex)}:${String(table.tableIndex)}`;
      const cellKey = `${tableKey}:${String(table.rowIndex)}:${String(table.cellIndex)}`;
      const geometry = [
        table.gridColumnIndex,
        table.columnSpan,
        table.rowSpan
      ];
      const priorGeometry = geometryByCell.get(cellKey);
      if (priorGeometry !== undefined && (geometry[0] !== priorGeometry[0] || geometry[1] !== priorGeometry[1] || geometry[2] !== priorGeometry[2])) {
        return invalidInput(side, `blocks[${String(blockIndex)}].table`, "Every block in one physical table cell must carry the same geometry.", blockIndex);
      }
      geometryByCell.set(cellKey, geometry);
      if (priorGeometry === undefined) {
        const cells = cellsByTable.get(tableKey);
        const rectangle = {
          blockIndex,
          left: table.gridColumnIndex,
          right: table.gridColumnIndex + table.columnSpan,
          top: table.rowIndex,
          bottom: table.rowIndex + table.rowSpan
        };
        if (cells) {
          cells.push(rectangle);
        } else {
          cellsByTable.set(tableKey, [rectangle]);
        }
      }
      const coordinate = [
        table.rowIndex,
        table.cellIndex,
        table.paragraphIndex
      ];
      const previous = lastCoordinateByTable.get(tableKey);
      if (previous && (coordinate[0] < previous[0] || coordinate[0] === previous[0] && coordinate[1] < previous[1] || coordinate[0] === previous[0] && coordinate[1] === previous[1] && coordinate[2] <= previous[2])) {
        return invalidInput(side, `blocks[${String(blockIndex)}].table`, "Blocks in one table must use row-major coordinates.", blockIndex);
      }
      lastCoordinateByTable.set(tableKey, coordinate);
    } else {
      activeOuterTableIndex = null;
    }
  }
  for (const cells of cellsByTable.values()) {
    const overlappingBlockIndex = overlappingTableCellBlockIndex(cells);
    if (overlappingBlockIndex !== null) {
      return invalidInput(side, `blocks[${String(overlappingBlockIndex)}].table`, "Physical table cells must not overlap.", overlappingBlockIndex);
    }
  }
  return null;
};
var withTextOffsets = (segments) => {
  const positioned = [];
  let baseOffset = 0;
  let revisedOffset = 0;
  for (const segment of segments) {
    const baseLength = segment.type === "ins" ? 0 : segment.text.length;
    const revisedLength = segment.type === "del" ? 0 : segment.text.length;
    positioned.push({
      ...segment,
      baseStart: baseOffset,
      baseEnd: baseOffset + baseLength,
      revisedStart: revisedOffset,
      revisedEnd: revisedOffset + revisedLength
    });
    baseOffset += baseLength;
    revisedOffset += revisedLength;
  }
  return positioned;
};
var paragraphSpacingEqual = (base, revised) => base?.spaceBefore === revised?.spaceBefore && base?.spaceAfter === revised?.spaceAfter && base?.lineSpacing === revised?.lineSpacing && base?.lineSpacingRule === revised?.lineSpacingRule && base?.beforeAutospacing === revised?.beforeAutospacing && base?.afterAutospacing === revised?.afterAutospacing;
var changedFolioContentParagraphFormatting = (base, revised) => {
  if (!isParagraphContentBlock(base) || !isParagraphContentBlock(revised)) {
    return null;
  }
  const patch = {};
  if ((base.styleId ?? null) !== (revised.styleId ?? null)) {
    patch.styleId = revised.styleId ?? null;
  }
  if (!sameFolioContentOutlineLevel(base.directOutlineLevel, revised.directOutlineLevel)) {
    patch.outlineLevel = revised.directOutlineLevel ?? null;
  }
  if (!sameFolioContentStatedNumbering(base.statedNumbering, revised.statedNumbering)) {
    patch.numbering = revised.statedNumbering;
  }
  if (base.directAlignment !== revised.directAlignment) {
    patch.alignment = revised.directAlignment ?? null;
  }
  if (!paragraphSpacingEqual(base.directSpacing, revised.directSpacing)) {
    patch.spacing = revised.directSpacing ?? null;
  }
  if (!paragraphIndentationEqual(base.directIndentation, revised.directIndentation)) {
    patch.indentation = revised.directIndentation ?? null;
  }
  return Object.keys(patch).length > 0 ? patch : null;
};
var changedBlockProperties = (base, revised) => {
  const changed = [];
  if (base.kind !== revised.kind)
    changed.push("kind");
  if (base.headingLevel !== revised.headingLevel)
    changed.push("headingLevel");
  if (base.displayLabel !== revised.displayLabel)
    changed.push("displayLabel");
  return changed;
};
var separatorBetween = (whole, head, tail) => {
  if (head.length === 0 || tail.length === 0 || whole.length < head.length + tail.length) {
    return null;
  }
  if (!whole.startsWith(head) || !whole.endsWith(tail)) {
    return null;
  }
  const separator = whole.slice(head.length, whole.length - tail.length);
  return separator.length === 0 || /^\s+$/u.test(separator) ? separator : null;
};
var splitPlan = ({
  baseBlock,
  head,
  tail
}) => {
  const separator = separatorBetween(baseBlock.text, head.text, tail.text);
  return separator !== null && contentBlocksShareContainer(head, tail) ? {
    type: "split",
    baseBlock,
    revisedBlocks: [head, tail],
    offset: head.text.length,
    separator
  } : null;
};
var mergePlan = ({
  revisedBlock,
  head,
  tail
}) => {
  const separator = separatorBetween(revisedBlock.text, head.text, tail.text);
  return separator !== null && contentBlocksShareContainer(head, tail) ? { type: "merge", baseBlocks: [head, tail], revisedBlock, separator } : null;
};
var paragraphMarkPlan = (step, next) => {
  if (step.type === "pair" && next.type === "revisedOnly") {
    return splitPlan({
      baseBlock: step.baseBlock,
      head: step.revisedBlock,
      tail: next.block
    });
  }
  if (step.type === "pair" && next.type === "baseOnly") {
    return mergePlan({
      revisedBlock: step.revisedBlock,
      head: step.baseBlock,
      tail: next.block
    });
  }
  if (step.type === "revisedOnly" && next.type === "pair") {
    return splitPlan({
      baseBlock: next.baseBlock,
      head: step.block,
      tail: next.revisedBlock
    });
  }
  if (step.type === "baseOnly" && next.type === "pair") {
    return mergePlan({
      revisedBlock: next.revisedBlock,
      head: step.block,
      tail: next.baseBlock
    });
  }
  return null;
};
var detectFolioContentParagraphMarkPlans = (steps) => {
  const plans = new Map;
  for (const [index, step] of steps.entries()) {
    const next = steps[index + 1];
    if (next === undefined || plans.has(index - 1))
      continue;
    const plan = paragraphMarkPlan(step, next);
    if (plan !== null) {
      plans.set(index, plan);
    }
  }
  return plans;
};
var tokenProfile = (text) => {
  if (text.length > MAX_MOVE_PROFILE_CODE_UNITS)
    return null;
  const occurrences = new Map;
  let count = 0;
  for (const match of text.matchAll(/\S+/gu)) {
    count++;
    if (count > MAX_MOVE_PROFILE_TOKENS)
      return null;
    const token = match[0];
    occurrences.set(token, (occurrences.get(token) ?? 0) + 1);
  }
  return count >= MOVE_MINIMUM_WORD_COUNT ? { count, occurrences } : null;
};
var tokenSimilarity = (base, revised, maximumLookups) => {
  const [smaller, larger] = base.occurrences.size <= revised.occurrences.size ? [base.occurrences, revised.occurrences] : [revised.occurrences, base.occurrences];
  if (smaller.size > maximumLookups) {
    return null;
  }
  let shared = 0;
  for (const [token, count] of smaller) {
    shared += Math.min(larger.get(token) ?? 0, count);
  }
  return {
    similarity: 2 * shared / (base.count + revised.count),
    lookups: smaller.size
  };
};
var detectFolioContentMoves = ({
  steps,
  consumedStepIndexes,
  workSession,
  idStability = (block) => block.idStability ?? "stable"
}) => {
  const stableBaseById = new Map;
  const exactCandidatesByBucket = new Map;
  const similarityCandidatesByBucket = new Map;
  let candidateOrder = 0;
  for (const [index, step] of steps.entries()) {
    if (consumedStepIndexes.has(index) || step.type !== "baseOnly")
      continue;
    if (idStability(step.block) === "stable") {
      stableBaseById.set(step.block.id, {
        block: step.block,
        moveScope: step.moveScope
      });
    }
    const profile = tokenProfile(step.block.text);
    if (!profile)
      continue;
    const candidate = {
      block: step.block,
      moveScope: step.moveScope,
      profile,
      order: candidateOrder++
    };
    let candidatesByText = exactCandidatesByBucket.get(step.moveScope.bucket);
    if (!candidatesByText) {
      candidatesByText = new Map;
      exactCandidatesByBucket.set(step.moveScope.bucket, candidatesByText);
    }
    const queue = candidatesByText.get(step.block.text);
    if (!queue) {
      candidatesByText.set(step.block.text, [candidate]);
    } else if (queue.length < MAX_MOVE_CANDIDATES_PER_TEXT) {
      queue.push(candidate);
    }
    let candidatesByGap = similarityCandidatesByBucket.get(step.moveScope.bucket);
    if (!candidatesByGap) {
      candidatesByGap = new Map;
      similarityCandidatesByBucket.set(step.moveScope.bucket, candidatesByGap);
    }
    let gapCandidates = candidatesByGap.get(step.moveScope.gap);
    if (!gapCandidates) {
      gapCandidates = new Map;
      candidatesByGap.set(step.moveScope.gap, gapCandidates);
    }
    gapCandidates.set(step.block.id, candidate);
  }
  const taken = new Set;
  const takenRevised = new Set;
  const moves = [];
  const removeSimilarityCandidate = (candidate) => {
    const candidatesByGap = similarityCandidatesByBucket.get(candidate.moveScope.bucket);
    const gapCandidates = candidatesByGap?.get(candidate.moveScope.gap);
    gapCandidates?.delete(candidate.block.id);
    if (gapCandidates?.size === 0) {
      candidatesByGap?.delete(candidate.moveScope.gap);
    }
    if (candidatesByGap?.size === 0) {
      similarityCandidatesByBucket.delete(candidate.moveScope.bucket);
    }
  };
  for (const [index, step] of steps.entries()) {
    if (consumedStepIndexes.has(index) || step.type !== "revisedOnly")
      continue;
    const candidate = idStability(step.block) === "stable" ? stableBaseById.get(step.block.id) : undefined;
    if (!candidate || taken.has(candidate.block.id))
      continue;
    taken.add(candidate.block.id);
    takenRevised.add(step.block.id);
    removeSimilarityCandidate(candidate);
    if (candidate.moveScope.bucket === step.moveScope.bucket) {
      moves.push({ baseBlock: candidate.block, revisedBlock: step.block });
    }
  }
  for (const [index, step] of steps.entries()) {
    if (consumedStepIndexes.has(index) || step.type !== "revisedOnly" || takenRevised.has(step.block.id)) {
      continue;
    }
    const exactQueue = exactCandidatesByBucket.get(step.moveScope.bucket)?.get(step.block.text);
    const exact = exactQueue?.find((candidate) => !taken.has(candidate.block.id) && candidate.moveScope.gap !== step.moveScope.gap);
    if (exact) {
      taken.add(exact.block.id);
      takenRevised.add(step.block.id);
      removeSimilarityCandidate(exact);
      moves.push({ baseBlock: exact.block, revisedBlock: step.block });
    }
  }
  for (const [index, step] of steps.entries()) {
    if (consumedStepIndexes.has(index) || step.type !== "revisedOnly" || takenRevised.has(step.block.id)) {
      continue;
    }
    const revisedProfile = tokenProfile(step.block.text);
    if (!revisedProfile)
      continue;
    let best = null;
    const candidatesByGap = similarityCandidatesByBucket.get(step.moveScope.bucket);
    candidateGroups:
      for (const [gap, candidates] of candidatesByGap ?? []) {
        if (gap === step.moveScope.gap)
          continue;
        for (const candidate of candidates.values()) {
          if (workSession.remainingMoveComparisons <= 0)
            break candidateGroups;
          workSession.remainingMoveComparisons--;
          const scored = tokenSimilarity(candidate.profile, revisedProfile, workSession.remainingMoveTokenLookups);
          if (!scored)
            continue;
          workSession.remainingMoveTokenLookups -= scored.lookups;
          const { similarity } = scored;
          if (similarity >= MOVE_SIMILARITY_THRESHOLD && (best === null || similarity > best.similarity || similarity === best.similarity && candidate.order < best.candidate.order)) {
            best = { candidate, similarity };
          }
        }
      }
    if (best) {
      taken.add(best.candidate.block.id);
      takenRevised.add(step.block.id);
      removeSimilarityCandidate(best.candidate);
      moves.push({ baseBlock: best.candidate.block, revisedBlock: step.block });
    }
  }
  return moves;
};
var structuralChangeForStep = (step, id) => {
  switch (step.type) {
    case "baseTable":
      return {
        id,
        type: "table-delete",
        tableIndex: step.location.tableIndex,
        baseBlockIds: step.blocks.map(({ id: blockId }) => blockId)
      };
    case "revisedTable":
      return {
        id,
        type: "table-insert",
        tableIndex: step.location.tableIndex,
        revisedBlockIds: step.blocks.map(({ id: blockId }) => blockId)
      };
    case "baseRow":
      return {
        id,
        type: "table-row-delete",
        tableIndex: step.location.tableIndex,
        rowIndex: step.location.rowIndex,
        baseBlockIds: step.blocks.map(({ id: blockId }) => blockId)
      };
    case "revisedRow":
      return {
        id,
        type: "table-row-insert",
        tableIndex: step.location.tableIndex,
        rowIndex: step.location.rowIndex,
        revisedBlockIds: step.blocks.map(({ id: blockId }) => blockId)
      };
    case "baseColumn":
      return {
        id,
        type: "table-column-delete",
        tableIndex: step.location.tableIndex,
        columnIndex: step.columnIndex,
        baseBlockIds: step.blocks.map(({ id: blockId }) => blockId)
      };
    case "revisedColumn":
      return {
        id,
        type: "table-column-insert",
        tableIndex: step.location.tableIndex,
        columnIndex: step.columnIndex,
        revisedBlockIds: step.blocks.map(({ id: blockId }) => blockId)
      };
    default:
      return null;
  }
};
var formattingChange = (base, revised, maxRanges) => {
  const paragraph = changedFolioContentParagraphFormatting(base, revised);
  const inlineComparison = base.text === revised.text ? inlineFormattingSegments({
    baseBlock: base,
    targetBlock: revised,
    maxSegments: maxRanges
  }) : { status: "compared", segments: [] };
  switch (inlineComparison.status) {
    case "compared": {
      const { segments: ranges } = inlineComparison;
      return {
        status: "compared",
        formatting: paragraph || ranges.length > 0 ? { ...paragraph && { paragraph }, ranges } : null
      };
    }
    case "budget-exceeded":
      return { status: "budget-exceeded" };
    case "unalignable":
      return {
        status: "unalignable",
        error: new FolioContentInlinePresentationProjectionError({
          message: "Inline formatting runs cannot be aligned to their block text.",
          side: inlineComparison.side,
          baseBlockId: base.id,
          revisedBlockId: revised.id
        })
      };
    default: {
      const unreachable = inlineComparison;
      return panic("Unhandled inline formatting comparison result", {
        result: unreachable
      });
    }
  }
};
var compareAlignedFolioContent = ({
  baseBlocks,
  revisedBlocks,
  steps,
  workSession,
  maxChanges,
  idStability
}) => {
  const paragraphPlans = detectFolioContentParagraphMarkPlans(steps);
  const consumed = new Set([...paragraphPlans.keys()].map((index) => index + 1));
  const moves = detectFolioContentMoves({
    steps,
    consumedStepIndexes: consumed,
    workSession,
    ...idStability && { idStability }
  });
  const moveByBaseId = new Map(moves.map((move, index) => [move.baseBlock.id, { ...move, moveId: index + 1 }]));
  const moveByRevisedId = new Map(moves.map((move, index) => [move.revisedBlock.id, { ...move, moveId: index + 1 }]));
  const { diffText } = workSession;
  const relations = [];
  const baseRelation = new Map;
  const revisedRelation = new Map;
  const structuralChanges = [];
  let nextRelationId = 0;
  let nextStructuralId = 0;
  let remainingFormattingRanges = maxChanges;
  let changeCount = 0;
  const addRelation = (event, relationBaseBlocks, relationRevisedBlocks) => {
    if (event.type !== "unchanged") {
      changeCount++;
      if (changeCount > maxChanges)
        return false;
    }
    const relation = {
      id: nextRelationId++,
      baseBlocks: relationBaseBlocks,
      revisedBlocks: relationRevisedBlocks,
      event
    };
    relations.push(relation);
    for (const block of relationBaseBlocks) {
      if (baseRelation.has(block.id)) {
        panic("Content alignment assigned one base block more than once", {
          blockId: block.id
        });
      }
      baseRelation.set(block.id, relation);
    }
    for (const block of relationRevisedBlocks) {
      if (revisedRelation.has(block.id)) {
        panic("Content alignment assigned one revised block more than once", {
          blockId: block.id
        });
      }
      revisedRelation.set(block.id, relation);
    }
    return true;
  };
  const changeLimitExceeded = () => Result.err(limitExceeded({
    input: "result",
    limit: "changes",
    maximum: maxChanges,
    actual: maxChanges + 1
  }));
  for (const [stepIndex, step] of steps.entries()) {
    if (consumed.has(stepIndex))
      continue;
    const paragraphPlan = paragraphPlans.get(stepIndex);
    if (paragraphPlan?.type === "split") {
      const event = {
        type: "split",
        baseBlocks: [paragraphPlan.baseBlock],
        revisedBlocks: paragraphPlan.revisedBlocks,
        offset: paragraphPlan.offset,
        separator: paragraphPlan.separator
      };
      if (!addRelation(event, event.baseBlocks, event.revisedBlocks)) {
        return changeLimitExceeded();
      }
      continue;
    }
    if (paragraphPlan?.type === "merge") {
      const event = {
        type: "merge",
        baseBlocks: paragraphPlan.baseBlocks,
        revisedBlocks: [paragraphPlan.revisedBlock],
        separator: paragraphPlan.separator
      };
      if (!addRelation(event, event.baseBlocks, event.revisedBlocks)) {
        return changeLimitExceeded();
      }
      continue;
    }
    if (step.type === "pair") {
      const base = step.baseBlock;
      const revised = step.revisedBlock;
      const properties = changedBlockProperties(base, revised);
      const formattingResult = formattingChange(base, revised, remainingFormattingRanges);
      let formatting;
      switch (formattingResult.status) {
        case "compared":
          formatting = formattingResult.formatting;
          break;
        case "budget-exceeded":
          return Result.err(limitExceeded({
            input: "result",
            limit: "changes",
            maximum: maxChanges,
            actual: maxChanges + 1
          }));
        case "unalignable":
          return Result.err(formattingResult.error);
        default: {
          const unreachable = formattingResult;
          return panic("Unhandled formatting comparison result", {
            result: unreachable
          });
        }
      }
      remainingFormattingRanges -= formatting?.ranges.length ?? 0;
      let event;
      if (base.text !== revised.text || properties.length > 0) {
        event = {
          type: "modified",
          baseBlocks: [base],
          revisedBlocks: [revised],
          segments: withTextOffsets(diffText(base.text, revised.text)),
          changedProperties: properties,
          ...formatting && { formatting }
        };
      } else if (formatting) {
        event = {
          type: "formatting",
          baseBlocks: [base],
          revisedBlocks: [revised],
          formatting
        };
      } else {
        event = {
          type: "unchanged",
          baseBlocks: [base],
          revisedBlocks: [revised]
        };
      }
      if (!addRelation(event, [base], [revised])) {
        return changeLimitExceeded();
      }
      continue;
    }
    if (step.type === "baseOnly") {
      const move = moveByBaseId.get(step.block.id);
      const event = move ? {
        type: "movedFrom",
        baseBlocks: [step.block],
        revisedBlocks: [],
        moveId: move.moveId
      } : { type: "deleted", baseBlocks: [step.block], revisedBlocks: [] };
      if (!addRelation(event, [step.block], [])) {
        return changeLimitExceeded();
      }
      continue;
    }
    if (step.type === "revisedOnly") {
      const move = moveByRevisedId.get(step.block.id);
      const moveFormattingResult = move ? formattingChange(move.baseBlock, step.block, remainingFormattingRanges) : { status: "compared", formatting: null };
      let moveFormatting;
      switch (moveFormattingResult.status) {
        case "compared":
          moveFormatting = moveFormattingResult.formatting;
          break;
        case "budget-exceeded":
          return Result.err(limitExceeded({
            input: "result",
            limit: "changes",
            maximum: maxChanges,
            actual: maxChanges + 1
          }));
        case "unalignable":
          return Result.err(moveFormattingResult.error);
        default: {
          const unreachable = moveFormattingResult;
          return panic("Unhandled formatting comparison result", {
            result: unreachable
          });
        }
      }
      remainingFormattingRanges -= moveFormatting?.ranges.length ?? 0;
      const moveProperties = move ? changedBlockProperties(move.baseBlock, step.block) : [];
      const event = move ? {
        type: "movedTo",
        baseBlocks: [],
        revisedBlocks: [step.block],
        moveId: move.moveId,
        baseBlockId: move.baseBlock.id,
        ...move.baseBlock.text !== step.block.text && {
          segments: withTextOffsets(diffText(move.baseBlock.text, step.block.text))
        },
        ...moveProperties.length > 0 && {
          changedProperties: moveProperties
        },
        ...moveFormatting && { formatting: moveFormatting }
      } : { type: "inserted", baseBlocks: [], revisedBlocks: [step.block] };
      if (!addRelation(event, [], [step.block])) {
        return changeLimitExceeded();
      }
      continue;
    }
    const structural = structuralChangeForStep(step, ++nextStructuralId);
    if (!structural)
      return panic("Unhandled content alignment step", { step });
    structuralChanges.push(structural);
    if ("baseBlockIds" in structural) {
      for (const block of step.blocks) {
        const event = {
          type: "deleted",
          baseBlocks: [block],
          revisedBlocks: [],
          structuralChangeId: structural.id
        };
        if (!addRelation(event, [block], [])) {
          return changeLimitExceeded();
        }
      }
    } else {
      for (const block of step.blocks) {
        const event = {
          type: "inserted",
          baseBlocks: [],
          revisedBlocks: [block],
          structuralChangeId: structural.id
        };
        if (!addRelation(event, [], [block])) {
          return changeLimitExceeded();
        }
      }
    }
  }
  const ordered = [];
  const emitted = new Set;
  let baseIndex = 0;
  let revisedIndex = 0;
  while (baseIndex < baseBlocks.length || revisedIndex < revisedBlocks.length) {
    const base = baseBlocks[baseIndex];
    const revised = revisedBlocks[revisedIndex];
    const fromBase = base ? baseRelation.get(base.id) : undefined;
    const fromRevised = revised ? revisedRelation.get(revised.id) : undefined;
    if (fromBase && emitted.has(fromBase.id)) {
      baseIndex++;
      continue;
    }
    if (fromRevised && emitted.has(fromRevised.id)) {
      revisedIndex++;
      continue;
    }
    let relation;
    if (fromBase && fromRevised && fromBase.id === fromRevised.id) {
      relation = fromBase;
    } else if (fromBase?.revisedBlocks.length === 0) {
      relation = fromBase;
    } else if (fromRevised?.baseBlocks.length === 0) {
      relation = fromRevised;
    }
    if (!relation) {
      return panic("Content alignment did not produce one monotone projection", {
        baseBlockId: base?.id,
        revisedBlockId: revised?.id
      });
    }
    emitted.add(relation.id);
    ordered.push(relation.event);
    baseIndex += relation.baseBlocks.length;
    revisedIndex += relation.revisedBlocks.length;
  }
  if (emitted.size !== relations.length) {
    return panic("Content alignment left relations outside the ordered projection");
  }
  return Result.ok({ events: ordered, structuralChanges });
};
var compareContent = (options) => {
  if (!isRecord(options)) {
    return Result.err(invalidInput("options", "options", "Comparison options must be an object."));
  }
  const { base, revised, granularity } = options;
  if (granularity !== undefined && !WORD_DIFF_GRANULARITIES.some((candidate) => candidate === granularity)) {
    return Result.err(invalidInput("options", "granularity", "Comparison granularity must be word or character."));
  }
  const baseError = validateSnapshot(base, "base");
  if (baseError)
    return Result.err(baseError);
  const revisedError = validateSnapshot(revised, "revised");
  if (revisedError)
    return Result.err(revisedError);
  const workSession = createContentComparisonWorkSession(granularity);
  const steps = alignFolioContentStructure({
    baseBlocks: base.blocks,
    revisedBlocks: revised.blocks,
    workSession: workSession.alignment
  });
  return compareAlignedFolioContent({
    baseBlocks: base.blocks,
    revisedBlocks: revised.blocks,
    steps,
    workSession,
    maxChanges: FOLIO_CONTENT_COMPARISON_LIMITS.changes
  });
};
export {
  FOLIO_CONTENT_COMPARISON_LIMITS,
  FolioContentComparisonLimitError,
  FolioContentInlinePresentationProjectionError,
  InvalidFolioContentComparisonError,
  changedFolioContentParagraphFormatting,
  compareAlignedFolioContent,
  compareContent,
  createContentComparisonWorkSession,
  detectFolioContentMoves,
  detectFolioContentParagraphMarkPlans,
  sameFolioContentOutlineLevel
};
