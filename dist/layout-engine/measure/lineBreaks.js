// src/layout-engine/measure/lineBreaks.ts
import { isCjkCodePoint } from "../../utils/scriptSegments.js";
import {
  defaultLineBreakProvider,
  getLineBreakProvider,
  gluePermitsBreakBefore,
  isNonBreakingGlue,
  unicodeLineBoundaryPermitsBreak
} from "./lineBreakProvider.js";
var findWordBreaks = (text, policy) => getLineBreakProvider().findBreaks(text, policy);
var findGraphemeBreaks = (text, policy) => getLineBreakProvider().findGraphemeBreaks(text, policy);
var findHyphenationBreaks = (text, policy) => getLineBreakProvider().findHyphenationBreaks?.(text, policy) ?? [];
var isHangingPunctuation = (text, policy) => {
  const provider = getLineBreakProvider();
  const classify = provider.isHangingPunctuation ?? defaultLineBreakProvider.isHangingPunctuation;
  return classify?.(text, policy) ?? false;
};
function isBreakChar(char) {
  if (char === undefined || isNonBreakingGlue(char)) {
    return false;
  }
  if (/\s/u.test(char) || char === "-" || char === "­" || char === "​") {
    return true;
  }
  if (char >= "\uDC00" && char <= "\uDFFF") {
    return true;
  }
  const codePoint = char.codePointAt(0);
  return codePoint !== undefined && isCjkCodePoint(codePoint);
}
function isBreakBetween(previous, next) {
  return isBreakChar(previous) && gluePermitsBreakBefore(previous, next) && unicodeLineBoundaryPermitsBreak({ previous, next });
}
export {
  findGraphemeBreaks,
  findHyphenationBreaks,
  findWordBreaks,
  isBreakBetween,
  isBreakChar,
  isHangingPunctuation
};
