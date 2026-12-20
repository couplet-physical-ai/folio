// src/layout-bridge/convert/altChunkPlaceholder.ts
import { isAltChunkMarkup } from "../../docx/altChunk.js";
import { expectPreservedBlockAttrs } from "../../prosemirror/attrs/index.js";
import { detectBaseDirection } from "../../utils/baseDirection.js";
import {
  ALT_CHUNK_CONTENT
} from "./flowConversionShared.js";
import { convertParagraph } from "./paragraphConversion.js";
var ALT_CHUNK_DEFAULT_MARKER_TEXT = "Content not displayed";
var PLACEHOLDER_SHADING = "#F2F2F2";
var MARKER_COLOR = "#595959";
var MAX_PLACEHOLDER_PARAGRAPHS = 2000;
var altChunkNodes = new WeakMap;
var isAltChunkNode = (node) => {
  const known = altChunkNodes.get(node);
  if (known !== undefined) {
    return known;
  }
  const isAltChunk = isAltChunkMarkup(expectPreservedBlockAttrs(node).xml);
  altChunkNodes.set(node, isAltChunk);
  return isAltChunk;
};
var placeholderLines = (text) => {
  const lines = text.split(/\r\n|\r|\n/u);
  if (lines.length <= MAX_PLACEHOLDER_PARAGRAPHS) {
    return lines;
  }
  const kept = lines.slice(0, MAX_PLACEHOLDER_PARAGRAPHS - 1);
  kept.push(lines.slice(MAX_PLACEHOLDER_PARAGRAPHS - 1).join(" "));
  return kept;
};
var convertAltChunkPlaceholder = (node, pos, options) => {
  if (node.type.name !== "preservedBlock" || !isAltChunkNode(node)) {
    return [];
  }
  const { readerText } = expectPreservedBlockAttrs(node);
  const hasText = options.altChunkContent !== ALT_CHUNK_CONTENT.markerOnly && typeof readerText === "string" && readerText.trim() !== "";
  const isMarker = !hasText;
  const text = hasText ? readerText : options.altChunkMarkerText ?? ALT_CHUNK_DEFAULT_MARKER_TEXT;
  const { schema } = node.type;
  const paragraphType = schema.nodes["paragraph"];
  if (!paragraphType) {
    return [];
  }
  const after = pos + node.nodeSize;
  const blocks = [];
  for (const [index, line] of placeholderLines(text).entries()) {
    const block = convertParagraph(paragraphType.create(detectBaseDirection(line) === "rtl" ? { direction: { source: "auto" } } : null, line.length > 0 ? schema.text(line) : null), pos, options);
    delete block.pmStart;
    delete block.pmEnd;
    if (index === 0) {
      block.pmStart = pos;
      block.pmEnd = after;
    }
    block.fixedPosition = after;
    block.attrs = { ...block.attrs, shading: PLACEHOLDER_SHADING };
    for (const run of block.runs) {
      if (run.kind !== "text") {
        continue;
      }
      run.pmStart = after;
      run.pmEnd = after;
      if (isMarker) {
        run.italic = true;
        run.color = MARKER_COLOR;
      }
    }
    blocks.push(block);
  }
  return blocks;
};
export {
  ALT_CHUNK_DEFAULT_MARKER_TEXT,
  convertAltChunkPlaceholder
};
