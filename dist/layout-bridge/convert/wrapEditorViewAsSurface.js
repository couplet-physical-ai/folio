// src/layout-bridge/convert/wrapEditorViewAsSurface.ts
import { Selection, TextSelection } from "prosemirror-state";
function wrapEditorViewAsSurface(view, rId) {
  return {
    kind: "hf",
    rId,
    getState: () => view?.state ?? null,
    getView: () => view,
    focus: () => view?.focus(),
    isFocused: () => view?.hasFocus() ?? false,
    dispatch: (tr) => view?.dispatch(tr),
    setSelection(anchor, head) {
      if (!view) {
        return;
      }
      const { state, dispatch } = view;
      const docEnd = state.doc.content.size;
      const clampedAnchor = Math.max(0, Math.min(anchor, docEnd));
      const clampedHead = head === undefined ? clampedAnchor : Math.max(0, Math.min(head, docEnd));
      const $anchor = state.doc.resolve(clampedAnchor);
      const $head = state.doc.resolve(clampedHead);
      const selection = head === undefined ? Selection.near($anchor) : TextSelection.between($anchor, $head);
      dispatch(state.tr.setSelection(selection));
    }
  };
}
export {
  wrapEditorViewAsSurface
};
