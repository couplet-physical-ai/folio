// src/prosemirror/canonicalSelectionRange.ts
import { AllSelection, Selection } from "prosemirror-state";
import { CellSelection } from "prosemirror-tables";
var canonicalContentPosition = (doc, position) => {
  if (position === 0)
    return Selection.atStart(doc).from;
  if (position === doc.content.size)
    return Selection.atEnd(doc).to;
  return position;
};
var canonicalSelectionRange = ({
  doc,
  selection
}) => {
  if (selection instanceof CellSelection) {
    throw new TypeError("A cell selection has no canonical linear range.");
  }
  if (selection instanceof AllSelection) {
    return {
      from: canonicalContentPosition(doc, selection.from),
      to: canonicalContentPosition(doc, selection.to)
    };
  }
  return { from: selection.from, to: selection.to };
};
var canonicalCellSelectionRanges = (selection) => {
  const ranges = [];
  selection.forEachCell((cell, cellPosition) => {
    cell.descendants((node, position) => {
      if (!node.isTextblock)
        return true;
      ranges.push({
        from: cellPosition + 1 + position + 1,
        to: cellPosition + 1 + position + 1 + node.content.size
      });
      return false;
    });
  });
  return ranges.toSorted((left, right) => left.from - right.from);
};
var canonicalSelectionRanges = (state) => state.selection instanceof CellSelection ? canonicalCellSelectionRanges(state.selection) : [canonicalSelectionRange(state)];
export {
  canonicalCellSelectionRanges,
  canonicalContentPosition,
  canonicalSelectionRange,
  canonicalSelectionRanges
};
