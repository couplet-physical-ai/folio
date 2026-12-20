// src/prosemirror/plugins/pmTextScan.ts
var collectBlockChunks = (doc) => {
  const blocks = [];
  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      blocks.push(...collectTextblockChunks(node, pos));
      return false;
    }
    return true;
  });
  return blocks;
};
var collectTextblockChunks = (node, pos) => {
  const segments = [];
  let chunks = [];
  const flushSegment = () => {
    if (chunks.length === 0) {
      return;
    }
    segments.push(chunks);
    chunks = [];
  };
  node.descendants((child, offset) => {
    if (child.type.name === "pageBreakRun") {
      flushSegment();
      return false;
    }
    if (child.isText && child.text !== undefined) {
      const start = pos + 1 + offset;
      chunks.push({
        text: child.text,
        start,
        end: start + child.text.length
      });
      return false;
    }
    if (child.isLeaf && child.textContent) {
      const start = pos + 1 + offset;
      chunks.push({
        text: child.textContent,
        start,
        end: start + child.nodeSize
      });
      return false;
    }
    return true;
  });
  flushSegment();
  return segments;
};
var offsetToDocPos = (chunks, offset, bias = "start") => {
  let consumed = 0;
  for (const chunk of chunks) {
    if (offset <= consumed + chunk.text.length) {
      const localOffset = offset - consumed;
      const end = chunk.end ?? chunk.start + chunk.text.length;
      if (end - chunk.start === chunk.text.length) {
        return chunk.start + localOffset;
      }
      if (localOffset === 0) {
        return chunk.start;
      }
      if (localOffset === chunk.text.length || bias === "end") {
        return end;
      }
      return chunk.start;
    }
    consumed += chunk.text.length;
  }
  const last = chunks.at(-1);
  return last ? last.end ?? last.start + last.text.length : 0;
};
var joinChunks = (chunks) => chunks.map((c) => c.text).join("");
export {
  collectBlockChunks,
  collectTextblockChunks,
  joinChunks,
  offsetToDocPos
};
