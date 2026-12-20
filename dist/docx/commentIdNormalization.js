// src/docx/commentIdNormalization.ts
import { PARSE_WARNING_CODES } from "@stll/docx-core/model";
var DUPLICATE_COMMENT_ID_WARNING = PARSE_WARNING_CODES.duplicateCommentId;
var normalizeCommentIds = (comments) => {
  const seen = new Set;
  let kept = 0;
  for (const comment of comments) {
    if (seen.has(comment.id)) {
      continue;
    }
    seen.add(comment.id);
    comments[kept] = comment;
    kept += 1;
  }
  const droppedDuplicateComments = comments.length - kept;
  comments.length = kept;
  return { droppedDuplicateComments };
};
export {
  DUPLICATE_COMMENT_ID_WARNING,
  normalizeCommentIds
};
