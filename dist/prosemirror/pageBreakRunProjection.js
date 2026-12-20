// src/prosemirror/pageBreakRunProjection.ts
import { expectParagraphAttrs } from "./attrs/index.js";
var PAGE_BREAK_RUN_PARAGRAPH_PROJECTION_MESSAGES = {
  borders: "A bordered paragraph is split at its explicit page-break run, so its border is drawn around each part",
  frame: "A framed paragraph is split at its explicit page-break run, so its frame applies to each part",
  outline: "An outline paragraph is split at its explicit page-break run, so each part carries the outline level",
  textBoxAnchor: "A text-box anchor following an explicit page-break run is hosted by the paragraph's first part"
};
var pageBreakRunParagraphProjectionDispositionForFeatures = ({
  attrs,
  effectiveFrame,
  textBoxAnchorAfterPageBreak
}) => {
  if (effectiveFrame !== undefined && effectiveFrame.dropCap !== "drop" && effectiveFrame.dropCap !== "margin") {
    return {
      status: "approximate",
      reason: "frame",
      message: PAGE_BREAK_RUN_PARAGRAPH_PROJECTION_MESSAGES.frame
    };
  }
  if (attrs.outlineLevel !== undefined) {
    return {
      status: "approximate",
      reason: "outline",
      message: PAGE_BREAK_RUN_PARAGRAPH_PROJECTION_MESSAGES.outline
    };
  }
  if (attrs.borders !== undefined && Object.values(attrs.borders).some((border) => border !== undefined)) {
    return {
      status: "approximate",
      reason: "borders",
      message: PAGE_BREAK_RUN_PARAGRAPH_PROJECTION_MESSAGES.borders
    };
  }
  if (textBoxAnchorAfterPageBreak) {
    return {
      status: "approximate",
      reason: "textBoxAnchor",
      message: PAGE_BREAK_RUN_PARAGRAPH_PROJECTION_MESSAGES.textBoxAnchor
    };
  }
  return { status: "exact" };
};
var pageBreakRunParagraphProjectionDisposition = (paragraph) => {
  const attrs = expectParagraphAttrs(paragraph);
  let firstPageBreakPos;
  let textBoxAnchorAfterPageBreak = false;
  paragraph.descendants((descendant, pos) => {
    if (descendant.type.name === "pageBreakRun") {
      firstPageBreakPos ??= pos;
      return false;
    }
    if (descendant.type.name === "textBoxAnchor" && firstPageBreakPos !== undefined) {
      textBoxAnchorAfterPageBreak = true;
      return false;
    }
    return !textBoxAnchorAfterPageBreak;
  });
  return pageBreakRunParagraphProjectionDispositionForFeatures({
    attrs,
    effectiveFrame: attrs._originalFormatting?.frame,
    textBoxAnchorAfterPageBreak
  });
};
export {
  pageBreakRunParagraphProjectionDisposition,
  pageBreakRunParagraphProjectionDispositionForFeatures
};
