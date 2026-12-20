// src/docx/serializer/markupRangeAttributes.ts
import { escapeXmlAttribute } from "@stll/docx-core";
import {
  serializeCopyOriginAncestors,
  serializeKeptCut
} from "../reviewResolutionProvenance.js";
var attribute = (name, value) => `${name}="${escapeXmlAttribute(String(value))}"`;
var markupRangeAttributes = (marker, copyOriginAncestors) => {
  const attributes = [attribute("w:id", marker.id)];
  if (marker.displacedByCustomXml !== undefined) {
    attributes.push(attribute("w:displacedByCustomXml", marker.displacedByCustomXml));
  }
  attributes.push(...copyOriginAttributes(copyOriginAncestors));
  const keptCut = serializeKeptCut(marker.keptCut);
  if (keptCut !== undefined)
    attributes.push(attribute("folio:keptCut", keptCut));
  return attributes;
};
var copyOriginAttributes = (value) => {
  const encoded = serializeCopyOriginAncestors(value);
  return encoded === undefined ? [] : [attribute("folio:copyOriginAncestors", encoded)];
};
var bookmarkRangeAttributes = (marker, copyOriginAncestors) => {
  const attributes = markupRangeAttributes(marker, copyOriginAncestors);
  if (marker.colFirst !== undefined) {
    attributes.push(attribute("w:colFirst", marker.colFirst));
  }
  if (marker.colLast !== undefined) {
    attributes.push(attribute("w:colLast", marker.colLast));
  }
  attributes.push(attribute("w:name", marker.name));
  return attributes;
};
var serializeBookmarkMarker = (marker) => marker.type === "bookmarkStart" ? `<w:bookmarkStart ${bookmarkRangeAttributes(marker, marker.copyOriginAncestors).join(" ")}/>` : `<w:bookmarkEnd ${markupRangeAttributes(marker, marker.copyOriginAncestors).join(" ")}/>`;
var moveBookmarkAttributes = (marker) => {
  const attributes = bookmarkRangeAttributes(marker, marker.copyOriginAncestors);
  attributes.push(attribute("w:author", marker.author.trim() || "Unknown"));
  if (marker.date !== undefined && marker.date.trim().length > 0) {
    attributes.push(attribute("w:date", marker.date.trim()));
  }
  return attributes;
};
var serializeMoveRangeMarker = (marker) => {
  switch (marker.type) {
    case "moveFromRangeStart":
    case "moveToRangeStart":
      return `<w:${marker.type} ${moveBookmarkAttributes(marker).join(" ")}/>`;
    case "moveFromRangeEnd":
    case "moveToRangeEnd":
      return `<w:${marker.type} ${markupRangeAttributes(marker, marker.copyOriginAncestors).join(" ")}/>`;
    default: {
      const unwritten = marker;
      return unwritten;
    }
  }
};
var serializeCommentRangeMarker = (marker) => `<w:${marker.type} ${markupRangeAttributes(marker).join(" ")}/>`;
export {
  bookmarkRangeAttributes,
  markupRangeAttributes,
  moveBookmarkAttributes,
  serializeBookmarkMarker,
  serializeCommentRangeMarker,
  serializeMoveRangeMarker
};
