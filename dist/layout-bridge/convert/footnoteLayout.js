// src/layout-bridge/convert/footnoteLayout.ts
import { expectNoteMarkerAttrs } from "../../internal/noteMarkerAttrs.js";
import { collapseStoryParagraphSpacing } from "../../layout-engine/measure/storyParagraphSpacing.js";
import { getExactTableRowBottomMargins } from "../../layout-engine/measure/tableCellGrid.js";
import { layoutTextBoxContent } from "../../layout-engine/measure/textBoxParagraphLayout.js";
import { resolveEffectiveParagraphSpacingTree } from "../../layout-engine/paragraphSpacing.js";
import {
  DEFAULT_TEXTBOX_MARGINS as TEXTBOX_MARGINS,
  FOOTNOTE_ENTRY_MARGIN_BOTTOM,
  FOOTNOTE_FALLBACK_LINE_HEIGHT,
  isFloatingImageRun,
  NOTE_SEPARATOR_RULE_THICKNESS,
  resolveTableWidthPx
} from "../../layout-engine/types.js";
import { markupViewSources } from "../../prosemirror/conversion/markupViewSource.js";
import { footnoteToProseDoc } from "../../prosemirror/conversion/toProseDoc.js";
import { projectStoryMarkupView } from "../../prosemirror/markupViewProjection.js";
import { measureParagraph, NO_FIELD_VALUES } from "../engine/measuring/index.js";
import { remapMarkupViewBlocks } from "./markupViewFlow.js";
import { collectNoteRefs, toFlowBlocks } from "./toFlowBlocks.js";
var FOOTNOTE_FONT_SIZE = 8;
var measureNoteStory = (blocks, contentWidth, options, note) => options.measureBlocks(blocks, contentWidth, options.resolveFields?.(blocks, note) ?? NO_FIELD_VALUES);
function collectFootnoteRefs(blocks) {
  return collectNoteRefs(blocks, "footnoteRefId").map(({ noteId, pmPos }) => ({
    footnoteId: noteId,
    pmPos
  }));
}
function collectEndnoteRefs(blocks) {
  return collectNoteRefs(blocks, "endnoteRefId").map(({ noteId, pmPos }) => ({
    endnoteId: noteId,
    pmPos
  }));
}
function computeNoteDisplayNumbers(notes, refNoteIds) {
  const numberable = new Set;
  for (const note of notes) {
    if (note.noteType === "normal") {
      numberable.add(note.id);
    }
  }
  const displayNumbers = new Map;
  let nextNumber = 1;
  for (const noteId of refNoteIds) {
    if (displayNumbers.has(noteId) || !numberable.has(noteId)) {
      continue;
    }
    displayNumbers.set(noteId, nextNumber);
    nextNumber++;
  }
  return displayNumbers;
}
function remapNoteMarkerText(blocks, maps) {
  if ((maps.footnoteNumbers?.size ?? 0) === 0 && (maps.endnoteTexts?.size ?? 0) === 0) {
    return blocks;
  }
  let changed = false;
  const next = blocks.map((block) => {
    const remapped = remapNoteMarkerBlock(block, maps);
    changed ||= remapped !== block;
    return remapped;
  });
  return changed ? next : blocks;
}
function remapNoteMarkerBlock(block, maps) {
  if (block.kind === "paragraph") {
    return remapNoteMarkerParagraph(block, maps);
  }
  if (block.kind === "table") {
    return remapNoteMarkerTable(block, maps);
  }
  if (block.kind === "textBox") {
    let boxChanged = false;
    const content = block.content.map((contentBlock) => {
      const remapped = contentBlock.kind === "table" ? remapNoteMarkerTable(contentBlock, maps) : remapNoteMarkerParagraph(contentBlock, maps);
      boxChanged ||= remapped !== contentBlock;
      return remapped;
    });
    return boxChanged ? { ...block, content } : block;
  }
  return block;
}
function remapNoteMarkerTable(block, maps) {
  let tableChanged = false;
  const rows = block.rows.map((row) => {
    const cells = row.cells.map((cell) => {
      let cellChanged = false;
      const cellBlocks = cell.blocks.map((cellBlock) => {
        const remapped = remapNoteMarkerBlock(cellBlock, maps);
        cellChanged ||= remapped !== cellBlock;
        return remapped;
      });
      return cellChanged ? { ...cell, blocks: cellBlocks } : cell;
    });
    const rowChanged = cells.some((cell, index) => cell !== row.cells[index]);
    tableChanged ||= rowChanged;
    return rowChanged ? { ...row, cells } : row;
  });
  return tableChanged ? { ...block, rows } : block;
}
function remapNoteMarkerParagraph(block, maps) {
  let changed = false;
  const runs = block.runs.map((run) => {
    const remapped = remapNoteMarkerRun(run, maps);
    changed ||= remapped !== run;
    return remapped;
  });
  return changed ? { ...block, runs } : block;
}
function remapNoteMarkerRun(run, maps) {
  if (run.kind !== "text") {
    return run;
  }
  const displayText = getRunDisplayText(run, maps);
  if (displayText === undefined) {
    return run;
  }
  return run.text === displayText ? run : { ...run, text: displayText };
}
function getRunDisplayText(run, maps) {
  if (run.footnoteRefId !== undefined) {
    const displayNumber = maps.footnoteNumbers?.get(run.footnoteRefId);
    return displayNumber === undefined ? undefined : String(displayNumber);
  }
  if (run.endnoteRefId !== undefined) {
    return maps.endnoteTexts?.get(run.endnoteRefId);
  }
  return;
}
function mapFootnotesToPages(pages, footnoteRefs) {
  const pageFootnotes = new Map;
  if (footnoteRefs.length === 0) {
    return pageFootnotes;
  }
  for (const ref of footnoteRefs) {
    for (const page of pages) {
      let found = false;
      for (const fragment of page.fragments) {
        const pmStart = fragment.pmStart ?? -1;
        const pmEnd = fragment.pmEnd ?? -1;
        if (pmStart >= 0 && pmEnd >= 0 && ref.pmPos >= pmStart && ref.pmPos < pmEnd) {
          const existing = pageFootnotes.get(page.number) ?? [];
          if (!existing.includes(ref.footnoteId)) {
            existing.push(ref.footnoteId);
          }
          pageFootnotes.set(page.number, existing);
          found = true;
          break;
        }
      }
      if (found) {
        break;
      }
    }
  }
  return pageFootnotes;
}
function convertFootnoteToContent(footnote, displayNumber, contentWidth, options = {}) {
  const displayText = options.displayText ?? String(displayNumber);
  const { flowBlocks, hasReferenceMark } = convertNoteStoryToFlowBlocks(footnote.content, options, displayText);
  const blocks = resolveEffectiveParagraphSpacingTree(hasReferenceMark ? flowBlocks.map(applyFootnoteBlockPresentation) : applyFootnotePresentation(flowBlocks, displayText));
  const { measureBlocks } = options;
  const measures = measureBlocks === undefined ? measureFootnoteBlocks(blocks, contentWidth) : measureNoteStory(blocks, contentWidth, { ...options, measureBlocks }, { kind: footnote.type, noteId: footnote.id });
  return {
    id: footnote.id,
    displayNumber,
    blocks,
    measures,
    height: stackedStoryHeight(measures)
  };
}
var stackFootnoteContent = (content) => {
  const measures = collapseStoryParagraphSpacing({
    blocks: content.blocks,
    measures: content.measures,
    flowHeightOf: (_block, measure) => storyBlockHeight(measure)
  });
  return { ...content, measures, height: stackedStoryHeight(measures) };
};
function convertNoteStoryToFlowBlocks(content, options, referenceMarkText) {
  const proseOptions = {};
  if (options.styles) {
    proseOptions.styles = options.styles;
  }
  if (options.theme !== undefined) {
    proseOptions.theme = options.theme;
  }
  if (options.numbering !== undefined) {
    proseOptions.numbering = options.numbering;
  }
  const pmDoc = footnoteToProseDoc(content, proseOptions);
  const flowOptions = {
    showCommentHighlights: options.showCommentHighlights !== false && options.markupView !== "no-markup" && options.markupView !== "original",
    ...options.altChunkMarkerText === undefined ? {} : { altChunkMarkerText: options.altChunkMarkerText }
  };
  if (options.mathPresentation !== undefined) {
    flowOptions.mathPresentation = options.mathPresentation;
  }
  if (options.defaultSize !== undefined) {
    flowOptions.defaultSize = options.defaultSize;
  }
  if (options.styles) {
    flowOptions.styles = options.styles;
  }
  if (options.theme !== undefined) {
    flowOptions.theme = options.theme;
  }
  if (options.embeddedFontFamilyMap !== undefined) {
    flowOptions.embeddedFontFamilyMap = options.embeddedFontFamilyMap;
  }
  if (options.documentFontFacts !== undefined) {
    flowOptions.documentFontFacts = options.documentFontFacts;
  }
  if (options.fontAlternates !== undefined) {
    flowOptions.fontAlternates = options.fontAlternates;
  }
  if (options.defaultTabStopTwips !== undefined) {
    flowOptions.defaultTabStopTwips = options.defaultTabStopTwips;
  }
  if (options.lineBreakRules) {
    flowOptions.lineBreakRules = options.lineBreakRules;
  }
  if (options.doNotUseHTMLParagraphAutoSpacing) {
    flowOptions.doNotUseHTMLParagraphAutoSpacing = true;
  }
  if (options.justificationCompatibility) {
    flowOptions.justificationCompatibility = options.justificationCompatibility;
  }
  if (options.tableIndentCompatibility) {
    flowOptions.tableIndentCompatibility = options.tableIndentCompatibility;
  }
  if (options.tableSideBorderAlignment) {
    flowOptions.tableSideBorderAlignment = options.tableSideBorderAlignment;
  }
  if (options.forceAnchorLayoutInCell !== undefined) {
    flowOptions.forceAnchorLayoutInCell = options.forceAnchorLayoutInCell;
  }
  if (options.automaticHyphenation) {
    flowOptions.automaticHyphenation = options.automaticHyphenation;
  }
  const markupView = options.markupView ?? "all-markup";
  const kind = noteReferenceKind(pmDoc);
  if (markupView !== "all-markup" && kind !== undefined) {
    const id = 0;
    markupViewSources.set(pmDoc, {
      document: {
        package: {
          document: { content: [] },
          ...kind === "footnote" ? { footnotes: [{ type: kind, id, content }] } : { endnotes: [{ type: kind, id, content }] }
        }
      },
      story: { kind, id },
      options: proseOptions
    });
  }
  const projection = projectStoryMarkupView({
    doc: pmDoc,
    markupView,
    styles: options.styles,
    numbering: options.numbering
  });
  const viewDoc = projection.type === "resolved" ? projection.doc : pmDoc;
  const hasReferenceMark = (viewDoc === pmDoc ? kind : noteReferenceKind(viewDoc)) !== undefined;
  if (hasReferenceMark && referenceMarkText !== undefined) {
    flowOptions.noteReferenceMarkText = referenceMarkText;
  }
  const converted = toFlowBlocks(viewDoc, flowOptions);
  const flowBlocks = preserveAuthoredFootnoteTerminalParagraph(projection.type === "resolved" ? remapMarkupViewBlocks(converted, projection) : converted);
  return { flowBlocks, hasReferenceMark };
}
function noteReferenceKind(doc) {
  let kind;
  doc.descendants((node) => {
    if (kind !== undefined)
      return false;
    if (node.type.name === "noteMarker")
      kind = expectNoteMarkerAttrs(node).kind;
    return kind === undefined;
  });
  return kind;
}
function preserveAuthoredFootnoteTerminalParagraph(blocks) {
  const finalBlock = blocks.at(-1);
  const precedingBlock = blocks.at(-2);
  if (precedingBlock?.kind !== "table" || finalBlock?.kind !== "paragraph" || finalBlock.attrs?.suppressEmptyParagraphHeight !== true) {
    return blocks;
  }
  const attrs = { ...finalBlock.attrs };
  delete attrs.suppressEmptyParagraphHeight;
  return [...blocks.slice(0, -1), { ...finalBlock, attrs }];
}
function measureFootnoteBlocks(blocks, contentWidth) {
  return blocks.map((block) => measureFootnoteBlock(block, contentWidth));
}
function measureFootnoteBlock(block, contentWidth) {
  switch (block.kind) {
    case "paragraph":
      return measureParagraph(block, contentWidth, {
        fieldValues: NO_FIELD_VALUES
      });
    case "table":
      return measureFootnoteTable(block, contentWidth);
    case "image":
      return {
        kind: "image",
        width: block.width,
        height: block.height
      };
    case "textBox": {
      const margins = block.margins ?? TEXTBOX_MARGINS;
      const width = block.width;
      const innerWidth = Math.max(1, width - margins.left - margins.right);
      const innerMeasures = block.content.map((contentBlock) => {
        if (contentBlock.kind === "table") {
          return measureFootnoteTable(contentBlock, innerWidth);
        }
        return measureParagraph(contentBlock, innerWidth, {
          fieldValues: NO_FIELD_VALUES
        });
      });
      const contentHeight = layoutTextBoxContent(block.content, innerMeasures).totalHeight;
      return {
        kind: "textBox",
        width,
        height: block.height ?? contentHeight + margins.top + margins.bottom,
        innerMeasures
      };
    }
    case "pageBreak":
      return { kind: "pageBreak" };
    case "columnBreak":
      return { kind: "columnBreak" };
    case "sectionBreak":
      return { kind: "sectionBreak" };
    default: {
      const exhaustive = block;
      return exhaustive;
    }
  }
}
function measureFootnoteTable(tableBlock, contentWidth) {
  let columnWidths = tableBlock.columnWidths ?? [];
  const explicitWidth = resolveTableWidthPx(tableBlock.width, tableBlock.widthType, contentWidth);
  if (columnWidths.length === 0) {
    const firstRow = tableBlock.rows.at(0);
    let colCount = 0;
    for (const cell of firstRow?.cells ?? []) {
      colCount += cell.colSpan ?? 1;
    }
    const totalWidth = explicitWidth ?? contentWidth;
    const equalWidth = totalWidth / Math.max(1, colCount);
    columnWidths = Array.from({ length: Math.max(1, colCount) }, () => equalWidth);
  } else if (explicitWidth) {
    const totalWidth = sumColumnWidths(columnWidths);
    if (totalWidth > 0 && Math.abs(totalWidth - explicitWidth) > 1) {
      const scale = explicitWidth / totalWidth;
      columnWidths = columnWidths.map((width) => width * scale);
    }
  }
  const rowSpanEnds = [];
  const exactRowBottomMargins = getExactTableRowBottomMargins(tableBlock.rows);
  const rows = tableBlock.rows.map((row, rowIndex) => {
    let columnIndex = 0;
    const cells = row.cells.map((cell) => {
      while ((rowSpanEnds[columnIndex] ?? 0) > rowIndex) {
        columnIndex++;
      }
      const colSpan = cell.colSpan ?? 1;
      let cellWidth = 0;
      for (let offset = 0;offset < colSpan && columnIndex + offset < columnWidths.length; offset++) {
        cellWidth += columnWidths[columnIndex + offset] ?? 0;
      }
      if (cellWidth === 0) {
        cellWidth = cell.width ?? 100;
      }
      columnIndex += colSpan;
      const padding = cell.padding ?? { top: 0, right: 7, bottom: 0, left: 7 };
      const innerWidth = Math.max(1, cellWidth - padding.left - padding.right);
      const blocks = measureFootnoteBlocks(cell.blocks, innerWidth);
      let height = padding.top + padding.bottom;
      for (const measure of blocks) {
        height += getMeasureHeight(measure);
      }
      const cellMeasure = {
        blocks,
        width: cellWidth,
        height
      };
      if (cell.colSpan !== undefined) {
        cellMeasure.colSpan = cell.colSpan;
      }
      if (cell.rowSpan !== undefined) {
        cellMeasure.rowSpan = cell.rowSpan;
      }
      if ((cell.rowSpan ?? 1) > 1) {
        const rowSpanEnd = rowIndex + (cell.rowSpan ?? 1);
        for (let offset = 0;offset < colSpan; offset++) {
          rowSpanEnds[columnIndex - colSpan + offset] = rowSpanEnd;
        }
      }
      return cellMeasure;
    });
    let contentHeight = 0;
    for (const cell of cells) {
      contentHeight = Math.max(contentHeight, cell.height);
    }
    const explicitHeight = row.height;
    let height = contentHeight;
    if (explicitHeight !== undefined && row.heightRule === "exact") {
      height = explicitHeight + (exactRowBottomMargins[rowIndex] ?? 0);
    } else if (explicitHeight !== undefined) {
      height = Math.max(contentHeight, explicitHeight);
    }
    return { cells, height };
  });
  let totalHeight = 0;
  for (const row of rows) {
    totalHeight += row.height;
  }
  return {
    kind: "table",
    rows,
    columnWidths,
    totalWidth: sumColumnWidths(columnWidths) || explicitWidth || contentWidth,
    totalHeight
  };
}
function sumColumnWidths(columnWidths) {
  let total = 0;
  for (const width of columnWidths) {
    total += width;
  }
  return total;
}
function getMeasureHeight(measure) {
  if (measure.kind === "paragraph" || measure.kind === "table") {
    return measure.totalHeight;
  }
  if (measure.kind === "image" || measure.kind === "textBox") {
    return measure.height;
  }
  return 0;
}
function applyFootnotePresentation(blocks, displayNumber) {
  if (blocks.length === 0) {
    return [
      {
        kind: "paragraph",
        id: `fn-empty-${displayNumber}`,
        runs: [
          {
            kind: "text",
            text: `${displayNumber}  `,
            fontSize: FOOTNOTE_FONT_SIZE,
            superscript: true
          }
        ]
      }
    ];
  }
  const output = blocks.map(applyFootnoteBlockPresentation);
  const first = output[0];
  if (first?.kind === "paragraph") {
    output[0] = {
      ...first,
      runs: [createFootnoteNumberRun(displayNumber, first), ...first.runs]
    };
  } else {
    output.unshift({
      kind: "paragraph",
      id: `fn-number-${displayNumber}`,
      runs: [
        {
          kind: "text",
          text: `${displayNumber}  `,
          fontSize: FOOTNOTE_FONT_SIZE,
          superscript: true
        }
      ]
    });
  }
  return output;
}
function createFootnoteNumberRun(displayNumber, paragraph) {
  const firstFormattedRun = paragraph.runs.find((run) => run.kind === "text" || run.kind === "tab" || run.kind === "field");
  const suffix = resolveFootnoteNumberSuffix(paragraph.runs);
  const text = `${displayNumber}${suffix === FOOTNOTE_NUMBER_SUFFIX.SEPARATED ? " " : ""}`;
  const numberRun = {
    kind: "text",
    text,
    fontSize: firstFormattedRun?.fontSize ?? paragraph.attrs?.defaultFontSize ?? FOOTNOTE_FONT_SIZE,
    superscript: true
  };
  const embeddedFontFamilyMap = firstFormattedRun?.embeddedFontFamilyMap ?? paragraph.attrs?.embeddedFontFamilyMap;
  if (embeddedFontFamilyMap) {
    numberRun.embeddedFontFamilyMap = embeddedFontFamilyMap;
  }
  const documentFontFacts = firstFormattedRun?.documentFontFacts ?? paragraph.attrs?.documentFontFacts;
  if (documentFontFacts !== undefined) {
    numberRun.documentFontFacts = documentFontFacts;
  }
  const fontFamily = firstFormattedRun?.fontFamily ?? paragraph.attrs?.defaultFontFamily;
  if (fontFamily) {
    numberRun.fontFamily = fontFamily;
  }
  const alternateFontFamily = firstFormattedRun?.fontFamily !== undefined ? firstFormattedRun.alternateFontFamily : paragraph.attrs?.defaultAlternateFontFamily;
  if (alternateFontFamily) {
    numberRun.alternateFontFamily = alternateFontFamily;
  }
  return numberRun;
}
var FOOTNOTE_NUMBER_SUFFIX = {
  ATTACHED: "none",
  SEPARATED: "space"
};
var ATTACHED_FOOTNOTE_SUFFIX_PATTERN = /^(?:[\p{Pe}\p{Pf}\p{Sentence_Terminal}]|[,;:\u060c\u061b\u3001\uff0c\uff1a\uff1b])/u;
var LEADING_WHITESPACE_PATTERN = /^\s/u;
function resolveTextFootnoteNumberSuffix(text) {
  if (LEADING_WHITESPACE_PATTERN.test(text) || ATTACHED_FOOTNOTE_SUFFIX_PATTERN.test(text)) {
    return FOOTNOTE_NUMBER_SUFFIX.ATTACHED;
  }
  return FOOTNOTE_NUMBER_SUFFIX.SEPARATED;
}
function resolveRunFootnoteNumberSuffix(run) {
  switch (run.kind) {
    case "text":
      return run.text.length === 0 ? undefined : resolveTextFootnoteNumberSuffix(run.text);
    case "tab":
    case "lineBreak":
      return FOOTNOTE_NUMBER_SUFFIX.ATTACHED;
    case "field":
      return resolveTextFootnoteNumberSuffix(run.fallback || "1");
    case "image":
      return isFloatingImageRun(run) ? undefined : FOOTNOTE_NUMBER_SUFFIX.SEPARATED;
    case "math":
      return FOOTNOTE_NUMBER_SUFFIX.SEPARATED;
    case "renderedPageBreak":
      return;
    default: {
      const exhaustiveRun = run;
      return exhaustiveRun;
    }
  }
}
function resolveFootnoteNumberSuffix(runs) {
  for (const run of runs) {
    const suffix = resolveRunFootnoteNumberSuffix(run);
    if (suffix !== undefined) {
      return suffix;
    }
  }
  return FOOTNOTE_NUMBER_SUFFIX.SEPARATED;
}
function applyFootnoteBlockPresentation(block) {
  if (block.kind === "paragraph") {
    return applyFootnoteParagraphPresentation(block);
  }
  if (block.kind === "table") {
    return applyFootnoteTablePresentation(block);
  }
  if (block.kind === "textBox") {
    return {
      ...block,
      content: block.content.map((contentBlock) => contentBlock.kind === "table" ? applyFootnoteTablePresentation(contentBlock) : applyFootnoteParagraphPresentation(contentBlock))
    };
  }
  return block;
}
function applyFootnoteTablePresentation(block) {
  return {
    ...block,
    rows: block.rows.map((row) => ({
      ...row,
      cells: row.cells.map((cell) => ({
        ...cell,
        blocks: cell.blocks.map(applyFootnoteBlockPresentation)
      }))
    }))
  };
}
function applyFootnoteParagraphPresentation(block) {
  return {
    ...block,
    runs: block.runs.map(applyFootnoteRunPresentation)
  };
}
function applyFootnoteRunPresentation(run) {
  if ((run.kind === "text" || run.kind === "tab" || run.kind === "field") && run.fontSize === undefined) {
    return { ...run, fontSize: FOOTNOTE_FONT_SIZE };
  }
  return run;
}
function storyBlockHeight(measure) {
  if (measure.kind === "paragraph" || measure.kind === "table") {
    return measure.totalHeight;
  }
  return measure.kind === "image" || measure.kind === "textBox" ? measure.height : 0;
}
function stackedStoryHeight(measures) {
  let height = 0;
  for (const measure of measures) {
    height += storyBlockHeight(measure);
  }
  return height;
}
function measureFootnoteSeparatorBand(separator, contentWidth, options) {
  if (separator === undefined) {
    return;
  }
  const flowBlocks = resolveEffectiveParagraphSpacingTree(convertNoteStoryToFlowBlocks(separator.content, options).flowBlocks);
  if (flowBlocks.length === 0) {
    return;
  }
  const measures = collapseStoryParagraphSpacing({
    blocks: flowBlocks,
    measures: measureNoteStory(flowBlocks, contentWidth, options, undefined),
    flowHeightOf: (_block, measure) => storyBlockHeight(measure)
  });
  const height = stackedStoryHeight(measures);
  const first = flowBlocks[0];
  const firstMeasure = measures[0];
  const firstLine = firstMeasure?.kind === "paragraph" ? firstMeasure.lines[0] : undefined;
  const lead = first?.kind === "paragraph" ? first.attrs?.spacing?.before ?? 0 : 0;
  const ruleTop = firstLine === undefined ? Math.max(0, (height - NOTE_SEPARATOR_RULE_THICKNESS) / 2) : lead + (firstLine.lineHeight - NOTE_SEPARATOR_RULE_THICKNESS) / 2;
  return { height, ruleTop: Math.min(ruleTop, height) };
}
function buildFootnoteContentMap(footnotes, footnoteRefs, contentWidth, options = {}) {
  const contentMap = new Map;
  const footnoteById = new Map;
  for (const fn of footnotes) {
    if (fn.noteType === "normal") {
      footnoteById.set(fn.id, fn);
    }
  }
  const displayNumbers = computeNoteDisplayNumbers(footnotes, footnoteRefs.map((ref) => ref.footnoteId));
  for (const [footnoteId, displayNumber] of displayNumbers) {
    const footnote = footnoteById.get(footnoteId);
    if (!footnote) {
      continue;
    }
    contentMap.set(footnoteId, stackFootnoteContent(convertFootnoteToContent(footnote, displayNumber, contentWidth, options)));
  }
  return contentMap;
}
export {
  FOOTNOTE_ENTRY_MARGIN_BOTTOM,
  FOOTNOTE_FALLBACK_LINE_HEIGHT,
  applyFootnotePresentation,
  buildFootnoteContentMap,
  collectEndnoteRefs,
  collectFootnoteRefs,
  computeNoteDisplayNumbers,
  convertFootnoteToContent,
  convertNoteStoryToFlowBlocks,
  mapFootnotesToPages,
  measureFootnoteSeparatorBand,
  measureNoteStory,
  remapNoteMarkerText
};
