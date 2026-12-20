// src/layout-painter/tableRowPaintGeometry.ts
var CSS_PIXEL_ROUNDING_EPSILON = 0.000001;
var ownedRowBottomBorderOffsets = ({
  origin,
  rowHeights,
  snapAfterRow
}) => {
  const offsets = [];
  let boundary = origin;
  for (let rowIndex = 0;rowIndex < rowHeights.length; rowIndex++) {
    boundary += rowHeights[rowIndex] ?? 0;
    if (rowIndex === rowHeights.length - 1 || snapAfterRow[rowIndex] !== true) {
      offsets.push(0);
      continue;
    }
    offsets.push(Math.ceil(boundary - CSS_PIXEL_ROUNDING_EPSILON) - boundary);
  }
  return offsets;
};
export {
  ownedRowBottomBorderOffsets
};
