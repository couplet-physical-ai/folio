// src/utils/outlineDepth.ts
var DEFAULT_OUTLINE_DEPTH = 2;
var filterHeadingsByDepth = (headings, depth) => {
  if (depth === "all")
    return [...headings];
  return headings.filter((heading) => heading.level < depth);
};
export {
  DEFAULT_OUTLINE_DEPTH,
  filterHeadingsByDepth
};
