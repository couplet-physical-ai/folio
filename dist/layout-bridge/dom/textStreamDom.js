// src/layout-bridge/dom/textStreamDom.ts
import { readPaintedEnd, readPaintedStart } from "../../utils/paintedPositions.js";
var TEXT_NODE_TYPE = 3;
var isTextNode = (node) => node.nodeType === TEXT_NODE_TYPE;
var descendantTextNodes = (root) => {
  const nodes = [];
  const visit = (node) => {
    if (isTextNode(node)) {
      nodes.push(node);
      return;
    }
    for (const child of node.childNodes)
      visit(child);
  };
  visit(root);
  return nodes;
};
var totalTextLength = (nodes) => {
  let length = 0;
  for (const node of nodes)
    length += node.length;
  return length;
};
var paintedTextOffset = ({
  pmStart,
  pmEnd,
  pmPosition,
  textLength
}) => {
  if (pmEnd - pmStart === 1) {
    return pmPosition >= pmEnd ? textLength : 0;
  }
  return Math.max(0, Math.min(textLength, pmPosition - pmStart));
};
var textBoundaryAt = (nodes, offset, edge) => {
  let consumed = 0;
  for (const [index, node] of nodes.entries()) {
    const next = consumed + node.length;
    const ownsBoundary = offset < next || edge === "end" && offset === next || index === nodes.length - 1;
    if (ownsBoundary) {
      return {
        node,
        offset: Math.max(0, Math.min(node.length, offset - consumed))
      };
    }
    consumed = next;
  }
  return null;
};
var logicalTextOffset = (nodes, target, offset) => {
  let consumed = 0;
  for (const text of nodes) {
    if (text === target) {
      return consumed + Math.max(0, Math.min(text.length, offset));
    }
    consumed += text.length;
  }
  return null;
};
var createTextStreamRange = (element, startOffset, endOffset) => {
  const nodes = descendantTextNodes(element);
  const length = totalTextLength(nodes);
  const boundedStart = Math.max(0, Math.min(length, startOffset));
  const boundedEnd = Math.max(0, Math.min(length, endOffset));
  const start = textBoundaryAt(nodes, boundedStart, "start");
  const end = textBoundaryAt(nodes, boundedEnd, boundedStart === boundedEnd ? "start" : "end");
  if (!start || !end)
    return null;
  const range = element.ownerDocument.createRange();
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset);
  return range;
};
var measurePaintedSpanRange = (element, from, to) => {
  const pmStart = readPaintedStart(element) ?? Number.NaN;
  const pmEnd = readPaintedEnd(element) ?? Number.NaN;
  if (!Number.isFinite(pmStart) || !Number.isFinite(pmEnd) || pmEnd <= from || pmStart >= to) {
    return { type: "outside" };
  }
  if (element.classList.contains("layout-run-tab")) {
    return { type: "element", rect: element.getBoundingClientRect() };
  }
  const textNodes = descendantTextNodes(element);
  const textLength = totalTextLength(textNodes);
  const startOffset = paintedTextOffset({
    pmStart,
    pmEnd,
    pmPosition: from,
    textLength
  });
  const endOffset = paintedTextOffset({
    pmStart,
    pmEnd,
    pmPosition: to,
    textLength
  });
  if (startOffset >= endOffset)
    return { type: "outside" };
  const range = createTextStreamRange(element, startOffset, endOffset);
  return range ? { type: "text", rects: Array.from(range.getClientRects()) } : { type: "outside" };
};
export {
  createTextStreamRange,
  descendantTextNodes,
  logicalTextOffset,
  measurePaintedSpanRange,
  paintedTextOffset,
  textBoundaryAt,
  totalTextLength
};
