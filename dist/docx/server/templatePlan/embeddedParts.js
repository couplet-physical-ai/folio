// src/docx/server/templatePlan/embeddedParts.ts
import { RELATIONSHIP_TYPES } from "../../relsParser.js";
var PACKAGE_RELATIONSHIP_TYPE = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/package";
var EMBEDDED_RELATIONSHIP_TYPES = new Set([
  RELATIONSHIP_TYPES.image,
  RELATIONSHIP_TYPES.oleObject,
  PACKAGE_RELATIONSHIP_TYPE
]);
var PICTURE_CONTENT_TYPES = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  bmp: "image/bmp",
  tif: "image/tiff",
  tiff: "image/tiff",
  emf: "image/x-emf",
  wmf: "image/x-wmf",
  svg: "image/svg+xml",
  webp: "image/webp"
};
var OFFICE = "application/vnd.openxmlformats-officedocument.";
var EMBEDDING_CONTENT_TYPES = {
  bin: `${OFFICE}oleObject`,
  xls: "application/vnd.ms-excel",
  doc: "application/msword",
  ppt: "application/vnd.ms-powerpoint",
  xlsx: `${OFFICE}spreadsheetml.sheet`,
  xlsm: "application/vnd.ms-excel.sheet.macroEnabled.12",
  xlsb: "application/vnd.ms-excel.sheet.binary.macroEnabled.12",
  docx: `${OFFICE}wordprocessingml.document`,
  docm: "application/vnd.ms-word.document.macroEnabled.12",
  pptx: `${OFFICE}presentationml.presentation`,
  pptm: "application/vnd.ms-powerpoint.presentation.macroEnabled.12",
  sldx: `${OFFICE}presentationml.slide`,
  vsdx: "application/vnd.ms-visio.drawing"
};
var isPicturePart = (relationshipType) => relationshipType === RELATIONSHIP_TYPES.image;
var embeddedContentType = (relationshipType, extension) => {
  if (isPicturePart(relationshipType)) {
    return PICTURE_CONTENT_TYPES[extension];
  }
  return EMBEDDED_RELATIONSHIP_TYPES.has(relationshipType) ? EMBEDDING_CONTENT_TYPES[extension] : undefined;
};
var extensionOf = (path) => {
  const slash = path.lastIndexOf("/");
  const dot = path.lastIndexOf(".");
  return dot <= slash ? "" : path.slice(dot + 1).toLowerCase();
};
export {
  EMBEDDED_RELATIONSHIP_TYPES,
  PACKAGE_RELATIONSHIP_TYPE,
  embeddedContentType,
  extensionOf,
  isPicturePart
};
