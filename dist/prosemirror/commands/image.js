// src/prosemirror/commands/image.ts
import { Result, TaggedError } from "better-result";
import { FOLIO_INSERTED_PICTURE_FRAME_LOCKS } from "../../docx/graphicFrameLocks.js";
import { wrapPolygonFor } from "../../docx/wrapPolygon.js";
import {
  IMAGE_HORIZONTAL_ALIGNMENT_VALUES,
  IMAGE_HORIZONTAL_RELATIVE_TO_VALUES,
  IMAGE_VERTICAL_ALIGNMENT_VALUES,
  IMAGE_VERTICAL_RELATIVE_TO_VALUES
} from "../../types/documentEnumValues.js";
import { isSafeImageFile } from "../../utils/imageValidation.js";
import { sanitizeImageSrc } from "../../utils/sanitizeImageSrc.js";
import { expectImageAttrs, mergeImageAttrs } from "../attrs/index.js";
import {
  authoredTransformAttrs,
  readAuthoredTransform
} from "../authoredTransformAttrs.js";
import { editableImageAt } from "../imageCommit.js";
var resolveImageWrap = (wrapType) => {
  switch (wrapType) {
    case "inline":
      return { wrapType: "inline", displayMode: "inline", cssFloat: undefined };
    case "square":
    case "tight":
    case "through":
      return { wrapType, displayMode: "float", cssFloat: "left" };
    case "topAndBottom":
      return {
        wrapType: "topAndBottom",
        displayMode: "block",
        cssFloat: undefined
      };
    case "behind":
    case "inFront":
      return { wrapType, displayMode: "float", cssFloat: "none" };
    case "wrapLeft":
    case "squareRight":
      return { wrapType: "square", displayMode: "float", cssFloat: "right" };
    case "wrapRight":
    case "squareLeft":
      return { wrapType: "square", displayMode: "float", cssFloat: "left" };
    default:
      return null;
  }
};
var QUARTER_TURN = 90;
var FULL_TURN = 360;
var withinOneTurn = (degrees) => (degrees % FULL_TURN + FULL_TURN) % FULL_TURN;
var computeImageTransform = (current, action) => {
  const rotation = current?.rotation ?? 0;
  switch (action) {
    case "rotateCW":
      return { ...current, rotation: withinOneTurn(rotation + QUARTER_TURN) };
    case "rotateCCW":
      return { ...current, rotation: withinOneTurn(rotation - QUARTER_TURN) };
    case "flipH":
      return { ...current, flipH: current?.flipH !== true };
    case "flipV":
      return { ...current, flipV: current?.flipV !== true };
    default: {
      const exhaustive = action;
      return exhaustive;
    }
  }
};
var isOneOf = (value, values) => value !== undefined && values.some((allowed) => allowed === value);
var normalizeImageHorizontalPosition = (data) => {
  if (!data) {
    return;
  }
  if (!isOneOf(data.relativeTo, IMAGE_HORIZONTAL_RELATIVE_TO_VALUES)) {
    return;
  }
  const align = isOneOf(data.align, IMAGE_HORIZONTAL_ALIGNMENT_VALUES) ? data.align : undefined;
  return {
    relativeTo: data.relativeTo,
    ...typeof data.posOffset === "number" ? { posOffset: data.posOffset } : {},
    ...align ? { align } : {}
  };
};
var normalizeImageVerticalPosition = (data) => {
  if (!data) {
    return;
  }
  if (!isOneOf(data.relativeTo, IMAGE_VERTICAL_RELATIVE_TO_VALUES)) {
    return;
  }
  const align = isOneOf(data.align, IMAGE_VERTICAL_ALIGNMENT_VALUES) ? data.align : undefined;
  return {
    relativeTo: data.relativeTo,
    ...typeof data.posOffset === "number" ? { posOffset: data.posOffset } : {},
    ...align ? { align } : {}
  };
};
var constrainImageSize = (width, height) => {
  const maxWidth = 612;
  if (width <= maxWidth) {
    return { width, height };
  }
  const scale = maxWidth / width;
  return {
    width: maxWidth,
    height: Math.max(1, Math.round(height * scale))
  };
};
var applyImageWrapType = (view, pos, wrapType) => {
  const node = editableImageAt(view, pos);
  if (!node) {
    return false;
  }
  const resolved = resolveImageWrap(wrapType);
  if (!resolved) {
    return false;
  }
  const authoredPolygon = expectImageAttrs(node).wrapPolygon;
  const tr = view.state.tr.setNodeMarkup(pos, undefined, mergeImageAttrs(node, {
    wrapType: resolved.wrapType,
    displayMode: resolved.displayMode,
    cssFloat: resolved.cssFloat,
    wrapPolygon: wrapPolygonFor(resolved.wrapType, authoredPolygon) ?? authoredPolygon
  }));
  view.dispatch(tr.scrollIntoView());
  return true;
};
var applyImageTransform = (view, pos, action) => {
  const node = editableImageAt(view, pos);
  if (!node) {
    return false;
  }
  const transform = computeImageTransform(readAuthoredTransform(expectImageAttrs(node)), action);
  const tr = view.state.tr.setNodeMarkup(pos, undefined, mergeImageAttrs(node, authoredTransformAttrs(transform)));
  view.dispatch(tr.scrollIntoView());
  return true;
};
var applyImagePosition = (view, pos, data) => {
  const node = editableImageAt(view, pos);
  if (!node) {
    return false;
  }
  const attrs = expectImageAttrs(node);
  const horizontal = normalizeImageHorizontalPosition(data.horizontal);
  const vertical = normalizeImageVerticalPosition(data.vertical);
  const tr = view.state.tr.setNodeMarkup(pos, undefined, mergeImageAttrs(node, {
    position: horizontal || vertical ? {
      ...horizontal ? { horizontal } : {},
      ...vertical ? { vertical } : {}
    } : undefined,
    distTop: data.distTop ?? attrs.distTop,
    distBottom: data.distBottom ?? attrs.distBottom,
    distLeft: data.distLeft ?? attrs.distLeft,
    distRight: data.distRight ?? attrs.distRight
  }));
  view.dispatch(tr.scrollIntoView());
  return true;
};
var applyImageProperties = (view, pos, data) => {
  const node = editableImageAt(view, pos);
  if (!node) {
    return false;
  }
  const tr = view.state.tr.setNodeMarkup(pos, undefined, mergeImageAttrs(node, {
    alt: data.alt,
    borderWidth: data.borderWidth,
    borderColor: data.borderColor,
    borderStyle: data.borderStyle
  }));
  view.dispatch(tr.scrollIntoView());
  return true;
};
var insertImageFromFile = async (view, file, onInserted) => {
  const read = await readImageFile(file);
  if (read.isErr()) {
    return read;
  }
  const { src: dataUrl, width, height } = read.value;
  const constrained = constrainImageSize(width, height);
  const imageType = view.state.schema.nodes["image"];
  if (!imageType) {
    return Result.ok(false);
  }
  const imageNode = imageType.create({
    src: dataUrl,
    docPrName: file.name,
    alt: file.name,
    width: constrained.width,
    height: constrained.height,
    rId: `rId_img_${Date.now()}`,
    wrapType: "inline",
    displayMode: "inline",
    frameLocks: FOLIO_INSERTED_PICTURE_FRAME_LOCKS
  });
  const { from } = view.state.selection;
  const tr = view.state.tr.insert(from, imageNode);
  view.dispatch(tr.scrollIntoView());
  onInserted();
  return Result.ok(true);
};
var replaceImageFromFile = async (view, pos, file) => {
  if (!editableImageAt(view, pos)) {
    return Result.ok(false);
  }
  const read = await readImageFile(file);
  if (read.isErr()) {
    return read;
  }
  const { src, ...loaded } = read.value;
  const node = editableImageAt(view, pos);
  if (!node) {
    return Result.ok(false);
  }
  const { width = loaded.width, height = loaded.height } = expectImageAttrs(node);
  const scale = Math.min(width / loaded.width, height / loaded.height);
  const tr = view.state.tr.setNodeMarkup(pos, undefined, mergeImageAttrs(node, {
    src,
    width: Math.round(loaded.width * scale),
    height: Math.round(loaded.height * scale),
    rId: `rId_img_${Date.now()}`
  }));
  view.dispatch(tr.scrollIntoView());
  return Result.ok(true);
};
var ImageFileErrorBase = TaggedError("ImageFileError");

class ImageFileError extends ImageFileErrorBase {
}
var UNSHOWN_IMAGE_MESSAGE = "The image file is not a picture the editor can show; choose another image file.";
var unreadableImageFile = (file) => (cause) => cause instanceof ImageFileError ? cause : new ImageFileError({
  message: `The image file "${file.name}" could not be read; pick it again or choose another file.`,
  cause
});
var readImageFile = async (file) => {
  const safe = await Result.tryPromise({
    try: () => isSafeImageFile(file),
    catch: unreadableImageFile(file)
  });
  if (safe.isErr())
    return safe;
  if (!safe.value)
    return Result.err(new ImageFileError({ message: UNSHOWN_IMAGE_MESSAGE }));
  return Result.tryPromise({
    try: async () => {
      const src = await readFileAsDataUrl(file);
      return { src, ...await loadImageDimensions(src) };
    },
    catch: unreadableImageFile(file)
  });
};
function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader;
    reader.addEventListener("load", () => {
      resolve(typeof reader.result === "string" ? reader.result : "");
    });
    reader.addEventListener("error", () => {
      reject(new ImageFileError({
        message: `The image file "${file.name}" could not be read; pick it again or choose another file.`,
        cause: reader.error
      }));
    });
    reader.readAsDataURL(file);
  });
}
function loadImageDimensions(src) {
  return new Promise((resolve, reject) => {
    const safeSrc = sanitizeImageSrc(src);
    if (!safeSrc) {
      reject(new ImageFileError({ message: UNSHOWN_IMAGE_MESSAGE }));
      return;
    }
    const img = new Image;
    img.addEventListener("load", () => {
      resolve({
        width: img.naturalWidth || 1,
        height: img.naturalHeight || 1
      });
    });
    img.addEventListener("error", () => {
      reject(new ImageFileError({
        message: "The image file could not be decoded; it may be damaged. Choose another file."
      }));
    });
    img.src = safeSrc;
  });
}
export {
  ImageFileError,
  applyImagePosition,
  applyImageProperties,
  applyImageTransform,
  applyImageWrapType,
  computeImageTransform,
  constrainImageSize,
  insertImageFromFile,
  normalizeImageHorizontalPosition,
  normalizeImageVerticalPosition,
  replaceImageFromFile,
  resolveImageWrap
};
