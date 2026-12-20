// src/utils/unpaintableImages.ts
var TIFF_MIME_TYPES = new Set([
  "image/tiff",
  "image/tif"
]);
var METAFILE_MIME_TYPES = new Set([
  "image/x-emf",
  "image/emf",
  "image/x-wmf",
  "image/wmf"
]);
var isTiffMimeType = (mimeType) => TIFF_MIME_TYPES.has(mimeType.toLowerCase());
var isMetafileMimeType = (mimeType) => METAFILE_MIME_TYPES.has(mimeType.toLowerCase());
var PICTURE_PLACEHOLDER_MARK = 'data-folio-preview="placeholder"';
var PICTURE_PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" ${PICTURE_PLACEHOLDER_MARK} viewBox="0 0 100 100" preserveAspectRatio="none"><rect width="100" height="100" fill="#f1f3f4" stroke="#c4c7c5" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
export {
  PICTURE_PLACEHOLDER_MARK,
  PICTURE_PLACEHOLDER_SVG,
  isMetafileMimeType,
  isTiffMimeType
};
