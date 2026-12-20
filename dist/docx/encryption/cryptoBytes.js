// src/docx/encryption/cryptoBytes.ts
import { base64ToBytes, encodeUtf16LE } from "../../utils/textEncoding.js";
var joinBytes = (parts) => {
  let total = 0;
  for (const part of parts) {
    total += part.length;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};
var writeUint32Le = (value) => {
  const out = new Uint8Array(4);
  out[0] = value & 255;
  out[1] = value >>> 8 & 255;
  out[2] = value >>> 16 & 255;
  out[3] = value >>> 24 & 255;
  return out;
};
var passwordToUtf16Le = encodeUtf16LE;
var bytesEqual = (left, right) => {
  if (left.length !== right.length) {
    return false;
  }
  let mismatch = 0;
  for (let i = 0;i < left.length; i++) {
    mismatch |= left[i] ^ right[i];
  }
  return mismatch === 0;
};
var toArrayBuffer = (bytes) => {
  if (bytes.buffer instanceof ArrayBuffer && bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength) {
    return bytes.buffer;
  }
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
};
var decodeBase64 = base64ToBytes;
var padToBlock = (bytes, blockSize, padByte = 54) => {
  if (bytes.length >= blockSize) {
    return bytes.subarray(0, blockSize);
  }
  const out = new Uint8Array(blockSize);
  out.set(bytes);
  out.fill(padByte, bytes.length);
  return out;
};
export {
  bytesEqual,
  decodeBase64,
  joinBytes,
  padToBlock,
  passwordToUtf16Le,
  toArrayBuffer,
  writeUint32Le
};
