// src/ai-suggestions/text-positions.ts
import { runFormattingInlineAtomResultText } from "../prosemirror/runFormattingInlineCarriers.js";
var BLOCK_SEPARATOR = `
`;
function buildPositionalText(doc, from = 0, to = doc.content.size) {
  const chunks = [];
  const offsets = [];
  const structuralBoundaries = [];
  let textLength = 0;
  let lastBlockEnd = null;
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name === "pageBreakRun") {
      structuralBoundaries.push({ textOffset: textLength, length: 0 });
      return false;
    }
    const resultText = runFormattingInlineAtomResultText(node);
    if (resultText !== null) {
      if (resultText.length === 0 || pos < from || pos + node.nodeSize > to) {
        return false;
      }
      structuralBoundaries.push({
        textOffset: textLength,
        length: resultText.length
      });
      chunks.push(resultText);
      for (let index = 0;index < resultText.length; index++) {
        offsets.push(pos);
      }
      textLength += resultText.length;
      return false;
    }
    if (node.isText) {
      const text = node.text ?? "";
      const startInNode = Math.max(from, pos);
      const endInNode = Math.min(to, pos + node.nodeSize);
      if (endInNode <= startInNode) {
        return false;
      }
      const sliceStart = startInNode - pos;
      const sliceEnd = endInNode - pos;
      const slice = text.slice(sliceStart, sliceEnd);
      if (slice.length === 0) {
        return false;
      }
      chunks.push(slice);
      for (let i = 0;i < slice.length; i++) {
        offsets.push(startInNode + i);
      }
      textLength += slice.length;
      return false;
    }
    if (node.isBlock) {
      if (lastBlockEnd !== null && textLength > 0) {
        chunks.push(BLOCK_SEPARATOR);
        offsets.push(lastBlockEnd);
        textLength += BLOCK_SEPARATOR.length;
      }
      lastBlockEnd = pos + node.nodeSize - 1;
    }
    return true;
  });
  const text = chunks.join("");
  const pmPositionAt = (textIndex) => {
    if (textIndex < 0) {
      return offsets[0] ?? from;
    }
    if (textIndex >= offsets.length) {
      return (offsets.at(-1) ?? from) + 1;
    }
    const value = offsets[textIndex];
    return value ?? from;
  };
  return {
    text,
    pmPositionAt,
    pmRangeAt: (startTextIndex, endTextIndex) => {
      if (!Number.isInteger(startTextIndex) || !Number.isInteger(endTextIndex) || startTextIndex < 0 || endTextIndex <= startTextIndex || endTextIndex > text.length || structuralBoundaries.some(({ textOffset, length }) => length === 0 ? textOffset > startTextIndex && textOffset < endTextIndex : startTextIndex > textOffset && startTextIndex < textOffset + length || endTextIndex > textOffset && endTextIndex < textOffset + length)) {
        return null;
      }
      const rangeFrom = pmPositionAt(startTextIndex);
      const finalCharacter = offsets[endTextIndex - 1];
      if (finalCharacter === undefined) {
        return null;
      }
      const rangeTo = finalCharacter + 1;
      return rangeFrom <= rangeTo ? { from: rangeFrom, to: rangeTo } : null;
    }
  };
}
export {
  buildPositionalText
};
