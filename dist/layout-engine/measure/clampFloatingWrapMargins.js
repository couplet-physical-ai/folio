// src/layout-engine/measure/clampFloatingWrapMargins.ts
function clampFloatingWrapMargins(leftMargin, rightMargin, contentWidth) {
  const cw = Math.max(1, contentWidth);
  const lm = Math.max(0, leftMargin);
  const rm = Math.max(0, rightMargin);
  if (lm >= cw || rm >= cw || lm + rm >= cw) {
    return { leftMargin: 0, rightMargin: 0 };
  }
  return { leftMargin: lm, rightMargin: rm };
}
export {
  clampFloatingWrapMargins
};
