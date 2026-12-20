// src/ai-edits/character-boundaries.ts
var isHighSurrogate = (code) => code >= 55296 && code <= 56319;
var isLowSurrogate = (code) => code >= 56320 && code <= 57343;
var splitsSurrogatePair = (text, offset) => offset > 0 && offset < text.length && isHighSurrogate(text.charCodeAt(offset - 1)) && isLowSurrogate(text.charCodeAt(offset));
var graphemeSegmenter;
var getGraphemeSegmenter = () => {
  if (graphemeSegmenter === undefined) {
    graphemeSegmenter = typeof Intl === "object" && typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  }
  return graphemeSegmenter;
};
var MAX_CACHED_TEXTS = 16;
var graphemeStartsByText = new Map;
var graphemeStarts = (text, segmenter) => {
  const cached = graphemeStartsByText.get(text);
  if (cached !== undefined) {
    return cached;
  }
  const starts = new Set;
  for (const { index } of segmenter.segment(text)) {
    starts.add(index);
  }
  if (graphemeStartsByText.size >= MAX_CACHED_TEXTS) {
    const oldest = graphemeStartsByText.keys().next();
    if (oldest.done !== true) {
      graphemeStartsByText.delete(oldest.value);
    }
  }
  graphemeStartsByText.set(text, starts);
  return starts;
};
var splitsGraphemeCluster = (text, offset) => {
  if (offset <= 0 || offset >= text.length) {
    return false;
  }
  if (splitsSurrogatePair(text, offset)) {
    return true;
  }
  const segmenter = getGraphemeSegmenter();
  return segmenter !== null && !graphemeStarts(text, segmenter).has(offset);
};
var splitsCharacter = (text, offset, strictness) => strictness === "grapheme" ? splitsGraphemeCluster(text, offset) : splitsSurrogatePair(text, offset);
var enclosingCharacter = (text, offset) => {
  const segmenter = getGraphemeSegmenter();
  if (segmenter === null) {
    return { start: offset - 1, end: offset + 1 };
  }
  const starts = graphemeStarts(text, segmenter);
  let start = offset;
  while (start > 0 && !starts.has(start)) {
    start--;
  }
  let end = offset;
  while (end < text.length && !starts.has(end)) {
    end++;
  }
  return { start, end };
};
var describeCharacterSplit = (text, offsets, strictness) => {
  const offset = offsets.find((candidate) => splitsCharacter(text, candidate, strictness));
  if (offset === undefined) {
    return null;
  }
  const { start, end } = enclosingCharacter(text, offset);
  return `offset ${String(offset)} falls inside ${JSON.stringify(text.slice(start, end))}, ` + `which spans offsets ${String(start)} to ${String(end)}; use ${String(start)} or ${String(end)}.`;
};
export {
  describeCharacterSplit,
  splitsGraphemeCluster,
  splitsSurrogatePair
};
