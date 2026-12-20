// src/fonts/sfnt/tables.ts
import { Result, TaggedError } from "better-result";
import { decodeText } from "../../utils/textEncoding.js";
var SfntDirectoryErrorBase = TaggedError("SfntDirectoryError");
var SFNT_TABLE = {
  cff: "CFF ",
  cmap: "cmap",
  cvt: "cvt ",
  fpgm: "fpgm",
  fvar: "fvar",
  glyf: "glyf",
  gpos: "GPOS",
  gsub: "GSUB",
  head: "head",
  hhea: "hhea",
  hmtx: "hmtx",
  kerx: "kerx",
  loca: "loca",
  maxp: "maxp",
  morx: "morx",
  name: "name",
  os2: "OS/2",
  post: "post",
  prep: "prep",
  trak: "trak"
};
var SFNT_VERSION = {
  trueType: 65536,
  trueMac: 1953658213,
  openTypeCff: 1330926671,
  collection: 1953784678,
  woff: 2001684038,
  woff2: 2001684018
};
var SFNT_HEADER_SIZE = 12;
var SFNT_DIRECTORY_ENTRY_SIZE = 16;
var SFNT_TABLE_ALIGNMENT = 4;
var DIRECTORY_ENTRY = {
  tag: 0,
  checkSum: 4,
  offset: 8,
  length: 12
};
var TAG_LENGTH = 4;

class SfntDirectoryError extends SfntDirectoryErrorBase {
}
var fitsInView = (view, offset, length) => Number.isInteger(offset) && Number.isInteger(length) && offset >= 0 && length >= 0 && offset + length <= view.byteLength;
var readTag = (view, offset) => {
  if (!fitsInView(view, offset, TAG_LENGTH)) {
    return "";
  }
  return decodeText(new Uint8Array(view.buffer, view.byteOffset + offset, TAG_LENGTH), {
    encoding: "binary"
  });
};
var readSfntVersion = (bytes) => {
  if (bytes.byteLength < TAG_LENGTH) {
    return;
  }
  return new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0);
};
var readSfntDirectory = (bytes) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (!fitsInView(view, 0, SFNT_HEADER_SIZE)) {
    return Result.err(new SfntDirectoryError({
      message: `sfnt header needs ${SFNT_HEADER_SIZE} bytes, buffer has ${view.byteLength}`
    }));
  }
  const version = view.getUint32(0);
  const numTables = view.getUint16(4);
  const directorySize = numTables * SFNT_DIRECTORY_ENTRY_SIZE;
  if (!fitsInView(view, SFNT_HEADER_SIZE, directorySize)) {
    return Result.err(new SfntDirectoryError({
      message: `table directory declares ${numTables} tables, which does not fit in ${view.byteLength} bytes`
    }));
  }
  const tables = new Map;
  for (let index = 0;index < numTables; index++) {
    const entry = SFNT_HEADER_SIZE + index * SFNT_DIRECTORY_ENTRY_SIZE;
    const tag = readTag(view, entry + DIRECTORY_ENTRY.tag);
    const offset = view.getUint32(entry + DIRECTORY_ENTRY.offset);
    const length = view.getUint32(entry + DIRECTORY_ENTRY.length);
    if (!fitsInView(view, offset, length)) {
      return Result.err(new SfntDirectoryError({
        message: `table '${tag}' spans [${offset}, ${offset + length}) outside the ${view.byteLength}-byte font`
      }));
    }
    if (!tables.has(tag)) {
      tables.set(tag, { tag, offset, length });
    }
  }
  return Result.ok({ version, view, tables });
};
var isAatOnlyShapingFont = (bytes) => {
  const directory = readSfntDirectory(bytes);
  if (directory.isErr()) {
    return false;
  }
  const { tables } = directory.value;
  const hasAat = tables.has(SFNT_TABLE.morx) || tables.has(SFNT_TABLE.kerx) || tables.has(SFNT_TABLE.trak);
  const hasOpenTypeLayout = tables.has(SFNT_TABLE.gsub) || tables.has(SFNT_TABLE.gpos);
  return hasAat && !hasOpenTypeLayout;
};
var readLocaOffsets = ({
  view,
  loca,
  numGlyphs,
  longFormat
}) => {
  const entrySize = longFormat ? 4 : 2;
  const count = numGlyphs + 1;
  if (loca.length < count * entrySize || !fitsInView(view, loca.offset, count * entrySize)) {
    return;
  }
  const offsets = [];
  let previous = -1;
  for (let index = 0;index < count; index++) {
    const at = loca.offset + index * entrySize;
    const offset = longFormat ? view.getUint32(at) : view.getUint16(at) * 2;
    if (offset < previous) {
      return;
    }
    previous = offset;
    offsets.push(offset);
  }
  return offsets;
};
export {
  SFNT_DIRECTORY_ENTRY_SIZE,
  SFNT_HEADER_SIZE,
  SFNT_TABLE,
  SFNT_TABLE_ALIGNMENT,
  SFNT_VERSION,
  SfntDirectoryError,
  fitsInView,
  isAatOnlyShapingFont,
  readLocaOffsets,
  readSfntDirectory,
  readSfntVersion,
  readTag
};
