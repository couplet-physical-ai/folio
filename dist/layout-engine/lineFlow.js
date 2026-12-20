// src/layout-engine/lineFlow.ts
function measuredLineBaseline({
  lineHeight,
  textHeight = lineHeight,
  ascent,
  descent
}, lineTop = 0) {
  return lineTop + (textHeight - (ascent + descent)) / 2 + ascent;
}
function measuredLineAdvance(line) {
  return line.lineHeight + (line.floatSkipBefore ?? 0);
}
function measuredLineRangeHeight(lines, fromLine, toLine) {
  let height = 0;
  const start = Math.max(0, fromLine);
  const end = Math.min(toLine, lines.length);
  for (let index = start;index < end; index++) {
    height += measuredLineAdvance(lines[index]);
  }
  return height;
}
function measuredLineContentOffset(lines, fromLine, lineIndex) {
  const line = lines.at(lineIndex);
  return measuredLineRangeHeight(lines, fromLine, lineIndex) + (line?.floatSkipBefore ?? 0);
}
export {
  measuredLineAdvance,
  measuredLineBaseline,
  measuredLineContentOffset,
  measuredLineRangeHeight
};
