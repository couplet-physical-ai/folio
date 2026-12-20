// src/markdown/images.ts
import { bytesToBase64 } from "../utils/base64.js";
var MIME_TO_EXT = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/webp": "webp",
  "image/tiff": "tiff",
  "image/bmp": "bmp",
  "image/x-emf": "emf",
  "image/x-wmf": "wmf"
};
function extFor(mimeType, fallback) {
  return MIME_TO_EXT[mimeType] ?? fallback;
}
function toUint8(data) {
  if (data instanceof Uint8Array) {
    return data;
  }
  return new Uint8Array(data);
}
function registerImage(ctx, media, image, paraId) {
  const existing = ctx.imagesByPath.get(media.path);
  if (existing) {
    return existing;
  }
  ctx.imageCounter += 1;
  const ext = extFor(media.mimeType, "png");
  const meta = {
    paraId,
    index: ctx.imageCounter,
    originalPath: media.path,
    mimeType: media.mimeType,
    alt: image?.alt ?? image?.title ?? image?.filename
  };
  const virtualPath = ctx.opts.imagePath ? ctx.opts.imagePath(meta) : defaultVirtualPath(meta, ext);
  const data = toUint8(media.data);
  const base64 = media.base64 ?? bytesToBase64(data);
  const dataUrl = media.dataUrl ?? `data:${media.mimeType};base64,${base64}`;
  const ref = { ...meta, data, base64, dataUrl, virtualPath };
  ctx.images.set(virtualPath, ref);
  ctx.imagesByPath.set(media.path, ref);
  return ref;
}
function defaultVirtualPath(meta, ext) {
  if (meta.paraId) {
    return `./images/${meta.paraId}-img${meta.index}.${ext}`;
  }
  return `./images/img${meta.index}.${ext}`;
}
export {
  registerImage
};
