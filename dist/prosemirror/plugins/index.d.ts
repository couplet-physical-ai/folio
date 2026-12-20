/**
 * ProseMirror Plugins
 *
 * Selection tracker plugin for the DOCX editor.
 * Keymap plugins are now provided by the extension system.
 */
export { createSelectionTrackerPlugin, extractSelectionContext, getSelectionContext, selectionTrackerKey, } from "./selectionTracker.js";
export type { SelectionContext, SelectionChangeCallback, } from "./selectionTracker.js";
export { documentStylesKey, createDocumentStylesPlugin, getDocumentStyleResolver, getDocumentBuiltInStyles, } from "./documentStyles.js";
