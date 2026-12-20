// src/layout-engine/bandSkip.ts
var bandSkipSpaceBefore = ({ bandSkipBefore = 0 }, { page, trailingSpacing }, reachedOn) => bandSkipBefore > 0 && page === reachedOn ? bandSkipBefore + trailingSpacing : 0;
export {
  bandSkipSpaceBefore
};
