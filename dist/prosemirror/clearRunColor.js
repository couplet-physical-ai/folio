// src/prosemirror/clearRunColor.ts
import { getDocumentStyleResolver } from "./plugins/documentStyles.js";
import {
  applyMarksToRunFormattingRepresentation,
  selectRunFormattingCarrierRepresentations
} from "./runFormattingInlineCarriers.js";
import {
  readAuthoredRunFormatting,
  reconcileRunFormattingMarks
} from "./runFormattingReconciliation.js";
import { paragraphRunStyleContextAt } from "./runStyleFormatting.js";
var clearRunColor = () => (state, dispatch) => {
  if (!dispatch)
    return true;
  const styleResolver = getDocumentStyleResolver(state);
  const tr = state.tr;
  const { from, to, empty } = state.selection;
  const clearedMarks = (node, position) => {
    const context = paragraphRunStyleContextAt({
      doc: state.doc,
      pos: position,
      styleResolver
    });
    const { color: _color, ...authoredFormatting } = readAuthoredRunFormatting({
      context,
      marks: node.marks,
      styleResolver
    });
    return reconcileRunFormattingMarks({
      authoredFormatting,
      context,
      node,
      styleResolver
    });
  };
  if (empty) {
    const node = state.schema.text(" ", state.storedMarks ?? state.selection.$from.marks());
    tr.setStoredMarks(clearedMarks(node, from));
  } else {
    for (const representation of selectRunFormattingCarrierRepresentations({
      doc: state.doc,
      from,
      to
    })) {
      const marks = clearedMarks(representation.node, representation.position);
      applyMarksToRunFormattingRepresentation({ tr, representation, marks });
    }
  }
  dispatch(tr.scrollIntoView());
  return true;
};
export {
  clearRunColor
};
