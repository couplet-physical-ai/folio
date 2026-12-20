// src/utils/base64.ts
import { bytesToBase64 } from "@stll/utf8-boundaries";
import { bytesToBase64 as bytesToBase642, encodeBase64Portable } from "@stll/utf8-boundaries";
var bytesToDataUrl = (bytes, mimeType) => `data:${mimeType};base64,${bytesToBase64(bytes)}`;
export {
  bytesToBase642 as bytesToBase64,
  bytesToDataUrl,
  encodeBase64Portable
};
