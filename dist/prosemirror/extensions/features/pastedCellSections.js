// src/prosemirror/extensions/features/pastedCellSections.ts
import { Fragment, Slice } from "prosemirror-model";
import { sectionPropertiesOf } from "../../sectionCarrier.js";
var isCell = (node) => {
  const role = node.type.spec["tableRole"];
  return role === "cell" || role === "header_cell";
};
var isInCell = ({ $from }) => {
  if ($from.nodeAfter !== null && isCell($from.nodeAfter))
    return true;
  for (let depth = $from.depth;depth > 0; depth -= 1)
    if (isCell($from.node(depth)))
      return true;
  return false;
};
var withoutSections = (node, inCell) => {
  if (node.type.name === "paragraph")
    return inCell && sectionPropertiesOf(node) !== null ? node.type.create({ ...node.attrs, _sectionProperties: null }, node.content, node.marks) : node;
  if (node.isLeaf || node.isTextblock)
    return node;
  const content = withoutSectionsIn(node.content, inCell || isCell(node));
  return content === node.content ? node : node.copy(content);
};
var withoutSectionsIn = (fragment, inCell) => {
  let changed = false;
  const nodes = [];
  fragment.forEach((node) => {
    const next = withoutSections(node, inCell);
    changed ||= next !== node;
    nodes.push(next);
  });
  return changed ? Fragment.from(nodes) : fragment;
};
var cellSectionsIn = (doc) => {
  const found = [];
  const visit = (parent, start, inCell) => {
    parent.forEach((node, offset) => {
      const position = start + offset;
      if (node.type.name === "paragraph") {
        const record = inCell ? sectionPropertiesOf(node) : null;
        if (record !== null)
          found.push({ position, record });
        return;
      }
      if (!node.isLeaf && !node.isTextblock)
        visit(node, position + 1, inCell || isCell(node));
    });
  };
  visit(doc, 0, false);
  return found;
};
var droppedCellSections = (transactions, before, after) => {
  if (!transactions.some((transaction) => transaction.docChanged && transaction.getMeta("uiEvent") === "drop"))
    return [];
  const held = new Set(cellSectionsIn(before).map(({ record }) => record));
  return cellSectionsIn(after).filter(({ record }) => !held.has(record)).map(({ position }) => position);
};
var withoutPastedCellSections = (slice, view) => {
  const content = withoutSectionsIn(slice.content, view.dragging === null && isInCell(view.state.selection));
  return content === slice.content ? slice : new Slice(content, slice.openStart, slice.openEnd);
};
export {
  droppedCellSections,
  withoutPastedCellSections
};
