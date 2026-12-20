// src/fields/sectionPageCounts.ts
function buildSectionPageCounts(pages) {
  const counts = new Map;
  for (const page of pages) {
    const index = page.sectionIndex ?? 0;
    counts.set(index, (counts.get(index) ?? 0) + 1);
  }
  return counts;
}
export {
  buildSectionPageCounts
};
