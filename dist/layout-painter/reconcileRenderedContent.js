// src/layout-painter/reconcileRenderedContent.ts
import { releaseDisplayPageResources } from "../display-list/pageResourceOwnership.js";
import { PAINTED_POSITION_ATTRIBUTES } from "../utils/paintedPositions.js";
import {
  CHARACTER_FILL_BACKINGS_ATTRIBUTE,
  CHARACTER_FILL_BAND_ATTRIBUTE
} from "./characterFillBand.js";
var POSITION_ATTRIBUTES = PAINTED_POSITION_ATTRIBUTES;
var sameAttributes = (painted, fresh, ignoring) => {
  if (painted.attributes.length !== fresh.attributes.length)
    return false;
  for (const attribute of Array.from(fresh.attributes)) {
    if (ignoring.has(attribute.name)) {
      if (!painted.hasAttribute(attribute.name))
        return false;
      continue;
    }
    if (painted.getAttribute(attribute.name) !== attribute.value)
      return false;
  }
  return true;
};
var NO_ATTRIBUTES = new Set;
var showsTheSame = (painted, fresh) => {
  if (painted.nodeType !== fresh.nodeType)
    return false;
  if (painted.nodeType !== painted.ELEMENT_NODE)
    return painted.isEqualNode(fresh);
  const paintedElement = painted;
  const freshElement = fresh;
  if (paintedElement.namespaceURI !== freshElement.namespaceURI || paintedElement.localName !== freshElement.localName || !sameAttributes(paintedElement, freshElement, POSITION_ATTRIBUTES))
    return false;
  if (freshElement.hasAttribute(CHARACTER_FILL_BACKINGS_ATTRIBUTE))
    return true;
  const paintedChildren = painted.childNodes;
  const freshChildren = fresh.childNodes;
  if (paintedChildren.length !== freshChildren.length)
    return false;
  for (let index = 0;index < freshChildren.length; index += 1) {
    const paintedChild = paintedChildren[index];
    const freshChild = freshChildren[index];
    if (!paintedChild || !freshChild || !showsTheSame(paintedChild, freshChild))
      return false;
  }
  return true;
};
var takeOwnPositions = (painted, fresh) => {
  for (const name of POSITION_ATTRIBUTES) {
    const value = fresh.getAttribute(name);
    if (value !== null && painted.getAttribute(name) !== value)
      painted.setAttribute(name, value);
  }
};
var takePositions = (painted, fresh) => {
  if (painted.nodeType !== painted.ELEMENT_NODE)
    return;
  takeOwnPositions(painted, fresh);
  const paintedChildren = painted.childNodes;
  const freshChildren = fresh.childNodes;
  for (let index = 0;index < freshChildren.length; index += 1) {
    const paintedChild = paintedChildren[index];
    const freshChild = freshChildren[index];
    if (paintedChild && freshChild)
      takePositions(paintedChild, freshChild);
  }
};
var sameShell = (painted, fresh) => {
  if (painted.nodeType !== painted.ELEMENT_NODE || fresh.nodeType !== fresh.ELEMENT_NODE)
    return false;
  const paintedElement = painted;
  const freshElement = fresh;
  return !freshElement.hasAttribute(CHARACTER_FILL_BAND_ATTRIBUTE) && paintedElement.namespaceURI === freshElement.namespaceURI && paintedElement.localName === freshElement.localName && painted.childNodes.length === fresh.childNodes.length && sameAttributes(paintedElement, freshElement, POSITION_ATTRIBUTES);
};
var reconcileChildren = (painted, fresh) => {
  const paintedChildren = Array.from(painted.childNodes);
  const freshChildren = Array.from(fresh.childNodes);
  for (const [index, freshChild] of freshChildren.entries()) {
    const paintedChild = paintedChildren[index];
    if (!paintedChild)
      continue;
    if (paintedChild.isEqualNode(freshChild))
      continue;
    if (showsTheSame(paintedChild, freshChild)) {
      takePositions(paintedChild, freshChild);
      continue;
    }
    if (sameShell(paintedChild, freshChild)) {
      takeOwnPositions(paintedChild, freshChild);
      reconcileChildren(paintedChild, freshChild);
      continue;
    }
    if (paintedChild.nodeType === paintedChild.ELEMENT_NODE)
      releaseDisplayPageResources(paintedChild);
    paintedChild.replaceWith(freshChild);
  }
};
var reconcileRenderedContent = (painted, fresh) => {
  if (painted.localName !== fresh.localName || !sameAttributes(painted, fresh, NO_ATTRIBUTES) || painted.childNodes.length !== fresh.childNodes.length)
    return false;
  reconcileChildren(painted, fresh);
  return true;
};
export {
  reconcileRenderedContent
};
