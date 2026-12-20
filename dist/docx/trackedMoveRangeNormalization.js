// src/docx/trackedMoveRangeNormalization.ts
import { panic } from "better-result";
import { PARSE_WARNING_CODES } from "@stll/docx-core/model";
import { rebuildBodySections } from "./documentParser.js";
import { InlineContentRemovals } from "./inlineContentRemovals.js";
import {
  visitDocxContentSlots
} from "./paragraphTraversal.js";
var UNBALANCED_MOVE_RANGE_WARNING = PARSE_WARNING_CODES.unbalancedMoveRange;
var DROPPED_MOVE_RANGE_WARNING = PARSE_WARNING_CODES.droppedMoveRange;
var normalizeTrackedMoveRanges = ({
  documentBody,
  headers,
  footers,
  footnotes,
  endnotes
}) => {
  const rangeMarkers = [];
  visitDocxContentSlots({ documentBody, headers, footers, footnotes, endnotes }, (slot) => {
    const marker = toMoveRangeMarkerRef(slot);
    if (marker) {
      rangeMarkers.push(marker);
    }
  });
  const partOf = new Map;
  if (rangeMarkers.length > 0)
    for (const surfaces of [
      ...[...headers?.values() ?? []].map((part) => ({
        headers: new Map([["part", part]])
      })),
      ...[...footers?.values() ?? []].map((part) => ({
        footers: new Map([["part", part]])
      })),
      ...(footnotes ?? []).map((note) => ({ footnotes: [note] })),
      ...(endnotes ?? []).map((note) => ({ endnotes: [note] }))
    ])
      visitDocxContentSlots({ documentBody: { content: [] }, ...surfaces }, ({ content }) => partOf.set(content, surfaces));
  return removeUnbalancedMoveRangeMarkers({
    rangeMarkers,
    documentBody,
    partOf: ({ slot }) => partOf.get(slot.content) ?? documentBody
  });
};
var removeUnbalancedMoveRangeMarkers = ({
  rangeMarkers,
  documentBody,
  partOf
}) => {
  const byRange = new Map;
  for (const marker of rangeMarkers) {
    const key = `${marker.kind}:${marker.id}`;
    const markers = byRange.get(key);
    if (markers) {
      markers.push(marker);
      continue;
    }
    byRange.set(key, [marker]);
  }
  const removals = new InlineContentRemovals;
  const blockRemovals = new Map;
  const markForRemoval = ({ slot }) => {
    switch (slot.type) {
      case "inline":
        removals.mark(slot);
        return;
      case "block": {
        const indexes = blockRemovals.get(slot.content);
        if (indexes) {
          indexes.add(slot.index);
          return;
        }
        blockRemovals.set(slot.content, new Set([slot.index]));
        return;
      }
      default: {
        const unsupported = slot;
        panic(`Unsupported move range ownership: ${JSON.stringify(unsupported)}`);
      }
    }
  };
  const droppedMoveRanges = [];
  let droppedMarkers = 0;
  for (const markers of byRange.values()) {
    let openStart = null;
    const held = new Set;
    for (const marker of markers) {
      if (marker.side === "start") {
        if (openStart) {
          markForRemoval(marker);
          continue;
        }
        openStart = marker;
        continue;
      }
      if (!openStart) {
        markForRemoval(marker);
        continue;
      }
      const part = partOf(marker);
      const owned = isOwnedCopy(openStart) || isOwnedCopy(marker);
      if (!owned && held.has(part)) {
        markForRemoval(openStart);
        markForRemoval(marker);
        droppedMarkers += 2;
        droppedMoveRanges.push({ kind: marker.kind, id: marker.id });
      }
      if (!owned)
        held.add(part);
      openStart = null;
    }
    if (openStart) {
      markForRemoval(openStart);
    }
  }
  let removedMarkers = removals.apply();
  for (const [content, indexes] of blockRemovals) {
    const kept = content.filter((_, index) => !indexes.has(index));
    removedMarkers += content.length - kept.length;
    content.length = 0;
    content.push(...kept);
  }
  if (blockRemovals.has(documentBody.content))
    rebuildBodySections(documentBody);
  return {
    removedUnbalancedMoveRangeMarkers: removedMarkers - droppedMarkers,
    ...droppedMoveRanges.length === 0 ? {} : { droppedMoveRanges }
  };
};
var isOwnedCopy = ({ slot: { item } }) => "copyOriginAncestors" in item && item.copyOriginAncestors !== undefined;
var toMoveRangeMarkerRef = (slot) => {
  const marker = slot.item;
  if (marker.type === "moveFromRangeStart") {
    return {
      slot,
      id: marker.id,
      kind: "moveFrom",
      side: "start"
    };
  }
  if (marker.type === "moveFromRangeEnd") {
    return {
      slot,
      id: marker.id,
      kind: "moveFrom",
      side: "end"
    };
  }
  if (marker.type === "moveToRangeStart") {
    return {
      slot,
      id: marker.id,
      kind: "moveTo",
      side: "start"
    };
  }
  if (marker.type === "moveToRangeEnd") {
    return {
      slot,
      id: marker.id,
      kind: "moveTo",
      side: "end"
    };
  }
  return null;
};
export {
  DROPPED_MOVE_RANGE_WARNING,
  UNBALANCED_MOVE_RANGE_WARNING,
  normalizeTrackedMoveRanges
};
