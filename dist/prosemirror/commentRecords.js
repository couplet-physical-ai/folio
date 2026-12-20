// src/prosemirror/commentRecords.ts
import { panic } from "better-result";
import { closeHistory } from "prosemirror-history";
import {
  Plugin,
  Selection
} from "prosemirror-state";
import { Step, StepMap, StepResult } from "prosemirror-transform";
import { PENDING_COMMENT_ID } from "./commentIdAllocator.js";
import {
  isCommentRangeBoundaryNode,
  readCommentRangeBoundaryAttrs
} from "./commentRangeBoundaryAttrs.js";
import { readCommentReferenceAttrs } from "./commentReferenceAttrs.js";
import { COMMENT_REFERENCE_NODE_NAME } from "./commentReferenceIntegrity.js";
import { RANGE_ANCHOR_NODE_NAME } from "./extensions/nodes/RangeAnchorExtension.js";
import {
  mapPlacedRanges,
  pastedRepeatsOf
} from "./pastePlacement.js";
import {
  settleDroppedComments,
  settlePastedComments,
  settlePlacedComments
} from "./pastedCommentCopies.js";
import { createPluginKeyOwner } from "./pluginKeyOwner.js";
import { readRangeAnchorAttrs } from "./rangeAnchorAttrs.js";
import { SUGGESTION_BYPASS_META } from "./suggestionCommands.js";
var STEP_TYPE = "folioCommentRecords";

class CommentRecordsStep extends Step {
  before;
  after;
  constructor(before, after) {
    super();
    this.before = before;
    this.after = after;
  }
  apply(doc) {
    return StepResult.ok(doc);
  }
  getMap() {
    return StepMap.empty;
  }
  invert() {
    return new CommentRecordsStep(this.after, this.before);
  }
  map() {
    return this;
  }
  merge(other) {
    return other instanceof CommentRecordsStep && other.before === this.after ? new CommentRecordsStep(this.before, other.after) : null;
  }
  toJSON() {
    return { stepType: STEP_TYPE, before: this.before, after: this.after };
  }
  static fromJSON(_schema, json) {
    if (typeof json !== "object" || json === null || !("before" in json) || !("after" in json) || !Array.isArray(json.before) || !Array.isArray(json.after)) {
      throw new RangeError("Invalid comment records step JSON");
    }
    const { before, after } = json;
    return new CommentRecordsStep(before, after);
  }
}
Step.jsonID(STEP_TYPE, CommentRecordsStep);
var commentRecordsOwner = createPluginKeyOwner("commentRecords");
var SYNC_META = `${commentRecordsOwner.key}.sync`;
var listeners = new WeakMap;
var isDrop = (transaction) => transaction.getMeta("paste") === true || transaction.getMeta("uiEvent") === "drop";
var stepMaps = (transactions) => transactions.flatMap(({ mapping }) => mapping.maps);
var insertedRanges = ({ mapping }) => {
  const inserted = mapping.maps.flatMap((map, index) => {
    const ranges = [];
    map.forEach((_oldFrom, _oldTo, from, to) => {
      if (from < to)
        ranges.push({ from, to });
    });
    return mapPlacedRanges(ranges, mapping.maps.slice(index + 1));
  });
  const merged = [];
  for (const range of inserted.toSorted((a, b) => a.from - b.from)) {
    const last = merged.at(-1);
    if (last === undefined || last.to < range.from)
      merged.push({ ...range });
    else
      last.to = Math.max(last.to, range.to);
  }
  return merged;
};
var droppedRanges = (transactions) => {
  const at = transactions.findIndex(isDrop);
  const drop = transactions[at];
  return drop === undefined ? undefined : mapPlacedRanges(insertedRanges(drop), stepMaps(transactions.slice(at + 1)));
};
var pastedRepeats = (transactions) => transactions.flatMap((transaction, index) => pastedRepeatsOf(transaction).map((repeat) => mapPlacedRanges(repeat, stepMaps(transactions.slice(index + 1)))));
function createCommentRecordsPlugin(initial) {
  const pending = new WeakMap;
  const placed = new WeakMap;
  const settleDropped = (newState, root, comments) => {
    const records = commentRecordsOf(newState);
    const transaction = newState.tr;
    const copies = settleDroppedComments(transaction, { ...comments, records });
    if (copies === null) {
      placed.set(root, comments);
      return null;
    }
    if (records !== null && copies.length > 0)
      stepCommentRecords(newState, transaction, [...records, ...copies]);
    return transaction;
  };
  return new Plugin({
    key: commentRecordsOwner.createKey(),
    props: {
      transformPasted(slice, view, plain) {
        pending.delete(view.state);
        if (plain)
          return slice;
        if (view.dragging) {
          pending.set(view.state, { type: "dragged" });
          return slice;
        }
        const settled = settlePastedComments(slice, {
          doc: view.state.doc,
          records: commentRecordsOf(view.state),
          named: commentIdsNamedIn(view.state.doc)
        });
        if (settled.comments !== null)
          pending.set(view.state, {
            type: "pasted",
            comments: settled.comments
          });
        return settled.slice;
      }
    },
    appendTransaction: (transactions, oldState, newState) => {
      const [first] = transactions;
      if (first === undefined)
        return null;
      const appendedTo = first.getMeta("appendedTransaction");
      const root = appendedTo ?? first;
      const standing = placed.get(root);
      if (standing !== undefined) {
        placed.delete(root);
        return settleDropped(newState, root, {
          ...standing,
          ranges: mapPlacedRanges(standing.ranges, stepMaps(transactions))
        });
      }
      const paste = pending.get(oldState);
      if (paste === undefined)
        return null;
      pending.delete(oldState);
      if (paste.type === "dragged") {
        const ranges = droppedRanges(transactions);
        return ranges === undefined ? null : settleDropped(newState, root, { ranges });
      }
      const records = commentRecordsOf(newState);
      if (records === null)
        return null;
      const transaction = newState.tr;
      const { copies, kept } = settlePlacedComments(transaction, {
        comments: paste.comments,
        records,
        repeats: pastedRepeats(transactions)
      });
      if (kept.ranges.length > 0)
        placed.set(root, { ranges: kept.ranges, only: kept.ids });
      if (copies.length > 0)
        stepCommentRecords(newState, transaction, [...records, ...copies]);
      return transaction.steps.length > 0 ? transaction : null;
    },
    state: {
      init: () => ({ records: initial, origin: "sync" }),
      apply: (transaction, value) => {
        let records = value.records;
        for (const step of transaction.steps) {
          if (step instanceof CommentRecordsStep)
            records = step.after;
        }
        if (records === value.records)
          return value;
        return {
          records,
          origin: transaction.getMeta(SYNC_META) === true ? "sync" : "edit"
        };
      }
    },
    view: (created) => {
      const current = commentRecordsOwner.getState(created.state);
      if (current) {
        for (const listener of listeners.get(created) ?? []) {
          listener(current.records, "sync");
        }
      }
      return {
        update: (view, previous) => {
          const next = commentRecordsOwner.getState(view.state);
          if (!next || next === commentRecordsOwner.getState(previous))
            return;
          for (const listener of listeners.get(view) ?? []) {
            listener(next.records, next.origin);
          }
        },
        destroy: () => {
          for (const listener of listeners.get(created) ?? []) {
            listener(null, "sync");
          }
        }
      };
    }
  });
}
function commentRecordsOf(state) {
  return commentRecordsOwner.getState(state)?.records ?? null;
}
function subscribeCommentRecords(view, listener) {
  let set = listeners.get(view);
  if (!set) {
    set = new Set;
    listeners.set(view, set);
  }
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}
function commentRecordsAfter(state, transaction) {
  let records = commentRecordsOf(state);
  if (records === null)
    return null;
  for (const step of transaction.steps) {
    if (step instanceof CommentRecordsStep)
      records = step.after;
  }
  return records;
}
function stepCommentRecords(state, transaction, next) {
  const current = commentRecordsAfter(state, transaction);
  if (current === null)
    return false;
  if (current !== next)
    transaction.step(new CommentRecordsStep(current, next));
  return true;
}
function syncCommentRecords(state, next) {
  const current = commentRecordsOf(state);
  if (current === null || current === next)
    return null;
  return state.tr.step(new CommentRecordsStep(current, next)).setMeta("addToHistory", false).setMeta(SYNC_META, true);
}
function isCommentRecordsSync(transaction) {
  return transaction.getMeta(SYNC_META) === true && transaction.steps.length > 0 && transaction.steps.every((step) => step instanceof CommentRecordsStep);
}
function commentThreadIds(records, id) {
  const ids = new Set([id]);
  let added = true;
  while (added) {
    added = false;
    for (const comment of records) {
      if (!ids.has(comment.id) && comment.parentId !== undefined && ids.has(comment.parentId)) {
        ids.add(comment.id);
        added = true;
      }
    }
  }
  return ids;
}
var editTransaction = (state) => closeHistory(state.tr).setMeta(SUGGESTION_BYPASS_META, true);
function editCommentRecords(state, next) {
  const records = commentRecordsOf(state);
  if (records === null || records === next)
    return null;
  const tr = editTransaction(state);
  stepCommentRecords(state, tr, next);
  return tr;
}
function appendCommentRecords(state, additions) {
  const records = commentRecordsOf(state);
  if (records === null || additions.length === 0)
    return null;
  const tr = editTransaction(state);
  stepCommentRecords(state, tr, [...records, ...additions]);
  return tr;
}
function setCommentResolved(state, id, done) {
  const records = commentRecordsOf(state);
  if (records === null)
    return null;
  const index = records.findIndex((comment) => comment.id === id);
  const comment = records[index];
  if (!comment || (comment.done ?? false) === done)
    return null;
  const next = records.with(index, { ...comment, done });
  const tr = editTransaction(state);
  stepCommentRecords(state, tr, next);
  return tr;
}
var clampRange = (state, range) => {
  const size = state.doc.content.size;
  const from = Math.max(0, Math.min(range.from, size));
  const to = Math.max(from, Math.min(range.to, size));
  return from === to ? null : { from, to };
};
function addCommentThread(state, range, comment) {
  const records = commentRecordsOf(state);
  const commentType = state.schema.marks["comment"];
  const safe = clampRange(state, range);
  if (records === null || !commentType || !safe)
    return null;
  const tr = editTransaction(state).addMark(safe.from, safe.to, commentType.create({ commentId: comment.id }));
  stepCommentRecords(state, tr, [...records, comment]);
  return tr;
}
function markPendingComment(view, range, options) {
  const commentType = view.state.schema.marks["comment"];
  const safe = clampRange(view.state, range);
  if (!commentType || !safe)
    return false;
  const tr = view.state.tr.addMark(safe.from, safe.to, commentType.create({ commentId: PENDING_COMMENT_ID })).setMeta("addToHistory", false).setMeta(SUGGESTION_BYPASS_META, true);
  if (options?.selectEnd) {
    tr.setSelection(Selection.near(tr.doc.resolve(safe.to), -1));
  }
  view.dispatch(tr);
  return true;
}
function clearPendingComment(view, range) {
  const commentType = view.state.schema.marks["comment"];
  const safe = clampRange(view.state, range);
  if (!commentType || !safe)
    return;
  const pending = commentType.create({ commentId: PENDING_COMMENT_ID });
  if (!view.state.doc.rangeHasMark(safe.from, safe.to, pending))
    return;
  view.dispatch(view.state.tr.removeMark(safe.from, safe.to, pending).setMeta("addToHistory", false).setMeta(SUGGESTION_BYPASS_META, true));
}
function commitCommentThread(view, range, comment) {
  if (!addCommentThread(view.state, range, comment))
    return false;
  clearPendingComment(view, range);
  const tr = addCommentThread(view.state, range, comment);
  if (!tr)
    return false;
  view.dispatch(tr);
  return true;
}
var anchoredCommentId = (node) => {
  if (node.type.name === COMMENT_REFERENCE_NODE_NAME) {
    const attrs = readCommentReferenceAttrs(node);
    return attrs.ok ? attrs.value.commentId : undefined;
  }
  if (isCommentRangeBoundaryNode(node)) {
    const attrs = readCommentRangeBoundaryAttrs(node);
    return attrs.ok ? attrs.value.marker.id : undefined;
  }
  return;
};
function removeCommentAnchors(transaction, ids) {
  const marks = [];
  const nodes = [];
  transaction.doc.descendants((node, position) => {
    for (const mark of node.marks) {
      const commentId = mark.attrs["commentId"];
      if (mark.type.name === "comment" && typeof commentId === "number" && ids.has(commentId)) {
        marks.push({ from: position, to: position + node.nodeSize, mark });
      }
    }
    if (node.type.name === RANGE_ANCHOR_NODE_NAME) {
      const attrs = readRangeAnchorAttrs(node);
      if (!attrs.ok)
        return false;
      const markers = attrs.value.markers.filter((marker) => marker.type !== "commentRangeStart" && marker.type !== "commentRangeEnd" || !ids.has(marker.id));
      if (markers.length !== attrs.value.markers.length)
        nodes.push(markers.length === 0 ? { type: "delete", from: position, to: position + node.nodeSize } : {
          type: "replace",
          from: position,
          to: position + node.nodeSize,
          replacement: node.type.create({ markers }, null, node.marks)
        });
      return false;
    }
    const anchored = anchoredCommentId(node);
    if (anchored !== undefined && ids.has(anchored)) {
      nodes.push({
        type: "delete",
        from: position,
        to: position + node.nodeSize
      });
      return false;
    }
    return true;
  });
  for (const { from, to, mark } of marks) {
    transaction.removeMark(from, to, mark);
  }
  for (const node of nodes.toReversed()) {
    switch (node.type) {
      case "delete":
        transaction.delete(node.from, node.to);
        break;
      case "replace":
        transaction.replaceWith(node.from, node.to, node.replacement);
        break;
      default: {
        const exhaustive = node;
        panic(`Unknown comment anchor change: ${exhaustive}`);
      }
    }
  }
}
function deleteCommentThread(state, id) {
  const records = commentRecordsOf(state);
  if (records === null)
    return null;
  const ids = commentThreadIds(records, id);
  const next = records.filter((comment) => !ids.has(comment.id));
  const tr = editTransaction(state);
  removeCommentAnchors(tr, ids);
  stepCommentRecords(state, tr, next);
  return tr.steps.length > 0 ? tr : null;
}
function commentIdsNamedIn(doc) {
  const ids = new Set;
  doc.descendants((node) => {
    for (const mark of node.marks) {
      const commentId = mark.attrs["commentId"];
      if (mark.type.name === "comment" && typeof commentId === "number")
        ids.add(commentId);
    }
    if (node.type.name === RANGE_ANCHOR_NODE_NAME) {
      const attrs = readRangeAnchorAttrs(node);
      if (attrs.ok) {
        for (const marker of attrs.value.markers)
          if (marker.type === "commentRangeStart")
            ids.add(marker.id);
      }
    }
    const anchored = anchoredCommentId(node);
    if (anchored !== undefined)
      ids.add(anchored);
    return true;
  });
  return ids;
}
function retireThreadsResolvedAway(state, transaction) {
  if (transaction.doc === state.doc)
    return;
  const records = commentRecordsAfter(state, transaction);
  if (records === null || records.length === 0)
    return;
  const before = commentIdsNamedIn(state.doc);
  if (before.size === 0)
    return;
  const after = commentIdsNamedIn(transaction.doc);
  const retired = new Set;
  for (const id of before) {
    if (after.has(id) || id === PENDING_COMMENT_ID)
      continue;
    for (const threadId of commentThreadIds(records, id))
      retired.add(threadId);
  }
  if (retired.size === 0)
    return;
  const next = records.filter(({ id }) => !retired.has(id));
  if (next.length !== records.length)
    stepCommentRecords(state, transaction, next);
}
function recordCreatedComments(state, transaction, created) {
  if (created.length === 0)
    return;
  const records = commentRecordsAfter(state, transaction);
  if (records === null)
    return;
  const known = new Set(records.map(({ id }) => id));
  const named = commentIdsNamedIn(transaction.doc);
  const additions = created.filter(({ id }) => named.has(id) && !known.has(id));
  if (additions.length > 0)
    stepCommentRecords(state, transaction, [...records, ...additions]);
}
function recordingCommentsView(view, created) {
  return {
    get state() {
      return view.state;
    },
    dispatch: (transaction) => {
      recordCreatedComments(view.state, transaction, created);
      view.dispatch(transaction);
    }
  };
}
function expectCommentRecords(state) {
  return commentRecordsOf(state) ?? panic("The editor state holds no comments.");
}
export {
  CommentRecordsStep,
  addCommentThread,
  appendCommentRecords,
  clearPendingComment,
  commentIdsNamedIn,
  commentRecordsAfter,
  commentRecordsOf,
  commentThreadIds,
  commitCommentThread,
  createCommentRecordsPlugin,
  deleteCommentThread,
  editCommentRecords,
  expectCommentRecords,
  isCommentRecordsSync,
  markPendingComment,
  recordCreatedComments,
  recordingCommentsView,
  removeCommentAnchors,
  retireThreadsResolvedAway,
  setCommentResolved,
  stepCommentRecords,
  subscribeCommentRecords,
  syncCommentRecords
};
