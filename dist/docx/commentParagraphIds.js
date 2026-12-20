// src/docx/commentParagraphIds.ts
import { PARSE_WARNING_CODES } from "@stll/docx-core/model";
import { parseStreamingXmlWithSourceRanges } from "@stll/docx-core/xml";
import {
  isWordprocessingElement,
  mintParaId,
  paragraphMintKeys,
  storyParagraphSlots
} from "./ensureParaIds.js";
import {
  getAttributeByNamespaceUri,
  getChildElements,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var REPEATED_COMMENT_PARAGRAPH_ID_WARNING = PARSE_WARNING_CODES.repeatedCommentParagraphId;
var DECIMAL_NUMBER = /^[+-]?\d+$/u;
var commentParagraphOrdinals = (xml) => {
  const parsed = parseStreamingXmlWithSourceRanges(xml);
  if (parsed.status !== "parsed")
    return;
  const ordinals = new Map;
  for (const [index, slot] of storyParagraphSlots(parsed.value).entries()) {
    if (slot.type === "paragraph")
      ordinals.set(slot.element, index + 1);
  }
  const byComment = new Map;
  for (const comment of getChildElements(parsed.value)) {
    if (!isWordprocessingElement(comment, "comment"))
      continue;
    const rawId = getAttributeByNamespaceUri(comment, WORDPROCESSINGML_NAMESPACE_URIS, "id");
    if (rawId === null || !DECIMAL_NUMBER.test(rawId))
      continue;
    const id = Number.parseInt(rawId, 10);
    if (byComment.has(id))
      continue;
    byComment.set(id, getChildElements(comment).flatMap((child) => {
      const ordinal = ordinals.get(child);
      return ordinal === undefined ? [] : [ordinal];
    }));
  }
  return byComment;
};
var remintRepeatedCommentParagraphIds = ({
  comments,
  commentsXml,
  partPath,
  taken
}) => {
  const seen = new Set;
  const repeats = [];
  let position = 0;
  for (const comment of comments) {
    for (const [index, paragraph] of comment.content.entries()) {
      position += 1;
      const id = paragraph.paraId?.toUpperCase();
      if (id === undefined)
        continue;
      if (seen.has(id))
        repeats.push({ comment, index, paragraph, position });
      else
        seen.add(id);
    }
  }
  if (repeats.length === 0)
    return 0;
  const ordinals = commentParagraphOrdinals(commentsXml);
  const keys = paragraphMintKeys(commentsXml);
  const context = { taken };
  for (const { comment, index, paragraph, position: at } of repeats) {
    const own = ordinals?.get(comment.id);
    const ordinal = own?.length === comment.content.length ? own[index] : undefined;
    const id = ordinal === undefined ? mintParaId(context, partPath, at, undefined) : mintParaId(context, partPath, ordinal, keys);
    paragraph.paraId = id;
    paragraph.textId = id;
  }
  return repeats.length;
};
export {
  REPEATED_COMMENT_PARAGRAPH_ID_WARNING,
  remintRepeatedCommentParagraphIds
};
