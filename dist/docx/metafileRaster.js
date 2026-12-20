// src/docx/metafileRaster.ts
import { decodeText } from "../utils/textEncoding.js";
function indexOfBytes(haystack, needle, from = 0) {
  outer:
    for (let i = from;i + needle.length <= haystack.length; i++) {
      for (let j = 0;j < needle.length; j++) {
        if (haystack[i + j] !== needle[j]) {
          continue outer;
        }
      }
      return i;
    }
  return -1;
}
function extractPng(bytes) {
  const start = indexOfBytes(bytes, [137, 80, 78, 71, 13, 10, 26, 10]);
  if (start < 0) {
    return null;
  }
  let off = start + 8;
  while (off + 12 <= bytes.length) {
    const b0 = bytes[off];
    const b1 = bytes[off + 1];
    const b2 = bytes[off + 2];
    const b3 = bytes[off + 3];
    const len = b0 << 24 | b1 << 16 | b2 << 8 | b3;
    const type = decodeText(bytes.subarray(off + 4, off + 8), {
      encoding: "binary"
    });
    const next = off + 12 + (len >>> 0);
    if (type === "IEND") {
      return bytes.slice(start, off + 12);
    }
    if (next <= off || next > bytes.length) {
      break;
    }
    off = next;
  }
  return null;
}
function extractJpeg(bytes) {
  const start = indexOfBytes(bytes, [255, 216, 255]);
  if (start < 0) {
    return null;
  }
  let end = -1;
  for (let i = bytes.length - 2;i > start + 1; i--) {
    if (bytes[i] === 255 && bytes[i + 1] === 217) {
      end = i + 2;
      break;
    }
  }
  return end > start ? bytes.slice(start, end) : null;
}
function extractMetafileRaster(data) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.length < 32) {
    return null;
  }
  const png = extractPng(bytes);
  if (png) {
    return { bytes: png, mimeType: "image/png" };
  }
  const jpeg = extractJpeg(bytes);
  if (jpeg) {
    return { bytes: jpeg, mimeType: "image/jpeg" };
  }
  return null;
}
export {
  extractMetafileRaster
};
