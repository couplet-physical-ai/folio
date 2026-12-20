// src/document-operations.ts
import { TaggedError } from "better-result";
import { sanitizeXmlCharacters, signaturePartyKey } from "@stll/docx-core";
import {
  isNumberingReference,
  NUMBER_FORMATS,
  paragraphNumberingReference
} from "@stll/docx-core/model";
import { compileMarkdownTableRows } from "./ai-edits/markdownInsertion.js";
import { TABLE_INSERTION_MODES } from "./ai-edits/tableInsertionModes.js";
import { LIST_KINDS } from "./docx/listNumberingInstances.js";
import { MAX_TABLE_COLUMNS } from "./docx/tableParser.js";
import { outlineLevelFromAttrValue } from "./prosemirror/outlineLevelAttr.js";
import { findUnexpectedKey, isPlainObject } from "./strict-options.js";
import {
  HIGHLIGHT_COLOR_VALUES,
  LINE_SPACING_RULE_VALUES,
  PARAGRAPH_ALIGNMENT_VALUES
} from "./types/documentEnumValues.js";
import { isNoteReferenceMarker } from "./utils/noteReferenceLabels.js";
var FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION = 1;
var FOLIO_PARAGRAPH_ALIGNMENT_VALUES = Object.freeze([...PARAGRAPH_ALIGNMENT_VALUES]);
var FOLIO_HIGHLIGHT_COLOR_VALUES = Object.freeze([...HIGHLIGHT_COLOR_VALUES]);
var FOLIO_LINE_SPACING_RULE_VALUES = Object.freeze([...LINE_SPACING_RULE_VALUES]);
var FOLIO_PAGE_BREAK_CLEAR_VALUES = Object.freeze([
  "none",
  "left",
  "right",
  "all"
]);
var FOLIO_DOCUMENT_OPERATION_TYPES = Object.freeze([
  "replaceInBlock",
  "replaceRange",
  "commentOnRange",
  "formatRange",
  "insertAfterBlock",
  "insertBeforeBlock",
  "replaceBlock",
  "deleteBlock",
  "splitBlock",
  "mergeBlockWithNext",
  "setBlockParagraphProperties",
  "insertTable",
  "deleteTable",
  "commentOnBlock",
  "insertSignatureTable",
  "insertTableRow",
  "deleteTableRow",
  "insertTableColumn",
  "deleteTableColumn",
  "mergeTableCells",
  "splitTableCell",
  "deleteNote"
]);
var FOLIO_DOCUMENT_OPERATION_MODES = Object.freeze([
  "direct",
  "tracked-changes",
  "suggested"
]);
var FOLIO_DOCUMENT_OPERATION_STORIES = Object.freeze(["main", "header", "footer", "footnote", "endnote"]);
var FOLIO_DOCUMENT_OPERATION_PRECONDITIONS = Object.freeze(["blockTextHash"]);
var FOLIO_DOCUMENT_OPERATION_BATCH_PRECONDITIONS = Object.freeze(["documentVersion"]);
var FOLIO_DOCUMENT_OPERATION_BATCH_MODES = Object.freeze(["best-effort", "atomic"]);
var parsedFolioDocumentOperationBatches = new WeakSet;
var DIRECT_AND_TRACKED_MODES = Object.freeze([
  "direct",
  "tracked-changes"
]);
var DIRECT_TRACKED_AND_SUGGESTED_MODES = FOLIO_DOCUMENT_OPERATION_MODES;
var FOLIO_DOCUMENT_OPERATION_MODES_BY_TYPE = Object.freeze({
  replaceInBlock: DIRECT_TRACKED_AND_SUGGESTED_MODES,
  replaceRange: DIRECT_TRACKED_AND_SUGGESTED_MODES,
  commentOnRange: DIRECT_AND_TRACKED_MODES,
  formatRange: DIRECT_TRACKED_AND_SUGGESTED_MODES,
  insertAfterBlock: DIRECT_TRACKED_AND_SUGGESTED_MODES,
  insertBeforeBlock: DIRECT_TRACKED_AND_SUGGESTED_MODES,
  replaceBlock: DIRECT_TRACKED_AND_SUGGESTED_MODES,
  deleteBlock: DIRECT_TRACKED_AND_SUGGESTED_MODES,
  splitBlock: DIRECT_AND_TRACKED_MODES,
  mergeBlockWithNext: DIRECT_AND_TRACKED_MODES,
  setBlockParagraphProperties: DIRECT_AND_TRACKED_MODES,
  insertTable: TABLE_INSERTION_MODES.insertTable,
  deleteTable: DIRECT_AND_TRACKED_MODES,
  commentOnBlock: DIRECT_AND_TRACKED_MODES,
  insertSignatureTable: TABLE_INSERTION_MODES.insertSignatureTable,
  insertTableRow: DIRECT_TRACKED_AND_SUGGESTED_MODES,
  deleteTableRow: DIRECT_TRACKED_AND_SUGGESTED_MODES,
  insertTableColumn: DIRECT_TRACKED_AND_SUGGESTED_MODES,
  deleteTableColumn: DIRECT_TRACKED_AND_SUGGESTED_MODES,
  mergeTableCells: DIRECT_AND_TRACKED_MODES,
  splitTableCell: DIRECT_AND_TRACKED_MODES,
  deleteNote: DIRECT_AND_TRACKED_MODES
});
var DOCUMENT_OPERATION_CAPABILITIES = Object.freeze({
  version: FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
  operationTypes: FOLIO_DOCUMENT_OPERATION_TYPES,
  modes: FOLIO_DOCUMENT_OPERATION_MODES,
  modesByOperationType: FOLIO_DOCUMENT_OPERATION_MODES_BY_TYPE,
  batchModes: FOLIO_DOCUMENT_OPERATION_BATCH_MODES,
  dryRun: true,
  preconditions: FOLIO_DOCUMENT_OPERATION_PRECONDITIONS,
  batchPreconditions: FOLIO_DOCUMENT_OPERATION_BATCH_PRECONDITIONS,
  stories: FOLIO_DOCUMENT_OPERATION_STORIES
});
var getFolioDocumentOperationCapabilities = () => DOCUMENT_OPERATION_CAPABILITIES;
var includesDocumentOperationMode = (supportedModes, mode) => supportedModes.includes(mode);
var isFolioDocumentOperationModeSupported = (operationType, mode) => {
  if (!Object.hasOwn(FOLIO_DOCUMENT_OPERATION_MODES_BY_TYPE, operationType)) {
    return false;
  }
  const supportedModes = FOLIO_DOCUMENT_OPERATION_MODES_BY_TYPE[operationType];
  return includesDocumentOperationMode(supportedModes, mode);
};
var isSupportedFolioDocumentOperationVersion = (value) => value === FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION;
var UnsupportedFolioDocumentOperationVersionErrorBase = TaggedError("UnsupportedFolioDocumentOperationVersionError");

class UnsupportedFolioDocumentOperationVersionError extends UnsupportedFolioDocumentOperationVersionErrorBase {
}
var InvalidFolioDocumentOperationBatchErrorBase = TaggedError("InvalidFolioDocumentOperationBatchError");

class InvalidFolioDocumentOperationBatchError extends InvalidFolioDocumentOperationBatchErrorBase {
}
var assertSupportedFolioDocumentOperationVersion = (value) => {
  if (isSupportedFolioDocumentOperationVersion(value)) {
    return value;
  }
  throw new UnsupportedFolioDocumentOperationVersionError({
    message: "Unsupported document operation contract version.",
    receivedVersion: value
  });
};
var FOLIO_EXISTING_REVISION_POLICIES = ["allow", "refuse-cross-author"];
var isParsedFolioDocumentOperationBatch = (value) => typeof value === "object" && value !== null && parsedFolioDocumentOperationBatches.has(value);
var freezeParsedValue = (value) => {
  if (Array.isArray(value)) {
    for (const entry of value) {
      freezeParsedValue(entry);
    }
    Object.freeze(value);
    return;
  }
  if (!isPlainObject(value)) {
    return;
  }
  for (const entry of Object.values(value)) {
    freezeParsedValue(entry);
  }
  Object.freeze(value);
};
var invalidBatch = (path, reason) => {
  throw new InvalidFolioDocumentOperationBatchError({
    message: `Invalid document operation batch at ${path}: ${reason}.`,
    path,
    reason
  });
};
var assertAllowedKeys = (value, path, allowedKeys) => {
  const unexpected = findUnexpectedKey(value, allowedKeys);
  if (unexpected !== undefined) {
    invalidBatch(`${path}.${unexpected}`, "unexpected property");
  }
};
var readString = (value, key, path) => {
  const candidate = value[key];
  if (typeof candidate === "string") {
    return sanitizeXmlCharacters(candidate);
  }
  return invalidBatch(`${path}.${key}`, "expected a string");
};
var readOptionalString = (value, key, path) => {
  const candidate = value[key];
  if (candidate === undefined) {
    return;
  }
  if (typeof candidate === "string") {
    return sanitizeXmlCharacters(candidate);
  }
  return invalidBatch(`${path}.${key}`, "expected a string when provided");
};
var readOptionalBoolean = (value, key, path) => {
  const candidate = value[key];
  if (candidate === undefined) {
    return;
  }
  if (typeof candidate === "boolean") {
    return candidate;
  }
  return invalidBatch(`${path}.${key}`, "expected a boolean when provided");
};
var readClearableBoolean = (value, key, path) => {
  const candidate = value[key];
  if (candidate === undefined || candidate === null) {
    return candidate;
  }
  if (typeof candidate === "boolean") {
    return candidate;
  }
  return invalidBatch(`${path}.${key}`, "expected a boolean or null when provided");
};
var readClearableNonEmptyString = (value, key, path) => {
  const candidate = value[key];
  if (candidate === undefined || candidate === null) {
    return candidate;
  }
  if (typeof candidate === "string" && candidate.trim().length > 0) {
    return candidate.trim();
  }
  return invalidBatch(`${path}.${key}`, "expected a non-empty string or null when provided");
};
var readClearableFontSize = (value, key, path) => {
  const candidate = value[key];
  if (candidate === undefined || candidate === null) {
    return candidate;
  }
  if (typeof candidate === "number" && candidate > 0 && Number.isInteger(candidate * 2)) {
    return candidate;
  }
  return invalidBatch(`${path}.${key}`, "expected a positive half-point value or null");
};
var readClearableRgbColor = (value, key, path) => {
  const candidate = value[key];
  if (candidate === undefined || candidate === null) {
    return candidate;
  }
  if (typeof candidate === "string" && /^#?[0-9a-fA-F]{6}$/u.test(candidate)) {
    return candidate.replace(/^#/u, "").toUpperCase();
  }
  return invalidBatch(`${path}.${key}`, "expected a six-digit RGB color or null");
};
var readOptionalStringArray = (value, key, path) => {
  const candidate = value[key];
  if (candidate === undefined) {
    return;
  }
  if (!Array.isArray(candidate)) {
    return invalidBatch(`${path}.${key}`, "expected an array when provided");
  }
  return candidate.map((item, index) => {
    if (typeof item === "string") {
      return sanitizeXmlCharacters(item);
    }
    return invalidBatch(`${path}.${key}[${index}]`, "expected a string");
  });
};
var readNonNegativeInteger = (value, key, path) => {
  const candidate = value[key];
  if (typeof candidate === "number" && Number.isSafeInteger(candidate) && candidate >= 0) {
    return candidate;
  }
  return invalidBatch(`${path}.${key}`, "expected a non-negative safe integer");
};
var readClearableParagraphAlignment = ({
  value,
  key,
  path
}) => {
  const candidate = value[key];
  if (candidate === undefined || candidate === null) {
    return candidate;
  }
  for (const alignment of FOLIO_PARAGRAPH_ALIGNMENT_VALUES) {
    if (candidate === alignment) {
      return alignment;
    }
  }
  return invalidBatch(`${path}.${key}`, `expected one of ${FOLIO_PARAGRAPH_ALIGNMENT_VALUES.join(", ")} or null when provided`);
};
var PARAGRAPH_SPACING_KEYS = [
  "spaceBefore",
  "spaceAfter",
  "lineSpacing",
  "lineSpacingRule",
  "beforeAutospacing",
  "afterAutospacing"
];
var isLineSpacingRule = (value) => FOLIO_LINE_SPACING_RULE_VALUES.some((rule) => value === rule);
var readClearableParagraphSpacing = ({
  value,
  key,
  path
}) => {
  const candidate = value[key];
  if (candidate === undefined || candidate === null) {
    return candidate;
  }
  const spacingPath = `${path}.${key}`;
  if (!isPlainObject(candidate)) {
    return invalidBatch(spacingPath, "expected an object or null when provided");
  }
  assertAllowedKeys(candidate, spacingPath, PARAGRAPH_SPACING_KEYS);
  if (Object.keys(candidate).length === 0) {
    return invalidBatch(spacingPath, "expected at least one spacing property");
  }
  const spacing = {};
  for (const unsignedKey of ["spaceBefore", "spaceAfter"]) {
    if (candidate[unsignedKey] !== undefined) {
      spacing[unsignedKey] = readNonNegativeInteger(candidate, unsignedKey, spacingPath);
    }
  }
  const lineSpacing = candidate["lineSpacing"];
  if (lineSpacing !== undefined) {
    if (typeof lineSpacing !== "number" || !Number.isSafeInteger(lineSpacing)) {
      return invalidBatch(`${spacingPath}.lineSpacing`, "expected a safe signed integer when provided");
    }
    spacing.lineSpacing = lineSpacing;
  }
  const lineSpacingRule = candidate["lineSpacingRule"];
  if (lineSpacingRule !== undefined) {
    if (!isLineSpacingRule(lineSpacingRule)) {
      return invalidBatch(`${spacingPath}.lineSpacingRule`, `expected one of ${FOLIO_LINE_SPACING_RULE_VALUES.join(", ")} when provided`);
    }
    spacing.lineSpacingRule = lineSpacingRule;
  }
  for (const booleanKey of ["beforeAutospacing", "afterAutospacing"]) {
    const booleanValue = candidate[booleanKey];
    if (booleanValue === undefined) {
      continue;
    }
    if (typeof booleanValue !== "boolean") {
      return invalidBatch(`${spacingPath}.${booleanKey}`, "expected a boolean when provided");
    }
    spacing[booleanKey] = booleanValue;
  }
  return spacing;
};
var PARAGRAPH_INDENTATION_KEYS = [
  "indentLeft",
  "indentRight",
  "indentFirstLine",
  "hangingIndent"
];
var readClearableParagraphIndentation = ({
  value,
  key,
  path
}) => {
  const candidate = value[key];
  if (candidate === undefined || candidate === null) {
    return candidate;
  }
  const indentationPath = `${path}.${key}`;
  if (!isPlainObject(candidate)) {
    return invalidBatch(indentationPath, "expected an object or null when provided");
  }
  assertAllowedKeys(candidate, indentationPath, PARAGRAPH_INDENTATION_KEYS);
  if (Object.keys(candidate).length === 0) {
    return invalidBatch(indentationPath, "expected at least one indentation property");
  }
  const indentation = {};
  for (const numberKey of [
    "indentLeft",
    "indentRight",
    "indentFirstLine"
  ]) {
    const number = candidate[numberKey];
    if (number === undefined) {
      continue;
    }
    if (typeof number !== "number" || !Number.isSafeInteger(number)) {
      return invalidBatch(`${indentationPath}.${numberKey}`, "expected a safe integer when provided");
    }
    indentation[numberKey] = number;
  }
  const hangingIndent = candidate["hangingIndent"];
  if (hangingIndent !== undefined) {
    if (typeof hangingIndent !== "boolean") {
      return invalidBatch(`${indentationPath}.hangingIndent`, "expected a boolean when provided");
    }
    indentation.hangingIndent = hangingIndent;
  }
  return indentation;
};
var MAX_NEW_LIST_LEVEL = 8;
var LIST_KIND_SET = new Set(LIST_KINDS);
var isListKind = (value) => LIST_KIND_SET.has(value);
var FOLIO_LIST_NUMBER_FORMAT_VALUES = Object.freeze(NUMBER_FORMATS.filter((format) => format !== "custom"));
var readNewListReference = (candidate, numberingPath) => {
  assertAllowedKeys(candidate, numberingPath, [
    "kind",
    "format",
    "level",
    "numFmt",
    "lvlText",
    "start"
  ]);
  const format = candidate["format"];
  if (typeof format !== "string" || !isListKind(format)) {
    return invalidBatch(`${numberingPath}.format`, `expected one of ${LIST_KINDS.join(", ")}`);
  }
  const level = candidate["level"] === undefined ? undefined : readNonNegativeInteger(candidate, "level", numberingPath);
  if (level !== undefined && level > MAX_NEW_LIST_LEVEL) {
    return invalidBatch(`${numberingPath}.level`, `expected at most ${MAX_NEW_LIST_LEVEL}`);
  }
  const requestedNumFmt = candidate["numFmt"];
  const numFmt = FOLIO_LIST_NUMBER_FORMAT_VALUES.find((value) => value === requestedNumFmt);
  if (requestedNumFmt !== undefined && numFmt === undefined) {
    return invalidBatch(`${numberingPath}.numFmt`, "expected a supported OOXML numbering format");
  }
  const lvlText = readOptionalString(candidate, "lvlText", numberingPath);
  const start = candidate["start"] === undefined ? undefined : readNonNegativeInteger(candidate, "start", numberingPath);
  return {
    kind: "newList",
    format,
    ...level === undefined ? {} : { level },
    ...numFmt === undefined ? {} : { numFmt },
    ...lvlText === undefined ? {} : { lvlText },
    ...start === undefined ? {} : { start }
  };
};
var readClearableNumbering = ({
  value,
  key,
  path
}) => {
  const candidate = value[key];
  if (candidate === undefined)
    return;
  const numberingPath = `${path}.${key}`;
  if (!isPlainObject(candidate))
    return invalidBatch(numberingPath, "expected a numbering object");
  const kind = candidate["kind"];
  if (kind === "none" || kind === "inherit") {
    assertAllowedKeys(candidate, numberingPath, ["kind"]);
    return { kind };
  }
  if (kind === "levelOnly") {
    assertAllowedKeys(candidate, numberingPath, ["kind", "ilvl"]);
    const ilvl = readNonNegativeInteger(candidate, "ilvl", numberingPath);
    if (ilvl > MAX_NEW_LIST_LEVEL) {
      return invalidBatch(`${numberingPath}.ilvl`, `expected at most ${MAX_NEW_LIST_LEVEL}`);
    }
    return { kind, ilvl };
  }
  if (kind === "reference") {
    assertAllowedKeys(candidate, numberingPath, ["kind", "numId", "ilvl"]);
    const numId = readNonNegativeInteger(candidate, "numId", numberingPath);
    if (!isNumberingReference(numId)) {
      return invalidBatch(`${numberingPath}.numId`, "expected a positive integer");
    }
    if (candidate["ilvl"] === undefined)
      return paragraphNumberingReference({ numId });
    const ilvl = readNonNegativeInteger(candidate, "ilvl", numberingPath);
    if (ilvl > MAX_NEW_LIST_LEVEL) {
      return invalidBatch(`${numberingPath}.ilvl`, `expected at most ${MAX_NEW_LIST_LEVEL}`);
    }
    return paragraphNumberingReference({ numId, ilvl });
  }
  if (kind === "newList") {
    return readNewListReference(candidate, numberingPath);
  }
  return invalidBatch(`${numberingPath}.kind`, 'expected "none", "inherit", "levelOnly", "reference", or "newList"');
};
var readTableRows = (value, path) => {
  const rows = value["rows"];
  const rowsPath = `${path}.rows`;
  if (!Array.isArray(rows) || rows.length === 0) {
    return invalidBatch(rowsPath, "expected a non-empty array");
  }
  const parsed = rows.map((row, index) => {
    if (!Array.isArray(row) || row.length === 0) {
      return invalidBatch(`${rowsPath}[${String(index)}]`, "expected a non-empty array");
    }
    return row.map((cell, cellIndex) => {
      if (typeof cell !== "string") {
        return invalidBatch(`${rowsPath}[${String(index)}][${String(cellIndex)}]`, "expected a string");
      }
      return cell;
    });
  });
  const width = parsed[0]?.length ?? 0;
  if (parsed.some((row) => row.length !== width)) {
    return invalidBatch(rowsPath, "expected every row to hold the same number of cells");
  }
  return parsed;
};
var readClearableOutlineLevel = (value, path) => {
  const candidate = value["outlineLevel"];
  if (candidate === undefined || candidate === null)
    return candidate;
  if (!isPlainObject(candidate)) {
    return invalidBatch(`${path}.outlineLevel`, "expected an outline level");
  }
  assertAllowedKeys(candidate, `${path}.outlineLevel`, ["kind", "level"]);
  const outlineLevel = outlineLevelFromAttrValue(candidate);
  if (outlineLevel === null) {
    return invalidBatch(`${path}.outlineLevel`, "expected a valid outline level");
  }
  return outlineLevel;
};
var readParagraphProperties = ({
  value,
  key,
  path
}) => {
  const candidate = value[key];
  const propertiesPath = `${path}.${key}`;
  if (!isPlainObject(candidate)) {
    return invalidBatch(propertiesPath, "expected an object");
  }
  assertAllowedKeys(candidate, propertiesPath, [
    "styleId",
    "outlineLevel",
    "numbering",
    "alignment",
    "spacing",
    "indentation"
  ]);
  const rawStyleId = candidate["styleId"];
  const styleId = rawStyleId === null ? null : readOptionalString(candidate, "styleId", propertiesPath);
  const outlineLevel = readClearableOutlineLevel(candidate, propertiesPath);
  const numbering = readClearableNumbering({
    value: candidate,
    key: "numbering",
    path: propertiesPath
  });
  const alignment = readClearableParagraphAlignment({
    value: candidate,
    key: "alignment",
    path: propertiesPath
  });
  const spacing = readClearableParagraphSpacing({
    value: candidate,
    key: "spacing",
    path: propertiesPath
  });
  const indentation = readClearableParagraphIndentation({
    value: candidate,
    key: "indentation",
    path: propertiesPath
  });
  if (styleId === undefined && outlineLevel === undefined && numbering === undefined && alignment === undefined && spacing === undefined && indentation === undefined) {
    return invalidBatch(propertiesPath, "expected at least one property to set");
  }
  return {
    ...styleId !== undefined && { styleId },
    ...outlineLevel !== undefined && { outlineLevel },
    ...numbering !== undefined && { numbering },
    ...alignment !== undefined && { alignment },
    ...spacing !== undefined && { spacing },
    ...indentation !== undefined && { indentation }
  };
};
var readTextRange = (value, path) => {
  const candidate = value["range"];
  const rangePath = `${path}.range`;
  if (!isPlainObject(candidate)) {
    return invalidBatch(rangePath, "expected an object");
  }
  assertAllowedKeys(candidate, rangePath, [
    "type",
    "story",
    "blockId",
    "startOffset",
    "endOffset",
    "selectedTextHash"
  ]);
  if (candidate["type"] !== "textRange") {
    return invalidBatch(`${rangePath}.type`, 'expected "textRange"');
  }
  if (candidate["story"] !== "main") {
    return invalidBatch(`${rangePath}.story`, 'expected "main"');
  }
  const blockId = readString(candidate, "blockId", rangePath);
  if (blockId.length === 0) {
    return invalidBatch(`${rangePath}.blockId`, "expected a non-empty string");
  }
  const startOffset = readNonNegativeInteger(candidate, "startOffset", rangePath);
  const endOffset = readNonNegativeInteger(candidate, "endOffset", rangePath);
  if (endOffset <= startOffset) {
    return invalidBatch(`${rangePath}.endOffset`, "expected a value greater than startOffset");
  }
  const selectedTextHash = readString(candidate, "selectedTextHash", rangePath);
  if (!/^h[0-9a-z]+$/.test(selectedTextHash)) {
    return invalidBatch(`${rangePath}.selectedTextHash`, "expected a normalized text hash");
  }
  return {
    type: "textRange",
    story: "main",
    blockId,
    startOffset,
    endOffset,
    selectedTextHash
  };
};
var readInlineFormatting = (value, path) => {
  const candidate = value["formatting"];
  const formattingPath = `${path}.formatting`;
  if (!isPlainObject(candidate)) {
    return invalidBatch(formattingPath, "expected an object");
  }
  assertAllowedKeys(candidate, formattingPath, [
    "bold",
    "italic",
    "underline",
    "strike",
    "fontFamily",
    "fontSizePt",
    "color",
    "highlight"
  ]);
  const bold = readClearableBoolean(candidate, "bold", formattingPath);
  const italic = readClearableBoolean(candidate, "italic", formattingPath);
  const underline = readClearableBoolean(candidate, "underline", formattingPath);
  const strike = readClearableBoolean(candidate, "strike", formattingPath);
  const fontFamily = readClearableNonEmptyString(candidate, "fontFamily", formattingPath);
  const fontSizePt = readClearableFontSize(candidate, "fontSizePt", formattingPath);
  const color = readClearableRgbColor(candidate, "color", formattingPath);
  const requestedHighlight = candidate["highlight"];
  const highlight = requestedHighlight == null ? requestedHighlight : FOLIO_HIGHLIGHT_COLOR_VALUES.find((namedColor) => namedColor === requestedHighlight);
  if (requestedHighlight !== undefined && highlight === undefined) {
    return invalidBatch(`${formattingPath}.highlight`, "expected a named OOXML highlight color or null");
  }
  if (bold === undefined && italic === undefined && underline === undefined && strike === undefined && fontFamily === undefined && fontSizePt === undefined && color === undefined && highlight === undefined) {
    return invalidBatch(formattingPath, "expected at least one formatting property");
  }
  return {
    ...bold !== undefined && { bold },
    ...italic !== undefined && { italic },
    ...underline !== undefined && { underline },
    ...strike !== undefined && { strike },
    ...fontFamily !== undefined && { fontFamily },
    ...fontSizePt !== undefined && { fontSizePt },
    ...color !== undefined && { color },
    ...highlight !== undefined && { highlight }
  };
};
var readOptionalComment = (value, path) => {
  const candidate = value["comment"];
  if (candidate === undefined) {
    return;
  }
  if (isPlainObject(candidate)) {
    assertAllowedKeys(candidate, `${path}.comment`, ["text"]);
    return { text: readString(candidate, "text", `${path}.comment`) };
  }
  return invalidBatch(`${path}.comment`, "expected an object when provided");
};
var readOptionalPrecondition = (value, path) => {
  const candidate = value["precondition"];
  if (candidate === undefined) {
    return;
  }
  if (!isPlainObject(candidate)) {
    return invalidBatch(`${path}.precondition`, "expected an object when provided");
  }
  const preconditionPath = `${path}.precondition`;
  assertAllowedKeys(candidate, preconditionPath, ["blockTextHash"]);
  const blockTextHash = readString(candidate, "blockTextHash", preconditionPath);
  if (!/^h[0-9a-z]+$/.test(blockTextHash)) {
    return invalidBatch(`${preconditionPath}.blockTextHash`, "expected a normalized block text hash");
  }
  return { blockTextHash };
};
var isReviewSeverity = (value) => value === "low" || value === "medium" || value === "high";
var readReviewMeta = (value, path) => {
  const severity = value["severity"];
  if (severity !== undefined && !isReviewSeverity(severity)) {
    return invalidBatch(`${path}.severity`, 'expected "low", "medium", or "high" when provided');
  }
  const area = readOptionalString(value, "area", path);
  return {
    ...severity !== undefined && { severity },
    ...area !== undefined && { area }
  };
};
var COMMON_OPERATION_KEY_DECISIONS = {
  id: true,
  type: true,
  blockId: true,
  severity: true,
  area: true,
  precondition: true,
  suggestionId: true
};
var RANGE_OPERATION_KEY_DECISIONS = {
  id: true,
  type: true,
  range: true,
  severity: true,
  area: true,
  precondition: true
};
var OPERATION_KEY_DECISIONS = {
  replaceInBlock: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    find: true,
    replace: true,
    comment: true
  },
  replaceRange: {
    ...RANGE_OPERATION_KEY_DECISIONS,
    suggestionId: true,
    replace: true,
    comment: true
  },
  commentOnRange: {
    ...RANGE_OPERATION_KEY_DECISIONS,
    suggestionId: false,
    comment: true
  },
  formatRange: {
    ...RANGE_OPERATION_KEY_DECISIONS,
    suggestionId: true,
    formatting: true
  },
  insertAfterBlock: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    text: true,
    textFormat: true,
    inheritFormatting: true,
    alignment: true,
    spacing: true,
    indentation: true,
    lineBreakMode: true,
    formattingScope: true,
    tablePlacement: true,
    numbering: true,
    moveId: true,
    pageBreakBefore: true,
    hardPageBreak: true,
    styleId: true,
    outlineLevel: true,
    comment: true
  },
  insertBeforeBlock: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    text: true,
    textFormat: true,
    inheritFormatting: true,
    alignment: true,
    spacing: true,
    indentation: true,
    lineBreakMode: true,
    formattingScope: true,
    tablePlacement: true,
    numbering: true,
    moveId: true,
    pageBreakBefore: true,
    hardPageBreak: true,
    styleId: true,
    outlineLevel: true,
    comment: true
  },
  replaceBlock: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    text: true,
    preserveFormatting: true,
    styleId: true,
    comment: true
  },
  deleteBlock: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    moveId: true,
    comment: true
  },
  splitBlock: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    offset: true,
    separator: true,
    firstParagraphProperties: true,
    secondParagraphProperties: true
  },
  mergeBlockWithNext: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    separator: true,
    mergedParagraphProperties: true
  },
  setBlockParagraphProperties: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    properties: true
  },
  insertTable: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    position: true,
    rows: true,
    text: true,
    textFormat: true
  },
  deleteTable: COMMON_OPERATION_KEY_DECISIONS,
  commentOnBlock: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    quote: true,
    comment: true
  },
  insertSignatureTable: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    position: true,
    parties: true,
    comment: true
  },
  insertTableRow: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    position: true,
    cellTexts: true
  },
  deleteTableRow: COMMON_OPERATION_KEY_DECISIONS,
  insertTableColumn: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    position: true,
    columnCount: true,
    cellTexts: true
  },
  deleteTableColumn: COMMON_OPERATION_KEY_DECISIONS,
  mergeTableCells: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    endBlockId: true,
    rowCount: true
  },
  splitTableCell: COMMON_OPERATION_KEY_DECISIONS,
  deleteNote: {
    ...COMMON_OPERATION_KEY_DECISIONS,
    marker: true
  }
};
var acceptedKeys = (decisions) => Object.keys(decisions).filter((key) => decisions[key] === true);
var FOLIO_DOCUMENT_OPERATION_KEYS_BY_TYPE = Object.freeze({
  replaceInBlock: acceptedKeys(OPERATION_KEY_DECISIONS.replaceInBlock),
  replaceRange: acceptedKeys(OPERATION_KEY_DECISIONS.replaceRange),
  commentOnRange: acceptedKeys(OPERATION_KEY_DECISIONS.commentOnRange),
  formatRange: acceptedKeys(OPERATION_KEY_DECISIONS.formatRange),
  insertAfterBlock: acceptedKeys(OPERATION_KEY_DECISIONS.insertAfterBlock),
  insertBeforeBlock: acceptedKeys(OPERATION_KEY_DECISIONS.insertBeforeBlock),
  replaceBlock: acceptedKeys(OPERATION_KEY_DECISIONS.replaceBlock),
  deleteBlock: acceptedKeys(OPERATION_KEY_DECISIONS.deleteBlock),
  splitBlock: acceptedKeys(OPERATION_KEY_DECISIONS.splitBlock),
  mergeBlockWithNext: acceptedKeys(OPERATION_KEY_DECISIONS.mergeBlockWithNext),
  setBlockParagraphProperties: acceptedKeys(OPERATION_KEY_DECISIONS.setBlockParagraphProperties),
  insertTable: acceptedKeys(OPERATION_KEY_DECISIONS.insertTable),
  deleteTable: acceptedKeys(OPERATION_KEY_DECISIONS.deleteTable),
  commentOnBlock: acceptedKeys(OPERATION_KEY_DECISIONS.commentOnBlock),
  insertSignatureTable: acceptedKeys(OPERATION_KEY_DECISIONS.insertSignatureTable),
  insertTableRow: acceptedKeys(OPERATION_KEY_DECISIONS.insertTableRow),
  deleteTableRow: acceptedKeys(OPERATION_KEY_DECISIONS.deleteTableRow),
  insertTableColumn: acceptedKeys(OPERATION_KEY_DECISIONS.insertTableColumn),
  deleteTableColumn: acceptedKeys(OPERATION_KEY_DECISIONS.deleteTableColumn),
  mergeTableCells: acceptedKeys(OPERATION_KEY_DECISIONS.mergeTableCells),
  splitTableCell: acceptedKeys(OPERATION_KEY_DECISIONS.splitTableCell),
  deleteNote: acceptedKeys(OPERATION_KEY_DECISIONS.deleteNote)
});
var isFolioDocumentOperationType = (value) => Object.hasOwn(FOLIO_DOCUMENT_OPERATION_KEYS_BY_TYPE, value);
var parseSignatureParties = (value, path) => {
  const parties = value["parties"];
  if (!Array.isArray(parties)) {
    return invalidBatch(`${path}.parties`, "expected an array");
  }
  const firstIndexByKey = new Map;
  return parties.map((party, index) => {
    const partyPath = `${path}.parties[${index}]`;
    if (!isPlainObject(party)) {
      return invalidBatch(partyPath, "expected an object");
    }
    assertAllowedKeys(party, partyPath, ["name", "signatories"]);
    const name = readString(party, "name", partyPath);
    const key = signaturePartyKey(name);
    const firstIndex = firstIndexByKey.get(key);
    if (firstIndex !== undefined) {
      return invalidBatch(`${partyPath}.name`, `repeats the party at parties[${firstIndex}]; list every signatory of one party in its signatories`);
    }
    firstIndexByKey.set(key, index);
    const signatories = party["signatories"];
    if (!Array.isArray(signatories)) {
      return invalidBatch(`${partyPath}.signatories`, "expected an array");
    }
    return {
      name,
      signatories: signatories.map((signatory, signatoryIndex) => {
        const signatoryPath = `${partyPath}.signatories[${signatoryIndex}]`;
        if (!isPlainObject(signatory)) {
          return invalidBatch(signatoryPath, "expected an object");
        }
        assertAllowedKeys(signatory, signatoryPath, ["name", "title"]);
        const signatoryName = readOptionalString(signatory, "name", signatoryPath);
        const title = readOptionalString(signatory, "title", signatoryPath);
        const parsed = {};
        if (signatoryName !== undefined) {
          parsed.name = signatoryName;
        }
        if (title !== undefined) {
          parsed.title = title;
        }
        return parsed;
      })
    };
  });
};
var readOptionalHardPageBreak = (value, path) => {
  const candidate = value["hardPageBreak"];
  if (candidate === undefined) {
    return;
  }
  if (!isPlainObject(candidate)) {
    return invalidBatch(`${path}.hardPageBreak`, "expected an object when provided");
  }
  const hardPageBreakPath = `${path}.hardPageBreak`;
  assertAllowedKeys(candidate, hardPageBreakPath, ["clear"]);
  const clear = candidate["clear"];
  if (clear === undefined) {
    return {};
  }
  const validatedClear = FOLIO_PAGE_BREAK_CLEAR_VALUES.find((supported) => supported === clear);
  if (validatedClear === undefined) {
    return invalidBatch(`${hardPageBreakPath}.clear`, "expected a supported break clear value");
  }
  return { clear: validatedClear };
};
var parseDocumentOperation = (value, index) => {
  const path = `$.operations[${index}]`;
  if (!isPlainObject(value)) {
    return invalidBatch(path, "expected an object");
  }
  const id = readString(value, "id", path);
  const type = readString(value, "type", path);
  if (!isFolioDocumentOperationType(type)) {
    return invalidBatch(`${path}.type`, `unsupported operation type "${type}"`);
  }
  assertAllowedKeys(value, path, FOLIO_DOCUMENT_OPERATION_KEYS_BY_TYPE[type]);
  const reviewMeta = readReviewMeta(value, path);
  const precondition = readOptionalPrecondition(value, path);
  const suggestionId = readOptionalString(value, "suggestionId", path);
  const comment = readOptionalComment(value, path);
  const operationMeta = {
    ...reviewMeta,
    ...precondition !== undefined && { precondition },
    ...suggestionId !== undefined && { suggestionId }
  };
  if (type === "replaceRange") {
    return {
      ...operationMeta,
      id,
      type,
      range: readTextRange(value, path),
      replace: readString(value, "replace", path),
      ...comment !== undefined && { comment }
    };
  }
  if (type === "commentOnRange") {
    if (comment === undefined) {
      return invalidBatch(`${path}.comment`, "expected an object");
    }
    return {
      ...operationMeta,
      id,
      type,
      range: readTextRange(value, path),
      comment
    };
  }
  if (type === "formatRange") {
    return {
      ...operationMeta,
      id,
      type,
      range: readTextRange(value, path),
      formatting: readInlineFormatting(value, path)
    };
  }
  const blockId = readString(value, "blockId", path);
  if (type === "insertTable") {
    const position = value["position"];
    if (position !== undefined && position !== "after" && position !== "before") {
      return invalidBatch(`${path}.position`, 'expected "after" or "before" when provided');
    }
    const textFormat = value["textFormat"];
    let rows;
    if (textFormat === "markdown") {
      if (value["rows"] !== undefined)
        return invalidBatch(`${path}.rows`, "cannot combine with a Markdown table");
      const text = readString(value, "text", path);
      if (value["text"] !== text)
        return invalidBatch(`${path}.text`, "Markdown contains invalid XML characters");
      const compiled = compileMarkdownTableRows(text);
      if (compiled.isErr())
        return invalidBatch(`${path}.text`, compiled.error);
      rows = compiled.value;
    } else {
      if (textFormat !== undefined)
        return invalidBatch(`${path}.textFormat`, 'expected "markdown" when provided');
      if (value["text"] !== undefined)
        return invalidBatch(`${path}.text`, 'requires textFormat: "markdown"');
      rows = readTableRows(value, path);
    }
    return {
      ...operationMeta,
      id,
      type,
      blockId,
      ...position !== undefined && { position },
      rows
    };
  }
  if (type === "deleteTable") {
    return { ...operationMeta, id, type, blockId };
  }
  if (type === "deleteNote") {
    const marker = readString(value, "marker", path);
    if (!isNoteReferenceMarker(marker)) {
      return invalidBatch(`${path}.marker`, "expected a note reference marker such as [^1] or [^e1]");
    }
    return { ...operationMeta, id, type, blockId, marker };
  }
  if (type === "setBlockParagraphProperties") {
    return {
      ...operationMeta,
      id,
      type,
      blockId,
      properties: readParagraphProperties({ value, key: "properties", path })
    };
  }
  if (type === "splitBlock" || type === "mergeBlockWithNext") {
    const separator = readOptionalString(value, "separator", path);
    if (type === "mergeBlockWithNext") {
      const mergedParagraphProperties = value["mergedParagraphProperties"] === undefined ? undefined : readParagraphProperties({
        value,
        key: "mergedParagraphProperties",
        path
      });
      return {
        ...operationMeta,
        id,
        type,
        blockId,
        ...separator !== undefined && { separator },
        ...mergedParagraphProperties !== undefined && {
          mergedParagraphProperties
        }
      };
    }
    const firstParagraphProperties = value["firstParagraphProperties"] === undefined ? undefined : readParagraphProperties({
      value,
      key: "firstParagraphProperties",
      path
    });
    const secondParagraphProperties = value["secondParagraphProperties"] === undefined ? undefined : readParagraphProperties({
      value,
      key: "secondParagraphProperties",
      path
    });
    return {
      ...operationMeta,
      id,
      type,
      blockId,
      offset: readNonNegativeInteger(value, "offset", path),
      ...separator !== undefined && { separator },
      ...firstParagraphProperties !== undefined && {
        firstParagraphProperties
      },
      ...secondParagraphProperties !== undefined && {
        secondParagraphProperties
      }
    };
  }
  if (type === "replaceInBlock") {
    return {
      ...operationMeta,
      id,
      type,
      blockId,
      find: readString(value, "find", path),
      replace: readString(value, "replace", path),
      ...comment !== undefined && { comment }
    };
  }
  if (type === "insertAfterBlock" || type === "insertBeforeBlock") {
    const inheritFormatting = readOptionalBoolean(value, "inheritFormatting", path);
    const pageBreakBefore = readOptionalBoolean(value, "pageBreakBefore", path);
    const hardPageBreak = readOptionalHardPageBreak(value, path);
    const styleId = value["styleId"] === null ? null : readOptionalString(value, "styleId", path);
    const outlineLevel = readClearableOutlineLevel(value, path);
    const moveId = readOptionalString(value, "moveId", path);
    const numbering = readClearableNumbering({ value, key: "numbering", path });
    const alignment = readClearableParagraphAlignment({
      value,
      key: "alignment",
      path
    });
    const spacing = readClearableParagraphSpacing({
      value,
      key: "spacing",
      path
    });
    const indentation = readClearableParagraphIndentation({
      value,
      key: "indentation",
      path
    });
    const lineBreakMode = value["lineBreakMode"];
    if (lineBreakMode !== undefined && lineBreakMode !== "paragraph" && lineBreakMode !== "inline") {
      return invalidBatch(`${path}.lineBreakMode`, 'expected "paragraph" or "inline" when provided');
    }
    const formattingScope = value["formattingScope"];
    if (formattingScope !== undefined && formattingScope !== "firstParagraph" && formattingScope !== "allParagraphs") {
      return invalidBatch(`${path}.formattingScope`, 'expected "firstParagraph" or "allParagraphs" when provided');
    }
    const tablePlacement = value["tablePlacement"];
    if (tablePlacement !== undefined && tablePlacement !== "inCell" && tablePlacement !== "besideTable") {
      return invalidBatch(`${path}.tablePlacement`, 'expected "inCell" or "besideTable" when provided');
    }
    const text = readString(value, "text", path);
    const textFormat = value["textFormat"];
    if (textFormat !== undefined && textFormat !== "markdown")
      return invalidBatch(`${path}.textFormat`, 'expected "markdown" when provided');
    if (textFormat === "markdown") {
      if (value["text"] !== text)
        return invalidBatch(`${path}.text`, "Markdown contains invalid XML characters");
      for (const key of [
        "inheritFormatting",
        "alignment",
        "spacing",
        "indentation",
        "lineBreakMode",
        "formattingScope",
        "numbering",
        "moveId",
        "pageBreakBefore",
        "hardPageBreak",
        "styleId",
        "outlineLevel",
        "comment"
      ]) {
        if (value[key] !== undefined)
          return invalidBatch(`${path}.${key}`, "cannot combine with Markdown insertion");
      }
    }
    if (hardPageBreak !== undefined && text.length > 0) {
      return invalidBatch(`${path}.text`, 'omit hardPageBreak to insert text, or set text to "" to insert a hard page break');
    }
    if (hardPageBreak !== undefined && pageBreakBefore !== undefined) {
      return invalidBatch(`${path}.pageBreakBefore`, "cannot combine hardPageBreak with pageBreakBefore");
    }
    if (hardPageBreak !== undefined && lineBreakMode !== undefined) {
      return invalidBatch(`${path}.lineBreakMode`, "cannot combine hardPageBreak with lineBreakMode");
    }
    return {
      ...operationMeta,
      id,
      type,
      blockId,
      text,
      ...textFormat !== undefined && { textFormat },
      ...inheritFormatting !== undefined && { inheritFormatting },
      ...alignment !== undefined && { alignment },
      ...spacing !== undefined && { spacing },
      ...indentation !== undefined && { indentation },
      ...lineBreakMode !== undefined && { lineBreakMode },
      ...formattingScope !== undefined && { formattingScope },
      ...tablePlacement !== undefined && { tablePlacement },
      ...numbering !== undefined && { numbering },
      ...moveId !== undefined && { moveId },
      ...pageBreakBefore !== undefined && { pageBreakBefore },
      ...hardPageBreak !== undefined && { hardPageBreak },
      ...styleId !== undefined && { styleId },
      ...outlineLevel !== undefined && { outlineLevel },
      ...comment !== undefined && { comment }
    };
  }
  if (type === "replaceBlock") {
    const preserveFormatting = readOptionalBoolean(value, "preserveFormatting", path);
    const styleId = value["styleId"] === null ? null : readOptionalString(value, "styleId", path);
    return {
      ...operationMeta,
      id,
      type,
      blockId,
      text: readString(value, "text", path),
      ...preserveFormatting !== undefined && { preserveFormatting },
      ...styleId !== undefined && { styleId },
      ...comment !== undefined && { comment }
    };
  }
  if (type === "deleteBlock") {
    const moveId = readOptionalString(value, "moveId", path);
    return {
      ...operationMeta,
      id,
      type,
      blockId,
      ...moveId !== undefined && { moveId },
      ...comment !== undefined && { comment }
    };
  }
  if (type === "commentOnBlock") {
    if (comment === undefined) {
      return invalidBatch(`${path}.comment`, "expected an object");
    }
    const quote = readOptionalString(value, "quote", path);
    return {
      ...operationMeta,
      id,
      type,
      blockId,
      ...quote !== undefined && { quote },
      comment
    };
  }
  if (type === "insertSignatureTable") {
    const position = value["position"];
    if (position !== undefined && position !== "after" && position !== "before") {
      return invalidBatch(`${path}.position`, 'expected "after" or "before" when provided');
    }
    return {
      ...operationMeta,
      id,
      type,
      blockId,
      ...position !== undefined && { position },
      parties: parseSignatureParties(value, path),
      ...comment !== undefined && { comment }
    };
  }
  if (type === "insertTableRow") {
    const position = value["position"];
    if (position !== undefined && position !== "after" && position !== "before") {
      return invalidBatch(`${path}.position`, 'expected "after" or "before" when provided');
    }
    const cellTexts = readOptionalStringArray(value, "cellTexts", path);
    return {
      ...operationMeta,
      id,
      type,
      blockId,
      ...position !== undefined && { position },
      ...cellTexts !== undefined && { cellTexts }
    };
  }
  if (type === "deleteTableRow") {
    return { ...operationMeta, id, type, blockId };
  }
  if (type === "insertTableColumn") {
    const position = value["position"];
    if (position !== undefined && position !== "after" && position !== "before") {
      return invalidBatch(`${path}.position`, 'expected "after" or "before" when provided');
    }
    const columnCount = value["columnCount"] === undefined ? undefined : readNonNegativeInteger(value, "columnCount", path);
    if (columnCount !== undefined && (columnCount < 1 || columnCount > MAX_TABLE_COLUMNS)) {
      return invalidBatch(`${path}.columnCount`, `expected an integer from 1 to ${MAX_TABLE_COLUMNS}`);
    }
    const cellTexts = readOptionalStringArray(value, "cellTexts", path);
    return {
      ...operationMeta,
      id,
      type,
      blockId,
      ...position !== undefined && { position },
      ...columnCount !== undefined && { columnCount },
      ...cellTexts !== undefined && { cellTexts }
    };
  }
  if (type === "deleteTableColumn") {
    return { ...operationMeta, id, type, blockId };
  }
  if (type === "mergeTableCells") {
    const endBlockId = readOptionalString(value, "endBlockId", path);
    const rawRowCount = value["rowCount"];
    if (endBlockId === undefined === (rawRowCount === undefined)) {
      return invalidBatch(path, "expected exactly one of endBlockId or rowCount");
    }
    if (endBlockId !== undefined) {
      if (endBlockId.length === 0) {
        return invalidBatch(`${path}.endBlockId`, "expected a non-empty string");
      }
      return { ...operationMeta, id, type, blockId, endBlockId };
    }
    const rowCount = readNonNegativeInteger(value, "rowCount", path);
    if (rowCount < 2) {
      return invalidBatch(`${path}.rowCount`, "expected an integer greater than or equal to 2");
    }
    return { ...operationMeta, id, type, blockId, rowCount };
  }
  return { ...operationMeta, id, type, blockId };
};
var readOptionalBatchPrecondition = (value) => {
  const candidate = value["precondition"];
  if (candidate === undefined) {
    return;
  }
  if (!isPlainObject(candidate)) {
    return invalidBatch("$.precondition", "expected an object when provided");
  }
  assertAllowedKeys(candidate, "$.precondition", FOLIO_DOCUMENT_OPERATION_BATCH_PRECONDITIONS);
  const documentVersion = readString(candidate, "documentVersion", "$.precondition");
  if (documentVersion.length === 0) {
    return invalidBatch("$.precondition.documentVersion", "expected a non-empty string");
  }
  return { documentVersion };
};
var parseFolioDocumentOperationBatch = (value) => {
  if (isParsedFolioDocumentOperationBatch(value)) {
    return value;
  }
  if (!isPlainObject(value)) {
    return invalidBatch("$", "expected an object");
  }
  assertAllowedKeys(value, "$", [
    "version",
    "operations",
    "mode",
    "atomic",
    "dryRun",
    "precondition",
    "existingRevisions"
  ]);
  const version = assertSupportedFolioDocumentOperationVersion(value["version"]);
  const operations = value["operations"];
  if (!Array.isArray(operations)) {
    return invalidBatch("$.operations", "expected an array");
  }
  const mode = value["mode"];
  if (mode !== undefined && mode !== "direct" && mode !== "tracked-changes" && mode !== "suggested") {
    return invalidBatch("$.mode", 'expected "direct", "tracked-changes", or "suggested" when provided');
  }
  const atomic = readOptionalBoolean(value, "atomic", "$");
  const dryRun = readOptionalBoolean(value, "dryRun", "$");
  const precondition = readOptionalBatchPrecondition(value);
  const requestedPolicy = value["existingRevisions"];
  const existingRevisions = FOLIO_EXISTING_REVISION_POLICIES.find((policy) => policy === requestedPolicy);
  if (requestedPolicy !== undefined && existingRevisions === undefined) {
    return invalidBatch("$.existingRevisions", 'expected "allow" or "refuse-cross-author" when provided');
  }
  const parsedOperations = operations.map(parseDocumentOperation);
  const operationIds = new Set;
  for (const [index, operation] of parsedOperations.entries()) {
    if (operationIds.has(operation.id)) {
      return invalidBatch(`$.operations[${index}].id`, "expected a unique operation id");
    }
    operationIds.add(operation.id);
  }
  const parsedBatch = {
    version,
    operations: parsedOperations,
    ...mode !== undefined && { mode },
    ...atomic !== undefined && { atomic },
    ...dryRun !== undefined && { dryRun },
    ...precondition !== undefined && { precondition },
    ...existingRevisions !== undefined && { existingRevisions }
  };
  freezeParsedValue(parsedBatch);
  parsedFolioDocumentOperationBatches.add(parsedBatch);
  return parsedBatch;
};
var recoveryByReason = {
  missingBlock: "refreshDocument",
  changedBlock: "refreshDocument",
  ambiguousFind: "narrowMatch",
  missingFind: "refreshDocument",
  unsupportedBlock: "changeTarget",
  unsupportedMode: "changeMode",
  atomicBatchRejected: "inspectBatch",
  preconditionFailed: "refreshDocument",
  staleRange: "refreshDocument",
  emptyOperation: "removeOperation",
  pendingParagraphPropertyChange: "resolveTrackedChange",
  pendingRunPropertyChange: "resolveTrackedChange",
  noopOperation: "removeOperation",
  documentVersionMismatch: "refreshDocument",
  documentNotEditable: "retryLater",
  payloadDoesNotFit: "changeTarget",
  overlappingOperation: "refreshDocument",
  splitsCharacter: "changeTarget",
  protectedReference: "narrowMatch",
  missingStyle: "refreshDocument",
  missingNumbering: "refreshDocument",
  invalidResult: "refreshDocument",
  pendingDeletion: "resolveTrackedChange",
  pendingParagraphMarkDeletion: "resolveTrackedChange",
  pendingParagraphMarkInsertion: "resolveTrackedChange",
  pendingTableInsertion: "resolveTrackedChange",
  pendingTableChange: "resolveTrackedChange",
  existingRevisionConflict: "resolveTrackedChange",
  contentControlLock: "changeTarget"
};
var getFolioDocumentOperationIssues = (operations, skipped) => {
  const indexById = new Map;
  operations.forEach(({ id }, index) => {
    indexById.set(id, index);
  });
  return skipped.map(({ id, reason, message, canonicalRefusal }) => {
    const operationIndex = indexById.get(id) ?? -1;
    return {
      operationId: id,
      operationIndex,
      path: `$.operations[${operationIndex}]`,
      code: reason,
      retryable: reason !== "emptyOperation" && reason !== "noopOperation" && reason !== "pendingParagraphPropertyChange" && reason !== "pendingRunPropertyChange" && reason !== "pendingDeletion" && reason !== "pendingParagraphMarkDeletion" && reason !== "pendingParagraphMarkInsertion" && reason !== "pendingTableInsertion" && reason !== "pendingTableChange" && reason !== "existingRevisionConflict" && reason !== "contentControlLock" && reason !== "payloadDoesNotFit" && reason !== "protectedReference" && reason !== "invalidResult",
      recovery: recoveryByReason[reason],
      ...canonicalRefusal === undefined ? {} : { canonicalRefusal },
      ...message !== undefined && { message }
    };
  });
};
var getPrimaryAffectedTarget = (operation, story) => {
  switch (operation.type) {
    case "replaceInBlock":
    case "replaceBlock":
      return {
        type: "block",
        story,
        blockId: operation.blockId,
        effect: "updated"
      };
    case "replaceRange":
      return {
        type: "block",
        story,
        blockId: operation.range.blockId,
        effect: "updated"
      };
    case "commentOnRange":
      return {
        type: "textRange",
        range: operation.range,
        effect: "commented",
        ...story !== "main" && { story }
      };
    case "formatRange":
      return {
        type: "textRange",
        range: operation.range,
        effect: "formatted",
        ...story !== "main" && { story }
      };
    case "insertAfterBlock":
    case "insertBeforeBlock":
      return {
        type: "insertion",
        story,
        anchorBlockId: operation.blockId,
        position: operation.type === "insertBeforeBlock" ? "before" : "after",
        content: "block"
      };
    case "deleteBlock":
      return {
        type: "block",
        story,
        blockId: operation.blockId,
        effect: "deleted"
      };
    case "setBlockParagraphProperties":
    case "splitBlock":
    case "mergeBlockWithNext":
      return {
        type: "block",
        story,
        blockId: operation.blockId,
        effect: "updated"
      };
    case "commentOnBlock":
      return {
        type: "block",
        story,
        blockId: operation.blockId,
        effect: "commented"
      };
    case "insertSignatureTable":
      return {
        type: "insertion",
        story,
        anchorBlockId: operation.blockId,
        position: operation.position ?? "after",
        content: "signatureTable"
      };
    case "insertTable":
      return {
        type: "insertion",
        story,
        anchorBlockId: operation.blockId,
        position: operation.position ?? "after",
        content: "table"
      };
    case "deleteTable":
      return {
        type: "block",
        story,
        blockId: operation.blockId,
        effect: "deleted"
      };
    case "insertTableRow":
      return {
        type: "insertion",
        story,
        anchorBlockId: operation.blockId,
        position: operation.position ?? "after",
        content: "tableRow"
      };
    case "deleteTableRow":
      return {
        type: "tableRow",
        story,
        anchorBlockId: operation.blockId,
        effect: "deleted"
      };
    case "insertTableColumn":
      return {
        type: "insertion",
        story,
        anchorBlockId: operation.blockId,
        position: operation.position ?? "after",
        content: "tableColumn"
      };
    case "deleteTableColumn":
      return {
        type: "tableColumn",
        story,
        anchorBlockId: operation.blockId,
        effect: "deleted"
      };
    case "mergeTableCells":
      return operation.rowCount !== undefined ? {
        type: "tableCells",
        story,
        anchorBlockId: operation.blockId,
        rowCount: operation.rowCount,
        effect: "merged"
      } : {
        type: "tableCells",
        story,
        anchorBlockId: operation.blockId,
        endAnchorBlockId: operation.endBlockId,
        effect: "merged"
      };
    case "splitTableCell":
      return {
        type: "tableCell",
        story,
        anchorBlockId: operation.blockId,
        effect: "split"
      };
    case "deleteNote":
      return {
        type: "block",
        story,
        blockId: operation.blockId,
        effect: "updated"
      };
  }
};
var getFolioDocumentOperationReceipts = (operations, applied) => getFolioDocumentOperationReceiptsForStory({
  operations,
  applied,
  story: "main"
});
var getFolioDocumentOperationReceiptsForStory = ({
  operations,
  applied,
  story
}) => {
  const appliedById = new Map;
  applied.forEach((operation) => {
    appliedById.set(operation.id, operation);
  });
  const receipts = [];
  operations.forEach((operation, operationIndex) => {
    const appliedOperation = appliedById.get(operation.id);
    if (!appliedOperation) {
      return;
    }
    const { paragraphIdentity } = appliedOperation;
    const affected = [];
    if (paragraphIdentity === undefined)
      affected.push(getPrimaryAffectedTarget(operation, story));
    else {
      switch (paragraphIdentity.type) {
        case "joined":
          affected.push({
            type: "block",
            story,
            blockId: paragraphIdentity.blockId,
            effect: "updated"
          }, {
            type: "block",
            story,
            blockId: paragraphIdentity.retiredBlockId,
            effect: "deleted"
          });
          break;
        case "retained":
          affected.push({
            type: "block",
            story,
            blockId: paragraphIdentity.blockId,
            effect: "updated"
          });
          break;
        default: {
          const unreachable = paragraphIdentity;
          return unreachable;
        }
      }
    }
    if (appliedOperation.commentId !== undefined) {
      affected.push({ type: "comment", commentId: appliedOperation.commentId });
    }
    const { retiredCommentIds } = appliedOperation;
    receipts.push({
      operationId: operation.id,
      operationIndex,
      affected,
      ...retiredCommentIds !== undefined && { retiredCommentIds }
    });
  });
  return receipts;
};
var withDistinctSuggestionIds = (batch, pending) => {
  if (batch.mode !== "suggested" || pending.size === 0)
    return batch;
  const taken = new Set(pending);
  for (const operation of batch.operations) {
    if ("suggestionId" in operation && operation.suggestionId !== undefined)
      taken.add(operation.suggestionId);
  }
  const renamed = new Map;
  for (const operation of batch.operations) {
    if (operation.type === "commentOnRange" || "suggestionId" in operation && operation.suggestionId !== undefined || !pending.has(operation.id))
      continue;
    let ordinal = 2;
    while (taken.has(`${operation.id}#${String(ordinal)}`))
      ordinal += 1;
    const suggestionId = `${operation.id}#${String(ordinal)}`;
    taken.add(suggestionId);
    renamed.set(operation.id, suggestionId);
  }
  if (renamed.size === 0)
    return batch;
  return {
    ...batch,
    operations: batch.operations.map((operation) => {
      if (operation.type === "commentOnRange")
        return operation;
      const grouped = "suggestionId" in operation && operation.suggestionId !== undefined ? renamed.get(operation.suggestionId) : renamed.get(operation.id);
      return grouped === undefined ? operation : { ...operation, suggestionId: grouped };
    })
  };
};
export {
  FOLIO_DOCUMENT_OPERATION_BATCH_MODES,
  FOLIO_DOCUMENT_OPERATION_BATCH_PRECONDITIONS,
  FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
  FOLIO_DOCUMENT_OPERATION_KEYS_BY_TYPE,
  FOLIO_DOCUMENT_OPERATION_MODES,
  FOLIO_DOCUMENT_OPERATION_MODES_BY_TYPE,
  FOLIO_DOCUMENT_OPERATION_PRECONDITIONS,
  FOLIO_DOCUMENT_OPERATION_STORIES,
  FOLIO_DOCUMENT_OPERATION_TYPES,
  FOLIO_EXISTING_REVISION_POLICIES,
  FOLIO_HIGHLIGHT_COLOR_VALUES,
  FOLIO_LINE_SPACING_RULE_VALUES,
  FOLIO_LIST_NUMBER_FORMAT_VALUES,
  FOLIO_PAGE_BREAK_CLEAR_VALUES,
  FOLIO_PARAGRAPH_ALIGNMENT_VALUES,
  InvalidFolioDocumentOperationBatchError,
  UnsupportedFolioDocumentOperationVersionError,
  assertSupportedFolioDocumentOperationVersion,
  getFolioDocumentOperationCapabilities,
  getFolioDocumentOperationIssues,
  getFolioDocumentOperationReceipts,
  getFolioDocumentOperationReceiptsForStory,
  isFolioDocumentOperationModeSupported,
  isSupportedFolioDocumentOperationVersion,
  parseFolioDocumentOperationBatch,
  withDistinctSuggestionIds
};
