// src/docx/server/extractDocxText.ts
import { escapeTableCell } from "../../markdown/escape.js";
import { parseRelationships, RELATIONSHIP_TYPES } from "../relsParser.js";
import {
  findAllDeep,
  findDeep,
  getAttribute,
  getAttributeByNamespaceUri,
  getLocalName,
  getNamespaceUri,
  getTextContent,
  parseOnOffValue,
  parseXml
} from "../xmlParser.js";
import {
  DocxArchiveError,
  loadDocxArchive
} from "./boundedArchive.js";
var DOCUMENT_RELS_PATH = "word/_rels/document.xml.rels";
var ARCHIVE_LIMIT_REASON = "total-too-large";
var WORDPROCESSINGML_NAMESPACES = new Set([
  "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
  "http://purl.oclc.org/ooxml/wordprocessingml/main"
]);
var childElements = (element) => element.elements?.filter((child) => child.type === "element") ?? [];
var wordElementName = (element) => WORDPROCESSINGML_NAMESPACES.has(getNamespaceUri(element) ?? "") ? getLocalName(element.name) : null;
var findWordChild = (parent, localName) => {
  if (!parent) {
    return null;
  }
  return childElements(parent).find((child) => wordElementName(child) === localName) ?? null;
};
var getWordAttribute = (element, localName) => getAttributeByNamespaceUri(element, WORDPROCESSINGML_NAMESPACES, localName);
var collectText = (element) => {
  let text = "";
  const walk = (node) => {
    const localName = wordElementName(node);
    if (localName === "t") {
      text += getTextContent(node);
      return;
    }
    if (localName === "br") {
      text += `
`;
      return;
    }
    if (localName === "tab") {
      text += "\t";
      return;
    }
    if (localName === "del" || localName === "delText" || localName === "moveFrom") {
      return;
    }
    for (const child of childElements(node)) {
      walk(child);
    }
  };
  walk(element);
  return text;
};
var countAcceptedTextChars = (element) => {
  let chars = 0;
  const walk = (node) => {
    const localName = wordElementName(node);
    if (localName === "t") {
      chars += getTextContent(node).length;
      return;
    }
    if (localName === "del" || localName === "delText" || localName === "moveFrom") {
      return;
    }
    for (const child of childElements(node)) {
      walk(child);
    }
  };
  walk(element);
  return chars;
};
var readParagraphProperties = (paragraph) => {
  const properties = findWordChild(paragraph, "pPr");
  if (!properties) {
    return {};
  }
  const result = {};
  const style = findWordChild(properties, "pStyle");
  const styleValue = getWordAttribute(style, "val");
  if (styleValue !== null) {
    result.style = styleValue;
  }
  const justification = findWordChild(properties, "jc");
  const alignment = getWordAttribute(justification, "val");
  if (alignment === "left" || alignment === "center" || alignment === "right" || alignment === "both") {
    result.alignment = alignment;
  }
  return result;
};
var readRunMetrics = (paragraph) => {
  const metrics = [];
  for (const run of childElements(paragraph)) {
    if (wordElementName(run) !== "r") {
      continue;
    }
    const properties = findWordChild(run, "rPr");
    const boldProperty = findWordChild(properties, "b");
    const boldValue = getWordAttribute(boldProperty, "val");
    const bold = boldProperty !== null && (parseOnOffValue(boldValue) ?? true);
    const sizeProperty = findWordChild(properties, "sz");
    const sizeValue = getWordAttribute(sizeProperty, "val");
    const parsedSize = sizeValue === null ? Number.NaN : Number.parseInt(sizeValue, 10);
    const fontSize = Number.isFinite(parsedSize) && parsedSize > 0 ? parsedSize : undefined;
    const chars = countAcceptedTextChars(run);
    if (chars === 0) {
      continue;
    }
    const entry = { bold, chars };
    if (fontSize !== undefined) {
      entry.fontSize = fontSize;
    }
    metrics.push(entry);
  }
  return metrics;
};
var readParagraph = (paragraph) => {
  const entry = {
    text: collectText(paragraph)
  };
  const { style, alignment } = readParagraphProperties(paragraph);
  if (style !== undefined) {
    entry.style = style;
  }
  if (alignment !== undefined) {
    entry.alignment = alignment;
  }
  const runs = readRunMetrics(paragraph);
  if (runs.length === 0) {
    return entry;
  }
  const totalChars = runs.reduce((sum, run) => sum + run.chars, 0);
  const boldChars = runs.reduce((sum, run) => sum + (run.bold ? run.chars : 0), 0);
  if (boldChars > totalChars / 2) {
    entry.bold = true;
  }
  const firstFontSize = runs.find((run) => run.fontSize !== undefined)?.fontSize;
  if (firstFontSize !== undefined) {
    entry.fontSize = firstFontSize;
  }
  return entry;
};
var TABLE_DELIMITER_CELL = "---";
var NESTED_TABLE_CELL_SEPARATOR = " / ";
var MAX_TABLE_COLUMNS = 256;
var MAX_NESTED_TABLE_DEPTH = 8;
var MAX_TABLE_ROWS = 8192;
var MAX_TABLE_CHARACTERS = 8 * 1024 * 1024;
var createTableExtractionBudget = () => ({
  remainingSourceCharacters: MAX_TABLE_CHARACTERS,
  remainingRenderedCharacters: MAX_TABLE_CHARACTERS
});
var chargeTableCharacters = ({
  budget,
  characters,
  kind
}) => {
  const remaining = kind === "source" ? budget.remainingSourceCharacters : budget.remainingRenderedCharacters;
  if (characters > remaining) {
    throw new DocxArchiveError({
      message: `Extracted DOCX table ${kind} text exceeded the ${MAX_TABLE_CHARACTERS}-character limit`,
      reason: ARCHIVE_LIMIT_REASON
    });
  }
  if (kind === "source") {
    budget.remainingSourceCharacters -= characters;
    return;
  }
  budget.remainingRenderedCharacters -= characters;
};
var MAX_EXTRACTED_CHARS = 8000000;
var collectTableParts = ({
  parent,
  localName,
  limit
}) => {
  const parts = [];
  const walk = (node) => {
    for (const child of childElements(node)) {
      const childName = wordElementName(child);
      if (childName === localName) {
        if (parts.length >= limit) {
          throw new DocxArchiveError({
            message: `Extracted DOCX table exceeded the ${limit}-${localName} limit`,
            reason: ARCHIVE_LIMIT_REASON
          });
        }
        parts.push(child);
        continue;
      }
      if (childName === "tbl" || childName === "p") {
        continue;
      }
      walk(child);
    }
  };
  walk(parent);
  return parts;
};
var readCellSourceParagraphs = (cell, depth) => {
  const paragraphs = [];
  const walk = (node) => {
    for (const child of childElements(node)) {
      const childName = wordElementName(child);
      if (childName === "p") {
        const paragraph = readParagraph(child);
        if (paragraph.text.length > 0) {
          paragraphs.push(paragraph);
        }
        continue;
      }
      if (childName === "tbl") {
        if (depth >= MAX_NESTED_TABLE_DEPTH) {
          continue;
        }
        for (const row of collectTableParts({
          parent: child,
          localName: "tr",
          limit: MAX_TABLE_ROWS
        })) {
          for (const nestedCell of collectTableParts({
            parent: row,
            localName: "tc",
            limit: MAX_TABLE_COLUMNS
          })) {
            for (const paragraph of readCellSourceParagraphs(nestedCell, depth + 1)) {
              paragraphs.push(paragraph);
            }
          }
        }
        continue;
      }
      walk(child);
    }
  };
  walk(cell);
  return paragraphs;
};
var readCellRenderedLines = (cell, { depth, budget }) => {
  const lines = [];
  const walk = (node) => {
    for (const child of childElements(node)) {
      const childName = wordElementName(child);
      if (childName === "p") {
        const text = collectText(child);
        chargeTableCharacters({
          budget,
          characters: text.length,
          kind: "source"
        });
        if (text.length > 0) {
          lines.push(text);
        }
        continue;
      }
      if (childName === "tbl") {
        if (depth < MAX_NESTED_TABLE_DEPTH) {
          for (const line of flattenNestedTable(child, {
            depth: depth + 1,
            budget
          })) {
            lines.push(line);
          }
        }
        continue;
      }
      walk(child);
    }
  };
  walk(cell);
  return lines;
};
var flattenNestedTable = (table, { depth, budget }) => {
  const lines = [];
  for (const row of collectTableParts({
    parent: table,
    localName: "tr",
    limit: MAX_TABLE_ROWS
  })) {
    const cells = collectTableParts({
      parent: row,
      localName: "tc",
      limit: MAX_TABLE_COLUMNS
    }).map((cell) => readCellRenderedLines(cell, { depth, budget }).join(`
`));
    if (cells.some((text) => text.length > 0)) {
      lines.push(cells.join(NESTED_TABLE_CELL_SEPARATOR));
    }
  }
  return lines;
};
var emptyTableCell = () => ({
  text: "",
  paragraphs: [],
  gridSpan: 1
});
var readTableCell = (cell, { depth, budget }) => {
  const properties = findWordChild(cell, "tcPr");
  const gridSpanValue = getWordAttribute(findWordChild(properties, "gridSpan"), "val");
  const parsedGridSpan = gridSpanValue === null ? 1 : Number.parseInt(gridSpanValue, 10);
  const gridSpan = Number.isFinite(parsedGridSpan) && parsedGridSpan > 1 ? parsedGridSpan : 1;
  const vMerge = findWordChild(properties, "vMerge");
  if (vMerge !== null && getWordAttribute(vMerge, "val") !== "restart") {
    return { text: "", paragraphs: [], gridSpan };
  }
  const text = readCellRenderedLines(cell, { depth, budget }).join(`
`);
  const paragraphs = readCellSourceParagraphs(cell, depth);
  return {
    text,
    paragraphs,
    gridSpan
  };
};
var declaresHeaderRow = (row) => {
  const header = findWordChild(findWordChild(row, "trPr"), "tblHeader");
  if (header === null) {
    return false;
  }
  return parseOnOffValue(getWordAttribute(header, "val")) ?? true;
};
var readRowGridOffset = (row, localName) => {
  const properties = findWordChild(row, "trPr");
  const value = getWordAttribute(findWordChild(properties, localName), "val");
  const parsed = value === null ? 0 : Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, MAX_TABLE_COLUMNS) : 0;
};
var readTableGrid = (table, budget) => {
  const rows = [];
  let columnCount = 0;
  let firstRowIsHeader = false;
  for (const [rowIndex, row] of collectTableParts({
    parent: table,
    localName: "tr",
    limit: MAX_TABLE_ROWS
  }).entries()) {
    if (rowIndex === 0) {
      firstRowIsHeader = declaresHeaderRow(row);
    }
    const columns = [];
    const gridBefore = readRowGridOffset(row, "gridBefore");
    for (let index = 0;index < gridBefore; index += 1) {
      columns.push(emptyTableCell());
    }
    for (const cell of collectTableParts({
      parent: row,
      localName: "tc",
      limit: MAX_TABLE_COLUMNS
    })) {
      if (columns.length >= MAX_TABLE_COLUMNS) {
        break;
      }
      const extractedCell = readTableCell(cell, { depth: 0, budget });
      columns.push(extractedCell);
      const padding = Math.min(extractedCell.gridSpan - 1, MAX_TABLE_COLUMNS - columns.length);
      for (let index = 0;index < padding; index++) {
        columns.push(emptyTableCell());
      }
    }
    const gridAfter = Math.min(readRowGridOffset(row, "gridAfter"), MAX_TABLE_COLUMNS - columns.length);
    for (let index = 0;index < gridAfter; index += 1) {
      columns.push(emptyTableCell());
    }
    if (columns.length > columnCount) {
      columnCount = columns.length;
    }
    rows.push(columns);
  }
  return { rows, columnCount, firstRowIsHeader };
};
var toRowLine = (columns, columnCount) => {
  const cells = [];
  for (let column = 0;column < columnCount; column++) {
    cells.push(escapeTableCell(columns[column]?.text ?? ""));
  }
  return `| ${cells.join(" | ")} |`;
};
var renderTableRows = ({
  table,
  tableIndex,
  budget
}) => {
  const { rows, columnCount, firstRowIsHeader } = readTableGrid(table, budget);
  const [firstRow, ...remainingRows] = rows;
  if (columnCount === 0 || firstRow === undefined) {
    return [];
  }
  const rendered = [];
  const pushScaffolding = (text, kind) => {
    chargeTableCharacters({
      budget,
      characters: text.length,
      kind: "rendered"
    });
    rendered.push({ text, position: { table: tableIndex, kind } });
  };
  const pushCells = (cells) => {
    const text = toRowLine(cells, columnCount);
    chargeTableCharacters({
      budget,
      characters: text.length,
      kind: "rendered"
    });
    rendered.push({
      text,
      position: {
        table: tableIndex,
        kind: "cells",
        cells: Array.from({ length: columnCount }, (_, column) => ({
          paragraphs: cells.at(column)?.paragraphs ?? []
        }))
      }
    });
  };
  if (firstRowIsHeader) {
    pushCells(firstRow);
  } else {
    pushScaffolding(toRowLine([], columnCount), "syntheticHeader");
  }
  pushScaffolding(toRowLine(Array.from({ length: columnCount }, () => ({
    text: TABLE_DELIMITER_CELL,
    paragraphs: [],
    gridSpan: 1
  })), columnCount), "delimiter");
  for (const row of firstRowIsHeader ? remainingRows : rows) {
    pushCells(row);
  }
  return rendered;
};
var createCharBudget = () => ({ remaining: MAX_EXTRACTED_CHARS });
var extractContainer = ({
  container,
  source,
  startIndex,
  startTableIndex,
  budget,
  tableBudget
}) => {
  const paragraphs = [];
  let charCount = 0;
  let tableCount = 0;
  const pushProse = (paragraph) => {
    const extracted = readParagraph(paragraph);
    const { text } = extracted;
    const entry = {
      index: startIndex + paragraphs.length,
      source,
      ...extracted
    };
    paragraphs.push(entry);
    charCount += text.length;
    budget.remaining -= text.length;
  };
  const pushTableRow = ({ text, position }) => {
    paragraphs.push({
      index: startIndex + paragraphs.length,
      text,
      source,
      tableRow: position
    });
    charCount += text.length;
    budget.remaining -= text.length;
  };
  const walkBlocks = (node) => {
    for (const child of childElements(node)) {
      if (budget.remaining <= 0) {
        return;
      }
      const childName = wordElementName(child);
      if (childName === "tbl") {
        for (const row of renderTableRows({
          table: child,
          tableIndex: startTableIndex + tableCount,
          budget: tableBudget
        })) {
          pushTableRow(row);
        }
        tableCount += 1;
        continue;
      }
      if (childName === "p") {
        pushProse(child);
      }
      walkBlocks(child);
    }
  };
  walkBlocks(container);
  return { paragraphs, charCount, tableCount };
};
var extractParts = async ({
  archive,
  source,
  rootName,
  startIndex,
  startTableIndex,
  paths,
  budget,
  tableBudget
}) => {
  const paragraphs = [];
  let charCount = 0;
  let tableCount = 0;
  let nextIndex = startIndex;
  for (const path of paths) {
    const xml = await archive.readEntryString(path);
    if (xml === null) {
      continue;
    }
    const root = parseXml(xml);
    const container = findDeep(root, "w", rootName);
    if (!container) {
      continue;
    }
    const result = extractContainer({
      container,
      source,
      startIndex: nextIndex,
      startTableIndex: startTableIndex + tableCount,
      budget,
      tableBudget
    });
    for (const paragraph of result.paragraphs) {
      paragraphs.push(paragraph);
    }
    charCount += result.charCount;
    tableCount += result.tableCount;
    nextIndex += result.paragraphs.length;
  }
  return { paragraphs, charCount, tableCount };
};
var resolveWordPartPath = (target) => target.startsWith("/") ? target.slice(1) : `word/${target}`;
var resolveReferencedHeaderFooterParts = async (archive, documentRoot) => {
  const relsXml = await archive.readEntryString(DOCUMENT_RELS_PATH);
  if (relsXml === null) {
    return { headers: [], footers: [] };
  }
  const relationships = parseRelationships(relsXml);
  const headerRIds = new Set;
  const footerRIds = new Set;
  for (const sectPr of findAllDeep(documentRoot, "w", "sectPr")) {
    for (const ref of findAllDeep(sectPr, "w", "headerReference")) {
      const rId = getAttribute(ref, "r", "id");
      if (rId !== null) {
        headerRIds.add(rId);
      }
    }
    for (const ref of findAllDeep(sectPr, "w", "footerReference")) {
      const rId = getAttribute(ref, "r", "id");
      if (rId !== null) {
        footerRIds.add(rId);
      }
    }
  }
  const resolvePaths = (rIds, relationshipType) => {
    const paths = new Set;
    for (const rId of rIds) {
      const relationship = relationships.get(rId);
      if (!relationship || relationship.type !== relationshipType || relationship.targetMode === "External") {
        continue;
      }
      paths.add(resolveWordPartPath(relationship.target));
    }
    return [...paths].toSorted();
  };
  return {
    headers: resolvePaths(headerRIds, RELATIONSHIP_TYPES.header),
    footers: resolvePaths(footerRIds, RELATIONSHIP_TYPES.footer)
  };
};
var createEmptyResult = () => ({
  paragraphs: [],
  charCount: 0,
  view: "accepted"
});
var extractDocxText = async (bytes, options = {}) => {
  const archive = await loadDocxArchive(bytes, options.archive);
  const documentXml = await archive.readEntryString("word/document.xml");
  if (documentXml === null) {
    return createEmptyResult();
  }
  const root = parseXml(documentXml);
  const body = findDeep(root, "w", "body");
  if (!body) {
    return createEmptyResult();
  }
  const referencedParts = await resolveReferencedHeaderFooterParts(archive, root);
  const budget = createCharBudget();
  const tableBudget = createTableExtractionBudget();
  const headers = await extractParts({
    archive,
    source: "header",
    rootName: "hdr",
    startIndex: 0,
    startTableIndex: 0,
    paths: referencedParts.headers,
    budget,
    tableBudget
  });
  const bodyResult = extractContainer({
    container: body,
    source: "body",
    startIndex: headers.paragraphs.length,
    startTableIndex: headers.tableCount,
    budget,
    tableBudget
  });
  const footers = await extractParts({
    archive,
    source: "footer",
    rootName: "ftr",
    startIndex: headers.paragraphs.length + bodyResult.paragraphs.length,
    startTableIndex: headers.tableCount + bodyResult.tableCount,
    paths: referencedParts.footers,
    budget,
    tableBudget
  });
  return {
    paragraphs: [
      ...headers.paragraphs,
      ...bodyResult.paragraphs,
      ...footers.paragraphs
    ],
    charCount: headers.charCount + bodyResult.charCount + footers.charCount,
    view: "accepted"
  };
};
export {
  extractDocxText
};
