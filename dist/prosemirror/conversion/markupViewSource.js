// src/prosemirror/conversion/markupViewSource.ts
var markupViewSources = new WeakMap;
var markupViewStateSources = new WeakMap;
var retainMarkupViewSource = (before, after) => {
  const source = markupViewStateSources.get(before) ?? markupViewSources.get(before.doc);
  if (source !== undefined)
    markupViewStateSources.set(after, source);
};
export {
  markupViewSources,
  markupViewStateSources,
  retainMarkupViewSource
};
