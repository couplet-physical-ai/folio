// src/prosemirror/copyOriginDom.ts
import {
  isCopyOriginAncestors
} from "@stll/docx-core/ops";
import { MAX_REVIEW_HISTORY_ATTRIBUTE_LENGTH } from "../reviewHistoryLimits.js";
var INTERNAL_CLIPBOARD_TOKEN_ATTRIBUTE = "data-docx-internal-clipboard";
var COPY_ORIGIN_ANCESTORS_ATTRIBUTE = "data-docx-copy-origin-ancestors";
var isInternalClipboardDom = (dom, expectedToken) => expectedToken !== undefined && dom.getAttribute(INTERNAL_CLIPBOARD_TOKEN_ATTRIBUTE) === expectedToken;
var copyOriginAncestorsFromInternalDom = (dom, expectedToken) => {
  if (!isInternalClipboardDom(dom, expectedToken))
    return;
  const encoded = dom.getAttribute(COPY_ORIGIN_ANCESTORS_ATTRIBUTE);
  if (encoded === null)
    return;
  if (encoded.length > MAX_REVIEW_HISTORY_ATTRIBUTE_LENGTH)
    return false;
  try {
    const parsed = JSON.parse(encoded);
    return isCopyOriginAncestors(parsed) ? parsed : false;
  } catch {
    return false;
  }
};
var copyOriginDomAttribute = (value, internalClipboardToken) => value === undefined || internalClipboardToken === undefined ? {} : {
  [COPY_ORIGIN_ANCESTORS_ATTRIBUTE]: JSON.stringify(value)
};
export {
  COPY_ORIGIN_ANCESTORS_ATTRIBUTE,
  INTERNAL_CLIPBOARD_TOKEN_ATTRIBUTE,
  copyOriginAncestorsFromInternalDom,
  copyOriginDomAttribute,
  isInternalClipboardDom
};
