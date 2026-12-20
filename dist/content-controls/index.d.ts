/**
 * Headless API for working with block-level content controls.
 *
 * Pure functions over the `Document` model. Use these directly for
 * automation, AI-driven template filling, or to read the document outside
 * a mounted editor. The ProseMirror editor-ref methods (commit 8) wrap
 * these helpers with transactions so writes are undoable.
 */
export { ContentControlBoundError, ContentControlLockedError, ContentControlTypeError, } from "./errors.js";
export type { ContentControlFilter, ContentControlMatch, } from "./findContentControls.js";
export { findContentControl, findContentControls, getContentControlText, } from "./findContentControls.js";
export type { SetContentControlContentInput, SetContentControlValueInput, } from "./mutateContentControls.js";
export { removeContentControl, setContentControlContent, setContentControlValue, } from "./mutateContentControls.js";
