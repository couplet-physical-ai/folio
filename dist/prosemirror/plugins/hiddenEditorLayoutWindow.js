// src/prosemirror/plugins/hiddenEditorLayoutWindow.ts
import { Plugin } from "prosemirror-state";
import { Decoration, DecorationSet } from "prosemirror-view";
import { createPluginKeyOwner } from "../pluginKeyOwner.js";
var HIDDEN_EDITOR_LAID_OUT_CLASS = "folio-hidden-laid-out";
var layoutWindowOwner = createPluginKeyOwner("hiddenEditorLayoutWindow");
var LAID_OUT = { class: HIDDEN_EDITOR_LAID_OUT_CLASS };
var blockIndexAt = (doc, position) => doc.resolve(position).index(0);
var windowOf = (state, previous, docChanged) => {
  const { doc } = state;
  if (doc.childCount === 0)
    return { first: 0, last: -1, decorations: DecorationSet.empty };
  let from = state.selection.from;
  let to = state.selection.to;
  for (const range of state.selection.ranges) {
    from = Math.min(from, range.$from.pos);
    to = Math.max(to, range.$to.pos);
  }
  const $from = doc.resolve(from);
  const first = Math.max(0, $from.index(0) - 1);
  const last = Math.min(doc.childCount - 1, blockIndexAt(doc, to) + 1);
  if (!docChanged && previous !== undefined && previous.first === first && previous.last === last)
    return previous;
  let index = $from.index(0);
  let position = $from.depth > 0 ? $from.before(1) : from;
  while (index > first) {
    index -= 1;
    position -= doc.child(index).nodeSize;
  }
  const decorations = [];
  for (;index <= last; index += 1) {
    const block = doc.child(index);
    decorations.push(Decoration.node(position, position + block.nodeSize, LAID_OUT));
    position += block.nodeSize;
  }
  return { first, last, decorations: DecorationSet.create(doc, decorations) };
};
var createHiddenEditorLayoutWindowPlugin = () => {
  const key = layoutWindowOwner.createKey();
  return new Plugin({
    key,
    state: {
      init: (_config, state) => windowOf(state, undefined, true),
      apply: (transaction, previous, _before, state) => transaction.docChanged || transaction.selectionSet ? windowOf(state, previous, transaction.docChanged) : previous
    },
    props: {
      decorations: (state) => key.getState(state)?.decorations
    }
  });
};
export {
  HIDDEN_EDITOR_LAID_OUT_CLASS,
  createHiddenEditorLayoutWindowPlugin
};
