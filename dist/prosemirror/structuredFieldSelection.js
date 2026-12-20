// src/prosemirror/structuredFieldSelection.ts
import {
  NodeSelection,
  TextSelection
} from "prosemirror-state";
var STRUCTURED_FIELD_NODE_NAME = "structuredField";
var fieldAround = ($pos) => {
  for (let depth = 1;depth <= $pos.depth; depth += 1) {
    if ($pos.node(depth).type.name === STRUCTURED_FIELD_NODE_NAME)
      return { before: $pos.before(depth), after: $pos.after(depth) };
  }
  return;
};
var isInsideField = (doc, position) => fieldAround(doc.resolve(position)) !== undefined;
var nearerEdge = ({ before, after }, position) => position - before < after - position ? before : after;
var rangeOutsideFields = (doc, { from, to }) => {
  const start = fieldAround(doc.resolve(from));
  if (from === to) {
    const at = start === undefined ? from : nearerEdge(start, from);
    return { from: at, to: at };
  }
  const end = fieldAround(doc.resolve(to));
  return { from: start?.before ?? from, to: end?.after ?? to };
};
var edgePassedTo = ({ before, after }, { from, to }) => {
  if (from === before && to === before + 1)
    return after;
  if (from === after && to === after - 1)
    return before;
  return;
};
var selectionOutsideFields = ({ doc, selection }, previous) => {
  if (selection instanceof NodeSelection) {
    const field = fieldAround(selection.$from);
    return field === undefined ? undefined : NodeSelection.create(doc, field.before);
  }
  if (!(selection instanceof TextSelection))
    return;
  const { $anchor, $head, anchor, head, empty } = selection;
  const anchorField = fieldAround($anchor);
  const headField = fieldAround($head);
  if (anchorField === undefined && headField === undefined)
    return;
  const withinOne = !empty && anchorField?.before === headField?.before;
  const passedTo = headField === undefined || withinOne || previous.doc !== doc ? undefined : edgePassedTo(headField, { from: previous.selection.head, to: head });
  if (empty && headField !== undefined)
    return TextSelection.create(doc, passedTo ?? nearerEdge(headField, head));
  const forward = anchor <= head;
  return TextSelection.create(doc, (forward ? anchorField?.before : anchorField?.after) ?? anchor, passedTo ?? (forward ? headField?.after : headField?.before) ?? head);
};
export {
  STRUCTURED_FIELD_NODE_NAME,
  isInsideField,
  rangeOutsideFields,
  selectionOutsideFields
};
