// src/prosemirror/commands/deleteBesideInlineAnchor.ts
import { EditorState, TextSelection } from "prosemirror-state";
import { isInlineAnchor } from "../extensions/nodes/inlineAnchorDom.js";
var characterLength = (text, backward) => {
  const segments = [...new Intl.Segmenter().segment(text)];
  const segment = backward ? segments.at(-1) : segments.at(0);
  return segment?.segment.length ?? 1;
};
var deleteBesideInlineAnchor = (join, direction) => (state, dispatch, view) => {
  const { selection, doc } = state;
  if (!(selection instanceof TextSelection) || !selection.empty) {
    return false;
  }
  const backward = direction === "backward";
  const adjacent = (position) => {
    const $position = doc.resolve(position);
    return backward ? $position.nodeBefore : $position.nodeAfter;
  };
  let cursor = selection.from;
  for (let node = adjacent(cursor);node && isInlineAnchor(node); node = adjacent(cursor)) {
    cursor += backward ? -node.nodeSize : node.nodeSize;
  }
  if (cursor === selection.from)
    return false;
  const next = adjacent(cursor);
  if (!next) {
    const atEdge = EditorState.create({
      doc,
      selection: TextSelection.create(doc, cursor)
    });
    return join(atEdge, dispatch, view);
  }
  const size = next.isText ? characterLength(next.text ?? "", backward) : next.nodeSize;
  dispatch?.(state.tr.delete(backward ? cursor - size : cursor, backward ? cursor : cursor + size).scrollIntoView());
  return true;
};
export {
  deleteBesideInlineAnchor
};
