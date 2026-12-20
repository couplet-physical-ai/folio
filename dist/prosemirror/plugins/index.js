// src/prosemirror/plugins/index.ts
import {
  documentStylesKey,
  createDocumentStylesPlugin,
  getDocumentStyleResolver,
  getDocumentBuiltInStyles
} from "./documentStyles.js";
import {
  createSelectionTrackerPlugin,
  extractSelectionContext,
  getSelectionContext,
  selectionTrackerKey
} from "./selectionTracker.js";
export {
  createDocumentStylesPlugin,
  createSelectionTrackerPlugin,
  documentStylesKey,
  extractSelectionContext,
  getDocumentBuiltInStyles,
  getDocumentStyleResolver,
  getSelectionContext,
  selectionTrackerKey
};
