// src/prosemirror/runStyleFormatting.ts
import {
  mergeTextFormatting,
  STYLE_TOGGLE_KEYS
} from "../utils/textFormattingMerge.js";
import { expectCharacterStyleMarkAttrs, expectParagraphAttrs } from "./attrs/index.js";
import {
  cascadeStyleFromResolvedBase,
  cascadeStyleTextFormatting
} from "./styles/styleToggleCascade.js";
var hasDirectRunFormatting = (formatting) => {
  if (!formatting) {
    return false;
  }
  return Object.entries(formatting).some(([property, value]) => property !== "styleId" && value !== undefined);
};
function stripParagraphMarkOnlyFormatting(formatting) {
  const {
    allCaps: _allCaps,
    highlight: _highlight,
    shading: _shading,
    smallCaps: _smallCaps,
    vertAlign: _vertAlign,
    preserved: _preserved,
    ...formattingForBody
  } = formatting;
  return Object.keys(formattingForBody).length > 0 ? formattingForBody : undefined;
}
var withoutFontFamily = (formatting) => {
  if (!formatting?.fontFamily) {
    return formatting;
  }
  const { fontFamily: _fontFamily, ...withoutFont } = formatting;
  return Object.keys(withoutFont).length > 0 ? withoutFont : undefined;
};
var paragraphStyleFontFamily = (styleId, styleResolver) => {
  let style = (styleId ? styleResolver.getStyle(styleId) : undefined) ?? styleResolver.getDefaultParagraphStyle();
  const visited = new Set;
  const styleChain = [];
  while (style?.type === "paragraph" && !visited.has(style.styleId)) {
    visited.add(style.styleId);
    if (style.rPr?.fontFamily) {
      styleChain.push({ fontFamily: style.rPr.fontFamily });
    }
    style = style.basedOn ? styleResolver.getStyle(style.basedOn) : undefined;
  }
  let formatting;
  for (const styleFormatting of styleChain.toReversed()) {
    formatting = mergeTextFormatting(formatting, styleFormatting);
  }
  return formatting?.fontFamily;
};
var resolveParagraphBodyRunFormatting = ({
  styleId,
  styleResolver,
  tableRunFormatting
}) => {
  if (!styleResolver) {
    const defaultToggleCascade = cascadeStyleTextFormatting([{ formatting: tableRunFormatting, type: "style" }], { ordinaryFormatting: tableRunFormatting });
    return {
      baseFormatting: tableRunFormatting,
      baseToggleCascade: defaultToggleCascade,
      defaultFormatting: tableRunFormatting,
      defaultToggleCascade
    };
  }
  const resolved = styleResolver.resolveParagraphStyle(styleId);
  const styleRunFormatting = tableRunFormatting === undefined ? resolved.runFormatting : withoutFontFamily(resolved.runFormatting);
  const paragraphStyle = styleId ? styleResolver.getStyle(styleId) ?? styleResolver.getDefaultParagraphStyle() : styleResolver.getDefaultParagraphStyle();
  const paragraphStyleRunFormatting = paragraphStyle?.type === "paragraph" ? paragraphStyle.rPr : undefined;
  const ordinaryStyleFormatting = styleId === undefined ? mergeTextFormatting(styleRunFormatting, tableRunFormatting) : mergeTextFormatting(tableRunFormatting, styleRunFormatting);
  const orderedToggleFormatting = cascadeStyleTextFormatting([
    { formatting: styleResolver.getDocDefaults()?.rPr, type: "defaults" },
    { formatting: tableRunFormatting, type: "style" },
    { formatting: paragraphStyleRunFormatting, type: "style" }
  ], { ordinaryFormatting: ordinaryStyleFormatting });
  let baseRunFormatting = orderedToggleFormatting.formatting;
  const fontFamily = paragraphStyleFontFamily(styleId, styleResolver);
  if (fontFamily) {
    baseRunFormatting = mergeTextFormatting(baseRunFormatting, { fontFamily });
  }
  const defaultCharacterFormatting = styleResolver.getDefaultCharacterStyle()?.rPr;
  const defaultFormatting = mergeTextFormatting(defaultCharacterFormatting, baseRunFormatting);
  const defaultToggleCascade = cascadeStyleTextFormatting([
    { cascade: orderedToggleFormatting, type: "carried" },
    { formatting: defaultCharacterFormatting, type: "style" }
  ], { ordinaryFormatting: defaultFormatting });
  return {
    baseFormatting: baseRunFormatting,
    baseToggleCascade: orderedToggleFormatting,
    defaultFormatting,
    defaultToggleCascade
  };
};
var resolveParagraphInheritedRunFormatting = (options) => {
  const body = resolveParagraphBodyRunFormatting(options);
  const inheritedToggleCascade = cascadeStyleTextFormatting([{ cascade: body.defaultToggleCascade, type: "carried" }], { ordinaryFormatting: body.defaultFormatting });
  return {
    ...body,
    inheritedFormatting: inheritedToggleCascade.formatting,
    inheritedToggleCascade
  };
};
var paragraphRunStyleContext = (paragraph, styleResolver) => {
  const attrs = expectParagraphAttrs(paragraph);
  return {
    baseParagraphFormatting: attrs._tableRunFormatting === undefined ? styleResolver?.resolveParagraphStyle(attrs.styleId).runFormatting : resolveParagraphBodyRunFormatting({
      styleId: attrs.styleId,
      tableRunFormatting: attrs._tableRunFormatting,
      styleResolver
    }).defaultFormatting,
    paragraphFormatting: attrs.defaultTextFormatting ?? undefined
  };
};
var paragraphFormattingForRun = ({
  context,
  marks
}) => {
  if (!marks.some(({ type }) => type.name === "runFormattingOverride" || type.name === "characterStyle")) {
    return context.paragraphFormatting;
  }
  return context.baseParagraphFormatting;
};
var paragraphRunStyleContextAt = ({
  doc,
  pos,
  styleResolver
}) => {
  const resolved = doc.resolve(pos);
  for (let depth = resolved.depth;depth >= 0; depth--) {
    const ancestor = resolved.node(depth);
    if (ancestor.type.name === "paragraph") {
      return paragraphRunStyleContext(ancestor, styleResolver);
    }
  }
  return nearestParagraphRunStyleContext(null, styleResolver);
};
var nearestParagraphRunStyleContext = (paragraph, styleResolver) => paragraph ? paragraphRunStyleContext(paragraph, styleResolver) : {
  baseParagraphFormatting: undefined,
  paragraphFormatting: undefined
};
var resolveEffectiveRunStyleFormatting = ({
  marks,
  paragraphFormatting,
  styleResolver
}) => {
  const characterStyle = marks.find(({ type }) => type.name === "characterStyle");
  const hasDirectFormattingCarrier = marks.some(({ type }) => type.name === "runFormattingOverride");
  let styleFormatting;
  if (characterStyle) {
    styleFormatting = styleResolver?.getRunStyleOwnProperties(expectCharacterStyleMarkAttrs(characterStyle).styleId);
  } else if (hasDirectFormattingCarrier) {
    styleFormatting = styleResolver?.getDefaultCharacterStyle()?.rPr;
  }
  if (!styleFormatting) {
    return paragraphFormatting;
  }
  const docDefaults = styleResolver?.getDocDefaults()?.rPr;
  const defaultsActiveProperties = STYLE_TOGGLE_KEYS.filter((property) => docDefaults?.[property] === true);
  return cascadeStyleFromResolvedBase({
    baseFormatting: paragraphFormatting,
    defaultsActiveProperties,
    styleFormatting
  });
};
export {
  hasDirectRunFormatting,
  nearestParagraphRunStyleContext,
  paragraphFormattingForRun,
  paragraphRunStyleContext,
  paragraphRunStyleContextAt,
  resolveEffectiveRunStyleFormatting,
  resolveParagraphBodyRunFormatting,
  resolveParagraphInheritedRunFormatting,
  stripParagraphMarkOnlyFormatting
};
