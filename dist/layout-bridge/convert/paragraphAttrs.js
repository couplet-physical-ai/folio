// src/layout-bridge/convert/paragraphAttrs.ts
import {
  bulletMarkerFontName,
  convertBulletToUnicode
} from "../../docx/bulletMarkers.js";
import {
  getFontAlternate
} from "../../fonts/fontAlternates.js";
import { autospacingMatchesBase } from "../../prosemirror/autospacingBase.js";
import {
  advanceVisibleListMarker
} from "../../prosemirror/listMarker.js";
import {
  effectiveParagraphNumberingReference,
  paragraphNumberingSourcesFromBoundary
} from "../../prosemirror/numberingAttr.js";
import {
  directionIsRtl,
  directionToBidi
} from "../../prosemirror/paragraphDirection.js";
import { mergeParagraphTabStops } from "../../utils/paragraphFormattingMerge.js";
import { AUTO_PARAGRAPH_SPACING_PX } from "../../utils/units.js";
import { convertBorderSpecToLayout } from "./flowBorders.js";
import { twipsToPixels } from "./flowConversionShared.js";
import {
  applyDeletedListMarkerAttrs,
  applyMarkerAllCaps,
  isAddedNumberingChange,
  isChangedNumberingChange,
  isRemovedNumberingChange,
  toListMarkerRevision
} from "./listMarkers.js";
import {
  listMarkerFormattingFor,
  resolveWesternThemeFont
} from "./textFormattingConversion.js";
var FLOW_ALIGNMENT_BY_PARAGRAPH_ALIGNMENT = {
  start: "start",
  end: "end",
  numTab: "start",
  left: "left",
  center: "center",
  right: "right",
  both: "justify",
  distribute: "justify",
  mediumKashida: "justify",
  highKashida: "justify",
  lowKashida: "justify",
  thaiDistribute: "justify"
};
var resolveFlowAlignment = (alignment, rightToLeft) => {
  const flow = FLOW_ALIGNMENT_BY_PARAGRAPH_ALIGNMENT[alignment];
  switch (flow) {
    case "start":
      return rightToLeft ? "right" : "left";
    case "end":
      return rightToLeft ? "left" : "right";
    default:
      return flow;
  }
};
function automaticAfter(pmAttrs, disabled) {
  return !disabled && autospacingMatchesBase(pmAttrs._autospacingBase, "after", pmAttrs.spaceAfter);
}
function spaceAfterPixels(pmAttrs, autoAfter) {
  if (autoAfter)
    return AUTO_PARAGRAPH_SPACING_PX;
  return typeof pmAttrs.spaceAfter === "number" ? twipsToPixels(pmAttrs.spaceAfter) : undefined;
}
function sectionMarkSpaceAfter(pmAttrs, doNotUseHTMLParagraphAutoSpacing) {
  return spaceAfterPixels(pmAttrs, automaticAfter(pmAttrs, doNotUseHTMLParagraphAutoSpacing)) ?? 0;
}
function convertParagraphAttrs(pmAttrs, { listCounterStreams, ...inputs }) {
  return paragraphAttrsWithListMarker(pmAttrs, advanceVisibleListMarker(pmAttrs, listCounterStreams).marker, inputs);
}
function paragraphAttrsWithListMarker(pmAttrs, listMarker, {
  theme,
  fontAlternates,
  defaultTabStopTwips,
  doNotUseHTMLParagraphAutoSpacing,
  paragraphMarkFormatting
}) {
  const attrs = {};
  if (pmAttrs.alignment) {
    attrs.alignment = resolveFlowAlignment(pmAttrs.alignment, directionIsRtl(pmAttrs.direction));
    if (pmAttrs.alignment === "distribute") {
      attrs.stretchesFinalLine = true;
    }
  }
  if (pmAttrs.outlineLevel !== undefined) {
    attrs.outlineLevel = pmAttrs.outlineLevel;
  }
  const spaceBefore = pmAttrs.spaceBefore;
  const autoAfter = automaticAfter(pmAttrs, doNotUseHTMLParagraphAutoSpacing);
  const after = spaceAfterPixels(pmAttrs, autoAfter);
  const lineSpacing = pmAttrs.lineSpacing;
  if (typeof pmAttrs.snapToGrid === "boolean") {
    attrs.snapToGrid = pmAttrs.snapToGrid;
  }
  const autoBefore = !doNotUseHTMLParagraphAutoSpacing && autospacingMatchesBase(pmAttrs._autospacingBase, "before", spaceBefore);
  if (autoBefore || after !== undefined || typeof spaceBefore === "number" || typeof lineSpacing === "number") {
    attrs.spacing = {};
    if (autoBefore) {
      attrs.spacing.before = AUTO_PARAGRAPH_SPACING_PX;
    } else if (typeof spaceBefore === "number") {
      attrs.spacing.before = twipsToPixels(spaceBefore);
    }
    if (after !== undefined)
      attrs.spacing.after = after;
    if (autoBefore || autoAfter) {
      attrs.automaticSpacing = {
        ...autoBefore ? { before: true } : {},
        ...autoAfter ? { after: true } : {}
      };
    }
    const pmSpacingExplicit = pmAttrs.spacingExplicit;
    const spacingFromDocDefaults = pmAttrs.spacingFromDocDefaults;
    const spacingFromImplicitDefaultStyle = pmAttrs.spacingFromImplicitDefaultStyle;
    const explicit = {};
    if (autoBefore || pmSpacingExplicit?.before || spacingFromDocDefaults?.before || spacingFromImplicitDefaultStyle?.before) {
      explicit.before = true;
    }
    if (autoAfter || pmSpacingExplicit?.after || spacingFromDocDefaults?.after || spacingFromImplicitDefaultStyle?.after) {
      explicit.after = true;
    }
    if (explicit.before !== undefined || explicit.after !== undefined) {
      attrs.spacingExplicit = explicit;
    }
    if (typeof lineSpacing === "number") {
      if (pmAttrs.lineSpacingRule === "exact" || pmAttrs.lineSpacingRule === "atLeast") {
        attrs.spacing.line = twipsToPixels(lineSpacing);
        attrs.spacing.lineUnit = "px";
        attrs.spacing.lineRule = pmAttrs.lineSpacingRule;
      } else {
        attrs.spacing.line = lineSpacing / 240;
        attrs.spacing.lineUnit = "multiplier";
        attrs.spacing.lineRule = "auto";
      }
    }
  }
  let indentLeft = typeof pmAttrs.indentLeft === "number" ? pmAttrs.indentLeft : undefined;
  let indentFirstLine = typeof pmAttrs.indentFirstLine === "number" ? pmAttrs.indentFirstLine : undefined;
  let hangingIndent = pmAttrs.hangingIndent;
  const numbering = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: pmAttrs.numPr,
    numPrFromStyle: pmAttrs.numPrFromStyle
  }));
  if (numbering !== undefined && indentLeft === undefined && indentFirstLine === undefined) {
    const level = numbering.ilvl ?? 0;
    indentLeft = (level + 1) * 720;
    if (indentFirstLine === undefined) {
      indentFirstLine = -360;
      hangingIndent = true;
    }
  }
  if (indentLeft !== undefined || typeof pmAttrs.indentRight === "number" || indentFirstLine !== undefined) {
    attrs.indent = {};
    if (indentLeft !== undefined) {
      attrs.indent.left = twipsToPixels(indentLeft);
    }
    if (typeof pmAttrs.indentRight === "number") {
      attrs.indent.right = twipsToPixels(pmAttrs.indentRight);
    }
    if (indentFirstLine !== undefined) {
      if (hangingIndent) {
        attrs.indent.hanging = Math.abs(twipsToPixels(indentFirstLine));
      } else {
        attrs.indent.firstLine = twipsToPixels(indentFirstLine);
      }
    }
  }
  if (pmAttrs.styleId) {
    attrs.styleId = pmAttrs.styleId;
  }
  if (pmAttrs.borders) {
    const borders = pmAttrs.borders;
    attrs.borders = {};
    const convertBorder = (border) => border ? convertBorderSpecToLayout(border, theme) : undefined;
    const topBorder = borders.top ? convertBorder(borders.top) : undefined;
    if (topBorder) {
      attrs.borders.top = topBorder;
    }
    const bottomBorder = borders.bottom ? convertBorder(borders.bottom) : undefined;
    if (bottomBorder) {
      attrs.borders.bottom = bottomBorder;
    }
    const leftBorder = borders.left ? convertBorder(borders.left) : undefined;
    if (leftBorder) {
      attrs.borders.left = leftBorder;
    }
    const rightBorder = borders.right ? convertBorder(borders.right) : undefined;
    if (rightBorder) {
      attrs.borders.right = rightBorder;
    }
    const betweenBorder = borders.between ? convertBorder(borders.between) : undefined;
    if (betweenBorder) {
      attrs.borders.between = betweenBorder;
    }
    const barBorder = borders.bar ? convertBorder(borders.bar) : undefined;
    if (barBorder) {
      attrs.borders.bar = barBorder;
    }
    if (!attrs.borders.top && !attrs.borders.bottom && !attrs.borders.left && !attrs.borders.right && !attrs.borders.between && !attrs.borders.bar) {
      delete attrs.borders;
    }
  }
  const shadingRgb = pmAttrs.shading?.fill?.rgb?.toUpperCase();
  if (shadingRgb && shadingRgb !== "FFFFFF" && shadingRgb !== "FFFFFE") {
    attrs.shading = `#${pmAttrs.shading?.fill?.rgb}`;
  }
  const tabs = mergeParagraphTabStops(pmAttrs.listLevelTabs ?? undefined, pmAttrs.tabs ?? undefined);
  if (tabs && tabs.length > 0) {
    const rightToLeft = directionIsRtl(pmAttrs.direction);
    attrs.tabs = tabs.map((tab) => {
      const tabStop = {
        val: resolveTabAlignment(tab.alignment, rightToLeft),
        pos: tab.position
      };
      if (tab.leader) {
        tabStop.leader = tab.leader;
      }
      return tabStop;
    });
  }
  if (pmAttrs.pageBreakBefore) {
    attrs.pageBreakBefore = true;
  }
  if (pmAttrs.kinsoku !== undefined && pmAttrs.kinsoku !== null) {
    attrs.kinsoku = pmAttrs.kinsoku;
  }
  if (pmAttrs.autoSpaceDE !== undefined && pmAttrs.autoSpaceDE !== null) {
    attrs.autoSpaceDE = pmAttrs.autoSpaceDE;
  }
  if (pmAttrs.autoSpaceDN !== undefined && pmAttrs.autoSpaceDN !== null) {
    attrs.autoSpaceDN = pmAttrs.autoSpaceDN;
  }
  if (pmAttrs.overflowPunctuation !== undefined && pmAttrs.overflowPunctuation !== null) {
    attrs.overflowPunctuation = pmAttrs.overflowPunctuation;
  }
  if (pmAttrs.suppressAutoHyphens !== undefined && pmAttrs.suppressAutoHyphens !== null) {
    attrs.suppressAutoHyphens = pmAttrs.suppressAutoHyphens;
  }
  if (pmAttrs.renderedPageBreakBefore) {
    attrs.renderedPageBreakBefore = true;
  }
  if (pmAttrs.keepNext) {
    attrs.keepNext = true;
  }
  if (pmAttrs.keepLines) {
    attrs.keepLines = true;
  }
  if (pmAttrs.widowControl === false) {
    attrs.widowControl = false;
  }
  if (pmAttrs.contextualSpacing) {
    attrs.contextualSpacing = true;
  }
  if (pmAttrs.runInWithNext || pmAttrs._instructionContinues) {
    attrs.runInWithNext = true;
  }
  const bidi = directionToBidi(pmAttrs.direction);
  if (bidi !== undefined) {
    attrs.bidi = bidi;
  }
  if (pmAttrs.styleId) {
    attrs.styleId = pmAttrs.styleId;
  }
  const propertyChanges = pmAttrs._propertyChanges ?? [];
  let changedNumberingChange;
  if (numbering !== undefined) {
    attrs.listNumbering = { numId: numbering.numId, ilvl: numbering.ilvl };
  }
  if (pmAttrs.numPr) {
    attrs.numPr = pmAttrs.numPr;
    if (pmAttrs.pPrMark?.kind === "del") {
      attrs.listMarkerRevision = toListMarkerRevision("del", pmAttrs.pPrMark.info);
    } else if (pmAttrs.pPrMark?.kind === "ins") {
      attrs.listMarkerRevision = toListMarkerRevision("ins", pmAttrs.pPrMark.info);
    } else {
      const numberingAddedChange = propertyChanges.find(isAddedNumberingChange);
      const currentNumPr = pmAttrs.numPr;
      changedNumberingChange = propertyChanges.find((change) => isChangedNumberingChange(currentNumPr, change));
      const numberingInsertionChange = numberingAddedChange ?? changedNumberingChange;
      if (numberingInsertionChange) {
        attrs.listMarkerRevision = toListMarkerRevision("ins", numberingInsertionChange.info);
      }
    }
  }
  const resolvedMarker = applyMarkerAllCaps(listMarker, pmAttrs.listMarkerAllCaps);
  if (resolvedMarker !== null) {
    attrs.listMarker = resolvedMarker;
  } else if (pmAttrs.listMarker) {
    attrs.listMarker = pmAttrs.listIsBullet ? convertBulletToUnicode(pmAttrs.listMarker, bulletMarkerFontName(pmAttrs.listMarkerFormatting)) : pmAttrs.listMarker;
  }
  if (pmAttrs.listIsBullet !== undefined) {
    attrs.listIsBullet = pmAttrs.listIsBullet;
  }
  if (pmAttrs.listMarkerHidden) {
    attrs.listMarkerHidden = true;
  }
  if (attrs.listMarker !== undefined || pmAttrs.listMarkerFormatting) {
    const listMarkerFormatting = listMarkerFormattingFor(pmAttrs.listMarkerFormatting, paragraphMarkFormatting(), theme, fontAlternates);
    if (listMarkerFormatting) {
      attrs.listMarkerFormatting = listMarkerFormatting;
    }
  }
  if (pmAttrs.listMarkerAlignment) {
    attrs.listMarkerAlignment = pmAttrs.listMarkerAlignment;
  }
  if (pmAttrs.listMarkerSuffix) {
    attrs.listMarkerSuffix = pmAttrs.listMarkerSuffix;
  }
  if (pmAttrs.listMarkerSecondSlotOffsetTwips !== undefined) {
    attrs.listMarkerSecondSlotOffsetTwips = pmAttrs.listMarkerSecondSlotOffsetTwips;
  }
  if (!pmAttrs.numPr && pmAttrs.pPrMark?.kind !== "ins") {
    const numberingRemovedChange = propertyChanges.find(isRemovedNumberingChange);
    if (numberingRemovedChange) {
      applyDeletedListMarkerAttrs(attrs, numberingRemovedChange, theme, fontAlternates, paragraphMarkFormatting);
      if (resolvedMarker !== null) {
        attrs.listMarker = resolvedMarker;
        attrs.listMarkerRevision = toListMarkerRevision("del", numberingRemovedChange.info);
      }
    }
  }
  if (defaultTabStopTwips !== undefined) {
    attrs.defaultTabStopTwips = defaultTabStopTwips;
  }
  const dtf = pmAttrs.defaultTextFormatting;
  if (dtf) {
    if (dtf.fontSize !== undefined) {
      attrs.defaultFontSize = dtf.fontSize / 2;
    }
    if (attrs.listMarker !== undefined && !attrs.listMarkerHidden && (attrs.bidi === true || dtf.rtl === true || dtf.cs === true) && dtf.fontSizeCs !== undefined && (dtf.fontSize === undefined || dtf.fontSizeCs > dtf.fontSize)) {
      attrs.listParagraphMarkFontSize = dtf.fontSizeCs / 2;
    }
    if (dtf.fontFamily) {
      const resolvedFamily = resolveWesternThemeFont(dtf.fontFamily, theme);
      if (resolvedFamily) {
        attrs.defaultFontFamily = resolvedFamily;
        const alternate = getFontAlternate(resolvedFamily, fontAlternates);
        if (alternate) {
          attrs.defaultAlternateFontFamily = alternate;
        }
      }
    }
  }
  return attrs;
}
var TAB_ALIGNMENT_BY_TAB_STOP_ALIGNMENT = {
  start: "logicalStart",
  end: "logicalEnd",
  num: "logicalStart",
  left: "start",
  right: "end",
  center: "center",
  decimal: "decimal",
  bar: "bar",
  clear: "clear"
};
var resolveTabAlignment = (alignment, rightToLeft) => {
  const mapped = TAB_ALIGNMENT_BY_TAB_STOP_ALIGNMENT[alignment];
  switch (mapped) {
    case "logicalStart":
      return rightToLeft ? "end" : "start";
    case "logicalEnd":
      return rightToLeft ? "start" : "end";
    default:
      return mapped;
  }
};
export {
  convertParagraphAttrs,
  paragraphAttrsWithListMarker,
  sectionMarkSpaceAfter
};
