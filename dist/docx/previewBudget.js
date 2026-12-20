// src/docx/previewBudget.ts
var SVG_PREVIEW_DATA_URL_PREFIX = "data:image/svg+xml;charset=utf-8,";
var svgPreviewDataUrl = (svg) => `${SVG_PREVIEW_DATA_URL_PREFIX}${encodeURIComponent(svg)}`;
var MEBIBYTE = 1024 * 1024;
var SVG_PREVIEW_PACKAGE_CHARACTERS = 8 * MEBIBYTE;
var PREVIEW_KINDS = {
  vmlShape: {
    backing: "source",
    mimeType: "image/svg+xml",
    filename: "vml-shape-preview.svg",
    srcPrefix: SVG_PREVIEW_DATA_URL_PREFIX,
    maxPackageCharacters: SVG_PREVIEW_PACKAGE_CHARACTERS
  },
  wpGroup: {
    backing: "source",
    mimeType: "image/svg+xml",
    filename: "wordprocessing-group.svg",
    srcPrefix: SVG_PREVIEW_DATA_URL_PREFIX,
    maxPackageCharacters: SVG_PREVIEW_PACKAGE_CHARACTERS
  },
  smartArt: {
    backing: "descriptor"
  }
};
var createPackagePreviewBudget = () => {
  const entries = [];
  const registered = new WeakSet;
  const released = new WeakSet;
  const release = (value, seen) => {
    if (value === null || typeof value !== "object" || seen.has(value) || value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
      return;
    }
    seen.add(value);
    if (registered.has(value)) {
      released.add(value);
      return;
    }
    for (const child of value instanceof Map ? value.values() : Object.values(value)) {
      release(child, seen);
    }
  };
  return {
    ledger: {
      svgImage: (kind, svg, frame) => {
        const { srcPrefix, mimeType, filename } = PREVIEW_KINDS[kind];
        const image = {
          type: "image",
          src: `${srcPrefix}${encodeURIComponent(svg)}`,
          mimeType,
          filename,
          ...frame
        };
        entries.push({ kind, image });
        registered.add(image);
        return image;
      },
      release: (discarded) => {
        release(discarded, new WeakSet);
      }
    },
    enforce: (overrides = {}) => {
      const remaining = new Map;
      for (const { kind, image } of entries) {
        if (image.src === undefined || released.has(image)) {
          continue;
        }
        const left = remaining.get(kind) ?? Math.max(0, overrides[kind] ?? PREVIEW_KINDS[kind].maxPackageCharacters);
        if (image.src.length <= left) {
          remaining.set(kind, left - image.src.length);
        } else {
          remaining.set(kind, 0);
          delete image.src;
        }
      }
    }
  };
};
var standalonePreviewLedger = () => createPackagePreviewBudget().ledger;
export {
  createPackagePreviewBudget,
  standalonePreviewLedger,
  svgPreviewDataUrl
};
