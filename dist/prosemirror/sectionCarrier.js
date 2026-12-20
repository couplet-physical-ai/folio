// src/prosemirror/sectionCarrier.ts
var SECTION_BREAK_TYPES = [
  "nextPage",
  "nextColumn",
  "continuous",
  "evenPage",
  "oddPage"
];
var isSectionBreakType = (value) => SECTION_BREAK_TYPES.some((type) => type === value);
var parseSectionBreakType = (value) => isSectionBreakType(value) ? value : null;
var sectionPropertiesOf = (paragraph) => paragraph.attrs["_sectionProperties"] ?? null;
var paragraphHoldsOnlySectionMark = (paragraph) => sectionPropertiesOf(paragraph) !== null && paragraph.content.size === 0;
var sectionRecordCopyPositions = (doc) => {
  const lastCarrier = new Map;
  const copies = [];
  const visit = (parent, parentStart) => {
    parent.forEach((node, offset) => {
      const position = parentStart + offset;
      if (!node.isTextblock) {
        if (!node.isLeaf)
          visit(node, position + 1);
        return;
      }
      if (node.type.name !== "paragraph")
        return;
      const record = sectionPropertiesOf(node);
      if (record === null)
        return;
      const earlier = lastCarrier.get(record);
      if (earlier !== undefined)
        copies.push(earlier);
      lastCarrier.set(record, position);
    });
  };
  visit(doc, 0);
  return copies;
};
var sectionBreakTypeOf = (properties) => properties?.sectionStart ?? null;
var mintSectionProperties = (breakType) => ({
  sectionStart: breakType
});
export {
  SECTION_BREAK_TYPES,
  mintSectionProperties,
  paragraphHoldsOnlySectionMark,
  parseSectionBreakType,
  sectionBreakTypeOf,
  sectionPropertiesOf,
  sectionRecordCopyPositions
};
