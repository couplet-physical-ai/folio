// src/markdown/renderBlock.ts
import { panic } from "better-result";
import {
  ALT_CHUNK_READER_DIAGNOSTIC,
  isAltChunkMarkup
} from "../docx/altChunk.js";
import {
  isOpaqueNestedRowMarkup,
  OPAQUE_REVISION_CARRIER_READER_DIAGNOSTIC,
  opaqueRevisionCarrierName
} from "../docx/opaqueCarrier.js";
import { escapePlainTextBlock } from "./escape.js";
import {
  renderParagraphBlock
} from "./renderParagraph.js";
import { renderTable } from "./renderTable.js";
function renderBlocks(ctx, pkg, blocks) {
  const outerListIndentWidths = ctx.listIndentWidths;
  ctx.listIndentWidths = [];
  const out = [];
  let prevWasListItem = false;
  const renderBlock = (block) => {
    switch (block.type) {
      case "paragraph": {
        return renderParagraphBlock(ctx, pkg, block, "flow");
      }
      case "table": {
        ctx.listIndentWidths = [];
        const md = renderTable(ctx, pkg, block);
        ctx.listIndentWidths = [];
        return { type: "paragraph", markdown: md };
      }
      case "blockSdt":
      case "blockCustomXml": {
        ctx.listIndentWidths = [];
        const nested = renderBlocks(ctx, pkg, block.content);
        ctx.listIndentWidths = [];
        return { type: "paragraph", markdown: nested };
      }
      case "preservedBlock": {
        let markdown;
        if (isAltChunkMarkup(block.xml)) {
          markdown = block.readerText === undefined ? ALT_CHUNK_READER_DIAGNOSTIC : `${ALT_CHUNK_READER_DIAGNOSTIC}

${escapePlainTextBlock(block.readerText)}`;
        } else if (opaqueRevisionCarrierName(block.xml) !== undefined) {
          markdown = OPAQUE_REVISION_CARRIER_READER_DIAGNOSTIC;
        } else if (isOpaqueNestedRowMarkup(block.xml)) {
          markdown = "[Unsupported nested w:tr content]";
        } else {
          return { type: "delimiter" };
        }
        ctx.listIndentWidths = [];
        return { type: "paragraph", markdown };
      }
      case "bookmarkStart":
      case "bookmarkEnd":
      case "commentRangeStart":
      case "commentRangeEnd":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        return { type: "delimiter" };
      default: {
        const unsupported = block;
        panic(`Unsupported block content in markdown: ${JSON.stringify(unsupported)}`);
      }
    }
  };
  for (const block of blocks) {
    const rendered = renderBlock(block);
    switch (rendered.type) {
      case "delimiter":
        continue;
      case "paragraph":
        if (rendered.markdown && out.length)
          out.push("");
        prevWasListItem = false;
        break;
      case "listItem":
        if (out.length && (!prevWasListItem || rendered.separation === "loose"))
          out.push("");
        prevWasListItem = true;
        break;
      default: {
        const unsupported = rendered;
        panic(`Unsupported rendered block: ${JSON.stringify(unsupported)}`);
      }
    }
    if (rendered.markdown)
      out.push(rendered.markdown);
  }
  ctx.listIndentWidths = outerListIndentWidths;
  return out.join(`
`);
}
export {
  renderBlocks
};
