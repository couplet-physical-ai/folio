// src/prosemirror/commands/replaceRangeText.ts
import { withCanonicalCommand } from "../canonicalCommands.js";
import { deleteSelectionAsSuggestion } from "../suggestionCommands.js";
var replaceRangeText = ({
  from,
  to,
  text
}) => withCanonicalCommand((state, dispatch) => {
  if (from > to || to > state.doc.content.size)
    return false;
  if (from === to && text === "")
    return false;
  if (!dispatch)
    return true;
  const { selection } = state;
  if (text === "" && selection.from === from && selection.to === to && deleteSelectionAsSuggestion(state, dispatch))
    return true;
  dispatch(text === "" ? state.tr.delete(from, to) : state.tr.insertText(text, from, to));
  return true;
}, () => from === to && text === "" ? [] : [{ type: "replaceText", from, to, text }]);
var replaceRangesText = (ranges, text) => {
  const [only] = ranges;
  if (only !== undefined && ranges.length === 1)
    return replaceRangeText({ ...only, text });
  return withCanonicalCommand((state, dispatch) => {
    if (ranges.length === 0 || ranges.some(({ from, to }) => from > to || to > state.doc.content.size))
      return false;
    if (!dispatch)
      return true;
    const transaction = state.tr;
    for (const { from, to } of ranges)
      if (text === "")
        transaction.delete(from, to);
      else
        transaction.insertText(text, from, to);
    dispatch(transaction);
    return true;
  }, () => ranges.map(({ from, to }) => ({
    type: "replaceText",
    from,
    to,
    text
  })));
};
export {
  replaceRangeText,
  replaceRangesText
};
