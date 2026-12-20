// src/layout-engine/measure/justification.ts
import { measureTextWidth } from "./measureProvider.js";
import { WIDTH_TOLERANCE } from "./paragraphMeasureShared.js";
import { countCompressibleSpaces } from "./textMeasurementPolicy.js";
var JUSTIFY_SHRINK_TOLERANCE_RATIO = 0.016;
var JUSTIFY_SPACE_CONTRACTION_RATIO = 0.25;
var JUSTIFY_STRETCH_PER_SHRINK = 1.7;
var JUSTIFY_ALWAYS_SHRINK_STRETCH = 1.5;
var JUSTIFY_LITERAL_TAB_CONTINUATION_SHRINK_TOLERANCE_RATIO = 0.017;
var JUSTIFY_HANGING_TAB_SHRINK_TOLERANCE_RATIO = 0.021;
var ALL_CAPS_RATIO_THRESHOLD = 0.8;
function uppercaseLetterRatio(text) {
  let letters = 0;
  let uppercase = 0;
  for (const char of text) {
    const lower = char.toLocaleLowerCase();
    const upper = char.toLocaleUpperCase();
    if (lower === upper) {
      continue;
    }
    letters++;
    if (char === upper) {
      uppercase++;
    }
  }
  return letters === 0 ? 0 : uppercase / letters;
}
function resolveJustifyFitStrategy(block, isFirstLine, profile) {
  if (block.attrs?.justificationCompatibility?.type === "legacy") {
    return { type: "rounding" };
  }
  const hasTabStops = (block.attrs?.tabs?.length ?? 0) > 0;
  if (isFirstLine && profile.hasTabRuns && (block.attrs?.indent?.hanging ?? 0) > 0) {
    return { type: "space", ratio: JUSTIFY_SPACE_CONTRACTION_RATIO };
  }
  if (!isFirstLine && profile.hasTabRuns && !hasTabStops) {
    return {
      type: "width",
      ratio: JUSTIFY_LITERAL_TAB_CONTINUATION_SHRINK_TOLERANCE_RATIO
    };
  }
  if (profile.hasTabRuns && (isFirstLine || hasTabStops)) {
    return {
      type: "width",
      ratio: (block.attrs?.indent?.firstLine ?? 0) === 0 ? JUSTIFY_HANGING_TAB_SHRINK_TOLERANCE_RATIO : JUSTIFY_SHRINK_TOLERANCE_RATIO
    };
  }
  if (profile.uppercaseRatio > ALL_CAPS_RATIO_THRESHOLD) {
    return { type: "width", ratio: JUSTIFY_SHRINK_TOLERANCE_RATIO };
  }
  return { type: "space", ratio: JUSTIFY_SPACE_CONTRACTION_RATIO };
}
function compressibleSpaceWidth(text, style) {
  const count = countCompressibleSpaces(text);
  return count === 0 ? 0 : count * measureTextWidth(" ", style);
}
function justifyFitTolerance(line, strategy, candidateSpaceWidth, candidate) {
  if (strategy.type === "rounding") {
    return WIDTH_TOLERANCE;
  }
  if (strategy.type === "width") {
    return Math.max(WIDTH_TOLERANCE, line.availableWidth * strategy.ratio);
  }
  if (candidate !== undefined && !prefersSpaceShrink(line, candidate)) {
    return WIDTH_TOLERANCE;
  }
  return Math.max(WIDTH_TOLERANCE, (line.regularSpaceWidth + candidateSpaceWidth) * strategy.ratio);
}
function prefersSpaceShrink(line, candidate) {
  const overflow = candidate.width - line.availableWidth;
  if (overflow <= WIDTH_TOLERANCE) {
    return true;
  }
  const shrinkableSpaceWidth = line.regularSpaceWidth + candidate.innerSpaceWidth;
  if (shrinkableSpaceWidth <= overflow) {
    return false;
  }
  const hangingSpaceWidth = Math.min(line.trailingWhitespaceWidth, line.regularSpaceWidth);
  const stretchableSpaceWidth = line.regularSpaceWidth - hangingSpaceWidth;
  if (stretchableSpaceWidth <= 0) {
    return true;
  }
  const visibleWidth = line.width - line.trailingWhitespaceWidth;
  const stretch = 1 + Math.max(0, line.availableWidth - visibleWidth) / stretchableSpaceWidth;
  if (stretch > JUSTIFY_ALWAYS_SHRINK_STRETCH) {
    return true;
  }
  const shrink = shrinkableSpaceWidth / (shrinkableSpaceWidth - overflow);
  return 1 + (stretch - 1) / JUSTIFY_STRETCH_PER_SHRINK >= shrink;
}
export {
  compressibleSpaceWidth,
  justifyFitTolerance,
  resolveJustifyFitStrategy,
  uppercaseLetterRatio
};
