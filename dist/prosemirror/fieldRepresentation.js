// src/prosemirror/fieldRepresentation.ts
import { Mark } from "prosemirror-model";
import { HYPHEN_ELEMENT_MARK_NAME } from "./conversion/hyphenTextCarriers.js";
import { INLINE_WRAPPER_MARK_NAME } from "./extensions/marks/InlineWrapperExtension.js";
import { getInlineDisplayText } from "./inlineDisplayText.js";
import { RUN_IDENTITY_MARK_NAME } from "./runIdentity.js";
var FIELD_COMMENT_COVERAGE = {
  simple: "children",
  complex: "field"
};
var fieldCommentCoverage = (fieldKind) => FIELD_COMMENT_COVERAGE[fieldKind];
var fieldRequiresStructuredContent = (children) => {
  const first = children.at(0);
  return children.some((child) => !child.isText || first !== undefined && !Mark.sameSet(first.marks, child.marks) || child.marks.some((mark) => mark.type.name === RUN_IDENTITY_MARK_NAME || mark.type.name === HYPHEN_ELEMENT_MARK_NAME || mark.type.name === "footnoteRef" || mark.type.name === "hyperlink" || mark.type.name === INLINE_WRAPPER_MARK_NAME || mark.type.name === "insertion" || mark.type.name === "deletion"));
};
var canonicalFieldNode = (node) => {
  if (node.type.name !== "structuredField")
    return node;
  const displayText = getInlineDisplayText(node);
  const attrs = { ...node.attrs, displayText };
  if (fieldRequiresStructuredContent(node.content.content)) {
    return node.attrs["displayText"] === displayText ? node : node.type.create(attrs, node.content, node.marks);
  }
  let marks = node.marks;
  for (const mark of node.firstChild?.marks ?? [])
    marks = mark.addToSet(marks);
  return node.type.schema.node("field", attrs, undefined, marks);
};
export {
  canonicalFieldNode,
  fieldCommentCoverage,
  fieldRequiresStructuredContent
};
