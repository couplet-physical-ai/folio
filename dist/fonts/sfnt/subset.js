// src/fonts/sfnt/subset.ts
import {
  panic,
  Result,
  TaggedError
} from "better-result";
import { encodeBinaryString } from "../../utils/textEncoding.js";
import {
  fitsInView,
  readLocaOffsets,
  readSfntDirectory,
  SFNT_DIRECTORY_ENTRY_SIZE,
  SFNT_HEADER_SIZE,
  SFNT_TABLE,
  SFNT_TABLE_ALIGNMENT,
  SFNT_VERSION
} from "./tables.js";
var SubsetErrorBase = TaggedError("SubsetError");

class SubsetError extends SubsetErrorBase {
}
var fail = (message) => Result.err(new SubsetError({ message }));
var NOTDEF_GLYPH_ID = 0;
var HEAD = { checkSumAdjustment: 8, indexToLocFormat: 50, size: 54 };
var HHEA = { numberOfHMetrics: 34, size: 36 };
var MAXP = { numGlyphs: 4, size: 6 };
var HMTX_METRIC_SIZE = 4;
var GLYPH_HEADER_SIZE = 10;
var COMPOSITE_CONTOUR_COUNT = -1;
var COMPONENT_FLAG = {
  arg1And2AreWords: 1,
  weHaveAScale: 8,
  moreComponents: 32,
  weHaveAnXAndYScale: 64,
  weHaveATwoByTwo: 128
};
var MAX_SHORT_LOCA_GLYF_LENGTH = 131070;
var CHECKSUM_ADJUSTMENT_MAGIC = 2981146554;
var UINT32_MODULUS = 4294967296;
var VERBATIM_TABLES = [
  SFNT_TABLE.cvt,
  SFNT_TABLE.fpgm,
  SFNT_TABLE.prep
];
var alignUp = (value) => Math.ceil(value / SFNT_TABLE_ALIGNMENT) * SFNT_TABLE_ALIGNMENT;
var readCompositeComponents = (view, start, end) => {
  const glyphIndexOffsets = [];
  const glyphIds = [];
  let at = start + GLYPH_HEADER_SIZE;
  for (;; ) {
    if (at + 4 > end || !fitsInView(view, at, 4)) {
      return;
    }
    const flags = view.getUint16(at);
    glyphIndexOffsets.push(at + 2);
    glyphIds.push(view.getUint16(at + 2));
    at += 4;
    at += (flags & COMPONENT_FLAG.arg1And2AreWords) === 0 ? 2 : 4;
    if ((flags & COMPONENT_FLAG.weHaveAScale) !== 0) {
      at += 2;
    } else if ((flags & COMPONENT_FLAG.weHaveAnXAndYScale) !== 0) {
      at += 4;
    } else if ((flags & COMPONENT_FLAG.weHaveATwoByTwo) !== 0) {
      at += 8;
    }
    if (at > end) {
      return;
    }
    if ((flags & COMPONENT_FLAG.moreComponents) === 0) {
      return { glyphIndexOffsets, glyphIds };
    }
  }
};
var glyphRange = ({ glyf, offsets }, glyphId) => {
  const start = offsets[glyphId];
  const end = offsets[glyphId + 1];
  if (start === undefined || end === undefined || end <= start || end > glyf.length) {
    return;
  }
  return { start: glyf.offset + start, end: glyf.offset + end };
};
var closeOverComponents = (source, requested) => {
  const selected = new Set([NOTDEF_GLYPH_ID]);
  const queue = [NOTDEF_GLYPH_ID];
  for (const glyphId of [...requested].sort((left, right) => left - right)) {
    if (!Number.isInteger(glyphId) || glyphId < 0 || glyphId >= source.numGlyphs) {
      return fail(`glyph id ${glyphId} is outside 0..${source.numGlyphs - 1}`);
    }
    if (!selected.has(glyphId)) {
      selected.add(glyphId);
      queue.push(glyphId);
    }
  }
  for (let glyphId = queue.pop();glyphId !== undefined; glyphId = queue.pop()) {
    const range = glyphRange(source, glyphId);
    if (!range) {
      continue;
    }
    if (range.end - range.start < GLYPH_HEADER_SIZE || !fitsInView(source.view, range.start, GLYPH_HEADER_SIZE)) {
      return fail(`glyph ${glyphId} is shorter than its ${GLYPH_HEADER_SIZE}-byte header`);
    }
    if (source.view.getInt16(range.start) > COMPOSITE_CONTOUR_COUNT) {
      continue;
    }
    const components = readCompositeComponents(source.view, range.start, range.end);
    if (!components) {
      return fail(`composite glyph ${glyphId} has a truncated component record`);
    }
    for (const component of components.glyphIds) {
      if (component >= source.numGlyphs) {
        return fail(`composite glyph ${glyphId} references glyph ${component}, which does not exist`);
      }
      if (!selected.has(component)) {
        selected.add(component);
        queue.push(component);
      }
    }
  }
  return Result.ok([...selected].sort((left, right) => left - right));
};
var buildGlyf = (source, glyphIds, glyphIdMap) => {
  const parts = [];
  const locaOffsets = [];
  let total = 0;
  for (const glyphId of glyphIds) {
    locaOffsets.push(total);
    const range = glyphRange(source, glyphId);
    if (!range) {
      continue;
    }
    const length = range.end - range.start;
    const data = new Uint8Array(alignUp(length));
    data.set(new Uint8Array(source.view.buffer, source.view.byteOffset + range.start, length));
    if (source.view.getInt16(range.start) <= COMPOSITE_CONTOUR_COUNT) {
      const components = readCompositeComponents(source.view, range.start, range.end);
      if (!components) {
        return fail(`composite glyph ${glyphId} has a truncated component record`);
      }
      const copied = new DataView(data.buffer);
      for (const offset of components.glyphIndexOffsets) {
        const oldComponent = source.view.getUint16(offset);
        const newComponent = glyphIdMap.get(oldComponent);
        if (newComponent === undefined) {
          panic(`component glyph ${oldComponent} escaped the subset closure`);
        }
        copied.setUint16(offset - range.start, newComponent);
      }
    }
    parts.push(data);
    total += data.byteLength;
  }
  locaOffsets.push(total);
  const glyf = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    glyf.set(part, at);
    at += part.byteLength;
  }
  return Result.ok({ glyf, locaOffsets });
};
var buildLoca = (offsets, longFormat) => {
  const entrySize = longFormat ? 4 : 2;
  const loca = new Uint8Array(offsets.length * entrySize);
  const view = new DataView(loca.buffer);
  for (const [index, offset] of offsets.entries()) {
    if (longFormat) {
      view.setUint32(index * entrySize, offset);
    } else {
      view.setUint16(index * entrySize, offset / 2);
    }
  }
  return loca;
};
var sourceLeftSideBearing = ({ view, hmtx, numberOfHMetrics }, glyphId) => {
  const at = glyphId < numberOfHMetrics ? hmtx.offset + glyphId * HMTX_METRIC_SIZE + 2 : hmtx.offset + numberOfHMetrics * HMTX_METRIC_SIZE + (glyphId - numberOfHMetrics) * 2;
  if (at + 2 > hmtx.offset + hmtx.length || !fitsInView(view, at, 2)) {
    return 0;
  }
  return view.getInt16(at);
};
var checksumOf = (bytes) => {
  let sum = 0;
  for (let at = 0;at < bytes.byteLength; at += 4) {
    const word = (bytes[at] ?? 0) << 24 | (bytes[at + 1] ?? 0) << 16 | (bytes[at + 2] ?? 0) << 8 | (bytes[at + 3] ?? 0);
    sum = (sum + (word >>> 0)) % UINT32_MODULUS;
  }
  return sum >>> 0;
};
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
var assembleSfnt = (tables) => {
  const sorted = [...tables].sort((left, right) => left.tag < right.tag ? -1 : 1);
  const directorySize = sorted.length * SFNT_DIRECTORY_ENTRY_SIZE;
  const bodySize = sorted.reduce((total, table) => total + alignUp(table.data.byteLength), 0);
  const output = new Uint8Array(SFNT_HEADER_SIZE + directorySize + bodySize);
  const view = new DataView(output.buffer);
  const { searchRange, entrySelector, rangeShift } = searchParametersFor(sorted.length);
  view.setUint32(0, SFNT_VERSION.trueType);
  view.setUint16(4, sorted.length);
  view.setUint16(6, searchRange);
  view.setUint16(8, entrySelector);
  view.setUint16(10, rangeShift);
  let entry = SFNT_HEADER_SIZE;
  let dataOffset = SFNT_HEADER_SIZE + directorySize;
  let headOffset = -1;
  for (const table of sorted) {
    output.set(encodeBinaryString(table.tag), entry);
    view.setUint32(entry + 4, checksumOf(table.data));
    view.setUint32(entry + 8, dataOffset);
    view.setUint32(entry + 12, table.data.byteLength);
    output.set(table.data, dataOffset);
    if (table.tag === SFNT_TABLE.head) {
      headOffset = dataOffset;
    }
    dataOffset += alignUp(table.data.byteLength);
    entry += SFNT_DIRECTORY_ENTRY_SIZE;
  }
  if (headOffset >= 0) {
    view.setUint32(headOffset + HEAD.checkSumAdjustment, CHECKSUM_ADJUSTMENT_MAGIC - checksumOf(output) >>> 0);
  }
  return output;
};
var copyTable = (directory, record) => new Uint8Array(directory.view.buffer.slice(directory.view.byteOffset + record.offset, directory.view.byteOffset + record.offset + record.length));
var requireTable = (directory, tag, size) => {
  const record = directory.tables.get(tag);
  if (!record) {
    return fail(`font has no '${tag}' table, which a TrueType subset needs`);
  }
  if (record.length < size || !fitsInView(directory.view, record.offset, size)) {
    return fail(`'${tag}' table is ${record.length} bytes, needs at least ${size}`);
  }
  return Result.ok(record);
};
var subsetTrueType = (font, glyphIds) => {
  if (font.isCff) {
    return fail("cannot subset a CFF font: its outlines are charstrings, not glyf data; embed the font whole instead");
  }
  const directoryResult = readSfntDirectory(font.bytes).mapError((error) => new SubsetError({ message: error.message }));
  if (directoryResult.isErr()) {
    return Result.err(directoryResult.error);
  }
  const directory = directoryResult.value;
  const { view } = directory;
  const headResult = requireTable(directory, SFNT_TABLE.head, HEAD.size);
  if (headResult.isErr()) {
    return Result.err(headResult.error);
  }
  const hheaResult = requireTable(directory, SFNT_TABLE.hhea, HHEA.size);
  if (hheaResult.isErr()) {
    return Result.err(hheaResult.error);
  }
  const maxpResult = requireTable(directory, SFNT_TABLE.maxp, MAXP.size);
  if (maxpResult.isErr()) {
    return Result.err(maxpResult.error);
  }
  const hmtxResult = requireTable(directory, SFNT_TABLE.hmtx, HMTX_METRIC_SIZE);
  if (hmtxResult.isErr()) {
    return Result.err(hmtxResult.error);
  }
  const glyfResult = requireTable(directory, SFNT_TABLE.glyf, 0);
  if (glyfResult.isErr()) {
    return Result.err(glyfResult.error);
  }
  const locaResult = requireTable(directory, SFNT_TABLE.loca, 0);
  if (locaResult.isErr()) {
    return Result.err(locaResult.error);
  }
  const head = headResult.value;
  const offsets = readLocaOffsets({
    view,
    loca: locaResult.value,
    numGlyphs: font.numGlyphs,
    longFormat: view.getInt16(head.offset + HEAD.indexToLocFormat) === 1
  });
  if (!offsets) {
    return fail("'loca' is truncated or its offsets are not monotonic");
  }
  const source = {
    view,
    glyf: glyfResult.value,
    offsets,
    numGlyphs: font.numGlyphs
  };
  const selectedResult = closeOverComponents(source, glyphIds);
  if (selectedResult.isErr()) {
    return Result.err(selectedResult.error);
  }
  const selected = selectedResult.value;
  const glyphIdMap = new Map;
  for (const [newId, oldId] of selected.entries()) {
    glyphIdMap.set(oldId, newId);
  }
  const glyfResultBuilt = buildGlyf(source, selected, glyphIdMap);
  if (glyfResultBuilt.isErr()) {
    return Result.err(glyfResultBuilt.error);
  }
  const { glyf, locaOffsets } = glyfResultBuilt.value;
  const longLoca = glyf.byteLength > MAX_SHORT_LOCA_GLYF_LENGTH;
  const loca = buildLoca(locaOffsets, longLoca);
  const newHead = copyTable(directory, head);
  const headView = new DataView(newHead.buffer);
  headView.setInt16(HEAD.indexToLocFormat, longLoca ? 1 : 0);
  headView.setUint32(HEAD.checkSumAdjustment, 0);
  const newHhea = copyTable(directory, hheaResult.value);
  new DataView(newHhea.buffer).setUint16(HHEA.numberOfHMetrics, selected.length);
  const newMaxp = copyTable(directory, maxpResult.value);
  new DataView(newMaxp.buffer).setUint16(MAXP.numGlyphs, selected.length);
  const sourceMetrics = {
    view,
    hmtx: hmtxResult.value,
    numberOfHMetrics: view.getUint16(hheaResult.value.offset + HHEA.numberOfHMetrics)
  };
  const newHmtx = new Uint8Array(selected.length * HMTX_METRIC_SIZE);
  const hmtxView = new DataView(newHmtx.buffer);
  for (const [newId, oldId] of selected.entries()) {
    hmtxView.setUint16(newId * HMTX_METRIC_SIZE, font.advanceWidthFor(oldId));
    hmtxView.setInt16(newId * HMTX_METRIC_SIZE + 2, sourceLeftSideBearing(sourceMetrics, oldId));
  }
  const tables = [
    { tag: SFNT_TABLE.head, data: newHead },
    { tag: SFNT_TABLE.hhea, data: newHhea },
    { tag: SFNT_TABLE.maxp, data: newMaxp },
    { tag: SFNT_TABLE.hmtx, data: newHmtx },
    { tag: SFNT_TABLE.loca, data: loca },
    { tag: SFNT_TABLE.glyf, data: glyf }
  ];
  for (const tag of VERBATIM_TABLES) {
    const record = directory.tables.get(tag);
    if (record) {
      tables.push({ tag, data: copyTable(directory, record) });
    }
  }
  return Result.ok({ bytes: assembleSfnt(tables), glyphIdMap });
};
export {
  SubsetError,
  subsetTrueType
};
