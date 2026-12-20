// src/canonical/canonicalSelection.ts
import { panic } from "better-result";
import {
  AllSelection,
  NodeSelection,
  TextSelection
} from "prosemirror-state";
import { CellSelection } from "prosemirror-tables";
var restoreCanonicalSelection = ({
  transaction,
  projection,
  selection,
  unavailable
}) => {
  switch (selection.type) {
    case "cell": {
      const anchor = projection.positionAt(selection.anchor, selection.anchorSeam);
      const head = projection.positionAt(selection.head, selection.headSeam);
      if (anchor.isErr() || head.isErr())
        return false;
      const cellPosition = (position) => {
        const resolved = transaction.doc.resolve(position);
        for (let depth = resolved.depth;depth > 0; depth--) {
          if (resolved.node(depth).type.spec["tableRole"] === "cell")
            return resolved.before(depth);
        }
        return;
      };
      const anchorCell = cellPosition(anchor.value);
      const headCell = cellPosition(head.value);
      if (anchorCell === undefined || headCell === undefined)
        return false;
      transaction.setSelection(CellSelection.create(transaction.doc, anchorCell, headCell));
      return true;
    }
    case "inlineNode": {
      const anchor = projection.positionAt(selection.anchor, selection.anchorSeam);
      const head = projection.positionAt(selection.head, selection.headSeam);
      if (anchor.isErr() || head.isErr())
        return false;
      const node = transaction.doc.nodeAt(anchor.value);
      if (!node?.isInline || !node.isAtom || !NodeSelection.isSelectable(node) || anchor.value + node.nodeSize !== head.value)
        return false;
      transaction.setSelection(NodeSelection.create(transaction.doc, anchor.value));
      return true;
    }
    case "all":
      transaction.setSelection(new AllSelection(transaction.doc));
      return true;
    case "text": {
      const anchor = projection.positionAt(selection.anchor, selection.anchorSeam);
      const head = projection.positionAt(selection.head, selection.headSeam);
      if (anchor.isOk() && head.isOk()) {
        transaction.setSelection(TextSelection.create(transaction.doc, anchor.value, head.value));
        return true;
      }
      switch (unavailable.type) {
        case "refuse":
          return false;
        case "near":
          transaction.setSelection(TextSelection.near(transaction.doc.resolve(Math.min(unavailable.anchor, transaction.doc.content.size))));
          return true;
        default: {
          const exhaustive = unavailable;
          return panic(`Unknown selection restoration policy: ${exhaustive}`);
        }
      }
    }
    default: {
      const exhaustive = selection.type;
      return panic(`Unknown canonical selection type: ${exhaustive}`);
    }
  }
};
export {
  restoreCanonicalSelection
};
