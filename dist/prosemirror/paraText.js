// src/prosemirror/paraText.ts
function getVanillaNodeText(node) {
  const parts = [];
  node.descendants((child) => {
    if (child.marks.some((m) => m.type.name === "insertion"))
      return false;
    if (child.isText && child.text) {
      parts.push(child.text);
      return false;
    }
    if (child.isLeaf && child.textContent) {
      parts.push(child.textContent);
      return false;
    }
    return true;
  });
  return parts.join("");
}
function getVanillaTextBetween(doc, from, to) {
  if (from >= to)
    return "";
  const parts = [];
  doc.nodesBetween(from, to, (child, pos) => {
    if (child.marks.some((m) => m.type.name === "insertion"))
      return false;
    if (child.isText && child.text) {
      const start = Math.max(from, pos);
      const end = Math.min(to, pos + child.text.length);
      if (start < end)
        parts.push(child.text.slice(start - pos, end - pos));
      return false;
    }
    if (child.isLeaf && child.textContent) {
      parts.push(child.textContent);
      return false;
    }
    return true;
  });
  return parts.join("");
}
function findTextInPmParagraph(doc, paragraphFrom, paragraphTo, searchText) {
  if (!searchText)
    return null;
  let fullText = "";
  const textPositions = [];
  const structuralBoundaryOffsets = [];
  doc.nodesBetween(paragraphFrom, paragraphTo, (node, pos) => {
    if (node.type.name === "pageBreakRun") {
      structuralBoundaryOffsets.push(fullText.length);
      return false;
    }
    if (node.marks.some((m) => m.type.name === "insertion"))
      return false;
    if (node.isText && node.text) {
      textPositions.push({
        text: node.text,
        pos,
        pmLength: node.text.length,
        atomic: false
      });
      fullText += node.text;
      return false;
    }
    if (node.isLeaf && node.textContent) {
      textPositions.push({
        text: node.textContent,
        pos,
        pmLength: node.nodeSize,
        atomic: true
      });
      fullText += node.textContent;
      return false;
    }
    return true;
  });
  const firstMatch = fullText.indexOf(searchText);
  if (firstMatch === -1)
    return null;
  const secondMatch = fullText.indexOf(searchText, firstMatch + 1);
  if (secondMatch !== -1)
    return null;
  const matchEnd = firstMatch + searchText.length;
  if (structuralBoundaryOffsets.some((offset) => offset > firstMatch && offset < matchEnd)) {
    return null;
  }
  let segmentStart = 0;
  for (const position of textPositions) {
    const segmentEnd = segmentStart + position.text.length;
    if (position.atomic && (segmentStart < firstMatch && firstMatch < segmentEnd || segmentStart < matchEnd && matchEnd < segmentEnd)) {
      return null;
    }
    segmentStart = segmentEnd;
  }
  let charOffset = 0;
  let fromPos = paragraphFrom;
  let toPos = paragraphFrom;
  for (const tp of textPositions) {
    const segEnd = charOffset + tp.text.length;
    if (charOffset <= firstMatch && firstMatch < segEnd) {
      const localOffset = firstMatch - charOffset;
      fromPos = tp.atomic ? tp.pos : tp.pos + localOffset;
    }
    if (charOffset <= firstMatch + searchText.length && firstMatch + searchText.length <= segEnd) {
      const localOffset = firstMatch + searchText.length - charOffset;
      toPos = tp.atomic ? tp.pos + tp.pmLength : tp.pos + localOffset;
      break;
    }
    charOffset = segEnd;
  }
  return { from: fromPos, to: toPos };
}
export {
  findTextInPmParagraph,
  getVanillaNodeText,
  getVanillaTextBetween
};
