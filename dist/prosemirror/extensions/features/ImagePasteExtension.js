// src/prosemirror/extensions/features/ImagePasteExtension.ts
import { Plugin, TextSelection } from "prosemirror-state";
import { FOLIO_INSERTED_PICTURE_FRAME_LOCKS } from "../../../docx/graphicFrameLocks.js";
import { getStandaloneClipboardImageFiles } from "../../../utils/clipboardFiles.js";
import { isSafeImageFile } from "../../../utils/imageValidation.js";
import { sanitizeImageSrc } from "../../../utils/sanitizeImageSrc.js";
import { createExtension } from "../create.js";
var MAX_INLINE_IMAGE_WIDTH = 612;
async function readFileAsDataUrl(file) {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader;
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", () => reject(reader.error ?? new Error("Failed to read image file")));
    reader.readAsDataURL(file);
  });
}
async function loadImageSize(src) {
  return await new Promise((resolve, reject) => {
    const safeSrc = sanitizeImageSrc(src);
    if (!safeSrc) {
      reject(new Error("Rejected unsafe image source"));
      return;
    }
    const img = new Image;
    img.addEventListener("load", () => resolve({ width: img.naturalWidth || 1, height: img.naturalHeight || 1 }));
    img.addEventListener("error", () => reject(new Error("Failed to load pasted image")));
    img.src = safeSrc;
  });
}
async function insertImageFiles(view, files) {
  const imageType = view.state.schema.nodes["image"];
  if (!imageType) {
    return;
  }
  let insertPos = view.state.selection.from;
  for (const file of files) {
    if (!await isSafeImageFile(file)) {
      continue;
    }
    let dataUrl;
    try {
      const rawDataUrl = await readFileAsDataUrl(file);
      const safeSrc = sanitizeImageSrc(rawDataUrl);
      if (!safeSrc) {
        continue;
      }
      dataUrl = safeSrc;
    } catch {
      continue;
    }
    let naturalWidth;
    let naturalHeight;
    try {
      const size = await loadImageSize(dataUrl);
      naturalWidth = size.width;
      naturalHeight = size.height;
    } catch {
      naturalWidth = 1;
      naturalHeight = 1;
    }
    let width = naturalWidth;
    let height = naturalHeight;
    if (width > MAX_INLINE_IMAGE_WIDTH) {
      const scale = MAX_INLINE_IMAGE_WIDTH / width;
      width = MAX_INLINE_IMAGE_WIDTH;
      height = Math.max(1, Math.round(height * scale));
    }
    const imageNode = imageType.create({
      src: dataUrl,
      alt: file.name,
      width,
      height,
      rId: `rId_img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      wrapType: "inline",
      displayMode: "inline",
      frameLocks: FOLIO_INSERTED_PICTURE_FRAME_LOCKS
    });
    const tr = view.state.tr.insert(insertPos, imageNode);
    insertPos += imageNode.nodeSize;
    tr.setSelection(TextSelection.create(tr.doc, insertPos));
    view.dispatch(tr.scrollIntoView());
  }
  view.focus();
}
var ImagePasteExtension = createExtension({
  name: "imagePaste",
  onSchemaReady(_ctx) {
    const plugin = new Plugin({
      props: {
        handleDOMEvents: {
          paste(view, event) {
            const imageFiles = getStandaloneClipboardImageFiles(event.clipboardData);
            if (imageFiles.length === 0) {
              return false;
            }
            if (!view.state.schema.nodes["image"]) {
              return false;
            }
            event.preventDefault();
            insertImageFiles(view, imageFiles).catch(() => {});
            return true;
          }
        }
      }
    });
    return { plugins: [plugin] };
  }
});
export {
  ImagePasteExtension
};
