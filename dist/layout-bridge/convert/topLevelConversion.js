// src/layout-bridge/convert/topLevelConversion.ts
import { subtreeHolds } from "../../internal/subtreeHolds.js";
import {
  cloneListCounterState
} from "../../prosemirror/listMarker.js";
var freezesKeptBlocks = () => globalThis.__folioFreezeKeptBlocks?.enabled === true;
var freezeKeptBlock = (value) => {
  if (typeof value !== "object" || value === null || Object.isFrozen(value))
    return;
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== Array.prototype)
    return;
  Object.freeze(value);
  for (const nested of Object.values(value))
    freezeKeptBlock(nested);
};
var readsOtherNodes = subtreeHolds((node) => {
  switch (node.type.name) {
    case "field":
    case "structuredField":
    case "textBoxAnchor":
    case "textBox":
    case "pageBreak":
    case "horizontalRule":
      return true;
    case "paragraph":
      return node.attrs["_sectionProperties"] != null;
    default:
      return false;
  }
});
var convertsWithOtherNodes = (node) => readsOtherNodes(node);
var sameCounters = (left, right) => left.length === right.length && left.every((value, index) => Object.is(value, right[index]));
var sameMembers = (left, right) => {
  const leftSize = left?.size ?? 0;
  if (leftSize !== (right?.size ?? 0))
    return false;
  if (leftSize === 0)
    return true;
  for (const member of left ?? [])
    if (!right?.has(member))
      return false;
  return true;
};
var sameListCounterState = (left, right) => {
  if (left === right)
    return true;
  if (left.counters.size !== right.counters.size || left.abstractCounters.size !== right.abstractCounters.size || left.lastAdvancedNumId !== right.lastAdvancedNumId || !sameMembers(left.seenLevels, right.seenLevels))
    return false;
  const paired = new Map;
  const pairs = (leftArray, rightArray) => {
    if (rightArray === undefined)
      return false;
    const known = paired.get(leftArray);
    if (known !== undefined)
      return known === rightArray;
    if (!sameCounters(leftArray, rightArray))
      return false;
    paired.set(leftArray, rightArray);
    return true;
  };
  const sameMap = (leftMap, rightMap) => {
    const rightEntries = rightMap.entries();
    for (const [key, values] of leftMap) {
      const next = rightEntries.next();
      if (next.done === true)
        return false;
      const [rightKey, rightValues] = next.value;
      if (key !== rightKey || !pairs(values, rightValues))
        return false;
    }
    return true;
  };
  return sameMap(left.counters, right.counters) && sameMap(left.abstractCounters, right.abstractCounters) && new Set(paired.values()).size === paired.size;
};
var sameCheckpoint = (left, right) => left === right || left.sectionBlocks === right.sectionBlocks && left.margins.top === right.margins.top && left.margins.bottom === right.margins.bottom && left.margins.left === right.margins.left && left.margins.right === right.margins.right && sameListCounterState(left.final, right.final) && sameListCounterState(left.original, right.original);
var takeCheckpoint = (final, original, margins, sectionBlocks) => ({
  final: cloneListCounterState(final),
  original: cloneListCounterState(original),
  margins,
  sectionBlocks
});
var restoreListCounterState = (target, source) => {
  const copies = new Map;
  const copyOf = (values) => {
    const known = copies.get(values);
    if (known !== undefined)
      return known;
    const copy = [...values];
    copies.set(values, copy);
    return copy;
  };
  target.counters.clear();
  for (const [key, values] of source.counters)
    target.counters.set(key, copyOf(values));
  target.abstractCounters.clear();
  for (const [key, values] of source.abstractCounters)
    target.abstractCounters.set(key, copyOf(values));
  target.seenLevels.clear();
  for (const level of source.seenLevels)
    target.seenLevels.add(level);
  if (source.lastAdvancedNumId === undefined)
    delete target.lastAdvancedNumId;
  else
    target.lastAdvancedNumId = source.lastAdvancedNumId;
};
export {
  convertsWithOtherNodes,
  freezeKeptBlock,
  freezesKeptBlocks,
  restoreListCounterState,
  sameCheckpoint,
  sameListCounterState,
  takeCheckpoint
};
