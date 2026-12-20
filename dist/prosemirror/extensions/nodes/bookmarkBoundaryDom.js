// src/prosemirror/extensions/nodes/bookmarkBoundaryDom.ts
import {
  expectBookmarkBoundaryAttrs,
  isDisplacedByCustomXml
} from "../../bookmarkBoundaryAttrs.js";
import {
  copyOriginAncestorsFromInternalDom,
  copyOriginDomAttribute,
  INTERNAL_CLIPBOARD_TOKEN_ATTRIBUTE
} from "../../copyOriginDom.js";
var readNonnegativeInteger = (value) => {
  if (value === null || !/^(?:0|[1-9]\d*)$/.test(value)) {
    return false;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : false;
};
var readOptionalColumn = (dom, attribute) => {
  const value = dom.getAttribute(attribute);
  return value === null ? undefined : readNonnegativeInteger(value);
};
var bookmarkBoundaryAttrSpec = {
  type: {},
  id: {},
  name: { default: null },
  colFirst: { default: null },
  colLast: { default: null },
  displacedByCustomXml: { default: null },
  copyOriginAncestors: { default: null }
};
var parseBookmarkBoundaryDom = (dom, internalClipboardToken) => {
  if (typeof dom === "string") {
    return false;
  }
  const type = dom.getAttribute("data-docx-bookmark-boundary");
  const id = readNonnegativeInteger(dom.getAttribute("data-docx-bookmark-id"));
  if (type !== "start" && type !== "end" || id === false) {
    return false;
  }
  const name = dom.getAttribute("data-docx-bookmark-name");
  if (type === "start" && !name) {
    return false;
  }
  const colFirst = readOptionalColumn(dom, "data-docx-bookmark-col-first");
  const colLast = readOptionalColumn(dom, "data-docx-bookmark-col-last");
  if (colFirst === false || colLast === false) {
    return false;
  }
  const copyOriginAncestors = copyOriginAncestorsFromInternalDom(dom, internalClipboardToken);
  if (copyOriginAncestors === false)
    return false;
  const displaced = dom.getAttribute("data-docx-bookmark-displaced");
  return {
    type,
    id,
    ...name ? { name } : {},
    ...colFirst !== undefined ? { colFirst } : {},
    ...colLast !== undefined ? { colLast } : {},
    ...copyOriginAncestors === undefined ? {} : { copyOriginAncestors },
    ...isDisplacedByCustomXml(displaced) ? { displacedByCustomXml: displaced } : {}
  };
};
var bookmarkBoundaryDomAttributes = (node, internalClipboardToken) => {
  const attrs = expectBookmarkBoundaryAttrs(node);
  return {
    "data-docx-bookmark-boundary": attrs.type,
    "data-docx-bookmark-id": String(attrs.id),
    ...attrs.type === "start" ? { "data-docx-bookmark-name": attrs.name } : {},
    ...attrs.type === "start" && attrs.colFirst !== undefined ? { "data-docx-bookmark-col-first": String(attrs.colFirst) } : {},
    ...attrs.type === "start" && attrs.colLast !== undefined ? { "data-docx-bookmark-col-last": String(attrs.colLast) } : {},
    ...attrs.displacedByCustomXml !== undefined ? { "data-docx-bookmark-displaced": attrs.displacedByCustomXml } : {},
    ...copyOriginDomAttribute(attrs.copyOriginAncestors, internalClipboardToken),
    "aria-hidden": "true",
    contenteditable: "false",
    style: "display: none;",
    ...internalClipboardToken === undefined ? {} : {
      [INTERNAL_CLIPBOARD_TOKEN_ATTRIBUTE]: internalClipboardToken
    }
  };
};
export {
  bookmarkBoundaryAttrSpec,
  bookmarkBoundaryDomAttributes,
  parseBookmarkBoundaryDom
};
