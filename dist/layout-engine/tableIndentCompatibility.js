// src/layout-engine/tableIndentCompatibility.ts
var FIRST_BORDER_EDGE_INDENT_COMPATIBILITY_MODE = 15;
var resolveTableIndentCompatibility = (compatibilityMode) => compatibilityMode !== undefined && compatibilityMode >= FIRST_BORDER_EDGE_INDENT_COMPATIBILITY_MODE ? undefined : { type: "legacy" };
var resolveTableSideBorderAlignment = (compatibilityMode) => compatibilityMode !== undefined && compatibilityMode >= FIRST_BORDER_EDGE_INDENT_COMPATIBILITY_MODE ? "gridCenter" : undefined;
export {
  resolveTableIndentCompatibility,
  resolveTableSideBorderAlignment
};
