// src/prosemirror/paragraphMarkJoin.ts
import { panic } from "better-result";
import { PARAGRAPH_SOURCE_JOIN_RULES } from "../docx/paragraphPropertySource.js";
import { expectParagraphAttrs } from "./attrs/index.js";
import {
  resolveParagraphInheritedRunFormatting
} from "./runStyleFormatting.js";
var nextValue = (key) => (sides) => sides.next.attrs[key];
var bothSides = (key, shift) => ({ paragraph, next, between }) => {
  const left = paragraph.attrs[key];
  const right = next.attrs[key];
  const items = [
    ...Array.isArray(left) ? left : [],
    ...Array.isArray(right) ? right.map((item) => shift(item, paragraph.content.size + between)) : []
  ];
  return items.length === 0 ? right : items;
};
var suggestedInsertOf = (node) => {
  const marker = node.attrs["_suggestedInsert"];
  return typeof marker === "object" && marker !== null && typeof marker.suggestionId === "string" && typeof marker.revisionId === "number" ? marker : null;
};
var stillWhollySuggested = ({ paragraph, next }) => {
  const left = suggestedInsertOf(paragraph);
  const right = suggestedInsertOf(next);
  return left !== null && right !== null && left.suggestionId === right.suggestionId;
};
var JOINED_PARAGRAPH_ATTRS = {
  paraId: "next",
  textId: "next",
  idStability: "next",
  ...PARAGRAPH_SOURCE_JOIN_RULES,
  reviewCarrier: "next",
  alignment: "next",
  alignmentFromStyle: "next",
  kinsoku: "next",
  autoSpaceDE: "next",
  autoSpaceDN: "next",
  overflowPunctuation: "next",
  suppressAutoHyphens: "next",
  spaceBefore: "next",
  spaceAfter: "next",
  lineSpacing: "next",
  lineSpacingRule: "next",
  lineSpacingExplicit: "next",
  snapToGrid: "next",
  spacingExplicit: "next",
  spacingFromDocDefaults: "next",
  spacingFromImplicitDefaultStyle: "next",
  indentLeft: "next",
  indentRight: "next",
  indentFirstLine: "next",
  hangingIndent: "next",
  numPr: "next",
  _pastedHtmlList: "next",
  numPrFromStyle: "next",
  listNumFmt: "next",
  listIsBullet: "next",
  listIsLegal: "next",
  listMarker: "next",
  listMarkerTemplate: "next",
  listMarkerHidden: "next",
  listMarkerFormatting: "next",
  listMarkerAlignment: "next",
  listMarkerSuffix: "next",
  listMarkerAllCaps: "next",
  listImplicitChildLevelAdvances: "next",
  listFoldedMarkerSuffix: "next",
  listMarkerSecondSlotOffsetTwips: "next",
  listLevelNumFmts: "next",
  listLevelStarts: "next",
  listLevelTabs: "next",
  listAbstractNumId: "next",
  listStartOverride: "next",
  styleId: "next",
  _tableOfContentsLevel: "next",
  borders: "next",
  shading: "next",
  tabs: "next",
  pageBreakBefore: "next",
  _instructionContinues: "next",
  renderedPageBreakBefore: "next",
  keepNext: "next",
  keepLines: "next",
  widowControl: "next",
  contextualSpacing: "next",
  runInWithNext: "next",
  defaultTextFormatting: ({ paragraph, next, between, styleResolver }) => {
    if (next.content.size > 0 || paragraph.content.size + between === 0)
      return next.attrs["defaultTextFormatting"];
    const attrs = expectParagraphAttrs(next);
    return resolveParagraphInheritedRunFormatting({
      styleId: attrs.styleId,
      tableRunFormatting: attrs._tableRunFormatting,
      styleResolver
    }).inheritedFormatting ?? null;
  },
  _tableRunFormatting: "next",
  direction: "next",
  outlineLevel: "next",
  _originalFormatting: "next",
  _resolvedFormatting: "next",
  _styleResolvedFormatting: "next",
  _autospacingBase: "next",
  _detachedWatermarkHost: "next",
  _sectionProperties: "next",
  _propertyChanges: "next",
  _markPropertyChange: "next",
  _trailingPageBreak: "next",
  _pageBreakCarrier: (sides) => sides.paragraph.content.size === 0 ? sides.next.attrs["_pageBreakCarrier"] : null,
  bookmarks: bothSides("bookmarks", (item) => item),
  _emptyHyperlinks: bothSides("_emptyHyperlinks", (item, by) => typeof item === "object" && item !== null && "offset" in item ? { ...item, offset: Number(item.offset) + by } : item),
  _preservedAttributes: ({ paragraph, next }) => {
    const sessions = next.attrs["_preservedAttributes"];
    return typeof sessions === "object" && sessions !== null && sessions === paragraph.attrs["_preservedAttributes"] ? null : sessions;
  },
  pPrMark: (sides) => {
    const own = sides.next.attrs["pPrMark"];
    if (own != null || stillWhollySuggested(sides))
      return own;
    const suggested = suggestedInsertOf(sides.next);
    return suggested === null ? own : {
      kind: "ins",
      info: {
        id: suggested.revisionId,
        author: suggested.author,
        ...suggested.date == null ? {} : { date: suggested.date },
        ...typeof suggested.initials === "string" ? { initials: suggested.initials } : {},
        provenance: "suggested",
        suggestionId: suggested.suggestionId
      }
    };
  },
  _suggestedInsert: (sides) => stillWhollySuggested(sides) ? sides.next.attrs["_suggestedInsert"] : null
};
var JOINED_PARAGRAPH_ATTR_NAMES = Object.keys(JOINED_PARAGRAPH_ATTRS);
var joinedParagraphAttrs = ({
  paragraph,
  next,
  between = 0,
  styleResolver
}) => {
  const sides = { paragraph, next, between, styleResolver };
  const rules = JOINED_PARAGRAPH_ATTRS;
  const attrs = {};
  let changed = false;
  for (const key of Object.keys(next.attrs)) {
    const rule = rules[key];
    if (rule === undefined)
      panic(`A paragraph attribute has no join rule: ${key}`);
    const value = (rule === "next" ? nextValue(key) : rule)(sides);
    attrs[key] = value;
    if (value !== next.attrs[key])
      changed = true;
  }
  return changed ? attrs : next.attrs;
};
export {
  JOINED_PARAGRAPH_ATTR_NAMES,
  joinedParagraphAttrs
};
