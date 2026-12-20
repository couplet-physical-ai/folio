// src/docx/paragraphTraversal.ts
import { panic } from "better-result";
var withInlineContentRewritten = (item, rewrite) => {
  const record = item;
  switch (record.type) {
    case "hyperlink": {
      const children = rewrite(record.children);
      return children === record.children ? item : { ...item, children };
    }
    case "simpleField": {
      const content = rewrite(record.content);
      return content === record.content ? item : { ...item, content };
    }
    case "inlineSdt": {
      const content = rewrite(record.content);
      return content === record.content ? item : { ...item, content };
    }
    case "insertion":
    case "deletion":
    case "moveFrom":
    case "moveTo": {
      const content = rewrite(record.content);
      return content === record.content ? item : { ...item, content };
    }
    case "inlineWrapper": {
      const content = rewrite(record.content);
      return content === record.content ? item : { ...item, content };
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
    default: {
      const unsupported = record;
      return panic(`Unsupported paragraph content: ${JSON.stringify(unsupported)}`);
    }
  }
};
var withDirectRunsRewritten = (item, rewrite) => {
  const record = item;
  switch (record.type) {
    case "run": {
      const run = rewrite(record);
      return run === record ? item : { ...item, ...run };
    }
    case "complexField": {
      const fieldCode = rewriteRuns(record.fieldCode, rewrite);
      const fieldResult = rewriteRuns(record.fieldResult, rewrite);
      return fieldCode === record.fieldCode && fieldResult === record.fieldResult ? item : { ...item, fieldCode, fieldResult };
    }
    default:
      return item;
  }
};
var rewriteRuns = (runs, rewrite) => {
  let changed = false;
  const next = runs.map((run) => {
    const rewritten = rewrite(run);
    if (rewritten !== run)
      changed = true;
    return rewritten;
  });
  return changed ? next : runs;
};
var withRunTextBoxBlocksRewritten = (run, rewrite) => {
  let changed = false;
  const content = run.content.map((child) => {
    if (child.type !== "shape" || !child.shape.textBody)
      return child;
    const { textBody } = child.shape;
    const blocks = rewrite(textBody.content);
    if (blocks === textBody.content)
      return child;
    changed = true;
    return {
      ...child,
      shape: { ...child.shape, textBody: { ...textBody, content: blocks } }
    };
  });
  return changed ? { ...run, content } : run;
};
var visitDirectParagraphRuns = (content, visit) => {
  withDirectRunsRewritten(content, (run) => {
    visit(run);
    return run;
  });
};
var visitParagraphRuns = (paragraph, visit) => {
  visitInlineContentSlots(paragraph, ({ item }) => {
    visitDirectParagraphRuns(item, visit);
  });
};
var visitInlineContentSlots = (paragraph, visit) => {
  visitInlineContentSlotsInContent(paragraph.content, visit);
};
var visitInlineContentSlotsInContent = (content, visit) => {
  const visitContent = (items) => {
    for (const [index, item] of items.entries()) {
      visit({ content: items, index, item });
      withInlineContentRewritten(item, (children) => {
        visitContent(children);
        return children;
      });
    }
  };
  visitContent(content);
};
var visitSlotTextBoxes = ({ item }, visitBlocks) => {
  visitDirectParagraphRuns(item, (run) => {
    visitRunBlockChildren(run, visitBlocks);
  });
};
var BLOCK_TREE_DESCENT = {
  descend: "descend",
  prune: "prune"
};
var visitRunBlockChildren = (run, visitBlocks) => {
  withRunTextBoxBlocksRewritten(run, (blocks) => {
    visitBlocks(blocks);
    return blocks;
  });
};
var visitBlockChildren = ({
  block,
  visitRecord,
  visitBlocks
}) => {
  switch (block.type) {
    case "paragraph":
      if (visitRecord(block) === BLOCK_TREE_DESCENT.prune) {
        return;
      }
      visitParagraphRuns(block, (run) => {
        visitRunBlockChildren(run, visitBlocks);
      });
      return;
    case "table":
      if (visitRecord(block) === BLOCK_TREE_DESCENT.prune) {
        return;
      }
      for (const row of block.rows) {
        if (visitRecord(row) === BLOCK_TREE_DESCENT.prune) {
          continue;
        }
        for (const cell of row.cells) {
          visitBlocks(cell.content);
        }
      }
      return;
    case "blockSdt":
    case "blockCustomXml":
      visitBlocks(block.content);
      return;
    case "preservedBlock":
    case "bookmarkStart":
    case "bookmarkEnd":
    case "commentRangeStart":
    case "commentRangeEnd":
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return;
    default: {
      const unsupported = block;
      panic(`Unsupported block content: ${JSON.stringify(unsupported)}`);
    }
  }
};
var visitBlockTreeRecords = (blocks, visit) => {
  const visitBlocks = (nested) => {
    for (const block of nested) {
      visitBlockChildren({ block, visitRecord: visit, visitBlocks });
    }
  };
  visitBlocks(blocks);
};
var visitDocxBlockSurfaces = ({
  documentBody,
  headers,
  footers,
  footnotes,
  endnotes
}, visitBlocks) => {
  visitBlocks(documentBody.content, "canonical");
  for (const section of documentBody.sections ?? []) {
    visitBlocks(section.content, "section");
  }
  for (const header of headers?.values() ?? []) {
    visitBlocks(header.content, "canonical");
  }
  for (const footer of footers?.values() ?? []) {
    visitBlocks(footer.content, "canonical");
  }
  for (const footnote of footnotes ?? []) {
    visitBlocks(footnote.content, "canonical");
  }
  for (const endnote of endnotes ?? []) {
    visitBlocks(endnote.content, "canonical");
  }
  for (const comment of documentBody.comments ?? []) {
    visitBlocks(comment.content, "canonical");
  }
};
var visitDocxParagraphs = (surfaces, visit) => {
  const seenParagraphs = new WeakSet;
  const visitParagraph = (paragraph) => {
    if (seenParagraphs.has(paragraph)) {
      return;
    }
    seenParagraphs.add(paragraph);
    visit(paragraph);
  };
  const visitBlocks = (blocks) => {
    visitBlockTreeRecords(blocks, (record) => {
      if (record.type !== "paragraph") {
        return BLOCK_TREE_DESCENT.descend;
      }
      if (seenParagraphs.has(record)) {
        return BLOCK_TREE_DESCENT.prune;
      }
      visitParagraph(record);
      return BLOCK_TREE_DESCENT.descend;
    });
  };
  visitDocxBlockSurfaces(surfaces, visitBlocks);
};
var visitDocxContentSlots = (surfaces, visit) => {
  const previousSurfaceBlocks = new WeakSet;
  visitDocxBlockSurfaces(surfaces, (blocks, surface) => {
    const surfaceBlocks = new Set;
    const visitBlocks = (content) => {
      for (const [index, item] of content.entries()) {
        if (surface === "section" && previousSurfaceBlocks.has(item)) {
          continue;
        }
        surfaceBlocks.add(item);
        visit({ type: "block", content, index, item });
        visitBlockChildren({
          block: item,
          visitBlocks,
          visitRecord: (record) => {
            if (record.type === "paragraph") {
              visitInlineContentSlots(record, (slot) => {
                visit({ type: "inline", ...slot });
                visitDirectParagraphRuns(slot.item, (run) => {
                  visitRunBlockChildren(run, visitBlocks);
                });
              });
              return BLOCK_TREE_DESCENT.prune;
            }
            return BLOCK_TREE_DESCENT.descend;
          }
        });
      }
    };
    visitBlocks(blocks);
    for (const block of surfaceBlocks) {
      previousSurfaceBlocks.add(block);
    }
  });
};
export {
  BLOCK_TREE_DESCENT,
  visitBlockTreeRecords,
  visitDocxContentSlots,
  visitDocxParagraphs,
  visitInlineContentSlots,
  visitInlineContentSlotsInContent,
  visitParagraphRuns,
  visitSlotTextBoxes,
  withDirectRunsRewritten,
  withInlineContentRewritten,
  withRunTextBoxBlocksRewritten
};
