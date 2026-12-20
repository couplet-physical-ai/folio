// src/docx/metafileBitmap.ts
import { bytesToDataUrl } from "../utils/base64.js";
import { metafileNumberText } from "./metafileSvgShared.js";
var BITMAP_FILE_HEADER_BYTES = 14;
var BITMAP_INFO_HEADER_BYTES = 40;
var BITMAP_FILE_SIGNATURE = 19778;
var BI_RGB = 0;
var DIB_RGB_COLORS = 0;
var SOURCE_COPY = 13369376;
var MAX_BITMAP_DIMENSION = 16384;
var MAX_METAFILE_BITMAP_BYTES = 4 * 1024 * 1024;
var metafileBitmapInfoBytes = (record) => {
  if (record.byteLength < BITMAP_INFO_HEADER_BYTES) {
    return;
  }
  const view = new DataView(record.buffer, record.byteOffset, record.byteLength);
  if (view.getUint32(0, true) !== BITMAP_INFO_HEADER_BYTES) {
    return;
  }
  const bitCount = view.getUint16(14, true);
  const usedColors = view.getUint32(32, true);
  switch (bitCount) {
    case 1:
    case 4:
    case 8: {
      const maxColors = 2 ** bitCount;
      if (usedColors > maxColors) {
        return;
      }
      return BITMAP_INFO_HEADER_BYTES + (usedColors || maxColors) * 4;
    }
    case 24:
    case 32:
      return usedColors === 0 ? BITMAP_INFO_HEADER_BYTES : undefined;
    default:
      return;
  }
};
var renderMetafileBitmap = ({
  info,
  pixels,
  colorUsage,
  rasterOperation,
  source,
  topLeft,
  bottomRight,
  maxBytes
}) => {
  const infoBytes = metafileBitmapInfoBytes(info);
  if (infoBytes === undefined || info.byteLength < infoBytes || colorUsage !== DIB_RGB_COLORS || rasterOperation !== SOURCE_COPY) {
    return null;
  }
  const view = new DataView(info.buffer, info.byteOffset, info.byteLength);
  const width = view.getInt32(4, true);
  const height = Math.abs(view.getInt32(8, true));
  const bitCount = view.getUint16(14, true);
  if (view.getUint16(12, true) !== 1 || view.getUint32(16, true) !== BI_RGB || width <= 0 || height === 0 || width > MAX_BITMAP_DIMENSION || height > MAX_BITMAP_DIMENSION) {
    return null;
  }
  if (source.x !== 0 || source.y !== 0 || source.width !== width || source.height !== height) {
    return null;
  }
  const pixelBytes = Math.ceil(width * bitCount / 32) * 4 * height;
  const pixelOffset = BITMAP_FILE_HEADER_BYTES + infoBytes;
  const byteLength = pixelOffset + pixelBytes;
  if (pixels.byteLength < pixelBytes || byteLength > maxBytes) {
    return null;
  }
  const targetWidth = bottomRight.x - topLeft.x;
  const targetHeight = bottomRight.y - topLeft.y;
  if (targetWidth <= 0 || targetHeight <= 0) {
    return null;
  }
  const file = new Uint8Array(byteLength);
  const fileView = new DataView(file.buffer);
  fileView.setUint16(0, BITMAP_FILE_SIGNATURE, true);
  fileView.setUint32(2, byteLength, true);
  fileView.setUint32(10, pixelOffset, true);
  file.set(info.subarray(0, infoBytes), BITMAP_FILE_HEADER_BYTES);
  fileView.setUint32(BITMAP_FILE_HEADER_BYTES + 20, pixelBytes, true);
  file.set(pixels.subarray(0, pixelBytes), pixelOffset);
  return {
    element: `<image x="${metafileNumberText(topLeft.x)}" y="${metafileNumberText(topLeft.y)}" width="${metafileNumberText(targetWidth)}" height="${metafileNumberText(targetHeight)}" preserveAspectRatio="none" href="${bytesToDataUrl(file, "image/bmp")}"/>`,
    byteLength
  };
};
export {
  MAX_METAFILE_BITMAP_BYTES,
  metafileBitmapInfoBytes,
  renderMetafileBitmap
};
