// src/docx/replyToComment.ts
import { setDocumentBodyComments } from "@stll/docx-core/model";
import {
  createCommentIdAllocator
} from "../prosemirror/commentIdAllocator.js";
import { deterministicHexId } from "../utils/hexId.js";
import { commentTextParagraph } from "./commentTextParagraph.js";
var usedParaIds = (comments) => {
  const ids = new Set;
  for (const comment of comments) {
    for (const paragraph of comment.content) {
      if (paragraph.paraId) {
        ids.add(paragraph.paraId.toUpperCase());
      }
    }
  }
  return ids;
};
var freshParaId = (used, seed) => {
  let attempt = 0;
  let id = deterministicHexId(seed);
  while (used.has(id.toUpperCase())) {
    attempt += 1;
    id = deterministicHexId(`${seed}:${String(attempt)}`);
  }
  used.add(id.toUpperCase());
  return id;
};
var createReply = ({
  comments,
  parentCommentId,
  input,
  commentIds
}) => {
  const parent = comments.find((comment) => comment.id === parentCommentId);
  if (!parent) {
    return null;
  }
  const threadRootId = parent.parentId ?? parent.id;
  const threadRoot = comments.find((comment) => comment.id === threadRootId) ?? parent;
  const rootLastParagraph = (threadRoot.content ?? []).at(-1);
  if (!rootLastParagraph) {
    return null;
  }
  for (const { id } of comments) {
    commentIds.seedAbove(id);
  }
  const used = usedParaIds(comments);
  if (!rootLastParagraph.paraId) {
    rootLastParagraph.paraId = freshParaId(used, `comment:${String(threadRootId)}`);
  }
  const id = commentIds.next();
  const replyParagraph = commentTextParagraph(input.text);
  replyParagraph.paraId = freshParaId(used, `comment:${String(id)}`);
  return {
    id,
    author: input.author,
    date: input.date ?? new Date().toISOString(),
    parentId: threadRootId,
    content: [replyParagraph],
    ...input.initials !== undefined ? { initials: input.initials } : {}
  };
};
var replyToComment = (doc, parentCommentId, input) => {
  const comments = doc.package.document.comments ?? [];
  const reply = createReply({
    comments,
    parentCommentId,
    input,
    commentIds: createCommentIdAllocator()
  });
  if (!reply) {
    return null;
  }
  setDocumentBodyComments(doc.package.document, [...comments, reply]);
  return reply;
};
export {
  createReply,
  replyToComment
};
