// src/prosemirror/imageCommit.ts
import { allowsDirectDrawingEdit } from "../docx/imageRawXml.js";
import { expectImageAttrs, mergeImageAttrs } from "./attrs/index.js";
import {
  authoredTransformAttrs,
  readAuthoredTransform
} from "./authoredTransformAttrs.js";
function isFloatingImage(node) {
  const wrapType = node.attrs["wrapType"];
  return node.attrs["displayMode"] === "float" || (wrapType ? ["square", "tight", "through"].includes(wrapType) : false);
}
function editableImageAt(view, pmPos) {
  if (pmPos < 0 || pmPos >= view.state.doc.content.size)
    return null;
  const node = view.state.doc.nodeAt(pmPos);
  if (!node || node.type.name !== "image")
    return null;
  if (!allowsDirectDrawingEdit(expectImageAttrs(node)._docxRawXmlMode))
    return null;
  return node;
}
function commitImageAttrs(view, pmPos, patch) {
  const node = editableImageAt(view, pmPos);
  if (!node)
    return null;
  view.dispatch(view.state.tr.setNodeMarkup(pmPos, undefined, mergeImageAttrs(node, patch)));
  return pmPos;
}
function commitImageResize(view, pmPos, newWidth, newHeight) {
  try {
    return commitImageAttrs(view, pmPos, {
      width: newWidth,
      height: newHeight
    });
  } catch {
    return null;
  }
}
function commitImageRotation(view, pmPos, degrees) {
  const node = editableImageAt(view, pmPos);
  if (!node)
    return null;
  const transform = readAuthoredTransform(expectImageAttrs(node));
  if ((transform?.rotation ?? 0) === degrees)
    return pmPos;
  return commitImageAttrs(view, pmPos, authoredTransformAttrs({ ...transform, rotation: degrees }));
}
function commitImageFloatMove(view, pmPos, hOffsetEmu, vOffsetEmu) {
  try {
    return commitImageAttrs(view, pmPos, {
      position: {
        horizontal: { posOffset: hOffsetEmu, relativeTo: "margin" },
        vertical: { posOffset: vOffsetEmu, relativeTo: "margin" }
      }
    });
  } catch {
    return null;
  }
}
function commitImageInlineMove(view, pmPos, dropPos) {
  try {
    const node = editableImageAt(view, pmPos);
    if (!node)
      return null;
    if (dropPos === pmPos || dropPos === pmPos + 1)
      return null;
    let tr = view.state.tr;
    if (dropPos <= pmPos) {
      tr = tr.delete(pmPos, pmPos + node.nodeSize);
      tr = tr.insert(dropPos, node);
      view.dispatch(tr);
      return dropPos;
    }
    tr = tr.delete(pmPos, pmPos + node.nodeSize);
    const adjusted = Math.min(dropPos - node.nodeSize, tr.doc.content.size);
    tr = tr.insert(adjusted, node);
    view.dispatch(tr);
    return Math.min(adjusted, view.state.doc.content.size - 1);
  } catch {
    return null;
  }
}
export {
  commitImageAttrs,
  commitImageFloatMove,
  commitImageInlineMove,
  commitImageResize,
  commitImageRotation,
  editableImageAt,
  isFloatingImage
};
