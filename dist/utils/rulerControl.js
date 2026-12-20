// src/utils/rulerControl.ts
import { TWIPS_PER_INCH } from "./units.js";
var TWIPS_PER_CM = 567;
var HORIZONTAL_RULER_HEIGHT_PX = 22;
var MIN_CONTENT_SIZE_TWIPS = 720;
function getHorizontalRulerBounds({
  pageWidth,
  leftMargin,
  rightMargin,
  leftIndent,
  rightIndent
}) {
  const content = pageWidth - leftMargin - rightMargin;
  return {
    leftMargin: {
      min: 0,
      max: pageWidth - rightMargin - MIN_CONTENT_SIZE_TWIPS
    },
    rightMargin: {
      min: 0,
      max: pageWidth - leftMargin - MIN_CONTENT_SIZE_TWIPS
    },
    firstLineIndent: {
      min: -leftIndent,
      max: content - leftIndent - rightIndent - MIN_CONTENT_SIZE_TWIPS
    },
    leftIndent: { min: 0, max: content - rightIndent - MIN_CONTENT_SIZE_TWIPS },
    rightIndent: { min: 0, max: content - leftIndent - MIN_CONTENT_SIZE_TWIPS }
  };
}
function getVerticalRulerBounds({
  pageHeight,
  topMargin,
  bottomMargin
}) {
  return {
    topMargin: {
      min: 0,
      max: pageHeight - bottomMargin - MIN_CONTENT_SIZE_TWIPS
    },
    bottomMargin: {
      min: 0,
      max: pageHeight - topMargin - MIN_CONTENT_SIZE_TWIPS
    }
  };
}
function clampRulerValue(value, { min, max }) {
  return Math.round(Math.max(min, Math.min(value, max)));
}
function createRulerControl({
  value,
  min,
  max,
  unit,
  onChange
}) {
  const minimum = Math.min(min, value);
  const maximum = Math.max(min, max, value);
  const step = unit === "inch" ? TWIPS_PER_INCH / 8 : TWIPS_PER_CM / 10;
  return {
    attributes: {
      role: onChange ? "slider" : undefined,
      tabIndex: onChange ? 0 : undefined,
      "aria-valuenow": onChange ? value : undefined,
      "aria-valuemin": onChange ? minimum : undefined,
      "aria-valuemax": onChange ? maximum : undefined,
      "aria-valuetext": onChange ? `${(value / (unit === "inch" ? TWIPS_PER_INCH : TWIPS_PER_CM)).toFixed(2)} ${unit === "inch" ? "in" : "cm"}` : undefined
    },
    onKeyDown(event) {
      if (!onChange || event.altKey || event.ctrlKey || event.metaKey)
        return;
      let next;
      switch (event.key) {
        case "ArrowRight":
        case "ArrowUp":
          next = value + step;
          break;
        case "ArrowLeft":
        case "ArrowDown":
          next = value - step;
          break;
        case "PageUp":
          next = value + step * 10;
          break;
        case "PageDown":
          next = value - step * 10;
          break;
        case "Home":
          next = minimum;
          break;
        case "End":
          next = maximum;
          break;
        default:
          return;
      }
      event.preventDefault();
      event.stopPropagation();
      const clamped = Math.round(Math.max(minimum, Math.min(maximum, next)));
      if (clamped !== value)
        onChange(clamped);
    }
  };
}
export {
  HORIZONTAL_RULER_HEIGHT_PX,
  clampRulerValue,
  createRulerControl,
  getHorizontalRulerBounds,
  getVerticalRulerBounds
};
