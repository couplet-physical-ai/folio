// src/controller/layoutSession.ts
import { ParagraphBlockCache } from "../layout-bridge/convert/paragraphBlockCache.js";
var createLayoutSession = () => ({
  artifacts: null,
  lastEditorState: null,
  lastPmDoc: null,
  lastMeasureInputs: null,
  lastTemplatePreview: { entries: [], hidden: [], mode: "plain" },
  lastNoteFields: null,
  paragraphBlocks: new ParagraphBlockCache
});
export {
  createLayoutSession
};
