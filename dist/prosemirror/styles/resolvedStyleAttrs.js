// src/prosemirror/styles/resolvedStyleAttrs.ts
import { panic } from "better-result";
import {
  computeListRendering,
  numberingLevelHasMarkerSlot
} from "../../docx/numberingParser.js";
import { paragraphNumberingReference } from "../../docx/numberingReference.js";
import { paragraphIndentGroups } from "../../utils/paragraphFormattingMerge.js";
import { tableOfContentsStyleLevel } from "../../utils/tableOfContentsStyle.js";
import { setAutospacingBaseValue } from "../autospacingBase.js";
import { CLEARED_LIST_RENDERING_ATTRS } from "../listMarker.js";
import { listRenderingAttrPatch } from "../listRenderingAttrs.js";
import {
  effectiveParagraphNumbering,
  effectiveParagraphNumberingReference,
  paragraphNumberingAttr,
  paragraphNumberingSourcesFromBoundary
} from "../numberingAttr.js";
import { styleResolvedParagraphFormatting } from "../paragraphFormattingProvenance.js";
import {
  directParagraphIndentation,
  paragraphIndentationAttrPatch,
  paragraphIndentationFromFormatting,
  withDirectParagraphIndentation
} from "../paragraphIndentation.js";
function paragraphAttrsFromResolvedStyle(resolved, identity) {
  const ppr = resolved.paragraphFormatting;
  const runFormatting = resolved.runFormatting;
  const hasRunFormatting = !!runFormatting && Object.keys(runFormatting).length > 0;
  return {
    alignment: ppr?.alignment ?? null,
    alignmentFromStyle: ppr?.alignment,
    spaceBefore: ppr?.spaceBefore ?? null,
    spaceAfter: ppr?.spaceAfter ?? null,
    lineSpacing: ppr?.lineSpacing ?? null,
    lineSpacingRule: ppr?.lineSpacingRule ?? null,
    lineSpacingExplicit: null,
    snapToGrid: ppr?.snapToGrid ?? null,
    indentLeft: ppr?.indentLeft ?? null,
    indentRight: ppr?.indentRight ?? null,
    indentFirstLine: ppr?.indentFirstLine ?? null,
    hangingIndent: ppr?.hangingIndent ?? null,
    contextualSpacing: ppr?.contextualSpacing ?? null,
    keepNext: ppr?.keepNext ?? null,
    keepLines: ppr?.keepLines ?? null,
    pageBreakBefore: ppr?.pageBreakBefore ?? null,
    outlineLevel: ppr?.outlineLevel ?? null,
    borders: ppr?.borders ?? null,
    defaultTextFormatting: hasRunFormatting ? runFormatting : null,
    _resolvedFormatting: styleResolvedParagraphFormatting(ppr),
    _styleResolvedFormatting: styleResolvedParagraphFormatting(ppr),
    _autospacingBase: autospacingBaseFromResolvedParagraphFormatting(ppr),
    _tableOfContentsLevel: tableOfContentsStyleLevel(identity) ?? null
  };
}
function autospacingBaseFromResolvedParagraphFormatting(ppr) {
  const base = {};
  if (ppr?.beforeAutospacing) {
    setAutospacingBaseValue(base, "before", ppr.spaceBefore);
  }
  if (ppr?.afterAutospacing) {
    setAutospacingBaseValue(base, "after", ppr.spaceAfter);
  }
  return Object.keys(base).length > 0 ? base : null;
}
function listAttrsFromResolvedStyle(resolved, numbering) {
  const numPr = resolved.paragraphFormatting?.numPr;
  if (numPr?.kind !== "reference") {
    return null;
  }
  const { numId, ilvl = 0 } = numPr;
  const attrs = {
    ...listAttrsFromNumbering({ numId, ilvl }, numbering),
    numPr: null
  };
  attrs.numPrFromStyle = paragraphNumberingAttr(paragraphNumberingReference({ numId, ilvl }));
  Object.assign(attrs, listIndentationProvenancePatch({
    direct: undefined,
    styleFormatting: resolved.paragraphFormatting,
    numberingSource: "style",
    numPr: { numId, ilvl },
    numbering
  }));
  for (const key of ["indentLeft", "indentRight", "indentFirstLine"]) {
    if (attrs[key] == null)
      Reflect.deleteProperty(attrs, key);
  }
  if (attrs.indentFirstLine === undefined && resolved.paragraphFormatting?.hangingIndent === undefined) {
    Reflect.deleteProperty(attrs, "hangingIndent");
  }
  return attrs;
}
function listAttrsFromNumbering(numPr, numbering) {
  const targetNumPr = { numId: numPr.numId, ilvl: numPr.ilvl };
  const rendering = numbering ? computeListRendering(targetNumPr, numbering) : null;
  return {
    ...CLEARED_LIST_RENDERING_ATTRS,
    numPr: paragraphNumberingAttr(paragraphNumberingReference(targetNumPr)),
    ...rendering && listRenderingAttrPatch(rendering)
  };
}
function listLevelIndentAttrPatch(stated, numPr, numbering) {
  const level = numbering?.getLevel(numPr.numId, numPr.ilvl);
  if (!level?.pPr) {
    return {};
  }
  const patch = {};
  if (!stated?.left && level.pPr.indentLeft !== undefined) {
    patch.indentLeft = level.pPr.indentLeft;
  }
  if (!stated?.firstLine && numberingLevelHasMarkerSlot(level)) {
    if (level.pPr.indentFirstLine !== undefined) {
      patch.indentFirstLine = level.pPr.indentFirstLine;
    }
    if (level.pPr.hangingIndent !== undefined) {
      patch.hangingIndent = level.pPr.hangingIndent;
    }
  }
  return patch;
}
function listIndentationLayers({
  styleFormatting,
  numberingSource,
  numPr,
  numbering
}) {
  const style = {
    ...styleResolvedParagraphFormatting(styleFormatting),
    ...styleFormatting?.hangingIndent === undefined ? {} : { hangingIndent: styleFormatting.hangingIndent }
  };
  const level = numPr === undefined ? {} : listLevelIndentAttrPatch(numberingSource === "style" ? style.numberingStyleIndentOverrides ?? paragraphIndentGroups(style) : undefined, numPr, numbering);
  if (level.indentLeft === 0 && style.indentLeft === undefined) {
    Reflect.deleteProperty(level, "indentLeft");
  }
  if (level.indentFirstLine === 0 && style.indentFirstLine === undefined && style.hangingIndent === undefined) {
    Reflect.deleteProperty(level, "indentFirstLine");
    Reflect.deleteProperty(level, "hangingIndent");
  }
  return { style, level };
}
var listLevelModelIndentation = (options) => listIndentationLayers(options).level;
function listIndentationProvenancePatch({
  direct,
  ...layers
}) {
  const { style, level } = listIndentationLayers(layers);
  const resolved = { ...style, ...level };
  return {
    ...paragraphIndentationAttrPatch({
      direct,
      inherited: paragraphIndentationFromFormatting(resolved)
    }),
    _resolvedFormatting: Object.keys(resolved).length === 0 ? null : resolved,
    _styleResolvedFormatting: Object.keys(style).length === 0 ? null : style
  };
}
function listLevelIndentRemovalPatch(attrs, numbering) {
  if (effectiveParagraphNumbering(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }))?.kind !== "reference") {
    return {};
  }
  const direct = directParagraphIndentation(attrs);
  return {
    ...listIndentationProvenancePatch({
      direct,
      styleFormatting: attrs._styleResolvedFormatting,
      numberingSource: "paragraph",
      numPr: undefined,
      numbering
    }),
    _originalFormatting: withDirectParagraphIndentation(attrs._originalFormatting, direct) ?? null
  };
}
function listLevelAttrPatch(attrs, ilvl, numbering) {
  const reference = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }));
  if (reference === undefined) {
    panic("Cannot change list level without an effective numbering reference");
  }
  const numPr = { numId: reference.numId, ilvl };
  const direct = directParagraphIndentation(attrs);
  return {
    ...listAttrsFromNumbering(numPr, numbering),
    ...attrs.numPr?.kind !== "reference" && attrs.numPrFromStyle?.kind === "reference" ? {
      numPr: paragraphNumberingAttr({
        kind: "levelOnly",
        ilvl: numPr.ilvl
      })
    } : {},
    listImplicitChildLevelAdvances: attrs.listImplicitChildLevelAdvances ?? null,
    ...listIndentationProvenancePatch({
      direct,
      styleFormatting: attrs._styleResolvedFormatting,
      numberingSource: attrs.numPr?.kind === "reference" || attrs.numPrFromStyle == null ? "paragraph" : "style",
      numPr,
      numbering
    }),
    _originalFormatting: withDirectParagraphIndentation(attrs._originalFormatting, direct) ?? null
  };
}
export {
  listAttrsFromNumbering,
  listAttrsFromResolvedStyle,
  listIndentationProvenancePatch,
  listLevelAttrPatch,
  listLevelIndentRemovalPatch,
  listLevelModelIndentation,
  paragraphAttrsFromResolvedStyle
};
