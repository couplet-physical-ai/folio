// src/layout-engine/measure/hyperlinkInstance.ts
var hyperlinkInstanceIndexes = new WeakMap;
var setHyperlinkInstanceIndex = (hyperlink, instanceIndex) => {
  hyperlinkInstanceIndexes.set(hyperlink, instanceIndex);
};
var getHyperlinkInstanceIndex = (hyperlink) => hyperlinkInstanceIndexes.get(hyperlink);
export {
  getHyperlinkInstanceIndex,
  setHyperlinkInstanceIndex
};
