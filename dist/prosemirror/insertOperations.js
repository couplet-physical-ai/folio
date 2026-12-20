// src/prosemirror/insertOperations.ts
import {
  ImageFileError,
  insertImageFromFile
} from "./commands/image.js";
import {
  generateTableOfContents,
  insertPageBreak,
  insertTable
} from "./commands/index.js";
import { executeEditorCommand } from "./executeEditorCommand.js";
function insertTableInView(view, rows, columns) {
  return executeEditorCommand(view, insertTable(rows, columns));
}
function insertPageBreakInView(view) {
  return executeEditorCommand(view, insertPageBreak);
}
function insertTableOfContentsInView(view, options) {
  return executeEditorCommand(view, generateTableOfContents(options));
}
export {
  ImageFileError,
  insertImageFromFile,
  insertPageBreakInView,
  insertTableInView,
  insertTableOfContentsInView
};
