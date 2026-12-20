// src/layout-engine/measure/crossRunWords.ts
import { sliceText } from "../../utils/sliceText.js";
import { splitTrailingToken } from "../../utils/trailingText.js";
import { automaticRunGap } from "./automaticTextSpacing.js";
import { resolveEffectiveLineBreakPolicy } from "./effectiveLineBreakPolicy.js";
import { MAX_HYPHENATION_WORD_LENGTH } from "./lineBreakProvider.js";
import { findHyphenationBreaks, findWordBreaks } from "./lineBreaks.js";
import { trimLineEndWhitespace } from "./lineFitting.js";
import { measureTextWidth } from "./measureProvider.js";
import { openWordBreaks } from "./noBreakSpaceJoins.js";
import {
  fieldMeasureText,
  isFieldRun,
  isSpaceOrTab,
  isTextRun,
  measureFieldWidth,
  runToFontStyle
} from "./paragraphMeasureShared.js";
var NO_GLUE = Object.freeze([0]);
var NO_FOLLOWING_TEXT = Object.freeze([undefined]);
function computeTrailingGlueWidths(block, fieldValues, joins) {
  const runs = block.runs;
  if (runs.length === 1)
    return NO_GLUE;
  const widths = Array.from({ length: runs.length }, () => 0);
  for (let index = runs.length - 2;index >= 0; index--) {
    const nextRun = runs[index + 1];
    if (nextRun !== undefined && isFieldRun(nextRun)) {
      const text = fieldMeasureText(nextRun, fieldValues);
      if (isSpaceOrTab(text.at(0))) {
        continue;
      }
      widths[index] = measureFieldWidth(nextRun, text) + (isSpaceOrTab(text.at(-1)) ? 0 : widths[index + 1] ?? 0);
      continue;
    }
    if (!nextRun || !isTextRun(nextRun)) {
      continue;
    }
    const text = nextRun.text;
    if (!text) {
      widths[index] = widths[index + 1] ?? 0;
      continue;
    }
    if (isSpaceOrTab(text.at(0)) && joins?.closed(index + 1, 1) !== true) {
      continue;
    }
    const style = runToFontStyle(nextRun);
    const breaks = openWordBreaks(findWordBreaks(text, resolveEffectiveLineBreakPolicy({ attrs: block.attrs, run: nextRun }).provider), joins, index + 1);
    const firstBreak = breaks.at(0);
    const leading = firstBreak === undefined ? text : trimLineEndWhitespace(text.slice(0, firstBreak));
    widths[index] = automaticRunGap(runs[index], nextRun) + measureTextWidth(leading, style) + (firstBreak === undefined ? widths[index + 1] ?? 0 : 0);
  }
  return widths;
}
var inlineTextOf = (run, fieldValues) => {
  if (run === undefined)
    return;
  if (isTextRun(run))
    return run.text;
  if (isFieldRun(run))
    return fieldMeasureText(run, fieldValues);
  return;
};
function computeFollowingTextLeads(block, fieldValues) {
  if (block.runs.length === 1)
    return NO_FOLLOWING_TEXT;
  const leads = Array.from({ length: block.runs.length }, () => {
    return;
  });
  let lead;
  for (let index = block.runs.length - 1;index > 0; index--) {
    const text = inlineTextOf(block.runs[index], fieldValues);
    if (text === undefined) {
      lead = undefined;
    } else if (text) {
      lead = sliceText({ text, units: "codePoints", end: 1 });
    }
    leads[index - 1] = lead;
  }
  return leads;
}
function computeProtectedCrossRunGlueWidths(block) {
  if (block.runs.length === 1)
    return NO_GLUE;
  const widths = Array.from({ length: block.runs.length }, () => 0);
  for (let index = 0;index + 1 < block.runs.length; index++) {
    const run = block.runs[index];
    if (!run || !isTextRun(run)) {
      continue;
    }
    const policy = resolveEffectiveLineBreakPolicy({
      attrs: block.attrs,
      run
    }).provider;
    if (!policy.locale?.toLocaleLowerCase().startsWith("cs")) {
      continue;
    }
    const trailing = splitTrailingToken(run.text ?? "");
    if (!trailing || trailing.token.length !== 1) {
      continue;
    }
    const { token } = trailing;
    let separator = trailing.separator;
    let glueWidth = separator.length > 0 ? measureTextWidth(separator, runToFontStyle(run)) : 0;
    let followingWord = "";
    let unseparatedFollowingText = false;
    for (let nextIndex = index + 1;nextIndex < block.runs.length; nextIndex++) {
      const nextRun = block.runs[nextIndex];
      if (!nextRun || !isTextRun(nextRun)) {
        break;
      }
      const text = nextRun.text ?? "";
      let consumed = "";
      for (const char of text) {
        const isWhitespace = /\s/u.test(char);
        if (followingWord.length > 0 && isWhitespace) {
          break;
        }
        if (separator.length === 0 && !isWhitespace) {
          unseparatedFollowingText = true;
          break;
        }
        consumed += char;
        if (isWhitespace) {
          separator += char;
        } else {
          followingWord += char;
        }
      }
      if (consumed.length > 0) {
        glueWidth += measureTextWidth(consumed, runToFontStyle(nextRun));
      }
      if (unseparatedFollowingText) {
        break;
      }
      if (followingWord.length > 0 && consumed.length < text.length) {
        break;
      }
    }
    if (unseparatedFollowingText || separator.length === 0 || followingWord.length === 0) {
      continue;
    }
    const boundary = token.length + separator.length;
    const probe = token + separator + followingWord;
    const breaks = findWordBreaks(probe, policy);
    if (!breaks.includes(boundary)) {
      widths[index] = glueWidth;
    }
  }
  return widths;
}
var MAX_CROSS_RUN_SEGMENTS = 64;
var MAX_SCALAR_CODE_UNITS = 2;
function collectCrossRunWord({
  block,
  startRunIndex,
  startChar
}) {
  const segments = [];
  let text = "";
  let width = 0;
  for (let runIndex = startRunIndex;runIndex < block.runs.length; runIndex++) {
    if (runIndex - startRunIndex >= MAX_CROSS_RUN_SEGMENTS) {
      return;
    }
    const run = block.runs[runIndex];
    if (!run || !isTextRun(run)) {
      break;
    }
    const start = runIndex === startRunIndex ? startChar : 0;
    const remainder = run.text.slice(start);
    if (remainder.length === 0) {
      continue;
    }
    if (runIndex !== startRunIndex && isSpaceOrTab(remainder[0])) {
      break;
    }
    const remainingBudget = MAX_HYPHENATION_WORD_LENGTH - text.length;
    const boundedRemainder = sliceText({
      text: remainder,
      units: "codeUnits",
      end: remainingBudget + MAX_SCALAR_CODE_UNITS
    });
    const firstBreak = findWordBreaks(boundedRemainder, resolveEffectiveLineBreakPolicy({ attrs: block.attrs, run }).provider).at(0);
    const segmentText = trimLineEndWhitespace(firstBreak === undefined ? boundedRemainder : boundedRemainder.slice(0, firstBreak));
    if (segmentText.length === 0) {
      break;
    }
    if (segmentText.length > remainingBudget) {
      return;
    }
    const style = runToFontStyle(run);
    width += automaticRunGap(segments.at(-1)?.run, run);
    segments.push({
      runIndex,
      startChar: start,
      text: segmentText,
      run,
      style
    });
    text += segmentText;
    width += measureTextWidth(segmentText, style);
    if (firstBreak !== undefined) {
      break;
    }
  }
  if (segments.length < 2) {
    return;
  }
  const firstRun = segments[0]?.run;
  if (!firstRun) {
    return;
  }
  return {
    text,
    width,
    breaks: findHyphenationBreaks(text, resolveEffectiveLineBreakPolicy({ attrs: block.attrs, run: firstRun }).provider),
    segments
  };
}
function measureCrossRunPrefix(word, breakOffset) {
  let width = 0;
  let remaining = breakOffset;
  const measuredSegments = [];
  for (const segment of word.segments) {
    const length = Math.min(remaining, segment.text.length);
    if (length > 0) {
      width += automaticRunGap(measuredSegments.at(-1)?.run, segment.run);
      width += measureTextWidth(segment.text.slice(0, length), segment.style);
      measuredSegments.push(segment);
    }
    if (remaining <= segment.text.length) {
      return {
        width,
        endRunIndex: segment.runIndex,
        endChar: segment.startChar + remaining,
        hyphenStyle: segment.style,
        segments: measuredSegments
      };
    }
    remaining -= segment.text.length;
  }
  return;
}
export {
  collectCrossRunWord,
  computeFollowingTextLeads,
  computeProtectedCrossRunGlueWidths,
  computeTrailingGlueWidths,
  measureCrossRunPrefix
};
