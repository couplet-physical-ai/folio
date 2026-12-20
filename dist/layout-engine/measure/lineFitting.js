// src/layout-engine/measure/lineFitting.ts
import { getHorizontalScaleFactor } from "../../utils/horizontalScale.js";
import {
  automaticRunGap,
  automaticTextBoundaryGap
} from "./automaticTextSpacing.js";
import {
  defaultLineBreakProvider,
  getLineBreakProvider
} from "./lineBreakProvider.js";
import { findGraphemeBreaks, isHangingPunctuation } from "./lineBreaks.js";
import { twipsToPx } from "./measureHelpers.js";
import { measureTextWidth } from "./measureProvider.js";
import {
  isTextRun,
  runToFontStyle,
  WIDTH_TOLERANCE
} from "./paragraphMeasureShared.js";
function findMaxFittingLength(text, style, maxWidth, forceMin = false, policy) {
  return createWordChunker(text, style, policy)(maxWidth, forceMin);
}
function createWordChunker(text, style, policy) {
  const offsets = findGraphemeBreaks(text, policy);
  const boundaries = offsets.at(-1) === text.length ? offsets : [...offsets, text.length];
  let first = 0;
  let start = 0;
  return (maxWidth, forceMin) => {
    const fits = (index) => measureTextWidth(text.slice(start, boundaries[index]), style) <= maxWidth;
    let best = first - 1;
    let step = 1;
    while (best + step < boundaries.length && fits(best + step)) {
      best += step;
      step *= 2;
    }
    let high = Math.min(best + step, boundaries.length);
    while (high - best > 1) {
      const mid = Math.floor((best + high) / 2);
      if (fits(mid))
        best = mid;
      else
        high = mid;
    }
    if (best < first) {
      if (!forceMin)
        return start;
      best = first;
    }
    start = boundaries.at(best) ?? text.length;
    first = best + 1;
    return start;
  };
}
function exceedsHyphenationZone(line, zoneTwips) {
  if (line.width <= 0) {
    return true;
  }
  const visibleWidth = Math.max(0, line.width - line.trailingWhitespaceWidth);
  const unusedWidth = Math.max(0, line.availableWidth - visibleWidth);
  return unusedWidth > twipsToPx(zoneTwips) + WIDTH_TOLERANCE;
}
var isIgnorableFinalTailRun = (run) => run.kind === "renderedPageBreak" || isTextRun(run) && run.text.length === 0;
function isFinalTextCandidate(block, runIndex, nextBreak) {
  const currentRun = block.runs[runIndex];
  if (!currentRun || !isTextRun(currentRun) || nextBreak !== currentRun.text.length) {
    return false;
  }
  for (let index = runIndex + 1;index < block.runs.length; index += 1) {
    const run = block.runs[index];
    if (run && isIgnorableFinalTailRun(run)) {
      continue;
    }
    return false;
  }
  return true;
}
function resolveTextCandidateFit(isFinalCandidate, candidateWidth, availableWidth, tolerancePx) {
  if (!isFinalCandidate) {
    return { type: "ordinary", tolerancePx };
  }
  return admitFinalCandidate(candidateWidth, availableWidth, tolerancePx);
}
function admitFinalCandidate(candidateWidth, availableWidth, tolerancePx) {
  const contractionPx = candidateWidth - availableWidth;
  if (contractionPx <= WIDTH_TOLERANCE || contractionPx > tolerancePx) {
    return { type: "ordinary", tolerancePx };
  }
  return {
    type: "final-contraction-admitted",
    tolerancePx,
    paint: { type: "space-contraction", contractionPx }
  };
}
function trimLineEndWhitespace(text) {
  let end = text.length;
  while (end > 0) {
    const char = text[end - 1];
    if (char !== " " && char !== "\t" && char !== "​") {
      break;
    }
    end--;
  }
  return text.slice(0, end);
}
function measureWordWithTrailingWhitespace(word, style) {
  const measuredWord = trimLineEndWhitespace(word);
  const wordWidth = measureTextWidth(measuredWord, style);
  const trailingWhitespace = word.slice(measuredWord.length);
  if (trailingWhitespace.length === 0) {
    return { measuredWord, wordWidth, fullWordWidth: wordWidth };
  }
  if (style.kerning || trailingWhitespace.includes("\t")) {
    return {
      measuredWord,
      wordWidth,
      fullWordWidth: measureTextWidth(word, style)
    };
  }
  const trailingWhitespaceWidth = measureTextWidth(trailingWhitespace, style);
  const boundarySpacing = measuredWord.length > 0 ? (style.letterSpacing ?? 0) * getHorizontalScaleFactor(style.horizontalScale) : 0;
  return {
    measuredWord,
    wordWidth,
    fullWordWidth: wordWidth + trailingWhitespaceWidth + boundarySpacing
  };
}
var scaledLetterSpacing = (style) => (style.letterSpacing ?? 0) * getHorizontalScaleFactor(style.horizontalScale);
function precedingLetterSpacing({
  block,
  line,
  runIndex,
  charIndex,
  runStyle
}) {
  if (line.fromRun === line.toRun && line.fromChar === line.toChar) {
    return 0;
  }
  if (line.toRun === runIndex && line.toChar === charIndex) {
    const run = block.runs[runIndex];
    return scaledLetterSpacing(runStyle) + (run?.kind === "text" ? automaticTextBoundaryGap({
      beforeText: run.text,
      beforeEnd: charIndex,
      beforeStyle: runStyle,
      afterText: run.text,
      afterStart: charIndex,
      afterStyle: runStyle
    }) : 0);
  }
  if (charIndex !== 0 || line.toRun !== runIndex - 1) {
    return 0;
  }
  const previousRun = block.runs[runIndex - 1];
  if (!previousRun || !isTextRun(previousRun) || previousRun.text.length === 0 || line.toChar !== previousRun.text.length) {
    return 0;
  }
  return scaledLetterSpacing(runToFontStyle(previousRun)) + automaticRunGap(previousRun, block.runs[runIndex]);
}
function trailingCodePoint(text) {
  if (text.length === 0) {
    return;
  }
  const trailing = text.charCodeAt(text.length - 1);
  const preceding = text.charCodeAt(text.length - 2);
  const hasSurrogatePair = trailing >= 56320 && trailing <= 57343 && preceding >= 55296 && preceding <= 56319;
  const start = hasSurrogatePair ? text.length - 2 : text.length - 1;
  return text.slice(start);
}
var usesDefaultHangingPunctuationClassifier = () => {
  const provider = getLineBreakProvider();
  const classifier = provider.isHangingPunctuation ?? defaultLineBreakProvider.isHangingPunctuation;
  return classifier === defaultLineBreakProvider.isHangingPunctuation;
};
function trailingHangingPunctuationWidth(text, style, policy, enabled) {
  if (!enabled || text.length === 0) {
    return 0;
  }
  const trailing = trailingCodePoint(text);
  if (usesDefaultHangingPunctuationClassifier() && !isHangingPunctuation(trailing ?? "", policy)) {
    return 0;
  }
  const offsets = findGraphemeBreaks(text, policy);
  const boundaries = offsets.at(-1) === text.length ? offsets : [...offsets, text.length];
  const lastStart = boundaries.at(-2) ?? 0;
  const lastGrapheme = text.slice(lastStart);
  if (!isHangingPunctuation(lastGrapheme, policy)) {
    return 0;
  }
  return measureTextWidth(lastGrapheme, style);
}
export {
  createWordChunker,
  exceedsHyphenationZone,
  findMaxFittingLength,
  isFinalTextCandidate,
  isIgnorableFinalTailRun,
  measureWordWithTrailingWhitespace,
  precedingLetterSpacing,
  resolveTextCandidateFit,
  trailingHangingPunctuationWidth,
  trimLineEndWhitespace
};
