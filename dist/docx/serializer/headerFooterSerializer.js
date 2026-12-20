// src/docx/serializer/headerFooterSerializer.ts
import { escapeXmlAttribute } from "@stll/docx-core";
import {
  canReplayHeaderFooterBlocks,
  canReplayHeaderFooterVerbatim,
  getHeaderFooterSourceBaseline,
  getHeaderFooterVerbatimXml
} from "../headerFooterVerbatim.js";
import { isEmptyParagraph } from "../paragraphParser.js";
import { buildStoryBlockReplay } from "../storyBlockReplay.js";
import { captureVerbatimXml } from "../verbatimCapture.js";
import { getLocalName, parseXmlDocument } from "../xmlParser.js";
import { serializeBlockCustomXml } from "./blockCustomXmlSerializer.js";
import { serializeBlockSdt } from "./blockSdtSerializer.js";
import {
  serializeBookmarkMarker,
  serializeCommentRangeMarker,
  serializeMoveRangeMarker
} from "./markupRangeAttributes.js";
import { serializeParagraph } from "./paragraphSerializer.js";
import {
  serializePartElement
} from "./partNamespaces.js";
import { serializeTable } from "./tableSerializer.js";
var HEADER_FOOTER_BASELINE_PREFIXES = [
  "wpc",
  "mc",
  "o",
  "r",
  "m",
  "v",
  "a",
  "pic",
  "wp14",
  "wp",
  "w10",
  "w",
  "w14",
  "w15",
  "w16",
  "w16cex",
  "w16cid",
  "w16sdtdh",
  "w16se",
  "wpg",
  "wps"
];
function serializeBlock(block) {
  switch (block.type) {
    case "paragraph":
      return serializeParagraph(block);
    case "table":
      return serializeTable(block, serializeParagraph);
    case "blockSdt":
      return serializeBlockSdt(block, serializeBlock);
    case "blockCustomXml":
      return serializeBlockCustomXml(block, serializeBlock);
    case "preservedBlock":
      return block.xml;
    case "bookmarkStart":
    case "bookmarkEnd":
      return serializeBookmarkMarker(block);
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return serializeMoveRangeMarker(block);
    case "commentRangeStart":
    case "commentRangeEnd":
      return serializeCommentRangeMarker(block);
    default: {
      const unreachable = block;
      return unreachable;
    }
  }
}
function serializeHeaderFooter(hf, source) {
  const baseline = getHeaderFooterSourceBaseline(hf, source?.originalBuffer);
  if (baseline.type === "mismatch")
    source?.onDiagnostic?.({ type: "sourceReplayMismatch", part: source.path });
  const verbatim = getHeaderFooterVerbatimXml(hf);
  if (baseline.type === "captured" && verbatim && canReplayHeaderFooterVerbatim(hf)) {
    return verbatim;
  }
  const rootTag = hf.type === "header" ? "w:hdr" : "w:ftr";
  const watermarkXml = serializeWatermarkParagraph(hf);
  const watermarkInsertIndex = hf.watermarkBlockIndex !== undefined ? Math.max(0, Math.min(hf.watermarkBlockIndex, hf.content.length)) : 0;
  const blocksXml = hf.content.map((block) => serializeBlock(block));
  let contentXml;
  if (watermarkXml) {
    const watermarkHost = hf.content.at(watermarkInsertIndex);
    const rawWatermarkXml = hf.rawWatermarkXml;
    const mergesIntoRetainedHost = rawWatermarkXml !== undefined && watermarkHost?.type === "paragraph" && isEmptyParagraph(watermarkHost);
    if (mergesIntoRetainedHost) {
      blocksXml[watermarkInsertIndex] = serializeRawWatermarkIntoHost({
        hostXml: blocksXml[watermarkInsertIndex] ?? serializeParagraph(watermarkHost),
        rawWatermarkXml
      });
    }
    contentXml = blocksXml.slice(0, watermarkInsertIndex).join("") + (mergesIntoRetainedHost ? "" : watermarkXml) + blocksXml.slice(watermarkInsertIndex).join("");
  } else {
    contentXml = blocksXml.join("");
  }
  const serializedXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
` + serializePartElement({
    partPath: source?.path ?? `word/${hf.type}.xml`,
    rootName: rootTag,
    baselinePrefixes: HEADER_FOOTER_BASELINE_PREFIXES,
    sourceBindings: source?.bindings,
    body: contentXml
  });
  if (baseline.type === "captured" && verbatim && canReplayHeaderFooterBlocks(hf, baseline.content)) {
    const replayed = buildStoryBlockReplay({
      sourceXml: verbatim,
      baselineContent: baseline.content,
      currentContent: hf.content,
      serializedXml
    });
    if (replayed !== null)
      return replayed;
  }
  return serializedXml;
}
function serializeRawWatermarkIntoHost({
  hostXml,
  rawWatermarkXml
}) {
  const rawHost = parseXmlDocument(rawWatermarkXml);
  if (!rawHost || getLocalName(rawHost.name ?? "") !== "p") {
    return rawWatermarkXml;
  }
  const watermarkContent = (rawHost.elements ?? []).filter((child) => child.type === "element" && getLocalName(child.name ?? "") !== "pPr").map((child) => captureVerbatimXml(child)).join("");
  if (!watermarkContent) {
    return rawWatermarkXml;
  }
  const namespaceAttributes = Object.entries(rawHost.attributes ?? {}).filter(([name, value]) => value !== undefined && (name === "xmlns" || name.startsWith("xmlns:"))).map(([name, value]) => ` ${name}="${escapeXmlAttribute(String(value))}"`).join("");
  const namespacedHost = hostXml.replace(/^<w:p(?=[\s>])/u, `<w:p${namespaceAttributes}`);
  return namespacedHost.replace("</w:p>", `${watermarkContent}</w:p>`);
}
function serializeWatermarkParagraph(hf) {
  if (hf.rawWatermarkXml) {
    return hf.rawWatermarkXml;
  }
  if (hf.watermark) {
    return synthesizeWatermarkParagraph(hf.watermark);
  }
  return "";
}
function synthesizeWatermarkParagraph(watermark) {
  if (watermark.kind === "text") {
    return synthesizeTextWatermark(watermark);
  }
  return synthesizePictureWatermark(watermark);
}
function synthesizeTextWatermark(watermark) {
  const rotation = watermark.diagonal === false ? 0 : 315;
  const fillcolor = watermark.color && watermark.color !== "auto" ? `#${watermark.color}` : "#C0C0C0";
  const fontFamily = watermark.font ?? "Calibri";
  const text = escapeXmlAttribute(watermark.text);
  const fillChild = watermark.opacity !== undefined ? `<v:fill opacity="${watermark.opacity}"/>` : "";
  return `<w:p><w:r><w:pict><v:shape id="PowerPlusWaterMarkObject1" type="#_x0000_t136" style="position:absolute;margin-left:0;margin-top:0;width:415pt;height:207pt;rotation:${rotation};z-index:-251658240;mso-position-horizontal:center;mso-position-horizontal-relative:margin;mso-position-vertical:center;mso-position-vertical-relative:margin" fillcolor="${fillcolor}" stroked="f">${fillChild}<v:textpath style="font-family:&quot;${escapeXmlAttribute(fontFamily)}&quot;;font-size:1pt" string="${text}"/></v:shape></w:pict></w:r></w:p>`;
}
var PICTURE_WATERMARK_DEFAULT_WIDTH_PT = 415;
var PICTURE_WATERMARK_DEFAULT_HEIGHT_PT = 207;
var PICTURE_WATERMARK_WASHOUT_GAIN = "19661f";
var PICTURE_WATERMARK_WASHOUT_BLACKLEVEL = "22938f";
function synthesizePictureWatermark(watermark) {
  const rId = escapeXmlAttribute(watermark.imageRId);
  const widthPt = watermark.scale === undefined ? watermark.widthPt ?? PICTURE_WATERMARK_DEFAULT_WIDTH_PT : PICTURE_WATERMARK_DEFAULT_WIDTH_PT * watermark.scale;
  const heightPt = watermark.scale === undefined ? watermark.heightPt ?? PICTURE_WATERMARK_DEFAULT_HEIGHT_PT : PICTURE_WATERMARK_DEFAULT_HEIGHT_PT * watermark.scale;
  const washoutAttrs = watermark.washout === false ? "" : ` gain="${PICTURE_WATERMARK_WASHOUT_GAIN}" blacklevel="${PICTURE_WATERMARK_WASHOUT_BLACKLEVEL}"`;
  return `<w:p><w:r><w:pict>` + `<v:shape id="WordPictureWatermark1" type="#_x0000_t75" ` + `style="position:absolute;margin-left:0;margin-top:0;width:${widthPt}pt;height:${heightPt}pt;z-index:-251658240;mso-position-horizontal:center;mso-position-horizontal-relative:margin;mso-position-vertical:center;mso-position-vertical-relative:margin">` + `<v:imagedata r:id="${rId}" o:title=""${washoutAttrs}/>` + `</v:shape></w:pict></w:r></w:p>`;
}
export {
  serializeHeaderFooter
};
