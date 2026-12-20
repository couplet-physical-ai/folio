// src/prosemirror/commentBoundaryOwnership.ts
var trackedCommentBoundaryOwner = ({
  boundaries,
  type,
  commentId,
  fallback
}) => boundaries?.find((boundary) => boundary.type === type && boundary.commentId === commentId)?.owner ?? fallback;
export {
  trackedCommentBoundaryOwner
};
