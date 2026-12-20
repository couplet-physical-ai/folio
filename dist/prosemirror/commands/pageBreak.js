// src/prosemirror/commands/pageBreak.ts
import { CellSelection } from "prosemirror-tables";
import { withCanonicalCommand } from "../canonicalCommands.js";
import { canonicalSelectionRange } from "../canonicalSelectionRange.js";
import { pageBreakRunParagraphProjectionDisposition } from "../pageBreakRunProjection.js";
var UNSUPPORTED_PAGE_BREAK_RUN_ANCESTORS = new Set([
  "tableCell",
  "tableHeader",
  "textBox"
]);
var hasTextBoxAnchorAtOrAfter = (paragraph, contentStart, position) => {
  let found = false;
  paragraph.descendants((descendant, offset) => {
    if (descendant.type.name === "textBoxAnchor" && contentStart + offset >= position) {
      found = true;
      return false;
    }
    return !found;
  });
  return found;
};
var insertPageBreakCommand = (state, dispatch) => {
  const { schema } = state;
  const pageBreakRunType = schema.nodes["pageBreakRun"];
  const { $from } = state.selection;
  if (!pageBreakRunType || !state.selection.empty || !$from.parent.isTextblock) {
    return false;
  }
  for (let depth = $from.depth;depth >= 0; depth--) {
    if (UNSUPPORTED_PAGE_BREAK_RUN_ANCESTORS.has($from.node(depth).type.name)) {
      return false;
    }
  }
  if ($from.parent.type.name !== "paragraph" || pageBreakRunParagraphProjectionDisposition($from.parent).status === "approximate" || hasTextBoxAnchorAtOrAfter($from.parent, $from.start(), $from.pos)) {
    return false;
  }
  if (dispatch) {
    const pageBreak = pageBreakRunType.create();
    dispatch(state.tr.replaceSelectionWith(pageBreak).scrollIntoView());
  }
  return true;
};
var insertPageBreak = withCanonicalCommand(insertPageBreakCommand, (state) => !(state.selection instanceof CellSelection) && insertPageBreakCommand(state) ? [
  {
    type: "insertBreak",
    ...canonicalSelectionRange(state),
    breakType: "page"
  }
] : []);
export {
  insertPageBreak
};
