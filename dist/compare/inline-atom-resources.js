// src/compare/inline-atom-resources.ts
import { rebindDrawingImageRelationship } from "../docx/drawingRelationships.js";
import { expectImageAttrs } from "../prosemirror/attrs/index.js";
var prepareTargetInlineAtom = (node) => {
  if (node.type.name === "field")
    return node;
  if (node.type.name === "pageBreakRun")
    return node;
  if (node.type.name !== "image")
    return null;
  const attrs = expectImageAttrs(node);
  if (!attrs.src.startsWith("data:") || attrs.hlinkRId || attrs.hlinkHref)
    return null;
  const rId = "rId_img_compare";
  const rawXml = attrs._docxRawXml;
  const reboundXml = rawXml ? rebindDrawingImageRelationship({
    xml: rawXml,
    previousId: attrs.rId ?? "",
    nextId: rId
  }) : undefined;
  if (reboundXml === null)
    return null;
  return node.type.create({
    ...node.attrs,
    rId,
    ...reboundXml !== undefined && { _docxRawXml: reboundXml }
  }, node.content, node.marks);
};
export {
  prepareTargetInlineAtom
};
