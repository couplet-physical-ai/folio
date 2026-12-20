// src/fields/resolveFieldValues.ts
import { panic } from "better-result";
import {
  computePageNumber,
  getFormatSwitch,
  parseFieldInstruction
} from "../docx/fieldParser.js";
import { collectFieldRuns } from "../layout-engine/fieldRuns.js";
import { NO_FIELD_VALUES } from "../layout-engine/measure/measureParagraph.js";
import { measuredFieldText } from "../layout-engine/measure/paragraphMeasureShared.js";
import {
  tableFragmentMeasure,
  tableFragmentRowClips
} from "../layout-engine/measure/tableFragmentRows.js";
import { isTextOutsideBand } from "../layout-engine/measure/tableVisibleBand.js";
import {
  tableGeometrySource,
  tableRowFieldLines
} from "../layout-engine/tableRowBreak.js";
import { maxOf } from "../utils/extremes.js";
import { evaluateField } from "./evaluateField.js";
import { evaluateFieldFormula } from "./formulaField.js";
import {
  runningStyleReferenceMeasureText
} from "./runningStyleReferences.js";
function resolveFieldValues({
  blocks,
  measures,
  pages,
  shared
}) {
  if (measures.length !== blocks.length) {
    panic(`resolveFieldValues needs one measure per block (${String(blocks.length)} blocks, ${String(measures.length)} measures)`);
  }
  const measureById = new Map;
  const tableById = new Map;
  for (const [index, block] of blocks.entries()) {
    measureById.set(block.id, measures[index]);
    if (block.kind === "table") {
      tableById.set(block.id, block);
    }
  }
  const fields = [];
  for (const block of blocks) {
    collectFieldAnchors(block, fields);
  }
  const blockPage = buildBlockPageMap(pages);
  const linePages = buildParagraphLinePageMap(pages);
  const tableRowShowings = fields.some(({ type }) => type === "tableRow") ? buildTableRowShowings({ pages, measureById, tableById }) : NO_TABLE_ROW_SHOWINGS;
  const rowFieldLines = new Map;
  const geometrySources = new Map;
  const tableRowFieldLine = ({
    tableId,
    rowIndex,
    run,
    opening
  }) => {
    const key = tableRowKey(tableId, rowIndex);
    let openingLines = rowFieldLines.get(opening);
    if (openingLines === undefined) {
      openingLines = new Map;
      rowFieldLines.set(opening, openingLines);
    }
    let lines = openingLines.get(key);
    if (lines === undefined) {
      const table = tableById.get(tableId);
      const measure = measureById.get(tableId);
      if (table && measure?.kind === "table") {
        let sources = geometrySources.get(opening);
        if (sources === undefined) {
          sources = new Map;
          geometrySources.set(opening, sources);
        }
        let source = sources.get(tableId);
        if (source === undefined) {
          source = tableGeometrySource(table, measure, opening);
          sources.set(tableId, source);
        }
        lines = tableRowFieldLines(source, rowIndex);
      } else {
        lines = new Map;
      }
      openingLines.set(key, lines);
    }
    return lines.get(run);
  };
  const values = new Map;
  const unplaced = [];
  let changed = false;
  for (const field of fields) {
    const { run } = field;
    if (run.pmStart === undefined) {
      continue;
    }
    const placement = resolveAnchorPlace(field, {
      blockPage,
      linePages,
      tableRowShowings,
      tableRowFieldLine,
      measureById
    });
    let measured;
    switch (placement.kind) {
      case "page":
        measured = fixedFieldText(run, run.pmStart, placement.place, shared);
        break;
      case "repeated":
        measured = repeatedFieldText(run, run.pmStart, {
          places: placement.places,
          shared
        });
        break;
      case "unplaced":
        unplaced.push({ pmStart: run.pmStart, detail: placement.detail });
        measured = fixedFieldText(run, run.pmStart, placement.place, shared);
        break;
      default:
        return panic("unhandled field placement");
    }
    values.set(run.pmStart, measured);
    if (!measuredFieldTextEqual(measured, measuredFieldText(run, NO_FIELD_VALUES))) {
      changed = true;
    }
  }
  return { values, changed, unplaced };
}
var repeatedFieldText = (run, instanceId, { places: [first, ...repeats], shared }) => {
  const own = fixedFieldText(run, instanceId, first, shared);
  if (!readsPage(run, parseFieldInstruction(run.instruction || run.fieldType))) {
    return own;
  }
  let widest = own.type === "fixed" ? own.text : own.measureText;
  for (const place of repeats) {
    const copy = fixedFieldText(run, instanceId, place, shared);
    const text = copy.type === "fixed" ? copy.text : copy.measureText;
    if (formattedPageWidthScore(text) > formattedPageWidthScore(widest)) {
      widest = text;
    }
  }
  return { type: "perPage", measureText: widest };
};
function resolveNoteFieldValues(blocks, note, { places, shared }) {
  const place = note === undefined ? undefined : places.get(noteKey(note));
  const values = new Map;
  const fields = [];
  for (const block of blocks) {
    collectFieldRuns(block, fields);
  }
  for (const run of fields) {
    if (run.pmStart !== undefined) {
      values.set(run.pmStart, fixedFieldText(run, run.pmStart, place, shared));
    }
  }
  return values;
}
var unplacedNoteFieldInputs = (totalPages, clock) => ({
  places: new Map,
  shared: {
    totalPages,
    bookmarkPages: EMPTY_STRING_NUMBER,
    bookmarkText: EMPTY_STRING_STRING,
    seqValues: EMPTY_NUMBER_NUMBER,
    sectionPageCounts: EMPTY_NUMBER_NUMBER,
    clock
  }
});
var noteFieldsSettled = (stories, inputs) => stories.every(({ blocks, note, values }) => fieldValuesEqual(values, resolveNoteFieldValues(blocks, note, inputs)));
var fixedFieldText = (run, instanceId, place, shared) => {
  const sectionPages = place === undefined ? undefined : shared.sectionPageCounts.get(place.sectionIndex);
  const context = {
    pageNumber: place?.page ?? 1,
    ...place?.pageFormat === undefined ? {} : { pageNumberFormat: place.pageFormat },
    totalPages: shared.totalPages,
    bookmarkPages: shared.bookmarkPages,
    bookmarkText: shared.bookmarkText,
    seqValues: shared.seqValues,
    clock: shared.clock,
    ...sectionPages === undefined ? {} : { sectionPages }
  };
  const parsed = parseFieldInstruction(run.instruction || run.fieldType);
  const text = evaluateField(parsed, context, {
    fallback: run.fallback ?? "",
    instanceId,
    ...run.fldLock ? { locked: true } : {},
    ...run.formula === undefined ? {} : { formula: run.formula }
  });
  return { type: "fixed", text };
};
function buildNotePlaces(pages, noteOfBlock) {
  const places = new Map;
  for (const page of pages) {
    const place = pagePlace(page);
    for (const noteId of page.footnoteIds ?? []) {
      const key = noteKey({ kind: "footnote", noteId });
      if (!places.has(key)) {
        places.set(key, place);
      }
    }
    for (const fragment of page.fragments) {
      const note = noteOfBlock(fragment.blockId);
      if (note !== undefined && !places.has(noteKey(note))) {
        places.set(noteKey(note), place);
      }
    }
  }
  return places;
}
var noteKey = ({ kind, noteId }) => `${kind}:${String(noteId)}`;
var pagePlace = (page) => ({
  page: page.logicalNumber,
  ...page.logicalNumberFormat === undefined ? {} : { pageFormat: page.logicalNumberFormat },
  sectionIndex: page.sectionIndex ?? 0
});
var EMPTY_STRING_NUMBER = new Map;
var EMPTY_STRING_STRING = new Map;
var EMPTY_NUMBER_NUMBER = new Map;
var PER_PAGE_FIELD_TYPES = new Set(["PAGE", "NUMPAGES", "SECTIONPAGES"]);
var readsPage = (run, parsed) => !run.fldLock && (run.formula !== undefined || PER_PAGE_FIELD_TYPES.has(parsed.type));
function buildStoryFieldValues({
  blocks,
  pageCount,
  clock,
  inputs
}) {
  const values = new Map;
  const fields = [];
  for (const block of blocks) {
    collectFieldRuns(block, fields);
  }
  if (fields.length === 0) {
    return values;
  }
  const context = {
    pageNumber: pageCount,
    totalPages: pageCount,
    sectionPages: pageCount,
    bookmarkPages: inputs?.bookmarkPages ?? EMPTY_STRING_NUMBER,
    bookmarkText: inputs?.bookmarkText ?? EMPTY_STRING_STRING,
    seqValues: inputs?.seqValues ?? EMPTY_NUMBER_NUMBER,
    clock
  };
  for (const run of fields) {
    if (run.pmStart === undefined) {
      continue;
    }
    const parsed = parseFieldInstruction(run.instruction || run.fieldType);
    if (parsed.type === "STYLEREF" && !run.fldLock) {
      values.set(run.pmStart, {
        type: "perPage",
        measureText: runningStyleReferenceMeasureText(parsed, inputs?.getRunningStyleReferences?.()) ?? run.fallback ?? ""
      });
      continue;
    }
    if (run.formula !== undefined && !run.fldLock) {
      values.set(run.pmStart, {
        type: "perPage",
        measureText: widestFormulaValue(run.formula, context, pageCount, run.fallback ?? "")
      });
      continue;
    }
    const fieldContext = {
      ...context,
      ...parsed.type === "PAGE" ? { pageNumber: widestFormattedPageNumber(parsed, pageCount) } : {},
      ...parsed.type === "SECTIONPAGES" ? {
        sectionPages: widestSectionPageCount(parsed, pageCount, inputs?.sectionPageCounts)
      } : {}
    };
    const text = evaluateField(parsed, fieldContext, {
      fallback: run.fallback ?? "",
      instanceId: run.pmStart,
      ...run.fldLock ? { locked: true } : {}
    });
    values.set(run.pmStart, readsPage(run, parsed) ? { type: "perPage", measureText: text } : { type: "fixed", text });
  }
  return values;
}
function widestFormulaValue(formula, context, pageCount, fallback) {
  let widest;
  let widestScore = -1;
  for (let page = 1;page <= Math.max(pageCount, 1); page += 1) {
    const value = evaluateFieldFormula(formula, {
      ...context,
      pageNumber: page
    });
    if (value === undefined) {
      continue;
    }
    const score = formattedPageWidthScore(value);
    if (score > widestScore) {
      widest = value;
      widestScore = score;
    }
  }
  return widest ?? fallback;
}
function widestSectionPageCount(parsed, fallbackPageCount, sectionPageCounts) {
  if (!sectionPageCounts || sectionPageCounts.size === 0) {
    return fallbackPageCount;
  }
  return widestFormattedCount(parsed, Array.from(sectionPageCounts.values()));
}
function widestFormattedPageNumber(parsed, pageCount) {
  return widestFormattedCount(parsed, Array.from({ length: pageCount }, (_, index) => index + 1));
}
function widestFormattedCount(parsed, counts) {
  const format = getFormatSwitch(parsed)?.toUpperCase();
  if (format !== "ROMAN" && format !== "ALPHABETIC") {
    return maxOf(counts, 1);
  }
  const first = counts.at(0) ?? 1;
  let widestPage = first;
  let widestWidth = formattedPageWidthScore(computePageNumber(first, parsed));
  for (const page of counts.slice(1)) {
    const width = formattedPageWidthScore(computePageNumber(page, parsed));
    if (width > widestWidth) {
      widestPage = page;
      widestWidth = width;
    }
  }
  return widestPage;
}
function formattedPageWidthScore(value) {
  let score = 0;
  for (const char of value) {
    score += PAGE_WIDTH_SCORE[char] ?? 3;
  }
  return score;
}
var PAGE_WIDTH_SCORE = {
  I: 1,
  L: 3,
  V: 4,
  X: 4,
  C: 5,
  D: 5,
  M: 5,
  W: 5
};
function fieldValuesEqual(a, b) {
  if (a.size !== b.size) {
    return false;
  }
  for (const [key, value] of a) {
    if (!measuredFieldTextEqual(b.get(key), value)) {
      return false;
    }
  }
  return true;
}
function buildBlockPageMap(pages) {
  const map = new Map;
  for (const page of pages) {
    for (const fragment of page.fragments) {
      if (!map.has(fragment.blockId)) {
        map.set(fragment.blockId, pagePlace(page));
      }
    }
  }
  return map;
}
function buildParagraphLinePageMap(pages) {
  const map = new Map;
  for (const page of pages) {
    for (const fragment of page.fragments) {
      if (fragment.kind !== "paragraph") {
        continue;
      }
      const ranges = map.get(fragment.blockId) ?? [];
      ranges.push({
        fromLine: fragment.fromLine,
        toLine: fragment.toLine,
        place: pagePlace(page)
      });
      map.set(fragment.blockId, ranges);
    }
  }
  return map;
}
var NO_TABLE_ROW_SHOWINGS = new Map;
function buildTableRowShowings({
  pages,
  measureById,
  tableById
}) {
  const map = new Map;
  const showingsOf = (blockId, rowIndex) => {
    const key = tableRowKey(blockId, rowIndex);
    let showings = map.get(key);
    if (showings === undefined) {
      showings = { parts: [], repeats: [] };
      map.set(key, showings);
    }
    return showings;
  };
  for (const page of pages) {
    for (const fragment of page.fragments) {
      if (fragment.kind !== "table") {
        continue;
      }
      const place = pagePlace(page);
      for (let rowIndex = 0;rowIndex < (fragment.headerRowCount ?? 0); rowIndex++) {
        showingsOf(fragment.blockId, rowIndex).repeats.push(place);
      }
      const measure = measureById.get(fragment.blockId);
      const block = tableById.get(fragment.blockId);
      const clips = measure?.kind === "table" && block !== undefined ? tableFragmentRowClips(fragment, tableFragmentMeasure({ fragment, block, measure })) : undefined;
      for (let rowIndex = fragment.fromRow;rowIndex < fragment.toRow; rowIndex++) {
        showingsOf(fragment.blockId, rowIndex).parts.push({
          place,
          clip: clips?.[rowIndex - fragment.fromRow],
          opening: fragment.opening
        });
      }
    }
  }
  return map;
}
var showsLine = ({ clip }, { cellIndex, text }) => clip === undefined || !isTextOutsideBand(clip.cells?.[cellIndex] ?? clip, text.top, text.bottom);
function tableRowKey(blockId, rowIndex) {
  return `${blockId}:${rowIndex}`;
}
function resolveAnchorPlace(field, {
  blockPage,
  linePages,
  tableRowShowings,
  tableRowFieldLine,
  measureById
}) {
  switch (field.type) {
    case "line": {
      const measure = measureById.get(field.blockId);
      const line = measure?.kind === "paragraph" ? measure.lines.findIndex(({ fromRun, toRun }) => fromRun <= field.runIndex && field.runIndex <= toRun) : -1;
      return {
        kind: "page",
        place: linePages.get(field.blockId)?.find(({ fromLine, toLine }) => fromLine <= line && line < toLine)?.place ?? blockPage.get(field.blockId)
      };
    }
    case "block":
      return { kind: "page", place: blockPage.get(field.blockId) };
    case "tableRow":
      return tableRowPlacement(field, {
        showings: tableRowShowings.get(tableRowKey(field.blockId, field.rowIndex)),
        tableRowFieldLine,
        fallback: blockPage.get(field.blockId)
      });
    default:
      return panic("unhandled field anchor");
  }
}
function tableRowPlacement(field, { showings, tableRowFieldLine, fallback }) {
  const first = showings?.parts.at(0);
  if (showings === undefined || first === undefined) {
    return { kind: "page", place: fallback };
  }
  if (showings.repeats.length > 0) {
    return { kind: "repeated", places: [first.place, ...showings.repeats] };
  }
  if (showings.parts.length === 1) {
    return { kind: "page", place: first.place };
  }
  const parts = showings.parts.map((part) => ({
    part,
    line: tableRowFieldLine({
      tableId: field.blockId,
      rowIndex: field.rowIndex,
      run: field.run,
      opening: part.opening
    })
  }));
  const shown = parts.find(({ part, line }) => line?.kind === "line" && showsLine(part, line));
  if (shown !== undefined) {
    return { kind: "page", place: shown.part.place };
  }
  const where = `row ${String(field.rowIndex)} of table ${String(field.blockId)}`;
  if (parts.every(({ line }) => line === undefined)) {
    return {
      kind: "unplaced",
      place: first.place,
      detail: `${where} lays out no line for the field`
    };
  }
  if (parts.some(({ line }) => line?.kind === "clippedAway")) {
    return { kind: "page", place: first.place };
  }
  return {
    kind: "unplaced",
    place: first.place,
    detail: `no part of ${where} paints the field's line`
  };
}
function collectFieldAnchors(block, out) {
  if (block.kind === "paragraph") {
    for (const [runIndex, run] of block.runs.entries()) {
      if (run.kind === "field") {
        out.push({ type: "line", blockId: block.id, runIndex, run });
      }
    }
    return;
  }
  if (block.kind === "table") {
    for (let rowIndex = 0;rowIndex < block.rows.length; rowIndex++) {
      const row = block.rows[rowIndex];
      if (!row) {
        continue;
      }
      const runs = [];
      for (const cell of row.cells) {
        for (const child of cell.blocks) {
          collectFieldRuns(child, runs);
        }
      }
      for (const run of runs) {
        out.push({ type: "tableRow", blockId: block.id, rowIndex, run });
      }
    }
    return;
  }
  if (block.kind === "textBox") {
    const runs = [];
    for (const child of block.content) {
      collectFieldRuns(child, runs);
    }
    for (const run of runs) {
      out.push({ type: "block", blockId: block.id, run });
    }
  }
}
var measuredFieldTextEqual = (a, b) => {
  switch (b.type) {
    case "fixed":
      return a?.type === "fixed" && a.text === b.text;
    case "perPage":
      return a?.type === "perPage" && a.measureText === b.measureText;
  }
};
export {
  buildNotePlaces,
  buildStoryFieldValues,
  fieldValuesEqual,
  noteFieldsSettled,
  resolveFieldValues,
  resolveNoteFieldValues,
  unplacedNoteFieldInputs
};
