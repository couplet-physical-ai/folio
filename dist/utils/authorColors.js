// src/utils/authorColors.ts
var AUTHOR_COLORS = [
  "#c00000",
  "#2f5496",
  "#538135",
  "#7030a0",
  "#bf8f00"
];
var authorColorMap = new Map;
var getAuthorColorIdx = (author) => {
  if (!authorColorMap.has(author)) {
    authorColorMap.set(author, authorColorMap.size % AUTHOR_COLORS.length);
  }
  const idx = authorColorMap.get(author);
  if (idx === undefined) {
    return 0;
  }
  return idx;
};
var resetAuthorColors = () => {
  authorColorMap.clear();
};
export {
  AUTHOR_COLORS,
  getAuthorColorIdx,
  resetAuthorColors
};
