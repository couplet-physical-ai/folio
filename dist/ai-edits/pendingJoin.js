// src/ai-edits/pendingJoin.ts
import {
  blockWithItsTextBoxesBefore,
  endOfParagraphWithItsTextBoxes
} from "../prosemirror/anchoredTextBoxes.js";
import { expectParagraphAttrs } from "../prosemirror/attrs/index.js";
import { joinedParagraphPosition } from "../prosemirror/commands/paragraphBookmarkJoin.js";
import { isBlockBoundaryNode } from "../prosemirror/keptRangeBoundaries.js";
import { paragraphLeftAfter } from "../prosemirror/paragraphPropertyCarry.js";
import {
  isDeletedPPrMark,
  markGoesWhenAccepted,
  paragraphGoes,
  runInCellPending
} from "../prosemirror/tableRunIn.js";
import { isZeroWidthAnchor } from "../prosemirror/zeroWidthAnchors.js";
import { buildCleanBlockText } from "./clean-text.js";
var hasRevisionMarker = (value) => typeof value === "object" && value !== null && "revisionId" in value;
var isDeletedCell = (cell) => {
  const marker = cell.attrs["cellMarker"];
  return typeof marker === "object" && marker !== null && "kind" in marker && marker.kind === "del";
};
var isPendingDeletion = (doc, blockFrom, paragraph, cleanText) => {
  if (cleanText.length === 0 && markGoesWhenAccepted(paragraph.attrs["pPrMark"])) {
    return true;
  }
  return inDeletedTablePart(doc, blockFrom);
};
var inDeletedTablePart = (doc, blockFrom) => {
  const $block = doc.resolve(blockFrom);
  for (let depth = $block.depth;depth > 0; depth -= 1) {
    const ancestor = $block.node(depth);
    const name = ancestor.type.name;
    if (name === "tableRow" && hasRevisionMarker(ancestor.attrs["trDel"])) {
      return true;
    }
    if ((name === "tableCell" || name === "tableHeader") && isDeletedCell(ancestor)) {
      return true;
    }
  }
  return false;
};
var lastParagraphBefore = (doc, paragraphPos, gap) => {
  const at = doc.resolve(paragraphPos);
  let last = paragraphPos;
  let position = paragraphPos;
  for (let index = at.index();index < at.parent.childCount; index++) {
    const block = at.parent.child(index);
    if (position + block.nodeSize > gap)
      break;
    if (block.type.name === "paragraph")
      last = position;
    position += block.nodeSize;
  }
  return last;
};
var reachesBackTo = (previous, startsFrom) => previous !== null && (startsFrom === undefined || previous >= startsFrom);
var keepsWords = ({
  doc,
  paragraphPos,
  noteReferences,
  wordsWritten
}) => {
  const paragraph = doc.nodeAt(paragraphPos);
  if (paragraph?.type.name !== "paragraph")
    return false;
  if (wordsWritten?.has(paragraphPos) === true)
    return true;
  const cleanText = buildCleanBlockText(paragraph, paragraphPos, {
    fieldResults: "text",
    noteReferences
  }).text;
  return cleanText.length > 0 && !isPendingDeletion(doc, paragraphPos, paragraph, cleanText);
};
var joinsIn = (options) => options.doc.nodeAt(options.paragraphPos)?.content.size === 0 || keepsWords(options);
var markJoinsOnFromBefore = (mark) => {
  if (mark == null)
    return false;
  if (isDeletedPPrMark(mark))
    return true;
  return mark.deletion !== undefined && mark.deletion.info.author !== mark.info.author;
};
var joinsOnFromBefore = (paragraph) => markJoinsOnFromBefore(expectParagraphAttrs(paragraph).pPrMark);
var joinedFromBefore = (doc, position) => {
  const $place = doc.resolve(position);
  let end = position;
  let index = $place.index() - 1;
  while (index >= 0 && isBlockBoundaryNode($place.parent.child(index))) {
    end -= $place.parent.child(index).nodeSize;
    index -= 1;
  }
  const before = blockWithItsTextBoxesBefore(doc.resolve(end));
  if (before?.node.type.name !== "paragraph" || !joinsOnFromBefore(before.node))
    return null;
  if (doc.nodeAt(position)?.type.name === "paragraph" && joinedParagraphPosition(doc, before.position) !== position)
    return null;
  return before.position;
};
var incomingJoinIncludes = ({
  doc,
  paragraphPos,
  noteReferences,
  wordsWritten,
  startsFrom
}, include) => {
  for (let previous = joinedFromBefore(doc, paragraphPos);reachesBackTo(previous, startsFrom); previous = joinedFromBefore(doc, previous))
    if (include({ doc, paragraphPos: previous, noteReferences, wordsWritten }))
      return true;
  return false;
};
var joinRunsWordsInto = (options) => incomingJoinIncludes(options, keepsWords);
var joinRunsParagraphsInto = (options) => incomingJoinIncludes(options, joinsIn);
var firstParagraphJoiningTable = ({
  doc,
  paragraphPos: tablePos,
  noteReferences,
  wordsWritten
}) => {
  const table = doc.nodeAt(tablePos);
  if (table?.type.spec["tableRole"] !== "table" || runInCellPending(table) || !joinRunsWordsInto({
    doc,
    paragraphPos: tablePos,
    noteReferences,
    wordsWritten
  }))
    return null;
  let first = null;
  for (let previous = joinedFromBefore(doc, tablePos);previous !== null; previous = joinedFromBefore(doc, previous))
    if (joinsIn({ doc, paragraphPos: previous, noteReferences, wordsWritten }))
      first = previous;
  return first;
};
var pendingJoinParagraphs = (options) => {
  const {
    doc,
    paragraphPos,
    noteReferences,
    wordsWritten,
    startsFrom,
    endsAt
  } = options;
  const paragraph = doc.nodeAt(paragraphPos);
  let after = paragraphPos;
  let backFrom = paragraphPos;
  if (paragraph?.type.name === "paragraph" && markGoesWhenAccepted(paragraph.attrs["pPrMark"]) && (joinsIn(options) || joinRunsWordsInto(options))) {
    const survivor = paragraphLeftAfter({ doc, paragraphPos });
    const last = survivor ?? paragraphPos;
    const reach = markGoesWhenAccepted(doc.nodeAt(last)?.attrs["pPrMark"]) ? endOfParagraphWithItsTextBoxes(doc, last) : last;
    if (endsAt !== undefined && endsAt > paragraphPos && endsAt <= reach) {
      after = lastParagraphBefore(doc, paragraphPos, endsAt);
      backFrom = endsAt;
    } else if (survivor !== null && keepsWords({ doc, paragraphPos: survivor, noteReferences, wordsWritten })) {
      after = survivor;
      backFrom = survivor;
    }
  }
  let before = paragraphPos;
  if (paragraph?.type.name === "paragraph" && (backFrom !== paragraphPos || keepsWords(options))) {
    for (let previous = joinedFromBefore(doc, backFrom);reachesBackTo(previous, startsFrom); previous = joinedFromBefore(doc, previous))
      if (previous < before && joinsIn({ doc, paragraphPos: previous, noteReferences, wordsWritten }))
        before = previous;
  }
  return { first: before, last: after };
};
var insertionAfterPendingBreak = (options) => {
  const { doc, paragraphPos, noteReferences, wordsWritten } = options;
  if (!markGoesWhenAccepted(doc.nodeAt(paragraphPos)?.attrs["pPrMark"]))
    return { type: "afterParagraph" };
  if (!keepsWords(options)) {
    const { last } = pendingJoinParagraphs(options);
    return last === paragraphPos ? { type: "afterParagraph" } : { type: "afterJoin", survivor: last, keepsWords: false };
  }
  const survivor = paragraphLeftAfter({ doc, paragraphPos });
  return survivor === null || keepsWords({ doc, paragraphPos: survivor, noteReferences, wordsWritten }) ? { type: "afterParagraph" } : { type: "afterJoin", survivor, keepsWords: true };
};
var pendingJoinBounds = (options) => {
  const { first, last } = pendingJoinParagraphs(options);
  return {
    before: first,
    after: endOfParagraphWithItsTextBoxes(options.doc, last)
  };
};
var PENDING_JOIN_INSERTION_REFUSAL = {
  reason: "pendingParagraphMarkDeletion",
  message: "Accepting the pending paragraph mark deletion before this place would run the paragraph together with the words before it or the table after it. Resolve that change first, or insert elsewhere."
};
var PENDING_BREAK_TABLE_REFUSAL = {
  reason: "pendingParagraphMarkDeletion",
  message: "Accepting the pending deletion of this paragraph's break would run its words into the inserted table. Resolve that change first, or insert the table elsewhere."
};
var PENDING_PARAGRAPH_MARK_PROPERTY_REFUSAL = {
  reason: "pendingParagraphMarkDeletion",
  message: "Resolve the pending paragraph mark deletion before editing its properties, or provide mergedParagraphProperties on the merge operation for atomic intent."
};
var holdsOnlyDeletedContent = (paragraph) => {
  let whollyDeleted = true;
  paragraph.descendants((node) => {
    if (!whollyDeleted) {
      return false;
    }
    if (!node.isInline || isZeroWidthAnchor(node)) {
      return true;
    }
    whollyDeleted = node.marks.some((mark) => mark.type.name === "deletion");
    return false;
  });
  return whollyDeleted;
};
var joinStopsAtTableAfter = (options) => {
  if (!joinRunsWordsInto(options))
    return false;
  const $place = options.doc.resolve(options.paragraphPos);
  const before = blockWithItsTextBoxesBefore($place)?.node ?? null;
  if (options.insertedBlock === "table" && options.joinBeforeTable === "stopsAtDeletedParagraph" && before !== null && paragraphGoes(before, "accept"))
    return false;
  for (let index = $place.index();index < $place.parent.childCount; index++) {
    const next = $place.parent.child(index);
    if (next.type.name === "paragraph")
      return false;
    if (next.type.spec["tableRole"] === "table") {
      return !runInCellPending(next) || before !== null && holdsOnlyDeletedContent(before);
    }
  }
  return false;
};
var PENDING_WHOLE_PARAGRAPH_REFUSAL = {
  reason: "pendingDeletion"
};
var pendingMarkEditOf = (type) => {
  if (type === "setBlockParagraphProperties")
    return "paragraphProperties";
  if (type === "replaceBlock")
    return "wholeText";
  return "inline";
};
var pendingParagraphPropertiesRefusal = (mark) => markGoesWhenAccepted(mark) ? PENDING_PARAGRAPH_MARK_PROPERTY_REFUSAL : undefined;
var pendingMarkEditRefusal = ({
  edit,
  doc,
  paragraphPos,
  paragraph,
  cleanText
}) => {
  if (edit === "paragraphProperties")
    return pendingParagraphPropertiesRefusal(paragraph.attrs["pPrMark"]);
  if (edit === "wholeText" && isPendingDeletion(doc, paragraphPos, paragraph, cleanText))
    return PENDING_WHOLE_PARAGRAPH_REFUSAL;
  return;
};
export {
  PENDING_BREAK_TABLE_REFUSAL,
  PENDING_JOIN_INSERTION_REFUSAL,
  PENDING_PARAGRAPH_MARK_PROPERTY_REFUSAL,
  PENDING_WHOLE_PARAGRAPH_REFUSAL,
  firstParagraphJoiningTable,
  holdsOnlyDeletedContent,
  inDeletedTablePart,
  insertionAfterPendingBreak,
  isPendingDeletion,
  joinRunsParagraphsInto,
  joinRunsWordsInto,
  joinStopsAtTableAfter,
  joinedFromBefore,
  markJoinsOnFromBefore,
  pendingJoinBounds,
  pendingJoinParagraphs,
  pendingMarkEditOf,
  pendingMarkEditRefusal,
  pendingParagraphPropertiesRefusal
};
