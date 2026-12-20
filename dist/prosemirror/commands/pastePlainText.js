// src/prosemirror/commands/pastePlainText.ts
import { Fragment, Slice } from "prosemirror-model";
import { dispatchClipboardIntent } from "../clipboardIntent.js";
import { pasteAsSuggestion } from "../suggestionCommands.js";
var PARAGRAPH_BREAK = /(?:\r\n?|\n)+/;
var CLIPBOARD_READ_ERROR_EVENT = "folio:clipboard-read-error";
function buildPlainTextSlice(text, schema) {
  const paragraphType = schema.nodes["paragraph"];
  if (!paragraphType) {
    return text ? new Slice(Fragment.from(schema.text(text)), 0, 0) : Slice.empty;
  }
  const paragraphs = text.split(PARAGRAPH_BREAK).map((block) => paragraphType.create(null, block ? schema.text(block) : null));
  return Slice.maxOpen(Fragment.fromArray(paragraphs));
}
var pastePlainTextSlice = (view, slice) => {
  if (dispatchClipboardIntent(view, slice) !== undefined)
    return;
  if (pasteAsSuggestion(view, slice))
    return;
  view.dispatch(view.state.tr.replaceSelection(slice).scrollIntoView().setMeta("paste", true).setMeta("uiEvent", "paste"));
};
var pasteWithoutFormatting = (state, dispatch, view) => {
  if (typeof navigator === "undefined" || !navigator.clipboard?.readText) {
    return false;
  }
  if (!dispatch) {
    return true;
  }
  if (!view) {
    return false;
  }
  const { schema } = state;
  navigator.clipboard.readText().then((text) => {
    if (!text || view.isDestroyed) {
      return;
    }
    pastePlainTextSlice(view, buildPlainTextSlice(text, schema));
    return;
  }).catch((error) => {
    if (typeof CustomEvent === "function" && !view.isDestroyed) {
      view.dom.dispatchEvent(new CustomEvent(CLIPBOARD_READ_ERROR_EVENT, {
        detail: { error },
        bubbles: true
      }));
    }
    return;
  });
  return true;
};
export {
  CLIPBOARD_READ_ERROR_EVENT,
  buildPlainTextSlice,
  pastePlainTextSlice,
  pasteWithoutFormatting
};
