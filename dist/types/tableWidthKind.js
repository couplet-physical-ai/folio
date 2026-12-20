// src/types/tableWidthKind.ts
var TABLE_WIDTH_KIND = {
  auto: "automatic",
  nil: "unspecified",
  dxa: "twips",
  pct: "percentage"
};
var readTableWidthKind = (type) => type === undefined ? "unspecified" : TABLE_WIDTH_KIND[type];
export {
  readTableWidthKind
};
