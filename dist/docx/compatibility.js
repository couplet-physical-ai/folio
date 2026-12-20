// src/docx/compatibility.ts
import { panic } from "better-result";
import { DOCX_CONFORMANCE_CLASSES } from "@stll/docx-core/model";
import { isAltChunkMarkup } from "./altChunk.js";
import {
  classifyDrawingSafety,
  DRAWING_SAFETY_CLASSES
} from "./imageRawXml.js";
var resolveCompatibilityContext = (doc, options) => ({
  host: options.host ?? "unknown",
  profile: options.profile ?? doc.package.conformanceClass ?? DOCX_CONFORMANCE_CLASSES.UNKNOWN
});
var inspectDocxCompatibility = (doc, options = {}) => {
  const context = resolveCompatibilityContext(doc, options);
  const reasons = new Set;
  const drawings = [];
  const issues = [];
  const record = (drawing) => {
    drawings.push(drawing);
    if (drawing.class !== DRAWING_SAFETY_CLASSES.OPAQUE) {
      return;
    }
    recordIssue({ code: "opaqueDrawing", location: drawing.location });
  };
  const recordIssue = (issue) => {
    reasons.add(issue.code);
    issues.push(issue);
  };
  inspectBlocks(doc.package.document.content, {
    part: { type: "document" },
    path: "package.document.content",
    record,
    recordIssue
  });
  for (const [relationshipId, header] of doc.package.headers?.entries() ?? []) {
    inspectHeaderFooter(header, {
      part: { type: "header", relationshipId },
      path: `package.headers.get(${JSON.stringify(relationshipId)}).content`,
      record,
      recordIssue
    });
  }
  for (const [relationshipId, footer] of doc.package.footers?.entries() ?? []) {
    inspectHeaderFooter(footer, {
      part: { type: "footer", relationshipId },
      path: `package.footers.get(${JSON.stringify(relationshipId)}).content`,
      record,
      recordIssue
    });
  }
  for (const footnote of doc.package.footnotes ?? []) {
    inspectBlocks(footnote.content, {
      part: { type: "footnote", id: footnote.id },
      path: `package.footnotes[id=${footnote.id}].content`,
      record,
      recordIssue
    });
  }
  for (const endnote of doc.package.endnotes ?? []) {
    inspectBlocks(endnote.content, {
      part: { type: "endnote", id: endnote.id },
      path: `package.endnotes[id=${endnote.id}].content`,
      record,
      recordIssue
    });
  }
  return {
    schemaVersion: 2,
    context,
    canSafelyEdit: issues.length === 0,
    drawings,
    issues,
    reasons: Array.from(reasons),
    unsupportedContentCount: issues.length
  };
};
function inspectBlocks(blocks, context) {
  for (const [blockIndex, block] of blocks.entries()) {
    const blockPath = `${context.path}[${blockIndex}]`;
    if (block.type === "paragraph") {
      inspectParagraphContent(block.content, {
        ...block.paraId === undefined ? {} : { blockId: block.paraId },
        part: context.part,
        path: `${blockPath}.content`,
        record: context.record,
        recordIssue: context.recordIssue
      });
      continue;
    }
    if (block.type === "table") {
      for (const [rowIndex, row] of block.rows.entries()) {
        for (const [cellIndex, cell] of row.cells.entries()) {
          inspectBlocks(cell.content, {
            part: context.part,
            path: `${blockPath}.rows[${rowIndex}].cells[${cellIndex}].content`,
            record: context.record,
            recordIssue: context.recordIssue
          });
        }
      }
      continue;
    }
    if (block.type === "preservedBlock" && isAltChunkMarkup(block.xml)) {
      context.recordIssue({
        code: "unsupportedAltChunk",
        location: { part: context.part, path: blockPath }
      });
      continue;
    }
    if (block.type !== "blockSdt" && block.type !== "blockCustomXml") {
      continue;
    }
    inspectBlocks(block.content, {
      part: context.part,
      path: `${blockPath}.content`,
      record: context.record,
      recordIssue: context.recordIssue
    });
  }
}
function inspectHeaderFooter(headerFooter, context) {
  inspectBlocks(headerFooter.content, context);
}
function inspectParagraphContent(content, context) {
  for (const [itemIndex, item] of content.entries()) {
    const itemContext = {
      ...context,
      path: `${context.path}[${itemIndex}]`
    };
    switch (item.type) {
      case "run":
        inspectRun(item, itemContext);
        continue;
      case "hyperlink":
        inspectHyperlink(item, itemContext);
        continue;
      case "inlineSdt":
      case "inlineWrapper":
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
      case "simpleField":
        inspectParagraphContent(item.content, {
          ...itemContext,
          path: `${itemContext.path}.content`
        });
        continue;
      case "complexField":
        for (const [runIndex, run] of item.fieldCode.entries()) {
          inspectRun(run, {
            ...itemContext,
            path: `${itemContext.path}.fieldCode[${runIndex}]`
          });
        }
        for (const [runIndex, run] of item.fieldResult.entries()) {
          inspectRun(run, {
            ...itemContext,
            path: `${itemContext.path}.fieldResult[${runIndex}]`
          });
        }
        continue;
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
        continue;
      default: {
        const uninspected = item;
        panic(`Unsupported paragraph content: ${JSON.stringify(uninspected)}`);
      }
    }
  }
}
function inspectHyperlink(hyperlink, context) {
  for (const [childIndex, child] of hyperlink.children.entries()) {
    const path = `${context.path}.children[${childIndex}]`;
    if (child.type === "run") {
      inspectRun(child, { ...context, path });
      continue;
    }
    if (child.type === "inlineWrapper") {
      inspectParagraphContent(child.content, {
        ...context,
        path: `${path}.content`
      });
      continue;
    }
    if (child.type === "complexField")
      inspectParagraphContent([child], { ...context, path });
  }
}
function inspectRun(run, context) {
  for (const [contentIndex, content] of run.content.entries()) {
    if (content.type !== "drawing") {
      continue;
    }
    context.record({
      class: classifyDrawingSafety(content),
      location: {
        ...context.blockId === undefined ? {} : { blockId: context.blockId },
        part: context.part,
        path: `${context.path}.content[${contentIndex}]`
      }
    });
  }
}
export {
  inspectDocxCompatibility
};
