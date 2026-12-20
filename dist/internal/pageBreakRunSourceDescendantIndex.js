// src/internal/pageBreakRunSourceDescendantIndex.ts
import { panic } from "better-result";
var SOURCE_FLAGS = {
  containsPageBreak: 1,
  paragraphPageBreak: 2,
  paragraphTextBoxShape: 4,
  pageBreakSharesTextBoxShape: 8
};
var hasFlag = (flags, flag) => (flags & flag) !== 0;
var buildPageBreakRunSourceDescendantIndex = (rootContent) => {
  const flagsByObject = new WeakMap;
  const inspectObject = (node, inspectChildren) => {
    const cached = flagsByObject.get(node);
    if (cached !== undefined) {
      return cached;
    }
    flagsByObject.set(node, 0);
    const flags = inspectChildren();
    flagsByObject.set(node, flags);
    return flags;
  };
  const inspectMany = (items, inspect) => {
    let flags = 0;
    for (const item of items) {
      flags |= inspect(item);
    }
    return flags;
  };
  const inspectRunContent = (content) => inspectObject(content, () => {
    switch (content.type) {
      case "break":
        return content.breakType === "page" ? SOURCE_FLAGS.containsPageBreak | SOURCE_FLAGS.paragraphPageBreak : 0;
      case "shape": {
        const { textBody } = content.shape;
        if (!textBody) {
          return 0;
        }
        const descendantFlags = inspectBlocks(textBody.content);
        return descendantFlags & SOURCE_FLAGS.containsPageBreak | SOURCE_FLAGS.paragraphTextBoxShape;
      }
      case "drawing":
      case "endnoteRef":
      case "fieldChar":
      case "footnoteRef":
      case "instrText":
      case "noBreakHyphen":
      case "noteMarker":
      case "preservedXml":
      case "renderedPageBreak":
      case "softHyphen":
      case "symbol":
      case "tab":
      case "text":
        return 0;
      default: {
        const unsupported = content;
        return unsupported;
      }
    }
  });
  const inspectRun = (run) => inspectObject(run, () => {
    const flags = inspectMany(run.content, inspectRunContent);
    if (hasFlag(flags, SOURCE_FLAGS.paragraphPageBreak) && hasFlag(flags, SOURCE_FLAGS.paragraphTextBoxShape)) {
      return flags | SOURCE_FLAGS.pageBreakSharesTextBoxShape;
    }
    return flags;
  });
  const inspectParagraphContent = (content) => {
    if (content.type === "run") {
      return inspectRun(content);
    }
    return inspectObject(content, () => {
      switch (content.type) {
        case "hyperlink":
          return inspectMany(content.children, inspectParagraphContent);
        case "insertion":
        case "deletion":
        case "moveFrom":
        case "moveTo":
        case "inlineSdt":
        case "inlineWrapper":
          return inspectMany(content.content, inspectParagraphContent);
        case "simpleField": {
          const fieldResultFlags = inspectMany(content.content, inspectParagraphContent);
          if (hasFlag(fieldResultFlags, SOURCE_FLAGS.paragraphPageBreak) && hasFlag(fieldResultFlags, SOURCE_FLAGS.paragraphTextBoxShape)) {
            return fieldResultFlags | SOURCE_FLAGS.pageBreakSharesTextBoxShape;
          }
          return fieldResultFlags;
        }
        case "complexField": {
          const fieldCodeFlags = inspectMany(content.fieldCode, inspectRun);
          const fieldResultFlags = inspectMany(content.fieldResult, inspectRun);
          const fieldFlags = fieldCodeFlags | fieldResultFlags;
          if (hasFlag(fieldResultFlags, SOURCE_FLAGS.paragraphPageBreak) && hasFlag(fieldResultFlags, SOURCE_FLAGS.paragraphTextBoxShape)) {
            return fieldFlags | SOURCE_FLAGS.pageBreakSharesTextBoxShape;
          }
          return fieldFlags;
        }
        case "bookmarkStart":
        case "bookmarkEnd":
        case "commentRangeStart":
        case "commentRangeEnd":
        case "commentReference":
        case "moveFromRangeStart":
        case "moveFromRangeEnd":
        case "moveToRangeStart":
        case "moveToRangeEnd":
        case "mathEquation":
        case "preservedInline":
          return 0;
        default: {
          const unsupported = content;
          return unsupported;
        }
      }
    });
  };
  const inspectTableCell = (cell) => inspectObject(cell, () => inspectBlocks(cell.content));
  const inspectTableRow = (row) => inspectObject(row, () => inspectMany(row.cells, inspectTableCell));
  const inspectBlock = (block) => inspectObject(block, () => {
    switch (block.type) {
      case "paragraph": {
        const paragraphFlags = inspectMany(block.content, inspectParagraphContent);
        return paragraphFlags;
      }
      case "table":
        return inspectMany(block.rows, inspectTableRow);
      case "blockSdt":
      case "blockCustomXml":
        return inspectBlocks(block.content);
      case "preservedBlock":
      case "bookmarkStart":
      case "bookmarkEnd":
      case "commentRangeStart":
      case "commentRangeEnd":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        return 0;
      default: {
        const unsupported = block;
        return unsupported;
      }
    }
  });
  function inspectBlocks(content) {
    const cached = flagsByObject.get(content);
    if (cached !== undefined) {
      return cached;
    }
    flagsByObject.set(content, 0);
    const flags = inspectMany(content, inspectBlock);
    flagsByObject.set(content, flags);
    return flags;
  }
  inspectBlocks(rootContent);
  const indexedFlags = (node) => {
    const flags = flagsByObject.get(node);
    if (flags === undefined) {
      panic("Page-break source ownership was queried outside its conversion index");
    }
    return flags;
  };
  return {
    include: (content) => {
      inspectBlocks(content);
    },
    containsPageBreakRun: (content) => hasFlag(indexedFlags(content), SOURCE_FLAGS.containsPageBreak),
    paragraphFeatures: (paragraph) => {
      const flags = flagsByObject.get(paragraph);
      if (flags === undefined) {
        panic("Page-break paragraph ownership was queried outside its conversion index");
      }
      return {
        hasPageBreakRun: hasFlag(flags, SOURCE_FLAGS.paragraphPageBreak),
        hasTextBoxShape: hasFlag(flags, SOURCE_FLAGS.paragraphTextBoxShape),
        pageBreakSharesTextBoxShape: hasFlag(flags, SOURCE_FLAGS.pageBreakSharesTextBoxShape)
      };
    }
  };
};
export {
  buildPageBreakRunSourceDescendantIndex
};
