// src/layout-engine/measure/noBreakSpaceJoins.ts
import {
  fieldMeasureText,
  isFieldRun,
  isTextRun
} from "./paragraphMeasureShared.js";
var NO_BREAK_SPACE = " ";
var OBJECT = "￼";
var keepsItsBreak = (character) => character === "\t" || character === `
` || character === OBJECT;
function noBreakSpaceJoinSeams(text) {
  const seams = new Set;
  for (let index = 0;index < text.length; index += 1) {
    if (text[index] !== " ") {
      continue;
    }
    const from = index;
    while (text[index] === " ") {
      index += 1;
    }
    const before = text[from - 1];
    const after = text[index];
    if (before !== NO_BREAK_SPACE && after !== NO_BREAK_SPACE) {
      continue;
    }
    if (after === undefined || after === `
`) {
      continue;
    }
    const first = from === 0 || keepsItsBreak(before) ? from + 1 : from;
    const last = keepsItsBreak(after) ? index - 1 : index;
    for (let seam = first;seam <= last; seam += 1) {
      seams.add(seam);
    }
  }
  return seams;
}
var inlineText = (run, fieldValues) => {
  if (isTextRun(run)) {
    return run.text ?? "";
  }
  if (isFieldRun(run)) {
    return fieldMeasureText(run, fieldValues);
  }
  switch (run.kind) {
    case "tab":
      return "\t";
    case "lineBreak":
      return `
`;
    case "renderedPageBreak":
      return "";
    default:
      return OBJECT;
  }
};
function paragraphNoBreakSpaceJoins(block, fieldValues) {
  if (block.attrs?.lineBreakRules?.noBreakSpaceJoinsSpaces !== true) {
    return;
  }
  const starts = [];
  let text = "";
  for (const run of block.runs) {
    starts.push(text.length);
    text += inlineText(run, fieldValues);
  }
  if (!text.includes(NO_BREAK_SPACE)) {
    return;
  }
  const seams = noBreakSpaceJoinSeams(text);
  if (seams.size === 0) {
    return;
  }
  return {
    closed: (runIndex, offset) => {
      const start = starts[runIndex];
      return start !== undefined && seams.has(start + offset);
    }
  };
}
var openWordBreaks = (breaks, joins, runIndex) => joins === undefined ? breaks : breaks.filter((offset) => !joins.closed(runIndex, offset));
export {
  noBreakSpaceJoinSeams,
  openWordBreaks,
  paragraphNoBreakSpaceJoins
};
