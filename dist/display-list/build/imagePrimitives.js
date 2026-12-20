// src/display-list/build/imagePrimitives.ts
import { Result } from "better-result";
import { parseRotationDegrees } from "../../utils/rotationBoundingBox.js";
import { sanitizeImageSrc } from "../../utils/sanitizeImageSrc.js";
import {
  base64ToBytes,
  decodeText,
  encodeUtf8
} from "../../utils/textEncoding.js";
import { PICTURE_PLACEHOLDER_MARK } from "../../utils/unpaintableImages.js";
import { UNSUPPORTED_CONSTRUCT } from "../unsupportedConstructs.js";
import { paintPreview } from "./previewPrimitives.js";
import { resolveBorderStroke } from "./strokes.js";
import { unsupportedItem } from "./unsupported.js";
var DATA_URL_PATTERN = /^data:([^;,]*)(?:;charset=[^;,]*)?(;base64)?,(.*)$/su;
var decodeBase64 = (encoded) => {
  const decoded = Result.try(() => base64ToBytes(encoded));
  return decoded.isOk() ? decoded.value : undefined;
};
var readUint32BE = (bytes, offset) => bytes[offset] << 24 | bytes[offset + 1] << 16 | bytes[offset + 2] << 8 | bytes[offset + 3];
var readUint16BE = (bytes, offset) => bytes[offset] << 8 | bytes[offset + 1];
var startsWith = (bytes, signature) => bytes.length >= signature.length && signature.every((byte, index) => bytes[index] === byte);
var PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
var JPEG_SIGNATURE = [255, 216, 255];
var BMP_SIGNATURE = [66, 77];
var PNG_WIDTH_OFFSET = 16;
var decodePng = (bytes) => {
  if (bytes.length < PNG_WIDTH_OFFSET + 8) {
    return { reason: "PNG shorter than its IHDR chunk" };
  }
  return {
    format: "png",
    bytes,
    pixelWidth: readUint32BE(bytes, PNG_WIDTH_OFFSET),
    pixelHeight: readUint32BE(bytes, PNG_WIDTH_OFFSET + 4)
  };
};
var JPEG_FRAME_MARKERS = new Set([
  192,
  193,
  194,
  195,
  197,
  198,
  199,
  201,
  202,
  203,
  205,
  206,
  207
]);
var decodeJpeg = (bytes) => {
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 255) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1];
    if (JPEG_FRAME_MARKERS.has(marker)) {
      return {
        format: "jpeg",
        bytes,
        pixelHeight: readUint16BE(bytes, offset + 5),
        pixelWidth: readUint16BE(bytes, offset + 7)
      };
    }
    const segmentLength = readUint16BE(bytes, offset + 2);
    if (segmentLength < 2) {
      return { reason: "JPEG segment length is degenerate" };
    }
    offset += 2 + segmentLength;
  }
  return { reason: "JPEG carries no frame header" };
};
var BMP_HEADER_OFFSET = 14;
var BMP_WIDTH_OFFSET = 18;
var BMP_CORE_HEADER_BYTES = 12;
var decodeBmp = (bytes) => {
  if (bytes.length < BMP_WIDTH_OFFSET + 8) {
    return { reason: "BMP shorter than its headers" };
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const core = view.getUint32(BMP_HEADER_OFFSET, true) === BMP_CORE_HEADER_BYTES;
  const pixelWidth = core ? view.getUint16(BMP_WIDTH_OFFSET, true) : view.getInt32(BMP_WIDTH_OFFSET, true);
  const pixelHeight = core ? view.getUint16(BMP_WIDTH_OFFSET + 2, true) : Math.abs(view.getInt32(BMP_WIDTH_OFFSET + 4, true));
  return pixelWidth > 0 && pixelHeight > 0 ? { format: "bmp", bytes, pixelWidth, pixelHeight } : { reason: "BMP carries no positive size" };
};
var isTiffBytes = (bytes) => startsWith(bytes, [73, 73, 42, 0]) || startsWith(bytes, [77, 77, 0, 42]) || startsWith(bytes, [73, 73, 43, 0]) || startsWith(bytes, [77, 77, 0, 43]);
var sniffOtherFormat = (bytes) => {
  if (startsWith(bytes, [71, 73, 70, 56])) {
    return "GIF";
  }
  if (isTiffBytes(bytes)) {
    return "TIFF";
  }
  if (startsWith(bytes, [215, 205, 198, 154]) || startsWith(bytes, [1, 0, 0, 0])) {
    return "WMF/EMF";
  }
  if (startsWith(bytes, [60, 63, 120, 109]) || startsWith(bytes, [60, 115, 118, 103])) {
    return "SVG";
  }
  return;
};
var decodeImageBytes = (bytes, readTiff) => {
  if (startsWith(bytes, PNG_SIGNATURE)) {
    return decodePng(bytes);
  }
  if (startsWith(bytes, JPEG_SIGNATURE)) {
    return decodeJpeg(bytes);
  }
  if (startsWith(bytes, BMP_SIGNATURE)) {
    return decodeBmp(bytes);
  }
  if (readTiff !== undefined && isTiffBytes(bytes)) {
    const converted = readTiff(bytes);
    return "reason" in converted ? { reason: converted.reason, formatFailure: true } : converted;
  }
  const other = sniffOtherFormat(bytes);
  return {
    reason: other === undefined ? "unrecognised image bytes" : `${other} is not PNG or JPEG`,
    ...other === undefined ? {} : { formatFailure: true }
  };
};
var SVG_MIME_TYPE = "image/svg+xml";
var SVG_TAG_PATTERN = /^(?:\s|<\?[^>]*>|<!--(?:(?!-->)[\s\S])*-->|<!DOCTYPE[^>]*>)*(<svg\b[^>]*>)/u;
var isLength = (value) => value !== undefined && Number.isFinite(value) && value > 0;
var svgSize = (svg) => {
  const tag = SVG_TAG_PATTERN.exec(svg)?.at(1) ?? "";
  const attributes = new Map(Array.from(tag.matchAll(/\s([^\s=<>/"']+)\s*=\s*(?:"([^"]*)"|'([^']*)')/gu), ([, name = "", double, single]) => [name, double ?? single ?? ""]));
  const valueOf = (name) => attributes.get(name);
  const lengthOf = (name) => Number(/^\s*([0-9.]+)(?:px)?\s*$/u.exec(valueOf(name) ?? "")?.at(1));
  const [, , boxWidth, boxHeight] = valueOf("viewBox")?.trim().split(/[\s,]+/u).map(Number) ?? [];
  const stated = { widthPx: lengthOf("width"), heightPx: lengthOf("height") };
  if (isLength(stated.widthPx) && isLength(stated.heightPx)) {
    return stated;
  }
  return isLength(boxWidth) && isLength(boxHeight) ? { widthPx: boxWidth, heightPx: boxHeight } : undefined;
};

class ImageTable {
  sources = [];
  refBySrc = new Map;
  failureBySrc = new Map;
  formatFailureSrcs = new Set;
  readSvg;
  readTiff;
  constructor(readSvg, readTiff) {
    this.readSvg = readSvg;
    this.readTiff = readTiff;
  }
  intern(src) {
    const cached = this.refBySrc.get(src);
    if (cached !== undefined) {
      return cached ?? undefined;
    }
    const fail = (reason, formatFailure = false) => {
      this.refBySrc.set(src, null);
      this.failureBySrc.set(src, reason);
      if (formatFailure) {
        this.formatFailureSrcs.add(src);
      }
      return;
    };
    const safeSrc = sanitizeImageSrc(src);
    if (safeSrc === undefined) {
      return fail("image source is not a data: or blob: URL");
    }
    const match = DATA_URL_PATTERN.exec(safeSrc);
    if (!match) {
      return fail("image bytes are not inline (blob: URLs need a fetch the builder cannot do)");
    }
    if (match[1] === SVG_MIME_TYPE) {
      const decoded = Result.try(() => match[2] === undefined ? decodeURIComponent(match[3]) : decodeText(base64ToBytes(match[3])));
      if (decoded.isErr()) {
        return fail("SVG data: URL payload cannot be decoded");
      }
      if (decoded.value.includes(PICTURE_PLACEHOLDER_MARK)) {
        return fail("the picture's format cannot be drawn");
      }
      const size = svgSize(decoded.value);
      if (size === undefined) {
        return fail("SVG carries no positive numeric size");
      }
      const vector = this.readSvg?.(decoded.value);
      const ref = this.sources.length;
      this.sources.push({
        format: "svg",
        bytes: encodeUtf8(decoded.value),
        pixelWidth: size.widthPx,
        pixelHeight: size.heightPx,
        ...vector === undefined ? {} : { vector }
      });
      this.refBySrc.set(src, ref);
      return ref;
    }
    if (match[2] === undefined) {
      return fail("only base64 data: URLs and SVG carry decodable bytes");
    }
    const bytes = decodeBase64(match[3]);
    if (bytes === undefined) {
      return fail("image data: URL payload is not valid base64");
    }
    if (bytes.length === 0) {
      return fail("image data: URL decoded to no bytes");
    }
    const decoded = decodeImageBytes(bytes, this.readTiff);
    if ("reason" in decoded) {
      return fail(decoded.reason, decoded.formatFailure === true);
    }
    const ref = this.sources.length;
    this.sources.push(decoded);
    this.refBySrc.set(src, ref);
    return ref;
  }
  failureFor(src) {
    return this.failureBySrc.get(src);
  }
  isFormatFailure(src) {
    return this.formatFailureSrcs.has(src);
  }
  internedAs(src) {
    return this.refBySrc.get(src) ?? undefined;
  }
  snapshot() {
    return this.sources;
  }
}
var cropOf = (source) => {
  const l = source.cropLeft ?? 0;
  const t = source.cropTop ?? 0;
  const r = source.cropRight ?? 0;
  const b = source.cropBottom ?? 0;
  if (!(l || t || r || b)) {
    return;
  }
  return { l, t, r, b };
};
var opacityOf = (source) => source.opacity == null ? 1 : Math.min(1, Math.max(0, source.opacity));
var withOpacity = (children, opacity) => opacity === 1 || children.length === 0 ? children : [{ kind: "opacityGroup", opacity, children }];
var paintBitmap = ({
  source,
  rect,
  context,
  label,
  item
}) => {
  const ref = context.images.intern(source.src);
  if (ref === undefined) {
    const reason = context.images.failureFor(source.src) ?? "image could not be decoded";
    const construct = context.images.isFormatFailure(source.src) ? UNSUPPORTED_CONSTRUCT.imageFormat : UNSUPPORTED_CONSTRUCT.imageSource;
    context.unsupported.report({
      construct,
      pageIndex: context.pageIndex,
      detail: `${label}: ${reason}`,
      item
    });
    return [];
  }
  const crop = cropOf(source);
  const image = {
    kind: "image",
    image: ref,
    rect,
    ...crop === undefined ? {} : { crop },
    opacity: opacityOf(source),
    ...source.brightness == null ? {} : { brightness: source.brightness },
    ...source.contrast == null ? {} : { contrast: source.contrast }
  };
  return [image];
};
var paintImage = ({
  source,
  rect,
  context,
  label,
  item
}) => {
  const primitives = [];
  const drawn = source.preview === undefined ? paintBitmap({ source, rect, context, label, item }) : withOpacity(paintPreview(source.preview, rect), opacityOf(source));
  if (drawn.length > 0) {
    const degrees = parseRotationDegrees(source.transform);
    if (degrees === 0) {
      primitives.push(...drawn);
    } else {
      primitives.push({
        kind: "rotateGroup",
        degrees,
        originXPx: rect.xPx + rect.widthPx / 2,
        originYPx: rect.yPx + rect.heightPx / 2,
        children: drawn,
        regions: []
      });
    }
  }
  if (source.borderWidth != null && source.borderWidth > 0) {
    const { stroke, unresolvedColor } = resolveBorderStroke({
      width: source.borderWidth,
      style: source.borderStyle ?? "solid",
      color: source.borderColor ?? "#000000"
    });
    if (unresolvedColor !== undefined) {
      context.unsupported.report({
        construct: UNSUPPORTED_CONSTRUCT.unresolvedColor,
        pageIndex: context.pageIndex,
        detail: `${label} border colour ${unresolvedColor}`,
        item
      });
    }
    if (stroke) {
      const inset = stroke.thicknessPx / 2;
      primitives.push({
        kind: "rect",
        rect: {
          xPx: rect.xPx + inset,
          yPx: rect.yPx + inset,
          widthPx: Math.max(0, rect.widthPx - stroke.thicknessPx),
          heightPx: Math.max(0, rect.heightPx - stroke.thicknessPx)
        },
        stroke
      });
    }
  }
  return primitives;
};
var paintImageFragment = (fragment, block, context) => paintImage({
  source: block,
  rect: {
    xPx: fragment.x,
    yPx: fragment.y,
    widthPx: fragment.width,
    heightPx: fragment.height
  },
  context,
  label: `image block ${String(fragment.blockId)}`,
  item: unsupportedItem(context, fragment.blockId)
});
export {
  ImageTable,
  paintImage,
  paintImageFragment
};
