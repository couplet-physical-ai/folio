// src/docx/vmlImageParser.ts
import { DRAWING_RAW_XML_MODES, relationshipIdOf } from "@stll/docx-core/model";
import { sanitizeImageSrc } from "../utils/sanitizeImageSrc.js";
import { pixelsToEmu } from "../utils/units.js";
import { resolveImageData } from "./imageParser.js";
import { imageRawXmlFingerprint } from "./imageRawXml.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  fitsVmlSvgCap,
  isValidVmlPreviewDimension,
  parseVmlNumber,
  parseVmlStyle,
  renderStandaloneVmlPreview,
  renderVmlGroupPreview,
  vmlCssLengthToPx
} from "./vmlPreview.js";
import { isWatermarkShape } from "./watermarkParser.js";
import {
  cloneWithXmlnsDeclarations,
  findAllDeep,
  findChild,
  findChildByNamespaceUri,
  findDeep,
  getAttribute,
  getChildElements,
  getLocalName,
  WORDPROCESSINGML_NAMESPACE_URIS
} from "./xmlParser.js";
var VML_POSITION_ABSOLUTE = "absolute";
var IMAGE_WRAP_INLINE = "inline";
var IMAGE_WRAP_BEHIND = "behind";
var IMAGE_WRAP_IN_FRONT = "inFront";
var pixelsToSafeEmu = (pixels) => {
  const emu = pixelsToEmu(pixels);
  return Number.isSafeInteger(emu) ? emu : undefined;
};
var horizontalRelativeTo = (value) => {
  switch (value?.toLowerCase()) {
    case "char":
      return "character";
    case "text":
      return "column";
    case "margin":
      return "margin";
    case "page":
      return "page";
    case "left-margin-area":
      return "leftMargin";
    case "right-margin-area":
      return "rightMargin";
    case "inner-margin-area":
      return "insideMargin";
    case "outer-margin-area":
      return "outsideMargin";
    default:
      return "character";
  }
};
var verticalRelativeTo = (value) => {
  switch (value?.toLowerCase()) {
    case "line":
      return "line";
    case "text":
      return "paragraph";
    case "margin":
      return "margin";
    case "page":
      return "page";
    case "top-margin-area":
      return "topMargin";
    case "bottom-margin-area":
      return "bottomMargin";
    case "inner-margin-area":
      return "insideMargin";
    case "outer-margin-area":
      return "outsideMargin";
    default:
      return "paragraph";
  }
};
var vmlImageLayout = (style) => {
  if (style["position"]?.toLowerCase() !== VML_POSITION_ABSOLUTE) {
    return { wrap: { type: IMAGE_WRAP_INLINE } };
  }
  const leftPx = vmlCssLengthToPx(style["margin-left"] ?? style["left"]) ?? 0;
  const topPx = vmlCssLengthToPx(style["margin-top"] ?? style["top"]) ?? 0;
  const zIndex = parseVmlNumber(style["z-index"]);
  return {
    wrap: {
      type: zIndex !== undefined && zIndex < 0 ? IMAGE_WRAP_BEHIND : IMAGE_WRAP_IN_FRONT
    },
    position: {
      horizontal: {
        relativeTo: horizontalRelativeTo(style["mso-position-horizontal-relative"]),
        posOffset: pixelsToSafeEmu(leftPx) ?? 0
      },
      vertical: {
        relativeTo: verticalRelativeTo(style["mso-position-vertical-relative"]),
        posOffset: pixelsToSafeEmu(topPx) ?? 0
      }
    }
  };
};
var retainableRender = (preview) => {
  switch (preview.type) {
    case "rendered":
      return fitsVmlSvgCap(preview.svg) ? preview : null;
    case "empty":
    case "invalid":
      return null;
    default:
      return preview;
  }
};
var vmlPictPreview = (pictElement) => {
  for (const child of getChildElements(pictElement)) {
    const localName = getLocalName(child.name ?? "");
    if (localName === "group") {
      const preview = retainableRender(renderVmlGroupPreview(child));
      if (preview) {
        return preview;
      }
      continue;
    }
    if (localName === "rect" || localName === "roundrect" || localName === "oval") {
      const preview = retainableRender(renderStandaloneVmlPreview(child));
      if (preview) {
        return preview;
      }
    }
  }
  return null;
};
var previewDrawing = (pictElement, { svg, widthPx, heightPx, style }, rootXmlns, previews) => {
  const leftPx = vmlCssLengthToPx(style["margin-left"] ?? style["left"]) ?? 0;
  const topPx = vmlCssLengthToPx(style["margin-top"] ?? style["top"]) ?? 0;
  const horizontalRelative = style["mso-position-horizontal-relative"] === "page";
  const verticalRelative = style["mso-position-vertical-relative"] === "page";
  const zIndex = parseVmlNumber(style["z-index"]);
  const image = previews.svgImage("vmlShape", svg, {
    size: { width: pixelsToEmu(widthPx), height: pixelsToEmu(heightPx) },
    wrap: { type: zIndex !== undefined && zIndex >= 0 ? "inFront" : "behind" },
    position: {
      horizontal: {
        relativeTo: horizontalRelative ? "page" : "character",
        posOffset: pixelsToSafeEmu(leftPx) ?? 0
      },
      vertical: {
        relativeTo: verticalRelative ? "page" : "paragraph",
        posOffset: pixelsToSafeEmu(topPx) ?? 0
      }
    }
  });
  return {
    type: "drawing",
    image,
    rawXml: captureVerbatimXml(cloneWithXmlnsDeclarations(pictElement, rootXmlns)),
    rawImageFingerprint: imageRawXmlFingerprint(image),
    rawXmlMode: DRAWING_RAW_XML_MODES.PREVIEW_ONLY
  };
};
var VML_DRAWABLE_SHAPES = [
  "shape",
  "group",
  "rect",
  "roundrect",
  "oval",
  "line",
  "polyline",
  "curve",
  "arc",
  "image"
];
var VML_TEXT_BOX_HOSTS = ["shape", "rect", "roundrect", "oval"];
var vmlTextBoxParts = (pictElement) => {
  for (const host of VML_TEXT_BOX_HOSTS) {
    const shape = findDeep(pictElement, "v", host);
    const textBox = shape ? findDeep(shape, "v", "textbox") : null;
    const content = findChildByNamespaceUri(textBox, WORDPROCESSINGML_NAMESPACE_URIS, "txbxContent");
    if (!shape || !textBox || !content)
      continue;
    const style = parseVmlStyle(getAttribute(shape, null, "style"));
    const width = vmlCssLengthToPx(style["width"]);
    const height = vmlCssLengthToPx(style["height"]);
    if (width === undefined || height === undefined)
      continue;
    if (width <= 0 || height <= 0)
      continue;
    return { shape, textBox, content };
  }
  return null;
};
function shouldPreserveRawVmlPict(pictElement) {
  if (findDeep(pictElement, "v", "textbox")) {
    return vmlTextBoxParts(pictElement) === null;
  }
  return VML_DRAWABLE_SHAPES.some((localName) => findDeep(pictElement, "v", localName) !== null);
}
function readImageDataRId(imagedata) {
  return getAttribute(imagedata, "r", "id") ?? getAttribute(imagedata, "r", "embed") ?? getAttribute(imagedata, "o", "relid") ?? getAttribute(imagedata, null, "id") ?? undefined;
}
var vmlPictPicture = (pictElement, rels, media) => {
  const shapes = [
    ...findAllDeep(pictElement, "v", "shape"),
    ...findAllDeep(pictElement, "v", "rect"),
    ...findAllDeep(pictElement, "v", "roundrect"),
    ...findAllDeep(pictElement, "v", "oval")
  ];
  for (const shape of shapes) {
    const imagedata = findChild(shape, "v", "imagedata");
    if (!imagedata) {
      continue;
    }
    const rId = relationshipIdOf(readImageDataRId(imagedata));
    if (rId === undefined) {
      continue;
    }
    if (isWatermarkShape(shape)) {
      continue;
    }
    const { src, mimeType, filename } = resolveImageData(rId, rels ?? undefined, media ?? undefined);
    const shapeStyle = parseVmlStyle(getAttribute(shape, null, "style"));
    const widthPx = vmlCssLengthToPx(shapeStyle["width"]);
    const heightPx = vmlCssLengthToPx(shapeStyle["height"]);
    const isEmbeddedObject = getLocalName(pictElement.name ?? "") === "object";
    if (isEmbeddedObject && (widthPx !== undefined && !isValidVmlPreviewDimension(widthPx) || heightPx !== undefined && !isValidVmlPreviewDimension(heightPx))) {
      continue;
    }
    const image = {
      type: "image",
      rId,
      size: {
        width: widthPx != null ? pixelsToSafeEmu(widthPx) ?? 0 : 0,
        height: heightPx != null ? pixelsToSafeEmu(heightPx) ?? 0 : 0
      },
      ...vmlImageLayout(shapeStyle)
    };
    const safeSrc = sanitizeImageSrc(src);
    if (safeSrc) {
      image.src = safeSrc;
    }
    if (mimeType) {
      image.mimeType = mimeType;
    }
    if (filename) {
      image.filename = filename;
    }
    const title = getAttribute(imagedata, "o", "title");
    if (title) {
      image.title = title;
    }
    return image;
  }
  return null;
};
function parseVmlImageContent(pictElement, rels, media, previews, rootXmlns = {}) {
  const image = vmlPictPicture(pictElement, rels, media);
  if (image) {
    return {
      type: "drawing",
      image,
      rawXml: captureVerbatimXml(cloneWithXmlnsDeclarations(pictElement, rootXmlns))
    };
  }
  const preview = vmlPictPreview(pictElement);
  return preview ? previewDrawing(pictElement, preview, rootXmlns, previews) : null;
}
var isVmlPictParsedByRunParser = (pictElement, rels, media) => vmlPictPicture(pictElement, rels, media) !== null || vmlPictPreview(pictElement) !== null || shouldPreserveRawVmlPict(pictElement);
export {
  isVmlPictParsedByRunParser,
  parseVmlImageContent,
  shouldPreserveRawVmlPict,
  vmlTextBoxParts
};
