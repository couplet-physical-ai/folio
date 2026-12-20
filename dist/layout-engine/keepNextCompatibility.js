// src/layout-engine/keepNextCompatibility.ts
var FIRST_SPLIT_NEAREST_KEEP_NEXT_COMPATIBILITY_MODE = 15;
var keepNextOverflowForCompatibility = (compatibilityMode) => compatibilityMode !== undefined && compatibilityMode >= FIRST_SPLIT_NEAREST_KEEP_NEXT_COMPATIBILITY_MODE ? "split-nearest" : "move-chain";
export {
  keepNextOverflowForCompatibility
};
