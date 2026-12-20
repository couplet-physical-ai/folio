// src/utils/cursiveJoining.ts
import {
  JOINING_LETTER_RANGES,
  JOINING_TRANSPARENT_RANGES,
  JOINS_BACKWARD_RANGES,
  JOINS_FORWARD_RANGES
} from "./joiningTypes.gen.js";
function inRanges(ranges, cp) {
  let low = 0;
  let high = ranges.length / 2 - 1;
  while (low <= high) {
    const mid = low + high >> 1;
    const start = ranges[mid * 2];
    const end = ranges[mid * 2 + 1];
    if (cp < start) {
      high = mid - 1;
    } else if (cp > end) {
      low = mid + 1;
    } else {
      return true;
    }
  }
  return false;
}
var joinsToFollowing = (cp) => inRanges(JOINS_FORWARD_RANGES, cp);
var joinsToPreceding = (cp) => inRanges(JOINS_BACKWARD_RANGES, cp);
var isJoiningTransparent = (cp) => inRanges(JOINING_TRANSPARENT_RANGES, cp);
var isCursiveLetter = (cp) => inRanges(JOINING_LETTER_RANGES, cp);
function hasCursiveLetter(text) {
  for (const ch of text) {
    if (isCursiveLetter(ch.codePointAt(0))) {
      return true;
    }
  }
  return false;
}
function lastJoiningRelevantCodePoint(text) {
  let index = text.length;
  while (index > 0) {
    const unit = text.charCodeAt(index - 1);
    const isLowSurrogate = unit >= 56320 && unit <= 57343;
    const high = isLowSurrogate ? text.charCodeAt(index - 2) : Number.NaN;
    const isPair = high >= 55296 && high <= 56319;
    const start = isLowSurrogate && isPair ? index - 2 : index - 1;
    const cp = text.codePointAt(start);
    if (!isJoiningTransparent(cp)) {
      return cp;
    }
    index = start;
  }
  return;
}
function firstJoiningRelevantCodePoint(text) {
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (!isJoiningTransparent(cp)) {
      return cp;
    }
  }
  return;
}
function joinsAcrossBoundary(before, after) {
  const previous = lastJoiningRelevantCodePoint(before);
  if (previous === undefined || !joinsToFollowing(previous)) {
    return false;
  }
  const next = firstJoiningRelevantCodePoint(after);
  return next !== undefined && joinsToPreceding(next);
}
export {
  hasCursiveLetter,
  isCursiveLetter,
  isJoiningTransparent,
  joinsAcrossBoundary,
  joinsToFollowing,
  joinsToPreceding
};
