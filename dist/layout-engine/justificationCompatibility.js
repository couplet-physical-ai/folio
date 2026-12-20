// src/layout-engine/justificationCompatibility.ts
var FIRST_MODERN_JUSTIFICATION_COMPATIBILITY_MODE = 15;
var resolveJustificationCompatibility = (compatibilityMode) => compatibilityMode !== undefined && compatibilityMode >= FIRST_MODERN_JUSTIFICATION_COMPATIBILITY_MODE ? undefined : { type: "legacy" };
export {
  resolveJustificationCompatibility
};
