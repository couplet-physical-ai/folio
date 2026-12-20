// src/docx/defaultParagraphStyle.ts
var BUILT_IN_DEFAULT_PARAGRAPH_STYLE_NAME = "Normal";
var BUILT_IN_DEFAULT_PARAGRAPH_STYLE_ID = "Normal";
var BUILT_IN_DEFAULT_PARAGRAPH_FORMATTING = {
  spaceAfter: 160,
  lineSpacing: 259,
  lineSpacingRule: "auto"
};
var mintDefaultParagraphStyle = ({
  takenStyleIds,
  hasDocDefaults
}) => {
  let styleId = BUILT_IN_DEFAULT_PARAGRAPH_STYLE_ID;
  for (let suffix = 1;takenStyleIds.has(styleId); suffix += 1) {
    styleId = `${BUILT_IN_DEFAULT_PARAGRAPH_STYLE_ID}${suffix}`;
  }
  return {
    styleId,
    type: "paragraph",
    name: BUILT_IN_DEFAULT_PARAGRAPH_STYLE_NAME,
    default: true,
    ...hasDocDefaults ? {} : { pPr: { ...BUILT_IN_DEFAULT_PARAGRAPH_FORMATTING } }
  };
};
var resolveDefaultParagraphStyle = (styles) => {
  let flagged;
  let namedBuiltIn;
  let idBuiltIn;
  for (const style of styles) {
    if (style.type !== "paragraph") {
      continue;
    }
    if (style.default) {
      flagged = style;
    }
    if (namedBuiltIn === undefined && style.name === BUILT_IN_DEFAULT_PARAGRAPH_STYLE_NAME) {
      namedBuiltIn = style;
    }
    if (idBuiltIn === undefined && style.styleId === BUILT_IN_DEFAULT_PARAGRAPH_STYLE_ID) {
      idBuiltIn = style;
    }
  }
  return flagged ?? namedBuiltIn ?? idBuiltIn;
};
export {
  BUILT_IN_DEFAULT_PARAGRAPH_FORMATTING,
  BUILT_IN_DEFAULT_PARAGRAPH_STYLE_ID,
  BUILT_IN_DEFAULT_PARAGRAPH_STYLE_NAME,
  mintDefaultParagraphStyle,
  resolveDefaultParagraphStyle
};
