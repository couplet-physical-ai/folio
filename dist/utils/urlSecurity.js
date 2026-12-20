// src/utils/urlSecurity.ts
import { sanitizeExternalUrl } from "@stll/docx-core";
var ALLOWED_TARGETS = new Set(["_blank", "_self", "_parent", "_top"]);
var hasControlCharacter = (value) => {
  for (let index = 0;index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 31 || code === 127) {
      return true;
    }
  }
  return false;
};
function normalizeUserUrl(rawUrl) {
  if (hasControlCharacter(rawUrl)) {
    return "";
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return "";
  }
  const normalized = trimmed.toLowerCase();
  if (normalized.startsWith("mailto:") || normalized.startsWith("tel:")) {
    return sanitizeExternalUrl(trimmed) ?? "";
  }
  if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
    return sanitizeExternalUrl(trimmed) ?? "";
  }
  const colonIndex = trimmed.indexOf(":");
  const firstPathSeparatorIndex = findFirstPathSeparatorIndex(trimmed);
  const colonIsInAuthority = colonIndex > 0 && !trimmed.startsWith("[") && (firstPathSeparatorIndex === -1 || colonIndex < firstPathSeparatorIndex);
  if (colonIsInAuthority) {
    const suffix = trimmed.slice(colonIndex + 1);
    if (suffix.startsWith("//") || !startsWithPortSuffix(suffix)) {
      return "";
    }
  }
  const withProtocol = `https://${trimmed}`;
  return sanitizeExternalUrl(withProtocol) ?? "";
}
function isAllowedUserUrl(rawUrl) {
  return normalizeUserUrl(rawUrl) !== "";
}
var ANCHOR_REL = "noopener noreferrer";
function anchorTargetAttrs(authoredFrame) {
  return {
    target: authoredFrame && ALLOWED_TARGETS.has(authoredFrame) ? authoredFrame : "_blank",
    rel: ANCHOR_REL
  };
}
function windowFeaturesFor({ rel }) {
  return rel.replaceAll(" ", ",");
}
function findFirstPathSeparatorIndex(value) {
  const indexes = [value.indexOf("/"), value.indexOf("?"), value.indexOf("#")].filter((index) => index >= 0).toSorted((a, b) => a - b);
  return indexes.at(0) ?? -1;
}
function startsWithPortSuffix(value) {
  if (value.length === 0) {
    return false;
  }
  let index = 0;
  while (index < value.length) {
    const char = value.codePointAt(index) ?? 0;
    if (char < 48 || char > 57) {
      break;
    }
    index += 1;
  }
  return index > 0 && (index === value.length || "/?#".includes(value[index]));
}
export {
  anchorTargetAttrs,
  isAllowedUserUrl,
  normalizeUserUrl,
  sanitizeExternalUrl,
  windowFeaturesFor
};
