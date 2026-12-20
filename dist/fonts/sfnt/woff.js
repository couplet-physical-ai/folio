// src/fonts/sfnt/woff.ts
import { Result, TaggedError } from "better-result";
import { inflateSync } from "node:zlib";
import { encodeBinaryString } from "../../utils/textEncoding.js";
import {
  readSfntVersion,
  readTag,
  SFNT_DIRECTORY_ENTRY_SIZE,
  SFNT_HEADER_SIZE,
  SFNT_TABLE_ALIGNMENT,
  SFNT_VERSION
} from "./tables.js";
var WoffDecodeErrorBase = TaggedError("WoffDecodeError");

class WoffDecodeError extends WoffDecodeErrorBase {
}
var fail = (message) => Result.err(new WoffDecodeError({ message }));
var WOFF_HEADER = {
  signature: 0,
  flavor: 4,
  length: 8,
  numTables: 12,
  size: 44
};
var WOFF_ENTRY = {
  tag: 0,
  offset: 4,
  compLength: 8,
  origLength: 12,
  origChecksum: 16,
  size: 20
};
var MAX_TABLE_LENGTH = 1 << 27;
var MAX_DECODED_FONT_LENGTH = 1 << 28;
var alignUp = (value) => Math.ceil(value / SFNT_TABLE_ALIGNMENT) * SFNT_TABLE_ALIGNMENT;
var searchParametersFor = (numTables) => {
  let entrySelector = 0;
  while (1 << entrySelector + 1 <= numTables) {
    entrySelector += 1;
  }
  const searchRange = (1 << entrySelector) * SFNT_DIRECTORY_ENTRY_SIZE;
  return {
    searchRange,
    entrySelector,
    rangeShift: numTables * SFNT_DIRECTORY_ENTRY_SIZE - searchRange
  };
};
var buildSfnt = (flavor, tables) => {
  const sorted = [...tables].sort((left, right) => left.tag < right.tag ? -1 : 1);
  const directorySize = sorted.length * SFNT_DIRECTORY_ENTRY_SIZE;
  const bodySize = sorted.reduce((total, table) => total + alignUp(table.data.byteLength), 0);
  const output = new Uint8Array(SFNT_HEADER_SIZE + directorySize + bodySize);
  const view = new DataView(output.buffer);
  const { searchRange, entrySelector, rangeShift } = searchParametersFor(sorted.length);
  view.setUint32(0, flavor);
  view.setUint16(4, sorted.length);
  view.setUint16(6, searchRange);
  view.setUint16(8, entrySelector);
  view.setUint16(10, rangeShift);
  let entry = SFNT_HEADER_SIZE;
  let dataOffset = SFNT_HEADER_SIZE + directorySize;
  for (const table of sorted) {
    output.set(encodeBinaryString(table.tag), entry);
    view.setUint32(entry + 4, table.checksum);
    view.setUint32(entry + 8, dataOffset);
    view.setUint32(entry + 12, table.data.byteLength);
    output.set(table.data, dataOffset);
    dataOffset += alignUp(table.data.byteLength);
    entry += SFNT_DIRECTORY_ENTRY_SIZE;
  }
  return output;
};
var decodeWoff = (bytes) => {
  if (bytes.byteLength < WOFF_HEADER.size) {
    return fail(`WOFF header needs ${WOFF_HEADER.size} bytes, buffer has ${bytes.byteLength}`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const signature = view.getUint32(WOFF_HEADER.signature);
  if (signature !== SFNT_VERSION.woff) {
    return fail(signature === SFNT_VERSION.woff2 ? "this is a WOFF2 container; decodeWoff only handles WOFF 1.0" : `not a WOFF container: signature 0x${signature.toString(16).padStart(8, "0")}`);
  }
  const flavor = view.getUint32(WOFF_HEADER.flavor);
  const numTables = view.getUint16(WOFF_HEADER.numTables);
  if (numTables === 0) {
    return fail("WOFF declares 0 tables");
  }
  const directorySize = numTables * WOFF_ENTRY.size;
  if (WOFF_HEADER.size + directorySize > bytes.byteLength) {
    return fail(`WOFF declares ${numTables} tables, whose directory does not fit in ${bytes.byteLength} bytes`);
  }
  const entries = [];
  let decodedLength = 0;
  for (let index = 0;index < numTables; index++) {
    const entry = WOFF_HEADER.size + index * WOFF_ENTRY.size;
    const tag = readTag(view, entry + WOFF_ENTRY.tag);
    const offset = view.getUint32(entry + WOFF_ENTRY.offset);
    const compLength = view.getUint32(entry + WOFF_ENTRY.compLength);
    const origLength = view.getUint32(entry + WOFF_ENTRY.origLength);
    const checksum = view.getUint32(entry + WOFF_ENTRY.origChecksum);
    if (offset + compLength > bytes.byteLength) {
      return fail(`WOFF table '${tag}' spans [${offset}, ${offset + compLength}) outside the ${bytes.byteLength}-byte container`);
    }
    if (origLength > MAX_TABLE_LENGTH) {
      return fail(`WOFF table '${tag}' claims ${origLength} bytes, above the decode ceiling`);
    }
    decodedLength += origLength;
    if (decodedLength > MAX_DECODED_FONT_LENGTH) {
      return fail(`WOFF directory claims ${decodedLength} decoded bytes in total, above the ${MAX_DECODED_FONT_LENGTH}-byte container ceiling`);
    }
    entries.push({ tag, offset, compLength, origLength, checksum });
  }
  const tables = [];
  for (const { tag, offset, compLength, origLength, checksum } of entries) {
    const stored = bytes.subarray(offset, offset + compLength);
    if (compLength === origLength) {
      tables.push({ tag, checksum, data: stored });
      continue;
    }
    const inflated = Result.try({
      try: () => inflateSync(stored, { maxOutputLength: origLength }),
      catch: (cause) => new WoffDecodeError({
        message: `WOFF table '${tag}' failed to inflate: ${cause instanceof Error ? cause.message : String(cause)}`
      })
    });
    if (inflated.isErr()) {
      return Result.err(inflated.error);
    }
    if (inflated.value.byteLength !== origLength) {
      return fail(`WOFF table '${tag}' inflated to ${inflated.value.byteLength} bytes, not the declared ${origLength}`);
    }
    tables.push({
      tag,
      checksum,
      data: new Uint8Array(inflated.value.buffer, inflated.value.byteOffset, inflated.value.byteLength)
    });
  }
  return Result.ok(buildSfnt(flavor, tables));
};
var toSfntBytes = (bytes) => {
  const version = readSfntVersion(bytes);
  if (version === undefined) {
    return fail(`buffer is ${bytes.byteLength} bytes, too short to identify`);
  }
  switch (version) {
    case SFNT_VERSION.woff:
      return decodeWoff(bytes);
    case SFNT_VERSION.woff2:
      return fail("WOFF2 is not supported: its glyf/loca transform has to be reversed, which is a separate decoder");
    case SFNT_VERSION.trueType:
    case SFNT_VERSION.trueMac:
    case SFNT_VERSION.openTypeCff:
    case SFNT_VERSION.collection:
      return Result.ok(bytes);
    default:
      return fail(`unrecognized font container 0x${version.toString(16).padStart(8, "0")}`);
  }
};
export {
  WoffDecodeError,
  decodeWoff,
  toSfntBytes
};
