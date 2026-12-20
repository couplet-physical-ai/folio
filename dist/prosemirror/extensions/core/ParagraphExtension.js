// src/prosemirror/extensions/core/ParagraphExtension.ts
import { Fragment } from "prosemirror-model";
import { headingOutlineLevel } from "@stll/docx-core/model";
import {
  mintBookmarkId,
  reserveProseBookmarkIds
} from "../../../docx/bookmarkIds.js";
import { BUILT_IN_STYLE_NAME } from "../../../docx/builtInStyles.js";
import { PROSE_PARAGRAPH_SOURCE_TOKEN_ATTR } from "../../../docx/paragraphPropertySource.js";
import { isStyleSourcedParagraphNumbering } from "../../../internal/paragraphFormattingSerialization.js";
import { PARAGRAPH_ALIGNMENT_VALUES } from "../../../types/documentEnumValues.js";
import { writableCopy } from "../../../types/documentModel.js";
import { paragraphToStyle } from "../../../utils/formatToStyle.js";
import { collectHeadings } from "../../../utils/headingCollector.js";
import { tableOfContentsStyleLevel } from "../../../utils/tableOfContentsStyle.js";
import { expectParagraphAttrs } from "../../attrs/index.js";
import { autospacingMatchesBase } from "../../autospacingBase.js";
import {
  withCanonicalCommand,
  withCanonicalParagraphFormatting,
  withCanonicalStartParagraphFormatting
} from "../../canonicalCommands.js";
import {
  removeSectionBreakAtSelection,
  sectionBreakSelectionIsTopLevel,
  setSectionBreakType
} from "../../commands/sectionBreak.js";
import { CLEARED_LIST_RENDERING_ATTRS } from "../../listMarker.js";
import {
  effectiveParagraphNumberingReference,
  paragraphNumberingSourcesFromBoundary
} from "../../numberingAttr.js";
import { directParagraphAlignment } from "../../paragraphAlignment.js";
import { directionIsRtl } from "../../paragraphDirection.js";
import {
  INDENT_STEP_TWIPS,
  steppedIndentLeft
} from "../../paragraphIndentStep.js";
import {
  directParagraphIndentation
} from "../../paragraphIndentation.js";
import { recordReplacedParagraphProperties } from "../../paragraphPropertyCarry.js";
import {
  directParagraphSpacing,
  withDirectParagraphSpacing
} from "../../paragraphSpacing.js";
import { getDocumentNumbering } from "../../plugins/documentNumbering.js";
import {
  getDocumentBuiltInStyles,
  getDocumentStyleResolver
} from "../../plugins/documentStyleState.js";
import { rebaseParagraphRuns } from "../../rebaseParagraphRuns.js";
import {
  mintSectionProperties,
  parseSectionBreakType,
  sectionBreakTypeOf
} from "../../sectionCarrier.js";
import {
  listAttrsFromResolvedStyle,
  listIndentationProvenancePatch,
  paragraphAttrsFromResolvedStyle
} from "../../styles/resolvedStyleAttrs.js";
import { makeRevisionInfo, SUGGESTION_META } from "../../suggestionCommands.js";
import { createNodeExtension } from "../create.js";
function paragraphAttrsToDOMStyle(attrs) {
  const rawIndentLeft = Reflect.get(attrs, "indentLeft");
  let indentLeft = typeof rawIndentLeft === "number" ? rawIndentLeft : undefined;
  const numbering = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }));
  if (numbering !== undefined && (rawIndentLeft === null || rawIndentLeft === undefined)) {
    indentLeft = (numbering.ilvl + 1) * 720;
  }
  const formatting = {
    ...attrs.alignment !== undefined ? { alignment: attrs.alignment } : {},
    ...attrs.spaceBefore !== undefined ? { spaceBefore: attrs.spaceBefore } : {},
    ...attrs.spaceAfter !== undefined ? { spaceAfter: attrs.spaceAfter } : {},
    ...attrs.lineSpacing !== undefined ? { lineSpacing: attrs.lineSpacing } : {},
    ...attrs.lineSpacingRule !== undefined ? { lineSpacingRule: attrs.lineSpacingRule } : {},
    ...indentLeft !== undefined ? { indentLeft } : {},
    ...attrs.indentRight !== undefined ? { indentRight: attrs.indentRight } : {},
    ...attrs.indentFirstLine !== undefined ? { indentFirstLine: attrs.indentFirstLine } : {},
    ...attrs.hangingIndent !== undefined ? { hangingIndent: attrs.hangingIndent } : {},
    ...attrs.borders !== undefined ? { borders: attrs.borders } : {},
    ...attrs.shading !== undefined ? { shading: attrs.shading } : {},
    ...autospacingMatchesBase(attrs._autospacingBase, "before", attrs.spaceBefore) ? { beforeAutospacing: true } : {},
    ...autospacingMatchesBase(attrs._autospacingBase, "after", attrs.spaceAfter) ? { afterAutospacing: true } : {}
  };
  const style = paragraphToStyle(formatting);
  const customStyle = {};
  if (style.marginTop) {
    customStyle["--docx-space-before"] = style.marginTop;
  }
  if (style.marginBottom) {
    customStyle["--docx-space-after"] = style.marginBottom;
  }
  return Object.entries({ ...style, ...customStyle }).map(([key, value]) => {
    const cssKey = key.replace(/(?<char>[A-Z])/gu, "-$<char>").toLowerCase();
    return `${cssKey}: ${value}`;
  }).join("; ");
}
function numFmtToClass(numFmt) {
  switch (numFmt) {
    case "upperRoman":
      return "docx-list-upper-roman";
    case "lowerRoman":
      return "docx-list-lower-roman";
    case "upperLetter":
      return "docx-list-upper-alpha";
    case "lowerLetter":
      return "docx-list-lower-alpha";
    default:
      return "docx-list-decimal";
  }
}
function getListClass(attrs) {
  const numbering = effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  }));
  if (numbering === undefined)
    return "";
  const level = numbering.ilvl;
  if (attrs.listIsBullet) {
    return `docx-list-bullet docx-list-level-${level}`;
  }
  const formatClass = numFmtToClass(attrs.listNumFmt);
  return `docx-list-numbered ${formatClass} docx-list-level-${level}`;
}
function cssLengthToTwips(value) {
  if (!value) {
    return;
  }
  const trimmed = value.trim();
  const num = Number.parseFloat(trimmed);
  if (Number.isNaN(num) || num === 0) {
    return;
  }
  if (trimmed.endsWith("pt")) {
    return Math.round(num * 20);
  }
  if (trimmed.endsWith("px")) {
    return Math.round(num * 15);
  }
  if (trimmed.endsWith("in")) {
    return Math.round(num * 1440);
  }
  if (trimmed.endsWith("mm")) {
    return Math.round(num * (1440 / 25.4));
  }
  if (trimmed.endsWith("cm")) {
    return Math.round(num * (1440 / 2.54));
  }
  if (/^[\d.]+$/u.test(trimmed)) {
    return Math.round(num * 15);
  }
  return;
}
function cssTextAlignToAlignment(value) {
  switch (value.trim().toLowerCase()) {
    case "left":
      return "left";
    case "start":
      return "start";
    case "center":
      return "center";
    case "right":
      return "right";
    case "end":
      return "end";
    case "justify":
      return "both";
    default:
      return;
  }
}
var parseParagraphAlignment = (value) => PARAGRAPH_ALIGNMENT_VALUES.find((alignment) => alignment === value);
function cssLineHeightToSpacing(value) {
  if (!value || value === "normal") {
    return;
  }
  const trimmed = value.trim();
  if (trimmed.endsWith("%")) {
    const pct = Number.parseFloat(trimmed);
    if (Number.isNaN(pct) || pct === 0) {
      return;
    }
    return {
      lineSpacing: Math.round(240 * (pct / 100)),
      lineSpacingRule: "auto"
    };
  }
  if (/[a-z]/iu.test(trimmed)) {
    const twips = cssLengthToTwips(trimmed);
    if (twips === undefined) {
      return;
    }
    return { lineSpacing: twips, lineSpacingRule: "exact" };
  }
  const multiplier = Number.parseFloat(trimmed);
  if (Number.isNaN(multiplier) || multiplier === 0) {
    return;
  }
  return { lineSpacing: Math.round(240 * multiplier), lineSpacingRule: "auto" };
}
function extractParagraphAttrsFromStyle(element) {
  const style = element.style;
  const attrs = {};
  if (style.textAlign) {
    const alignment = cssTextAlignToAlignment(style.textAlign);
    if (alignment) {
      attrs.alignment = alignment;
    }
  }
  const marginLeft = style.marginLeft || style.paddingLeft;
  if (marginLeft) {
    const twips = cssLengthToTwips(marginLeft);
    if (twips !== undefined) {
      attrs.indentLeft = twips;
    }
  }
  const marginRight = style.marginRight || style.paddingRight;
  if (marginRight) {
    const twips = cssLengthToTwips(marginRight);
    if (twips !== undefined) {
      attrs.indentRight = twips;
    }
  }
  if (style.textIndent) {
    const twips = cssLengthToTwips(style.textIndent);
    if (twips !== undefined) {
      if (twips < 0) {
        attrs.indentFirstLine = Math.abs(twips);
        attrs.hangingIndent = true;
      } else {
        attrs.indentFirstLine = twips;
      }
    }
  }
  if (style.lineHeight) {
    const spacing = cssLineHeightToSpacing(style.lineHeight);
    if (spacing) {
      attrs.lineSpacing = spacing.lineSpacing;
      attrs.lineSpacingRule = spacing.lineSpacingRule;
      attrs.lineSpacingExplicit = "both";
    }
  }
  if (style.marginTop) {
    const twips = cssLengthToTwips(style.marginTop);
    if (twips !== undefined) {
      attrs.spaceBefore = twips;
    }
  }
  if (style.marginBottom) {
    const twips = cssLengthToTwips(style.marginBottom);
    if (twips !== undefined) {
      attrs.spaceAfter = twips;
    }
  }
  return attrs;
}
var paragraphNodeSpec = {
  content: "inline*",
  group: "block",
  attrs: {
    paraId: { default: null },
    [PROSE_PARAGRAPH_SOURCE_TOKEN_ATTR]: { default: null },
    idStability: { default: undefined },
    textId: { default: null },
    reviewCarrier: { default: undefined },
    alignment: { default: null },
    alignmentFromStyle: { default: undefined },
    kinsoku: { default: null },
    autoSpaceDE: { default: null },
    autoSpaceDN: { default: null },
    overflowPunctuation: { default: null },
    suppressAutoHyphens: { default: null },
    spaceBefore: { default: null },
    spaceAfter: { default: null },
    lineSpacing: { default: null },
    lineSpacingRule: { default: null },
    lineSpacingExplicit: { default: null },
    snapToGrid: { default: null },
    spacingExplicit: { default: null },
    spacingFromDocDefaults: { default: null },
    spacingFromImplicitDefaultStyle: { default: null },
    indentLeft: { default: null },
    indentRight: { default: null },
    indentFirstLine: { default: null },
    hangingIndent: { default: false },
    numPr: { default: null },
    _pastedHtmlList: { default: undefined },
    numPrFromStyle: { default: null },
    listNumFmt: { default: null },
    listIsBullet: { default: null },
    listIsLegal: { default: null },
    listMarker: { default: null },
    listMarkerTemplate: { default: undefined },
    listMarkerHidden: { default: null },
    listMarkerFormatting: { default: null },
    listMarkerAlignment: { default: null },
    listMarkerSuffix: { default: null },
    listMarkerAllCaps: { default: null },
    listImplicitChildLevelAdvances: { default: null },
    listFoldedMarkerSuffix: { default: undefined },
    listMarkerSecondSlotOffsetTwips: { default: null },
    listLevelNumFmts: { default: null },
    listLevelStarts: { default: null },
    listLevelTabs: { default: null },
    listAbstractNumId: { default: null },
    listStartOverride: { default: null },
    styleId: { default: null },
    _tableOfContentsLevel: { default: null },
    borders: { default: null },
    shading: { default: null },
    tabs: { default: null },
    pageBreakBefore: { default: null },
    _instructionContinues: { default: undefined },
    renderedPageBreakBefore: { default: null },
    _pageBreakCarrier: { default: null },
    _detachedWatermarkHost: { default: null },
    _trailingPageBreak: { default: null },
    keepNext: { default: null },
    keepLines: { default: null },
    widowControl: { default: null },
    contextualSpacing: { default: null },
    runInWithNext: { default: null },
    defaultTextFormatting: { default: null },
    _tableRunFormatting: { default: undefined },
    direction: { default: null },
    outlineLevel: { default: null },
    bookmarks: { default: null },
    _emptyHyperlinks: { default: null },
    _originalFormatting: { default: null },
    _resolvedFormatting: { default: undefined },
    _styleResolvedFormatting: { default: undefined },
    _autospacingBase: { default: null },
    _sectionProperties: { default: null },
    _propertyChanges: { default: null },
    _markPropertyChange: { default: undefined },
    _preservedAttributes: { default: null },
    pPrMark: { default: null },
    _suggestedInsert: { default: null }
  },
  parseDOM: [
    {
      tag: "p",
      getAttrs(dom) {
        if (!(dom instanceof HTMLElement)) {
          return false;
        }
        const element = dom;
        const paraId = element.dataset["paraId"];
        const alignment = parseParagraphAlignment(element.dataset["alignment"]);
        const authoredAlignment = parseParagraphAlignment(element.dataset["directAlignment"]);
        const alignmentFromStyle = parseParagraphAlignment(element.dataset["alignmentFromStyle"]);
        const styleId = element.dataset["styleId"];
        const tableOfContentsLevel = Number(element.dataset["tableOfContentsLevel"]);
        const sectionBreakType = parseSectionBreakType(element.dataset["sectionBreak"]);
        const pastedListGroup = Number(element.dataset["folioListGroup"]);
        const pastedListLevel = Number(element.dataset["folioListLevel"]);
        const pastedListKind = element.dataset["folioListKind"];
        const pastedListStart = Number(element.dataset["folioListStart"]);
        const pastedHtmlList = Number.isSafeInteger(pastedListGroup) && pastedListGroup > 0 && Number.isSafeInteger(pastedListLevel) && pastedListLevel >= 0 && pastedListLevel <= 8 && (pastedListKind === "bullet" || pastedListKind === "numbered") ? {
          group: pastedListGroup,
          level: pastedListLevel,
          kind: pastedListKind,
          ...Number.isSafeInteger(pastedListStart) && pastedListStart > 0 ? { start: pastedListStart } : {}
        } : undefined;
        const attrs = {
          ...paraId ? { paraId } : {},
          ...alignment ? { alignment } : {},
          ...alignmentFromStyle ? { alignmentFromStyle } : {},
          ...styleId ? { styleId } : {},
          ...pastedHtmlList ? { _pastedHtmlList: pastedHtmlList } : {},
          ...Number.isSafeInteger(tableOfContentsLevel) && tableOfContentsLevel > 0 ? { _tableOfContentsLevel: tableOfContentsLevel } : {},
          ...sectionBreakType ? { _sectionProperties: mintSectionProperties(sectionBreakType) } : {}
        };
        const styleAttrs = extractParagraphAttrsFromStyle(element);
        const mergedAlignment = attrs.alignment || styleAttrs.alignment;
        const mergedDirectAlignment = authoredAlignment ?? (attrs.alignmentFromStyle === undefined ? mergedAlignment : undefined);
        const originalFormatting = {
          ...styleId ? { styleId } : {},
          ...mergedDirectAlignment ? { alignment: mergedDirectAlignment } : {}
        };
        return {
          ...styleAttrs,
          ...attrs,
          ...mergedAlignment !== undefined ? { alignment: mergedAlignment } : {},
          ...Object.keys(originalFormatting).length > 0 ? { _originalFormatting: originalFormatting } : {}
        };
      }
    },
    ...["h1", "h2", "h3", "h4", "h5", "h6"].map((tag) => ({
      tag,
      getAttrs(dom) {
        const level = Number.parseInt(tag.charAt(1), 10);
        const styleAttrs = extractParagraphAttrsFromStyle(dom);
        const outlineLevel = headingOutlineLevel(level - 1);
        return {
          ...styleAttrs,
          ...styleAttrs.alignment ? { _originalFormatting: { alignment: styleAttrs.alignment } } : {},
          styleId: `Heading${level}`,
          ...outlineLevel === undefined ? {} : { outlineLevel }
        };
      }
    }))
  ],
  toDOM(node) {
    const attrs = expectParagraphAttrs(node);
    const style = paragraphAttrsToDOMStyle(attrs);
    const listClass = getListClass(attrs);
    const domAttrs = {};
    if (style) {
      domAttrs["style"] = style;
    }
    if (listClass) {
      domAttrs["class"] = listClass;
    }
    if (attrs.paraId) {
      domAttrs["data-para-id"] = attrs.paraId;
    }
    if (attrs.alignment) {
      domAttrs["data-alignment"] = attrs.alignment;
    }
    const directAlignment = directParagraphAlignment(attrs);
    if (directAlignment) {
      domAttrs["data-direct-alignment"] = directAlignment;
    }
    if (attrs.alignmentFromStyle) {
      domAttrs["data-alignment-from-style"] = attrs.alignmentFromStyle;
    }
    if (attrs.styleId) {
      domAttrs["data-style-id"] = attrs.styleId;
    }
    if (typeof attrs._tableOfContentsLevel === "number") {
      domAttrs["data-table-of-contents-level"] = String(attrs._tableOfContentsLevel);
    }
    if (attrs.listMarker) {
      domAttrs["data-list-marker"] = attrs.listMarker;
    }
    if (directionIsRtl(attrs.direction)) {
      domAttrs["dir"] = "rtl";
    }
    const sectionBreakType = sectionBreakTypeOf(attrs._sectionProperties);
    if (sectionBreakType) {
      domAttrs["data-section-break"] = sectionBreakType;
      domAttrs["class"] = `${domAttrs["class"] ? `${domAttrs["class"]} ` : ""}docx-section-break`;
    }
    return ["p", domAttrs, 0];
  }
};
function setParagraphAttr(attr, value) {
  return (state, dispatch) => {
    const { $from, $to } = state.selection;
    if (!dispatch) {
      return true;
    }
    let tr = state.tr;
    const seen = new Set;
    state.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
      if (node.type.name === "paragraph" && !seen.has(pos)) {
        seen.add(pos);
        tr = tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          [attr]: value
        });
      }
    });
    dispatch(tr.scrollIntoView());
    return true;
  };
}
function setParagraphSpacingAttr(side, twips) {
  return (state, dispatch) => {
    const { $from, $to } = state.selection;
    if (!dispatch) {
      return true;
    }
    let tr = state.tr;
    const seen = new Set;
    state.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
      if (node.type.name === "paragraph" && !seen.has(pos)) {
        seen.add(pos);
        const spacingExplicit = {
          ...node.attrs["spacingExplicit"],
          [side]: true
        };
        tr = tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          [side === "before" ? "spaceBefore" : "spaceAfter"]: twips,
          spacingExplicit
        });
      }
    });
    dispatch(tr.scrollIntoView());
    return true;
  };
}
var DIRECT_PARAGRAPH_TOGGLES = [
  "outlineLevel",
  "borders",
  "shading",
  "tabs",
  "keepNext",
  "keepLines",
  "widowControl",
  "pageBreakBefore",
  "contextualSpacing"
];
function directParagraphAttrs(attrs) {
  const direct = {};
  const alignment = directParagraphAlignment(attrs);
  if (alignment !== undefined) {
    direct["alignment"] = alignment;
  }
  const spacing = directParagraphSpacing(attrs);
  for (const key of [
    "spaceBefore",
    "spaceAfter",
    "lineSpacing",
    "lineSpacingRule"
  ]) {
    if (spacing?.[key] !== undefined) {
      direct[key] = spacing[key];
    }
  }
  const indentation = directParagraphIndentation(attrs);
  if (indentation?.indentLeft !== undefined) {
    direct["indentLeft"] = indentation.indentLeft;
  }
  if (indentation?.indentRight !== undefined) {
    direct["indentRight"] = indentation.indentRight;
  }
  if (indentation?.indentFirstLine !== undefined) {
    direct["indentFirstLine"] = Math.abs(indentation.indentFirstLine);
    direct["hangingIndent"] = indentation.hangingIndent === true;
  }
  const original = attrs._originalFormatting;
  for (const key of DIRECT_PARAGRAPH_TOGGLES) {
    if (original?.[key] !== undefined) {
      direct[key] = attrs[key];
    }
  }
  return direct;
}
function restyledIndentation(styleAttrs, originalFormatting) {
  const stated = {};
  if (originalFormatting?.indentLeft !== undefined && typeof styleAttrs.indentLeft === "number") {
    stated.indentLeft = styleAttrs.indentLeft;
  }
  if (originalFormatting?.indentFirstLine !== undefined && typeof styleAttrs.indentFirstLine === "number") {
    stated.indentFirstLine = styleAttrs.indentFirstLine;
  }
  return stated;
}
function setParagraphAttrsCmd(attrs) {
  return (state, dispatch) => {
    const { $from, $to } = state.selection;
    if (!dispatch) {
      return true;
    }
    let tr = state.tr;
    const seen = new Set;
    state.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
      if (node.type.name === "paragraph" && !seen.has(pos)) {
        seen.add(pos);
        tr = tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          ...attrs
        });
      }
    });
    dispatch(tr.scrollIntoView());
    return true;
  };
}
function makeSetAlignment(alignment) {
  return (state, dispatch) => {
    const { $from, $to } = state.selection;
    if (!dispatch) {
      return true;
    }
    let tr = state.tr;
    const seen = new Set;
    state.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
      if (node.type.name !== "paragraph" || seen.has(pos)) {
        return;
      }
      seen.add(pos);
      const attrs = expectParagraphAttrs(node);
      tr = tr.setNodeMarkup(pos, undefined, {
        ...node.attrs,
        alignment,
        _originalFormatting: { ...attrs._originalFormatting, alignment }
      });
    });
    dispatch(tr.scrollIntoView());
    return true;
  };
}
function makeSetLineSpacing(value, rule = "auto") {
  return (state, dispatch) => setParagraphAttrsCmd({
    lineSpacing: value,
    lineSpacingRule: rule,
    lineSpacingExplicit: "both"
  })(state, dispatch);
}
function makeStepIndent(direction, amount = INDENT_STEP_TWIPS) {
  return (state, dispatch) => {
    const { $from, $to } = state.selection;
    if (!dispatch) {
      return true;
    }
    let tr = state.tr;
    const seen = new Set;
    state.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
      if (node.type.name === "paragraph" && !seen.has(pos)) {
        seen.add(pos);
        tr = tr.setNodeMarkup(pos, undefined, {
          ...node.attrs,
          indentLeft: steppedIndentLeft(node, direction, amount)
        });
      }
    });
    dispatch(tr.scrollIntoView());
    return true;
  };
}
function makeApplyStyle() {
  return (styleId, resolvedAttrs) => (state, dispatch) => {
    const { $from, $to } = state.selection;
    if (!dispatch) {
      return true;
    }
    let tr = state.tr;
    const revision = makeRevisionInfo(state);
    const seen = new Set;
    state.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
      if (node.type.name === "paragraph" && !seen.has(pos)) {
        seen.add(pos);
        const newAttrs = {
          ...node.attrs,
          styleId,
          _tableOfContentsLevel: styleId ? tableOfContentsStyleLevel({ styleId }) ?? null : null
        };
        if (resolvedAttrs) {
          const current = expectParagraphAttrs(node);
          const styleAttrs = paragraphAttrsFromResolvedStyle(resolvedAttrs, {
            styleId: styleId ?? "",
            ...resolvedAttrs.styleName ? { styleName: resolvedAttrs.styleName } : {}
          });
          Object.assign(newAttrs, styleAttrs);
          if (!styleId) {
            newAttrs["_tableOfContentsLevel"] = null;
          }
          const originalFormatting = {
            ...current._originalFormatting
          };
          if (styleId) {
            originalFormatting.styleId = styleId;
          } else {
            Reflect.deleteProperty(originalFormatting, "styleId");
          }
          let restyledOriginal = originalFormatting;
          if (styleId) {
            Reflect.deleteProperty(originalFormatting, "alignment");
            Reflect.deleteProperty(originalFormatting, "outlineLevel");
            restyledOriginal = withDirectParagraphSpacing(originalFormatting, undefined);
            newAttrs["spacingExplicit"] = null;
          } else {
            Object.assign(newAttrs, directParagraphAttrs(current));
          }
          newAttrs["_originalFormatting"] = restyledOriginal ?? null;
          const listAttrs = listAttrsFromResolvedStyle(resolvedAttrs, resolvedAttrs.numbering);
          const directNumbering = current.numPrFromStyle == null && current.numPr?.kind === "reference" ? current.numPr : undefined;
          if (listAttrs) {
            Object.assign(newAttrs, listAttrs);
          } else if (isStyleSourcedParagraphNumbering(current.numPr, current.numPrFromStyle)) {
            Object.assign(newAttrs, CLEARED_LIST_RENDERING_ATTRS, {
              numPr: null,
              numPrFromStyle: null
            });
          } else if (directNumbering !== undefined) {
            Object.assign(newAttrs, listIndentationProvenancePatch({
              direct: restyledIndentation(styleAttrs, restyledOriginal),
              styleFormatting: resolvedAttrs.paragraphFormatting,
              numberingSource: "paragraph",
              numPr: {
                numId: directNumbering.numId,
                ilvl: directNumbering.ilvl ?? 0
              },
              numbering: resolvedAttrs.numbering ?? getDocumentNumbering(state)
            }));
          }
        }
        tr = tr.setNodeMarkup(pos, undefined, newAttrs);
        if (revision) {
          recordReplacedParagraphProperties({
            tr,
            position: pos,
            replaced: node,
            revision
          });
        }
        rebaseParagraphRuns({
          tr,
          position: pos,
          previous: node,
          styleResolver: getDocumentStyleResolver(state),
          storedMarks: state.storedMarks ?? state.selection.$from.marks()
        });
      }
    });
    if (revision)
      tr.setMeta(SUGGESTION_META, true);
    dispatch(tr.scrollIntoView());
    return true;
  };
}
function getParagraphAlignment(state) {
  const { $from } = state.selection;
  const paragraph = $from.parent;
  if (paragraph.type.name !== "paragraph") {
    return null;
  }
  return paragraph.attrs["alignment"] || null;
}
function getParagraphTabs(state) {
  const { $from } = state.selection;
  const paragraph = $from.parent;
  if (paragraph.type.name !== "paragraph") {
    return null;
  }
  return expectParagraphAttrs(paragraph).tabs ?? null;
}
function getStyleId(state) {
  const { $from } = state.selection;
  const paragraph = $from.parent;
  if (paragraph.type.name !== "paragraph") {
    return null;
  }
  return paragraph.attrs["styleId"] || null;
}
function getParagraphBidi(state) {
  const { $from } = state.selection;
  const paragraph = $from.parent;
  if (paragraph.type.name !== "paragraph") {
    return false;
  }
  return directionIsRtl(paragraph.attrs["direction"]);
}
var setParagraphDirection = (direction) => withCanonicalParagraphFormatting(setParagraphAttr("direction", { source: "manual", value: direction }), { bidi: direction === "rtl" });
var ParagraphExtension = createNodeExtension({
  name: "paragraph",
  schemaNodeName: "paragraph",
  nodeSpec: paragraphNodeSpec,
  onSchemaReady() {
    const applyStyleFn = makeApplyStyle();
    return {
      commands: {
        setAlignment: (alignment) => withCanonicalParagraphFormatting(makeSetAlignment(alignment), {
          alignment
        }),
        alignLeft: () => withCanonicalParagraphFormatting(makeSetAlignment("left"), {
          alignment: "left"
        }),
        alignCenter: () => withCanonicalParagraphFormatting(makeSetAlignment("center"), {
          alignment: "center"
        }),
        alignRight: () => withCanonicalParagraphFormatting(makeSetAlignment("right"), {
          alignment: "right"
        }),
        alignJustify: () => withCanonicalParagraphFormatting(makeSetAlignment("both"), {
          alignment: "both"
        }),
        setLineSpacing: (value, rule) => withCanonicalParagraphFormatting(makeSetLineSpacing(value, rule), {
          lineSpacing: value,
          lineSpacingRule: rule ?? "auto"
        }),
        singleSpacing: () => withCanonicalParagraphFormatting(makeSetLineSpacing(240), {
          lineSpacing: 240,
          lineSpacingRule: "auto"
        }),
        oneAndHalfSpacing: () => withCanonicalParagraphFormatting(makeSetLineSpacing(360), {
          lineSpacing: 360,
          lineSpacingRule: "auto"
        }),
        doubleSpacing: () => withCanonicalParagraphFormatting(makeSetLineSpacing(480), {
          lineSpacing: 480,
          lineSpacingRule: "auto"
        }),
        setSpaceBefore: (twips) => withCanonicalParagraphFormatting(setParagraphSpacingAttr("before", twips), {
          spaceBefore: twips
        }),
        setSpaceAfter: (twips) => withCanonicalParagraphFormatting(setParagraphSpacingAttr("after", twips), {
          spaceAfter: twips
        }),
        increaseIndent: (amount) => withCanonicalParagraphFormatting(makeStepIndent("increase", amount), (node) => ({
          indentLeft: steppedIndentLeft(node, "increase", amount)
        })),
        decreaseIndent: (amount) => withCanonicalParagraphFormatting(makeStepIndent("decrease", amount), (node) => ({
          indentLeft: steppedIndentLeft(node, "decrease", amount)
        })),
        setIndentLeft: (twips) => withCanonicalParagraphFormatting(setParagraphAttr("indentLeft", twips > 0 ? twips : null), { indentLeft: twips > 0 ? twips : null }),
        setIndentRight: (twips) => withCanonicalParagraphFormatting(setParagraphAttr("indentRight", twips > 0 ? twips : null), { indentRight: twips > 0 ? twips : null }),
        setIndentFirstLine: (twips, hanging) => withCanonicalParagraphFormatting(setParagraphAttrsCmd({
          indentFirstLine: twips > 0 ? twips : null,
          hangingIndent: hanging ?? false
        }), {
          indentFirstLine: twips > 0 ? twips : null,
          hangingIndent: hanging ?? false
        }),
        applyStyle: (styleId, resolvedAttrs) => withCanonicalParagraphFormatting(applyStyleFn(styleId, resolvedAttrs), {
          styleId,
          ...resolvedAttrs ? {
            alignment: null,
            outlineLevel: null,
            spaceBefore: null,
            spaceAfter: null,
            lineSpacing: null,
            lineSpacingRule: null
          } : {}
        }),
        clearStyle: () => withCanonicalParagraphFormatting((state, dispatch) => {
          const resolver = getDocumentStyleResolver(state);
          if (!resolver) {
            return applyStyleFn(null)(state, dispatch);
          }
          const resolved = resolver.resolveParagraphStyle(null);
          const styleName = resolver.getDefaultParagraphStyle()?.name;
          return applyStyleFn(null, {
            ...resolved.paragraphFormatting && {
              paragraphFormatting: resolved.paragraphFormatting
            },
            ...resolved.runFormatting && {
              runFormatting: resolved.runFormatting
            },
            ...styleName && { styleName },
            numbering: getDocumentNumbering(state)
          })(state, dispatch);
        }, { styleId: null }),
        insertSectionBreak: (breakType) => withCanonicalCommand(setSectionBreakType(breakType), (state) => sectionBreakSelectionIsTopLevel(state) ? [{ type: "setSectionBreak", breakType }] : undefined),
        removeSectionBreak: () => withCanonicalCommand(removeSectionBreakAtSelection, (state) => sectionBreakSelectionIsTopLevel(state) ? [{ type: "removeSectionBreak" }] : undefined),
        generateTOC: ({ title }) => withCanonicalCommand((state, dispatch) => {
          const builtInStyles = getDocumentBuiltInStyles(state);
          const headings = collectHeadings(state.doc, builtInStyles);
          if (headings.length === 0) {
            return false;
          }
          if (!dispatch) {
            return true;
          }
          const { schema: s } = state;
          const tr = state.tr;
          reserveProseBookmarkIds(state.doc);
          const bookmarkEntries = [];
          for (const h of headings) {
            const bookmarkName = `_Toc${Math.floor(1e8 + Math.random() * 900000000)}`;
            bookmarkEntries.push({
              name: bookmarkName,
              level: h.level,
              text: h.text
            });
            const mappedPos = tr.mapping.map(h.pmPos);
            const $pos = tr.doc.resolve(mappedPos);
            const paragraphNode = $pos.nodeAfter;
            if (paragraphNode && paragraphNode.type.name === "paragraph") {
              const existingBookmarks = paragraphNode.attrs["bookmarks"] ?? [];
              const filteredBookmarks = existingBookmarks.filter((b) => !b.name.startsWith("_Toc"));
              const newBookmarks = [
                ...filteredBookmarks,
                {
                  id: mintBookmarkId(),
                  name: bookmarkName
                }
              ];
              tr.setNodeMarkup(mappedPos, undefined, {
                ...paragraphNode.attrs,
                bookmarks: newBookmarks
              });
            }
          }
          const tocNodes = [];
          const tocHeadingStyleId = builtInStyles.styleIdForBuiltInName(BUILT_IN_STYLE_NAME.tocHeading);
          tocNodes.push(s.node("paragraph", {
            ...tocHeadingStyleId === undefined ? {} : { styleId: tocHeadingStyleId },
            alignment: "center"
          }, [
            s.text(title, s.marks["bold"] ? [s.marks["bold"].create()] : [])
          ]));
          const DEFAULT_MARGIN_TWIPS = 1440;
          let tocTabStopTwips = 12240 - 2 * DEFAULT_MARGIN_TWIPS;
          let tabStopResolved = false;
          state.doc.descendants((node) => {
            if (tabStopResolved || node.type.name !== "paragraph") {
              return;
            }
            const sp = node.attrs["_sectionProperties"];
            if (sp && typeof sp.pageWidth === "number" && sp.pageWidth > 0) {
              const left = typeof sp.marginLeft === "number" ? sp.marginLeft : DEFAULT_MARGIN_TWIPS;
              const right = typeof sp.marginRight === "number" ? sp.marginRight : DEFAULT_MARGIN_TWIPS;
              tocTabStopTwips = sp.pageWidth - left - right;
              tabStopResolved = true;
            }
            return;
          });
          const canPageNumber = Boolean(s.nodes["field"] && s.nodes["tab"]);
          for (const entry of bookmarkEntries) {
            const indent = entry.level * 720;
            const tocStyleId = builtInStyles.styleIdForTableOfContentsLevel(entry.level + 1);
            if (!s.marks["hyperlink"]) {
              continue;
            }
            const linkMark = s.marks["hyperlink"].create({
              href: `#${entry.name}`
            });
            const content = [s.text(entry.text, [linkMark])];
            if (canPageNumber) {
              content.push(s.node("tab"), s.node("field", {
                fieldType: "PAGEREF",
                instruction: `PAGEREF ${entry.name} \\h`,
                displayText: "1",
                fieldKind: "complex",
                fldLock: null,
                dirty: true
              }));
            }
            tocNodes.push(s.node("paragraph", {
              ...tocStyleId === undefined ? {} : { styleId: tocStyleId },
              indentLeft: indent > 0 ? indent : null,
              ...canPageNumber ? {
                tabs: [
                  {
                    position: tocTabStopTwips,
                    alignment: "right",
                    leader: "dot"
                  }
                ]
              } : {}
            }, content));
          }
          const insertPos = tr.mapping.map(state.selection.from);
          tr.insert(insertPos, Fragment.from(tocNodes));
          dispatch(tr.scrollIntoView());
          return true;
        }, (state) => [
          { type: "generateTOC", at: state.selection.from, title }
        ]),
        toggleBidi: () => {
          const directionFor = (paragraph) => ({
            source: "manual",
            value: directionIsRtl(expectParagraphAttrs(paragraph).direction) ? "ltr" : "rtl"
          });
          return withCanonicalStartParagraphFormatting((state, dispatch) => {
            const paragraph = state.selection.$from.parent;
            if (paragraph.type.name !== "paragraph")
              return false;
            return setParagraphAttr("direction", directionFor(paragraph))(state, dispatch);
          }, (paragraph) => ({ bidi: directionIsRtl(directionFor(paragraph)) }));
        },
        setRtl: () => setParagraphDirection("rtl"),
        setLtr: () => setParagraphDirection("ltr"),
        setTabs: (tabs) => withCanonicalParagraphFormatting(setParagraphAttr("tabs", tabs.length > 0 ? tabs : null), { tabs: tabs.length > 0 ? tabs : null }),
        addTabStop: (position, alignment = "left", leader = "none") => {
          const tabsFor = (paragraph) => [
            ...(expectParagraphAttrs(paragraph).tabs ?? []).filter((tab) => tab.position !== position),
            { position, alignment, leader }
          ].toSorted((a, b) => a.position - b.position);
          return withCanonicalStartParagraphFormatting((state, dispatch) => {
            const paragraph = state.selection.$from.parent;
            if (paragraph.type.name !== "paragraph")
              return false;
            return setParagraphAttr("tabs", tabsFor(paragraph))(state, dispatch);
          }, (paragraph) => ({
            tabs: writableCopy(tabsFor(paragraph))
          }));
        },
        removeTabStop: (position) => {
          const tabsFor = (paragraph) => {
            const tabs = (expectParagraphAttrs(paragraph).tabs ?? []).filter((tab) => tab.position !== position);
            return tabs.length > 0 ? tabs : null;
          };
          return withCanonicalStartParagraphFormatting((state, dispatch) => {
            const paragraph = state.selection.$from.parent;
            if (paragraph.type.name !== "paragraph")
              return false;
            return setParagraphAttr("tabs", tabsFor(paragraph))(state, dispatch);
          }, (paragraph) => ({
            tabs: writableCopy(tabsFor(paragraph))
          }));
        }
      }
    };
  }
});
export {
  ParagraphExtension,
  getParagraphAlignment,
  getParagraphBidi,
  getParagraphTabs,
  getStyleId,
  setParagraphDirection
};
