// src/paged-layout/tableInsertButtonGeometry.ts
var tableInsertButtonOffset = (edge, viewportEdge, zoom, nudge) => (edge - viewportEdge) / (zoom || 1) - nudge;
export {
  tableInsertButtonOffset
};
