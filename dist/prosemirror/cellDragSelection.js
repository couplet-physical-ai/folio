// src/prosemirror/cellDragSelection.ts
import { CellSelection } from "prosemirror-tables";
var CELL_SELECT_OVERFLOW_PX = 5;
function findCellPosFromPmPos(view, pmPos) {
  try {
    const $pos = view.state.doc.resolve(pmPos);
    for (let d = $pos.depth;d > 0; d--) {
      const node = $pos.node(d);
      if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
        return $pos.before(d);
      }
    }
  } catch {}
  return null;
}
function applyCellSelection(view, anchorCellPos, headCellPos) {
  try {
    const $a = view.state.doc.resolve(anchorCellPos);
    const $h = view.state.doc.resolve(headCellPos);
    view.dispatch(view.state.tr.setSelection(new CellSelection($a, $h)));
    return true;
  } catch {
    return false;
  }
}
function createCellDragTracker() {
  let anchorCellPos = null;
  let cellDragging = false;
  return {
    begin(cellPos) {
      anchorCellPos = cellPos;
      cellDragging = false;
    },
    update(view, pmPos, _clientX) {
      if (anchorCellPos === null)
        return false;
      if (cellDragging) {
        const cur = findCellPosFromPmPos(view, pmPos);
        if (cur !== null) {
          applyCellSelection(view, anchorCellPos, cur);
          return true;
        }
      }
      const cur = findCellPosFromPmPos(view, pmPos);
      if (cur !== null && cur !== anchorCellPos) {
        cellDragging = true;
        applyCellSelection(view, anchorCellPos, cur);
        return true;
      }
      return false;
    },
    end() {
      cellDragging = false;
    },
    get isCellDragging() {
      return cellDragging;
    }
  };
}
export {
  CELL_SELECT_OVERFLOW_PX,
  applyCellSelection,
  createCellDragTracker,
  findCellPosFromPmPos
};
