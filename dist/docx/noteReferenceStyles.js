// src/docx/noteReferenceStyles.ts
import { BUILT_IN_STYLE_NAME } from "./builtInStyles.js";
var COMMENT_REFERENCE_STYLE_ID = "CommentReference";
var FOOTNOTE_REFERENCE_STYLE_ID = "FootnoteReference";
var ENDNOTE_REFERENCE_STYLE_ID = "EndnoteReference";
var DEFAULT_CHARACTER_STYLE_ID = "DefaultParagraphFont";
var referenceStyle = (styleId, name, superscript) => ({
  styleId,
  type: "character",
  name,
  uiPriority: 99,
  semiHidden: true,
  unhideWhenUsed: true,
  rPr: superscript ? { vertAlign: "superscript" } : { fontSize: 16 }
});
var REFERENCE_STYLES = {
  comments: () => referenceStyle(COMMENT_REFERENCE_STYLE_ID, BUILT_IN_STYLE_NAME.commentReference, false),
  footnotes: () => referenceStyle(FOOTNOTE_REFERENCE_STYLE_ID, BUILT_IN_STYLE_NAME.footnoteReference, true),
  endnotes: () => referenceStyle(ENDNOTE_REFERENCE_STYLE_ID, BUILT_IN_STYLE_NAME.endnoteReference, true)
};
var noteReferenceNeeds = (pkg) => ({
  comments: (pkg.comments?.length ?? 0) > 0,
  footnotes: (pkg.footnotes?.length ?? 0) > 0,
  endnotes: (pkg.endnotes?.length ?? 0) > 0
});
var missingNoteReferenceStyles = (styles, needs) => {
  const defined = new Set((styles?.styles ?? []).map((style) => style.styleId));
  const basedOn = defined.has(DEFAULT_CHARACTER_STYLE_ID) ? DEFAULT_CHARACTER_STYLE_ID : undefined;
  const missing = [];
  for (const [need, create] of Object.entries(REFERENCE_STYLES)) {
    if (!needs[need]) {
      continue;
    }
    const style = create();
    if (!defined.has(style.styleId)) {
      missing.push(basedOn === undefined ? style : { ...style, basedOn });
    }
  }
  return missing;
};
export {
  COMMENT_REFERENCE_STYLE_ID,
  ENDNOTE_REFERENCE_STYLE_ID,
  FOOTNOTE_REFERENCE_STYLE_ID,
  missingNoteReferenceStyles,
  noteReferenceNeeds
};
