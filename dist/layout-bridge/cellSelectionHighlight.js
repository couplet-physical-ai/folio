// src/layout-bridge/cellSelectionHighlight.ts
import { readPaintedStart } from "../utils/paintedPositions.js";
function applyCellSelectionHighlight(pagesContainer, state, options = {}) {
  const scope = options.scope ?? "body";
  const scopeClass = scope === "body" ? "layout-page-content" : `layout-page-${scope}`;
  const scopeSelector = `.${scopeClass} .layout-table-cell`;
  const prevSelected = pagesContainer.querySelectorAll(`.${scopeClass} .layout-table-cell-selected`);
  for (const el of Array.from(prevSelected)) {
    el.classList.remove("layout-table-cell-selected");
  }
  const sel = state.selection;
  const isCellSel = "$anchorCell" in sel && typeof sel.forEachCell === "function";
  if (!isCellSel || !sel.forEachCell)
    return;
  const selectedRanges = [];
  sel.forEachCell((node, pos) => {
    selectedRanges.push([pos, pos + node.nodeSize]);
  });
  const allCells = pagesContainer.querySelectorAll(scopeSelector);
  for (const cellEl of Array.from(allCells)) {
    const pmPos = readPaintedStart(cellEl);
    if (pmPos === undefined)
      continue;
    for (const [start, end] of selectedRanges) {
      if (pmPos >= start && pmPos < end) {
        cellEl.classList.add("layout-table-cell-selected");
        break;
      }
    }
  }
}
export {
  applyCellSelectionHighlight
};
