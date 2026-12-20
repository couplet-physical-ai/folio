// src/docx/blockPlainText.ts
import { panic } from "better-result";
import { resolvedDocumentView } from "@stll/docx-core/ops";
import { ALT_CHUNK_READER_DIAGNOSTIC, isAltChunkMarkup } from "./altChunk.js";
import {
  isOpaqueNestedRowMarkup,
  OPAQUE_REVISION_CARRIER_READER_DIAGNOSTIC,
  opaqueRevisionCarrierName
} from "./opaqueCarrier.js";
import { getParagraphText } from "./paragraphParser.js";
var collectResolvedBlockTexts = (blocks) => {
  const texts = [];
  for (const block of blocks) {
    switch (block.type) {
      case "paragraph":
        texts.push(getParagraphText(block));
        break;
      case "table":
        for (const row of block.rows) {
          if (row.formatting?.hidden === true) {
            continue;
          }
          texts.push(row.cells.map((cell) => collectResolvedBlockTexts(cell.content).join(`
`)).join("\t"));
        }
        break;
      case "blockSdt":
      case "blockCustomXml":
        texts.push(...collectResolvedBlockTexts(block.content));
        break;
      case "preservedBlock":
        if (isAltChunkMarkup(block.xml)) {
          texts.push(block.readerText === undefined ? ALT_CHUNK_READER_DIAGNOSTIC : `${ALT_CHUNK_READER_DIAGNOSTIC}
${block.readerText}`);
        } else if (opaqueRevisionCarrierName(block.xml) !== undefined) {
          texts.push(OPAQUE_REVISION_CARRIER_READER_DIAGNOSTIC);
        } else if (isOpaqueNestedRowMarkup(block.xml)) {
          texts.push("[Unsupported nested w:tr content]");
        }
        break;
      case "bookmarkStart":
      case "bookmarkEnd":
      case "commentRangeStart":
      case "commentRangeEnd":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        break;
      default: {
        const unsupported = block;
        panic(`Unsupported block in plain-text extraction: ${JSON.stringify(unsupported)}`);
      }
    }
  }
  return texts;
};
var noteMarkerKind = (value) => {
  if (Array.isArray(value)) {
    for (const item of value) {
      const kind = noteMarkerKind(item);
      if (kind !== undefined)
        return kind;
    }
    return;
  }
  if (typeof value !== "object" || value === null)
    return;
  if ("type" in value && value.type === "noteMarker" && "kind" in value)
    return value.kind === "endnote" ? "endnote" : "footnote";
  for (const field of ["content", "rows", "cells"]) {
    if (field in value) {
      const kind = noteMarkerKind(value[field]);
      if (kind !== undefined)
        return kind;
    }
  }
  return;
};
var acceptedBlocks = (blocks) => {
  const kind = noteMarkerKind(blocks);
  if (kind === undefined) {
    const view = resolvedDocumentView({ package: { document: { content: [...blocks] } } }, "accept");
    return { blocks: view.document.package.document.content, view };
  }
  const content = [...blocks];
  const notePackage = kind === "footnote" ? {
    document: { content: [] },
    footnotes: [{ type: "footnote", id: 1, content }]
  } : {
    document: { content: [] },
    endnotes: [{ type: "endnote", id: 1, content }]
  };
  const view = resolvedDocumentView({ package: notePackage }, "accept");
  const resolved = kind === "footnote" ? view.document.package.footnotes?.[0] : view.document.package.endnotes?.[0];
  return { blocks: resolved?.content ?? [], view };
};
var collectBlockTexts = (blocks) => {
  const { blocks: accepted, view } = acceptedBlocks(blocks);
  const texts = collectResolvedBlockTexts(accepted);
  if (view.unresolved.length > 0) {
    texts.push("[Unresolved tracked structural changes]");
  }
  return texts;
};
var blockPlainText = (blocks) => collectBlockTexts(blocks).join(`
`);
export {
  blockPlainText,
  collectBlockTexts
};
