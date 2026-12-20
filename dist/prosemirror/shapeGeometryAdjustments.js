// src/prosemirror/shapeGeometryAdjustments.ts
var MAX_ADJUSTMENT_COUNT = 32;
var MAX_ADJUSTMENT_NAME_LENGTH = 64;
var MAX_ADJUSTMENT_FORMULA_LENGTH = 128;
var parseShapeGeometryAdjustments = (raw) => {
  if (!raw) {
    return;
  }
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length > MAX_ADJUSTMENT_COUNT) {
      return;
    }
    const adjustments = [];
    for (const item of parsed) {
      if (typeof item !== "object" || item === null || !("name" in item) || typeof item.name !== "string" || item.name.length === 0 || item.name.length > MAX_ADJUSTMENT_NAME_LENGTH || !("formula" in item) || typeof item.formula !== "string" || item.formula.length === 0 || item.formula.length > MAX_ADJUSTMENT_FORMULA_LENGTH) {
        return;
      }
      adjustments.push({ name: item.name, formula: item.formula });
    }
    return adjustments.length === 0 ? undefined : adjustments;
  } catch {
    return;
  }
};
export {
  parseShapeGeometryAdjustments
};
