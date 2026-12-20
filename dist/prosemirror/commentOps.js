// src/prosemirror/commentOps.ts
import { commentTextParagraph } from "../docx/commentTextParagraph.js";
import { addTrackedDeletionMark } from "./addTrackedDeletionMark.js";
import { findTextInPmParagraph } from "./paraText.js";
import { findParagraphByParaId } from "./utils/findParagraphByParaId.js";
function createComment(allocator, text, authorName, parentId) {
  return {
    id: allocator.next(),
    ...parentId === undefined && { anchorKind: "range" },
    author: authorName,
    date: new Date().toISOString(),
    content: [commentTextParagraph(text)],
    ...parentId !== undefined && { parentId }
  };
}
function addCommentToRange(view, options, allocator) {
  const { schema } = view.state;
  if (!schema.marks["comment"])
    return null;
  const range = findParagraphByParaId(view.state.doc, options.paraId);
  if (!range)
    return null;
  let from = range.from + 1;
  let to = range.to - 1;
  if (options.search) {
    const textRange = findTextInPmParagraph(view.state.doc, range.from, range.to, options.search);
    if (!textRange)
      return null;
    from = textRange.from;
    to = textRange.to;
  }
  if (from >= to)
    return null;
  const comment = createComment(allocator, options.text, options.author);
  view.dispatch(view.state.tr.addMark(from, to, schema.marks["comment"].create({ commentId: comment.id })));
  return comment;
}
function applyProposedChange(view, options, allocator) {
  const { schema } = view.state;
  if (!schema.marks["deletion"] || !schema.marks["insertion"])
    return false;
  const range = findParagraphByParaId(view.state.doc, options.paraId);
  if (!range)
    return false;
  const isInsertion = options.search === "";
  const isDeletion = options.replaceWith === "";
  if (isInsertion && isDeletion)
    return false;
  let textFrom;
  let textTo;
  if (isInsertion) {
    textFrom = range.to - 1;
    textTo = range.to - 1;
  } else {
    const textRange = findTextInPmParagraph(view.state.doc, range.from, range.to, options.search);
    if (!textRange)
      return false;
    textFrom = textRange.from;
    textTo = textRange.to;
  }
  if (textFrom < textTo) {
    let overlaps = false;
    view.state.doc.nodesBetween(textFrom, textTo, (node) => {
      for (const m of node.marks) {
        if (m.type === schema.marks["insertion"] || m.type === schema.marks["deletion"]) {
          overlaps = true;
          return false;
        }
      }
      return true;
    });
    if (overlaps)
      return false;
  }
  const revisionId = allocator.next();
  const date = new Date().toISOString();
  const deletionMark = schema.marks["deletion"].create({
    revisionId,
    author: options.author,
    date
  });
  const insertionMark = schema.marks["insertion"].create({
    revisionId,
    author: options.author,
    date
  });
  let tr = view.state.tr;
  if (!isInsertion)
    addTrackedDeletionMark({
      insertionPolicy: "preserve-pending",
      tr,
      from: textFrom,
      to: textTo,
      mark: deletionMark
    });
  if (!isDeletion)
    tr = tr.insert(textTo, schema.text(options.replaceWith, [insertionMark]));
  view.dispatch(tr);
  return true;
}
export {
  addCommentToRange,
  applyProposedChange,
  createComment
};
