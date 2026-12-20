// src/prosemirror/suggestionCommands.ts
import { createPluginKeyOwner } from "./pluginKeyOwner.js";
import { mintRevisionId } from "./plugins/revisionIds.js";
var SUGGESTION_META = "suggestionModeApplied";
var SUGGESTION_BYPASS_META = "suggestionModeBypass";
var SUGGESTED_TEXT_INPUT_META = "suggestionModeTextInput";
var suggestionModeKey = createPluginKeyOwner("suggestionMode");
var isSuggestionModeActive = (state) => suggestionModeKey.getState(state)?.active ?? false;
var makeMarkAttrs = ({
  author
}) => ({
  revisionId: mintRevisionId(),
  author,
  date: new Date().toISOString()
});
var makeRevisionInfo = (state) => {
  const mode = suggestionModeKey.getState(state);
  if (!mode?.active)
    return null;
  const { revisionId, author, date } = makeMarkAttrs(mode);
  return { id: revisionId, author, date };
};
var pasteAsSuggestion = (view, slice) => {
  const mode = suggestionModeKey.getState(view.state);
  return mode?.active ? mode.commands.paste(view, slice, mode) : false;
};
var suggestRangeDeletion = (range) => suggestionModeKey.getState(range.state)?.commands.deleteRange(range) ?? false;
var deleteSelectionAsSuggestion = (state, dispatch) => suggestionModeKey.getState(state)?.commands.deleteSelection(state, dispatch) ?? false;
export {
  SUGGESTED_TEXT_INPUT_META,
  SUGGESTION_BYPASS_META,
  SUGGESTION_META,
  deleteSelectionAsSuggestion,
  isSuggestionModeActive,
  makeMarkAttrs,
  makeRevisionInfo,
  pasteAsSuggestion,
  suggestRangeDeletion,
  suggestionModeKey
};
