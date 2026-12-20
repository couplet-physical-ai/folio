// src/prosemirror/commands/rulerParagraph.ts
import { executeEditorCommand } from "../executeEditorCommand.js";
import {
  removeTabStop,
  setIndentFirstLine,
  setIndentLeft,
  setIndentRight
} from "./paragraph.js";
var rulerParagraphCommand = (edit) => {
  switch (edit.type) {
    case "indentLeft":
      return setIndentLeft(edit.twips);
    case "indentRight":
      return setIndentRight(edit.twips);
    case "indentFirstLine":
      return edit.twips < 0 ? setIndentFirstLine(-edit.twips, true) : setIndentFirstLine(edit.twips, false);
    case "removeTabStop":
      return removeTabStop(edit.position);
  }
};
var applyRulerParagraphEdit = (view, edit) => executeEditorCommand(view, rulerParagraphCommand(edit));
export {
  applyRulerParagraphEdit,
  rulerParagraphCommand
};
