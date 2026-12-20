// src/compare/inline-atom-alignment.ts
import { canonicalJson } from "../utils/canonicalJson.js";
var MISSING_NOTE_DETAIL = "a note reference names a footnote or endnote the base document does not have";
var MAX_INLINE_ATOM_LCS_CELLS = 16384;
var sameBlockTopology = (left, right) => {
  if (left.blockType !== right.blockType || left.cleanText !== right.cleanText)
    return false;
  const supportedOffsets = new Set([
    ...left.supported.map(({ offset }) => offset),
    ...right.supported.map(({ offset }) => offset)
  ]);
  const relevantTopology = ({ unsupportedTopology }) => unsupportedTopology.filter(({ offset }) => supportedOffsets.has(offset));
  return canonicalJson(relevantTopology(left)) === canonicalJson(relevantTopology(right));
};
var supportedAtomProjection = (block) => canonicalJson(block.supported.map(({ offset, key }) => ({ offset, key })));
var sameSupportedAtoms = (left, right) => left.blockType === right.blockType && supportedAtomProjection(left) === supportedAtomProjection(right);
var fieldResultOwnershipOf = (atoms) => {
  const ownership = new Map;
  for (const atom of atoms) {
    if (!atom.resultText)
      continue;
    let resultsAtOffset = ownership.get(atom.offset);
    if (!resultsAtOffset) {
      resultsAtOffset = new Set;
      ownership.set(atom.offset, resultsAtOffset);
    }
    resultsAtOffset.add(atom.resultText);
  }
  return ownership;
};
var ownsFieldResult = ({
  ownership,
  offset,
  resultText
}) => ownership.get(offset)?.has(resultText) ?? false;
var matchingAtomGroup = ({
  live,
  target,
  liveStart,
  targetStart
}) => {
  if (live.length === target.length && live.every((atom, index) => atom.key === target[index]?.key)) {
    return live.map((_, index) => [liveStart + index, targetStart + index]);
  }
  if (live.length === 0 || target.length === 0)
    return [];
  if (live.length <= Math.floor(MAX_INLINE_ATOM_LCS_CELLS / target.length)) {
    const width = target.length + 1;
    const table = new Uint16Array((live.length + 1) * width);
    for (let liveIndex = live.length - 1;liveIndex >= 0; liveIndex--) {
      for (let targetIndex = target.length - 1;targetIndex >= 0; targetIndex--) {
        const index = liveIndex * width + targetIndex;
        if (live[liveIndex]?.key === target[targetIndex]?.key) {
          table[index] = (table[(liveIndex + 1) * width + targetIndex + 1] ?? 0) + 1;
          continue;
        }
        table[index] = Math.max(table[(liveIndex + 1) * width + targetIndex] ?? 0, table[liveIndex * width + targetIndex + 1] ?? 0);
      }
    }
    const matches = [];
    let liveIndex = 0;
    let targetIndex = 0;
    while (liveIndex < live.length && targetIndex < target.length) {
      if (live[liveIndex]?.key === target[targetIndex]?.key) {
        matches.push([liveStart + liveIndex, targetStart + targetIndex]);
        liveIndex++;
        targetIndex++;
        continue;
      }
      const skipLive = table[(liveIndex + 1) * width + targetIndex] ?? 0;
      const skipTarget = table[liveIndex * width + targetIndex + 1] ?? 0;
      if (skipLive >= skipTarget)
        liveIndex++;
      else
        targetIndex++;
    }
    return matches;
  }
  const targetIndexes = new Map;
  for (const [index, atom] of target.entries()) {
    targetIndexes.set(atom.key, targetIndexes.has(atom.key) ? null : index);
  }
  const liveKeyCounts = new Map;
  for (const atom of live) {
    liveKeyCounts.set(atom.key, (liveKeyCounts.get(atom.key) ?? 0) + 1);
  }
  const matches = [];
  let previousTargetIndex = -1;
  for (const [liveIndex, atom] of live.entries()) {
    const targetIndex = targetIndexes.get(atom.key);
    if (targetIndex === undefined || targetIndex === null || targetIndex <= previousTargetIndex || liveKeyCounts.get(atom.key) !== 1) {
      continue;
    }
    matches.push([liveStart + liveIndex, targetStart + targetIndex]);
    previousTargetIndex = targetIndex;
  }
  return matches;
};
var matchingAtoms = ({
  live,
  target
}) => {
  const matched = [];
  let left = 0;
  let right = 0;
  while (left < live.length || right < target.length) {
    const liveOffset = live[left]?.offset;
    const targetOffset = target[right]?.offset;
    const offset = Math.min(liveOffset ?? Number.POSITIVE_INFINITY, targetOffset ?? Number.POSITIVE_INFINITY);
    if (!Number.isFinite(offset))
      break;
    const liveStart = left;
    const targetStart = right;
    while (live[left]?.offset === offset)
      left++;
    while (target[right]?.offset === offset)
      right++;
    matched.push(...matchingAtomGroup({
      live: live.slice(liveStart, left),
      target: target.slice(targetStart, right),
      liveStart,
      targetStart
    }));
  }
  return matched;
};
var insertionAnchors = ({
  live,
  target,
  matches
}) => {
  const liveIndexByTargetIndex = new Map;
  for (const [liveIndex, targetIndex] of matches) {
    liveIndexByTargetIndex.set(targetIndex, liveIndex);
  }
  const anchors = new Map;
  let groupStart = 0;
  while (groupStart < target.length) {
    const offset = target[groupStart]?.offset;
    let groupEnd = groupStart + 1;
    while (target[groupEnd]?.offset === offset)
      groupEnd++;
    let nextMatchedLiveIndex;
    for (let index = groupEnd - 1;index >= groupStart; index--) {
      const matchedLiveIndex = liveIndexByTargetIndex.get(index);
      if (matchedLiveIndex !== undefined)
        nextMatchedLiveIndex = matchedLiveIndex;
      else if (nextMatchedLiveIndex !== undefined)
        anchors.set(index, { liveIndex: nextMatchedLiveIndex, side: "before" });
    }
    let previousMatchedLiveIndex;
    for (let index = groupStart;index < groupEnd; index++) {
      const matchedLiveIndex = liveIndexByTargetIndex.get(index);
      if (matchedLiveIndex !== undefined) {
        previousMatchedLiveIndex = matchedLiveIndex;
        continue;
      }
      if (!anchors.has(index) && previousMatchedLiveIndex !== undefined && previousMatchedLiveIndex < live.length)
        anchors.set(index, {
          liveIndex: previousMatchedLiveIndex,
          side: "after"
        });
    }
    groupStart = groupEnd;
  }
  return anchors;
};
var atomActionRangeCount = (replaces) => replaces === "retained" ? 2 : 1;
var atomActionTieRank = (kind) => {
  switch (kind) {
    case "delete":
      return 0;
    case "insert":
    case "replace-text":
      return 1;
    case "replace-atom":
    case "note-reference":
      return 2;
    default: {
      const unreachable = kind;
      return unreachable;
    }
  }
};
export {
  MISSING_NOTE_DETAIL,
  atomActionRangeCount,
  atomActionTieRank,
  fieldResultOwnershipOf,
  insertionAnchors,
  matchingAtoms,
  ownsFieldResult,
  sameBlockTopology,
  sameSupportedAtoms
};
