// src/types/wrap.ts
var FLOATING_WRAP_TYPES = new Set([
  "square",
  "tight",
  "through",
  "topAndBottom",
  "behind",
  "inFront"
]);
var TEXT_WRAPPING_TYPES = new Set(["square", "tight", "through"]);
function isFloatingWrapType(wrapType) {
  return wrapType !== undefined && FLOATING_WRAP_TYPES.has(wrapType);
}
function isWrapNone(wrapType) {
  return wrapType === "behind" || wrapType === "inFront";
}
function wrapsAroundText(wrapType) {
  return wrapType !== undefined && TEXT_WRAPPING_TYPES.has(wrapType);
}
export {
  isFloatingWrapType,
  isWrapNone,
  wrapsAroundText
};
