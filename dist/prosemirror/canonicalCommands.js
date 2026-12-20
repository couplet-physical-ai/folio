// src/prosemirror/canonicalCommands.ts
import { canonicalSelectionRanges } from "./canonicalSelectionRange.js";
var descriptors = new WeakMap;
var withCanonicalCommand = (command, descriptor) => {
  descriptors.set(command, descriptor);
  return command;
};
var historyCommands = new WeakMap;
var withCanonicalHistory = (command, direction) => {
  historyCommands.set(command, direction);
  return command;
};
var getCanonicalHistoryDirection = (command) => historyCommands.get(command);
var getCanonicalCommandIntents = (command, state) => descriptors.get(command)?.(state);
var canonicalRunFormatting = (state, patch) => canonicalSelectionRanges(state).map(({ from, to }) => ({
  type: "formatRun",
  from,
  to,
  patch
}));
var canonicalParagraphFormatting = (state, patch) => {
  const intents = [];
  state.doc.nodesBetween(state.selection.from, state.selection.to, (node, position) => {
    if (node.type.name !== "paragraph")
      return;
    intents.push({
      type: "formatParagraph",
      at: position + 1,
      patch: typeof patch === "function" ? patch(node) : patch
    });
  });
  return intents;
};
var withCanonicalParagraphFormatting = (command, patch) => withCanonicalCommand(command, (state) => canonicalParagraphFormatting(state, patch));
var withCanonicalStartParagraphFormatting = (command, patch) => withCanonicalCommand(command, (state) => {
  const paragraph = state.selection.$from.parent;
  if (paragraph.type.name !== "paragraph")
    return [];
  return canonicalParagraphFormatting(state, patch(paragraph));
});
export {
  canonicalRunFormatting,
  getCanonicalCommandIntents,
  getCanonicalHistoryDirection,
  withCanonicalCommand,
  withCanonicalHistory,
  withCanonicalParagraphFormatting,
  withCanonicalStartParagraphFormatting
};
