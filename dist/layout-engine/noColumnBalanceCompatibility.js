// src/layout-engine/noColumnBalanceCompatibility.ts
var columnBalancingForCompatibility = (noColumnBalance, compatibilityMode) => noColumnBalance === true && (compatibilityMode === undefined || compatibilityMode < 15) ? "natural" : "balanced";
export {
  columnBalancingForCompatibility
};
