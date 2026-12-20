// src/prosemirror/textBoxHostCollapse.ts
import { Fragment } from "prosemirror-model";
import {
  anchoredTextBoxId,
  endOfParagraphWithItsTextBoxes,
  textBoxAnchorIdOf
} from "./anchoredTextBoxes.js";
import { expectTextBoxAttrs } from "./attrs/index.js";
import { hostParagraphAttrs } from "./conversion/toProseDoc.js";
var carriesValue = (value) => Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined;
var isEmptyTextBoxHost = (node) => {
  if (node.type.name !== "paragraph" || node.childCount === 0)
    return false;
  let onlyAnchors = true;
  node.forEach((child) => {
    if (textBoxAnchorIdOf(child) === undefined)
      onlyAnchors = false;
  });
  if (!onlyAnchors)
    return false;
  return !(carriesValue(node.attrs["_sectionProperties"]) || carriesValue(node.attrs["_propertyChanges"]) || carriesValue(node.attrs["bookmarks"]) || carriesValue(node.attrs["_emptyHyperlinks"]) || carriesValue(node.attrs["pPrMark"]) || carriesValue(node.attrs["_suggestedInsert"]) || carriesValue(node.attrs["reviewCarrier"]));
};
var foldedBoxes = (host, boxes) => {
  const anchors = new Set;
  host.forEach((child) => {
    const anchorId = textBoxAnchorIdOf(child);
    if (anchorId !== undefined)
      anchors.add(anchorId);
  });
  const ids = boxes.map((box) => anchoredTextBoxId(box));
  if (boxes.length === 0 || ids.some((id) => id === undefined || !anchors.has(id)) || new Set(ids).size !== anchors.size) {
    return;
  }
  return boxes.map((box, index) => {
    const attrs = expectTextBoxAttrs(box);
    const preserved = host.attrs["_preservedAttributes"];
    return box.type.create({
      ...box.attrs,
      _docxPlacement: "standalone",
      ...index === 0 ? {
        _docxHostParagraph: hostParagraphAttrs(host.attrs),
        ...Array.isArray(preserved) && preserved.length > 0 ? { _preservedAttributes: preserved } : { _preservedAttributes: attrs._preservedAttributes }
      } : {}
    }, box.content, box.marks);
  });
};
var collapseEmptyTextBoxHosts = (state) => {
  const hosts = [];
  state.doc.descendants((node, position) => {
    if (!isEmptyTextBoxHost(node))
      return !node.isTextblock;
    const end = endOfParagraphWithItsTextBoxes(state.doc, position);
    const boxes = [];
    state.doc.nodesBetween(position + node.nodeSize, end, (child, at) => {
      if (at >= position + node.nodeSize && child.type.name === "textBox") {
        boxes.push(child);
      }
      return false;
    });
    const folded = foldedBoxes(node, boxes);
    if (folded)
      hosts.push({ from: position, to: end, boxes: folded });
    return false;
  });
  if (hosts.length === 0)
    return state;
  const tr = state.tr;
  for (const { from, to, boxes } of hosts.toReversed()) {
    tr.replaceWith(from, to, Fragment.fromArray(boxes));
  }
  tr.setMeta("addToHistory", false);
  return state.apply(tr);
};
export {
  collapseEmptyTextBoxHosts
};
