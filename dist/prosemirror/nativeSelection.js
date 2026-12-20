// src/prosemirror/nativeSelection.ts
import { Plugin, TextSelection } from "prosemirror-state";
import { moveToLineBoundary } from "./commands/lineBoundary.js";
import { executeEditorCommand } from "./executeEditorCommand.js";
var adoptNativeSelection = (view) => {
  if (view.composing || view.isDestroyed)
    return;
  const { selection } = view.state;
  const native = view.dom.ownerDocument.getSelection();
  const follows = selection instanceof TextSelection || native?.isCollapsed === true;
  if (!follows || !native?.anchorNode || !native.focusNode || !view.dom.contains(native.anchorNode) || !view.dom.contains(native.focusNode))
    return;
  const anchor = view.posAtDOM(native.anchorNode, native.anchorOffset);
  const head = view.posAtDOM(native.focusNode, native.focusOffset);
  if (anchor === selection.anchor && head === selection.head)
    return;
  const { doc } = view.state;
  if (!doc.resolve(anchor).parent.inlineContent || !doc.resolve(head).parent.inlineContent)
    return;
  view.dispatch(view.state.tr.setSelection(TextSelection.create(doc, anchor, head)));
};
var isCompositionKeyDown = (event) => event.isComposing || event.key === "Process";
var NAVIGATION_KEY = /^(?:Arrow|Home$|End$|Page)/u;
var isLineEdgeKey = (event) => (event.key === "Home" || event.key === "End") && !event.ctrlKey && !event.metaKey && !event.altKey;
var createNativeNavigationPlugin = () => new Plugin({
  view: (view) => {
    const owner = view.dom.ownerDocument;
    const global = owner.defaultView;
    let navigating = false;
    const keydown = (event) => {
      navigating = !isCompositionKeyDown(event) && NAVIGATION_KEY.test(event.key);
      if (!navigating || event.defaultPrevented || !isLineEdgeKey(event))
        return;
      const move = moveToLineBoundary(event.key === "Home" ? "backward" : "forward", event.shiftKey);
      if (executeEditorCommand(view, move))
        event.preventDefault();
    };
    const settle = () => {
      navigating = false;
    };
    const follow = () => {
      if (navigating && view.hasFocus())
        adoptNativeSelection(view);
    };
    view.dom.addEventListener("keydown", keydown);
    view.dom.addEventListener("keyup", settle);
    view.dom.addEventListener("blur", settle);
    global?.addEventListener("selectionchange", follow, true);
    return {
      destroy: () => {
        view.dom.removeEventListener("keydown", keydown);
        view.dom.removeEventListener("keyup", settle);
        view.dom.removeEventListener("blur", settle);
        global?.removeEventListener("selectionchange", follow, true);
      }
    };
  }
});
var nativeRange = (view) => {
  const native = view.dom.ownerDocument.getSelection();
  return native !== null && native.rangeCount > 0 ? native.getRangeAt(0) : null;
};
var textCaretOf = (view) => {
  const { selection } = view.state;
  if (!selection.empty)
    return null;
  const before = view.domAtPos(selection.from, -1);
  const { node, offset } = before.node.nodeType === before.node.TEXT_NODE ? before : view.domAtPos(selection.from, 1);
  return node.nodeType === node.TEXT_NODE ? { node, offset } : null;
};
var createNativeSelectionRefreshPlugin = () => new Plugin({
  view: (view) => {
    let held = nativeRange(view);
    const owner = view.dom.ownerDocument;
    const hold = () => {
      held = nativeRange(view);
    };
    owner.addEventListener("selectionchange", hold);
    return {
      destroy: () => owner.removeEventListener("selectionchange", hold),
      update: (current, previous) => {
        const native = current.dom.ownerDocument.getSelection();
        const range = nativeRange(current);
        if (native !== null && range !== null && current.state.doc !== previous.doc && !current.composing && current.hasFocus() && current.dom.contains(range.startContainer) && current.dom.contains(range.endContainer)) {
          const stale = range === held;
          const caret = native.isCollapsed ? textCaretOf(current) : null;
          const { anchorNode, anchorOffset, focusNode, focusOffset } = native;
          if (caret !== null && (stale || anchorNode !== caret.node || anchorOffset !== caret.offset)) {
            native.removeAllRanges();
            native.collapse(caret.node, caret.offset);
          } else if (caret === null && stale && anchorNode && focusNode) {
            native.removeAllRanges();
            native.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
          }
        }
        held = nativeRange(current);
      }
    };
  }
});
export {
  adoptNativeSelection,
  createNativeNavigationPlugin,
  createNativeSelectionRefreshPlugin,
  isCompositionKeyDown,
  textCaretOf
};
