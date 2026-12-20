// src/pdf/paint.ts
import {
  panic,
  Result,
  TaggedError
} from "better-result";
import {
  DOUBLE_STROKE_GAP_FACTOR,
  glyphCellOffsetsPx,
  STROKE_DASH_FACTORS,
  strokeCrossExtentPx,
  WAVY_STROKE_AMPLITUDE_FACTOR,
  WAVY_STROKE_PERIOD_FACTOR
} from "../display-list/primitives.js";
import { isMirroredIn, needsShaping } from "../shaping/placeRun.js";
import {
  createContentStream,
  TEXT_RENDER_MODE
} from "./contentStream.js";
import { basePageMatrix, transformMatrix } from "./pageSpace.js";
var PaintErrorBase = TaggedError("PaintError");

class PaintError extends PaintErrorBase {
}
var TEXT_SPACE_UNITS_PER_EM = 1000;
var OPAQUE = 1;
var WAVY_SAMPLES_PER_PERIOD = 8;
var DOUBLE_STROKE_LINES = 2;
var MAX_HATCH_SLOTS_PER_EDGE = 8192;
var withAlpha = (context, alpha) => ({
  ...context,
  alpha
});
var beginPrimitive = (context, alpha) => {
  context.stream.save();
  if (alpha < OPAQUE) {
    context.stream.setAlpha(alpha);
  }
};
var applyStrokeState = (stream, stroke, widthPx) => {
  stream.setStrokeColor(stroke.color);
  stream.setLineWidth(widthPx);
  if (stroke.pattern === "dashed" && stroke.dashArrayPx !== undefined) {
    stream.setDash(stroke.dashArrayPx, 0);
    return;
  }
  const dash = STROKE_DASH_FACTORS[stroke.pattern];
  if (dash !== null) {
    stream.setDash([dash.dash * stroke.thicknessPx, dash.gap * stroke.thicknessPx], 0);
  }
};
var segmentNormal = (segment) => {
  const dx = segment.x2Px - segment.x1Px;
  const dy = segment.y2Px - segment.y1Px;
  const length = Math.hypot(dx, dy);
  if (length === 0) {
    return null;
  }
  return { nx: -dy / length, ny: dx / length };
};
var clipToSegmentBand = (stream, stroke, segment) => {
  const normal = segmentNormal(segment);
  if (normal === null) {
    return;
  }
  const reach = strokeCrossExtentPx(stroke) / 2;
  const nx = normal.nx * reach;
  const ny = normal.ny * reach;
  stream.moveTo(segment.x1Px + nx, segment.y1Px + ny);
  stream.lineTo(segment.x2Px + nx, segment.y2Px + ny);
  stream.lineTo(segment.x2Px - nx, segment.y2Px - ny);
  stream.lineTo(segment.x1Px - nx, segment.y1Px - ny);
  stream.closePath();
  stream.clipToCurrentPath();
};
var strokeWavy = (stream, stroke, segment) => {
  const normal = segmentNormal(segment);
  if (normal === null) {
    return;
  }
  const dx = segment.x2Px - segment.x1Px;
  const dy = segment.y2Px - segment.y1Px;
  const length = Math.hypot(dx, dy);
  const period = WAVY_STROKE_PERIOD_FACTOR * stroke.thicknessPx;
  const amplitude = WAVY_STROKE_AMPLITUDE_FACTOR * stroke.thicknessPx / 2;
  const steps = Math.max(WAVY_SAMPLES_PER_PERIOD, Math.ceil(length / period * WAVY_SAMPLES_PER_PERIOD));
  for (let step = 0;step <= steps; step += 1) {
    const along = length * step / steps;
    const offset = amplitude * Math.sin(2 * Math.PI * along / period);
    const x = segment.x1Px + dx * step / steps + normal.nx * offset;
    const y = segment.y1Px + dy * step / steps + normal.ny * offset;
    if (step === 0) {
      stream.moveTo(x, y);
    } else {
      stream.lineTo(x, y);
    }
  }
  stream.stroke();
};
var strokeDouble = (stream, stroke, segment) => {
  const normal = segmentNormal(segment);
  if (normal === null) {
    return;
  }
  const offset = DOUBLE_STROKE_GAP_FACTOR * stroke.thicknessPx * DOUBLE_STROKE_LINES / 2;
  for (const side of [-1, 1]) {
    stream.moveTo(segment.x1Px + normal.nx * offset * side, segment.y1Px + normal.ny * offset * side);
    stream.lineTo(segment.x2Px + normal.nx * offset * side, segment.y2Px + normal.ny * offset * side);
    stream.stroke();
  }
};
var paintSegment = (context, stroke, segment) => {
  const alpha = context.alpha * stroke.color.a;
  beginPrimitive(context, alpha);
  const { stream } = context;
  switch (stroke.pattern) {
    case "solid":
    case "dashed":
    case "dotted":
      applyStrokeState(stream, stroke, stroke.thicknessPx);
      stream.moveTo(segment.x1Px, segment.y1Px);
      stream.lineTo(segment.x2Px, segment.y2Px);
      stream.stroke();
      break;
    case "double":
      applyStrokeState(stream, stroke, stroke.thicknessPx);
      strokeDouble(stream, stroke, segment);
      break;
    case "wavy":
      clipToSegmentBand(stream, stroke, segment);
      applyStrokeState(stream, stroke, stroke.thicknessPx);
      strokeWavy(stream, stroke, segment);
      break;
    default: {
      const unreachable = stroke.pattern;
      panic(`unhandled stroke pattern: ${String(unreachable)}`);
    }
  }
  stream.restore();
};
function paintHatchedEdge(context, line) {
  const { x1Px, y1Px, x2Px, y2Px, stroke, hatch } = line;
  if (!hatch)
    return;
  const horizontal = y1Px === y2Px;
  const vertical = x1Px === x2Px;
  if (!horizontal && !vertical)
    return;
  const halfBand = stroke.thicknessPx / 2;
  const x = horizontal ? Math.min(x1Px, x2Px) : x1Px - halfBand;
  const y = horizontal ? y1Px - halfBand : Math.min(y1Px, y2Px);
  const width = horizontal ? Math.abs(x2Px - x1Px) : stroke.thicknessPx;
  const height = horizontal ? stroke.thicknessPx : Math.abs(y2Px - y1Px);
  const projection = width + height;
  const { pitchPx, lineWidthPx, slots } = hatch;
  if (!(width > 0 && height > 0 && pitchPx > 0 && lineWidthPx > 0))
    return;
  const slotCount = Math.ceil(projection / pitchPx);
  if (!Number.isFinite(slotCount) || slots.length === 0)
    return;
  if (slotCount > MAX_HATCH_SLOTS_PER_EDGE) {
    paintSegment(context, stroke, { x1Px, y1Px, x2Px, y2Px });
    return;
  }
  beginPrimitive(context, context.alpha * stroke.color.a);
  const { stream } = context;
  stream.appendRect(x, y, width, height);
  stream.clipToCurrentPath();
  stream.setStrokeColor(stroke.color);
  stream.setLineWidth(lineWidthPx);
  const inkCenter = lineWidthPx / Math.SQRT2;
  for (let slot = 0;slot < slotCount; slot += 1) {
    if (!slots[slot % slots.length])
      continue;
    const offset = slot * pitchPx + inkCenter;
    const start = Math.max(0, offset - height) - lineWidthPx;
    const end = Math.min(width, offset) + lineWidthPx;
    stream.moveTo(x + start, y + offset - start);
    stream.lineTo(x + end, y + offset - end);
  }
  stream.stroke();
  stream.restore();
}
var paintPolyline = (context, primitive) => {
  const first = primitive.points.at(0);
  if (first === undefined || primitive.points.length < 2)
    return;
  beginPrimitive(context, context.alpha * primitive.stroke.color.a);
  applyStrokeState(context.stream, primitive.stroke, primitive.stroke.thicknessPx);
  context.stream.moveTo(first.xPx, first.yPx);
  for (const point of primitive.points.slice(1))
    context.stream.lineTo(point.xPx, point.yPx);
  context.stream.stroke();
  context.stream.restore();
};
var paintRect = (context, primitive) => {
  const { rect, fill, stroke } = primitive;
  if (fill !== undefined) {
    beginPrimitive(context, context.alpha * fill.a);
    context.stream.setFillColor(fill);
    context.stream.appendRect(rect.xPx, rect.yPx, rect.widthPx, rect.heightPx);
    context.stream.fill();
    context.stream.restore();
  }
  if (stroke === undefined) {
    return;
  }
  if (stroke.pattern === "solid") {
    beginPrimitive(context, context.alpha * stroke.color.a);
    applyStrokeState(context.stream, stroke, stroke.thicknessPx);
    context.stream.appendRect(rect.xPx, rect.yPx, rect.widthPx, rect.heightPx);
    context.stream.stroke();
    context.stream.restore();
    return;
  }
  const { xPx, yPx, widthPx, heightPx } = rect;
  const edges = [
    { x1Px: xPx, y1Px: yPx, x2Px: xPx + widthPx, y2Px: yPx },
    {
      x1Px: xPx + widthPx,
      y1Px: yPx,
      x2Px: xPx + widthPx,
      y2Px: yPx + heightPx
    },
    {
      x1Px: xPx + widthPx,
      y1Px: yPx + heightPx,
      x2Px: xPx,
      y2Px: yPx + heightPx
    },
    { x1Px: xPx, y1Px: yPx + heightPx, x2Px: xPx, y2Px: yPx }
  ];
  for (const edge of edges) {
    paintSegment(context, stroke, edge);
  }
};
var glyphOrigins = (run) => glyphCellOffsetsPx(run).map((offsetPx) => run.xPx + offsetPx);
var WIN_ANSI_MIRROR = {
  "(": ")",
  ")": "(",
  "<": ">",
  ">": "<",
  "[": "]",
  "]": "[",
  "{": "}",
  "}": "{",
  "«": "»",
  "»": "«",
  "‹": "›",
  "›": "‹"
};
var HORIZONTAL_TAB = "\t";
var paintableRunSegments = (text, codePoints) => {
  if (!text)
    return [];
  if (!text.includes(HORIZONTAL_TAB))
    return [{ startIndex: 0, text, codePoints }];
  const segments = [];
  let startIndex = 0;
  for (const part of text.split(HORIZONTAL_TAB)) {
    const points = [...part];
    if (points.length > 0) {
      segments.push({ startIndex, codePoints: points, text: part });
    }
    startIndex += points.length + 1;
  }
  return segments;
};
var placeEmbeddedSegment = ({
  run,
  segment,
  font,
  origins,
  horizontalScale
}) => {
  const shaped = font.placeShapedRun({
    text: segment.text,
    direction: run.direction,
    fontSizePx: run.fontSizePx
  });
  if (shaped === null) {
    return segment.codePoints.map((character, offset) => {
      const index = segment.startIndex + offset;
      const { resourceIndex, glyphId, widthUnits } = font.glyphFor(character.codePointAt(0) ?? 0);
      return {
        resourceIndex,
        glyphId,
        widthUnits,
        xPx: origins[index] ?? run.xPx,
        yPx: run.baselineYPx,
        advancePx: run.advancesPx[index] ?? 0,
        displaced: false
      };
    });
  }
  const placed = [];
  let penPx = origins[segment.startIndex] ?? run.xPx;
  let openCluster = null;
  for (const glyph of shaped) {
    if (glyph.clusterIndex !== openCluster) {
      penPx = origins[segment.startIndex + glyph.clusterIndex] ?? penPx;
      openCluster = glyph.clusterIndex;
    }
    const xOffsetPx = glyph.xOffsetPx * horizontalScale;
    const xAdvancePx = glyph.xAdvancePx * horizontalScale;
    const displaced = xOffsetPx !== 0 || glyph.yOffsetPx !== 0;
    placed.push({
      resourceIndex: glyph.resourceIndex,
      glyphId: glyph.glyphId,
      widthUnits: glyph.widthUnits,
      xPx: penPx + xOffsetPx,
      yPx: run.baselineYPx - glyph.yOffsetPx,
      advancePx: xAdvancePx,
      displaced
    });
    penPx += xAdvancePx;
  }
  return placed;
};
var spanGlyphs = ({
  placed,
  fontSizePx,
  horizontalScale
}) => {
  const spans = [];
  const scaledFontSizePx = fontSizePx * horizontalScale;
  for (const [index, glyph] of placed.entries()) {
    const next = placed[index + 1];
    const open = spans.at(-1);
    const continues = open !== undefined && !glyph.displaced && open.resourceIndex === glyph.resourceIndex && open.yPx === glyph.yPx;
    const delta = next === undefined || next.displaced || next.yPx !== glyph.yPx ? glyph.advancePx : next.xPx - glyph.xPx;
    const positioned = {
      glyphId: glyph.glyphId,
      adjustment: glyph.widthUnits - delta * TEXT_SPACE_UNITS_PER_EM / scaledFontSizePx
    };
    if (continues && open !== undefined) {
      open.glyphs.push(positioned);
      continue;
    }
    spans.push({
      resourceIndex: glyph.resourceIndex,
      xPx: glyph.xPx,
      yPx: glyph.yPx,
      glyphs: [positioned]
    });
  }
  return spans;
};
var paintGlyphRun = (context, run) => {
  const codePoints = [...run.text];
  const segments = paintableRunSegments(run.text, codePoints);
  const horizontalScale = run.adjustments?.horizontalScale ?? 1;
  if (segments.length === 0 || run.fontSizePx <= 0 || !Number.isFinite(horizontalScale) || horizontalScale <= 0) {
    return;
  }
  const font = context.fonts.get(run.font) ?? panic(`glyph run refers to unprepared font ${String(run.font)}`);
  const origins = glyphOrigins(run);
  const { stream } = context;
  beginPrimitive(context, context.alpha * run.color.a);
  stream.setFillColor(run.color);
  if (run.stroke !== undefined) {
    stream.setStrokeColor(run.stroke.color);
    stream.setLineWidth(run.stroke.thicknessPx);
  }
  stream.beginText();
  switch (font.kind) {
    case "embedded": {
      const spans = segments.flatMap((segment) => spanGlyphs({
        placed: placeEmbeddedSegment({
          run,
          segment,
          font,
          origins,
          horizontalScale
        }),
        fontSizePx: run.fontSizePx,
        horizontalScale
      }));
      for (const [spanIndex, span] of spans.entries()) {
        stream.setFont(span.resourceIndex, run.fontSizePx);
        if (spanIndex === 0 && run.stroke !== undefined) {
          stream.setTextRenderMode(TEXT_RENDER_MODE.fillThenStroke);
        }
        stream.setTextMatrix([horizontalScale, 0, 0, -1, span.xPx, span.yPx]);
        stream.showGlyphs(span.glyphs);
      }
      break;
    }
    case "standard": {
      stream.setFont(font.resourceIndex, run.fontSizePx);
      if (run.stroke !== undefined) {
        stream.setTextRenderMode(TEXT_RENDER_MODE.fillThenStroke);
      }
      for (const segment of segments) {
        for (const [offset, codePoint] of segment.codePoints.entries()) {
          const index = segment.startIndex + offset;
          stream.setTextMatrix([
            horizontalScale,
            0,
            0,
            -1,
            origins[index] ?? run.xPx,
            run.baselineYPx
          ]);
          const shown = run.direction === "rtl" ? WIN_ANSI_MIRROR[codePoint] ?? codePoint : codePoint;
          stream.showBytes([font.byteFor(shown.codePointAt(0) ?? 0)]);
        }
      }
      break;
    }
    default: {
      const unreachable = font;
      panic(`unhandled prepared font: ${JSON.stringify(unreachable)}`);
    }
  }
  stream.endText();
  stream.restore();
};
var drawInBox = ({ stream, pictures }, image, { xPx, yPx, widthPx, heightPx }) => {
  const picture = pictures.get(image);
  if (picture === undefined) {
    stream.concat([widthPx, 0, 0, -heightPx, xPx, yPx + heightPx]);
  } else {
    const scale = Math.min(widthPx / picture.widthPx, heightPx / picture.heightPx);
    stream.concat([
      scale,
      0,
      0,
      scale,
      xPx + (widthPx - picture.widthPx * scale) / 2,
      yPx + (heightPx - picture.heightPx * scale) / 2
    ]);
  }
  stream.drawImage(image);
};
var paintImage = (context, primitive) => {
  if (!context.images.has(primitive.image)) {
    return;
  }
  const { rect, crop, opacity } = primitive;
  const { stream } = context;
  beginPrimitive(context, context.alpha * opacity);
  if (crop === undefined) {
    drawInBox(context, primitive.image, rect);
    stream.restore();
    return;
  }
  const visibleWidth = 1 - crop.l - crop.r;
  const visibleHeight = 1 - crop.t - crop.b;
  if (visibleWidth <= 0 || visibleHeight <= 0) {
    stream.restore();
    return;
  }
  stream.appendRect(rect.xPx, rect.yPx, rect.widthPx, rect.heightPx);
  stream.clipToCurrentPath();
  const fullWidth = rect.widthPx / visibleWidth;
  const fullHeight = rect.heightPx / visibleHeight;
  drawInBox(context, primitive.image, {
    xPx: rect.xPx - crop.l * fullWidth,
    yPx: rect.yPx - crop.t * fullHeight,
    widthPx: fullWidth,
    heightPx: fullHeight
  });
  stream.restore();
};
var appendPath = (stream, { commands }) => {
  for (const command of commands) {
    switch (command.op) {
      case "M":
        stream.moveTo(command.xPx, command.yPx);
        break;
      case "L":
        stream.lineTo(command.xPx, command.yPx);
        break;
      case "C":
        stream.curveTo({ xPx: command.x1Px, yPx: command.y1Px }, { xPx: command.x2Px, yPx: command.y2Px }, command);
        break;
      case "Z":
        stream.closePath();
        break;
      default: {
        const unreachable = command;
        panic(`unhandled path command: ${JSON.stringify(unreachable)}`);
      }
    }
  }
};
var paintVectorMark = (context, mark) => {
  const { stream } = context;
  stream.save();
  for (const clip of mark.clips) {
    appendPath(stream, clip);
    stream.clipToCurrentPath(clip.rule);
  }
  switch (mark.kind) {
    case "path": {
      const { path, fill, stroke, matrix } = mark;
      if (matrix !== undefined) {
        stream.concat(matrix);
      }
      if (fill !== undefined) {
        beginPrimitive(context, context.alpha * fill.a);
        stream.setFillColor(fill);
        appendPath(stream, path);
        stream.fill(path.rule);
        stream.restore();
      }
      if (stroke !== undefined) {
        beginPrimitive(context, context.alpha * stroke.color.a);
        stream.setStrokeColor(stroke.color);
        stream.setLineWidth(stroke.widthPx);
        stream.setLineCap(stroke.cap);
        stream.setLineJoin(stroke.join);
        stream.setMiterLimit(stroke.miterLimit);
        appendPath(stream, path);
        stream.stroke();
        stream.restore();
      }
      break;
    }
    case "text":
      stream.concat(mark.matrix);
      paintGlyphRun(context, mark.run);
      break;
    case "image": {
      if (context.images.has(mark.image)) {
        const [a, b, c, d, e, f] = mark.matrix;
        stream.concat([a, b, -c, -d, e + c, f + d]);
        stream.drawImage(mark.image);
      }
      break;
    }
    default: {
      const unreachable = mark;
      panic(`unhandled vector mark: ${JSON.stringify(unreachable)}`);
    }
  }
  stream.restore();
};
var paintPrimitive = (context, primitive) => {
  switch (primitive.kind) {
    case "glyphRun":
      paintGlyphRun(context, primitive);
      return;
    case "rect":
      paintRect(context, primitive);
      return;
    case "line":
      if (primitive.hatch) {
        paintHatchedEdge(context, primitive);
        return;
      }
      paintSegment(context, primitive.stroke, {
        x1Px: primitive.x1Px,
        y1Px: primitive.y1Px,
        x2Px: primitive.x2Px,
        y2Px: primitive.y2Px
      });
      return;
    case "polygon": {
      const first = primitive.points.at(0);
      if (!first)
        return;
      beginPrimitive(context, context.alpha * primitive.fill.a);
      context.stream.setFillColor(primitive.fill);
      context.stream.moveTo(first.xPx, first.yPx);
      for (const point of primitive.points.slice(1))
        context.stream.lineTo(point.xPx, point.yPx);
      context.stream.lineTo(first.xPx, first.yPx);
      context.stream.fill();
      context.stream.restore();
      return;
    }
    case "polyline":
      paintPolyline(context, primitive);
      return;
    case "image":
      paintImage(context, primitive);
      return;
    case "clipGroup": {
      context.stream.save();
      context.stream.appendRect(primitive.rect.xPx, primitive.rect.yPx, primitive.rect.widthPx, primitive.rect.heightPx);
      context.stream.clipToCurrentPath();
      for (const child of primitive.children) {
        paintPrimitive(context, child);
      }
      context.stream.restore();
      return;
    }
    case "rotateGroup": {
      context.stream.save();
      context.stream.concat(transformMatrix(primitive));
      for (const child of primitive.children) {
        paintPrimitive(context, child);
      }
      context.stream.restore();
      return;
    }
    case "opacityGroup": {
      const alpha = context.alpha * primitive.opacity;
      context.stream.save();
      context.stream.setAlpha(alpha);
      const inner = withAlpha(context, alpha);
      for (const child of primitive.children) {
        paintPrimitive(inner, child);
      }
      context.stream.restore();
      return;
    }
    default: {
      const unreachable = primitive;
      panic(`unhandled display primitive: ${JSON.stringify(unreachable)}`);
    }
  }
};
var paintPage = ({
  page,
  fonts,
  images,
  pictures
}) => {
  const stream = createContentStream();
  stream.concat(basePageMatrix(page.heightPx));
  const context = {
    stream,
    fonts,
    images,
    pictures,
    alpha: OPAQUE
  };
  for (const primitive of page.primitives) {
    paintPrimitive(context, primitive);
  }
  return stream.parts();
};
var paintPicture = ({
  picture,
  fonts,
  images
}) => {
  const stream = createContentStream();
  const context = {
    stream,
    fonts,
    images,
    pictures: new Map,
    alpha: OPAQUE
  };
  for (const mark of picture.marks) {
    paintVectorMark(context, mark);
  }
  return stream.parts();
};
function collectImage(image, context) {
  const { pageIndex, images, into } = context;
  const source = images[image];
  if (source === undefined) {
    return new PaintError({
      message: `image primitive refers to image ${String(image)}, outside the image table`
    });
  }
  const pages = into.imagePages.get(image) ?? new Set;
  if (pages.has(pageIndex)) {
    return null;
  }
  pages.add(pageIndex);
  into.imagePages.set(image, pages);
  if (source.format !== "svg" || source.vector?.status !== "drawn") {
    return null;
  }
  for (const mark of source.vector.picture.marks) {
    if (mark.kind === "path") {
      continue;
    }
    const error = mark.kind === "text" ? collectPrimitive(mark.run, context) : collectImage(mark.image, context);
    if (error !== null) {
      return error;
    }
  }
  return null;
}
var collectPrimitive = (primitive, context) => {
  const { fontCount, into } = context;
  switch (primitive.kind) {
    case "glyphRun": {
      if (primitive.font < 0 || primitive.font >= fontCount) {
        return new PaintError({
          message: `glyph run refers to font ${String(primitive.font)}, outside the font table`
        });
      }
      const codePoints = [...primitive.text];
      if (codePoints.length !== primitive.advancesPx.length) {
        return new PaintError({
          message: `glyph run carries ${String(primitive.advancesPx.length)} advances for ${String(codePoints.length)} code points`
        });
      }
      const segments = paintableRunSegments(primitive.text, codePoints);
      if (segments.length === 0) {
        return null;
      }
      const seen = into.codePointsByFont.get(primitive.font) ?? new Set;
      for (const segment of segments) {
        for (const codePoint of segment.codePoints) {
          seen.add(codePoint.codePointAt(0) ?? 0);
        }
        if (needsShaping(segment.text) || isMirroredIn(segment.text, primitive.direction)) {
          const runs = into.shapedRunsByFont.get(primitive.font) ?? [];
          runs.push({
            text: segment.text,
            direction: primitive.direction,
            fontSizePx: primitive.fontSizePx
          });
          into.shapedRunsByFont.set(primitive.font, runs);
        }
      }
      into.codePointsByFont.set(primitive.font, seen);
      return null;
    }
    case "rect":
    case "line":
    case "polygon":
    case "polyline":
      return null;
    case "image": {
      return collectImage(primitive.image, context);
    }
    case "clipGroup":
    case "rotateGroup":
    case "opacityGroup": {
      for (const child of primitive.children) {
        const error = collectPrimitive(child, context);
        if (error !== null) {
          return error;
        }
      }
      return null;
    }
    default: {
      const unreachable = primitive;
      return panic(`unhandled display primitive: ${JSON.stringify(unreachable)}`);
    }
  }
};
var collectUsage = (pages, fontCount, images) => {
  const into = {
    codePointsByFont: new Map,
    shapedRunsByFont: new Map,
    imagePages: new Map
  };
  for (const [pageIndex, page] of pages.entries()) {
    const context = { pageIndex, fontCount, images, into };
    for (const primitive of page.primitives) {
      const error = collectPrimitive(primitive, context);
      if (error !== null) {
        return Result.err(error);
      }
    }
  }
  return Result.ok(into);
};
export {
  PaintError,
  collectUsage,
  paintPage,
  paintPicture
};
