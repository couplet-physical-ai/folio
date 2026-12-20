// src/docx/drawingGroupChildren.ts
import { canonicalJson } from "../utils/canonicalJson.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  findChildByLocalName,
  getAttribute,
  getChildElements,
  getLocalName,
  parseNumericAttribute,
  parseXml
} from "./xmlParser.js";
var ROTATION_UNITS_PER_DEGREE = 60000;
var MAX_GROUP_DEPTH = 16;
var MAX_GROUP_TEXT_BOXES = 256;
var GROUP_ROOTS = new Set(["wgp", "wpc"]);
var NESTED_GROUPS = new Set(["grpSp", "wgp"]);
var findDrawingGroup = (root) => {
  for (const child of getChildElements(root)) {
    const group = getLocalName(child.name ?? "") === "graphicData" ? getChildElements(child).find((payload) => GROUP_ROOTS.has(getLocalName(payload.name ?? ""))) : findDrawingGroup(child);
    if (group !== undefined) {
      return group;
    }
  }
  return;
};
var isNestedGroup = (element) => NESTED_GROUPS.has(getLocalName(element.name ?? ""));
var numberAttribute = (element, name) => parseNumericAttribute(element, null, name) ?? 0;
var onOffAttribute = (element, name) => {
  const value = getAttribute(element, null, name);
  return value === "1" || value === "true" || value === "on";
};
var readTransform = (xfrm) => {
  const offset = findChildByLocalName(xfrm, "off");
  const extent = findChildByLocalName(xfrm, "ext");
  const childOffset = findChildByLocalName(xfrm, "chOff");
  const childExtent = findChildByLocalName(xfrm, "chExt");
  return {
    x: numberAttribute(offset, "x"),
    y: numberAttribute(offset, "y"),
    width: numberAttribute(extent, "cx"),
    height: numberAttribute(extent, "cy"),
    childX: numberAttribute(childOffset, "x"),
    childY: numberAttribute(childOffset, "y"),
    childWidth: numberAttribute(childExtent, "cx"),
    childHeight: numberAttribute(childExtent, "cy"),
    rotation: numberAttribute(xfrm, "rot") / ROTATION_UNITS_PER_DEGREE,
    flipH: onOffAttribute(xfrm, "flipH"),
    flipV: onOffAttribute(xfrm, "flipV")
  };
};
var groupTransform = (group) => readTransform(findChildByLocalName(findChildByLocalName(group, "grpSpPr"), "xfrm"));
var shapeTransform = (shape) => readTransform(findChildByLocalName(findChildByLocalName(shape, "spPr"), "xfrm"));
var rootMap = (group, width, height) => {
  const transform = groupTransform(group);
  const scaleX = transform.childWidth > 0 ? width / transform.childWidth : 1;
  const scaleY = transform.childHeight > 0 ? height / transform.childHeight : 1;
  return {
    scaleX,
    scaleY,
    offsetX: -transform.childX * scaleX,
    offsetY: -transform.childY * scaleY
  };
};
var nestedMap = (parent, transform) => {
  const scaleX = transform.childWidth > 0 ? transform.width / transform.childWidth : 1;
  const scaleY = transform.childHeight > 0 ? transform.height / transform.childHeight : 1;
  return {
    scaleX: parent.scaleX * scaleX,
    scaleY: parent.scaleY * scaleY,
    offsetX: parent.scaleX * (transform.x - transform.childX * scaleX) + parent.offsetX,
    offsetY: parent.scaleY * (transform.y - transform.childY * scaleY) + parent.offsetY
  };
};
var hasTextBox = (wsp) => findChildByLocalName(findChildByLocalName(wsp, "txbx"), "txbxContent") !== null;
var collectGroupTextBoxes = (group, width, height) => {
  const frames = [];
  const visit = (container, map, path, depth) => {
    for (const [index, child] of getChildElements(container).entries()) {
      if (frames.length >= MAX_GROUP_TEXT_BOXES) {
        return;
      }
      const localName = getLocalName(child.name ?? "");
      if (isNestedGroup(child) && depth < MAX_GROUP_DEPTH) {
        const transform = groupTransform(child);
        if (transform.rotation === 0 && !transform.flipH && !transform.flipV) {
          visit(child, nestedMap(map, transform), [...path, index], depth + 1);
        }
        continue;
      }
      if (localName !== "wsp" || !hasTextBox(child)) {
        continue;
      }
      const transform = shapeTransform(child);
      const frameWidth = transform.width * map.scaleX;
      const frameHeight = transform.height * map.scaleY;
      if (!(frameWidth > 0 && frameHeight > 0)) {
        continue;
      }
      frames.push({
        path: [...path, index],
        wsp: child,
        x: transform.x * map.scaleX + map.offsetX,
        y: transform.y * map.scaleY + map.offsetY,
        width: frameWidth,
        height: frameHeight,
        rotation: transform.rotation,
        flipH: transform.flipH,
        flipV: transform.flipV
      });
    }
  };
  visit(group, rootMap(group, width, height), [], 0);
  return frames;
};
var fingerprint = (text) => {
  let first = 2166136261;
  let second = 16777619;
  for (let index = 0;index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    first = Math.imul(first ^ code, 16777619);
    second = Math.imul(second ^ code, 96280213);
  }
  return `${(first >>> 0).toString(16).padStart(8, "0")}${(second >>> 0).toString(16).padStart(8, "0")}`;
};
var textBoxTextFingerprint = (content) => {
  let text = "";
  const visit = (node, inText) => {
    if (node.type === "text" || node.type === "cdata") {
      if (inText)
        text += String(node.text ?? node.cdata ?? "");
      return;
    }
    const name = getLocalName(node.name ?? "");
    if (name === "tab")
      text += "\t";
    else if (name === "br" || name === "cr")
      text += `
`;
    for (const child of node.elements ?? [])
      visit(child, inText || name === "t" || name === "delText");
    if (name === "p")
      text += "\u2029";
  };
  visit(content, false);
  return fingerprint(text);
};
var groupTextBoxText = (wsp) => {
  const content = findChildByLocalName(findChildByLocalName(wsp, "txbx"), "txbxContent");
  return content ? textBoxTextFingerprint(content) : "";
};
var groupTextContentFingerprint = (content) => fingerprint(canonicalJson(content));
var childAtPath = (group, path) => {
  let current = group;
  for (const index of path) {
    current = current ? getChildElements(current)[index] : undefined;
  }
  return current;
};
var textBoxContentAt = (group, path) => {
  const wsp = childAtPath(group, path);
  if (!wsp || getLocalName(wsp.name ?? "") !== "wsp") {
    return;
  }
  return findChildByLocalName(findChildByLocalName(wsp, "txbx"), "txbxContent") ?? undefined;
};
var copyLiftedTextBox = ({
  path,
  text
}) => ({ path: [...path], text });
var copyLiftedTextBoxes = ([
  first,
  ...rest
]) => [
  copyLiftedTextBox(first),
  ...rest.map(copyLiftedTextBox)
];
var replaceGroupTextBoxContent = (rawXml, edits) => {
  const root = parseXml(rawXml);
  const group = findDrawingGroup(root);
  if (!group) {
    return;
  }
  const replacements = new Map;
  for (const [index, edit] of edits.entries()) {
    const content = textBoxContentAt(group, edit.path);
    if (!content) {
      return;
    }
    const placeholder = `folio-group-text-${index}-${fingerprint(rawXml)}`;
    content.elements = [{ type: "element", name: placeholder }];
    replacements.set(`<${placeholder}/>`, edit.contentXml || "<w:p/>");
  }
  let xml = (root.elements ?? []).map((element) => captureVerbatimXml(element)).join("");
  for (const [placeholder, contentXml] of replacements) {
    xml = xml.replace(placeholder, () => contentXml);
  }
  return xml;
};
export {
  collectGroupTextBoxes,
  copyLiftedTextBoxes,
  findDrawingGroup,
  groupTextBoxText,
  groupTextContentFingerprint,
  isNestedGroup,
  readTransform,
  replaceGroupTextBoxContent
};
