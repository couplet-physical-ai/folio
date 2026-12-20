// src/controller/textPositionLookup.ts
import { OP_STORIES } from "@stll/docx-core/ops";
import { COMMENT_REFERENCE_NODE_NAME } from "../prosemirror/extensions/nodes/CommentReferenceExtension.js";
import { TEXT_BOX_ANCHOR_NODE_NAME } from "../prosemirror/extensions/nodes/TextBoxAnchorExtension.js";
import { findParagraphByParaId } from "../prosemirror/utils/findParagraphByParaId.js";
import { isZeroWidthAnchor } from "../prosemirror/zeroWidthAnchors.js";
var legacyLeafUnits = (node) => {
  if (node.isText)
    return node.text?.length ?? 0;
  if (isZeroWidthAnchor(node) && node.type.name !== COMMENT_REFERENCE_NODE_NAME && node.type.name !== TEXT_BOX_ANCHOR_NODE_NAME)
    return 0;
  return 1;
};
var legacyEditorPositionAt = (doc, position) => {
  if (position.story !== OP_STORIES.MAIN)
    return null;
  const paragraph = findParagraphByParaId(doc, position.blockId);
  return paragraph === null ? null : legacyParagraphPositionAt({
    paragraph: paragraph.node,
    contentStart: paragraph.from + 1,
    position
  });
};
var legacyParagraphPositionAt = ({
  paragraph,
  contentStart,
  position
}) => {
  if (!Number.isInteger(position.offset) || position.offset < 0)
    return null;
  const ordinal = position.zeroWidthBefore;
  if (ordinal !== undefined && (!Number.isInteger(ordinal) || ordinal < 0))
    return null;
  let logical = 0;
  let passedMarkers = 0;
  let candidateOrdinal = -1;
  const candidates = new Set;
  const record = (at) => {
    if (logical !== position.offset)
      return;
    if (ordinal !== undefined && passedMarkers !== ordinal)
      return;
    if (passedMarkers < candidateOrdinal)
      return;
    if (passedMarkers > candidateOrdinal)
      candidates.clear();
    candidateOrdinal = passedMarkers;
    candidates.add(at);
  };
  const visit = (parent, start) => {
    record(start);
    parent.forEach((node, offset) => {
      const at = start + offset;
      record(at);
      if (!node.isLeaf) {
        visit(node, at + 1);
      } else {
        const units = legacyLeafUnits(node);
        if (node.isText && logical < position.offset && position.offset < logical + units) {
          const before = logical;
          logical = position.offset;
          passedMarkers = 0;
          record(at + position.offset - before);
          logical = before;
        }
        if (units === 0)
          passedMarkers += 1;
        else {
          logical += units;
          passedMarkers = 0;
        }
      }
      record(at + node.nodeSize);
    });
    record(start + parent.content.size);
  };
  visit(paragraph, contentStart);
  return candidates.size === 1 ? candidates.values().next().value ?? null : null;
};
export {
  legacyEditorPositionAt,
  legacyLeafUnits,
  legacyParagraphPositionAt
};
