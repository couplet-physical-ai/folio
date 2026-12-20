// src/paged-layout/transactionDirtyRange.ts
import { AddMarkStep, RemoveMarkStep } from "prosemirror-transform";
import {
  sweepPositions
} from "../prosemirror/positionSweep.js";
function getTransactionDirtyRange(transaction) {
  const queries = [];
  const extend = (newStart, newEnd, from) => {
    queries.push({ pos: newStart, assoc: -1, from }, { pos: newEnd, assoc: 1, from });
  };
  for (let stepIndex = 0;stepIndex < transaction.mapping.maps.length; stepIndex += 1) {
    const map = transaction.mapping.maps[stepIndex];
    if (!map) {
      continue;
    }
    map.forEach((_oldStart, _oldEnd, newStart, newEnd) => extend(newStart, newEnd, stepIndex + 1));
    const step = transaction.steps[stepIndex];
    if (step instanceof AddMarkStep || step instanceof RemoveMarkStep) {
      extend(step.from, step.to, stepIndex + 1);
    }
  }
  if (queries.length === 0) {
    return null;
  }
  let from = Number.POSITIVE_INFINITY;
  let to = Number.NEGATIVE_INFINITY;
  for (const { pos } of sweepPositions([transaction.mapping], queries)) {
    from = Math.min(from, pos);
    to = Math.max(to, pos);
  }
  return { from, to };
}
export {
  getTransactionDirtyRange
};
