// src/docx/imageRawXml.ts
import { DRAWING_RAW_XML_MODES } from "@stll/docx-core/model";
import { canonicalJson } from "../utils/canonicalJson.js";
var DRAWING_RAW_XML_MODE_ALLOWS_DIRECT_EDIT = {
  [DRAWING_RAW_XML_MODES.PRESERVE_ONLY]: false,
  [DRAWING_RAW_XML_MODES.PREVIEW_ONLY]: false
};
var allowsDirectDrawingEdit = (mode) => mode === undefined || DRAWING_RAW_XML_MODE_ALLOWS_DIRECT_EDIT[mode];
var isDrawingRawXmlMode = (value) => typeof value === "string" && value in DRAWING_RAW_XML_MODE_ALLOWS_DIRECT_EDIT;
var EDITED_PREVIEW_FINGERPRINT = "editedPreview";
var editableImageProjection = ({
  id: _id,
  rId: _rId,
  src: _src,
  mimeType: _mimeType,
  filename: _filename,
  ...image
}) => image;
var imageRawXmlFingerprint = (image) => canonicalJson(editableImageProjection(image));
var modelAgreesWithRawXml = (drawing) => drawing.rawImageFingerprint === undefined || drawing.rawImageFingerprint === imageRawXmlFingerprint(drawing.image);
var canReplayEditableImageRawXml = (drawing) => {
  switch (drawing.rawXmlMode) {
    case DRAWING_RAW_XML_MODES.PRESERVE_ONLY:
    case DRAWING_RAW_XML_MODES.PREVIEW_ONLY:
      return true;
    case undefined:
      return modelAgreesWithRawXml(drawing);
    default: {
      const exhaustive = drawing;
      return exhaustive;
    }
  }
};
var DRAWING_SAFETY_CLASSES = {
  NATIVE: "native",
  REPLAYABLE: "replayable",
  OPAQUE: "opaque"
};
var canRegenerateDrawing = (drawing) => drawing.image.rId !== undefined;
var classifyDrawingSafety = (drawing) => {
  if (drawing.rawXml === undefined) {
    return DRAWING_SAFETY_CLASSES.NATIVE;
  }
  switch (drawing.rawXmlMode) {
    case DRAWING_RAW_XML_MODES.PRESERVE_ONLY:
      return DRAWING_SAFETY_CLASSES.REPLAYABLE;
    case DRAWING_RAW_XML_MODES.PREVIEW_ONLY:
      return modelAgreesWithRawXml(drawing) ? DRAWING_SAFETY_CLASSES.REPLAYABLE : DRAWING_SAFETY_CLASSES.OPAQUE;
    case undefined:
      if (modelAgreesWithRawXml(drawing)) {
        return DRAWING_SAFETY_CLASSES.REPLAYABLE;
      }
      return canRegenerateDrawing(drawing) ? DRAWING_SAFETY_CLASSES.NATIVE : DRAWING_SAFETY_CLASSES.OPAQUE;
    default: {
      const exhaustive = drawing;
      return exhaustive;
    }
  }
};
export {
  DRAWING_SAFETY_CLASSES,
  EDITED_PREVIEW_FINGERPRINT,
  allowsDirectDrawingEdit,
  canReplayEditableImageRawXml,
  classifyDrawingSafety,
  imageRawXmlFingerprint,
  isDrawingRawXmlMode
};
