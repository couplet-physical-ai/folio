// src/prosemirror/commands/lineBoundary.ts
import { Selection, TextSelection } from "prosemirror-state";
var moveToLineBoundary = (direction, extend) => (state, dispatch, view) => {
  if (view === undefined)
    return false;
  const selection = view.dom.ownerDocument.getSelection();
  if (selection === null || typeof selection.modify !== "function")
    return false;
  const { focusNode } = selection;
  if (focusNode === null || !view.dom.contains(focusNode))
    return false;
  selection.modify(extend ? "extend" : "move", direction, "lineboundary");
  const moved = selection.focusNode;
  if (moved === null || !view.dom.contains(moved))
    return false;
  let head;
  try {
    head = view.posAtDOM(moved, selection.focusOffset);
  } catch {
    return false;
  }
  if (dispatch === undefined)
    return true;
  const { doc } = state;
  const anchor = extend ? state.selection.anchor : head;
  let next;
  try {
    next = TextSelection.create(doc, anchor, head);
  } catch {
    next = extend ? TextSelection.between(doc.resolve(anchor), doc.resolve(head)) : Selection.near(doc.resolve(head));
  }
  dispatch(state.tr.setSelection(next).scrollIntoView());
  return true;
};
export {
  moveToLineBoundary
};
