// src/layout-engine/tableHeaderCompatibility.ts
var FIRST_WHOLE_HEADER_GROUP_COMPATIBILITY_MODE = 15;
var tableHeaderGroupStartForCompatibility = (compatibilityMode) => compatibilityMode !== undefined && compatibilityMode >= FIRST_WHOLE_HEADER_GROUP_COMPATIBILITY_MODE ? "keep-together" : "allow-breaks";
export {
  tableHeaderGroupStartForCompatibility
};
