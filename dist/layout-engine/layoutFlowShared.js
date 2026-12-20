// src/layout-engine/layoutFlowShared.ts
var RENDERED_BREAK_REFLOW_TOLERANCE_LINES = 3;
function projectedFootnoteReserveGrowth(state, additionalDemandHeight, separatorHeight) {
  const separator = additionalDemandHeight > 0 && state.footnoteDemandHeight === 0 ? separatorHeight : 0;
  const projectedDemand = state.footnoteDemandHeight + additionalDemandHeight + separator;
  return Math.max(state.footnoteHeightFloor, projectedDemand) - state.footnoteHeight;
}
export {
  RENDERED_BREAK_REFLOW_TOLERANCE_LINES,
  projectedFootnoteReserveGrowth
};
