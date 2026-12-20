// src/style-sets/styleSetNormalization.ts
import { panic } from "better-result";
import { PARSE_WARNING_CODES } from "@stll/docx-core/model";
import {
  mintDefaultParagraphStyle,
  resolveDefaultParagraphStyle
} from "../docx/defaultParagraphStyle.js";
import { getCachedNumberingMap } from "../docx/numberingParser.js";
import { normalizeStyleNumberingReferences } from "../docx/numberingReferenceNormalization.js";
import { DOCUMENT_STYLE_SET_VERSION } from "./types.js";
var DUPLICATE_STYLE_ID_WARNING = PARSE_WARNING_CODES.styleSetDuplicateStyleId;
var INITIAL_PARAGRAPH_STYLE_WARNING = PARSE_WARNING_CODES.styleSetInitialStyleMissing;
var UNNUMBERED_STYLE_SET_STYLE_WARNING = PARSE_WARNING_CODES.unnumberedStyle;
var STYLE_SET_PART = "style-set";
var normalizeDocumentStyleSet = (styleSet, context) => {
  if (styleSet.version !== DOCUMENT_STYLE_SET_VERSION) {
    return panic(`Unsupported document style set version: ${String(styleSet.version)}`);
  }
  if (styleSet.name.trim().length === 0) {
    return panic("Document style set name cannot be empty");
  }
  const scoped = context?.scoped({ part: STYLE_SET_PART });
  const normalized = structuredClone(styleSet);
  const styles = dropDuplicateStyleIds(normalized.styles.styles, scoped);
  normalized.styles.styles = styles;
  const unnumbered = normalizeStyleNumberingReferences({
    styles,
    numbering: normalized.numbering ? getCachedNumberingMap(normalized.numbering) : undefined
  });
  for (const styleId of unnumbered.unnumberedStyleIds) {
    scoped?.warn({
      code: UNNUMBERED_STYLE_SET_STYLE_WARNING,
      value: styleId,
      at: `style "${styleId}"`
    });
  }
  normalized.initialParagraphStyleId = resolveInitialParagraphStyleId({
    styles,
    requested: styleSet.initialParagraphStyleId,
    hasDocDefaults: normalized.styles.docDefaults !== undefined,
    context: scoped
  });
  return normalized;
};
var dropDuplicateStyleIds = (styles, context) => {
  const seen = new Set;
  const kept = [];
  for (const style of styles) {
    if (seen.has(style.styleId)) {
      context?.warn({
        code: DUPLICATE_STYLE_ID_WARNING,
        value: style.styleId,
        at: `style "${style.styleId}"`
      });
      continue;
    }
    seen.add(style.styleId);
    kept.push(style);
  }
  return kept;
};
var resolveInitialParagraphStyleId = ({
  styles,
  requested,
  hasDocDefaults,
  context
}) => {
  const named = styles.find((style) => style.styleId === requested && style.type === "paragraph");
  if (named) {
    return requested;
  }
  const resolved = resolveDefaultParagraphStyle(styles);
  const replacement = resolved ?? (() => {
    const minted = mintDefaultParagraphStyle({
      takenStyleIds: new Set(styles.map((style) => style.styleId)),
      hasDocDefaults
    });
    styles.push(minted);
    return minted;
  })();
  context?.warn({
    code: INITIAL_PARAGRAPH_STYLE_WARNING,
    value: requested,
    at: `style "${replacement.styleId}"`
  });
  return replacement.styleId;
};
export {
  DUPLICATE_STYLE_ID_WARNING,
  INITIAL_PARAGRAPH_STYLE_WARNING,
  STYLE_SET_PART,
  UNNUMBERED_STYLE_SET_STYLE_WARNING,
  normalizeDocumentStyleSet
};
