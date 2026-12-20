// src/docx/server/createBilingualDocument.ts
import { panic, TaggedError } from "better-result";
import { finalizeParagraphFormatting } from "@stll/docx-core/model";
import { resolveParagraphList } from "../../prosemirror/paragraphList.js";
import { deterministicHexId } from "../../utils/hexId.js";
import { createBookmarkIdAllocator } from "../bookmarkIds.js";
import {
  createBuiltInStyleIndex,
  resolveHeadingLevel
} from "../builtInStyles.js";
import { createNumberingIdAllocator } from "../numberingIds.js";
import { getCachedNumberingMap } from "../numberingParser.js";
import {
  mergeParagraphNumbering,
  paragraphNumberingReference,
  paragraphNumberingReferenceId
} from "../numberingReference.js";
import { getParagraphText } from "../paragraphParser.js";
import { cloneParagraphWithoutPropertySource } from "../paragraphPropertySource.js";
import { getRunText } from "../runParser.js";
var BILINGUAL_TABLE_LAYOUTS = ["inline", "stacked"];
var STYLE_SUFFIX_PATTERN = /^[A-Za-z0-9-]+$/u;
var DEFAULT_TABLE_LAYOUT = BILINGUAL_TABLE_LAYOUTS[0];
var InvalidBilingualDocumentOptionsErrorBase = TaggedError("InvalidBilingualDocumentOptionsError");

class InvalidBilingualDocumentOptionsError extends InvalidBilingualDocumentOptionsErrorBase {
}
var UneditableBilingualManifestErrorBase = TaggedError("UneditableBilingualManifestError");

class UneditableBilingualManifestError extends UneditableBilingualManifestErrorBase {
}
var FULL_WIDTH_PCT = 5000;
var HALF_WIDTH_PCT = 2500;
var A4_TEXT_WIDTH_TWIPS = 9072;
var ROW_ID_NAMESPACE = "folio-bilingual";
var BILINGUAL_TABLE_STYLE_ID = "FolioBilingualTranslation";
var MIN_COLUMN_TEXT_WIDTH_TWIPS = 720;
var MIN_TAB_TRAILING_WIDTH_TWIPS = 360;
var GRID_BORDER = { style: "single", size: 4, space: 0 };
var TABLE_BORDERS = {
  none: {
    top: { style: "nil" },
    bottom: { style: "nil" },
    left: { style: "nil" },
    right: { style: "nil" },
    insideH: { style: "nil" },
    insideV: { style: "nil" }
  },
  grid: {
    top: GRID_BORDER,
    bottom: GRID_BORDER,
    left: GRID_BORDER,
    right: GRID_BORDER,
    insideH: GRID_BORDER,
    insideV: GRID_BORDER
  }
};
var isBilingualTableLayout = (value) => typeof value === "string" && BILINGUAL_TABLE_LAYOUTS.some((layout) => layout === value);
function createBilingualDocument(source, options) {
  if (!STYLE_SUFFIX_PATTERN.test(options.targetStyleSuffix)) {
    throw new InvalidBilingualDocumentOptionsError({
      message: `targetStyleSuffix must match ${STYLE_SUFFIX_PATTERN}; received ${JSON.stringify(options.targetStyleSuffix)}`,
      option: "targetStyleSuffix"
    });
  }
  if (options.tableLayout !== undefined && !isBilingualTableLayout(options.tableLayout)) {
    throw new InvalidBilingualDocumentOptionsError({
      message: `tableLayout must be one of ${BILINGUAL_TABLE_LAYOUTS.join(", ")}; received ${JSON.stringify(options.tableLayout)}`,
      option: "tableLayout"
    });
  }
  const borders = options.borders ?? "none";
  const tableLayout = options.tableLayout ?? DEFAULT_TABLE_LAYOUT;
  const warnings = [];
  const styles = source.package.styles;
  const numbering = source.package.numbering;
  const numberingMap = numbering ? getCachedNumberingMap(numbering) : null;
  const styleById = new Map((styles?.styles ?? []).map((style) => [style.styleId, style]));
  const builtInStyles = createBuiltInStyleIndex(styleById.values(), styles?.docDefaults);
  const blocks = flattenBlocks(source.package.document.content);
  const cloner = createNumberingCloner({ numbering, styleById, warnings });
  const styleCloner = createStyleCloner({
    styleById,
    suffix: options.targetStyleSuffix,
    cloner
  });
  const paraIds = createParaIdMinter(collectPackageParaIds(source.package));
  const bookmarkIds = createBookmarkIdMinter(source.package);
  const rows = [];
  const content = [];
  let sectionRows = [];
  const textWidth = resolveTextWidthTwips(source);
  const flushSection = () => {
    if (sectionRows.length > 0) {
      content.push(buildTable(sectionRows, borders, textWidth));
    }
    sectionRows = [];
  };
  const copyParagraph = (paragraph) => {
    const targetParaId = paraIds.mint(paragraph.paraId);
    const copy = cloneParagraphForTarget(paragraph, targetParaId, styleCloner, cloner, bookmarkIds);
    return {
      copy,
      ref: {
        sourceParaId: paragraph.paraId,
        targetParaId,
        sourceText: getParagraphText(paragraph)
      }
    };
  };
  for (const block of blocks) {
    if (block.type === "paragraph" && block.sectionProperties) {
      flushSection();
      content.push(block);
      continue;
    }
    if (block.type === "paragraph") {
      if (isEmptyParagraph(block)) {
        continue;
      }
      if (!isTranslatableParagraph(block, options.editableParagraphIds)) {
        flushSection();
        content.push(block);
        continue;
      }
      const { copy, ref } = copyParagraph(block);
      rows.push({
        kind: classifyParagraph(block, styleById, builtInStyles, numberingMap),
        rowId: ref.targetParaId,
        ...ref
      });
      sectionRows.push(buildRow(block, copy, styleById, textWidth));
      continue;
    }
    if (block.type !== "table") {
      flushSection();
      content.push(block);
      continue;
    }
    const paragraphs = collectTableParagraphs(block).filter((paragraph) => isTranslatableParagraph(paragraph, options.editableParagraphIds)).map((paragraph) => ({
      paraId: paragraph.paraId,
      sourceText: getParagraphText(paragraph)
    }));
    if (paragraphs.length === 0) {
      flushSection();
      content.push(block);
      continue;
    }
    if (tableLayout === "inline") {
      rows.push({
        kind: "table",
        layout: "inline",
        rowId: paragraphs.at(0)?.paraId ?? tableRowHandle(rows.length),
        paragraphs
      });
      sectionRows.push(buildInlineTableRow(block));
      continue;
    }
    if (tableLayout === "stacked") {
      const target = cloneTableForTarget({
        table: block,
        editableParagraphIds: options.editableParagraphIds,
        paraIds,
        styleCloner,
        cloner,
        bookmarkIds
      });
      rows.push({
        kind: "table",
        layout: "stacked",
        rowId: target.paragraphs.at(0)?.targetParaId ?? tableRowHandle(rows.length),
        paragraphs: target.paragraphs
      });
      sectionRows.push(buildStackedTableRow({ source: block, target: target.table }));
      continue;
    }
  }
  flushSection();
  const document = {
    ...source,
    package: {
      ...source.package,
      document: {
        ...source.package.document,
        content: content.map(canonicalizeBlockParagraphFormatting)
      },
      ...cloner.hasClones() && { numbering: cloner.toDefinitions() },
      ...styleCloner.hasClones() && styles && { styles: styleCloner.toDefinitions(styles) }
    }
  };
  return { document, rows, warnings };
}
var canonicalizeBlockParagraphFormatting = (block) => {
  if (block.type === "paragraph") {
    const formatting = finalizeParagraphFormatting(block.formatting);
    const paragraph = cloneParagraphWithoutPropertySource(block, {
      ...formatting !== undefined && { formatting }
    });
    if (formatting === undefined)
      delete paragraph.formatting;
    return paragraph;
  }
  if (block.type === "table") {
    return {
      ...block,
      rows: block.rows.map((row) => ({
        ...row,
        cells: row.cells.map((cell) => ({
          ...cell,
          content: cell.content.map(canonicalizeBlockParagraphFormatting)
        }))
      }))
    };
  }
  if (block.type === "blockSdt" || block.type === "blockCustomXml") {
    return {
      ...block,
      content: block.content.map(canonicalizeBlockParagraphFormatting)
    };
  }
  return block;
};
var tableRowHandle = (index) => `table-${index}`;
var flattenBlocks = (content) => {
  const out = [];
  const visit = (block) => {
    switch (block.type) {
      case "paragraph":
      case "table":
      case "preservedBlock":
      case "bookmarkStart":
      case "bookmarkEnd":
      case "commentRangeStart":
      case "commentRangeEnd":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        out.push(block);
        return;
      case "blockSdt":
      case "blockCustomXml":
        for (const child of block.content) {
          visit(child);
        }
        return;
      default:
        panic("Unsupported bilingual body block");
    }
  };
  for (const block of content) {
    visit(block);
  }
  return out;
};
var isEmptyParagraph = (paragraph) => {
  if (getParagraphText(paragraph).trim().length > 0) {
    return false;
  }
  return paragraph.content.every((item) => item.type === "run" && item.formatting?.hidden !== true && item.content.every((part) => part.type === "text"));
};
var isFieldOnlyParagraph = (paragraph) => {
  let hasField = false;
  for (const item of paragraph.content) {
    if (item.type === "simpleField" || item.type === "complexField") {
      hasField = true;
      continue;
    }
    if (item.type === "run" && getRunText(item).trim().length === 0) {
      continue;
    }
    return false;
  }
  return hasField;
};
var isTranslatableParagraph = (paragraph, editableParagraphIds) => paragraph.paraId !== undefined && editableParagraphIds.has(paragraph.paraId) && !isFieldOnlyParagraph(paragraph);
var classifyParagraph = (paragraph, styleById, builtInStyles, numbering) => {
  const formatting = paragraph.formatting;
  if (resolveHeadingLevel({ outlineLevel: formatting?.outlineLevel, styleId: formatting?.styleId }, builtInStyles) !== undefined) {
    return "heading";
  }
  const styleId = paragraph.formatting?.styleId;
  const list = resolveParagraphList({
    numPr: paragraph.formatting?.numPr,
    numPrFromStyle: styleId ? styleNumPr(styleById.get(styleId), styleById) : undefined
  }, numbering);
  if (list.kind === "marker") {
    return "listItem";
  }
  return "paragraph";
};
var styleNumPr = (style, styleById) => {
  const seen = new Set;
  const chain = [];
  let current = style;
  while (current && !seen.has(current.styleId)) {
    seen.add(current.styleId);
    if (current.pPr?.numPr !== undefined) {
      chain.push(current.pPr.numPr);
    }
    current = current.basedOn ? styleById.get(current.basedOn) : undefined;
  }
  let effective;
  for (const stated of chain.toReversed()) {
    effective = mergeParagraphNumbering(effective, stated);
  }
  return effective;
};
var createNumberingCloner = ({
  numbering,
  styleById,
  warnings
}) => {
  const abstractNums = numbering?.abstractNums ?? [];
  const nums = numbering?.nums ?? [];
  const abstractById = new Map(abstractNums.map((item) => [item.abstractNumId, item]));
  const numById = new Map(nums.map((item) => [item.numId, item]));
  const abstractIds = createNumberingIdAllocator("abstract", abstractById.keys());
  const instanceIds = createNumberingIdAllocator("num", numById.keys());
  const clonedAbstract = new Map;
  const clonedNum = new Map;
  const cloneAbstract = (sourceId) => {
    const existing = clonedAbstract.get(sourceId);
    if (existing) {
      return existing;
    }
    const source = abstractById.get(sourceId);
    if (!source) {
      return;
    }
    const resolved = resolveLinkedAbstract(source);
    const {
      numStyleLink: _numStyleLink,
      styleLink: _styleLink,
      ...rest
    } = resolved;
    const clone = {
      ...rest,
      abstractNumId: abstractIds.next(),
      levels: structuredClone(resolved.levels)
    };
    clonedAbstract.set(sourceId, clone);
    return clone;
  };
  const resolveLinkedAbstract = (abstract) => {
    const seen = new Set;
    let current = abstract;
    while (current.numStyleLink && !seen.has(current.abstractNumId)) {
      seen.add(current.abstractNumId);
      const linkedStyle = styleById.get(current.numStyleLink);
      const linkedNumId = paragraphNumberingReferenceId(linkedStyle?.pPr?.numPr);
      const linkedNum = linkedNumId === undefined ? undefined : numById.get(linkedNumId);
      const linkedAbstract = linkedNum ? abstractById.get(linkedNum.abstractNumId) : undefined;
      if (!linkedAbstract) {
        warnings.push(`Numbering style link "${current.numStyleLink}" on abstractNum ${current.abstractNumId} could not be resolved; the clone keeps the link.`);
        return current;
      }
      current = linkedAbstract;
    }
    return current;
  };
  const cloneNumId = (numId) => {
    const existing = clonedNum.get(numId);
    if (existing) {
      return existing.numId;
    }
    const source = numById.get(numId);
    if (!source) {
      warnings.push(`Numbering instance ${numId} is not defined; paragraphs using it keep the source instance.`);
      return numId;
    }
    const abstract = cloneAbstract(source.abstractNumId);
    if (!abstract) {
      warnings.push(`Numbering instance ${numId} references abstractNum ${source.abstractNumId}, which is not defined; its copy shares the source counters.`);
    }
    const clone = {
      ...source,
      numId: instanceIds.next(),
      abstractNumId: abstract ? abstract.abstractNumId : source.abstractNumId
    };
    clonedNum.set(numId, clone);
    return clone.numId;
  };
  return {
    cloneNumId,
    clonedAbstractNumId: (abstractNumId) => clonedAbstract.get(abstractNumId)?.abstractNumId,
    hasClones: () => clonedNum.size > 0,
    toDefinitions: () => ({
      abstractNums: [...abstractNums, ...clonedAbstract.values()],
      nums: [...nums, ...clonedNum.values()]
    })
  };
};
var createStyleCloner = ({
  styleById,
  suffix,
  cloner
}) => {
  const clones = new Map;
  const styleIdFor = (styleId) => {
    const existing = clones.get(styleId);
    if (existing) {
      return existing.styleId;
    }
    const style = styleById.get(styleId);
    if (!style || style.type !== "paragraph") {
      return styleId;
    }
    const numPr = styleNumPr(style, styleById);
    if (numPr?.kind !== "reference") {
      return styleId;
    }
    const cloneId = `${styleId}-${suffix}`;
    if (styleById.has(cloneId)) {
      return cloneId;
    }
    const clone = {
      ...style,
      styleId: cloneId,
      name: `${style.name ?? style.styleId} (${suffix})`,
      ...style.next !== undefined && {
        next: style.next === styleId ? cloneId : style.next
      },
      default: false,
      pPr: {
        ...style.pPr,
        numPr: paragraphNumberingReference({
          numId: cloner.cloneNumId(numPr.numId),
          ilvl: numPr.ilvl
        })
      }
    };
    clones.set(styleId, clone);
    return cloneId;
  };
  return {
    styleIdFor,
    hasClones: () => clones.size > 0,
    toDefinitions: (styles) => ({
      ...styles,
      styles: [...styles.styles, ...clones.values()]
    })
  };
};
var cloneParagraphForTarget = (paragraph, targetParaId, styleCloner, cloner, bookmarkIds) => {
  const formatting = paragraph.formatting;
  const nextFormatting = finalizeParagraphFormatting(formatting && {
    ...formatting,
    ...formatting.styleId !== undefined && {
      styleId: styleCloner.styleIdFor(formatting.styleId)
    },
    ...formatting.numPr?.kind === "reference" && {
      numPr: {
        ...formatting.numPr,
        numId: cloner.cloneNumId(formatting.numPr.numId)
      }
    },
    ...formatting.numPrFromStyle?.kind === "reference" && {
      numPrFromStyle: {
        ...formatting.numPrFromStyle,
        numId: cloner.cloneNumId(formatting.numPrFromStyle.numId)
      }
    }
  });
  const cloned = cloneParagraphWithoutPropertySource(paragraph, {
    content: remapClonedBookmarkIds(structuredClone(paragraph.content), bookmarkIds),
    paraId: targetParaId,
    ...nextFormatting && { formatting: nextFormatting },
    ...paragraph.listRendering && {
      listRendering: remapListRendering(paragraph.listRendering, cloner)
    }
  });
  if (nextFormatting === undefined)
    delete cloned.formatting;
  Reflect.deleteProperty(cloned, "textId");
  Reflect.deleteProperty(cloned, "sectionProperties");
  return cloned;
};
var createBookmarkIdMinter = (source) => {
  const reservedIds = [];
  const remapped = new Map;
  const visit = (value, seen) => {
    if (typeof value !== "object" || value === null || seen.has(value))
      return;
    seen.add(value);
    if (Array.isArray(value)) {
      value.forEach((item) => visit(item, seen));
      return;
    }
    const record = value;
    if (record["type"] === "bookmarkStart" || record["type"] === "bookmarkEnd") {
      const id = record["id"];
      if (typeof id === "number")
        reservedIds.push(id);
    }
    Object.values(record).forEach((item) => visit(item, seen));
  };
  visit(source, new Set);
  const allocator = createBookmarkIdAllocator(reservedIds);
  return {
    mint: (sourceId) => {
      const existing = remapped.get(sourceId);
      if (existing !== undefined)
        return existing;
      const id = allocator.next();
      remapped.set(sourceId, id);
      return id;
    }
  };
};
var remapClonedBookmarkIds = (value, bookmarkIds) => {
  const visit = (item, seen) => {
    if (typeof item !== "object" || item === null || seen.has(item))
      return;
    seen.add(item);
    if (Array.isArray(item)) {
      item.forEach((child) => visit(child, seen));
      return;
    }
    const record = item;
    if (record["type"] === "bookmarkStart" || record["type"] === "bookmarkEnd") {
      const id = record["id"];
      if (typeof id === "number")
        record["id"] = bookmarkIds.mint(id);
    }
    Object.values(record).forEach((child) => visit(child, seen));
  };
  visit(value, new Set);
  return value;
};
var remapListRendering = (rendering, cloner) => {
  const clonedAbstract = rendering.abstractNumId === undefined ? undefined : cloner.clonedAbstractNumId(rendering.abstractNumId);
  return {
    ...rendering,
    numId: cloner.cloneNumId(rendering.numId),
    ...clonedAbstract !== undefined && { abstractNumId: clonedAbstract }
  };
};
var uniqueParagraphHandles = (content, editableParagraphIds) => {
  const counts = new Map;
  const visit = (blocks) => {
    for (const item of blocks) {
      if (item.type === "paragraph") {
        if (item.paraId !== undefined)
          counts.set(item.paraId, (counts.get(item.paraId) ?? 0) + 1);
      } else if (item.type === "table") {
        for (const row of item.rows)
          for (const cell of row.cells)
            visit(cell.content);
      } else if (item.type === "blockSdt" || item.type === "blockCustomXml") {
        visit(item.content);
      }
    }
  };
  visit(content);
  const handles = new Set;
  for (const id of editableParagraphIds)
    if ((counts.get(id) ?? 0) <= 1)
      handles.add(id);
  return handles;
};
var collectTableParagraphs = (table) => {
  const out = [];
  const collectBlocks = (blocks) => {
    for (const item of blocks) {
      if (item.type === "paragraph") {
        out.push(item);
      } else if (item.type === "table") {
        out.push(...collectTableParagraphs(item));
      } else if (item.type === "blockSdt" || item.type === "blockCustomXml") {
        collectBlocks(item.content);
      }
    }
  };
  for (const row of table.rows) {
    for (const cell of row.cells) {
      collectBlocks(cell.content);
    }
  }
  return out;
};
var cloneTableForTarget = ({
  table,
  editableParagraphIds,
  paraIds,
  styleCloner,
  cloner,
  bookmarkIds
}) => {
  const paragraphs = [];
  const cloneBlocks = (blocks) => blocks.map((item) => {
    if (item.type === "table") {
      return cloneTable(item);
    }
    if (item.type === "blockSdt" || item.type === "blockCustomXml") {
      return { ...structuredClone(item), content: cloneBlocks(item.content) };
    }
    if (item.type !== "paragraph") {
      return structuredClone(item);
    }
    const targetParaId = paraIds.mint(item.paraId);
    const copy = cloneParagraphForTarget(item, targetParaId, styleCloner, cloner, bookmarkIds);
    if (isTranslatableParagraph(item, editableParagraphIds)) {
      paragraphs.push({
        sourceParaId: item.paraId,
        targetParaId,
        sourceText: getParagraphText(item)
      });
    }
    return copy;
  });
  const cloneTable = (source) => ({
    ...structuredClone(source),
    rows: source.rows.map((row) => ({
      ...structuredClone(row),
      cells: row.cells.map((cell) => ({
        ...structuredClone(cell),
        content: cloneBlocks(cell.content)
      }))
    }))
  });
  return { table: cloneTable(table), paragraphs };
};
var buildRow = (left, right, styleById, textWidth) => {
  const columnWidth = Math.floor(textWidth / 2);
  const geometry = resolveHorizontalParagraphGeometry(left, styleById);
  return {
    type: "tableRow",
    formatting: { cantSplit: true },
    cells: [
      buildCell(projectParagraphIntoColumn(left, geometry, textWidth, columnWidth)),
      buildCell(projectParagraphIntoColumn(right, geometry, textWidth, columnWidth))
    ]
  };
};
var HORIZONTAL_PARAGRAPH_KEYS = [
  "indentLeft",
  "indentRight",
  "indentFirstLine",
  "hangingIndent",
  "tabs"
];
var resolveHorizontalParagraphGeometry = (paragraph, styleById) => {
  const chain = [];
  const seen = new Set;
  let style = paragraph.formatting?.styleId ? styleById.get(paragraph.formatting.styleId) : undefined;
  while (style && !seen.has(style.styleId)) {
    seen.add(style.styleId);
    chain.push(style);
    style = style.basedOn ? styleById.get(style.basedOn) : undefined;
  }
  const geometry = {};
  for (const current of chain.toReversed()) {
    assignHorizontalParagraphGeometry(geometry, current.pPr);
  }
  assignHorizontalParagraphGeometry(geometry, paragraph.formatting);
  return geometry;
};
var assignHorizontalParagraphGeometry = (target, source) => {
  for (const key of HORIZONTAL_PARAGRAPH_KEYS) {
    const value = source?.[key];
    if (value !== undefined) {
      Object.assign(target, { [key]: value });
    }
  }
};
var projectParagraphIntoColumn = (paragraph, geometry, sourceWidth, columnWidth) => {
  const scale = columnWidth / sourceWidth;
  const maxSideIndent = Math.max(0, columnWidth - MIN_COLUMN_TEXT_WIDTH_TWIPS);
  let indentLeft = projectSideIndent(geometry.indentLeft, scale, maxSideIndent);
  let indentRight = projectSideIndent(geometry.indentRight, scale, maxSideIndent);
  const indentFirstLine = geometry.indentFirstLine === undefined ? undefined : Math.max(-maxSideIndent, Math.round(geometry.indentFirstLine * scale));
  const minimumLeftIndent = Math.min(maxSideIndent, Math.max(0, -(indentFirstLine ?? 0)));
  indentLeft = Math.max(indentLeft, minimumLeftIndent);
  const flexibleLeft = indentLeft - minimumLeftIndent;
  const flexibleTotal = flexibleLeft + indentRight;
  const flexibleMaximum = maxSideIndent - minimumLeftIndent;
  if (flexibleTotal > flexibleMaximum) {
    indentLeft = minimumLeftIndent + Math.round(flexibleLeft / flexibleTotal * flexibleMaximum);
    indentRight = maxSideIndent - indentLeft;
  }
  const formatting = finalizeParagraphFormatting({
    ...paragraph.formatting,
    ...(geometry.indentLeft !== undefined || minimumLeftIndent > 0) && {
      indentLeft
    },
    ...geometry.indentRight !== undefined && { indentRight },
    ...indentFirstLine !== undefined && { indentFirstLine },
    ...geometry.hangingIndent !== undefined && {
      hangingIndent: geometry.hangingIndent
    },
    ...geometry.tabs !== undefined && {
      tabs: geometry.tabs.map((tab) => ({
        ...tab,
        position: Math.min(Math.max(0, Math.round(tab.position * scale)), Math.max(0, columnWidth - MIN_TAB_TRAILING_WIDTH_TWIPS))
      }))
    }
  });
  const projected = cloneParagraphWithoutPropertySource(paragraph, {
    ...formatting && { formatting }
  });
  if (formatting === undefined)
    delete projected.formatting;
  return projected;
};
var projectSideIndent = (value, scale, maximum) => Math.min(Math.max(0, Math.round((value ?? 0) * scale)), maximum);
var buildCell = (paragraph) => ({
  type: "tableCell",
  formatting: {
    width: { value: HALF_WIDTH_PCT, type: "pct" },
    verticalAlign: "top"
  },
  content: [paragraph]
});
var buildInlineTableRow = (table) => ({
  type: "tableRow",
  formatting: { cantSplit: true },
  cells: [
    {
      type: "tableCell",
      formatting: {
        width: { value: FULL_WIDTH_PCT, type: "pct" },
        gridSpan: 2,
        verticalAlign: "top"
      },
      content: [table, { type: "paragraph", content: [] }]
    }
  ]
});
var buildStackedTableRow = ({
  source,
  target
}) => ({
  type: "tableRow",
  formatting: { cantSplit: false },
  cells: [
    {
      type: "tableCell",
      formatting: {
        width: { value: FULL_WIDTH_PCT, type: "pct" },
        gridSpan: 2,
        verticalAlign: "top"
      },
      content: [
        source,
        { type: "paragraph", content: [] },
        target,
        { type: "paragraph", content: [] }
      ]
    }
  ]
});
var buildTable = (rows, borders, textWidth) => ({
  type: "table",
  formatting: {
    width: { value: FULL_WIDTH_PCT, type: "pct" },
    styleId: BILINGUAL_TABLE_STYLE_ID,
    layout: "fixed",
    borders: TABLE_BORDERS[borders],
    look: { firstRow: false, firstColumn: false, noHBand: true, noVBand: true }
  },
  columnWidths: [Math.floor(textWidth / 2), Math.ceil(textWidth / 2)],
  rows
});
var resolveTextWidthTwips = (doc) => {
  const section = doc.package.document.finalSectionProperties ?? doc.package.document.sections?.at(0)?.properties;
  if (!section?.pageWidth) {
    return A4_TEXT_WIDTH_TWIPS;
  }
  const width = section.pageWidth - (section.marginLeft ?? 0) - (section.marginRight ?? 0);
  return width > 0 ? width : A4_TEXT_WIDTH_TWIPS;
};
var collectPackageParaIds = (pkg) => {
  const ids = new Set;
  const seen = new Set;
  const visit = (value) => {
    if (typeof value !== "object" || value === null || seen.has(value)) {
      return;
    }
    seen.add(value);
    if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) {
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        visit(item);
      }
      return;
    }
    if (value instanceof Map) {
      for (const item of value.values()) {
        visit(item);
      }
      return;
    }
    if (isParagraphWithId(value)) {
      ids.add(value.paraId);
    }
    for (const child of Object.values(value)) {
      visit(child);
    }
  };
  visit(pkg);
  return ids;
};
var createParaIdMinter = (taken) => {
  let ordinal = 0;
  return {
    mint: (sourceParaId) => {
      ordinal += 1;
      const seed = `${ROW_ID_NAMESPACE}:${sourceParaId ?? `ordinal-${ordinal}`}`;
      let id = deterministicHexId(seed);
      for (let salt = 1;taken.has(id); salt += 1) {
        id = deterministicHexId(`${seed}:${salt}`);
      }
      taken.add(id);
      return id;
    }
  };
};
function readBilingualDocument(document, editableParagraphIds) {
  const handles = uniqueParagraphHandles(document.package.document.content, editableParagraphIds);
  const styleById = new Map((document.package.styles?.styles ?? []).map((style) => [
    style.styleId,
    style
  ]));
  const builtInStyles = createBuiltInStyleIndex(styleById.values(), document.package.styles?.docDefaults);
  const numberingMap = document.package.numbering ? getCachedNumberingMap(document.package.numbering) : null;
  const rows = [];
  let missingHandleCount = 0;
  for (const block of flattenBlocks(document.package.document.content)) {
    if (block.type !== "table" || !isBilingualTable(block)) {
      continue;
    }
    for (const row of block.rows) {
      const [left, right] = row.cells;
      if (!left) {
        continue;
      }
      if (!right) {
        const nestedTables = left.content.filter((item) => item.type === "table");
        const sourceTable = nestedTables.at(0);
        if (!sourceTable) {
          missingHandleCount += 1;
          continue;
        }
        if (nestedTables.length === 2) {
          const targetTable = nestedTables.at(1);
          if (!targetTable) {
            continue;
          }
          const sourceParagraphs = collectTableParagraphs(sourceTable);
          const targetParagraphs = collectTableParagraphs(targetTable);
          if (sourceParagraphs.length !== targetParagraphs.length) {
            missingHandleCount += 1;
            continue;
          }
          const paragraphs = [];
          for (const [index, source] of sourceParagraphs.entries()) {
            if (!isTranslatableParagraph(source, handles)) {
              continue;
            }
            const target = targetParagraphs.at(index);
            if (target?.paraId === undefined || target.paraId === source.paraId || !handles.has(target.paraId)) {
              missingHandleCount += 1;
              continue;
            }
            paragraphs.push({
              sourceParaId: source.paraId,
              targetParaId: target.paraId,
              sourceText: getParagraphText(source)
            });
          }
          rows.push({
            kind: "table",
            layout: "stacked",
            rowId: paragraphs.at(0)?.targetParaId ?? tableRowHandle(rows.length),
            paragraphs
          });
          continue;
        }
        if (nestedTables.length !== 1) {
          missingHandleCount += 1;
          continue;
        }
        const paragraphs = collectTableParagraphs(sourceTable).filter((paragraph) => isTranslatableParagraph(paragraph, handles)).map((paragraph) => ({
          paraId: paragraph.paraId,
          sourceText: getParagraphText(paragraph)
        }));
        rows.push({
          kind: "table",
          layout: "inline",
          rowId: paragraphs.at(0)?.paraId ?? tableRowHandle(rows.length),
          paragraphs
        });
        continue;
      }
      const source = left.content.at(0);
      const target = right.content.at(0);
      if (source?.type !== "paragraph" || target?.type !== "paragraph") {
        continue;
      }
      if (target.paraId === undefined) {
        missingHandleCount += 1;
        continue;
      }
      const sourceMissing = source.paraId === undefined || !handles.has(source.paraId);
      const targetMissing = !handles.has(target.paraId);
      if (sourceMissing) {
        missingHandleCount += 1;
      }
      if (targetMissing) {
        missingHandleCount += 1;
      }
      if (sourceMissing || targetMissing) {
        continue;
      }
      rows.push({
        kind: classifyParagraph(source, styleById, builtInStyles, numberingMap),
        rowId: target.paraId,
        sourceParaId: source.paraId,
        targetParaId: target.paraId,
        sourceText: getParagraphText(source)
      });
    }
  }
  if (missingHandleCount > 0) {
    throw new UneditableBilingualManifestError({
      message: "Bilingual manifest structure or handles do not match the Folio AI-edit snapshot.",
      missingHandleCount
    });
  }
  return rows;
}
var isBilingualTable = (table) => {
  if (table.formatting?.styleId !== BILINGUAL_TABLE_STYLE_ID) {
    return false;
  }
  for (const row of table.rows) {
    const cells = row.cells;
    if (cells.length === 2) {
      const singleParagraphCells = cells.every((cell) => cell.content.length === 1 && cell.content[0]?.type === "paragraph");
      if (!singleParagraphCells) {
        return false;
      }
      continue;
    }
    if (cells.length === 1 && cells[0]?.formatting?.gridSpan === 2) {
      continue;
    }
    return false;
  }
  return table.rows.length > 0;
};
var isParagraphWithId = (value) => "type" in value && value.type === "paragraph" && "paraId" in value && typeof value.paraId === "string";
export {
  BILINGUAL_TABLE_LAYOUTS,
  InvalidBilingualDocumentOptionsError,
  createBilingualDocument,
  readBilingualDocument
};
