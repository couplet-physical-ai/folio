// src/prosemirror/commentIdAllocator.ts
import { TaggedError } from "better-result";
import { MAX_REVISION_ID } from "@stll/docx-core/model";
import {
  expectCommentRangeBoundaryAttrs,
  isCommentRangeBoundaryNode
} from "./commentRangeBoundaryAttrs.js";
import {
  forEachAnnotationIdInDoc,
  seedRevisionIdsAbove
} from "./plugins/revisionIds.js";
import { readRangeAnchorAttrs } from "./rangeAnchorAttrs.js";
var PENDING_COMMENT_ID = -1;
var CommentIdSpaceExhaustedErrorBase = TaggedError("CommentIdSpaceExhaustedError");

class CommentIdSpaceExhaustedError extends CommentIdSpaceExhaustedErrorBase {
}
var allocatorOver = (state) => ({
  next: () => {
    if (state.reservedIds.size >= MAX_REVISION_ID) {
      throw new CommentIdSpaceExhaustedError({
        message: "The OOXML comment ID space is exhausted."
      });
    }
    while (state.reservedIds.has(state.nextId)) {
      state.nextId = state.nextId === MAX_REVISION_ID ? 1 : state.nextId + 1;
    }
    const id = state.nextId;
    state.reservedIds.add(id);
    state.nextId = id === MAX_REVISION_ID ? 1 : id + 1;
    return id;
  },
  seedAbove: (id) => {
    if (!Number.isInteger(id) || id < 0 || id > MAX_REVISION_ID)
      return;
    if (id > 0)
      state.reservedIds.add(id);
    if (id >= state.nextId) {
      state.nextId = id === MAX_REVISION_ID ? 1 : id + 1;
    }
  },
  clone: () => allocatorOver({
    nextId: state.nextId,
    reservedIds: new Set(state.reservedIds)
  })
});
var createCommentIdAllocator = () => allocatorOver({ nextId: 1, reservedIds: new Set });
function seedCommentAllocator(allocator, comments, view) {
  let max = 0;
  for (const comment of comments ?? []) {
    allocator.seedAbove(comment.id);
    if (Number.isInteger(comment.id) && comment.id > max && comment.id <= MAX_REVISION_ID) {
      max = comment.id;
    }
  }
  if (view) {
    view.state.doc.descendants((node) => {
      for (const mark of node.marks) {
        const id = mark.attrs["commentId"];
        if (typeof id === "number")
          allocator.seedAbove(id);
      }
      if (node.type.name === "commentReference") {
        const id = node.attrs["commentId"];
        if (typeof id === "number")
          allocator.seedAbove(id);
      }
      if (node.type.name === "rangeAnchor") {
        const attrs = readRangeAnchorAttrs(node);
        if (attrs.ok) {
          for (const marker of attrs.value.markers)
            if (marker.type === "commentRangeStart")
              allocator.seedAbove(marker.id);
        }
      }
      if (isCommentRangeBoundaryNode(node)) {
        allocator.seedAbove(expectCommentRangeBoundaryAttrs(node).marker.id);
      }
    });
    forEachAnnotationIdInDoc(view.state.doc, (id) => {
      allocator.seedAbove(id);
      max = Math.max(max, id);
    });
  }
  allocator.seedAbove(max);
  seedRevisionIdsAbove(max);
}
export {
  CommentIdSpaceExhaustedError,
  PENDING_COMMENT_ID,
  createCommentIdAllocator,
  seedCommentAllocator
};
