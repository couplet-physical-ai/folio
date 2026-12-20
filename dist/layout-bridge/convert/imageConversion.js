// src/layout-bridge/convert/imageConversion.ts
import { expectImageAttrs } from "../../prosemirror/attrs/index.js";
import { cssBorderStyleOf } from "../../utils/borderCss.js";
import { sanitizeImageSrc } from "../../utils/sanitizeImageSrc.js";
import { nextBlockId } from "./flowConversionShared.js";
function constrainImageToPage(width, height, pageContentHeight) {
  if (!pageContentHeight || height <= pageContentHeight) {
    return { width, height };
  }
  const scale = pageContentHeight / height;
  return { width: Math.round(width * scale), height: pageContentHeight };
}
function buildImageRun(attrs, constrained, pmStart, pmEnd, trackedChange, forceLayoutInCell) {
  const run = {
    kind: "image",
    src: attrs.src,
    ...attrs.preview ? { preview: attrs.preview } : {},
    width: constrained.width,
    height: constrained.height,
    pmStart,
    pmEnd
  };
  if (attrs.alt !== undefined) {
    run.alt = attrs.alt;
  }
  if (attrs.transform !== undefined) {
    run.transform = attrs.transform;
  }
  if (attrs.opacity != null) {
    run.opacity = attrs.opacity;
  }
  if (attrs.brightness != null) {
    run.brightness = attrs.brightness;
  }
  if (attrs.contrast != null) {
    run.contrast = attrs.contrast;
  }
  if (attrs.wrapType !== undefined) {
    run.wrapType = attrs.wrapType;
  }
  if (attrs.displayMode !== undefined) {
    run.displayMode = attrs.displayMode;
  }
  if (attrs.cssFloat !== undefined) {
    run.cssFloat = attrs.cssFloat;
  }
  if (attrs.distTop !== undefined) {
    run.distTop = attrs.distTop;
  }
  if (attrs.distBottom !== undefined) {
    run.distBottom = attrs.distBottom;
  }
  if (attrs.distLeft !== undefined) {
    run.distLeft = attrs.distLeft;
  }
  if (attrs.distRight !== undefined) {
    run.distRight = attrs.distRight;
  }
  if (attrs._docxObjectPreview === true) {
    run.exactLineHeight = true;
  }
  if (attrs.cropTop != null) {
    run.cropTop = attrs.cropTop;
  }
  if (attrs.cropRight != null) {
    run.cropRight = attrs.cropRight;
  }
  if (attrs.cropBottom != null) {
    run.cropBottom = attrs.cropBottom;
  }
  if (attrs.cropLeft != null) {
    run.cropLeft = attrs.cropLeft;
  }
  if (attrs.borderWidth != null) {
    run.borderWidth = attrs.borderWidth;
  }
  if (attrs.borderColor) {
    run.borderColor = attrs.borderColor;
  }
  const runBorderStyle = cssBorderStyleOf(attrs.borderStyle);
  if (runBorderStyle) {
    run.borderStyle = runBorderStyle;
  }
  if (attrs.position !== undefined) {
    run.position = attrs.position;
  }
  if (forceLayoutInCell) {
    run.layoutInCell = true;
  } else if (attrs.anchor?.layoutInCell !== undefined) {
    run.layoutInCell = attrs.anchor.layoutInCell;
  }
  if (trackedChange?.isInsertion) {
    run.isInsertion = true;
  }
  if (trackedChange?.isDeletion) {
    run.isDeletion = true;
  }
  if (trackedChange?.changeAuthor !== undefined) {
    run.changeAuthor = trackedChange.changeAuthor;
  }
  if (trackedChange?.changeDate !== undefined) {
    run.changeDate = trackedChange.changeDate;
  }
  if (trackedChange?.changeRevisionId !== undefined) {
    run.changeRevisionId = trackedChange.changeRevisionId;
  }
  return run;
}
var hasRelationshipBackedImageBox = (attrs) => typeof attrs.rId === "string" && attrs.rId.trim().length > 0 && typeof attrs.width === "number" && Number.isFinite(attrs.width) && attrs.width >= 0 && typeof attrs.height === "number" && Number.isFinite(attrs.height) && attrs.height >= 0;
var hasPaintableImageSource = (attrs) => attrs.preview !== undefined || sanitizeImageSrc(attrs.src) !== undefined;
function convertImage(node, startPos, pageContentHeight) {
  const attrs = expectImageAttrs(node);
  if (!hasPaintableImageSource(attrs) && !hasRelationshipBackedImageBox(attrs)) {
    return;
  }
  const wrapType = attrs.wrapType;
  const shouldAnchor = wrapType === "behind" || wrapType === "inFront";
  const constrained = constrainImageToPage(attrs.width ?? 100, attrs.height ?? 100, pageContentHeight);
  const imgBlock = {
    kind: "image",
    id: nextBlockId(),
    src: attrs.src,
    ...attrs.preview ? { preview: attrs.preview } : {},
    width: constrained.width,
    height: constrained.height,
    pmStart: startPos,
    pmEnd: startPos + node.nodeSize
  };
  if (attrs.alt) {
    imgBlock.alt = attrs.alt;
  }
  if (attrs.transform) {
    imgBlock.transform = attrs.transform;
  }
  if (attrs.opacity != null) {
    imgBlock.opacity = attrs.opacity;
  }
  if (attrs.brightness != null) {
    imgBlock.brightness = attrs.brightness;
  }
  if (attrs.contrast != null) {
    imgBlock.contrast = attrs.contrast;
  }
  if (shouldAnchor) {
    const anchor = {
      isAnchored: true,
      behindDoc: wrapType === "behind"
    };
    if (attrs.distLeft !== undefined) {
      anchor.offsetH = attrs.distLeft;
    }
    if (attrs.distTop !== undefined) {
      anchor.offsetV = attrs.distTop;
    }
    imgBlock.anchor = anchor;
  }
  if (attrs.hlinkHref) {
    imgBlock.hlinkHref = attrs.hlinkHref;
  }
  if (attrs.cropTop != null) {
    imgBlock.cropTop = attrs.cropTop;
  }
  if (attrs.cropRight != null) {
    imgBlock.cropRight = attrs.cropRight;
  }
  if (attrs.cropBottom != null) {
    imgBlock.cropBottom = attrs.cropBottom;
  }
  if (attrs.cropLeft != null) {
    imgBlock.cropLeft = attrs.cropLeft;
  }
  if (attrs.borderWidth != null) {
    imgBlock.borderWidth = attrs.borderWidth;
  }
  if (attrs.borderColor) {
    imgBlock.borderColor = attrs.borderColor;
  }
  const imageBorderStyle = cssBorderStyleOf(attrs.borderStyle);
  if (imageBorderStyle) {
    imgBlock.borderStyle = imageBorderStyle;
  }
  return imgBlock;
}
export {
  buildImageRun,
  constrainImageToPage,
  convertImage,
  hasPaintableImageSource,
  hasRelationshipBackedImageBox
};
