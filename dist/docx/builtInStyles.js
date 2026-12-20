// src/docx/builtInStyles.ts
import {
  headingLevelOf,
  headingOutlineLevel
} from "@stll/docx-core/model";
import {
  BUILT_IN_DEFAULT_PARAGRAPH_STYLE_NAME,
  resolveDefaultParagraphStyle
} from "./defaultParagraphStyle.js";
var normalizeStyleName = (name) => name.trim().toLowerCase().replace(/\s+/gu, "");
var BUILT_IN_STYLE_NAME = {
  normal: BUILT_IN_DEFAULT_PARAGRAPH_STYLE_NAME,
  bodyText: "Body Text",
  title: "Title",
  subtitle: "Subtitle",
  quote: "Quote",
  intenseQuote: "Intense Quote",
  listParagraph: "List Paragraph",
  tocHeading: "TOC Heading",
  caption: "caption",
  header: "header",
  footer: "footer",
  footnoteText: "footnote text",
  commentReference: "annotation reference",
  footnoteReference: "footnote reference",
  footnoteTextChar: "Footnote Text Char",
  endnoteText: "endnote text",
  endnoteReference: "endnote reference",
  endnoteTextChar: "Endnote Text Char",
  hyperlink: "Hyperlink",
  defaultParagraphFont: "Default Paragraph Font",
  noList: "No List",
  normalTable: "Normal Table",
  tableGrid: "Table Grid"
};
var builtInHeadingStyleName = (outlineLevel) => `heading ${outlineLevel + 1}`;
var builtInTableOfContentsStyleName = (level) => `toc ${level}`;
var BUILT_IN_HEADING_NAME = /^heading(?<level>[1-9])$/u;
var BUILT_IN_TABLE_OF_CONTENTS_NAME = /^toc(?<level>[1-9])$/u;
var headingOutlineLevelFromStyleName = (name) => {
  if (name === undefined) {
    return;
  }
  const level = BUILT_IN_HEADING_NAME.exec(normalizeStyleName(name))?.groups?.["level"];
  return level === undefined ? undefined : Number.parseInt(level, 10) - 1;
};
var CANONICAL_BY_NORMALIZED = new Map(Object.values(BUILT_IN_STYLE_NAME).map((name) => [
  normalizeStyleName(name),
  name
]));
var asBuiltInName = (normalized) => CANONICAL_BY_NORMALIZED.get(normalized);
var inheritedOutlineLevel = (style, styleById) => {
  const seen = new Set;
  let current = style;
  let nearestImplicitHeadingLevel;
  while (current && !seen.has(current.styleId)) {
    seen.add(current.styleId);
    if (current.pPr?.outlineLevel !== undefined) {
      return current.pPr.outlineLevel;
    }
    if (nearestImplicitHeadingLevel === undefined) {
      const namedLevel = headingOutlineLevelFromStyleName(current.name);
      if (namedLevel !== undefined) {
        nearestImplicitHeadingLevel = headingOutlineLevel(namedLevel);
      }
    }
    current = current.basedOn === undefined ? undefined : styleById.get(current.basedOn);
  }
  return nearestImplicitHeadingLevel;
};
var headingLevelForIndex = (namedLevel, statedLevel) => {
  if (namedLevel === undefined) {
    return;
  }
  return statedLevel === undefined ? namedLevel : headingLevelOf(statedLevel);
};
var createBuiltInStyleIndex = (styles, docDefaults) => {
  const styleIdByHeadingLevel = new Map;
  const styleIdByTableOfContentsLevel = new Map;
  const styleIdByBuiltInName = new Map;
  const paragraphStyles = [];
  const paragraphStyleById = new Map;
  const styleById = new Map;
  for (const style of styles) {
    styleById.set(style.styleId, style);
    if (style.type === "paragraph") {
      paragraphStyles.push(style);
      paragraphStyleById.set(style.styleId, style);
    }
  }
  const docDefaultOutlineLevel = docDefaults?.pPr?.outlineLevel;
  for (const style of paragraphStyles) {
    if (style.name === undefined) {
      continue;
    }
    const namedLevel = headingOutlineLevelFromStyleName(style.name);
    const statedLevel = inheritedOutlineLevel(style, styleById) ?? docDefaultOutlineLevel;
    const headingLevel = headingLevelForIndex(namedLevel, statedLevel);
    if (headingLevel !== undefined && !styleIdByHeadingLevel.has(headingLevel)) {
      styleIdByHeadingLevel.set(headingLevel, style.styleId);
      continue;
    }
    const normalized = normalizeStyleName(style.name);
    const tocLevel = BUILT_IN_TABLE_OF_CONTENTS_NAME.exec(normalized)?.groups?.["level"];
    if (tocLevel !== undefined) {
      const level = Number.parseInt(tocLevel, 10);
      if (!styleIdByTableOfContentsLevel.has(level)) {
        styleIdByTableOfContentsLevel.set(level, style.styleId);
      }
      continue;
    }
    const builtInName = asBuiltInName(normalized);
    if (builtInName !== undefined && !styleIdByBuiltInName.has(builtInName)) {
      styleIdByBuiltInName.set(builtInName, style.styleId);
    }
  }
  const defaultStyle = resolveDefaultParagraphStyle(paragraphStyles);
  const styleFor = (styleId) => (styleId === null || styleId === undefined ? undefined : paragraphStyleById.get(styleId)) ?? defaultStyle;
  const outlineLevelCache = new Map;
  return {
    outlineLevelOf: (styleId) => {
      if (outlineLevelCache.has(styleId)) {
        return outlineLevelCache.get(styleId);
      }
      const style = styleFor(styleId);
      const level = (style === undefined ? undefined : inheritedOutlineLevel(style, styleById)) ?? docDefaultOutlineLevel;
      outlineLevelCache.set(styleId, level);
      return level;
    },
    headingLevelFromNameOf: (styleId) => headingOutlineLevelFromStyleName(styleFor(styleId)?.name),
    builtInNameOf: (styleId) => {
      const name = styleFor(styleId)?.name;
      return name === undefined ? undefined : asBuiltInName(normalizeStyleName(name));
    },
    undefinedBuiltInHeadingLevelOf: (styleId) => styleId === null || styleId === undefined || paragraphStyleById.has(styleId) ? undefined : headingOutlineLevelFromStyleName(styleId),
    styleIdForHeadingLevel: (level) => styleIdByHeadingLevel.get(level),
    styleIdForTableOfContentsLevel: (level) => styleIdByTableOfContentsLevel.get(level),
    styleIdForBuiltInName: (name) => styleIdByBuiltInName.get(name)
  };
};
var EMPTY_BUILT_IN_STYLE_INDEX = createBuiltInStyleIndex([]);
var resolveHeadingLevel = (paragraph, index) => {
  const effective = paragraph.outlineLevel ?? index.outlineLevelOf(paragraph.styleId);
  if (effective !== null && effective !== undefined) {
    return headingLevelOf(effective);
  }
  return index.headingLevelFromNameOf(paragraph.styleId) ?? index.undefinedBuiltInHeadingLevelOf(paragraph.styleId);
};
var isQuoteStyle = (styleId, index) => {
  const name = index.builtInNameOf(styleId);
  return name === BUILT_IN_STYLE_NAME.quote || name === BUILT_IN_STYLE_NAME.intenseQuote;
};
export {
  BUILT_IN_STYLE_NAME,
  EMPTY_BUILT_IN_STYLE_INDEX,
  builtInHeadingStyleName,
  builtInTableOfContentsStyleName,
  createBuiltInStyleIndex,
  isQuoteStyle,
  normalizeStyleName,
  resolveHeadingLevel
};
