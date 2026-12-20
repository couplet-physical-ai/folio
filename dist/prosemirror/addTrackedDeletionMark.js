// src/prosemirror/addTrackedDeletionMark.ts
import { panic } from "better-result";
import { expectTrackedChangeMarkAttrs } from "./attrs/index.js";
import { trackedRevisionLayerOf } from "./trackedRevisionPath.js";
import { canCarryTrackedRunMark } from "./trackedRunInlineAtoms.js";
var addTrackedDeletionMark = ({
  tr,
  from,
  to,
  mark,
  insertionPolicy
}) => {
  if (mark.type.name !== "deletion")
    panic("A tracked deletion requires a deletion mark");
  const preservedDeletions = [];
  const protectedCarriers = new Set;
  tr.doc.nodesBetween(from, to, (node, position) => {
    const existing = node.marks.find(({ type }) => type.name === "deletion");
    if (node.isInline && existing) {
      const start = Math.max(from, position);
      const end = Math.min(to, position + node.nodeSize);
      if (start < end)
        preservedDeletions.push({ from: start, to: end, mark: existing });
      const at = tr.doc.resolve(position);
      for (let depth = 1;depth <= at.depth; depth++) {
        const ancestor = at.node(depth);
        if (canCarryTrackedRunMark(ancestor))
          protectedCarriers.add(ancestor);
      }
    }
    return true;
  });
  const mapFrom = tr.mapping.maps.length;
  const ranges = [];
  const descendantDeletions = [];
  const deletionFor = (node) => {
    const insertion = node.marks.find(({ type }) => type.name === "insertion");
    const ancestors = insertion ? expectTrackedChangeMarkAttrs(insertion)._docxRevisionAncestors : null;
    return insertion && ancestors?.length ? mark.type.create({
      ...mark.attrs,
      _docxRevisionAncestors: [
        ...ancestors,
        trackedRevisionLayerOf(insertion, node)
      ]
    }) : mark;
  };
  tr.doc.nodesBetween(from, to, (node, position) => {
    if (!canCarryTrackedRunMark(node))
      return true;
    if (node.marks.some(({ type }) => type.name === "deletion"))
      return false;
    const start = Math.max(from, position);
    const end = Math.min(to, position + node.nodeSize);
    if (start >= end)
      return false;
    const insertion = node.marks.find(({ type }) => type.name === "insertion");
    const ownInsertion = insertion !== undefined && insertion.attrs["author"] === mark.attrs["author"];
    const deletion = deletionFor(node);
    const disposition = insertionPolicy === "retract-own" && ownInsertion && !protectedCarriers.has(node) ? "retract" : "mark";
    const previous = ranges.at(-1);
    if (previous?.to === start && previous.disposition === disposition && previous.mark.eq(deletion))
      previous.to = end;
    else
      ranges.push({ from: start, to: end, mark: deletion, disposition });
    if (disposition === "mark") {
      node.descendants((child, offset) => {
        if (child.marks.some(({ type }) => type.name === "deletion"))
          return false;
        const childDeletion = deletionFor(child);
        if (childDeletion === mark)
          return true;
        const childStart = Math.max(from, position + 1 + offset);
        const childEnd = Math.min(to, position + 1 + offset + child.nodeSize);
        if (childStart < childEnd)
          descendantDeletions.push({
            from: childStart,
            to: childEnd,
            mark: childDeletion
          });
        return true;
      });
    }
    return false;
  });
  for (const range of ranges.toReversed()) {
    if (range.disposition === "retract")
      tr.delete(range.from, range.to);
    else
      tr.addMark(range.from, range.to, range.mark);
  }
  const mapping = tr.mapping.slice(mapFrom);
  for (const preserved of [...descendantDeletions, ...preservedDeletions]) {
    const start = mapping.map(preserved.from);
    const end = mapping.map(preserved.to);
    if (start < end)
      tr.addMark(start, end, preserved.mark);
  }
};
export {
  addTrackedDeletionMark
};
