// src/prosemirror/projectionReview.ts
import { sameStatedParagraphNumbering } from "../docx/numberingReference.js";
import { expectParagraphAttrs } from "./attrs/index.js";
import { enclosingRevisionIds } from "./contentControlRevisions.js";
import { INLINE_CONTENT_CONTROL_NODE_NAME } from "./extensions/nodes/SdtExtension.js";
import { isPPrMarkAttr, paragraphMarkWasAdded } from "./revisionCarriers.js";
import {
  extractTrackedChanges
} from "./utils/extractTrackedChanges.js";
function addCommentMark(commentId) {
  return (state, dispatch) => {
    const { from, to, empty } = state.selection;
    if (empty) {
      return false;
    }
    const commentType = state.schema.marks["comment"];
    if (!commentType) {
      return false;
    }
    if (dispatch) {
      const tr = state.tr.addMark(from, to, commentType.create({ commentId }));
      dispatch(tr);
    }
    return true;
  };
}
function removeCommentMark(commentId) {
  return (state, dispatch) => {
    const commentType = state.schema.marks["comment"];
    if (!commentType) {
      return false;
    }
    if (dispatch) {
      const tr = state.tr;
      state.doc.descendants((node, pos) => {
        if (node.isText) {
          for (const mark of node.marks) {
            if (mark.type === commentType && mark.attrs["commentId"] === commentId) {
              tr.removeMark(pos, pos + node.nodeSize, mark);
            }
          }
        }
      });
      if (tr.steps.length > 0) {
        dispatch(tr);
      }
    }
    return true;
  };
}
function readRevisionInfo(info) {
  const revision = {};
  if (typeof info?.author === "string") {
    revision.author = info.author;
  }
  if (typeof info?.date === "string") {
    revision.date = info.date;
  }
  if (typeof info?.id === "number") {
    revision.revisionId = info.id;
  }
  return revision;
}
function getListPropertyChangeType(node, change) {
  const previousFormatting = change.previousFormatting;
  if (previousFormatting == null || !Object.hasOwn(previousFormatting, "numPr")) {
    return null;
  }
  const current = expectParagraphAttrs(node).numPr;
  const previous = previousFormatting["numPr"] ?? undefined;
  if (sameStatedParagraphNumbering(previous, current)) {
    return null;
  }
  return current === undefined ? "deletion" : "insertion";
}
function toParagraphBoundaryChange(node, pos, type, info) {
  return {
    from: pos + node.nodeSize - 1,
    to: pos + node.nodeSize,
    type,
    ...readRevisionInfo(info)
  };
}
function findParagraphBoundaryChangeAtPosition(state, pos) {
  const $pos = state.doc.resolve(pos);
  const node = $pos.parent;
  if (node.type.name !== "paragraph") {
    return null;
  }
  const paragraphPos = $pos.before($pos.depth);
  const pPrMark = node.attrs["pPrMark"];
  if (isPPrMarkAttr(pPrMark)) {
    return toParagraphBoundaryChange(node, paragraphPos, paragraphMarkWasAdded(pPrMark.kind) ? "insertion" : "deletion", pPrMark.info);
  }
  const propertyChanges = expectParagraphAttrs(node)._propertyChanges;
  if (!Array.isArray(propertyChanges)) {
    return null;
  }
  for (const change of propertyChanges) {
    const type = getListPropertyChangeType(node, change);
    if (type) {
      return toParagraphBoundaryChange(node, paragraphPos, type, change.info);
    }
  }
  return null;
}
var trackedChangeEntryRevisionIds = (entry) => [
  ...new Set([
    entry.revisionId,
    ...entry.insertionRevisionId === undefined ? [] : [entry.insertionRevisionId],
    ...entry.coalescedRevisionIds ?? []
  ])
];
var pairedReplacementRangesByDoc = new WeakMap;
var pairedReplacementRanges = (state) => {
  const cached = pairedReplacementRangesByDoc.get(state.doc);
  if (cached)
    return cached;
  const ranges = [];
  const { entries } = extractTrackedChanges(state);
  for (const entry of entries) {
    if (entry.type !== "replacement" || entry.insertionRevisionId === undefined)
      continue;
    ranges.push({ from: entry.from, to: entry.to });
  }
  pairedReplacementRangesByDoc.set(state.doc, ranges);
  return ranges;
};
var pairedReplacementRangeAt = ({
  ranges,
  from,
  to
}) => {
  let low = 0;
  let high = ranges.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (ranges[middle].from <= from)
      low = middle + 1;
    else
      high = middle;
  }
  const candidate = ranges[low - 1];
  return candidate && from >= candidate.from && to <= candidate.to ? candidate : undefined;
};
function findChangeAtPosition(state, from, to) {
  if (from !== to) {
    return { from, to };
  }
  const insertionType = state.schema.marks["insertion"];
  const deletionType = state.schema.marks["deletion"];
  if (!insertionType && !deletionType) {
    return { from, to };
  }
  const $pos = state.doc.resolve(from);
  const node = $pos.parent;
  if (!node.inlineContent) {
    return { from, to };
  }
  let markStart = from;
  let markEnd = from;
  let foundMark;
  node.forEach((child, offset) => {
    const childStart = $pos.start() + offset;
    const childEnd = childStart + child.nodeSize;
    if (from >= childStart && from <= childEnd && child.isText) {
      for (const mark of child.marks) {
        if (mark.type === insertionType || mark.type === deletionType) {
          foundMark = mark;
          markStart = childStart;
          markEnd = childEnd;
        }
      }
    }
  });
  if (foundMark === undefined) {
    const paragraphChange = findParagraphBoundaryChangeAtPosition(state, from);
    return paragraphChange ? { from: paragraphChange.from, to: paragraphChange.to } : { from, to };
  }
  const sameMark = foundMark;
  const children = [];
  node.forEach((child, offset) => {
    if (!child.isText) {
      return;
    }
    const childStart = $pos.start() + offset;
    children.push({
      childStart,
      childEnd: childStart + child.nodeSize,
      marks: child.marks
    });
  });
  let extended = true;
  while (extended) {
    extended = false;
    for (const child of children) {
      if (!child.marks.some((m) => m.eq(sameMark))) {
        continue;
      }
      if (child.childEnd === markStart) {
        markStart = child.childStart;
        extended = true;
      }
      if (child.childStart === markEnd) {
        markEnd = child.childEnd;
        extended = true;
      }
    }
  }
  return { from: markStart, to: markEnd };
}
function expandTrackedChangeRange(state, mark, fromHint, toHint) {
  const carriesSameInlineMark = (node) => node?.isInline === true && node.marks.some((m) => m.eq(mark));
  let from = fromHint;
  let to = toHint;
  const revisionId = mark.attrs["revisionId"];
  for (;; ) {
    let $from = state.doc.resolve(from);
    let nodeBefore = $from.nodeBefore;
    while (carriesSameInlineMark(nodeBefore)) {
      from -= nodeBefore.nodeSize;
      $from = state.doc.resolve(from);
      nodeBefore = $from.nodeBefore;
    }
    let $to = state.doc.resolve(to);
    let nodeAfter = $to.nodeAfter;
    while (carriesSameInlineMark(nodeAfter)) {
      to += nodeAfter.nodeSize;
      $to = state.doc.resolve(to);
      nodeAfter = $to.nodeAfter;
    }
    const control = $from.parent;
    if (control.type.name !== INLINE_CONTENT_CONTROL_NODE_NAME || typeof revisionId !== "number" || !enclosingRevisionIds(control).includes(revisionId) || from !== $from.start() || to !== $from.end()) {
      return { from, to };
    }
    from = $from.before();
    to = $from.after();
  }
}
function findNextChange(state, startPos) {
  const insertionType = state.schema.marks["insertion"];
  const deletionType = state.schema.marks["deletion"];
  if (!insertionType && !deletionType) {
    return null;
  }
  const replacementRanges = pairedReplacementRanges(state);
  const result = { value: null };
  state.doc.descendants((node, pos) => {
    if (result.value) {
      return false;
    }
    if (!node.isInline) {
      return;
    }
    if (pos + node.nodeSize <= startPos) {
      return;
    }
    for (const mark of node.marks) {
      if (mark.type === insertionType || mark.type === deletionType) {
        const paired = pairedReplacementRangeAt({
          ranges: replacementRanges,
          from: pos,
          to: pos + node.nodeSize
        });
        const expanded = paired ?? expandTrackedChangeRange(state, mark, pos, pos + node.nodeSize);
        result.value = {
          from: expanded.from,
          to: expanded.to,
          type: mark.type === insertionType ? "insertion" : "deletion"
        };
        return false;
      }
    }
    return;
  });
  if (result.value === null && startPos > 0) {
    return findNextChange(state, 0);
  }
  return result.value;
}
function findPreviousChange(state, startPos) {
  const insertionType = state.schema.marks["insertion"];
  const deletionType = state.schema.marks["deletion"];
  if (!insertionType && !deletionType) {
    return null;
  }
  const replacementRanges = pairedReplacementRanges(state);
  const result = { value: null };
  let resultMark = null;
  state.doc.descendants((node, pos) => {
    if (!node.isInline) {
      return;
    }
    if (pos >= startPos) {
      return false;
    }
    if (result.value && resultMark && pos < result.value.to && node.marks.every((m) => m.type !== insertionType && m.type !== deletionType || m.eq(resultMark))) {
      return;
    }
    for (const mark of node.marks) {
      if (mark.type === insertionType || mark.type === deletionType) {
        const paired = pairedReplacementRangeAt({
          ranges: replacementRanges,
          from: pos,
          to: pos + node.nodeSize
        });
        const expanded = paired ?? expandTrackedChangeRange(state, mark, pos, pos + node.nodeSize);
        result.value = {
          from: expanded.from,
          to: expanded.to,
          type: mark.type === insertionType ? "insertion" : "deletion"
        };
        resultMark = mark;
      }
    }
    return;
  });
  if (result.value === null && startPos < state.doc.content.size) {
    return findPreviousChange(state, state.doc.content.size);
  }
  return result.value;
}
export {
  addCommentMark,
  findChangeAtPosition,
  findNextChange,
  findParagraphBoundaryChangeAtPosition,
  findPreviousChange,
  removeCommentMark,
  trackedChangeEntryRevisionIds
};
