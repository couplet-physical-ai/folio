// src/layout-engine/anchorLayoutInCellCompatibility.ts
var FIRST_ALWAYS_IN_CELL_COMPATIBILITY_MODE = 15;
var resolveAnchorLayoutInCellCompatibility = (compatibilityMode) => compatibilityMode !== undefined && compatibilityMode >= FIRST_ALWAYS_IN_CELL_COMPATIBILITY_MODE;
export {
  resolveAnchorLayoutInCellCompatibility
};
