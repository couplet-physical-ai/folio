// src/layout-painter/renderUtils.ts
import {
  isFloatingImageRun,
  isTextWrappingFloatingImageRun
} from "../layout-engine/types.js";
import { resolveImageLineAlign } from "../utils/paragraphInlineLayout.js";
function emuToPixels(emu) {
  if (emu === undefined) {
    return 0;
  }
  return Math.round(emu * 96 / 914400);
}
export {
  emuToPixels,
  isFloatingImageRun,
  isTextWrappingFloatingImageRun,
  resolveImageLineAlign
};
