// src/docx/imageExtensions.ts
var IMAGE_EXTENSIONS = {
  "image/png": "png",
  "image/jpeg": "jpeg",
  "image/gif": "gif",
  "image/bmp": "bmp",
  "image/tiff": "tiff",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "image/x-wmf": "wmf",
  "image/wmf": "wmf",
  "image/x-emf": "emf",
  "image/emf": "emf"
};
var IMAGE_MIME_TYPES = Object.freeze(Object.keys(IMAGE_EXTENSIONS).filter((mimeType) => Object.hasOwn(IMAGE_EXTENSIONS, mimeType)));
var imageExtensionOf = (mimeType) => {
  const normalized = mimeType.toLowerCase();
  const known = IMAGE_MIME_TYPES.find((candidate) => candidate === normalized);
  return known === undefined ? undefined : IMAGE_EXTENSIONS[known];
};
export {
  IMAGE_MIME_TYPES,
  imageExtensionOf
};
