// src/prosemirror/acceptedBlockNeighbours.ts
import {
  anchoredTextBoxId,
  endOfParagraphWithItsTextBoxes
} from "./anchoredTextBoxes.js";
import { expectParagraphAttrs } from "./attrs/index.js";
import { paragraphLeftAfter } from "./paragraphPropertyCarry.js";
import { paragraphGoes, tableGoes } from "./tableRunIn.js";
var isTable = (node) => node.type.spec["tableRole"] === "table";
var joinEndsBeforeTable = (doc, position) => {
  const paragraph = doc.nodeAt(position);
  if (!paragraph || !paragraphGoes(paragraph, "accept"))
    return false;
  const after = doc.resolve(endOfParagraphWithItsTextBoxes(doc, position)).nodeAfter;
  return after !== null && isTable(after) && !tableGoes(after, { mode: "accept" });
};
var paragraphMergeLeaves = (options) => {
  const left = paragraphLeftAfter(options);
  return left !== null && joinEndsBeforeTable(options.doc, left) ? options.paragraphPos : left;
};
var pendingJoinEnd = (doc, position) => {
  const paragraph = doc.nodeAt(position);
  if (paragraph?.type.name !== "paragraph" || expectParagraphAttrs(paragraph).pPrMark?.kind !== "del" || paragraphGoes(paragraph, "accept")) {
    return null;
  }
  const $after = doc.resolve(endOfParagraphWithItsTextBoxes(doc, position));
  let at = $after.pos;
  for (let index = $after.index();index < $after.parent.childCount; index++) {
    const next = $after.parent.child(index);
    if (anchoredTextBoxId(next) !== undefined || next.type.name === "paragraph" && paragraphGoes(next, "accept")) {
      at += next.nodeSize;
      continue;
    }
    if (next.type.name === "paragraph") {
      return expectParagraphAttrs(next).pPrMark == null ? { kind: "paragraph", position: at } : null;
    }
    return isTable(next) && at > $after.pos && !tableGoes(next, { mode: "accept" }) ? { kind: "table", position: at } : null;
  }
  return null;
};
export {
  joinEndsBeforeTable,
  paragraphMergeLeaves,
  pendingJoinEnd
};
