// src/managers/EditorModeManager.ts
import { Subscribable } from "./Subscribable.js";
var DISPLAY_MODES = [
  "all-markup",
  "simple-markup",
  "no-markup",
  "original"
];
var READ_ONLY_REASON_MESSAGE_KEY = {
  "host-read-only": "readOnlyReason.hostReadOnly",
  "viewing-mode": "readOnlyReason.viewingMode",
  "review-display-mode": "readOnlyReason.reviewDisplayMode"
};
var REVIEW_VIEW_ACCESS = {
  "all-markup": "editable",
  "simple-markup": "read-only",
  "no-markup": "read-only",
  original: "read-only"
};
var getReviewViewReadOnlyReason = (displayMode) => REVIEW_VIEW_ACCESS[displayMode] === "read-only" ? "review-display-mode" : null;
var getEditorReadOnlyReason = ({
  editingMode,
  readOnlyProp,
  displayMode
}) => {
  const viewReason = getReviewViewReadOnlyReason(displayMode);
  if (viewReason)
    return viewReason;
  if (readOnlyProp)
    return "host-read-only";
  if (editingMode === "viewing")
    return "viewing-mode";
  return null;
};
var isReadOnlyMode = (editingMode, readOnlyProp) => readOnlyProp || editingMode === "viewing";
var isTrackChangesMode = (editingMode) => editingMode === "suggesting";
var toggledTrackChangesMode = (editingMode) => isTrackChangesMode(editingMode) ? "editing" : "suggesting";

class EditorModeManager extends Subscribable {
  constructor(initialEditingMode) {
    super({ editingMode: initialEditingMode, displayMode: "all-markup" });
  }
  setEditingMode(mode) {
    this.setSnapshot({ ...this.getSnapshot(), editingMode: mode });
  }
  setDisplayMode(mode) {
    this.setSnapshot({ ...this.getSnapshot(), displayMode: mode });
  }
}
export {
  DISPLAY_MODES,
  EditorModeManager,
  READ_ONLY_REASON_MESSAGE_KEY,
  getEditorReadOnlyReason,
  getReviewViewReadOnlyReason,
  isReadOnlyMode,
  isTrackChangesMode,
  toggledTrackChangesMode
};
