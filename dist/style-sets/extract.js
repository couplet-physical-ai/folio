// src/style-sets/extract.ts
import { panic } from "better-result";
import {
  mintDefaultParagraphStyle,
  resolveDefaultParagraphStyle
} from "../docx/defaultParagraphStyle.js";
import { getCachedNumberingMap } from "../docx/numberingParser.js";
import { paragraphNumberingReferenceId } from "../docx/numberingReference.js";
import { normalizeStyleNumberingReferences } from "../docx/numberingReferenceNormalization.js";
import { parseDocx } from "../docx/parser.js";
import { DOCUMENT_STYLE_SET_VERSION } from "./types.js";
var inspectDocumentStyles = (document) => {
  const styles = document.package.styles?.styles ?? [];
  const defaultParagraphStyleId = resolveDefaultParagraphStyle(styles)?.styleId;
  return {
    ...defaultParagraphStyleId ? { defaultParagraphStyleId } : {},
    styles: styles.map(toCatalogEntry)
  };
};
var inspectDocumentStylesFromDocx = async (input) => inspectDocumentStyles(await parseDocx(input, {
  preloadFonts: false,
  parseHeadersFooters: false,
  parseNotes: false,
  detectVariables: false
}));
var extractDocumentStyleSet = (document, options) => {
  if (options.styleIds?.length === 0) {
    return panic("Cannot extract an empty style set");
  }
  const definitions = document.package.styles;
  const sourceStyles = definitions?.styles ?? [];
  const stylesById = new Map(sourceStyles.map((style) => [style.styleId, style]));
  const selectedStyleIds = options.styleIds === undefined ? new Set(stylesById.keys()) : collectStyleDependencyClosure(stylesById, options.styleIds);
  const styles = structuredClone(sourceStyles.filter((style) => selectedStyleIds.has(style.styleId)));
  normalizeStyleNumberingReferences({
    styles,
    numbering: document.package.numbering ? getCachedNumberingMap(document.package.numbering) : undefined
  });
  const initialParagraphStyleId = ensureInitialParagraphStyle({
    styles,
    requested: options.initialParagraphStyleId,
    hasDocDefaults: definitions?.docDefaults !== undefined
  });
  const numbering = extractReferencedNumbering(styles, document);
  const fontTable = sanitizeFontTable(document.package.fontTable);
  return structuredClone({
    version: DOCUMENT_STYLE_SET_VERSION,
    name: options.name,
    initialParagraphStyleId,
    styles: {
      ...definitions?.docDefaults ? { docDefaults: definitions.docDefaults } : {},
      ...definitions?.latentStyles ? { latentStyles: definitions.latentStyles } : {},
      styles
    },
    ...numbering ? { numbering } : {},
    ...document.package.theme ? { theme: document.package.theme } : {},
    ...fontTable ? { fontTable } : {},
    ...document.package.settings ? { settings: document.package.settings } : {}
  });
};
var extractDocumentStyleSetFromDocx = async (input, options) => {
  const document = await parseDocx(input, {
    preloadFonts: false,
    parseHeadersFooters: false,
    parseNotes: false,
    detectVariables: false
  });
  return extractDocumentStyleSet(document, options);
};
var ensureInitialParagraphStyle = ({
  styles,
  requested,
  hasDocDefaults
}) => {
  if (requested !== undefined) {
    const named = styles.find((style) => style.styleId === requested && style.type === "paragraph");
    if (!named) {
      return panic(`Initial paragraph style "${requested}" is not present in the extracted set`);
    }
    return requested;
  }
  const resolved = resolveDefaultParagraphStyle(styles);
  if (resolved) {
    return resolved.styleId;
  }
  const minted = mintDefaultParagraphStyle({
    takenStyleIds: new Set(styles.map((style) => style.styleId)),
    hasDocDefaults
  });
  styles.push(minted);
  return minted.styleId;
};
var collectStyleDependencyClosure = (stylesById, requestedStyleIds) => {
  const selected = new Set;
  const pending = [...requestedStyleIds];
  while (pending.length > 0) {
    const styleId = pending.pop();
    if (styleId === undefined || selected.has(styleId)) {
      continue;
    }
    const style = stylesById.get(styleId);
    if (!style) {
      return panic(`Cannot extract unknown style "${styleId}"`);
    }
    selected.add(styleId);
    for (const dependency of [style.basedOn, style.next, style.link]) {
      if (dependency !== undefined && !selected.has(dependency)) {
        pending.push(dependency);
      }
    }
  }
  return selected;
};
var extractReferencedNumbering = (styles, document) => {
  const source = document.package.numbering;
  if (!source) {
    return;
  }
  const referencedNumIds = new Set;
  for (const style of styles) {
    const numId = paragraphNumberingReferenceId(style.pPr?.numPr);
    if (numId !== undefined) {
      referencedNumIds.add(numId);
    }
  }
  if (referencedNumIds.size === 0) {
    return;
  }
  const nums = source.nums.filter((numbering) => referencedNumIds.has(numbering.numId));
  const referencedAbstractNumIds = new Set(nums.map((numbering) => numbering.abstractNumId));
  const abstractNums = source.abstractNums.filter((numbering) => referencedAbstractNumIds.has(numbering.abstractNumId));
  return { abstractNums, nums };
};
var sanitizeFontTable = (fontTable) => {
  if (!fontTable) {
    return;
  }
  return {
    fonts: fontTable.fonts.map(stripFontSourceData)
  };
};
var stripFontSourceData = ({
  embedRegular: _embedRegular,
  embedBold: _embedBold,
  embedItalic: _embedItalic,
  embedBoldItalic: _embedBoldItalic,
  preserved: _preserved,
  preservedAttributes: _preservedAttributes,
  ...font
}) => font;
var toCatalogEntry = (style) => {
  const entry = {
    styleId: style.styleId,
    name: style.name ?? style.styleId,
    type: style.type,
    role: styleRole(style),
    dependencies: [
      ...new Set([style.basedOn, style.next, style.link].filter((dependency) => dependency !== undefined))
    ]
  };
  const numberingId = paragraphNumberingReferenceId(style.pPr?.numPr);
  if (numberingId !== undefined) {
    entry.numberingId = numberingId;
  }
  return entry;
};
var styleRole = (style) => {
  if (style.default) {
    return "default";
  }
  if (style.qFormat) {
    return "quick";
  }
  if (!style.hidden && !style.semiHidden) {
    return "available";
  }
  return "supporting";
};
export {
  extractDocumentStyleSet,
  extractDocumentStyleSetFromDocx,
  inspectDocumentStyles,
  inspectDocumentStylesFromDocx
};
