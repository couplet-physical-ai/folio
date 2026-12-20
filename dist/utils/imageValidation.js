// src/utils/imageValidation.ts
var MAX_INSERTED_IMAGE_BYTES = 10 * 1024 * 1024;
var ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/bmp",
  "image/webp",
  "image/tiff"
]);
function isAllowedImageMimeType(mimeType) {
  return ALLOWED_IMAGE_MIME_TYPES.has(mimeType);
}
async function isSafeImageFile(file) {
  if (file.size <= 0 || file.size > MAX_INSERTED_IMAGE_BYTES) {
    return false;
  }
  if (!isAllowedImageMimeType(file.type)) {
    return false;
  }
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  return matchesImageSignature(header, file.type);
}
function matchesImageSignature(bytes, mimeType) {
  switch (mimeType) {
    case "image/png":
      return bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
    case "image/jpeg":
      return bytes[0] === 255 && bytes[1] === 216;
    case "image/gif":
      return bytes[0] === 71 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 56;
    case "image/bmp":
      return bytes[0] === 66 && bytes[1] === 77;
    case "image/webp":
      return bytes[0] === 82 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 70 && bytes[8] === 87 && bytes[9] === 69 && bytes[10] === 66 && bytes[11] === 80;
    case "image/tiff":
      return bytes[0] === 73 && bytes[1] === 73 && (bytes[2] === 42 || bytes[2] === 43) && bytes[3] === 0 || bytes[0] === 77 && bytes[1] === 77 && bytes[2] === 0 && (bytes[3] === 42 || bytes[3] === 43);
    default:
      return false;
  }
}
export {
  isAllowedImageMimeType,
  isSafeImageFile
};
