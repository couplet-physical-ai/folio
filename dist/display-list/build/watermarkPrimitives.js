// src/display-list/build/watermarkPrimitives.ts
import { ptToPx, pxToPt } from "../../layout-engine/measure/measureHelpers.js";
import { getFontMetrics } from "../../layout-engine/measure/measureProvider.js";
import { UNSUPPORTED_CONSTRUCT } from "../unsupportedConstructs.js";
import { parseDisplayColor } from "./colors.js";
import { buildGlyphs, glyphRunText } from "./glyphs.js";
var TEXT_FONT_SIZE_PX = 144;
var TEXT_DEFAULT_FONT = "Calibri";
var TEXT_DEFAULT_COLOR = "#C0C0C0";
var TEXT_DEFAULT_OPACITY = 0.5;
var TEXT_DIAGONAL_DEGREES = -45;
var PICTURE_NATIVE_SCALE = 1;
var PICTURE_WASHOUT_OPACITY = 0.18;
var paintTextWatermark = ({
  watermark,
  page,
  context,
  embeddedFontFamilyMap,
  documentFontFacts
}) => {
  if (watermark.text.length === 0) {
    return [];
  }
  const style = {
    ...embeddedFontFamilyMap ? { embeddedFontFamilyMap } : {},
    ...documentFontFacts ? { documentFontFacts } : {},
    fontFamily: watermark.font ?? TEXT_DEFAULT_FONT,
    fontSize: pxToPt(TEXT_FONT_SIZE_PX),
    bold: true
  };
  const glyphs = buildGlyphs({
    text: watermark.text,
    style,
    allCaps: false,
    spaceDeltaPx: 0,
    collapsed: false
  });
  const authored = watermark.color === undefined || watermark.color === "auto" ? TEXT_DEFAULT_COLOR : `#${watermark.color}`;
  const color = parseDisplayColor(authored);
  if (!color) {
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.unresolvedColor,
      pageIndex: context.pageIndex,
      detail: `watermark colour ${authored}`
    });
    return [];
  }
  const centerXPx = page.size.w / 2;
  const centerYPx = page.size.h / 2;
  const metrics = getFontMetrics(style);
  const baselineYPx = centerYPx - (metrics.fontBoxAscent + metrics.fontBoxDescent) / 2 + metrics.fontBoxAscent;
  return [
    {
      kind: "rotateGroup",
      degrees: watermark.diagonal === false ? 0 : TEXT_DIAGONAL_DEGREES,
      originXPx: centerXPx,
      originYPx: centerYPx,
      children: [
        {
          kind: "opacityGroup",
          opacity: watermark.opacity ?? TEXT_DEFAULT_OPACITY,
          children: [
            {
              kind: "glyphRun",
              font: context.fonts.intern({
                fontFamily: style.fontFamily ?? TEXT_DEFAULT_FONT,
                bold: true,
                measureStyle: style
              }),
              fontSizePx: TEXT_FONT_SIZE_PX,
              color,
              xPx: centerXPx - glyphs.widthPx / 2,
              baselineYPx,
              ...glyphRunText(glyphs),
              direction: "ltr"
            }
          ]
        }
      ],
      regions: []
    }
  ];
};
var containedRect = (page, scale, pixelWidth, pixelHeight) => {
  const boxWidthPx = page.size.w * scale;
  const boxHeightPx = page.size.h * scale;
  if (pixelWidth <= 0 || pixelHeight <= 0) {
    return { xPx: 0, yPx: 0, widthPx: boxWidthPx, heightPx: boxHeightPx };
  }
  const fit = Math.min(boxWidthPx / pixelWidth, boxHeightPx / pixelHeight);
  const widthPx = pixelWidth * fit;
  const heightPx = pixelHeight * fit;
  return {
    xPx: (page.size.w - widthPx) / 2,
    yPx: (page.size.h - heightPx) / 2,
    widthPx,
    heightPx
  };
};
var authoredPictureRect = (page, widthPt, heightPt) => {
  if (widthPt === undefined || heightPt === undefined) {
    return;
  }
  const widthPx = ptToPx(widthPt);
  const heightPx = ptToPx(heightPt);
  return {
    xPx: (page.size.w - widthPx) / 2,
    yPx: (page.size.h - heightPx) / 2,
    widthPx,
    heightPx
  };
};
var paintPictureWatermark = (watermark, page, imageSrc, context) => {
  if (imageSrc === undefined) {
    context.unsupported.report({
      construct: UNSUPPORTED_CONSTRUCT.watermark,
      pageIndex: context.pageIndex,
      detail: `picture watermark ${watermark.imageRId} has no resolved image source: the relationship id resolves in the package layer, not in the builder`
    });
    return [];
  }
  const ref = context.images.intern(imageSrc);
  if (ref === undefined) {
    const reason = context.images.failureFor(imageSrc) ?? "image could not be decoded";
    context.unsupported.report({
      construct: context.images.isFormatFailure(imageSrc) ? UNSUPPORTED_CONSTRUCT.imageFormat : UNSUPPORTED_CONSTRUCT.imageSource,
      pageIndex: context.pageIndex,
      detail: `picture watermark: ${reason}`
    });
    return [];
  }
  const source = context.images.snapshot()[ref];
  const image = {
    kind: "image",
    image: ref,
    rect: authoredPictureRect(page, watermark.widthPt, watermark.heightPt) ?? containedRect(page, watermark.scale ?? PICTURE_NATIVE_SCALE, source?.pixelWidth ?? 0, source?.pixelHeight ?? 0),
    opacity: watermark.washout === false ? 1 : PICTURE_WASHOUT_OPACITY
  };
  return [image];
};
var paintWatermark = ({
  page,
  watermark,
  imageSrc,
  context,
  embeddedFontFamilyMap,
  documentFontFacts
}) => {
  switch (watermark.kind) {
    case "text":
      return paintTextWatermark({
        watermark,
        page,
        context,
        embeddedFontFamilyMap,
        documentFontFacts
      });
    case "picture":
      return paintPictureWatermark(watermark, page, imageSrc, context);
    default:
      return [];
  }
};
export {
  paintWatermark
};
