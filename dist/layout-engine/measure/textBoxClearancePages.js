// src/layout-engine/measure/textBoxClearancePages.ts
var clearanceSources = new WeakMap;
var pageStartSources = new WeakMap;
function recordTextBoxClearance(measure, textBoxIds) {
  clearanceSources.set(measure, textBoxIds);
}
function markTextBoxClearancePageStart(measure, sources) {
  const pageStart = { ...measure };
  pageStartSources.set(pageStart, sources);
  return pageStart;
}
var textBoxClearancePageSources = (measure) => measure.kind === "paragraph" ? pageStartSources.get(measure) : undefined;
function settleTextBoxClearance({
  blocks,
  settle
}) {
  const original = settle();
  const sourcesByParagraph = new Map;
  for (const [index, measure] of original.measures.entries()) {
    if (measure.kind !== "paragraph")
      continue;
    const sources = clearanceSources.get(measure);
    const block = blocks.at(index);
    if (sources && block)
      sourcesByParagraph.set(block.id, sources);
  }
  if (sourcesByParagraph.size === 0)
    return original;
  const boxPages = new Map;
  const clearedPageStarts = new Map;
  for (const page of original.layout.pages) {
    const opening = page.fragments.find((fragment) => fragment.kind !== "paragraph" || fragment.paginationRole !== "empty-carrier");
    if (opening?.kind === "paragraph" && opening.fromLine === 0) {
      const sources = sourcesByParagraph.get(opening.blockId);
      if (sources?.every((id) => {
        const boxPage = boxPages.get(id);
        return boxPage !== undefined && boxPage < page.number;
      })) {
        clearedPageStarts.set(opening.blockId, sources);
        for (const id of sources)
          boxPages.delete(id);
      }
    }
    for (const fragment of page.fragments) {
      if (fragment.kind === "textBox") {
        boxPages.set(fragment.blockId, page.number);
      }
    }
  }
  return clearedPageStarts.size === 0 ? original : settle(clearedPageStarts);
}
export {
  markTextBoxClearancePageStart,
  recordTextBoxClearance,
  settleTextBoxClearance,
  textBoxClearancePageSources
};
