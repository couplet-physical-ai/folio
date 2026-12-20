// src/layout-engine/paragraphStartBreakCompatibility.ts
var FIRST_PARAGRAPH_START_BREAK_DROPS_SPACING_COMPATIBILITY_MODE = 15;
var paragraphStartBreakSpacingForCompatibility = (compatibilityMode) => compatibilityMode !== undefined && compatibilityMode >= FIRST_PARAGRAPH_START_BREAK_DROPS_SPACING_COMPATIBILITY_MODE ? "drop" : "keep";
export {
  paragraphStartBreakSpacingForCompatibility
};
