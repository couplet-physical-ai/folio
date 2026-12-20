// src/ai-edits/scoped-reading.ts
import { isFolioAIContentBlock } from "./snapshot.js";
var toSectionHandle = (snapshot, headingBlockId, headingLevel) => {
  const headingTextHash = snapshot.anchors[headingBlockId]?.textHash;
  if (headingTextHash === undefined) {
    return null;
  }
  return {
    type: "headingSection",
    story: "main",
    headingBlockId,
    headingTextHash,
    headingLevel
  };
};
var getFolioDocumentOutline = (snapshot) => {
  const sections = [];
  const parentStack = [];
  for (const block of snapshot.blocks) {
    if (block.headingLevel === undefined || !isFolioAIContentBlock(block)) {
      continue;
    }
    const handle = toSectionHandle(snapshot, block.id, block.headingLevel);
    if (handle === null) {
      continue;
    }
    while ((parentStack.at(-1)?.level ?? 0) >= block.headingLevel) {
      parentStack.pop();
    }
    const parentHandle = parentStack.at(-1)?.handle;
    const entry = {
      handle,
      headingBlockId: block.id,
      text: block.text,
      level: block.headingLevel,
      ...parentHandle !== undefined && { parentHandle }
    };
    sections.push(entry);
    parentStack.push(entry);
  }
  return { sections };
};
var readFolioDocumentSection = (snapshot, handle) => {
  const outline = getFolioDocumentOutline(snapshot);
  const heading = outline.sections.find(({ headingBlockId }) => headingBlockId === handle.headingBlockId);
  if (heading === undefined) {
    return { status: "missing" };
  }
  if (heading.handle.headingTextHash !== handle.headingTextHash || heading.level !== handle.headingLevel) {
    return { status: "stale" };
  }
  const startIndex = snapshot.blocks.findIndex(({ id }) => id === handle.headingBlockId);
  if (startIndex === -1) {
    return { status: "missing" };
  }
  let endIndex = snapshot.blocks.length;
  for (let index = startIndex + 1;index < snapshot.blocks.length; index++) {
    const block = snapshot.blocks.at(index);
    if (block !== undefined && block.headingLevel !== undefined && block.headingLevel <= heading.level && isFolioAIContentBlock(block)) {
      endIndex = index;
      break;
    }
  }
  return {
    status: "found",
    section: {
      handle,
      heading,
      blocks: snapshot.blocks.slice(startIndex, endIndex).filter(isFolioAIContentBlock)
    }
  };
};
export {
  getFolioDocumentOutline,
  readFolioDocumentSection
};
