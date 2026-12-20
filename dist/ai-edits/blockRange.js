// src/ai-edits/blockRange.ts
import { findParagraphByParaId } from "../prosemirror/utils/findParagraphByParaId.js";
import {
  getFolioParaIdFromBlockId,
  getSequentialFolioBlockIdIndex
} from "../types/block-id.js";
import { buildCleanBlockText, resolveCleanTextRange } from "./clean-text.js";
import {
  collectNoteReferenceLabels,
  createFolioAIEditSnapshot,
  hashFolioAIBlockText,
  isFolioAIContentBlock
} from "./snapshot.js";
var resolveFolioAIBlockRange = ({
  blockId,
  doc,
  snapshot
}) => {
  const paraId = getFolioParaIdFromBlockId(blockId);
  if (paraId !== null) {
    const liveRange = findParagraphByParaId(doc, paraId);
    if (liveRange !== null) {
      return { from: liveRange.from, to: liveRange.to };
    }
  }
  const resolvedSnapshot = snapshot ?? createFolioAIEditSnapshot(doc);
  const anchor = Object.hasOwn(resolvedSnapshot.anchors, blockId) ? resolvedSnapshot.anchors[blockId] : resolveSequentialBlockAnchor(blockId, resolvedSnapshot);
  if (!anchor) {
    return null;
  }
  return clampRangeToDocSize(doc.content.size, anchor);
};
var resolveFolioAITextRange = ({
  range,
  doc,
  snapshot
}) => {
  const blockRange = resolveFolioAIBlockRange({
    blockId: range.blockId,
    doc,
    snapshot
  });
  if (blockRange === null) {
    return null;
  }
  const blockNode = doc.nodeAt(blockRange.from);
  if (!blockNode?.isTextblock) {
    return null;
  }
  const cleanBlock = buildCleanBlockText(blockNode, blockRange.from, {
    fieldResults: "text",
    noteReferences: collectNoteReferenceLabels(doc)
  });
  const resolved = resolveCleanTextRange({
    cleanBlock,
    startOffset: range.startOffset,
    endOffset: range.endOffset
  });
  if (resolved === null) {
    return null;
  }
  const selectedText = cleanBlock.text.slice(range.startOffset, range.endOffset);
  if (hashFolioAIBlockText(selectedText) !== range.selectedTextHash) {
    return null;
  }
  return clampRangeToDocSize(doc.content.size, resolved);
};
var resolvePassageRange = ({
  blockId,
  text,
  doc,
  snapshot
}) => {
  const blockRange = resolveFolioAIBlockRange({ blockId, doc, snapshot });
  if (blockRange === null) {
    return null;
  }
  const blockNode = doc.nodeAt(blockRange.from);
  if (!blockNode?.isTextblock) {
    return null;
  }
  const needleSource = buildPassageNeedleSource(text);
  if (needleSource === null) {
    return null;
  }
  const cleanBlock = buildCleanBlockText(blockNode, blockRange.from, {
    fieldResults: "text",
    noteReferences: collectNoteReferenceLabels(doc)
  });
  const match = matchPassage(cleanBlock.text, needleSource);
  if (match === null) {
    return null;
  }
  const resolved = resolveCleanTextRange({
    cleanBlock,
    startOffset: match.start,
    endOffset: match.end
  });
  if (resolved === null) {
    return null;
  }
  return clampRangeToDocSize(doc.content.size, resolved);
};
var buildPassageNeedleSource = (text) => {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return null;
  }
  return trimmed.replaceAll(/[\\^$.*+?()[\]{}|]/gu, "\\$&").replaceAll(/\s+/gu, "\\s+");
};
var matchPassage = (haystack, needleSource) => {
  for (const flags of ["u", "iu"]) {
    const match = new RegExp(needleSource, flags).exec(haystack);
    if (match !== null) {
      return { start: match.index, end: match.index + match[0].length };
    }
  }
  return null;
};
var resolveSequentialBlockAnchor = (blockId, snapshot) => {
  const index = getSequentialFolioBlockIdIndex(blockId);
  if (index === null) {
    return;
  }
  let remaining = index;
  for (const block of snapshot.blocks) {
    if (!isFolioAIContentBlock(block)) {
      continue;
    }
    remaining -= 1;
    if (remaining === 0) {
      return snapshot.anchors[block.id];
    }
  }
  return;
};
function clampRangeToDocSize(docSize, range) {
  return {
    from: Math.min(Math.max(range.from, 0), docSize),
    to: Math.min(Math.max(range.to, 0), docSize)
  };
}
export {
  clampRangeToDocSize,
  resolveFolioAIBlockRange,
  resolveFolioAITextRange,
  resolvePassageRange,
  resolveSequentialBlockAnchor
};
