// src/pdf/tiff.ts
import { Result, TaggedError } from "better-result";
import { deflateForPdf } from "./objects.js";
var TiffErrorBase = TaggedError("TiffError");

class TiffError extends TiffErrorBase {
}
var fail = (message) => Result.err(new TiffError({ message }));
var HEADER_BYTES = 8;
var IFD_ENTRY_BYTES = 12;
var NEXT_IFD_OFFSET_BYTES = 4;
var CLASSIC_TIFF_VERSION = 42;
var BIGTIFF_VERSION = 43;
var MAX_IFD_ENTRIES = 512;
var MAX_STRIP_COUNT = 65536;
var INLINE_VALUE_MAX_BYTES = 4;
var BYTE_ORDER_LE = 73;
var BYTE_ORDER_BE = 77;
var TIFF_TYPE = {
  short: 3,
  long: 4
};
var TIFF_TAG = {
  newSubfileType: 254,
  subfileType: 255,
  imageWidth: 256,
  imageLength: 257,
  bitsPerSample: 258,
  compression: 259,
  photometricInterpretation: 262,
  fillOrder: 266,
  stripOffsets: 273,
  orientation: 274,
  samplesPerPixel: 277,
  rowsPerStrip: 278,
  stripByteCounts: 279,
  planarConfiguration: 284,
  predictor: 317,
  colorMap: 320,
  tileWidth: 322,
  tileLength: 323,
  tileOffsets: 324,
  tileByteCounts: 325,
  subIfds: 330,
  extraSamples: 338,
  sampleFormat: 339,
  indexed: 346,
  jpegTables: 347,
  jpegProc: 512
};
var UNSUPPORTED_TAGS = new Map([
  [TIFF_TAG.colorMap, "TIFF palette ColorMap is not supported"],
  [TIFF_TAG.tileWidth, "tiled TIFF is not supported"],
  [TIFF_TAG.tileLength, "tiled TIFF is not supported"],
  [TIFF_TAG.tileOffsets, "tiled TIFF is not supported"],
  [TIFF_TAG.tileByteCounts, "tiled TIFF is not supported"],
  [TIFF_TAG.subIfds, "TIFF SubIFDs are not supported"],
  [TIFF_TAG.indexed, "indexed TIFF is not supported"],
  [TIFF_TAG.jpegTables, "JPEG-compressed TIFF is not supported"],
  [TIFF_TAG.jpegProc, "JPEG-compressed TIFF is not supported"]
]);
var COMPRESSION_NONE = 1;
var PHOTOMETRIC_RGB = 2;
var ORIENTATION_TOP_LEFT = 1;
var PLANAR_CHUNKY = 1;
var PREDICTOR_NONE = 1;
var FILL_ORDER_MSB = 1;
var EXTRA_SAMPLE_UNASSOCIATED_ALPHA = 2;
var SAMPLE_FORMAT_UNSIGNED_INT = 1;
var SUBFILE_TYPE_FULL_RESOLUTION = 1;
var EIGHT_BIT = 8;
var byteSizeOfShortOrLong = (type) => {
  if (type === TIFF_TYPE.short) {
    return 2;
  }
  if (type === TIFF_TYPE.long) {
    return 4;
  }
  return;
};
var locateShortOrLongValues = ({
  entry,
  view,
  littleEndian,
  byteLength,
  allowLong
}) => {
  const itemSize = byteSizeOfShortOrLong(entry.type);
  if (itemSize === undefined || !allowLong && itemSize === 4) {
    return fail(`TIFF tag ${String(entry.tag)} has unsupported field type ${String(entry.type)}`);
  }
  const totalBytes = entry.count * itemSize;
  if (!Number.isSafeInteger(totalBytes) || totalBytes <= 0) {
    return fail(`TIFF tag ${String(entry.tag)} has invalid count ${String(entry.count)}`);
  }
  if (totalBytes <= INLINE_VALUE_MAX_BYTES) {
    return Result.ok({ dataOffset: entry.valueOrOffsetPos, itemSize });
  }
  const valueOffset = view.getUint32(entry.valueOrOffsetPos, littleEndian);
  if (valueOffset < HEADER_BYTES || valueOffset + totalBytes > byteLength) {
    return fail(`TIFF tag ${String(entry.tag)} value offset ${String(valueOffset)} is out of bounds`);
  }
  return Result.ok({ dataOffset: valueOffset, itemSize });
};
var readLocatorValue = ({
  view,
  locator,
  index,
  littleEndian
}) => {
  const offset = locator.dataOffset + index * locator.itemSize;
  return locator.itemSize === 2 ? view.getUint16(offset, littleEndian) : view.getUint32(offset, littleEndian);
};
var readScalarTag = (options) => {
  if (options.entry.count !== 1) {
    return fail(`TIFF tag ${String(options.entry.tag)} must have count 1, got ${String(options.entry.count)}`);
  }
  const located = locateShortOrLongValues(options);
  if (located.isErr()) {
    return Result.err(located.error);
  }
  return Result.ok(readLocatorValue({
    view: options.view,
    locator: located.value,
    index: 0,
    littleEndian: options.littleEndian
  }));
};
var parseTiffLayout = (bytes, { budget, maxPixels }) => {
  if (bytes.length < HEADER_BYTES) {
    return fail("TIFF is shorter than its header");
  }
  const b0 = bytes[0];
  const b1 = bytes[1];
  let littleEndian;
  if (b0 === BYTE_ORDER_LE && b1 === BYTE_ORDER_LE) {
    littleEndian = true;
  } else if (b0 === BYTE_ORDER_BE && b1 === BYTE_ORDER_BE) {
    littleEndian = false;
  } else {
    return fail("not a TIFF: invalid byte order marker");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint16(2, littleEndian);
  if (version === BIGTIFF_VERSION) {
    return fail("BigTIFF is not supported");
  }
  if (version !== CLASSIC_TIFF_VERSION) {
    return fail(`unsupported TIFF version ${String(version)}`);
  }
  const ifdOffset = view.getUint32(4, littleEndian);
  if (ifdOffset < HEADER_BYTES || ifdOffset + 2 > bytes.length) {
    return fail("TIFF IFD offset is out of bounds");
  }
  const entryCount = view.getUint16(ifdOffset, littleEndian);
  if (entryCount === 0) {
    return fail("TIFF IFD has no entries");
  }
  if (entryCount > MAX_IFD_ENTRIES) {
    return fail(`TIFF IFD has ${String(entryCount)} entries, above the ${String(MAX_IFD_ENTRIES)} allowed`);
  }
  const entriesStart = ifdOffset + 2;
  const nextIfdPos = entriesStart + entryCount * IFD_ENTRY_BYTES;
  if (nextIfdPos + NEXT_IFD_OFFSET_BYTES > bytes.length) {
    return fail("TIFF IFD is truncated");
  }
  const nextIfdOffset = view.getUint32(nextIfdPos, littleEndian);
  if (nextIfdOffset !== 0) {
    return fail("multi-image TIFF is not supported");
  }
  const entries = new Map;
  for (let index = 0;index < entryCount; index += 1) {
    const entryPos = entriesStart + index * IFD_ENTRY_BYTES;
    const tag = view.getUint16(entryPos, littleEndian);
    if (entries.has(tag)) {
      return fail(`duplicate TIFF tag ${String(tag)}`);
    }
    const unsupportedReason = UNSUPPORTED_TAGS.get(tag);
    if (unsupportedReason !== undefined) {
      return fail(unsupportedReason);
    }
    entries.set(tag, {
      tag,
      type: view.getUint16(entryPos + 2, littleEndian),
      count: view.getUint32(entryPos + 4, littleEndian),
      valueOrOffsetPos: entryPos + 8
    });
  }
  const scalar = (entry, allowLong) => readScalarTag({
    entry,
    view,
    littleEndian,
    byteLength: bytes.length,
    allowLong
  });
  const widthEntry = entries.get(TIFF_TAG.imageWidth);
  const heightEntry = entries.get(TIFF_TAG.imageLength);
  if (widthEntry === undefined || heightEntry === undefined) {
    return fail("TIFF is missing ImageWidth or ImageLength");
  }
  const widthResult = scalar(widthEntry, true);
  if (widthResult.isErr()) {
    return Result.err(widthResult.error);
  }
  const heightResult = scalar(heightEntry, true);
  if (heightResult.isErr()) {
    return Result.err(heightResult.error);
  }
  const widthPx = widthResult.value;
  const heightPx = heightResult.value;
  if (widthPx === 0 || heightPx === 0) {
    return fail("TIFF has a zero dimension");
  }
  const pixelLimit = Math.min(budget.remainingPixels, maxPixels);
  if (pixelLimit <= 0 || widthPx > pixelLimit || heightPx > Math.floor(pixelLimit / widthPx)) {
    return fail(`TIFF is ${String(widthPx)}x${String(heightPx)} pixels, above the ${String(Math.max(0, pixelLimit))} pixels allowed`);
  }
  const pixelCount = widthPx * heightPx;
  const newSubfileTypeEntry = entries.get(TIFF_TAG.newSubfileType);
  if (newSubfileTypeEntry !== undefined) {
    if (newSubfileTypeEntry.type !== TIFF_TYPE.long || newSubfileTypeEntry.count !== 1) {
      return fail("TIFF NewSubfileType has unsupported type or count");
    }
    const newSubfileType = view.getUint32(newSubfileTypeEntry.valueOrOffsetPos, littleEndian);
    if (newSubfileType !== 0) {
      return fail(`TIFF NewSubfileType ${String(newSubfileType)} is not supported`);
    }
  }
  const subfileTypeEntry = entries.get(TIFF_TAG.subfileType);
  if (subfileTypeEntry !== undefined) {
    const subfileType = scalar(subfileTypeEntry, false);
    if (subfileType.isErr()) {
      return Result.err(subfileType.error);
    }
    if (subfileType.value !== SUBFILE_TYPE_FULL_RESOLUTION) {
      return fail(`TIFF SubfileType ${String(subfileType.value)} is not supported`);
    }
  }
  const compressionEntry = entries.get(TIFF_TAG.compression);
  if (compressionEntry !== undefined) {
    const compression = scalar(compressionEntry, false);
    if (compression.isErr()) {
      return Result.err(compression.error);
    }
    if (compression.value !== COMPRESSION_NONE) {
      return fail(`TIFF compression ${String(compression.value)} is not supported`);
    }
  }
  const photometricEntry = entries.get(TIFF_TAG.photometricInterpretation);
  if (photometricEntry === undefined) {
    return fail("TIFF is missing PhotometricInterpretation");
  }
  const photometric = scalar(photometricEntry, false);
  if (photometric.isErr()) {
    return Result.err(photometric.error);
  }
  if (photometric.value !== PHOTOMETRIC_RGB) {
    return fail(`TIFF photometric interpretation ${String(photometric.value)} is not supported`);
  }
  const orientationEntry = entries.get(TIFF_TAG.orientation);
  if (orientationEntry !== undefined) {
    const orientation = scalar(orientationEntry, false);
    if (orientation.isErr()) {
      return Result.err(orientation.error);
    }
    if (orientation.value !== ORIENTATION_TOP_LEFT) {
      return fail(`TIFF orientation ${String(orientation.value)} is not supported`);
    }
  }
  const planarEntry = entries.get(TIFF_TAG.planarConfiguration);
  if (planarEntry !== undefined) {
    const planar = scalar(planarEntry, false);
    if (planar.isErr()) {
      return Result.err(planar.error);
    }
    if (planar.value !== PLANAR_CHUNKY) {
      return fail(`TIFF planar configuration ${String(planar.value)} is not supported`);
    }
  }
  const predictorEntry = entries.get(TIFF_TAG.predictor);
  if (predictorEntry !== undefined) {
    const predictor = scalar(predictorEntry, false);
    if (predictor.isErr()) {
      return Result.err(predictor.error);
    }
    if (predictor.value !== PREDICTOR_NONE) {
      return fail(`TIFF predictor ${String(predictor.value)} is not supported`);
    }
  }
  const fillOrderEntry = entries.get(TIFF_TAG.fillOrder);
  if (fillOrderEntry !== undefined) {
    const fillOrder = scalar(fillOrderEntry, false);
    if (fillOrder.isErr()) {
      return Result.err(fillOrder.error);
    }
    if (fillOrder.value !== FILL_ORDER_MSB) {
      return fail(`TIFF fill order ${String(fillOrder.value)} is not supported`);
    }
  }
  const samplesPerPixelEntry = entries.get(TIFF_TAG.samplesPerPixel);
  if (samplesPerPixelEntry === undefined) {
    return fail("TIFF is missing SamplesPerPixel");
  }
  const samplesPerPixel = scalar(samplesPerPixelEntry, false);
  if (samplesPerPixel.isErr()) {
    return Result.err(samplesPerPixel.error);
  }
  if (samplesPerPixel.value !== 3 && samplesPerPixel.value !== 4) {
    return fail(`TIFF SamplesPerPixel ${String(samplesPerPixel.value)} is not supported`);
  }
  const channels = samplesPerPixel.value;
  const bitsPerSampleEntry = entries.get(TIFF_TAG.bitsPerSample);
  if (bitsPerSampleEntry === undefined) {
    return fail("TIFF is missing BitsPerSample");
  }
  if (bitsPerSampleEntry.count !== channels) {
    return fail(`TIFF BitsPerSample count ${String(bitsPerSampleEntry.count)} does not match SamplesPerPixel ${String(channels)}`);
  }
  const bitsLocator = locateShortOrLongValues({
    entry: bitsPerSampleEntry,
    view,
    littleEndian,
    byteLength: bytes.length,
    allowLong: false
  });
  if (bitsLocator.isErr()) {
    return Result.err(bitsLocator.error);
  }
  for (let index = 0;index < channels; index += 1) {
    const bits = readLocatorValue({
      view,
      locator: bitsLocator.value,
      index,
      littleEndian
    });
    if (bits !== EIGHT_BIT) {
      return fail(`TIFF BitsPerSample ${String(bits)} is not supported`);
    }
  }
  const extraSamplesEntry = entries.get(TIFF_TAG.extraSamples);
  if (channels === 3) {
    if (extraSamplesEntry !== undefined) {
      return fail("TIFF RGB image must not declare ExtraSamples");
    }
  } else {
    if (extraSamplesEntry === undefined) {
      return fail("TIFF RGBA image is missing ExtraSamples (ambiguous alpha)");
    }
    const extraSample = scalar(extraSamplesEntry, false);
    if (extraSample.isErr()) {
      return Result.err(extraSample.error);
    }
    if (extraSample.value !== EXTRA_SAMPLE_UNASSOCIATED_ALPHA) {
      return fail(`TIFF ExtraSamples ${String(extraSample.value)} is not supported`);
    }
  }
  const sampleFormatEntry = entries.get(TIFF_TAG.sampleFormat);
  if (sampleFormatEntry !== undefined) {
    if (sampleFormatEntry.count !== channels) {
      return fail(`TIFF SampleFormat count ${String(sampleFormatEntry.count)} does not match SamplesPerPixel ${String(channels)}`);
    }
    const formatLocator = locateShortOrLongValues({
      entry: sampleFormatEntry,
      view,
      littleEndian,
      byteLength: bytes.length,
      allowLong: false
    });
    if (formatLocator.isErr()) {
      return Result.err(formatLocator.error);
    }
    for (let index = 0;index < channels; index += 1) {
      const format = readLocatorValue({
        view,
        locator: formatLocator.value,
        index,
        littleEndian
      });
      if (format !== SAMPLE_FORMAT_UNSIGNED_INT) {
        return fail(`TIFF SampleFormat ${String(format)} is not supported`);
      }
    }
  }
  let rowsPerStrip = heightPx;
  const rowsPerStripEntry = entries.get(TIFF_TAG.rowsPerStrip);
  if (rowsPerStripEntry !== undefined) {
    const rawRowsPerStrip = scalar(rowsPerStripEntry, true);
    if (rawRowsPerStrip.isErr()) {
      return Result.err(rawRowsPerStrip.error);
    }
    if (rawRowsPerStrip.value === 0) {
      return fail("TIFF RowsPerStrip must be positive");
    }
    rowsPerStrip = Math.min(rawRowsPerStrip.value, heightPx);
  }
  const stripCount = Math.ceil(heightPx / rowsPerStrip);
  if (stripCount > MAX_STRIP_COUNT) {
    return fail(`TIFF has ${String(stripCount)} strips, above the ${String(MAX_STRIP_COUNT)} allowed`);
  }
  const stripOffsetsEntry = entries.get(TIFF_TAG.stripOffsets);
  const stripByteCountsEntry = entries.get(TIFF_TAG.stripByteCounts);
  if (stripOffsetsEntry === undefined || stripByteCountsEntry === undefined) {
    return fail("TIFF is missing StripOffsets or StripByteCounts");
  }
  if (stripOffsetsEntry.count !== stripCount) {
    return fail(`TIFF StripOffsets count ${String(stripOffsetsEntry.count)} does not match expected strip count ${String(stripCount)}`);
  }
  if (stripByteCountsEntry.count !== stripCount) {
    return fail(`TIFF StripByteCounts count ${String(stripByteCountsEntry.count)} does not match expected strip count ${String(stripCount)}`);
  }
  const offsetsLocator = locateShortOrLongValues({
    entry: stripOffsetsEntry,
    view,
    littleEndian,
    byteLength: bytes.length,
    allowLong: true
  });
  if (offsetsLocator.isErr()) {
    return Result.err(offsetsLocator.error);
  }
  const byteCountsLocator = locateShortOrLongValues({
    entry: stripByteCountsEntry,
    view,
    littleEndian,
    byteLength: bytes.length,
    allowLong: true
  });
  if (byteCountsLocator.isErr()) {
    return Result.err(byteCountsLocator.error);
  }
  const rowBytes = widthPx * channels;
  const ranges = [];
  for (let stripIndex = 0;stripIndex < stripCount; stripIndex += 1) {
    const rowsInStrip = Math.min(rowsPerStrip, heightPx - stripIndex * rowsPerStrip);
    const expectedStripBytes = rowsInStrip * rowBytes;
    const stripOffset = readLocatorValue({
      view,
      locator: offsetsLocator.value,
      index: stripIndex,
      littleEndian
    });
    const stripByteCount = readLocatorValue({
      view,
      locator: byteCountsLocator.value,
      index: stripIndex,
      littleEndian
    });
    ranges.push({ start: stripOffset, end: stripOffset + stripByteCount });
    if (stripOffset < HEADER_BYTES) {
      return fail(`TIFF strip ${String(stripIndex)} offset ${String(stripOffset)} overlaps header`);
    }
    if (stripByteCount < expectedStripBytes) {
      return fail(`TIFF strip ${String(stripIndex)} has ${String(stripByteCount)} bytes, expected at least ${String(expectedStripBytes)}`);
    }
    if (stripOffset + stripByteCount > bytes.length) {
      return fail(`TIFF strip ${String(stripIndex)} runs past end of file`);
    }
  }
  ranges.sort((left, right) => left.start - right.start);
  let previousEnd = HEADER_BYTES;
  for (const range of ranges) {
    if (range.start < previousEnd)
      return fail("TIFF strips overlap");
    if (range.start < nextIfdPos + NEXT_IFD_OFFSET_BYTES && range.end > ifdOffset) {
      return fail("TIFF strip overlaps the directory");
    }
    previousEnd = range.end;
  }
  return Result.ok({
    view,
    littleEndian,
    widthPx,
    heightPx,
    channels,
    pixelCount,
    rowBytes,
    rowsPerStrip,
    stripCount,
    offsetsLocator: offsetsLocator.value
  });
};
var PNG_SIGNATURE = Uint8Array.from([
  137,
  80,
  78,
  71,
  13,
  10,
  26,
  10
]);
var PNG_COLOR_TYPE_RGB = 2;
var PNG_COLOR_TYPE_RGBA = 6;
var IHDR_TYPE = [73, 72, 68, 82];
var IDAT_TYPE = [73, 68, 65, 84];
var IEND_TYPE = [73, 69, 78, 68];
var CRC_POLYNOMIAL = 3988292384;
var cachedCrcTable;
var getCrcTable = () => {
  if (cachedCrcTable !== undefined) {
    return cachedCrcTable;
  }
  const table = new Uint32Array(256);
  for (let index = 0;index < table.length; index += 1) {
    let value = index;
    for (let bit = 0;bit < 8; bit += 1) {
      value = (value & 1) === 1 ? CRC_POLYNOMIAL ^ value >>> 1 : value >>> 1;
    }
    table[index] = value;
  }
  cachedCrcTable = table;
  return table;
};
var crc32 = (bytes) => {
  const table = getCrcTable();
  let crc = 4294967295;
  for (const byte of bytes) {
    crc = (table[(crc ^ byte) & 255] ?? 0) ^ crc >>> 8;
  }
  return (crc ^ 4294967295) >>> 0;
};
var pngChunk = (type, data) => {
  const chunk = new Uint8Array(4 + 4 + data.length + 4);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk[4] = type[0];
  chunk[5] = type[1];
  chunk[6] = type[2];
  chunk[7] = type[3];
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
  return chunk;
};
var encodePng = ({
  widthPx,
  heightPx,
  colorType,
  scanlines
}) => {
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, widthPx);
  ihdrView.setUint32(4, heightPx);
  ihdr[8] = EIGHT_BIT;
  ihdr[9] = colorType;
  const ihdrChunk = pngChunk(IHDR_TYPE, ihdr);
  const idatChunk = pngChunk(IDAT_TYPE, deflateForPdf(scanlines));
  const iendChunk = pngChunk(IEND_TYPE, new Uint8Array(0));
  const out = new Uint8Array(PNG_SIGNATURE.length + ihdrChunk.length + idatChunk.length + iendChunk.length);
  let cursor = 0;
  out.set(PNG_SIGNATURE, cursor);
  cursor += PNG_SIGNATURE.length;
  out.set(ihdrChunk, cursor);
  cursor += ihdrChunk.length;
  out.set(idatChunk, cursor);
  cursor += idatChunk.length;
  out.set(iendChunk, cursor);
  return out;
};
var convertTiffToPng = (bytes, limits) => {
  const parsed = parseTiffLayout(bytes, limits);
  if (parsed.isErr()) {
    return Result.err(parsed.error);
  }
  const layout = parsed.value;
  limits.budget.remainingPixels -= layout.pixelCount;
  const scanlineStride = layout.rowBytes + 1;
  const scanlines = new Uint8Array(layout.heightPx * scanlineStride);
  let targetRow = 0;
  for (let stripIndex = 0;stripIndex < layout.stripCount; stripIndex += 1) {
    const rowsInStrip = Math.min(layout.rowsPerStrip, layout.heightPx - targetRow);
    const stripOffset = readLocatorValue({
      view: layout.view,
      locator: layout.offsetsLocator,
      index: stripIndex,
      littleEndian: layout.littleEndian
    });
    for (let row = 0;row < rowsInStrip; row += 1) {
      const sourceStart = stripOffset + row * layout.rowBytes;
      const targetStart = (targetRow + row) * scanlineStride;
      scanlines.set(bytes.subarray(sourceStart, sourceStart + layout.rowBytes), targetStart + 1);
    }
    targetRow += rowsInStrip;
  }
  return Result.ok({
    bytes: encodePng({
      widthPx: layout.widthPx,
      heightPx: layout.heightPx,
      colorType: layout.channels === 4 ? PNG_COLOR_TYPE_RGBA : PNG_COLOR_TYPE_RGB,
      scanlines
    }),
    pixelWidth: layout.widthPx,
    pixelHeight: layout.heightPx
  });
};
export {
  TiffError,
  convertTiffToPng
};
