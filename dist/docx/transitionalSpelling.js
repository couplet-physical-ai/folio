// src/docx/transitionalSpelling.ts
import {
  TRANSITIONAL_NAMESPACE_BY_STRICT_URI,
  TRANSITIONAL_SLOT_ENCODINGS
} from "./strictValueEncodings.gen.js";
var toTransitionalNamespaceUri = (uri) => TRANSITIONAL_NAMESPACE_BY_STRICT_URI.get(uri) ?? uri;
var isStrictNamespaceUri = (uri) => TRANSITIONAL_NAMESPACE_BY_STRICT_URI.has(uri);
var STRICT_URI_PREFIX = "http://purl.oclc.org/ooxml/";
var PERCENTAGE = /^(-?[0-9]+(?:\.[0-9]+)?)%$/u;
var NUMBERS_PER_PERCENT = {
  fiftiethPercent: 50,
  thousandthPercent: 1000,
  wholePercent: 1
};
var percentageSpelling = (value) => {
  const match = PERCENTAGE.exec(value.trim());
  if (match === null) {
    return;
  }
  const percent = Number(match[1]);
  return Number.isNaN(percent) ? undefined : percent;
};
var transitionalSlotEncoding = (namespaceUri, elementLocalName, attributeLocalName) => {
  if (namespaceUri === undefined) {
    return;
  }
  const slot = `${toTransitionalNamespaceUri(namespaceUri)} ${elementLocalName}`;
  return TRANSITIONAL_SLOT_ENCODINGS.get(attributeLocalName === undefined ? slot : `${slot} @${attributeLocalName}`);
};
export {
  NUMBERS_PER_PERCENT,
  STRICT_URI_PREFIX,
  isStrictNamespaceUri,
  percentageSpelling,
  toTransitionalNamespaceUri,
  transitionalSlotEncoding
};
