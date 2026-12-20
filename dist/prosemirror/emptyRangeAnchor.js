// src/prosemirror/emptyRangeAnchor.ts
import { panic } from "better-result";
var RANGE_END_FOR_START = {
  commentRangeStart: "commentRangeEnd",
  moveFromRangeStart: "moveFromRangeEnd",
  moveToRangeStart: "moveToRangeEnd"
};
var RANGE_MARKER_TYPES = new Set([
  ...Object.keys(RANGE_END_FOR_START),
  ...Object.values(RANGE_END_FOR_START)
]);
var isRangeMarker = (content) => RANGE_MARKER_TYPES.has(content.type);
var isRangeStart = (content) => content.type in RANGE_END_FOR_START;
var isRangeEnd = (content) => content.type === "commentRangeEnd" || content.type === "moveFromRangeEnd" || content.type === "moveToRangeEnd";
var NO_EMPTY_RANGES = {
  anchorAt: new Map,
  closedAt: new Set
};
var planEmptyRanges = (content, ownership) => {
  if (ownership !== undefined && ownership.length !== content.length)
    panic("A point-range plan must name every source container occurrence.");
  const pairs = new Map;
  const closedAt = new Set;
  let index = 0;
  while (index < content.length) {
    const item = content[index];
    if (item === undefined || !isRangeMarker(item)) {
      index += 1;
      continue;
    }
    let runEnd = index;
    while (runEnd < content.length) {
      const candidate = content[runEnd];
      if (candidate === undefined || !isRangeMarker(candidate)) {
        break;
      }
      runEnd += 1;
    }
    pairWithinRun({
      content,
      from: index,
      to: runEnd,
      anchorAt: pairs,
      closedAt
    });
    index = runEnd;
  }
  if (pairs.size === 0) {
    return NO_EMPTY_RANGES;
  }
  const anchorAt = new Map;
  const endAt = new Map;
  const pending = new Map;
  for (let position = 0;position < content.length; position += 1) {
    const marker = content[position];
    if (marker?.type === "commentRangeStart" && pairs.has(position)) {
      const queue = pending.get(marker.id) ?? { starts: [], next: 0 };
      queue.starts.push(position);
      pending.set(marker.id, queue);
    } else if (marker?.type === "commentRangeEnd" && closedAt.has(position)) {
      const queue = pending.get(marker.id);
      const start = queue?.starts.at(queue.next);
      if (start !== undefined && queue !== undefined) {
        queue.next += 1;
        endAt.set(start, position);
      }
    }
  }
  let coveredThrough = -1;
  for (const [start, pair] of pairs) {
    if (start <= coveredThrough)
      continue;
    let end = endAt.get(start);
    if (end === undefined || pair.start.type !== "commentRangeStart") {
      anchorAt.set(start, { markers: [pair.start, pair.end] });
      continue;
    }
    const markers = [];
    const componentPairs = [start];
    let complete = true;
    for (let position = start;position <= end; position += 1) {
      const marker = content[position];
      const closesAt = endAt.get(position);
      if (closesAt !== undefined)
        end = Math.max(end, closesAt);
      if (position !== start && pairs.has(position))
        componentPairs.push(position);
      if (marker?.type !== "commentRangeStart" && marker?.type !== "commentRangeEnd" || !closedAt.has(position) || ownership !== undefined && ownership[position] !== ownership[start]) {
        complete = false;
        continue;
      }
      markers.push(marker);
    }
    coveredThrough = end;
    if (!complete) {
      for (const position of componentPairs) {
        const original = pairs.get(position) ?? panic("Missing collapsed range pair.");
        anchorAt.set(position, { markers: [original.start, original.end] });
      }
      continue;
    }
    anchorAt.set(start, { markers });
  }
  return { anchorAt, closedAt };
};
var pairedAnchor = (opener, closer) => {
  switch (opener.type) {
    case "commentRangeStart":
      return closer.type === "commentRangeEnd" && closer.id === opener.id ? { start: opener, end: closer } : null;
    case "moveFromRangeStart":
      return closer.type === "moveFromRangeEnd" && closer.id === opener.id ? { start: opener, end: closer } : null;
    case "moveToRangeStart":
      return closer.type === "moveToRangeEnd" && closer.id === opener.id ? { start: opener, end: closer } : null;
    default: {
      const unsupported = opener;
      panic(`Unsupported range start: ${JSON.stringify(unsupported)}`);
    }
  }
};
var pairWithinRun = ({
  content,
  from,
  to,
  anchorAt,
  closedAt
}) => {
  const endIndexesByTypeAndId = new Map;
  for (let end = from;end < to; end += 1) {
    const closer = content[end];
    if (closer === undefined || !isRangeEnd(closer)) {
      continue;
    }
    const key = rangeKey(closer.type, closer.id);
    const indexes = endIndexesByTypeAndId.get(key);
    if (indexes === undefined) {
      endIndexesByTypeAndId.set(key, [end]);
      continue;
    }
    indexes.push(end);
  }
  const nextEndByTypeAndId = new Map;
  for (let start = from;start < to; start += 1) {
    const opener = content[start];
    if (opener === undefined || closedAt.has(start) || !isRangeStart(opener)) {
      continue;
    }
    const key = rangeKey(RANGE_END_FOR_START[opener.type], opener.id);
    const indexes = endIndexesByTypeAndId.get(key);
    if (indexes === undefined) {
      continue;
    }
    let nextEnd = nextEndByTypeAndId.get(key) ?? 0;
    while (nextEnd < indexes.length && (indexes[nextEnd] ?? -1) <= start) {
      nextEnd += 1;
    }
    const end = indexes[nextEnd];
    if (end === undefined) {
      nextEndByTypeAndId.set(key, nextEnd);
      continue;
    }
    nextEndByTypeAndId.set(key, nextEnd + 1);
    const closer = content[end];
    if (closer === undefined) {
      continue;
    }
    const anchor = pairedAnchor(opener, closer);
    if (anchor === null) {
      continue;
    }
    anchorAt.set(start, anchor);
    closedAt.add(start);
    closedAt.add(end);
  }
};
var rangeKey = (type, id) => `${type}:${id}`;
export {
  RANGE_END_FOR_START,
  isRangeMarker,
  planEmptyRanges
};
