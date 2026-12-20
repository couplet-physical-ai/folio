// src/prosemirror/extensions/features/pastedHeadingStyles.ts
import { Fragment, Slice } from "prosemirror-model";
import { headingLevelOf } from "@stll/docx-core/model";
import { readOutlineLevelAttr } from "../../outlineLevelAttr.js";
import {
  getDocumentBuiltInStyles,
  getDocumentStyleResolver
} from "../../plugins/documentStyleState.js";
var nearestHeadingStyleId = (outlineLevel, styles) => {
  for (let level = outlineLevel;level >= 0; level -= 1) {
    const styleId = styles.styleIdForHeadingLevel(level);
    if (styleId !== undefined) {
      return styleId;
    }
  }
  return;
};
var retargetedStyleId = (node, view) => {
  const styleId = node.attrs["styleId"];
  if (typeof styleId !== "string") {
    return;
  }
  const headingLevel = headingLevelOf(readOutlineLevelAttr(node.attrs["outlineLevel"]));
  if (headingLevel === undefined) {
    return;
  }
  const resolver = getDocumentStyleResolver(view.state);
  if (resolver === null || resolver.getStyle(styleId) !== undefined) {
    return;
  }
  const target = nearestHeadingStyleId(headingLevel, getDocumentBuiltInStyles(view.state));
  return target === styleId ? undefined : target;
};
var retargetFragment = (fragment, view) => {
  const children = [];
  let changed = false;
  fragment.forEach((node) => {
    const content = retargetFragment(node.content, view);
    const styleId = node.type.name === "paragraph" ? retargetedStyleId(node, view) : undefined;
    if (styleId === undefined && content === node.content) {
      children.push(node);
      return;
    }
    changed = true;
    const retargeted = styleId === undefined ? node : node.type.create({ ...node.attrs, styleId }, content, node.marks);
    children.push(styleId === undefined ? node.copy(content) : retargeted);
  });
  return changed ? Fragment.fromArray(children) : fragment;
};
var retargetPastedHeadingStyles = (slice, view) => {
  const content = retargetFragment(slice.content, view);
  return content === slice.content ? slice : new Slice(content, slice.openStart, slice.openEnd);
};
export {
  retargetPastedHeadingStyles
};
