// src/docx/normalizedSourceParts.ts
import { keepSourceRevisionIds, sourceRevisionIds } from "@stll/docx-core/ops";
import { readDocxZip } from "@stll/docx-core/zip";
import { readPackageForSave } from "./mainDocumentPart.js";
var normalizedSourceParts = new WeakMap;
var sha256Hex = async (bytes) => {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  let hex = "";
  for (const byte of digest)
    hex += byte.toString(16).padStart(2, "0");
  return hex;
};
var isXmlPart = (path) => {
  const lower = path.toLowerCase();
  return lower.endsWith(".xml") || lower.endsWith(".rels");
};
var sameBytes = (left, right) => {
  if (left.byteLength !== right.byteLength)
    return false;
  for (let index = 0;index < left.byteLength; index += 1)
    if (left[index] !== right[index])
      return false;
  return true;
};
var keepNormalizedSourceParts = async ({
  source,
  document,
  originalParts
}) => {
  const read = document.originalBuffer;
  if (read === undefined || read === source)
    return;
  if (originalParts !== undefined) {
    if (originalParts.size === 0)
      return;
    const parts = new Map;
    for (const [path, sourceBytes] of originalParts) {
      if (!isXmlPart(path))
        continue;
      parts.set(path, { source: sourceBytes });
    }
    if (parts.size > 0)
      normalizedSourceParts.set(read, parts);
    return;
  }
  const [sourceZip, readZip] = await Promise.all([
    readPackageForSave(source),
    readDocxZip(read)
  ]);
  const parts = new Map;
  for (const entry of readZip.entries()) {
    if (!isXmlPart(entry.path))
      continue;
    const original = sourceZip.entry(entry.path);
    if (original === undefined)
      continue;
    const [readBytes, sourceBytes] = await Promise.all([
      entry.bytes(),
      original.bytes()
    ]);
    if (sameBytes(readBytes, sourceBytes))
      continue;
    const readDigest = await sha256Hex(readBytes);
    parts.set(entry.path, { source: sourceBytes, readDigest });
  }
  if (parts.size > 0)
    normalizedSourceParts.set(read, parts);
};
var copyNormalizedSourceParts = (target, source) => {
  if (!target.originalBuffer || !source.originalBuffer)
    return;
  const parts = normalizedSourceParts.get(source.originalBuffer);
  if (parts)
    normalizedSourceParts.set(target.originalBuffer, parts);
  keepSourceRevisionIds(target, sourceRevisionIds(source));
};
var withNormalizedSourceParts = async (saved, document) => {
  const parts = document.originalBuffer === undefined ? undefined : normalizedSourceParts.get(document.originalBuffer);
  if (parts === undefined)
    return saved;
  const zip = await readDocxZip(saved);
  let readZip;
  let restored = 0;
  for (const [path, part] of parts) {
    const entry = zip.entry(path);
    if (entry === undefined)
      continue;
    let { readDigest } = part;
    if (readDigest === undefined && document.originalBuffer !== undefined) {
      readZip ??= await readDocxZip(document.originalBuffer);
      const readEntry = readZip.entry(path);
      if (readEntry === undefined)
        continue;
      readDigest = await sha256Hex(await readEntry.bytes());
      part.readDigest = readDigest;
    }
    if (readDigest === undefined)
      continue;
    const savedDigest = await sha256Hex(await entry.bytes());
    if (savedDigest !== readDigest)
      continue;
    zip.set(path, part.source, { modified: entry.modified });
    restored += 1;
  }
  if (restored === 0)
    return saved;
  const bytes = await zip.generate({ level: 6 });
  return bytes.buffer;
};
export {
  copyNormalizedSourceParts,
  keepNormalizedSourceParts,
  withNormalizedSourceParts
};
