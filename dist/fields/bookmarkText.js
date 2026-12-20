// src/fields/bookmarkText.ts
import { parseFieldInstruction } from "../docx/fieldParser.js";
import { evaluateField } from "./evaluateField.js";
import { DEFAULT_FIELD_CLOCK } from "./fieldClock.js";
var EMPTY_STRING_NUMBER = new Map;
var EMPTY_STRING_STRING = new Map;
var EMPTY_NUMBER_NUMBER = new Map;
function buildBookmarkText(blocks, inputs = {}) {
  const map = new Map;
  walkBlocks(blocks, map, inputs);
  return map;
}
function walkBlocks(blocks, map, inputs) {
  for (const block of blocks) {
    if (block.kind === "paragraph") {
      if (!block.bookmarks || block.bookmarks.length === 0) {
        continue;
      }
      const text = paragraphText(block, inputs);
      for (const name of block.bookmarks) {
        if (!map.has(name)) {
          map.set(name, text);
        }
      }
    } else if (block.kind === "table") {
      for (const row of block.rows) {
        for (const cell of row.cells) {
          walkBlocks(cell.blocks, map, inputs);
        }
      }
    } else if (block.kind === "textBox") {
      walkBlocks(block.content, map, inputs);
    }
  }
}
function paragraphText(block, inputs) {
  let text = "";
  for (const run of block.runs) {
    if (run.kind === "text") {
      text += run.text;
    } else if (run.kind === "field") {
      text += bookmarkFieldText(run, inputs);
    }
  }
  return `${visibleListMarker(block)}${text}`.trim();
}
function bookmarkFieldText(run, inputs) {
  if (run.kind !== "field") {
    return "";
  }
  const resolved = run.pmStart === undefined ? undefined : inputs.fieldValues?.get(run.pmStart);
  if (resolved !== undefined) {
    return resolved.type === "fixed" ? resolved.text : resolved.measureText;
  }
  if (run.pmStart === undefined || !inputs.seqValues?.has(run.pmStart)) {
    return run.fallback ?? "";
  }
  const parsed = parseFieldInstruction(run.instruction || run.fieldType);
  if (parsed.type !== "SEQ") {
    return run.fallback ?? "";
  }
  const context = {
    pageNumber: 1,
    totalPages: 1,
    sectionPages: 1,
    bookmarkPages: EMPTY_STRING_NUMBER,
    bookmarkText: EMPTY_STRING_STRING,
    seqValues: inputs.seqValues ?? EMPTY_NUMBER_NUMBER,
    clock: DEFAULT_FIELD_CLOCK
  };
  return evaluateField(parsed, context, {
    fallback: run.fallback ?? "",
    instanceId: run.pmStart,
    ...run.fldLock ? { locked: true } : {}
  });
}
function visibleListMarker(block) {
  const marker = block.attrs?.listMarker;
  if (!marker || block.attrs?.listMarkerHidden) {
    return "";
  }
  const normalized = marker.replace(/\t+/gu, " ").trim();
  if (!normalized) {
    return "";
  }
  return block.attrs?.listMarkerSuffix === "nothing" ? normalized : `${normalized} `;
}
export {
  buildBookmarkText
};
