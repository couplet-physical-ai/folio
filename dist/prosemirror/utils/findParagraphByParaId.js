// src/prosemirror/utils/findParagraphByParaId.ts
var findParagraphByParaId = (doc, paraId) => {
  if (!paraId || !paraId.trim()) {
    return null;
  }
  let result = null;
  doc.descendants((node, pos) => {
    if (result !== null) {
      return false;
    }
    const nodeParaId = node.attrs["paraId"];
    if (node.isTextblock && nodeParaId === paraId) {
      result = { node, from: pos, to: pos + node.nodeSize };
      return false;
    }
    return true;
  });
  return result;
};
var findStartPosForParaId = (doc, paraId) => findParagraphByParaId(doc, paraId)?.from ?? null;
export {
  findParagraphByParaId,
  findStartPosForParaId
};
