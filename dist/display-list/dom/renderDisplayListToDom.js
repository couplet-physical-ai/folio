// src/display-list/dom/renderDisplayListToDom.ts
import { panic } from "better-result";
import { writeCommentAnchorIds } from "../../render-dom/commentAnchorAttributes.js";
import { LAYOUT_IMAGE_CLASSES } from "../../render-dom/imageClassNames.js";
import { bytesToDataUrl } from "../../utils/base64.js";
import { cssString } from "../../utils/cssString.js";
import { diagonalHatchGradient } from "../../utils/diagonalHatch.js";
import { imageLuminanceFilter } from "../../utils/imageLuminance.js";
import { applyMeasuredTextStyles } from "../../utils/measuredTextStyles.js";
import { writePaintedRange } from "../../utils/paintedPositions.js";
import { repeatingStrokeGradient } from "../../utils/repeatingStrokeGradient.js";
import { applyTextAdvanceGaps } from "../../utils/textAdvanceGapsDom.js";
import { anchorTargetAttrs } from "../../utils/urlSecurity.js";
import { retainObjectUrl } from "../pageResourceOwnership.js";
import {
  DOUBLE_STROKE_GAP_FACTOR,
  STROKE_DASH_FACTORS,
  strokeCrossExtentPx,
  walkRegions,
  WAVY_STROKE_PERIOD_FACTOR
} from "../primitives.js";
var PAGE_CLASS_NAME = "layout-page";
var PAGE_ELEMENT_ID_PREFIX = "page-";
var DEGREES_PER_RADIAN = 180 / Math.PI;
var IMAGE_MIME_TYPES = {
  png: "image/png",
  jpeg: "image/jpeg",
  bmp: "image/bmp",
  svg: "image/svg+xml"
};
var FONT_MIME_TYPE = "application/octet-stream";
var RECT_STROKE_PAINTERS = {
  solid: "border",
  dashed: "edges",
  dotted: "edges",
  double: "edges",
  wavy: "edges"
};
var px = (value) => `${value}px`;
var cssColor = ({ r, g, b, a }) => a === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a})`;
var fontFamilyStack = ({
  family,
  fallbacks,
  generic,
  embedded
}) => {
  const names = [family, ...fallbacks].map(cssString).join(", ");
  const resolved = `${names}, ${generic}`;
  return embedded === undefined ? resolved : `${cssString(embedded.id)}, ${resolved}`;
};
var resolveFont = (ref, fonts) => {
  const face = ref < 0 ? undefined : fonts.at(ref);
  if (face === undefined) {
    panic(`renderDisplayListToDom: font ref ${ref} is out of range (${fonts.length} faces)`);
  }
  return face;
};
var resolveImage = (ref, images) => {
  const source = ref < 0 ? undefined : images.at(ref);
  if (source === undefined) {
    panic(`renderDisplayListToDom: image ref ${ref} is out of range (${images.length} images)`);
  }
  return source;
};
var isBlobPart = (bytes) => bytes.buffer instanceof ArrayBuffer;
var binarySrc = (bytes, mimeType, urls) => {
  if (urls === "objectUrl" && isBlobPart(bytes) && typeof Blob === "function" && typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    return URL.createObjectURL(new Blob([bytes], { type: mimeType }));
  }
  return bytesToDataUrl(bytes, mimeType);
};
var fontFaceRule = (face, embedded, src) => `@font-face { font-family: ${cssString(embedded.id)}; src: url("${src}"); font-weight: ${face.weight}; font-style: ${face.italic ? "italic" : "normal"}; }`;
var embeddedFontFaceCss = (fonts, urls) => {
  const srcById = new Map;
  const objectUrls = [];
  const rules = [];
  for (const face of fonts) {
    const embedded = face.embedded;
    if (embedded === undefined) {
      continue;
    }
    const cached = srcById.get(embedded.id);
    const src = cached ?? binarySrc(embedded.bytes, FONT_MIME_TYPE, urls);
    if (cached === undefined) {
      srcById.set(embedded.id, src);
      if (src.startsWith("blob:"))
        objectUrls.push(src);
    }
    rules.push(fontFaceRule(face, embedded, src));
  }
  return { css: rules.join(`
`), objectUrls };
};
var createAbsoluteDiv = (context, rect) => {
  const element = context.doc.createElement("div");
  element.style.position = "absolute";
  element.style.left = px(rect.xPx - context.originXPx);
  element.style.top = px(rect.yPx - context.originYPx);
  element.style.width = px(rect.widthPx);
  element.style.height = px(rect.heightPx);
  return element;
};
var createFilledDiv = (context, rect, fill) => {
  const element = createAbsoluteDiv(context, rect);
  if (fill !== undefined) {
    element.style.backgroundColor = cssColor(fill);
  }
  return element;
};
var createTransparentGroupDiv = (context) => {
  const element = context.doc.createElement("div");
  element.style.position = "absolute";
  element.style.left = "0px";
  element.style.top = "0px";
  element.style.width = "0px";
  element.style.height = "0px";
  return element;
};
var HORIZONTAL_BAR_AXES = { main: "to right", cross: "to bottom" };
var VERTICAL_BAR_AXES = { main: "to bottom", cross: "to right" };
var repeatingBars = (color, axis, barPx, gapPx) => `repeating-linear-gradient(${axis}, ${color} 0px, ${color} ${barPx}px, transparent ${barPx}px, transparent ${barPx + gapPx}px)`;
var strokeBackground = (stroke, axes) => {
  const color = cssColor(stroke.color);
  if (stroke.pattern === "dashed" && stroke.dashArrayPx !== undefined) {
    return repeatingStrokeGradient({
      color,
      direction: axes.main,
      dashArrayPx: stroke.dashArrayPx
    });
  }
  switch (stroke.pattern) {
    case "solid":
      return color;
    case "dashed":
    case "dotted": {
      const { dash, gap } = STROKE_DASH_FACTORS[stroke.pattern];
      return repeatingBars(color, axes.main, stroke.thicknessPx * dash, stroke.thicknessPx * gap);
    }
    case "double": {
      const rulePercent = 100 / (2 + DOUBLE_STROKE_GAP_FACTOR);
      return `linear-gradient(${axes.cross}, ${color} 0%, ${color} ${rulePercent}%, transparent ${rulePercent}%, transparent ${100 - rulePercent}%, ${color} ${100 - rulePercent}%)`;
    }
    case "wavy": {
      const halfPeriod = stroke.thicknessPx * WAVY_STROKE_PERIOD_FACTOR / 2;
      return repeatingBars(color, "45deg", halfPeriod, halfPeriod);
    }
    default: {
      const unreachable = stroke.pattern;
      panic(`renderDisplayListToDom: unhandled stroke pattern ${JSON.stringify(unreachable)}`);
    }
  }
};
var paintLineSegment = (line, context) => {
  const { x1Px, y1Px, x2Px, y2Px, stroke, hatch } = line;
  const hatchedBackground = hatch === undefined ? undefined : diagonalHatchGradient(cssColor(stroke.color), hatch);
  const crossExtentPx = strokeCrossExtentPx(stroke);
  const halfCrossExtentPx = crossExtentPx / 2;
  const element = context.doc.createElement("div");
  element.style.position = "absolute";
  element.style.boxSizing = "content-box";
  if (y1Px === y2Px) {
    element.style.left = px(Math.min(x1Px, x2Px) - context.originXPx);
    element.style.top = px(y1Px - halfCrossExtentPx - context.originYPx);
    element.style.width = px(Math.abs(x2Px - x1Px));
    element.style.height = px(crossExtentPx);
    element.style.background = hatchedBackground ?? strokeBackground(stroke, HORIZONTAL_BAR_AXES);
  } else if (x1Px === x2Px) {
    element.style.left = px(x1Px - halfCrossExtentPx - context.originXPx);
    element.style.top = px(Math.min(y1Px, y2Px) - context.originYPx);
    element.style.width = px(crossExtentPx);
    element.style.height = px(Math.abs(y2Px - y1Px));
    element.style.background = hatchedBackground ?? strokeBackground(stroke, VERTICAL_BAR_AXES);
  } else {
    const dx = x2Px - x1Px;
    const dy = y2Px - y1Px;
    element.style.left = px(x1Px - context.originXPx);
    element.style.top = px(y1Px - halfCrossExtentPx - context.originYPx);
    element.style.width = px(Math.hypot(dx, dy));
    element.style.height = px(crossExtentPx);
    element.style.transformOrigin = "0 50%";
    element.style.transform = `rotate(${Math.atan2(dy, dx) * DEGREES_PER_RADIAN}deg)`;
    element.style.background = hatchedBackground ?? strokeBackground(stroke, HORIZONTAL_BAR_AXES);
  }
  context.parent.append(element);
};
var paintPolyline = ({ points, stroke }, context) => {
  for (let index = 1;index < points.length; index += 1) {
    const from = points[index - 1];
    const to = points[index];
    if (from === undefined || to === undefined)
      continue;
    paintLineSegment({
      kind: "line",
      x1Px: from.xPx,
      y1Px: from.yPx,
      x2Px: to.xPx,
      y2Px: to.yPx,
      stroke
    }, context);
  }
};
var applyAdjustments = (span, adjustments) => {
  if (adjustments === undefined) {
    return;
  }
  const { letterSpacingPx, horizontalScale, wordSpacingPx } = adjustments;
  if (letterSpacingPx !== 0) {
    span.style.letterSpacing = px(letterSpacingPx / horizontalScale);
  }
  if (wordSpacingPx !== 0) {
    span.style.wordSpacing = px(wordSpacingPx / horizontalScale);
  }
  if (horizontalScale !== 1) {
    span.style.transform = `scaleX(${String(horizontalScale)})`;
    span.style.transformOrigin = "left center";
  }
};
var applyModelRange = (span, range, purpose = "editing") => {
  if (range === undefined) {
    return;
  }
  if (purpose === "editing") {
    span.className = "layout-run-text";
    writePaintedRange(span, range.start, range.end);
  } else {
    span.dataset["decorationStart"] = String(range.start);
    span.dataset["decorationEnd"] = String(range.end);
  }
  const { story } = range;
  span.dataset["story"] = story.kind;
  switch (story.kind) {
    case "body":
      break;
    case "header":
    case "footer":
      if (story.rId !== null) {
        span.dataset["hfRid"] = story.rId;
      }
      break;
    case "footnote":
    case "endnote":
      span.dataset["noteKind"] = story.kind;
      span.dataset["noteId"] = String(story.id);
      break;
    default: {
      const unreachable = story;
      panic(`renderDisplayListToDom: unhandled story ${JSON.stringify(unreachable)}`);
    }
  }
};
var FIXED_WORD_SEPARATOR = /[^\S ]|[\u1361\u{10100}\u{10101}\u{1039F}\u{1091F}]/u;
var FIXED_WORD_SEPARATOR_RUNS = /((?:[^\S ]|[\u1361\u{10100}\u{10101}\u{1039F}\u{1091F}])+)/u;
var fillGlyphText = (span, run, doc) => {
  if ((run.adjustments?.wordSpacingPx ?? 0) === 0 || !FIXED_WORD_SEPARATOR.test(run.text)) {
    span.textContent = run.text;
    return;
  }
  for (const segment of run.text.split(FIXED_WORD_SEPARATOR_RUNS)) {
    if (segment === "")
      continue;
    const part = doc.createElement("span");
    part.textContent = segment;
    if (FIXED_WORD_SEPARATOR.test(segment))
      part.style.wordSpacing = "0";
    span.append(part);
  }
};
var paintGlyphRun = (run, context) => {
  if ([...run.text].length !== run.advancesPx.length) {
    panic(`renderDisplayListToDom: glyph run carries ${run.advancesPx.length} advances for ${[...run.text].length} code points`);
  }
  const face = resolveFont(run.font, context.fonts);
  const advanceSum = run.advancesPx.reduce((total, advance) => total + advance, 0);
  const ascentPx = face.fontBoxAscentRatio * run.fontSizePx;
  const descentPx = face.fontBoxDescentRatio * run.fontSizePx;
  const span = context.doc.createElement("span");
  span.style.position = "absolute";
  span.style.left = px(run.xPx - context.originXPx);
  span.style.top = px(run.baselineYPx - ascentPx - context.originYPx);
  span.style.lineHeight = px(ascentPx + descentPx);
  span.style.display = "inline-block";
  span.style.boxSizing = "content-box";
  span.style.width = px(advanceSum / (run.adjustments?.horizontalScale ?? 1));
  span.style.whiteSpace = "pre";
  span.style.fontFamily = fontFamilyStack(face);
  span.style.fontSize = px(run.fontSizePx);
  span.style.fontWeight = String(face.weight);
  span.style.fontStyle = face.italic ? "italic" : "normal";
  span.style.color = cssColor(run.color);
  span.style.direction = run.direction;
  if (run.unicodeBidi !== undefined) {
    span.style.unicodeBidi = run.unicodeBidi;
  }
  if (run.stroke !== undefined) {
    span.style.webkitTextStroke = `${px(run.stroke.thicknessPx)} ${cssColor(run.stroke.color)}`;
  }
  span.style.fontKerning = run.kerning ? "normal" : "none";
  applyAdjustments(span, run.adjustments);
  span.dataset["advanceSum"] = String(advanceSum);
  applyModelRange(span, run.pmRange);
  applyModelRange(span, run.decorationRange, "decoration");
  if (run.decorationRange)
    span.dataset["decorationTextOffset"] = String(run.decorationRange.textOffset);
  if (run.collapsedEdge !== undefined) {
    span.dataset[run.collapsedEdge.side === "leading" ? "collapsedLeadingSpaces" : "collapsedTrailingSpaces"] = "true";
    span.dataset["collapsedSpaceAdvance"] = String(run.collapsedEdge.spaceAdvancePx);
    span.style.fontSize = "0";
    span.style.letterSpacing = "0";
    span.style.wordSpacing = "0";
  }
  fillGlyphText(span, run, context.doc);
  applyTextAdvanceGaps(span, run.adjustments?.automaticTextSpacingGaps ?? []);
  context.parent.append(span);
};
var grownRect = (rect, amountPx) => ({
  xPx: rect.xPx - amountPx / 2,
  yPx: rect.yPx - amountPx / 2,
  widthPx: rect.widthPx + amountPx,
  heightPx: rect.heightPx + amountPx
});
var rectEdges = ({ xPx, yPx, widthPx, heightPx }) => {
  const rightPx = xPx + widthPx;
  const bottomPx = yPx + heightPx;
  return [
    { x1Px: xPx, y1Px: yPx, x2Px: rightPx, y2Px: yPx },
    { x1Px: rightPx, y1Px: yPx, x2Px: rightPx, y2Px: bottomPx },
    { x1Px: xPx, y1Px: bottomPx, x2Px: rightPx, y2Px: bottomPx },
    { x1Px: xPx, y1Px: yPx, x2Px: xPx, y2Px: bottomPx }
  ];
};
var paintRect = ({ rect, fill, stroke }, context) => {
  if (stroke === undefined) {
    context.parent.append(createFilledDiv(context, rect, fill));
    return;
  }
  const painter = RECT_STROKE_PAINTERS[stroke.pattern];
  switch (painter) {
    case "border": {
      const element = createFilledDiv(context, grownRect(rect, stroke.thicknessPx), fill);
      element.style.boxSizing = "border-box";
      element.style.border = `${px(stroke.thicknessPx)} solid ${cssColor(stroke.color)}`;
      context.parent.append(element);
      return;
    }
    case "edges": {
      context.parent.append(createFilledDiv(context, rect, fill));
      for (const edge of rectEdges(rect)) {
        paintLineSegment({ kind: "line", ...edge, stroke }, context);
      }
      return;
    }
    default: {
      const unreachable = painter;
      panic(`renderDisplayListToDom: unhandled rect stroke painter ${JSON.stringify(unreachable)}`);
    }
  }
};
var paintImage = ({ image, rect, crop, opacity, brightness, contrast }, context) => {
  const source = resolveImage(image, context.images);
  const clip = createAbsoluteDiv(context, rect);
  clip.style.overflow = "hidden";
  const element = context.doc.createElement("img");
  element.style.position = "absolute";
  element.style.opacity = String(opacity);
  const filter = imageLuminanceFilter({
    ...brightness === undefined ? {} : { brightness },
    ...contrast === undefined ? {} : { contrast }
  });
  if (filter !== undefined) {
    element.style.filter = filter;
  }
  element.style.left = "0px";
  element.style.top = "0px";
  element.style.width = px(rect.widthPx);
  element.style.height = px(rect.heightPx);
  if (crop !== undefined) {
    const visibleWidth = 1 - crop.l - crop.r;
    const visibleHeight = 1 - crop.t - crop.b;
    if (visibleWidth <= 0 || visibleHeight <= 0) {
      panic(`renderDisplayListToDom: image crop leaves nothing visible (${JSON.stringify(crop)})`);
    }
    const fullWidth = rect.widthPx / visibleWidth;
    const fullHeight = rect.heightPx / visibleHeight;
    element.style.left = px(-crop.l * fullWidth);
    element.style.top = px(-crop.t * fullHeight);
    element.style.width = px(fullWidth);
    element.style.height = px(fullHeight);
  }
  element.alt = "";
  const src = binarySrc(source.bytes, IMAGE_MIME_TYPES[source.format], source.format === "svg" ? "dataUrl" : context.binaryUrls);
  element.src = src;
  if (src.startsWith("blob:"))
    retainObjectUrl(element, src);
  clip.append(element);
  context.parent.append(clip);
};
var paintClipGroup = ({ rect, children, regions }, context) => {
  const element = createAbsoluteDiv(context, rect);
  element.style.overflow = "hidden";
  context.parent.append(element);
  const inner = {
    ...context,
    parent: element,
    originXPx: rect.xPx,
    originYPx: rect.yPx
  };
  paintRegionTree({ primitives: children, regions }, inner);
};
var paintRotateGroup = ({
  degrees,
  originXPx,
  originYPx,
  scaleX,
  scaleY,
  children,
  regions
}, context) => {
  const element = createTransparentGroupDiv(context);
  element.style.transformOrigin = `${px(originXPx - context.originXPx)} ${px(originYPx - context.originYPx)}`;
  const transforms = [`rotate(${degrees}deg)`];
  if (scaleX === -1) {
    transforms.push("scaleX(-1)");
  }
  if (scaleY === -1) {
    transforms.push("scaleY(-1)");
  }
  element.style.transform = transforms.join(" ");
  context.parent.append(element);
  paintRegionTree({ primitives: children, regions }, { ...context, parent: element });
};
var paintOpacityGroup = ({ opacity, children }, context) => {
  const element = createTransparentGroupDiv(context);
  element.style.opacity = String(opacity);
  context.parent.append(element);
  const inner = { ...context, parent: element };
  for (const child of children) {
    paintPrimitive(child, inner);
  }
};
var paintPrimitive = (primitive, context) => {
  switch (primitive.kind) {
    case "glyphRun":
      return paintGlyphRun(primitive, context);
    case "rect":
      return paintRect(primitive, context);
    case "line":
      return paintLineSegment(primitive, context);
    case "polygon": {
      const element = context.doc.createElement("div");
      element.style.position = "absolute";
      element.style.inset = "0";
      element.style.width = "100%";
      element.style.height = "100%";
      element.style.clipPath = `polygon(${primitive.points.map(({ xPx, yPx }) => `${px(xPx - context.originXPx)} ${px(yPx - context.originYPx)}`).join(", ")})`;
      element.style.background = cssColor(primitive.fill);
      context.parent.append(element);
      return;
    }
    case "polyline":
      return paintPolyline(primitive, context);
    case "image":
      return paintImage(primitive, context);
    case "clipGroup":
      return paintClipGroup(primitive, context);
    case "rotateGroup":
      return paintRotateGroup(primitive, context);
    case "opacityGroup":
      return paintOpacityGroup(primitive, context);
    default: {
      const unreachable = primitive;
      panic(`renderDisplayListToDom: unhandled display primitive ${JSON.stringify(unreachable)}`);
    }
  }
};
var linkHref = (target) => {
  switch (target.kind) {
    case "external":
      return target.href;
    case "page":
      return `#${PAGE_ELEMENT_ID_PREFIX}${target.pageIndex}`;
    default: {
      const unreachable = target;
      panic(`renderDisplayListToDom: unhandled link target ${JSON.stringify(unreachable)}`);
    }
  }
};
var paintLink = ({ rect, target, tooltip }, context) => {
  const element = context.doc.createElement("a");
  element.style.position = "absolute";
  element.style.left = px(rect.xPx - context.originXPx);
  element.style.top = px(rect.yPx - context.originYPx);
  element.style.width = px(rect.widthPx);
  element.style.height = px(rect.heightPx);
  element.href = linkHref(target);
  if (target.kind !== "page") {
    const anchor = anchorTargetAttrs(undefined);
    element.target = anchor.target;
    element.rel = anchor.rel;
  }
  if (tooltip !== undefined) {
    element.title = tooltip;
  }
  context.parent.append(element);
};
var renderPage = (page, options) => {
  const element = options.doc.createElement("div");
  element.className = PAGE_CLASS_NAME;
  element.id = `${PAGE_ELEMENT_ID_PREFIX}${options.pageIndex}`;
  element.style.position = "relative";
  element.style.width = px(page.widthPx);
  element.style.height = px(page.heightPx);
  element.style.overflow = "hidden";
  applyMeasuredTextStyles(element);
  if (options.pageBackground !== undefined) {
    element.style.backgroundColor = cssColor(options.pageBackground);
  }
  if (options.fontFaceCss.css.length > 0) {
    const style = options.doc.createElement("style");
    style.textContent = options.fontFaceCss.css;
    for (const url of options.fontFaceCss.objectUrls)
      retainObjectUrl(style, url);
    element.append(style);
  }
  const context = {
    doc: options.doc,
    binaryUrls: options.binaryUrls ?? "objectUrl",
    fonts: options.fonts,
    images: options.images,
    parent: element,
    originXPx: 0,
    originYPx: 0
  };
  paintRegionTree(page, context);
  for (const link of page.links) {
    paintLink(link, context);
  }
  return element;
};
var REGION_CLASS = {
  pageContent: "layout-page-content",
  headerSlot: "layout-page-header",
  footerSlot: "layout-page-footer",
  note: "layout-note",
  paragraph: "layout-paragraph",
  line: "layout-line",
  emptyRun: "layout-empty-run",
  tab: "layout-run-tab",
  image: LAYOUT_IMAGE_CLASSES.runImage,
  table: "layout-table",
  tableRow: "layout-table-row",
  tableCell: "layout-table-cell",
  textBox: "layout-text-box"
};
var applyRegionModel = (element, region) => {
  const model = region.model;
  if (model === undefined) {
    return;
  }
  if (model.pmRange !== undefined) {
    writePaintedRange(element, model.pmRange.start, model.pmRange.end);
  }
  if (model.blockId !== undefined) {
    element.dataset["blockId"] = model.blockId;
  }
  if (model.commentIds !== undefined) {
    writeCommentAnchorIds(element, model.commentIds);
  }
  if (model.rowIndex !== undefined) {
    element.dataset["rowIndex"] = String(model.rowIndex);
  }
  if (model.columnIndex !== undefined) {
    element.dataset["columnIndex"] = String(model.columnIndex);
  }
  const story = model.story ?? model.pmRange?.story;
  if (story === undefined) {
    return;
  }
  element.dataset["story"] = story.kind;
  switch (story.kind) {
    case "body":
      break;
    case "header":
    case "footer":
      if (story.rId === null) {
        break;
      }
      element.dataset["rid"] = story.rId;
      element.dataset["hfRid"] = story.rId;
      element.dataset["hfRId"] = story.rId;
      element.dataset["hfSlotKind"] = story.kind;
      element.dataset["hfKind"] = story.kind;
      break;
    case "footnote":
    case "endnote":
      element.dataset["noteKind"] = story.kind;
      element.dataset["noteId"] = String(story.id);
      break;
    default: {
      const unreachable = story;
      panic(`renderDisplayListToDom: unhandled story ${JSON.stringify(unreachable)}`);
    }
  }
};
var paintRegionTree = ({ primitives, regions }, context) => {
  let current = context;
  const stack = [];
  walkRegions(primitives, regions, {
    onPrimitive: (primitive) => {
      paintPrimitive(primitive, current);
    },
    enter: (region) => {
      const element = current.doc.createElement("div");
      element.className = REGION_CLASS[region.kind];
      element.style.position = "absolute";
      element.style.left = px(region.rect.xPx - current.originXPx);
      element.style.top = px(region.rect.yPx - current.originYPx);
      element.style.width = px(region.rect.widthPx);
      element.style.height = px(region.rect.heightPx);
      applyRegionModel(element, region);
      current.parent.append(element);
      stack.push(current);
      current = {
        ...current,
        parent: element,
        originXPx: region.rect.xPx,
        originYPx: region.rect.yPx
      };
    },
    exit: () => {
      current = stack.pop() ?? context;
    }
  });
};
var renderDisplayPageToDom = (page, options) => renderPage(page, {
  ...options,
  fontFaceCss: embeddedFontFaceCss(options.fonts, options.binaryUrls ?? "objectUrl")
});
var renderDisplayListToDom = (list, options) => {
  if (list.pages.length === 0)
    return [];
  const fontFaceCss = embeddedFontFaceCss(list.fonts, options.binaryUrls ?? "objectUrl");
  return list.pages.map((page, pageIndex) => renderPage(page, {
    ...options,
    fonts: list.fonts,
    images: list.images,
    pageIndex,
    fontFaceCss
  }));
};
export {
  renderDisplayListToDom,
  renderDisplayPageToDom
};
