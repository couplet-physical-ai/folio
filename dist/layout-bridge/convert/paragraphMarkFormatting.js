// src/layout-bridge/convert/paragraphMarkFormatting.ts
import {
  resolveParagraphBodyRunFormatting
} from "../../prosemirror/runStyleFormatting.js";
import { cascadeStyleTextFormatting } from "../../prosemirror/styles/styleToggleCascade.js";
import { mergeTextFormatting } from "../../utils/textFormattingMerge.js";
var markCharacterStyleFormatting = (mark, styleResolver) => {
  const styleId = mark?.styleId;
  if (styleId === undefined || styleResolver.getStyle(styleId)?.type !== "character") {
    return;
  }
  return styleResolver.getRunStyleOwnProperties(styleId);
};
var resolveParagraphMarkOwnFormatting = (mark, styleResolver) => {
  const characterStyle = markCharacterStyleFormatting(mark, styleResolver);
  if (characterStyle === undefined) {
    return mark;
  }
  return cascadeStyleTextFormatting([
    { formatting: characterStyle, type: "style" },
    { formatting: mark, type: "direct" }
  ]).formatting;
};
var resolveParagraphMarkFormatting = (pmAttrs, styleResolver) => {
  const mark = pmAttrs._originalFormatting?.runProperties;
  const { baseFormatting, baseToggleCascade } = resolveParagraphBodyRunFormatting({
    styleId: pmAttrs.styleId ?? undefined,
    styleResolver,
    tableRunFormatting: pmAttrs._tableRunFormatting
  });
  const characterStyle = markCharacterStyleFormatting(mark, styleResolver);
  return cascadeStyleTextFormatting([
    { cascade: baseToggleCascade, type: "carried" },
    { formatting: characterStyle, type: "style" },
    { formatting: mark, type: "direct" }
  ], {
    ordinaryFormatting: mergeTextFormatting(mergeTextFormatting(baseFormatting, characterStyle), mark)
  }).formatting;
};
export {
  resolveParagraphMarkFormatting,
  resolveParagraphMarkOwnFormatting
};
