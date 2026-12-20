// src/layout-painter/imageLayout.ts
import {
  IMAGE_CLASS_NAMES,
  LAYOUT_IMAGE_CLASSES
} from "../render-dom/imageClassNames.js";
import { hasPaintedStart } from "../utils/paintedPositions.js";
var IMAGE_HIT_SELECTOR = [
  `.${LAYOUT_IMAGE_CLASSES.pageFloatingImage}`,
  `.${LAYOUT_IMAGE_CLASSES.cellFloatingImage}`,
  `.${LAYOUT_IMAGE_CLASSES.blockImage}`,
  `.${LAYOUT_IMAGE_CLASSES.runImage}`,
  `.${IMAGE_CLASS_NAMES.image}`
].join(", ");
function findImageElement(target) {
  if (!(target instanceof HTMLElement)) {
    return null;
  }
  if (target.tagName === "IMG" && target.classList.contains(LAYOUT_IMAGE_CLASSES.runImage)) {
    return target;
  }
  const container = target.closest(IMAGE_HIT_SELECTOR);
  if (container && hasPaintedStart(container)) {
    return container;
  }
  return null;
}
function deriveLayoutChoice(wrapType, cssFloat) {
  if (wrapType === "inline") {
    return "inline";
  }
  if (wrapType === "behind") {
    return "behind";
  }
  if (wrapType === "inFront") {
    return "inFront";
  }
  if (wrapType === "square" || wrapType === "tight" || wrapType === "through") {
    return cssFloat === "right" ? "squareRight" : "squareLeft";
  }
  return null;
}
var IMAGE_LAYOUT_OPTIONS = [
  {
    choice: "inline",
    i18nLabelKey: "inLineWithText",
    i18nDescKey: "inLineWithText",
    iconHint: "inline"
  },
  {
    choice: "squareLeft",
    i18nLabelKey: "squareLeft",
    i18nDescKey: "squareLeft",
    iconHint: "squareLeft"
  },
  {
    choice: "squareRight",
    i18nLabelKey: "squareRight",
    i18nDescKey: "squareRight",
    iconHint: "squareRight"
  },
  {
    choice: "behind",
    i18nLabelKey: "behindText",
    i18nDescKey: "behindText",
    iconHint: "behind"
  },
  {
    choice: "inFront",
    i18nLabelKey: "inFrontOfText",
    i18nDescKey: "inFrontOfText",
    iconHint: "inFront"
  }
];
function isImageLayoutOptionEnabled(_option, _currentWrapType) {
  return true;
}
function buildBlockLookup(blocks, measures) {
  const lookup = new Map;
  for (let i = 0;i < blocks.length; i++) {
    const block = blocks[i];
    const measure = measures[i];
    if (block && measure) {
      lookup.set(String(block.id), { block, measure });
    }
  }
  return lookup;
}
export {
  IMAGE_LAYOUT_OPTIONS,
  buildBlockLookup,
  deriveLayoutChoice,
  findImageElement,
  isImageLayoutOptionEnabled
};
