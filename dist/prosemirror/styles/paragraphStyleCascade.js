// src/prosemirror/styles/paragraphStyleCascade.ts
import { paragraphNumberingReferenceId } from "../../docx/numberingReference.js";
import {
  mergeParagraphFormatting,
  mergeParagraphTabStops
} from "../../utils/paragraphFormattingMerge.js";
import { mergeTextFormatting } from "../../utils/textFormattingMerge.js";
import { paragraphNumberingAttr } from "../numberingAttr.js";
import { directionFromBidi } from "../paragraphDirection.js";
import { styleResolvedParagraphFormatting } from "../paragraphFormattingProvenance.js";
import { lineSpacingProvenanceFromSpacing } from "../paragraphSpacing.js";
import { stripParagraphMarkOnlyFormatting } from "../runStyleFormatting.js";
import { cascadeStyleTextFormatting } from "./styleToggleCascade.js";
function resolveRunFormattingWithoutDefaults(formatting, styleResolver) {
  if (!formatting || !styleResolver) {
    return formatting;
  }
  const characterStyleFormatting = formatting.styleId ? styleResolver.getRunStyleOwnProperties(formatting.styleId) : undefined;
  return cascadeStyleTextFormatting([
    { formatting: characterStyleFormatting, type: "style" },
    { formatting, type: "direct" }
  ]).formatting;
}
function resolveParagraphDefaultTextFormatting(styleId, formatting, styleResolver, options = {}) {
  const style = styleId ? styleResolver.getStyle(styleId) ?? styleResolver.getDefaultParagraphStyle() : styleResolver.getDefaultParagraphStyle();
  const paragraphStyleRpr = style?.type === "paragraph" ? style.rPr : undefined;
  const rawParagraphMarkRpr = options.includeParagraphMarkRunProperties === false ? undefined : formatting?.runProperties;
  const paragraphRunProperties = rawParagraphMarkRpr ? stripParagraphMarkOnlyFormatting(resolveRunFormattingWithoutDefaults(rawParagraphMarkRpr, styleResolver) ?? {}) : undefined;
  const orderedBodyToggleFormatting = cascadeStyleTextFormatting([
    { formatting: styleResolver.getDocDefaults()?.rPr, type: "defaults" },
    { formatting: paragraphStyleRpr, type: "style" },
    {
      formatting: styleResolver.getDefaultCharacterStyle()?.rPr,
      type: "style"
    }
  ], {
    ordinaryFormatting: mergeTextFormatting(mergeTextFormatting(styleResolver.getDocDefaults()?.rPr, styleResolver.getDefaultCharacterStyle()?.rPr), paragraphStyleRpr)
  });
  const bodyRunDefaults = orderedBodyToggleFormatting.formatting;
  return cascadeStyleTextFormatting([
    { cascade: orderedBodyToggleFormatting, type: "carried" },
    { formatting: paragraphRunProperties, type: "direct" }
  ], {
    ordinaryFormatting: mergeTextFormatting(bodyRunDefaults, paragraphRunProperties)
  }).formatting;
}
function paragraphStyleCascadeAttrs({
  styleId,
  formatting,
  styleResolver,
  tableParagraphOverlay,
  includeParagraphMarkRunProperties
}) {
  const attrs = {};
  const set = (key, val) => {
    if (val !== undefined) {
      attrs[key] = val;
    }
  };
  const resolved = styleResolver.resolveParagraphStyleInTable(styleId, tableParagraphOverlay);
  const stylePpr = resolved.paragraphFormatting;
  const resolvedFormatting = styleResolvedParagraphFormatting(stylePpr);
  if (resolvedFormatting) {
    attrs._resolvedFormatting = resolvedFormatting;
    attrs._styleResolvedFormatting = resolvedFormatting;
  }
  set("alignment", formatting?.alignment ?? stylePpr?.alignment);
  set("alignmentFromStyle", stylePpr?.alignment);
  set("spaceBefore", formatting?.spaceBefore ?? stylePpr?.spaceBefore);
  set("spaceAfter", formatting?.spaceAfter ?? stylePpr?.spaceAfter);
  set("lineSpacing", formatting?.lineSpacing ?? stylePpr?.lineSpacing);
  set("lineSpacingRule", formatting?.lineSpacingRule ?? stylePpr?.lineSpacingRule);
  set("lineSpacingExplicit", lineSpacingProvenanceFromSpacing(formatting));
  set("snapToGrid", formatting?.snapToGrid ?? stylePpr?.snapToGrid);
  set("spacingExplicit", formatting?.spacingExplicit);
  const paragraphStyle = styleId ? styleResolver.getStyle(styleId) ?? styleResolver.getDefaultParagraphStyle() : styleResolver.getDefaultParagraphStyle();
  const docDefaultSpacing = styleResolver.getDocDefaults()?.pPr;
  const spacingFromStyle = {};
  if (formatting?.spaceBefore === undefined && stylePpr?.spaceBefore !== undefined) {
    spacingFromStyle.before = true;
  }
  if (formatting?.spaceAfter === undefined && stylePpr?.spaceAfter !== undefined) {
    spacingFromStyle.after = true;
  }
  if (spacingFromStyle.before || spacingFromStyle.after) {
    attrs.spacingFromImplicitDefaultStyle = spacingFromStyle;
  }
  const spacingFromDocDefaults = {};
  if (formatting?.spaceBefore === undefined && tableParagraphOverlay?.spaceBefore === undefined && paragraphStyle?.pPr?.spaceBefore === undefined && docDefaultSpacing?.spaceBefore !== undefined) {
    spacingFromDocDefaults.before = true;
  }
  if (formatting?.spaceAfter === undefined && tableParagraphOverlay?.spaceAfter === undefined && paragraphStyle?.pPr?.spaceAfter === undefined && docDefaultSpacing?.spaceAfter !== undefined) {
    spacingFromDocDefaults.after = true;
  }
  if (spacingFromDocDefaults.before || spacingFromDocDefaults.after) {
    attrs.spacingFromDocDefaults = spacingFromDocDefaults;
  }
  const numberingRemoved = formatting?.numPr?.kind === "none" && paragraphNumberingReferenceId(stylePpr?.numPr) !== undefined;
  const numberingStyleIndent = numberingRemoved ? undefined : stylePpr;
  const effectiveIndent = mergeParagraphFormatting(numberingStyleIndent, formatting);
  set("indentLeft", effectiveIndent?.indentLeft);
  set("indentRight", formatting?.indentRight ?? stylePpr?.indentRight);
  set("indentFirstLine", effectiveIndent?.indentFirstLine);
  set("hangingIndent", effectiveIndent?.hangingIndent);
  set("borders", formatting?.borders ?? stylePpr?.borders);
  set("shading", formatting?.shading ?? stylePpr?.shading);
  set("tabs", mergeParagraphTabStops(stylePpr?.tabs, formatting?.tabs));
  set("kinsoku", formatting?.kinsoku ?? stylePpr?.kinsoku);
  set("autoSpaceDE", formatting?.autoSpaceDE ?? stylePpr?.autoSpaceDE);
  set("autoSpaceDN", formatting?.autoSpaceDN ?? stylePpr?.autoSpaceDN);
  set("overflowPunctuation", formatting?.overflowPunctuation ?? stylePpr?.overflowPunctuation);
  set("suppressAutoHyphens", formatting?.suppressAutoHyphens ?? stylePpr?.suppressAutoHyphens);
  set("pageBreakBefore", formatting?.pageBreakBefore ?? stylePpr?.pageBreakBefore);
  set("keepNext", formatting?.keepNext ?? stylePpr?.keepNext);
  set("keepLines", formatting?.keepLines ?? stylePpr?.keepLines);
  set("widowControl", formatting?.widowControl ?? stylePpr?.widowControl);
  set("contextualSpacing", formatting?.contextualSpacing ?? stylePpr?.contextualSpacing);
  set("runInWithNext", formatting?.runInWithNext ?? stylePpr?.runInWithNext);
  set("outlineLevel", formatting?.outlineLevel ?? stylePpr?.outlineLevel);
  set("direction", directionFromBidi(formatting?.bidi ?? stylePpr?.bidi));
  set("defaultTextFormatting", resolveParagraphDefaultTextFormatting(styleId, formatting, styleResolver, {
    includeParagraphMarkRunProperties
  }));
  const styleNumbering = stylePpr?.numPr;
  if (styleNumbering?.kind === "reference" && (formatting?.numPr === undefined || formatting.numPr.kind === "levelOnly")) {
    attrs.numPrFromStyle = paragraphNumberingAttr(styleNumbering);
  }
  return { attrs, stylePpr };
}
function extractTableParagraphOverlay(pPr) {
  if (!pPr) {
    return;
  }
  const overlay = {
    ...pPr.spaceBefore === undefined ? {} : { spaceBefore: pPr.spaceBefore },
    ...pPr.spaceAfter === undefined ? {} : { spaceAfter: pPr.spaceAfter },
    ...pPr.lineSpacing === undefined ? {} : { lineSpacing: pPr.lineSpacing },
    ...pPr.lineSpacingRule === undefined ? {} : { lineSpacingRule: pPr.lineSpacingRule },
    ...pPr.contextualSpacing === undefined ? {} : { contextualSpacing: pPr.contextualSpacing },
    ...pPr.frame === undefined ? {} : { frame: pPr.frame }
  };
  return Object.keys(overlay).length > 0 ? overlay : undefined;
}
function tableCellParagraphOverlay(styleResolver, tableStyleId, regions) {
  const style = (tableStyleId ? styleResolver.getStyle(tableStyleId) : undefined) ?? styleResolver.getDefaultTableStyle();
  if (!style) {
    return;
  }
  let overlay = extractTableParagraphOverlay(style.pPr);
  for (const region of regions) {
    const conditional = style.tblStylePr?.find(({ type }) => type === region);
    overlay = mergeParagraphFormatting(overlay, extractTableParagraphOverlay(conditional?.pPr));
  }
  return overlay;
}
export {
  extractTableParagraphOverlay,
  paragraphStyleCascadeAttrs,
  resolveParagraphDefaultTextFormatting,
  resolveRunFormattingWithoutDefaults,
  tableCellParagraphOverlay
};
