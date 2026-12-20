// src/prosemirror/selectionMarks.ts
var UNDERLINE_MARK = "underline";
var HIDDEN_UNDERLINE_STYLE = "none";
var shouldReplaceMark = (current, incoming) => current.type.name === UNDERLINE_MARK && current.attrs["style"] === HIDDEN_UNDERLINE_STYLE && incoming.attrs["style"] !== HIDDEN_UNDERLINE_STYLE;
var collectMarksInRange = ({
  doc,
  from,
  to
}) => {
  const seen = new Map;
  doc.nodesBetween(from, to, (node) => {
    if (!node.isText) {
      return;
    }
    for (const mark of node.marks) {
      const name = mark.type.name;
      const current = seen.get(name);
      if (!current || shouldReplaceMark(current, mark)) {
        seen.set(name, mark);
      }
    }
  });
  return Array.from(seen.values());
};
export {
  collectMarksInRange
};
