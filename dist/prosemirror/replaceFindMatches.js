// src/prosemirror/replaceFindMatches.ts
import {
  replaceEligibility
} from "../utils/findReplace.js";
import { replaceRangesText } from "./commands/replaceRangeText.js";
import { executeEditorCommand } from "./executeEditorCommand.js";
import { resolveFindMatchRanges } from "./findReplaceSelection.js";
var replaceFindMatches = (view, matches, text) => {
  const allowed = matches.filter((match) => replaceEligibility(match).status === "allowed");
  const unchangedCount = allowed.filter((match) => match.text === text).length;
  const ranges = resolveFindMatchRanges(view.state.doc, allowed.filter((match) => match.text !== text)).filter((range) => range !== null).map(({ from, to }) => ({ from, to })).toSorted((left, right) => right.from - left.from);
  const unwritten = {
    replacedCount: unchangedCount,
    skippedCount: matches.length - unchangedCount
  };
  if (ranges.length === 0)
    return unwritten;
  if (!executeEditorCommand(view, replaceRangesText(ranges, text)))
    return unwritten;
  const replacedCount = ranges.length + unchangedCount;
  return { replacedCount, skippedCount: matches.length - replacedCount };
};
var replaceFindMatch = (view, match, text) => replaceFindMatches(view, [match], text).replacedCount === 1;
export {
  replaceFindMatch,
  replaceFindMatches
};
