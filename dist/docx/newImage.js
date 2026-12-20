// src/docx/newImage.ts
var SYNTHETIC_IMAGE_RID_PREFIX = "rId_img_";
var isNewDataUrlDrawing = (content) => content.type === "drawing" && (!content.rawXml || content.image.rId?.startsWith(SYNTHETIC_IMAGE_RID_PREFIX) === true) && content.image.src?.startsWith("data:") === true && (!content.image.rId || content.image.rId.startsWith(SYNTHETIC_IMAGE_RID_PREFIX));
export {
  isNewDataUrlDrawing
};
