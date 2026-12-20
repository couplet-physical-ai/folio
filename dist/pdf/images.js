// src/pdf/images.ts
import { Result, TaggedError } from "better-result";
import { inflateSync } from "node:zlib";
import { decodeText } from "../utils/textEncoding.js";
import { decodeBmp } from "./bmp.js";
import {
  pdfArray,
  pdfHexString,
  pdfName,
  pdfNumber
} from "./objects.js";
var PdfImageErrorBase = TaggedError("PdfImageError");

class PdfImageError extends PdfImageErrorBase {
}
var PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
var PNG_COLOR_TYPE = {
  greyscale: 0,
  rgb: 2,
  palette: 3,
  greyscaleAlpha: 4,
  rgba: 6
};
var CHANNELS_PER_COLOR_TYPE = {
  [PNG_COLOR_TYPE.greyscale]: 1,
  [PNG_COLOR_TYPE.rgb]: 3,
  [PNG_COLOR_TYPE.palette]: 1,
  [PNG_COLOR_TYPE.greyscaleAlpha]: 2,
  [PNG_COLOR_TYPE.rgba]: 4
};
var FULLY_OPAQUE = 255;
var EIGHT_BIT = 8;
var ADAM7_INTERLACE = 1;
var MAX_PDF_PNG_PIXELS = 64000000;
var MAX_PDF_DOCUMENT_PNG_PIXELS = 256000000;
var toHex = (bytes) => {
  let out = "";
  for (const byte of bytes) {
    out += byte.toString(16).padStart(2, "0").toUpperCase();
  }
  return out;
};
var readPngChunks = (bytes) => {
  for (let index = 0;index < PNG_SIGNATURE.length; index += 1) {
    if (bytes[index] !== PNG_SIGNATURE[index]) {
      return Result.err(new PdfImageError({ message: "not a PNG: bad signature" }));
    }
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let header = null;
  let palette = null;
  let transparency = null;
  const idat = [];
  let cursor = PNG_SIGNATURE.length;
  const CHUNK_HEADER_BYTES = 8;
  const CHUNK_CRC_BYTES = 4;
  while (cursor + CHUNK_HEADER_BYTES <= bytes.length) {
    const length = view.getUint32(cursor);
    const type = decodeText(bytes.subarray(cursor + 4, cursor + 8), {
      encoding: "binary"
    });
    const dataStart = cursor + CHUNK_HEADER_BYTES;
    const dataEnd = dataStart + length;
    if (dataEnd > bytes.length) {
      return Result.err(new PdfImageError({ message: `PNG chunk ${type} runs past the end` }));
    }
    const data = bytes.subarray(dataStart, dataEnd);
    if (type === "IHDR") {
      header = data;
    } else if (type === "PLTE") {
      palette = data;
    } else if (type === "tRNS") {
      transparency = data;
    } else if (type === "IDAT") {
      idat.push(data);
    } else if (type === "IEND") {
      break;
    }
    cursor = dataEnd + CHUNK_CRC_BYTES;
  }
  if (header === null || header.length < 13) {
    return Result.err(new PdfImageError({ message: "PNG has no IHDR" }));
  }
  if (idat.length === 0) {
    return Result.err(new PdfImageError({ message: "PNG has no IDAT" }));
  }
  const totalPixelBytes = idat.reduce((sum, chunk) => sum + chunk.length, 0);
  const pixels = new Uint8Array(totalPixelBytes);
  let pixelCursor = 0;
  for (const chunk of idat) {
    pixels.set(chunk, pixelCursor);
    pixelCursor += chunk.length;
  }
  return Result.ok({ header, palette, transparency, pixels });
};
var paeth = (left, above, upperLeft) => {
  const estimate = left + above - upperLeft;
  const distanceLeft = Math.abs(estimate - left);
  const distanceAbove = Math.abs(estimate - above);
  const distanceUpperLeft = Math.abs(estimate - upperLeft);
  if (distanceLeft <= distanceAbove && distanceLeft <= distanceUpperLeft) {
    return left;
  }
  return distanceAbove <= distanceUpperLeft ? above : upperLeft;
};
var unfilterPng = ({
  filtered,
  bytesPerRow,
  bytesPerPixel,
  height
}) => {
  const expected = height * (bytesPerRow + 1);
  if (filtered.length < expected) {
    return Result.err(new PdfImageError({
      message: `PNG pixel data is ${String(filtered.length)} bytes, expected ${String(expected)}`
    }));
  }
  const out = new Uint8Array(height * bytesPerRow);
  for (let row = 0;row < height; row += 1) {
    const filterType = filtered[row * (bytesPerRow + 1)] ?? 0;
    const source = row * (bytesPerRow + 1) + 1;
    const target = row * bytesPerRow;
    const previous = target - bytesPerRow;
    for (let index = 0;index < bytesPerRow; index += 1) {
      const raw = filtered[source + index] ?? 0;
      const left = index >= bytesPerPixel ? out[target + index - bytesPerPixel] ?? 0 : 0;
      const above = row > 0 ? out[previous + index] ?? 0 : 0;
      const upperLeft = row > 0 && index >= bytesPerPixel ? out[previous + index - bytesPerPixel] ?? 0 : 0;
      let value;
      switch (filterType) {
        case 0:
          value = raw;
          break;
        case 1:
          value = raw + left;
          break;
        case 2:
          value = raw + above;
          break;
        case 3:
          value = raw + (left + above >> 1);
          break;
        case 4:
          value = raw + paeth(left, above, upperLeft);
          break;
        default:
          return Result.err(new PdfImageError({
            message: `unknown PNG filter type ${String(filterType)}`
          }));
      }
      out[target + index] = value & 255;
    }
  }
  return Result.ok(out);
};
var ADAM7_PASSES = [
  { xOffset: 0, yOffset: 0, xStep: 8, yStep: 8 },
  { xOffset: 4, yOffset: 0, xStep: 8, yStep: 8 },
  { xOffset: 0, yOffset: 4, xStep: 4, yStep: 8 },
  { xOffset: 2, yOffset: 0, xStep: 4, yStep: 4 },
  { xOffset: 0, yOffset: 2, xStep: 2, yStep: 4 },
  { xOffset: 1, yOffset: 0, xStep: 2, yStep: 2 },
  { xOffset: 0, yOffset: 1, xStep: 1, yStep: 2 }
];
var adam7Passes = (width, height, bitsPerPixel) => {
  const passes = [];
  for (const { xOffset, yOffset, xStep, yStep } of ADAM7_PASSES) {
    const passWidth = Math.ceil(Math.max(0, width - xOffset) / xStep);
    const passHeight = Math.ceil(Math.max(0, height - yOffset) / yStep);
    if (passWidth === 0 || passHeight === 0) {
      continue;
    }
    passes.push({
      xOffset,
      yOffset,
      xStep,
      yStep,
      width: passWidth,
      height: passHeight,
      bytesPerRow: Math.ceil(bitsPerPixel * passWidth / EIGHT_BIT)
    });
  }
  return passes;
};
var adam7FilteredBytes = (passes) => passes.reduce((sum, pass) => sum + pass.height * (pass.bytesPerRow + 1), 0);
var scatterPass = ({
  pass,
  rows,
  out,
  bytesPerRow,
  bitDepth,
  bytesPerPixel
}) => {
  if (bitDepth >= EIGHT_BIT) {
    for (let row = 0;row < pass.height; row += 1) {
      const targetRow = pass.yOffset + row * pass.yStep;
      for (let column = 0;column < pass.width; column += 1) {
        const source = row * pass.bytesPerRow + column * bytesPerPixel;
        const target = targetRow * bytesPerRow + (pass.xOffset + column * pass.xStep) * bytesPerPixel;
        for (let byte = 0;byte < bytesPerPixel; byte += 1) {
          out[target + byte] = rows[source + byte] ?? 0;
        }
      }
    }
    return;
  }
  const perByte = EIGHT_BIT / bitDepth;
  const mask = (1 << bitDepth) - 1;
  for (let row = 0;row < pass.height; row += 1) {
    const targetRow = pass.yOffset + row * pass.yStep;
    for (let column = 0;column < pass.width; column += 1) {
      const sourceByte = rows[row * pass.bytesPerRow + Math.floor(column / perByte)] ?? 0;
      const sourceShift = EIGHT_BIT - bitDepth * (column % perByte + 1);
      const value = sourceByte >> sourceShift & mask;
      const targetColumn = pass.xOffset + column * pass.xStep;
      const targetIndex = targetRow * bytesPerRow + Math.floor(targetColumn / perByte);
      const targetShift = EIGHT_BIT - bitDepth * (targetColumn % perByte + 1);
      out[targetIndex] = (out[targetIndex] ?? 0) & ~(mask << targetShift) | value << targetShift;
    }
  }
};
var deinterlacePng = ({
  filtered,
  passes,
  height,
  bytesPerRow,
  bytesPerPixel,
  bitDepth
}) => {
  const out = new Uint8Array(height * bytesPerRow);
  let cursor = 0;
  for (const pass of passes) {
    const unfiltered = unfilterPng({
      filtered: filtered.subarray(cursor),
      bytesPerRow: pass.bytesPerRow,
      bytesPerPixel,
      height: pass.height
    });
    if (unfiltered.isErr()) {
      return Result.err(unfiltered.error);
    }
    scatterPass({
      pass,
      rows: unfiltered.value,
      out,
      bytesPerRow,
      bitDepth,
      bytesPerPixel
    });
    cursor += pass.height * (pass.bytesPerRow + 1);
  }
  return Result.ok(out);
};
var expandIndices = ({
  rows,
  bytesPerRow,
  width,
  height,
  bitDepth
}) => {
  if (bitDepth === EIGHT_BIT) {
    return rows;
  }
  const out = new Uint8Array(width * height);
  const perByte = EIGHT_BIT / bitDepth;
  const mask = (1 << bitDepth) - 1;
  for (let row = 0;row < height; row += 1) {
    for (let column = 0;column < width; column += 1) {
      const byte = rows[row * bytesPerRow + Math.floor(column / perByte)] ?? 0;
      const shift = EIGHT_BIT - bitDepth * (column % perByte + 1);
      out[row * width + column] = byte >> shift & mask;
    }
  }
  return out;
};
var decodePng = (bytes, budget) => {
  const chunks = readPngChunks(bytes);
  if (chunks.isErr()) {
    return Result.err(chunks.error);
  }
  const { header, palette, transparency, pixels } = chunks.value;
  const headerView = new DataView(header.buffer, header.byteOffset, header.byteLength);
  const width = headerView.getUint32(0);
  const height = headerView.getUint32(4);
  const bitDepth = header[8] ?? 0;
  const colorType = header[9] ?? 0;
  const interlace = header[12] ?? 0;
  if (width === 0 || height === 0) {
    return Result.err(new PdfImageError({ message: "PNG has a zero dimension" }));
  }
  const pixelLimit = Math.min(budget.remainingPixels, MAX_PDF_PNG_PIXELS);
  if (width * height > pixelLimit) {
    return Result.err(new PdfImageError({
      message: `PNG is ${String(width)}x${String(height)} pixels, above the ${String(pixelLimit)} pixels allowed`
    }));
  }
  if (interlace !== 0 && interlace !== ADAM7_INTERLACE) {
    return Result.err(new PdfImageError({
      message: `unknown PNG interlace method ${String(interlace)}`
    }));
  }
  const channels = CHANNELS_PER_COLOR_TYPE[colorType];
  if (channels === undefined) {
    return Result.err(new PdfImageError({
      message: `unknown PNG colour type ${String(colorType)}`
    }));
  }
  const packedDepthAllowed = colorType === PNG_COLOR_TYPE.greyscale || colorType === PNG_COLOR_TYPE.palette;
  const depthAllowed = packedDepthAllowed ? [1, 2, 4, EIGHT_BIT].includes(bitDepth) : bitDepth === EIGHT_BIT;
  if (!depthAllowed) {
    return Result.err(new PdfImageError({
      message: `PNG bit depth ${String(bitDepth)} with colour type ${String(colorType)} is not supported`
    }));
  }
  const bitsPerPixel = bitDepth * channels;
  const bytesPerRow = Math.ceil(bitsPerPixel * width / EIGHT_BIT);
  const bytesPerPixel = Math.max(1, Math.ceil(bitsPerPixel / EIGHT_BIT));
  const passes = interlace === ADAM7_INTERLACE ? adam7Passes(width, height, bitsPerPixel) : null;
  const inflatedBytesExpected = passes === null ? height * (bytesPerRow + 1) : adam7FilteredBytes(passes);
  budget.remainingPixels -= width * height;
  const inflated = Result.try({
    try: () => inflateSync(pixels, { maxOutputLength: inflatedBytesExpected }),
    catch: (cause) => new PdfImageError({
      message: `PNG IDAT does not inflate to the ${String(inflatedBytesExpected)} bytes its IHDR declares: ${cause instanceof Error ? cause.message : String(cause)}`
    })
  });
  if (inflated.isErr()) {
    return Result.err(inflated.error);
  }
  const filtered = new Uint8Array(inflated.value.buffer, inflated.value.byteOffset, inflated.value.byteLength);
  const unfiltered = passes === null ? unfilterPng({ filtered, bytesPerRow, bytesPerPixel, height }) : deinterlacePng({
    filtered,
    passes,
    height,
    bytesPerRow,
    bytesPerPixel,
    bitDepth
  });
  if (unfiltered.isErr()) {
    return Result.err(unfiltered.error);
  }
  const rows = unfiltered.value;
  const pixelCount = width * height;
  switch (colorType) {
    case PNG_COLOR_TYPE.greyscale:
    case PNG_COLOR_TYPE.rgb: {
      const isRgb = colorType === PNG_COLOR_TYPE.rgb;
      let alpha;
      if (transparency !== null) {
        const built = buildColorKeyAlpha({
          rows,
          bitDepth,
          bytesPerRow,
          width,
          height,
          components: isRgb ? 3 : 1,
          key: isRgb ? [transparency[1] ?? 0, transparency[3] ?? 0, transparency[5] ?? 0] : [transparency[1] ?? 0]
        });
        if (built.isErr()) {
          return Result.err(built.error);
        }
        alpha = built.value;
      }
      return Result.ok({
        widthPx: width,
        heightPx: height,
        bitsPerComponent: isRgb ? EIGHT_BIT : bitDepth,
        colorSpace: pdfName(isRgb ? "DeviceRGB" : "DeviceGray"),
        encoding: "raw",
        data: rows,
        ...alpha === undefined ? {} : { alpha }
      });
    }
    case PNG_COLOR_TYPE.palette: {
      if (palette === null) {
        return Result.err(new PdfImageError({ message: "palette PNG has no PLTE chunk" }));
      }
      const entries = Math.floor(palette.length / 3);
      const colorSpace = pdfArray([
        pdfName("Indexed"),
        pdfName("DeviceRGB"),
        pdfNumber(entries - 1),
        pdfHexString(toHex(palette))
      ]);
      let alpha;
      if (transparency !== null) {
        const indices = expandIndices({
          rows,
          bytesPerRow,
          width,
          height,
          bitDepth
        });
        const data = new Uint8Array(pixelCount);
        for (let index = 0;index < pixelCount; index += 1) {
          const paletteIndex = indices[index] ?? 0;
          data[index] = transparency[paletteIndex] ?? FULLY_OPAQUE;
        }
        alpha = { data, bitsPerComponent: EIGHT_BIT };
      }
      return Result.ok({
        widthPx: width,
        heightPx: height,
        bitsPerComponent: bitDepth,
        colorSpace,
        encoding: "raw",
        data: rows,
        ...alpha === undefined ? {} : { alpha }
      });
    }
    case PNG_COLOR_TYPE.greyscaleAlpha:
    case PNG_COLOR_TYPE.rgba: {
      const colorComponents = colorType === PNG_COLOR_TYPE.rgba ? 3 : 1;
      const color = new Uint8Array(pixelCount * colorComponents);
      const alphaData = new Uint8Array(pixelCount);
      for (let index = 0;index < pixelCount; index += 1) {
        const source = index * (colorComponents + 1);
        for (let component = 0;component < colorComponents; component += 1) {
          color[index * colorComponents + component] = rows[source + component] ?? 0;
        }
        alphaData[index] = rows[source + colorComponents] ?? FULLY_OPAQUE;
      }
      return Result.ok({
        widthPx: width,
        heightPx: height,
        bitsPerComponent: EIGHT_BIT,
        colorSpace: pdfName(colorComponents === 3 ? "DeviceRGB" : "DeviceGray"),
        encoding: "raw",
        data: color,
        alpha: { data: alphaData, bitsPerComponent: EIGHT_BIT }
      });
    }
    default:
      return Result.err(new PdfImageError({
        message: `unknown PNG colour type ${String(colorType)}`
      }));
  }
};
var buildColorKeyAlpha = ({
  rows,
  bitDepth,
  bytesPerRow,
  width,
  height,
  components,
  key
}) => {
  if (bitDepth !== EIGHT_BIT) {
    return Result.err(new PdfImageError({
      message: `tRNS on a ${String(bitDepth)}-bit non-palette PNG is not supported`
    }));
  }
  const data = new Uint8Array(width * height);
  for (let row = 0;row < height; row += 1) {
    for (let column = 0;column < width; column += 1) {
      const source = row * bytesPerRow + column * components;
      let matches = true;
      for (let component = 0;component < components; component += 1) {
        if ((rows[source + component] ?? 0) !== (key[component] ?? 0)) {
          matches = false;
          break;
        }
      }
      data[row * width + column] = matches ? 0 : FULLY_OPAQUE;
    }
  }
  return Result.ok({ data, bitsPerComponent: EIGHT_BIT });
};
var JPEG_COMPONENTS_TO_COLOR_SPACE = {
  1: "DeviceGray",
  3: "DeviceRGB",
  4: "DeviceCMYK"
};
var CMYK_INVERTED_DECODE = [1, 0, 1, 0, 1, 0, 1, 0];
var JPEG_FRAME_MODES = {
  192: { name: "baseline DCT", dctDecodable: true },
  193: { name: "extended sequential DCT", dctDecodable: true },
  194: { name: "progressive DCT", dctDecodable: true },
  195: { name: "lossless", dctDecodable: false },
  197: { name: "differential sequential DCT", dctDecodable: false },
  198: { name: "differential progressive DCT", dctDecodable: false },
  199: { name: "differential lossless", dctDecodable: false },
  200: { name: "reserved JPG extension", dctDecodable: false },
  201: { name: "arithmetic extended sequential DCT", dctDecodable: false },
  202: { name: "arithmetic progressive DCT", dctDecodable: false },
  203: { name: "arithmetic lossless", dctDecodable: false },
  205: { name: "differential arithmetic sequential DCT", dctDecodable: false },
  206: {
    name: "differential arithmetic progressive DCT",
    dctDecodable: false
  },
  207: { name: "differential arithmetic lossless", dctDecodable: false }
};
var decodeJpeg = (bytes) => {
  const MARKER_PREFIX = 255;
  const START_OF_IMAGE = 216;
  const START_OF_SCAN = 218;
  const APP14 = 238;
  if (bytes[0] !== MARKER_PREFIX || bytes[1] !== START_OF_IMAGE) {
    return Result.err(new PdfImageError({ message: "not a JPEG: bad SOI marker" }));
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let cursor = 2;
  let adobe = false;
  while (cursor + 4 <= bytes.length) {
    if (bytes[cursor] !== MARKER_PREFIX) {
      return Result.err(new PdfImageError({ message: "JPEG marker segment is out of step" }));
    }
    const marker = bytes[cursor + 1] ?? 0;
    if (marker === START_OF_SCAN) {
      break;
    }
    const length = view.getUint16(cursor + 2);
    const segment = cursor + 4;
    const frame = JPEG_FRAME_MODES[marker];
    if (marker === APP14 && length >= 12) {
      adobe = decodeText(bytes.subarray(segment, segment + 5), {
        encoding: "binary"
      }) === "Adobe";
    }
    if (frame !== undefined) {
      if (!frame.dctDecodable) {
        return Result.err(new PdfImageError({
          message: `JPEG ${frame.name} frame (marker 0xff${marker.toString(16)}) has no /DCTDecode equivalent`
        }));
      }
      const height = view.getUint16(segment + 1);
      const width = view.getUint16(segment + 3);
      const components = bytes[segment + 5] ?? 0;
      const colorSpace = JPEG_COMPONENTS_TO_COLOR_SPACE[components];
      if (colorSpace === undefined) {
        return Result.err(new PdfImageError({
          message: `JPEG with ${String(components)} components is not supported`
        }));
      }
      const inverted = components === 4 && adobe;
      return Result.ok({
        widthPx: width,
        heightPx: height,
        bitsPerComponent: EIGHT_BIT,
        colorSpace: pdfName(colorSpace),
        encoding: "jpeg",
        data: bytes,
        ...inverted ? { decode: CMYK_INVERTED_DECODE } : {}
      });
    }
    cursor += 2 + length;
  }
  return Result.err(new PdfImageError({ message: "JPEG has no frame header" }));
};
var bmpSamples = (bytes, budget) => decodeBmp(bytes, { budget, maxPixels: MAX_PDF_PNG_PIXELS }).map(({ widthPx, heightPx, rgb }) => {
  return {
    widthPx,
    heightPx,
    bitsPerComponent: EIGHT_BIT,
    colorSpace: pdfName("DeviceRGB"),
    encoding: "raw",
    data: rgb
  };
}).mapError(({ message }) => new PdfImageError({ message }));
var decodeImage = (source, budget = { remainingPixels: MAX_PDF_PNG_PIXELS }) => {
  switch (source.format) {
    case "png":
      return decodePng(source.bytes, budget);
    case "jpeg":
      return decodeJpeg(source.bytes);
    case "bmp":
      return bmpSamples(source.bytes, budget);
    default: {
      const unreachable = source.format;
      return Result.err(new PdfImageError({
        message: `unsupported image format ${String(unreachable)}`
      }));
    }
  }
};
export {
  MAX_PDF_DOCUMENT_PNG_PIXELS,
  MAX_PDF_PNG_PIXELS,
  PdfImageError,
  decodeImage
};
