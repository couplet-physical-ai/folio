// src/ai-edits/comment-lifecycle.ts
import {
  isCommentAnchorCarrierType,
  withoutCommentThreads
} from "@stll/docx-core/ops";
import { visitCommentMarkers } from "../docx/commentAnchorIndex.js";
import { expectCommentRangeBoundaryAttrs } from "../prosemirror/commentRangeBoundaryAttrs.js";
import { readCommentReferenceAttrs } from "../prosemirror/commentReferenceAttrs.js";
import { COMMENT_RANGE_BOUNDARY_NODE_NAME } from "../prosemirror/extensions/nodes/CommentRangeBoundaryExtension.js";
import { COMMENT_REFERENCE_NODE_NAME } from "../prosemirror/extensions/nodes/CommentReferenceExtension.js";
import { RANGE_ANCHOR_NODE_NAME } from "../prosemirror/extensions/nodes/RangeAnchorExtension.js";
import { readRangeAnchorAttrs } from "../prosemirror/rangeAnchorAttrs.js";
var ownCommentAnchorIds = (node) => {
  if (node.type.name === COMMENT_REFERENCE_NODE_NAME) {
    const attrs = readCommentReferenceAttrs(node);
    return attrs.ok ? [attrs.value.commentId] : [];
  }
  if (node.type.name === RANGE_ANCHOR_NODE_NAME) {
    const attrs = readRangeAnchorAttrs(node);
    return attrs.ok ? attrs.value.markers.flatMap((marker) => marker.type === "commentRangeStart" ? [marker.id] : []) : [];
  }
  if (node.type.name === COMMENT_RANGE_BOUNDARY_NODE_NAME)
    return [expectCommentRangeBoundaryAttrs(node).marker.id];
  return [];
};
var commentAnchorIdsForNode = (node) => {
  const ids = [...ownCommentAnchorIds(node)];
  for (const mark of node.marks) {
    const commentId = mark.attrs["commentId"];
    if (mark.type.name === "comment" && typeof commentId === "number")
      ids.push(commentId);
  }
  return ids;
};
var isCommentAnchorCarrier = (node) => {
  let type = node.type.name;
  if (type === RANGE_ANCHOR_NODE_NAME)
    type = "commentRangeStart";
  if (type === COMMENT_REFERENCE_NODE_NAME)
    type = "commentReference";
  if (type === COMMENT_RANGE_BOUNDARY_NODE_NAME)
    type = "commentRangeStart";
  return isCommentAnchorCarrierType(type);
};
var anchoredCommentIdsInProseDoc = (doc, beforePendingDeletions) => {
  const ids = new Set;
  const addNode = (node, target = ids) => {
    for (const id of commentAnchorIdsForNode(node))
      target.add(id);
  };
  const pendingDeletionRanges = [];
  let liveText = false;
  let pendingDeletedText = false;
  doc.descendants((node, position) => {
    addNode(node);
    const pendingDeletion = node.marks.some(({ type }) => type.name === "deletion");
    if (node.isText) {
      pendingDeletedText ||= pendingDeletion;
      liveText ||= !pendingDeletion;
    }
    if (pendingDeletion) {
      pendingDeletionRanges.push({
        from: position,
        to: position + node.nodeSize
      });
    }
    return true;
  });
  if (beforePendingDeletions && pendingDeletionRanges.length > 0) {
    beforePendingDeletions.descendants((node, position) => {
      const end = position + node.nodeSize;
      if (pendingDeletionRanges.some(({ from, to }) => position < to && end > from)) {
        addNode(node);
      }
      return true;
    });
    if (pendingDeletedText && !liveText) {
      beforePendingDeletions.descendants((node) => {
        addNode(node);
        return true;
      });
    }
  }
  return ids;
};
var coveredCommentIdsInProseDoc = (doc) => {
  const ids = new Set;
  doc.descendants((node) => {
    if (!node.isInline || isCommentAnchorCarrier(node))
      return true;
    for (const mark of node.marks) {
      const commentId = mark.attrs["commentId"];
      if (mark.type.name === "comment" && typeof commentId === "number")
        ids.add(commentId);
    }
    return true;
  });
  return ids;
};
var anchoredCommentIdsInBlocks = (blocks) => {
  const ids = new Set;
  visitCommentMarkers(blocks, ({ item }) => ids.add(item.id));
  return ids;
};
var withoutLostCommentThreads = (comments, {
  anchoredBefore,
  anchoredNow
}) => {
  const droppedRootIds = new Set;
  for (const comment of comments) {
    if (comment.parentId === undefined && anchoredBefore.has(comment.id) && !anchoredNow.has(comment.id)) {
      droppedRootIds.add(comment.id);
    }
  }
  return withoutCommentThreads(comments, droppedRootIds);
};
export {
  anchoredCommentIdsInBlocks,
  anchoredCommentIdsInProseDoc,
  commentAnchorIdsForNode,
  coveredCommentIdsInProseDoc,
  isCommentAnchorCarrier,
  ownCommentAnchorIds,
  withoutLostCommentThreads
};
