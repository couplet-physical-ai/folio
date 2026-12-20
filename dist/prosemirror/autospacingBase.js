// src/prosemirror/autospacingBase.ts
function normalizeAutospacingBaseValue(value) {
  return typeof value === "number" ? value : null;
}
function setAutospacingBaseValue(base, side, value) {
  base[side] = normalizeAutospacingBaseValue(value);
}
function hasAutospacingBaseSide(base, side) {
  return base !== undefined && base !== null && Object.hasOwn(base, side);
}
function autospacingMatchesBase(base, side, currentValue) {
  if (!hasAutospacingBaseSide(base, side)) {
    return false;
  }
  return normalizeAutospacingBaseValue(currentValue) === (base?.[side] ?? null);
}
export {
  autospacingMatchesBase,
  hasAutospacingBaseSide,
  normalizeAutospacingBaseValue,
  setAutospacingBaseValue
};
