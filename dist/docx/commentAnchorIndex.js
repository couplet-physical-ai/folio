// src/docx/commentAnchorIndex.ts
import {
  preservedCommentRangeMarkersAt
} from "@stll/docx-core/ops";
import { cloneParagraphWithPropertySource } from "./paragraphPropertySource.js";
import { visitInlineContentSlots } from "./paragraphTraversal.js";
var visitCommentMarkers = (blocks, visit) => {
  const visitParagraph = (paragraph) => {
    visitInlineContentSlots(paragraph, ({ content, index, item }) => {
      if (item.type === "commentRangeStart" || item.type === "commentRangeEnd" || item.type === "commentReference") {
        visit({ level: "inline", content, index, item });
      }
    });
  };
  const visitPositioned = (preserved, gap) => {
    for (const item of preservedCommentRangeMarkersAt(preserved?.children, gap)) {
      visit({ level: "positioned", item });
    }
  };
  const visitBlock = (block) => {
    switch (block.type) {
      case "paragraph":
        visitParagraph(block);
        return;
      case "table":
        for (const [rowIndex, row] of block.rows.entries()) {
          visitPositioned(block.preserved, {
            at: rowIndex,
            childCount: block.rows.length
          });
          for (const [cellIndex, cell] of row.cells.entries()) {
            visitPositioned(row.preserved, {
              at: cellIndex,
              childCount: row.cells.length
            });
            visitBlocks(cell.content);
          }
          visitPositioned(row.preserved, {
            at: row.cells.length,
            childCount: row.cells.length
          });
        }
        visitPositioned(block.preserved, {
          at: block.rows.length,
          childCount: block.rows.length
        });
        return;
      case "blockSdt":
      case "blockCustomXml":
        visitBlocks(block.content);
        return;
      case "commentRangeStart":
      case "commentRangeEnd":
        return;
      case "preservedBlock":
      case "bookmarkStart":
      case "bookmarkEnd":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        return;
      default: {
        const unhandled = block;
        return unhandled;
      }
    }
  };
  const visitBlocks = (nested) => {
    for (const [index, block] of nested.entries()) {
      if (block.type === "commentRangeStart" || block.type === "commentRangeEnd") {
        visit({
          level: "block",
          content: nested,
          index,
          item: block
        });
        continue;
      }
      visitBlock(block);
    }
  };
  visitBlocks(blocks);
};
var paragraphCommentMarkers = (paragraph) => {
  const markers = [];
  visitInlineContentSlots(paragraph, ({ item }) => {
    if (item.type === "commentRangeStart" || item.type === "commentRangeEnd" || item.type === "commentReference")
      markers.push(item);
  });
  return markers;
};

class CommentMarkerCache {
  known = new WeakMap;
  read = (paragraph) => {
    const kept = this.known.get(paragraph);
    if (kept !== undefined)
      return kept;
    const markers = paragraphCommentMarkers(paragraph);
    this.known.set(paragraph, markers);
    return markers;
  };
}
var visitCommentMarkerItems = (blocks, { markersOf, visit, enterParagraph }) => {
  const at = (preserved, gap) => {
    for (const marker of preservedCommentRangeMarkersAt(preserved?.children, gap))
      visit(marker, "positioned");
  };
  const walk = (nested) => {
    for (const block of nested) {
      switch (block.type) {
        case "commentRangeStart":
        case "commentRangeEnd":
          visit(block, "content");
          break;
        case "paragraph":
          enterParagraph?.(block);
          for (const marker of markersOf(block))
            visit(marker, "content");
          break;
        case "table":
          for (const [rowIndex, row] of block.rows.entries()) {
            at(block.preserved, {
              at: rowIndex,
              childCount: block.rows.length
            });
            for (const [cellIndex, cell] of row.cells.entries()) {
              at(row.preserved, {
                at: cellIndex,
                childCount: row.cells.length
              });
              walk(cell.content);
            }
            at(row.preserved, {
              at: row.cells.length,
              childCount: row.cells.length
            });
          }
          at(block.preserved, {
            at: block.rows.length,
            childCount: block.rows.length
          });
          break;
        case "blockSdt":
        case "blockCustomXml":
          walk(block.content);
          break;
        case "preservedBlock":
        case "bookmarkStart":
        case "bookmarkEnd":
        case "moveFromRangeStart":
        case "moveFromRangeEnd":
        case "moveToRangeStart":
        case "moveToRangeEnd":
          break;
        default: {
          const unhandled = block;
          return unhandled;
        }
      }
    }
  };
  walk(blocks);
};
var positionedCommentGaps = (blocks, skippedContinuations) => {
  const before = new Map;
  const after = new Map;
  for (const block of blocks) {
    if (block.type !== "table" && block.type !== "blockSdt" && block.type !== "blockCustomXml")
      continue;
    let previous;
    let waiting = [];
    visitCommentMarkerItems([block], {
      markersOf: () => [],
      enterParagraph(paragraph) {
        if (skippedContinuations.has(paragraph))
          return;
        if (waiting.length > 0) {
          before.set(paragraph, waiting);
          waiting = [];
        }
        previous = paragraph;
      },
      visit(marker, position) {
        if (position !== "positioned")
          return;
        if (previous === undefined)
          waiting.push(marker);
        else {
          const list = after.get(previous);
          if (list === undefined)
            after.set(previous, [marker]);
          else
            list.push(marker);
        }
      }
    });
  }
  return { before, after };
};
var removeCommentMarkersThroughTextBoxes = (blocks, commentIds) => {
  if (commentIds.size === 0)
    return blocks.slice();
  const strip = (value) => {
    if (Array.isArray(value)) {
      let changed = false;
      const items = value.map((item) => {
        const next = strip(item);
        changed ||= next !== item;
        return next;
      });
      return changed ? items : value;
    }
    if (typeof value !== "object" || value === null)
      return value;
    const record = value;
    if (record["type"] === "shape") {
      const content = value;
      const textBody = content.shape.textBody;
      if (textBody === undefined)
        return value;
      const stripped = removeCommentMarkersThroughTextBoxes(textBody.content, commentIds);
      return {
        ...content,
        shape: {
          ...content.shape,
          textBody: { ...textBody, content: stripped }
        }
      };
    }
    let changed = false;
    const out = {};
    for (const [key, child] of Object.entries(record)) {
      const next = strip(child);
      changed ||= next !== child;
      out[key] = next;
    }
    return changed ? out : value;
  };
  return removeCommentMarkers(strip(blocks), commentIds);
};
var removeCommentMarkers = (blocks, commentIds) => {
  if (commentIds.size === 0)
    return blocks.slice();
  const removals = new Map;
  visitCommentMarkers(blocks, (slot) => {
    if (slot.level === "positioned" || !commentIds.has(slot.item.id))
      return;
    const indexes = removals.get(slot.content) ?? [];
    indexes.push(slot.index);
    removals.set(slot.content, indexes);
  });
  if (removals.size === 0)
    return blocks.slice();
  const rebuildArray = (content, rebuildItem) => {
    const removed = removals.get(content);
    let changed = removed !== undefined;
    const result = [];
    for (const [index, item] of content.entries()) {
      if (removed?.includes(index) === true)
        continue;
      const rebuilt = rebuildItem(item);
      changed ||= rebuilt !== item;
      result.push(rebuilt);
    }
    return changed ? result : content;
  };
  const rebuildHyperlink = (hyperlink) => {
    const children = rebuildArray(hyperlink.children, rebuildHyperlinkContent);
    return children === hyperlink.children ? hyperlink : { ...hyperlink, children };
  };
  const rebuildSimpleField = (field) => {
    const content = rebuildArray(field.content, rebuildTrackedContent);
    return content === field.content ? field : { ...field, content };
  };
  const rebuildInlineSdtContent = (item) => {
    switch (item.type) {
      case "hyperlink":
        return rebuildHyperlink(item);
      case "simpleField":
        return rebuildSimpleField(item);
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        return rebuildTrackedChange(item);
      case "inlineSdt":
        return rebuildInlineSdt(item);
      case "inlineWrapper": {
        const content = rebuildParagraphContent(item.content);
        return content === item.content ? item : { ...item, content };
      }
      case "run":
      case "complexField":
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
        return item;
    }
  };
  const rebuildInlineSdt = (sdt) => {
    const content = rebuildArray(sdt.content, rebuildInlineSdtContent);
    return content === sdt.content ? sdt : { ...sdt, content };
  };
  const rebuildTrackedContent = (item) => {
    switch (item.type) {
      case "hyperlink":
        return rebuildHyperlink(item);
      case "simpleField":
        return rebuildSimpleField(item);
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        return rebuildTrackedChange(item);
      case "inlineSdt":
        return rebuildInlineSdt(item);
      case "inlineWrapper": {
        const content = rebuildParagraphContent(item.content);
        return content === item.content ? item : { ...item, content };
      }
      case "run":
      case "complexField":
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
        return item;
    }
  };
  const rebuildTrackedChange = (change) => {
    const content = rebuildArray(change.content, rebuildTrackedContent);
    return content === change.content ? change : { ...change, content };
  };
  const rebuildParagraphItem = (item) => {
    switch (item.type) {
      case "hyperlink":
        return rebuildHyperlink(item);
      case "simpleField":
        return rebuildSimpleField(item);
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        return rebuildTrackedChange(item);
      case "inlineSdt":
        return rebuildInlineSdt(item);
      case "inlineWrapper": {
        const content = rebuildParagraphContent(item.content);
        return content === item.content ? item : { ...item, content };
      }
      case "run":
      case "complexField":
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
        return item;
    }
  };
  const rebuildHyperlinkContent = (item) => {
    switch (item.type) {
      case "inlineWrapper": {
        const content = rebuildParagraphContent(item.content);
        return content === item.content ? item : { ...item, content };
      }
      case "run":
      case "bookmarkStart":
      case "bookmarkEnd":
      case "commentRangeStart":
      case "commentRangeEnd":
      case "commentReference":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
      case "complexField":
      case "preservedInline":
        return item;
    }
  };
  const rebuildParagraphContent = (content) => rebuildArray(content, rebuildParagraphItem);
  const rebuildParagraph = (paragraph) => {
    const content = rebuildParagraphContent(paragraph.content);
    return content === paragraph.content ? paragraph : cloneParagraphWithPropertySource(paragraph, { content });
  };
  const rebuildCell = (cell) => {
    const content = rebuildBlocks(cell.content);
    return content === cell.content ? cell : { ...cell, content };
  };
  const rebuildRow = (row) => {
    const cells = rebuildArray(row.cells, rebuildCell);
    return cells === row.cells ? row : { ...row, cells };
  };
  const rebuildTable = (table) => {
    const rows = rebuildArray(table.rows, rebuildRow);
    return rows === table.rows ? table : { ...table, rows };
  };
  const rebuildBlock = (block) => {
    switch (block.type) {
      case "paragraph":
        return rebuildParagraph(block);
      case "table":
        return rebuildTable(block);
      case "blockSdt":
      case "blockCustomXml": {
        const content = rebuildBlocks(block.content);
        return content === block.content ? block : { ...block, content };
      }
      case "preservedBlock":
      case "bookmarkStart":
      case "bookmarkEnd":
      case "commentRangeStart":
      case "commentRangeEnd":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        return block;
    }
  };
  const rebuildBlocks = (content) => rebuildArray(content, rebuildBlock);
  const rebuilt = rebuildBlocks(blocks);
  return rebuilt === blocks ? blocks.slice() : rebuilt;
};
var rangedCommentIds = (blocks) => {
  const ids = new Set;
  visitCommentMarkers(blocks, ({ item }) => {
    if (item.type === "commentRangeStart") {
      ids.add(item.id);
    }
  });
  return ids;
};
export {
  CommentMarkerCache,
  paragraphCommentMarkers,
  positionedCommentGaps,
  rangedCommentIds,
  removeCommentMarkers,
  removeCommentMarkersThroughTextBoxes,
  visitCommentMarkerItems,
  visitCommentMarkers
};
