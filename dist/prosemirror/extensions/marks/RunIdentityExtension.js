// src/prosemirror/extensions/marks/RunIdentityExtension.ts
import { isHistoryTransaction, undoDepth } from "prosemirror-history";
import { Plugin } from "prosemirror-state";
import { expectRunIdentityMarkAttrs } from "../../attrs/index.js";
import { nodesBetweenIndexed } from "../../indexedNodeLookup.js";
import { createPluginKeyOwner } from "../../pluginKeyOwner.js";
import { sweepPositions } from "../../positionSweep.js";
import {
  RUN_IDENTITY_ATTRIBUTE,
  RUN_IDENTITY_MARK_NAME,
  runIdentityAttrs
} from "../../runIdentity.js";
import { createMarkExtension } from "../create.js";
var CANONICAL_RUN_IDENTITY_ID = /^(?:0|[1-9]\d*)$/u;
var runIdentityStripKey = createPluginKeyOwner("runIdentityStrip");
var insertedRanges = (transactions, skip = () => false) => {
  const queries = [];
  let stepOffset = 0;
  for (const transaction of transactions) {
    const offset = stepOffset;
    stepOffset += transaction.mapping.maps.length;
    if (skip(transaction)) {
      continue;
    }
    transaction.mapping.maps.forEach((stepMap, stepIndex) => {
      const from = offset + stepIndex + 1;
      stepMap.forEach((_oldStart, _oldEnd, newStart, newEnd) => {
        if (newEnd <= newStart) {
          return;
        }
        queries.push({ pos: newStart, assoc: -1, from }, { pos: newEnd, assoc: 1, from });
      });
    });
  }
  const mapped = sweepPositions(transactions.map((transaction) => transaction.mapping), queries);
  const ranges = [];
  for (let index = 0;index < mapped.length; index += 2) {
    ranges.push({ from: mapped[index].pos, to: mapped[index + 1].pos });
  }
  return ranges;
};
var createRunIdentityStripPlugin = () => new Plugin({
  key: runIdentityStripKey.createKey(),
  appendTransaction(transactions, oldState, newState) {
    if (!transactions.some((transaction) => transaction.docChanged)) {
      return null;
    }
    const markType = newState.schema.marks[RUN_IDENTITY_MARK_NAME];
    if (markType === undefined) {
      return null;
    }
    const undoing = undoDepth(newState) < undoDepth(oldState);
    const ranges = insertedRanges(transactions, (transaction) => undoing && isHistoryTransaction(transaction));
    if (ranges.length === 0) {
      return null;
    }
    const tr = newState.tr;
    const stripRange = ({ from, to }) => {
      const clampedTo = Math.min(to, newState.doc.content.size);
      const clampedFrom = Math.min(from, clampedTo);
      if (clampedFrom === clampedTo) {
        return false;
      }
      let rangeStripped = false;
      nodesBetweenIndexed(newState.doc, clampedFrom, clampedTo, (node, pos) => {
        if (!node.isInline || !markType.isInSet(node.marks)) {
          return true;
        }
        tr.removeMark(Math.max(pos, clampedFrom), Math.min(pos + node.nodeSize, clampedTo), markType);
        rangeStripped = true;
        return true;
      });
      return rangeStripped;
    };
    let stripped = false;
    for (const range of ranges) {
      stripped = stripRange(range) || stripped;
    }
    if (!stripped) {
      return null;
    }
    tr.setMeta("addToHistory", false);
    tr.setMeta(runIdentityStripKey, "stripped");
    if (newState.storedMarks !== null) {
      tr.setStoredMarks(newState.storedMarks.filter((mark) => mark.type !== markType));
    }
    return tr;
  }
});
var RunIdentityExtension = createMarkExtension({
  name: RUN_IDENTITY_MARK_NAME,
  schemaMarkName: RUN_IDENTITY_MARK_NAME,
  markSpec: {
    attrs: {
      id: {},
      preservedAttributes: { default: null },
      preserved: { default: null },
      emptyFormatting: { default: null }
    },
    inclusive: false,
    parseDOM: [
      {
        tag: `span[${RUN_IDENTITY_ATTRIBUTE}]`,
        getAttrs(dom) {
          const rawId = dom.dataset["docxRunIdentity"];
          if (rawId === undefined || !CANONICAL_RUN_IDENTITY_ID.test(rawId)) {
            return false;
          }
          const id = Number(rawId);
          return Number.isSafeInteger(id) ? runIdentityAttrs(id) : false;
        }
      }
    ],
    toDOM(mark) {
      const { id } = expectRunIdentityMarkAttrs(mark);
      return ["span", { [RUN_IDENTITY_ATTRIBUTE]: String(id) }, 0];
    }
  },
  onSchemaReady() {
    return { plugins: [createRunIdentityStripPlugin()] };
  }
});
export {
  RunIdentityExtension,
  insertedRanges
};
