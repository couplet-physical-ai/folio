// src/prosemirror/paragraphAlignment.ts
var directParagraphAlignment = (attrs) => {
  if (attrs._originalFormatting?.alignment != null) {
    return attrs._originalFormatting.alignment;
  }
  if (attrs.alignment != null && attrs.alignment !== attrs.alignmentFromStyle) {
    return attrs.alignment;
  }
  return;
};
export {
  directParagraphAlignment
};
