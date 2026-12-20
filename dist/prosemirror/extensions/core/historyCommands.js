// src/prosemirror/extensions/core/historyCommands.ts
import { redo, undo } from "prosemirror-history";
import { withCanonicalHistory } from "../../canonicalCommands.js";
var undoCommand = () => withCanonicalHistory(undo, "undo");
var redoCommand = () => withCanonicalHistory(redo, "redo");
var consumeHistoryShortcut = (command) => (state, dispatch, view) => {
  command(state, dispatch, view);
  return true;
};
var historyKeyboardShortcuts = {
  "Mod-z": consumeHistoryShortcut(undo),
  "Mod-y": consumeHistoryShortcut(redo),
  "Mod-Shift-z": consumeHistoryShortcut(redo)
};
export {
  historyKeyboardShortcuts,
  redoCommand,
  undoCommand
};
