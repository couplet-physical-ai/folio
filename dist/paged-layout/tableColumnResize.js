// src/paged-layout/tableColumnResize.ts
var resizeColumnPair = (left, right, deltaTwips, bidi, minWidth) => {
  const signedDelta = bidi ? -deltaTwips : deltaTwips;
  const newLeft = left + signedDelta;
  const newRight = right - signedDelta;
  if (newLeft >= minWidth && newRight >= minWidth) {
    return { left: newLeft, right: newRight };
  }
  return { left, right };
};
export {
  resizeColumnPair
};
