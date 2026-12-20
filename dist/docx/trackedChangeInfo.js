// src/docx/trackedChangeInfo.ts
import { normalizeRevisionId } from "@stll/docx-core/model";
import {
  findAttributeByNamespaceUri,
  getAttributeByNamespaceUri,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var DATE_UTC_NAMESPACE_URI = "http://schemas.microsoft.com/office/word/2023/wordml/word16du";
var DATE_UTC_ATTRIBUTE = "w16du:dateUtc";
var DATE_UTC_NAMESPACE_URIS = new Set([
  DATE_UTC_NAMESPACE_URI
]);
var parseTrackedChangeInfo = (node) => {
  const rawId = getAttributeByNamespaceUri(node, WORDPROCESSINGML_NAMESPACE_URIS, "id");
  const parsedId = rawId ? Number.parseInt(rawId, 10) : 0;
  const author = (getAttributeByNamespaceUri(node, WORDPROCESSINGML_NAMESPACE_URIS, "author") ?? "").trim();
  const date = (getAttributeByNamespaceUri(node, WORDPROCESSINGML_NAMESPACE_URIS, "date") ?? "").trim();
  const initials = (getAttributeByNamespaceUri(node, WORDPROCESSINGML_NAMESPACE_URIS, "initials") ?? "").trim();
  const info = {
    id: normalizeRevisionId(parsedId),
    author: author.length > 0 ? author : "Unknown"
  };
  if (date.length > 0) {
    info.date = date;
  }
  if (initials.length > 0) {
    info.initials = initials;
  }
  const utcDate = findAttributeByNamespaceUri(node, DATE_UTC_NAMESPACE_URIS, "dateUtc");
  const utcDateValue = utcDate?.value.trim() ?? "";
  if (utcDate && utcDateValue.length > 0) {
    info.utcDate = { attribute: DATE_UTC_ATTRIBUTE, value: utcDateValue };
  }
  return info;
};
var parsePropertyChangeInfo = (node) => {
  const info = parseTrackedChangeInfo(node);
  const rsid = (getAttributeByNamespaceUri(node, WORDPROCESSINGML_NAMESPACE_URIS, "rsid") ?? "").trim();
  return rsid.length > 0 ? { ...info, rsid } : info;
};
export {
  DATE_UTC_ATTRIBUTE,
  DATE_UTC_NAMESPACE_URI,
  parsePropertyChangeInfo,
  parseTrackedChangeInfo
};
