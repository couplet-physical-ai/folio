// src/paged-layout/pageText.ts
var getPageTextFromLayout = ({
  layout,
  doc,
  page,
  projection
}) => {
  if (!layout || !Number.isInteger(page) || page < 1) {
    return null;
  }
  const layoutPage = layout.pages[page - 1];
  if (!layoutPage) {
    return null;
  }
  const viewDoc = projection?.type === "resolved" ? projection.doc : doc;
  const fragmentTexts = [];
  for (const fragment of layoutPage.fragments) {
    if (typeof fragment.pmStart !== "number" || typeof fragment.pmEnd !== "number") {
      continue;
    }
    const from = projection?.type === "resolved" ? projection.toView(fragment.pmStart, 1) : fragment.pmStart;
    const to = projection?.type === "resolved" ? projection.toView(fragment.pmEnd, -1) : fragment.pmEnd;
    fragmentTexts.push(viewDoc.textBetween(from, to, `
`));
  }
  return fragmentTexts.join(`
`);
};
export {
  getPageTextFromLayout
};
