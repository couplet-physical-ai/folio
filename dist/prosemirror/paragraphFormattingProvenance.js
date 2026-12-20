// src/prosemirror/paragraphFormattingProvenance.ts
import {
  paragraphIndentGroups
} from "../utils/paragraphFormattingMerge.js";
var PARAGRAPH_FORMATTING_WRITE_BACK = {
  alignment: { kind: "direct-provenance" },
  bidi: { kind: "style-resolved-attr", attr: "direction" },
  kinsoku: { kind: "style-resolved-attr", attr: "kinsoku" },
  autoSpaceDE: { kind: "style-resolved-attr", attr: "autoSpaceDE" },
  autoSpaceDN: { kind: "style-resolved-attr", attr: "autoSpaceDN" },
  overflowPunctuation: {
    kind: "style-resolved-attr",
    attr: "overflowPunctuation"
  },
  spaceBefore: { kind: "direct-provenance" },
  spaceAfter: { kind: "direct-provenance" },
  lineSpacing: { kind: "direct-provenance" },
  lineSpacingRule: { kind: "direct-provenance" },
  snapToGrid: { kind: "style-resolved-attr", attr: "snapToGrid" },
  beforeAutospacing: { kind: "direct-provenance" },
  afterAutospacing: { kind: "direct-provenance" },
  spacingExplicit: { kind: "derived" },
  spacingPreservedAttributes: { kind: "original-only" },
  indentLeft: { kind: "style-resolved-attr", attr: "indentLeft" },
  indentRight: { kind: "style-resolved-attr", attr: "indentRight" },
  indentFirstLine: { kind: "style-resolved-attr", attr: "indentFirstLine" },
  hangingIndent: { kind: "direct-provenance" },
  indentPreservedAttributes: { kind: "original-only" },
  borders: { kind: "style-resolved-attr", attr: "borders" },
  shading: { kind: "style-resolved-attr", attr: "shading" },
  tabs: { kind: "style-resolved-attr", attr: "tabs" },
  keepNext: { kind: "style-resolved-attr", attr: "keepNext" },
  keepLines: { kind: "style-resolved-attr", attr: "keepLines" },
  widowControl: { kind: "style-resolved-attr", attr: "widowControl" },
  pageBreakBefore: { kind: "style-resolved-attr", attr: "pageBreakBefore" },
  contextualSpacing: { kind: "style-resolved-attr", attr: "contextualSpacing" },
  numPr: { kind: "direct-provenance" },
  numPrFromStyle: { kind: "derived" },
  numberingStyleIndentOverrides: { kind: "derived" },
  numberingChangeXml: { kind: "original-only" },
  numberingInsertionXml: { kind: "original-only" },
  outlineLevel: { kind: "style-resolved-attr", attr: "outlineLevel" },
  styleId: { kind: "direct-provenance" },
  frame: { kind: "original-only" },
  suppressLineNumbers: { kind: "original-only" },
  suppressAutoHyphens: {
    kind: "style-resolved-attr",
    attr: "suppressAutoHyphens"
  },
  runProperties: { kind: "original-only" },
  runInWithNext: { kind: "style-resolved-attr", attr: "runInWithNext" },
  preserved: { kind: "original-only" }
};
var STYLE_RESOLVED_PARAGRAPH_FIELDS = Object.keys(PARAGRAPH_FORMATTING_WRITE_BACK).filter((field) => PARAGRAPH_FORMATTING_WRITE_BACK[field].kind === "style-resolved-attr");
var styleResolvedParagraphFormatting = (resolved) => {
  if (!resolved) {
    return;
  }
  const governed = {};
  let found = false;
  for (const field of STYLE_RESOLVED_PARAGRAPH_FIELDS) {
    const value = resolved[field];
    if (value === undefined) {
      continue;
    }
    Reflect.set(governed, field, value);
    found = true;
  }
  if (resolved.indentFirstLine !== undefined && resolved.hangingIndent !== undefined) {
    governed.hangingIndent = resolved.hangingIndent;
  }
  const overrides = resolved.numberingStyleIndentOverrides;
  const groups = paragraphIndentGroups(resolved);
  if (overrides && (!overrides.left && groups.left || !overrides.firstLine && groups.firstLine)) {
    governed.numberingStyleIndentOverrides = overrides;
    found = true;
  }
  return found ? governed : undefined;
};
export {
  PARAGRAPH_FORMATTING_WRITE_BACK,
  STYLE_RESOLVED_PARAGRAPH_FIELDS,
  styleResolvedParagraphFormatting
};
