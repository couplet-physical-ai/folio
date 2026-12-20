// src/fonts/sfnt/parse.ts
import { Result, TaggedError } from "better-result";
import { decodeText } from "../../utils/textEncoding.js";
import {
  fitsInView,
  readLocaOffsets,
  readSfntDirectory,
  readSfntVersion,
  SFNT_TABLE,
  SFNT_VERSION
} from "./tables.js";
var SfntParseErrorBase = TaggedError("SfntParseError");

class SfntParseError extends SfntParseErrorBase {
}
var fail = (message) => Result.err(new SfntParseError({ message }));
var HEAD = {
  checkSumAdjustment: 8,
  magicNumber: 12,
  unitsPerEm: 18,
  xMin: 36,
  yMin: 38,
  xMax: 40,
  yMax: 42,
  indexToLocFormat: 50,
  size: 54
};
var HEAD_MAGIC = 1594834165;
var MIN_UNITS_PER_EM = 16;
var MAX_UNITS_PER_EM = 16384;
var HHEA = {
  ascender: 4,
  descender: 6,
  lineGap: 8,
  numberOfHMetrics: 34,
  size: 36
};
var MAXP = { numGlyphs: 4, size: 6 };
var OS2 = {
  version: 0,
  fsType: 8,
  sxHeight: 86,
  sCapHeight: 88,
  minimumVersionWithHeights: 2,
  sizeWithHeights: 96
};
var POST = { italicAngle: 4, size: 32 };
var FIXED_POINT_DIVISOR = 65536;
var HMTX_METRIC_SIZE = 4;
var GLYPH_HEADER = {
  numberOfContours: 0,
  xMin: 2,
  yMin: 4,
  xMax: 6,
  yMax: 8,
  size: 10
};
var CAP_HEIGHT_EM_RATIO = 0.7;
var X_HEIGHT_EM_RATIO = 0.5;
var CAP_HEIGHT_SAMPLE = 72;
var X_HEIGHT_SAMPLE = 120;
var NAME = {
  count: 2,
  stringOffset: 4,
  recordsStart: 6,
  recordSize: 12,
  size: 6
};
var NAME_RECORD = {
  platformId: 0,
  encodingId: 2,
  languageId: 4,
  nameId: 6,
  length: 8,
  offset: 10
};
var POSTSCRIPT_NAME_ID = 6;
var PLATFORM = { unicode: 0, macintosh: 1, windows: 3 };
var WINDOWS_ENCODING = { symbol: 0, bmp: 1, full: 10 };
var CMAP = { numTables: 2, recordsStart: 4, recordSize: 8 };
var CMAP_RECORD = { platformId: 0, encodingId: 2, offset: 4 };
var CMAP_FORMAT = {
  segmentMapping: 4,
  trimmedTable: 6,
  segmentedCoverage: 12
};
var FORMAT_4 = { segCountX2: 6, endCodes: 14, headerSize: 14 };
var FORMAT_6 = {
  firstCode: 6,
  entryCount: 8,
  glyphIds: 10,
  headerSize: 10
};
var FORMAT_12 = {
  numGroups: 12,
  groups: 16,
  headerSize: 16,
  groupSize: 12
};
var SYMBOL_CODEPOINT_BASE = 61440;
var MAX_CMAP_MAPPINGS = 1 << 18;
var MAX_UNICODE_CODE_POINT = 1114111;
var readUint16Array = (view, offset, count) => {
  const values = new Uint16Array(count);
  for (let index = 0;index < count; index++) {
    values[index] = view.getUint16(offset + index * 2);
  }
  return values;
};
var readInt16Array = (view, offset, count) => {
  const values = new Int16Array(count);
  for (let index = 0;index < count; index++) {
    values[index] = view.getInt16(offset + index * 2);
  }
  return values;
};
var buildFormat4Lookup = ({
  view,
  start,
  end
}) => {
  if (!fitsInView(view, start, FORMAT_4.headerSize) || start + FORMAT_4.headerSize > end) {
    return;
  }
  const segCountX2 = view.getUint16(start + FORMAT_4.segCountX2);
  const segCount = segCountX2 >> 1;
  if (segCount === 0) {
    return;
  }
  const endCodesBase = start + FORMAT_4.endCodes;
  const startCodesBase = endCodesBase + segCountX2 + 2;
  const idDeltasBase = startCodesBase + segCountX2;
  const idRangeOffsetsBase = idDeltasBase + segCountX2;
  const arraysSize = segCountX2 * 4 + 2;
  if (!fitsInView(view, endCodesBase, arraysSize) || endCodesBase + arraysSize > end) {
    return;
  }
  const endCodes = readUint16Array(view, endCodesBase, segCount);
  const startCodes = readUint16Array(view, startCodesBase, segCount);
  const idDeltas = readInt16Array(view, idDeltasBase, segCount);
  const idRangeOffsets = readUint16Array(view, idRangeOffsetsBase, segCount);
  return (codePoint) => {
    if (codePoint < 0 || codePoint > 65535) {
      return 0;
    }
    let low = 0;
    let high = segCount - 1;
    let segment = -1;
    while (low <= high) {
      const middle = low + high >> 1;
      if ((endCodes[middle] ?? 0) < codePoint) {
        low = middle + 1;
      } else {
        segment = middle;
        high = middle - 1;
      }
    }
    if (segment < 0) {
      return 0;
    }
    const segmentStart = startCodes[segment] ?? 0;
    if (segmentStart > codePoint) {
      return 0;
    }
    const delta = idDeltas[segment] ?? 0;
    const rangeOffset = idRangeOffsets[segment] ?? 0;
    if (rangeOffset === 0) {
      return codePoint + delta & 65535;
    }
    const address = idRangeOffsetsBase + segment * 2 + rangeOffset + (codePoint - segmentStart) * 2;
    if (!fitsInView(view, address, 2) || address + 2 > end) {
      return 0;
    }
    const glyphId = view.getUint16(address);
    return glyphId === 0 ? 0 : glyphId + delta & 65535;
  };
};
var buildFormat6Lookup = ({
  view,
  start,
  end
}) => {
  if (!fitsInView(view, start, FORMAT_6.headerSize) || start + FORMAT_6.headerSize > end) {
    return;
  }
  const firstCode = view.getUint16(start + FORMAT_6.firstCode);
  const entryCount = view.getUint16(start + FORMAT_6.entryCount);
  const glyphIdsBase = start + FORMAT_6.glyphIds;
  if (!fitsInView(view, glyphIdsBase, entryCount * 2) || glyphIdsBase + entryCount * 2 > end) {
    return;
  }
  const mappings = new Map;
  for (let index = 0;index < entryCount; index++) {
    const glyphId = view.getUint16(glyphIdsBase + index * 2);
    if (glyphId !== 0) {
      mappings.set(firstCode + index, glyphId);
    }
  }
  return (codePoint) => mappings.get(codePoint) ?? 0;
};
var buildFormat12Lookup = ({
  view,
  start,
  end
}) => {
  if (!fitsInView(view, start, FORMAT_12.headerSize) || start + FORMAT_12.headerSize > end) {
    return;
  }
  const numGroups = view.getUint32(start + FORMAT_12.numGroups);
  const groupsBase = start + FORMAT_12.groups;
  const groupsSize = numGroups * FORMAT_12.groupSize;
  if (!fitsInView(view, groupsBase, groupsSize) || groupsBase + groupsSize > end) {
    return;
  }
  const mappings = new Map;
  for (let index = 0;index < numGroups; index++) {
    const group = groupsBase + index * FORMAT_12.groupSize;
    const startCharCode = view.getUint32(group);
    const endCharCode = view.getUint32(group + 4);
    const startGlyphId = view.getUint32(group + 8);
    if (endCharCode < startCharCode || endCharCode > MAX_UNICODE_CODE_POINT) {
      return;
    }
    if (mappings.size + (endCharCode - startCharCode + 1) > MAX_CMAP_MAPPINGS) {
      return;
    }
    for (let codePoint = startCharCode;codePoint <= endCharCode; codePoint++) {
      const glyphId = startGlyphId + (codePoint - startCharCode);
      if (glyphId !== 0) {
        mappings.set(codePoint, glyphId);
      }
    }
  }
  return (codePoint) => mappings.get(codePoint) ?? 0;
};
var buildLookup = (subtable) => {
  switch (subtable.format) {
    case CMAP_FORMAT.segmentMapping:
      return buildFormat4Lookup(subtable);
    case CMAP_FORMAT.trimmedTable:
      return buildFormat6Lookup(subtable);
    case CMAP_FORMAT.segmentedCoverage:
      return buildFormat12Lookup(subtable);
    default:
      return;
  }
};
var CMAP_PREFERENCES = [
  {
    matches: (subtable) => subtable.platformId === PLATFORM.windows && subtable.encodingId === WINDOWS_ENCODING.full && subtable.format === CMAP_FORMAT.segmentedCoverage,
    symbol: false
  },
  {
    matches: (subtable) => subtable.platformId === PLATFORM.windows && subtable.encodingId === WINDOWS_ENCODING.bmp && subtable.format === CMAP_FORMAT.segmentMapping,
    symbol: false
  },
  {
    matches: (subtable) => subtable.platformId === PLATFORM.unicode && (subtable.format === CMAP_FORMAT.segmentedCoverage || subtable.format === CMAP_FORMAT.segmentMapping),
    symbol: false
  },
  {
    matches: (subtable) => subtable.platformId === PLATFORM.windows && subtable.encodingId === WINDOWS_ENCODING.symbol && subtable.format === CMAP_FORMAT.segmentMapping,
    symbol: true
  },
  {
    matches: (subtable) => subtable.platformId === PLATFORM.macintosh || subtable.platformId === PLATFORM.unicode,
    symbol: false
  }
];
var listCmapSubtables = (view, cmap) => {
  const end = cmap.offset + cmap.length;
  if (!fitsInView(view, cmap.offset, CMAP.recordsStart)) {
    return [];
  }
  const numTables = view.getUint16(cmap.offset + CMAP.numTables);
  const subtables = [];
  for (let index = 0;index < numTables; index++) {
    const record = cmap.offset + CMAP.recordsStart + index * CMAP.recordSize;
    if (record + CMAP.recordSize > end || !fitsInView(view, record, CMAP.recordSize)) {
      break;
    }
    const start = cmap.offset + view.getUint32(record + CMAP_RECORD.offset);
    if (!fitsInView(view, start, 2) || start + 2 > end) {
      continue;
    }
    subtables.push({
      platformId: view.getUint16(record + CMAP_RECORD.platformId),
      encodingId: view.getUint16(record + CMAP_RECORD.encodingId),
      format: view.getUint16(start),
      start,
      end,
      view
    });
  }
  return subtables;
};
var buildCmapLookup = (view, cmap) => {
  const subtables = listCmapSubtables(view, cmap);
  for (const preference of CMAP_PREFERENCES) {
    for (const subtable of subtables) {
      if (!preference.matches(subtable)) {
        continue;
      }
      const lookup = buildLookup(subtable);
      if (!lookup) {
        continue;
      }
      if (!preference.symbol) {
        return Result.ok(lookup);
      }
      return Result.ok((codePoint) => {
        const glyphId = lookup(codePoint);
        return glyphId === 0 ? lookup(SYMBOL_CODEPOINT_BASE | codePoint) : glyphId;
      });
    }
  }
  const formats = subtables.map((subtable) => subtable.format).join(", ");
  return fail(`cmap has no subtable this reader can use (found ${subtables.length} subtable(s), format(s): ${formats || "none"})`);
};
var MAX_POSTSCRIPT_NAME_LENGTH = 63;
var POSTSCRIPT_NAME_DELIMITERS = new Set("()<>[]{}/% ");
var sanitizePostScriptName = (raw) => {
  let name = "";
  for (const character of raw) {
    const code = character.codePointAt(0) ?? 0;
    if (code > 32 && code < 127 && !POSTSCRIPT_NAME_DELIMITERS.has(character)) {
      name += character;
    }
  }
  return name.slice(0, MAX_POSTSCRIPT_NAME_LENGTH);
};
var decodeUtf16Be = (view, offset, length) => {
  return decodeText(new Uint8Array(view.buffer, view.byteOffset + offset, length - length % 2), {
    encoding: "utf-16be",
    ignoreBOM: true
  });
};
var decodeMacRomanAscii = (view, offset, length) => {
  const bytes = new Uint8Array(view.buffer, view.byteOffset + offset, length);
  return decodeText(bytes.filter((byte) => byte < 128), { encoding: "binary" });
};
var readPostScriptName = (view, name) => {
  const end = name.offset + name.length;
  if (!fitsInView(view, name.offset, NAME.size)) {
    return "";
  }
  const count = view.getUint16(name.offset + NAME.count);
  const stringsBase = name.offset + view.getUint16(name.offset + NAME.stringOffset);
  let windows = "";
  let macintosh = "";
  for (let index = 0;index < count; index++) {
    const record = name.offset + NAME.recordsStart + index * NAME.recordSize;
    if (record + NAME.recordSize > end || !fitsInView(view, record, NAME.recordSize)) {
      break;
    }
    if (view.getUint16(record + NAME_RECORD.nameId) !== POSTSCRIPT_NAME_ID) {
      continue;
    }
    const platformId = view.getUint16(record + NAME_RECORD.platformId);
    const length = view.getUint16(record + NAME_RECORD.length);
    const offset = stringsBase + view.getUint16(record + NAME_RECORD.offset);
    if (!fitsInView(view, offset, length) || offset + length > end) {
      continue;
    }
    if (platformId === PLATFORM.windows && windows === "") {
      windows = decodeUtf16Be(view, offset, length);
    } else if (platformId === PLATFORM.macintosh && macintosh === "") {
      macintosh = decodeMacRomanAscii(view, offset, length);
    }
  }
  return sanitizePostScriptName(windows) || sanitizePostScriptName(macintosh);
};
var syntheticPostScriptName = (checkSumAdjustment) => `SfntFont-${checkSumAdjustment.toString(16).toUpperCase().padStart(8, "0")}`;
var buildGlyphBoundsReader = ({
  directory,
  numGlyphs,
  longLoca
}) => {
  const loca = directory.tables.get(SFNT_TABLE.loca);
  const glyf = directory.tables.get(SFNT_TABLE.glyf);
  const offsets = loca && glyf ? readLocaOffsets({
    view: directory.view,
    loca,
    numGlyphs,
    longFormat: longLoca
  }) : undefined;
  if (!glyf || !offsets) {
    return () => null;
  }
  const { view } = directory;
  return (glyphId) => {
    if (!Number.isInteger(glyphId) || glyphId < 0 || glyphId >= numGlyphs) {
      return null;
    }
    const start = offsets[glyphId];
    const end = offsets[glyphId + 1];
    if (start === undefined || end === undefined || end - start < GLYPH_HEADER.size) {
      return null;
    }
    const at = glyf.offset + start;
    if (!fitsInView(view, at, GLYPH_HEADER.size) || start + GLYPH_HEADER.size > glyf.length) {
      return null;
    }
    return {
      xMin: view.getInt16(at + GLYPH_HEADER.xMin),
      yMin: view.getInt16(at + GLYPH_HEADER.yMin),
      xMax: view.getInt16(at + GLYPH_HEADER.xMax),
      yMax: view.getInt16(at + GLYPH_HEADER.yMax)
    };
  };
};
var requireTable = (directory, tag, size) => {
  const record = directory.tables.get(tag);
  if (!record) {
    return fail(`font has no '${tag}' table`);
  }
  if (record.length < size || !fitsInView(directory.view, record.offset, size)) {
    return fail(`'${tag}' table is ${record.length} bytes, needs at least ${size}`);
  }
  return Result.ok(record);
};
var rejectContainer = (version) => {
  switch (version) {
    case SFNT_VERSION.collection:
      return fail("font collections ('ttcf') are not supported; extract a single face first");
    case SFNT_VERSION.woff:
      return fail("this is a WOFF container; decode it with decodeWoff before parsing");
    case SFNT_VERSION.woff2:
      return fail("this is a WOFF2 container; it must be decoded before parsing");
    case SFNT_VERSION.trueType:
    case SFNT_VERSION.trueMac:
    case SFNT_VERSION.openTypeCff:
      return Result.ok();
    default:
      return fail(`unrecognized sfnt version 0x${(version >>> 0).toString(16).padStart(8, "0")}`);
  }
};
var parseSfnt = (bytes) => {
  const version = readSfntVersion(bytes);
  if (version === undefined) {
    return fail(`buffer is ${bytes.byteLength} bytes, too short to be a font`);
  }
  const container = rejectContainer(version);
  if (container.isErr()) {
    return Result.err(container.error);
  }
  const directoryResult = readSfntDirectory(bytes).mapError((error) => new SfntParseError({ message: error.message }));
  if (directoryResult.isErr()) {
    return Result.err(directoryResult.error);
  }
  const directory = directoryResult.value;
  const { view } = directory;
  const headResult = requireTable(directory, SFNT_TABLE.head, HEAD.size);
  if (headResult.isErr()) {
    return Result.err(headResult.error);
  }
  const head = headResult.value;
  if (view.getUint32(head.offset + HEAD.magicNumber) !== HEAD_MAGIC) {
    return fail("'head' table has the wrong magic number");
  }
  const unitsPerEm = view.getUint16(head.offset + HEAD.unitsPerEm);
  if (unitsPerEm < MIN_UNITS_PER_EM || unitsPerEm > MAX_UNITS_PER_EM) {
    return fail(`head.unitsPerEm is ${unitsPerEm}, outside the permitted 16..16384`);
  }
  const hheaResult = requireTable(directory, SFNT_TABLE.hhea, HHEA.size);
  if (hheaResult.isErr()) {
    return Result.err(hheaResult.error);
  }
  const hhea = hheaResult.value;
  const maxpResult = requireTable(directory, SFNT_TABLE.maxp, MAXP.size);
  if (maxpResult.isErr()) {
    return Result.err(maxpResult.error);
  }
  const numGlyphs = view.getUint16(maxpResult.value.offset + MAXP.numGlyphs);
  if (numGlyphs === 0) {
    return fail("maxp.numGlyphs is 0");
  }
  const numberOfHMetrics = view.getUint16(hhea.offset + HHEA.numberOfHMetrics);
  if (numberOfHMetrics === 0 || numberOfHMetrics > numGlyphs) {
    return fail(`hhea.numberOfHMetrics is ${numberOfHMetrics}, which is not in 1..${numGlyphs} (maxp.numGlyphs)`);
  }
  const hmtxResult = requireTable(directory, SFNT_TABLE.hmtx, numberOfHMetrics * HMTX_METRIC_SIZE);
  if (hmtxResult.isErr()) {
    return Result.err(hmtxResult.error);
  }
  const hmtx = hmtxResult.value;
  const cmap = directory.tables.get(SFNT_TABLE.cmap);
  const unmappedLookup = () => 0;
  const lookupResult = cmap ? buildCmapLookup(view, cmap) : Result.ok(unmappedLookup);
  if (lookupResult.isErr()) {
    return Result.err(lookupResult.error);
  }
  const lookup = lookupResult.value;
  const glyphIdFor = (codePoint) => {
    if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > MAX_UNICODE_CODE_POINT) {
      return 0;
    }
    const glyphId = lookup(codePoint);
    return glyphId < numGlyphs ? glyphId : 0;
  };
  const advanceWidthFor = (glyphId) => {
    if (!Number.isInteger(glyphId) || glyphId < 0) {
      return 0;
    }
    const index = Math.min(glyphId, numberOfHMetrics - 1);
    return view.getUint16(hmtx.offset + index * HMTX_METRIC_SIZE);
  };
  const longLoca = view.getInt16(head.offset + HEAD.indexToLocFormat) === 1;
  const glyphBoundsFor = buildGlyphBoundsReader({
    directory,
    numGlyphs,
    longLoca
  });
  const os2 = directory.tables.get(SFNT_TABLE.os2);
  const os2HasHeights = os2 !== undefined && os2.length >= OS2.sizeWithHeights && fitsInView(view, os2.offset, OS2.sizeWithHeights) && view.getUint16(os2.offset + OS2.version) >= OS2.minimumVersionWithHeights;
  const capHeight = os2HasHeights ? view.getInt16(os2.offset + OS2.sCapHeight) : glyphBoundsFor(glyphIdFor(CAP_HEIGHT_SAMPLE))?.yMax ?? Math.round(unitsPerEm * CAP_HEIGHT_EM_RATIO);
  const xHeight = os2HasHeights ? view.getInt16(os2.offset + OS2.sxHeight) : glyphBoundsFor(glyphIdFor(X_HEIGHT_SAMPLE))?.yMax ?? Math.round(unitsPerEm * X_HEIGHT_EM_RATIO);
  const fsType = os2 !== undefined && os2.length >= OS2.fsType + 2 && fitsInView(view, os2.offset, OS2.fsType + 2) ? view.getUint16(os2.offset + OS2.fsType) : 0;
  const post = directory.tables.get(SFNT_TABLE.post);
  const italicAngle = post !== undefined && post.length >= POST.size && fitsInView(view, post.offset, POST.size) ? view.getInt32(post.offset + POST.italicAngle) / FIXED_POINT_DIVISOR : 0;
  const name = directory.tables.get(SFNT_TABLE.name);
  const postScriptName = (name ? readPostScriptName(view, name) : "") || syntheticPostScriptName(view.getUint32(head.offset + HEAD.checkSumAdjustment));
  return Result.ok({
    unitsPerEm,
    ascender: view.getInt16(hhea.offset + HHEA.ascender),
    descender: view.getInt16(hhea.offset + HHEA.descender),
    lineGap: view.getInt16(hhea.offset + HHEA.lineGap),
    capHeight,
    xHeight,
    italicAngle,
    bbox: [
      view.getInt16(head.offset + HEAD.xMin),
      view.getInt16(head.offset + HEAD.yMin),
      view.getInt16(head.offset + HEAD.xMax),
      view.getInt16(head.offset + HEAD.yMax)
    ],
    postScriptName,
    isCff: directory.tables.has(SFNT_TABLE.cff),
    numGlyphs,
    fsType,
    bytes,
    glyphIdFor,
    advanceWidthFor,
    glyphBoundsFor
  });
};
export {
  SfntParseError,
  parseSfnt
};
