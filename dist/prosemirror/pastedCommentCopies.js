// src/prosemirror/pastedCommentCopies.ts
import {
  Fragment,
  Slice
} from "prosemirror-model";
import { MAX_REVISION_ID } from "@stll/docx-core/model";
import {
  isCommentRangeBoundaryNode,
  readCommentRangeBoundaryAttrs
} from "./commentRangeBoundaryAttrs.js";
import { isCommentRangeInertAtom } from "./commentRangeInlineAtoms.js";
import { readCommentReferenceAttrs } from "./commentReferenceAttrs.js";
import { COMMENT_REFERENCE_NODE_NAME } from "./commentReferenceIntegrity.js";
import { RANGE_ANCHOR_NODE_NAME } from "./extensions/nodes/RangeAnchorExtension.js";
import {
  mapPlacedRanges
} from "./pastePlacement.js";
import { forEachAnnotationIdInDoc } from "./plugins/revisionIds.js";
import { readRangeAnchorAttrs } from "./rangeAnchorAttrs.js";
var commentMarkId = (mark) => {
  const id = mark.attrs["commentId"];
  return mark.type.name === "comment" && typeof id === "number" ? id : undefined;
};
var nodeCommentIds = (node) => {
  if (node.type.name === COMMENT_REFERENCE_NODE_NAME) {
    const attrs = readCommentReferenceAttrs(node);
    return attrs.ok ? [attrs.value.commentId] : [];
  }
  if (isCommentRangeBoundaryNode(node)) {
    const attrs = readCommentRangeBoundaryAttrs(node);
    return attrs.ok ? [attrs.value.marker.id] : [];
  }
  if (node.type.name === RANGE_ANCHOR_NODE_NAME) {
    const attrs = readRangeAnchorAttrs(node);
    return attrs.ok ? attrs.value.markers.flatMap((marker) => marker.type === "commentRangeStart" || marker.type === "commentRangeEnd" ? [marker.id] : []) : [];
  }
  return [];
};
var rangeCommentIds = (node) => {
  if (node.type.name === COMMENT_REFERENCE_NODE_NAME)
    return [];
  if (isCommentRangeInertAtom(node))
    return nodeCommentIds(node);
  return [
    ...nodeCommentIds(node),
    ...node.marks.flatMap((mark) => {
      const id = mark.attrs["point"] === true ? undefined : commentMarkId(mark);
      return id === undefined ? [] : [id];
    })
  ];
};
var sliceComments = (fragment, out = { named: new Set, ranged: new Set }) => {
  fragment.forEach((node) => {
    for (const mark of node.marks) {
      const id = commentMarkId(mark);
      if (id !== undefined)
        out.named.add(id);
    }
    for (const id of nodeCommentIds(node))
      out.named.add(id);
    for (const id of rangeCommentIds(node))
      out.ranged.add(id);
    sliceComments(node.content, out);
  });
  return out;
};
var settledMark = (mark, { renamed, dropped, owned }) => {
  const id = commentMarkId(mark);
  if (id === undefined)
    return mark;
  if (dropped.has(id))
    return null;
  const commentId = renamed.get(id);
  if (commentId === undefined)
    return mark;
  const suggestionId = owned?.find((comment) => comment.id === commentId)?.suggestionId ?? null;
  return mark.type.create({ ...mark.attrs, commentId, suggestionId });
};
var settledAttrs = (node, { renamed, dropped }) => {
  if (node.type.name === COMMENT_REFERENCE_NODE_NAME) {
    const id = nodeCommentIds(node)[0];
    if (id !== undefined && dropped.has(id))
      return null;
    const next = id === undefined ? undefined : renamed.get(id);
    return next === undefined ? node.attrs : { ...node.attrs, commentId: next };
  }
  if (isCommentRangeBoundaryNode(node)) {
    const read = readCommentRangeBoundaryAttrs(node);
    if (!read.ok)
      return node.attrs;
    const { marker } = read.value;
    if (dropped.has(marker.id))
      return null;
    const next = renamed.get(marker.id);
    return next === undefined ? node.attrs : { ...node.attrs, marker: { ...marker, id: next } };
  }
  if (node.type.name === RANGE_ANCHOR_NODE_NAME) {
    const read = readRangeAnchorAttrs(node);
    if (!read.ok)
      return node.attrs;
    const markers = read.value.markers.flatMap((marker) => {
      const comment = marker.type === "commentRangeStart" || marker.type === "commentRangeEnd";
      if (!comment)
        return [marker];
      if (dropped.has(marker.id))
        return [];
      const next = renamed.get(marker.id);
      return [next === undefined ? marker : { ...marker, id: next }];
    });
    if (markers.length === 0)
      return null;
    return markers.length === read.value.markers.length && markers.every((marker, index) => marker === read.value.markers[index]) ? node.attrs : { ...node.attrs, markers };
  }
  return node.attrs;
};
var settleFragment = (fragment, changes) => {
  const nodes = [];
  fragment.forEach((node) => {
    const marks = node.marks.flatMap((mark) => settledMark(mark, changes) ?? []);
    if (node.isText) {
      nodes.push(node.mark(marks));
      return;
    }
    const attrs = settledAttrs(node, changes);
    if (attrs === null)
      return;
    const content = settleFragment(node.content, changes);
    nodes.push(attrs === node.attrs && content === node.content ? node.mark(marks) : node.type.create(attrs, content, marks));
  });
  return Fragment.fromArray(nodes);
};
var copyOf = (comment, id) => {
  const copy = structuredClone(comment);
  copy.id = id;
  delete copy.suggestionId;
  for (const paragraph of copy.content) {
    delete paragraph.paraId;
    delete paragraph.textId;
  }
  return copy;
};
var threadOf = (records, id) => {
  const ids = new Set([id]);
  let added = true;
  while (added) {
    added = false;
    for (const comment of records)
      if (!ids.has(comment.id) && comment.parentId !== undefined && ids.has(comment.parentId)) {
        ids.add(comment.id);
        added = true;
      }
  }
  return records.filter((comment) => ids.has(comment.id));
};
var copyThreads = ({
  ids: roots,
  records,
  doc,
  taken
}) => {
  let next = 0;
  for (const comment of records ?? [])
    next = Math.max(next, comment.id, comment.parentId ?? 0);
  forEachAnnotationIdInDoc(doc, (id) => {
    next = Math.max(next, id);
  });
  for (const id of taken)
    next = Math.max(next, id);
  const renamed = new Map;
  const dropped = new Set;
  const copies = [];
  for (const id of roots) {
    const thread = records?.some((comment) => comment.id === id) === true ? threadOf(records, id) : [];
    if (thread.length === 0 || next + thread.length > MAX_REVISION_ID) {
      dropped.add(id);
      continue;
    }
    const ids = new Map;
    for (const comment of thread)
      ids.set(comment.id, ++next);
    for (const comment of thread) {
      const copy = copyOf(comment, ids.get(comment.id) ?? comment.id);
      if (comment.id === id)
        delete copy.parentId;
      else if (comment.parentId !== undefined)
        copy.parentId = ids.get(comment.parentId) ?? comment.parentId;
      copies.push(copy);
    }
    renamed.set(id, ids.get(id) ?? id);
  }
  return { renamed, dropped, copies, highest: next };
};
var settlePastedComments = (slice, { doc, records, named }) => {
  const pasted = sliceComments(slice.content);
  if (pasted.named.size === 0)
    return { slice, comments: null };
  const repeated = [...pasted.named].filter((id) => named.has(id));
  const { renamed, copies, highest } = copyThreads({
    ids: repeated.filter((id) => pasted.ranged.has(id)),
    records,
    doc,
    taken: pasted.named
  });
  const dropped = new Set;
  let next = highest;
  for (const id of repeated) {
    if (renamed.has(id))
      continue;
    if (next < MAX_REVISION_ID)
      renamed.set(id, ++next);
    else
      dropped.add(id);
  }
  return {
    slice: repeated.length === 0 ? slice : new Slice(settleFragment(slice.content, { renamed, dropped }), slice.openStart, slice.openEnd),
    comments: {
      sources: new Map([...renamed].map(([source, id]) => [id, source])),
      copies,
      named: new Set([...pasted.named].flatMap((id) => dropped.has(id) ? [] : [renamed.get(id) ?? id]))
    }
  };
};
var droppedAnchors = (doc, ranges) => {
  const anchors = {
    dropped: { ranged: new Set, referenced: new Set },
    elsewhere: { ranged: new Set, referenced: new Set }
  };
  doc.descendants((node, pos) => {
    const ranged = rangeCommentIds(node);
    const referenced = node.type.name === COMMENT_REFERENCE_NODE_NAME ? nodeCommentIds(node) : [];
    if (ranged.length === 0 && referenced.length === 0)
      return true;
    const end = pos + node.nodeSize;
    let covered = 0;
    for (const { from, to } of ranges)
      covered += Math.max(0, Math.min(to, end) - Math.max(from, pos));
    const sides = [
      ...covered > 0 ? [anchors.dropped] : [],
      ...covered < node.nodeSize ? [anchors.elsewhere] : []
    ];
    for (const side of sides) {
      for (const id of ranged)
        side.ranged.add(id);
      for (const id of referenced)
        side.referenced.add(id);
    }
    return true;
  });
  return anchors;
};
var settleAnchors = (transaction, ranges, changes) => {
  const { doc } = transaction;
  const settled = [];
  const removed = [];
  for (const { from, to } of ranges)
    doc.nodesBetween(from, to, (node, pos) => {
      const start = Math.max(from, pos);
      const end = Math.min(to, pos + node.nodeSize);
      for (const mark of node.marks) {
        const next = settledMark(mark, changes);
        if (next === mark)
          continue;
        transaction.removeMark(start, end, mark);
        if (next === null)
          continue;
        transaction.addMark(start, end, next);
        settled.push({ from: start, to: end });
      }
      const attrs = node.isText ? node.attrs : settledAttrs(node, changes);
      if (attrs === null)
        removed.push({ from: pos, to: pos + node.nodeSize });
      else
        for (const [name, value] of Object.entries(attrs)) {
          if (value === node.attrs[name])
            continue;
          transaction.setNodeAttribute(pos, name, value);
          settled.push({ from: pos, to: pos + node.nodeSize });
        }
      return true;
    });
  const moved = transaction.mapping.maps.length;
  for (const { from, to } of removed.toReversed())
    transaction.delete(from, to);
  return mapPlacedRanges(settled, transaction.mapping.maps.slice(moved));
};
var settleDroppedComments = (transaction, { ranges, records, only }) => {
  const { doc } = transaction;
  const { dropped: inside, elsewhere } = droppedAnchors(doc, ranges);
  const settles = (id) => only?.has(id) ?? true;
  const copied = [...inside.ranged].filter((id) => elsewhere.ranged.has(id) && settles(id));
  const repeated = [...inside.referenced].filter((id) => !copied.includes(id) && elsewhere.referenced.has(id) && settles(id));
  if (copied.length === 0 && repeated.length === 0)
    return null;
  const { renamed, dropped, copies } = copyThreads({
    ids: copied,
    records,
    doc,
    taken: []
  });
  for (const id of repeated)
    dropped.add(id);
  settleAnchors(transaction, ranges, { renamed, dropped });
  return copies;
};
var settlePlacedComments = (transaction, { comments, records, repeats }) => {
  const { doc } = transaction;
  const { elsewhere: standing } = droppedAnchors(doc, []);
  const renamed = new Map;
  const dropped = new Set;
  const copied = new Set;
  for (const [id, source] of comments.sources) {
    const stands = standing.ranged.has(id) ? standing.ranged.has(source) : standing.referenced.has(source);
    if (!stands)
      renamed.set(id, source);
    else if (standing.ranged.has(id) && comments.copies.some((copy) => copy.id === id))
      copied.add(id);
    else
      dropped.add(id);
  }
  const kept = settleAnchors(transaction, [{ from: 0, to: doc.content.size }], {
    renamed,
    dropped,
    owned: records
  });
  const copies = [...copied].flatMap((id) => threadOf(comments.copies, id));
  const only = new Set([...comments.named].map((id) => renamed.get(id) ?? id));
  const settled = transaction.mapping.maps.length;
  for (const repeat of repeats) {
    const added = settleDroppedComments(transaction, {
      ranges: mapPlacedRanges(repeat, transaction.mapping.maps),
      records: [...records, ...copies],
      only
    });
    if (added !== null)
      copies.push(...added);
  }
  return {
    copies,
    kept: {
      ids: new Set(renamed.values()),
      ranges: mapPlacedRanges(kept, transaction.mapping.maps.slice(settled))
    }
  };
};
export {
  settleDroppedComments,
  settlePastedComments,
  settlePlacedComments
};
