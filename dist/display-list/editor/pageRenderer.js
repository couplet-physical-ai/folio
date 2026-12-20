// src/display-list/editor/pageRenderer.ts
var PAGE_RENDERER = {
  legacy: "legacy",
  displayList: "display-list"
};
var isPageRendererName = (value) => value === PAGE_RENDERER.legacy || value === PAGE_RENDERER.displayList;
var displayListFurnitureFrom = (options) => ({
  ...options.documentFontFacts ? { documentFontFacts: options.documentFontFacts } : {},
  ...options.embeddedFontFamilyMap ? { embeddedFontFamilyMap: options.embeddedFontFamilyMap } : {},
  ...options.pageBorders === undefined ? {} : { pageBorders: options.pageBorders },
  ...options.theme === undefined ? {} : { theme: options.theme },
  ...options.watermark === undefined ? {} : { watermark: options.watermark },
  ...options.watermarkByHeaderRId === undefined ? {} : { watermarkByHeaderRId: options.watermarkByHeaderRId },
  ...options.watermarkImageSrc === undefined ? {} : { watermarkImageSrc: options.watermarkImageSrc },
  ...options.headerContent === undefined ? {} : { headerContent: options.headerContent },
  ...options.footerContent === undefined ? {} : { footerContent: options.footerContent },
  ...options.headerContentByRId === undefined ? {} : { headerContentByRId: options.headerContentByRId },
  ...options.footerContentByRId === undefined ? {} : { footerContentByRId: options.footerContentByRId },
  ...options.runningStyleReferences === undefined ? {} : { runningStyleReferences: options.runningStyleReferences },
  ...options.firstPageHeaderContent === undefined ? {} : { firstPageHeaderContent: options.firstPageHeaderContent },
  ...options.firstPageFooterContent === undefined ? {} : { firstPageFooterContent: options.firstPageFooterContent },
  ...options.titlePg === undefined ? {} : { titlePg: options.titlePg },
  ...options.headerDistance === undefined ? {} : { headerDistancePx: options.headerDistance },
  ...options.footerDistance === undefined ? {} : { footerDistancePx: options.footerDistance }
});
export {
  PAGE_RENDERER,
  displayListFurnitureFrom,
  isPageRendererName
};
