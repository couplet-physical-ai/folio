// src/docx/imageParser.ts
import { relationshipIdOf } from "@stll/docx-core/model";
import { normalizeImageLuminancePercent } from "../utils/imageLuminance.js";
import { sanitizeImageSrc } from "../utils/sanitizeImageSrc.js";
import { emuToPixels } from "../utils/units.js";
import { sanitizeExternalUrl } from "../utils/urlSecurity.js";
import {
  parseDrawingAnchor,
  WORDPROCESSING_DRAWING_NAMESPACE_URIS
} from "./drawingAnchor.js";
import {
  findWrapElement,
  parseAnchorBehindDoc,
  parseDrawingEffectExtent,
  parseInlineWrap,
  parsePositionH,
  parsePositionV,
  parseWrapElement
} from "./drawingUtils.js";
import { parseGraphicFrameLocks } from "./graphicFrameLocks.js";
import { parseNonVisualDrawingNames } from "./nonVisualDrawingProps.js";
import { RELATIONSHIP_TYPES, resolveRelationshipIdOfType } from "./relsParser.js";
import { isTextBoxDrawing } from "./textBoxParser.js";
import { percentageSpelling } from "./transitionalSpelling.js";
import { captureVerbatimXml } from "./verbatimCapture.js";
import {
  findAttributeByNamespaceUri,
  findByFullName,
  findChildByNamespaceUri,
  findChildrenByNamespaceUri,
  getAttribute,
  getChildElements,
  getLocalName,
  getNamespaceUri,
  OFFICE_RELATIONSHIP_NAMESPACE_URIS,
  parseNumericAttribute,
  parseOnOffAttribute,
  parseOnOffValue
} from "./xmlParser.js";
var DRAWINGML_MAIN_NAMESPACE_URIS = new Set([
  "http://schemas.openxmlformats.org/drawingml/2006/main",
  "http://purl.oclc.org/ooxml/drawingml/main"
]);
var FIXED_PERCENTAGE = /^-?\d+$/u;
function rotToDegrees(rot) {
  if (rot === null || rot === undefined) {
    return;
  }
  const val = Number.parseInt(rot, 10);
  if (Number.isNaN(val)) {
    return;
  }
  return val / 60000;
}
var findDrawingChild = (parent, localName) => findChildByNamespaceUri(parent, WORDPROCESSING_DRAWING_NAMESPACE_URIS, localName);
function parseExtent(extent) {
  if (!extent) {
    return { width: 0, height: 0 };
  }
  const cx = parseNumericAttribute(extent, null, "cx") ?? 0;
  const cy = parseNumericAttribute(extent, null, "cy") ?? 0;
  return { width: cx, height: cy };
}
var DECORATIVE_EXTENSION_URI = "{C183D7F6-B498-43B3-948B-1728B52AA6E4}";
var DECORATIVE_NAMESPACE = "http://schemas.microsoft.com/office/drawing/2017/decorative";
var DRAWINGML_NAMESPACE_URIS = new Set([
  "http://schemas.openxmlformats.org/drawingml/2006/main",
  "http://purl.oclc.org/ooxml/drawingml/main"
]);
var parseDocPropsExtensions = (docPr) => {
  const extLst = findChildByNamespaceUri(docPr, DRAWINGML_NAMESPACE_URIS, "extLst");
  if (!extLst) {
    return { other: [] };
  }
  const result = { other: [] };
  for (const ext of findChildrenByNamespaceUri(extLst, DRAWINGML_NAMESPACE_URIS, "ext")) {
    const uri = getAttribute(ext, null, "uri");
    if (uri?.toUpperCase() !== DECORATIVE_EXTENSION_URI) {
      result.other.push(captureVerbatimXml(ext));
      continue;
    }
    const flag = getChildElements(ext).find((child) => getLocalName(child.name) === "decorative" && getNamespaceUri(child) === DECORATIVE_NAMESPACE);
    if (!flag) {
      result.other.push(captureVerbatimXml(ext));
      continue;
    }
    result.decorative = parseOnOffValue(getAttribute(flag, null, "val")) ?? true;
  }
  return result;
};
var parseDocPrLink = (docPr, localName) => {
  const element = findChildByNamespaceUri(docPr, DRAWINGML_NAMESPACE_URIS, localName);
  if (!element) {
    return;
  }
  const rId = findAttributeByNamespaceUri(element, OFFICE_RELATIONSHIP_NAMESPACE_URIS, "id")?.value;
  return { xml: captureVerbatimXml(element), ...rId == null ? {} : { rId } };
};
function parseDocProps(docPr) {
  if (!docPr) {
    return {};
  }
  const id = getAttribute(docPr, null, "id");
  const names = parseNonVisualDrawingNames(docPr);
  const hidden = parseOnOffAttribute(docPr, null, "hidden");
  const { decorative, other: docPrExtensions } = parseDocPropsExtensions(docPr);
  const hlinkClickSource = parseDocPrLink(docPr, "hlinkClick");
  const hlinkHoverSource = parseDocPrLink(docPr, "hlinkHover");
  return {
    ...id != null ? { id } : {},
    ...names,
    ...decorative === undefined ? {} : { decorative },
    ...hidden === undefined ? {} : { hidden },
    ...docPrExtensions.length > 0 ? { docPrExtensions } : {},
    ...hlinkClickSource === undefined ? {} : { hlinkClickSource },
    ...hlinkHoverSource === undefined ? {} : { hlinkHoverSource }
  };
}
var safeDocPrLinks = ({
  props,
  rels
}) => {
  const targetOf = (link) => {
    if (link === undefined) {
      return;
    }
    if (link.rId === undefined) {
      return "";
    }
    const resolved = resolveRelationshipIdOfType(rels, link.rId, RELATIONSHIP_TYPES.hyperlink);
    return resolved.status === "resolved" ? sanitizeExternalUrl(resolved.relationship.target) : undefined;
  };
  const click = props.hlinkClickSource;
  const clickHref = targetOf(click);
  const hoverKept = targetOf(props.hlinkHoverSource) !== undefined;
  return {
    ...clickHref ? { hlinkHref: clickHref } : {},
    ...clickHref !== undefined && click?.rId !== undefined ? { hlinkRId: click.rId } : {},
    ...clickHref === undefined || click === undefined ? {} : { hlinkClickSource: click },
    ...hoverKept && props.hlinkHoverSource !== undefined ? { hlinkHoverXml: props.hlinkHoverSource.xml } : {}
  };
};
function parseTransform(xfrm) {
  if (!xfrm) {
    return;
  }
  const flipH = parseOnOffValue(getAttribute(xfrm, null, "flipH"));
  const flipV = parseOnOffValue(getAttribute(xfrm, null, "flipV"));
  const rotation = rotToDegrees(getAttribute(xfrm, null, "rot"));
  if (rotation === undefined && flipH === undefined && flipV === undefined) {
    return;
  }
  const transform = {};
  if (rotation !== undefined) {
    transform.rotation = rotation;
  }
  if (flipH !== undefined) {
    transform.flipH = flipH;
  }
  if (flipV !== undefined) {
    transform.flipV = flipV;
  }
  return transform;
}
function findBlipFillElement(container) {
  return findByFullName(findPictureElement(container), "pic:blipFill");
}
function findPictureElement(container) {
  const graphicData = findByFullName(findByFullName(container, "a:graphic"), "a:graphicData");
  return findByFullName(graphicData, "pic:pic");
}
function findPictureNonVisualProps(container) {
  const pic = findPictureElement(container);
  return pic ? findByFullName(findByFullName(pic, "pic:nvPicPr"), "pic:cNvPr") : null;
}
function parseImageCrop(blipFill) {
  if (!blipFill) {
    return;
  }
  const srcRect = findByFullName(blipFill, "a:srcRect");
  if (!srcRect) {
    return;
  }
  const toFraction = (attr) => {
    const raw = parseNumericAttribute(srcRect, null, attr);
    if (raw === undefined || raw === 0) {
      return;
    }
    return raw / 1e5;
  };
  const left = toFraction("l");
  const top = toFraction("t");
  const right = toFraction("r");
  const bottom = toFraction("b");
  if (left === undefined && top === undefined && right === undefined && bottom === undefined) {
    return;
  }
  const crop = {};
  if (left !== undefined) {
    crop.left = left;
  }
  if (top !== undefined) {
    crop.top = top;
  }
  if (right !== undefined) {
    crop.right = right;
  }
  if (bottom !== undefined) {
    crop.bottom = bottom;
  }
  return crop;
}
function parseImageOpacity(blip) {
  if (!blip) {
    return;
  }
  const alpha = findByFullName(blip, "a:alphaModFix");
  if (!alpha) {
    return;
  }
  const amt = parseNumericAttribute(alpha, null, "amt");
  if (amt === undefined || amt >= 1e5) {
    return;
  }
  return Math.max(0, amt / 1e5);
}
var parseLuminancePercent = (luminance, attribute) => {
  const raw = getAttribute(luminance, null, attribute);
  if (raw === null) {
    return;
  }
  const strictPercent = percentageSpelling(raw);
  const percent = strictPercent ?? (FIXED_PERCENTAGE.test(raw.trim()) ? Number(raw) / 1000 : undefined);
  return percent === undefined || !Number.isFinite(percent) ? undefined : normalizeImageLuminancePercent(percent);
};
function parseImageLuminance(blip) {
  const luminance = findChildByNamespaceUri(blip, DRAWINGML_MAIN_NAMESPACE_URIS, "lum");
  if (!luminance) {
    return;
  }
  const brightness = parseLuminancePercent(luminance, "bright");
  const contrast = parseLuminancePercent(luminance, "contrast");
  if (brightness === undefined && contrast === undefined) {
    return;
  }
  return {
    ...brightness === undefined ? {} : { brightness },
    ...contrast === undefined ? {} : { contrast }
  };
}
function extractBlipRId(blip) {
  if (!blip) {
    return;
  }
  return relationshipIdOf(getAttribute(blip, "r", "embed")) ?? relationshipIdOf(getAttribute(blip, null, "embed")) ?? relationshipIdOf(getAttribute(blip, "r", "link"));
}
function findPictureTransform(container) {
  const spPr = findByFullName(findPictureElement(container), "pic:spPr");
  return findByFullName(spPr, "a:xfrm");
}
function normalizeMediaPath(targetPath) {
  if (!targetPath) {
    return targetPath;
  }
  let normalized = targetPath.replace(/^\/+/u, "");
  if (!normalized.startsWith("word/")) {
    normalized = `word/${normalized}`;
  }
  return normalized;
}
function getMimeType(path) {
  const ext = path.split(".").pop()?.toLowerCase() ?? "";
  const mimeTypes = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    bmp: "image/bmp",
    tiff: "image/tiff",
    tif: "image/tiff",
    webp: "image/webp",
    svg: "image/svg+xml",
    emf: "image/x-emf",
    wmf: "image/x-wmf"
  };
  return mimeTypes[ext] ?? "application/octet-stream";
}
function resolveImageData(rId, rels, media) {
  const resolved = resolveRelationshipIdOfType(rels, rId, RELATIONSHIP_TYPES.image);
  if (resolved.status !== "resolved") {
    return {};
  }
  const targetPath = resolved.relationship.target;
  if (!targetPath) {
    return {};
  }
  const normalizedPath = normalizeMediaPath(targetPath);
  const filename = targetPath.split("/").pop();
  const findMediaCaseInsensitive = (map, searchPath) => {
    const lowerPath = searchPath.toLowerCase();
    for (const [key, value] of map.entries()) {
      if (key.toLowerCase() === lowerPath) {
        return value;
      }
    }
    return;
  };
  if (media) {
    const mediaFile = findMediaCaseInsensitive(media, normalizedPath);
    if (mediaFile) {
      const src = mediaFile.dataUrl || mediaFile.base64;
      return {
        ...src !== undefined ? { src } : {},
        mimeType: mediaFile.mimeType,
        ...filename !== undefined ? { filename } : {}
      };
    }
    const altPath = targetPath.replace(/^\/+/u, "");
    const altMediaFile = findMediaCaseInsensitive(media, altPath);
    if (altMediaFile) {
      const src = altMediaFile.dataUrl || altMediaFile.base64;
      return {
        ...src !== undefined ? { src } : {},
        mimeType: altMediaFile.mimeType,
        ...filename !== undefined ? { filename } : {}
      };
    }
    const withWordPrefix = `word/${altPath}`;
    const prefixedMediaFile = findMediaCaseInsensitive(media, withWordPrefix);
    if (prefixedMediaFile) {
      const src = prefixedMediaFile.dataUrl || prefixedMediaFile.base64;
      return {
        ...src !== undefined ? { src } : {},
        mimeType: prefixedMediaFile.mimeType,
        ...filename !== undefined ? { filename } : {}
      };
    }
  }
  return {
    mimeType: getMimeType(targetPath),
    ...filename !== undefined ? { filename } : {}
  };
}
var imageDerivedFactsOf = ({
  id,
  pictureNames,
  imageData
}) => ({
  ...id ? { id } : {},
  ...Object.keys(pictureNames).length > 0 ? { pictureNames } : {},
  ...imageData.mimeType ? { mimeType: imageData.mimeType } : {},
  ...imageData.filename ? { filename: imageData.filename } : {}
});
function parseInline(inlineEl, rels, media) {
  const extent = findDrawingChild(inlineEl, "extent");
  const size = parseExtent(extent);
  const effectExtent = findDrawingChild(inlineEl, "effectExtent");
  const padding = parseDrawingEffectExtent(effectExtent);
  const docPr = findDrawingChild(inlineEl, "docPr");
  const props = parseDocProps(docPr);
  const frameLocks = parseGraphicFrameLocks(inlineEl);
  const pictureNames = parseNonVisualDrawingNames(findPictureNonVisualProps(inlineEl));
  const blipFill = findBlipFillElement(inlineEl);
  const blip = blipFill ? findByFullName(blipFill, "a:blip") : null;
  const rId = extractBlipRId(blip);
  const crop = parseImageCrop(blipFill);
  const opacity = parseImageOpacity(blip);
  const effects = parseImageLuminance(blip);
  const imageData = resolveImageData(rId, rels, media);
  const xfrm = findPictureTransform(inlineEl);
  const transform = parseTransform(xfrm);
  const wrap = parseInlineWrap(inlineEl);
  const image = {
    type: "image",
    ...rId === undefined ? {} : { rId },
    size,
    wrap
  };
  Object.assign(image, imageDerivedFactsOf({ id: props.id, pictureNames, imageData }));
  if (props.name !== undefined) {
    image.docPrName = props.name;
  }
  if (props.alt !== undefined) {
    image.alt = props.alt;
  }
  if (props.title !== undefined) {
    image.title = props.title;
  }
  if (props.decorative !== undefined) {
    image.decorative = props.decorative;
  }
  if (props.hidden !== undefined) {
    image.hidden = props.hidden;
  }
  if (props.docPrExtensions !== undefined) {
    image.docPrExtensions = props.docPrExtensions;
  }
  const safeSrc = sanitizeImageSrc(imageData.src);
  if (safeSrc) {
    image.src = safeSrc;
  }
  if (padding) {
    image.padding = padding;
  }
  if (transform) {
    image.transform = transform;
  }
  if (crop) {
    image.crop = crop;
  }
  if (opacity !== undefined) {
    image.opacity = opacity;
  }
  if (effects !== undefined) {
    image.effects = effects;
  }
  if (frameLocks) {
    image.frameLocks = frameLocks;
  }
  Object.assign(image, safeDocPrLinks({ props, rels }));
  return image;
}
function parseAnchor(anchorEl, rels, media) {
  const extent = findDrawingChild(anchorEl, "extent");
  const size = parseExtent(extent);
  const effectExtent = findDrawingChild(anchorEl, "effectExtent");
  const padding = parseDrawingEffectExtent(effectExtent);
  const docPr = findDrawingChild(anchorEl, "docPr");
  const props = parseDocProps(docPr);
  const frameLocks = parseGraphicFrameLocks(anchorEl);
  const pictureNames = parseNonVisualDrawingNames(findPictureNonVisualProps(anchorEl));
  const behindDoc = parseAnchorBehindDoc(anchorEl);
  const anchor = parseDrawingAnchor(anchorEl);
  const anchorDistT = parseNumericAttribute(anchorEl, null, "distT");
  const anchorDistB = parseNumericAttribute(anchorEl, null, "distB");
  const anchorDistL = parseNumericAttribute(anchorEl, null, "distL");
  const anchorDistR = parseNumericAttribute(anchorEl, null, "distR");
  const anchorDistances = {
    ...anchorDistT != null ? { distT: anchorDistT } : {},
    ...anchorDistB != null ? { distB: anchorDistB } : {},
    ...anchorDistL != null ? { distL: anchorDistL } : {},
    ...anchorDistR != null ? { distR: anchorDistR } : {}
  };
  const anchorEffectExtent = parseDrawingEffectExtent(effectExtent);
  const wrap = parseWrapElement({
    wrapEl: findWrapElement(anchorEl),
    behindDoc,
    anchorDistances,
    ...anchorEffectExtent === undefined ? {} : { anchorEffectExtent }
  });
  const posH = findDrawingChild(anchorEl, "positionH");
  const posV = findDrawingChild(anchorEl, "positionV");
  const horizontal = parsePositionH(posH);
  const vertical = parsePositionV(posV);
  let position;
  if (horizontal || vertical) {
    position = {
      horizontal: horizontal ?? { relativeTo: "column" },
      vertical: vertical ?? { relativeTo: "paragraph" }
    };
  }
  const blipFill = findBlipFillElement(anchorEl);
  const blip = blipFill ? findByFullName(blipFill, "a:blip") : null;
  const rId = extractBlipRId(blip);
  const crop = parseImageCrop(blipFill);
  const opacity = parseImageOpacity(blip);
  const effects = parseImageLuminance(blip);
  const imageData = resolveImageData(rId, rels, media);
  const xfrm = findPictureTransform(anchorEl);
  const transform = parseTransform(xfrm);
  const image = {
    type: "image",
    ...rId === undefined ? {} : { rId },
    size,
    wrap
  };
  Object.assign(image, imageDerivedFactsOf({ id: props.id, pictureNames, imageData }));
  if (props.name !== undefined) {
    image.docPrName = props.name;
  }
  if (props.alt !== undefined) {
    image.alt = props.alt;
  }
  if (props.title !== undefined) {
    image.title = props.title;
  }
  if (props.decorative !== undefined) {
    image.decorative = props.decorative;
  }
  if (props.hidden !== undefined) {
    image.hidden = props.hidden;
  }
  if (props.docPrExtensions !== undefined) {
    image.docPrExtensions = props.docPrExtensions;
  }
  const safeSrc = sanitizeImageSrc(imageData.src);
  if (safeSrc) {
    image.src = safeSrc;
  }
  if (position) {
    image.position = position;
  }
  if (padding) {
    image.padding = padding;
  }
  if (transform) {
    image.transform = transform;
  }
  if (crop) {
    image.crop = crop;
  }
  if (opacity !== undefined) {
    image.opacity = opacity;
  }
  if (effects !== undefined) {
    image.effects = effects;
  }
  if (frameLocks) {
    image.frameLocks = frameLocks;
  }
  if (anchor !== undefined) {
    image.anchor = anchor;
  }
  Object.assign(image, safeDocPrLinks({ props, rels }));
  return image;
}
function parseDrawing(drawingEl, rels, media) {
  if (isTextBoxDrawing(drawingEl)) {
    return null;
  }
  const inline = findDrawingChild(drawingEl, "inline");
  if (inline) {
    return parseInline(inline, rels, media);
  }
  const anchor = findDrawingChild(drawingEl, "anchor");
  return anchor ? parseAnchor(anchor, rels, media) : null;
}
function parseImage(node, rels, media) {
  return parseDrawing(node, rels, media);
}
function isInlineImage(image) {
  return image.wrap.type === "inline";
}
function isFloatingImage(image) {
  return image.wrap.type !== "inline";
}
function isBehindText(image) {
  return image.wrap.type === "behind";
}
function isInFrontOfText(image) {
  return image.wrap.type === "inFront";
}
function getImageWidthPx(image) {
  return emuToPixels(image.size.width);
}
function getImageHeightPx(image) {
  return emuToPixels(image.size.height);
}
function getImageDimensionsPx(image) {
  return {
    width: emuToPixels(image.size.width),
    height: emuToPixels(image.size.height)
  };
}
function hasAltText(image) {
  return !!image.alt && image.alt.trim().length > 0;
}
function isDecorativeImage(image) {
  return image.decorative === true;
}
function getWrapDistancesPx(image) {
  return {
    top: emuToPixels(image.wrap.distT),
    bottom: emuToPixels(image.wrap.distB),
    left: emuToPixels(image.wrap.distL),
    right: emuToPixels(image.wrap.distR)
  };
}
function needsTextWrapping(image) {
  const wrapTypes = ["square", "tight", "through", "topAndBottom"];
  return wrapTypes.includes(image.wrap.type);
}
export {
  DECORATIVE_EXTENSION_URI,
  DECORATIVE_NAMESPACE,
  getImageDimensionsPx,
  getImageHeightPx,
  getImageWidthPx,
  getWrapDistancesPx,
  hasAltText,
  imageDerivedFactsOf,
  isBehindText,
  isDecorativeImage,
  isFloatingImage,
  isInFrontOfText,
  isInlineImage,
  needsTextWrapping,
  parseDrawing,
  parseImage,
  resolveImageData
};
