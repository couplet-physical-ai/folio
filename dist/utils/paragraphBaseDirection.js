// src/utils/paragraphBaseDirection.ts
import { detectBaseDirection } from "./baseDirection.js";
var isDirectionalTextRun = (run) => run.kind === "text" || run.kind === "field";
var isRtlParagraph = (block) => {
  if (block.attrs?.bidi !== undefined) {
    return block.attrs.bidi;
  }
  const runs = block.runs.filter(isDirectionalTextRun);
  if (!runs.some(({ rtl }) => rtl === true)) {
    return false;
  }
  const text = runs.map((run) => run.kind === "text" ? run.text : run.fallback ?? "").join("");
  return detectBaseDirection(text) !== "ltr";
};
export {
  isRtlParagraph
};
