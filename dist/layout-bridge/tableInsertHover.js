// src/layout-bridge/tableInsertHover.ts
import { readPaintedStart } from "../utils/paintedPositions.js";
var TABLE_INSERT_EDGE_PROXIMITY = 30;
var TABLE_INSERT_HIDE_DELAY_MS = 200;
var ROW_BUTTON_OFFSET_X = 24;
var ROW_BUTTON_OFFSET_Y = 10;
var COL_BUTTON_OFFSET_X = 10;
var COL_BUTTON_OFFSET_Y = 24;
function detectTableInsertHover(input) {
  const {
    mouseX,
    mouseY,
    pagesContainer,
    target,
    hfEditMode,
    edgeProximity = TABLE_INSERT_EDGE_PROXIMITY
  } = input;
  const tableSelector = ".layout-table";
  const rowSelector = ".layout-table-row";
  const cellSelector = ".layout-table-cell";
  const headerSelector = ".layout-page-header";
  const footerSelector = ".layout-page-footer";
  const tableIsActive = (t) => {
    const inHeader = !!t.closest(headerSelector);
    const inFooter = !!t.closest(footerSelector);
    if (!inHeader && !inFooter)
      return !hfEditMode;
    if (inHeader)
      return hfEditMode === "header";
    return hfEditMode === "footer";
  };
  let tableEl = target.closest(tableSelector);
  if (tableEl && !tableIsActive(tableEl))
    tableEl = null;
  if (!tableEl) {
    const tables = pagesContainer.querySelectorAll(tableSelector);
    for (const t of Array.from(tables)) {
      if (!tableIsActive(t))
        continue;
      const r = t.getBoundingClientRect();
      const nearLeft = mouseX >= r.left - edgeProximity && mouseX < r.left;
      const nearTop = mouseY >= r.top - edgeProximity && mouseY < r.top;
      const withinX = mouseX >= r.left - edgeProximity && mouseX <= r.right;
      const withinY = mouseY >= r.top - edgeProximity && mouseY <= r.bottom;
      if (nearLeft && withinY || nearTop && withinX) {
        tableEl = t;
        break;
      }
    }
  }
  if (!tableEl)
    return null;
  const tableRect = tableEl.getBoundingClientRect();
  const nearLeftEdge = mouseX < tableRect.left + edgeProximity && mouseX >= tableRect.left - edgeProximity;
  const nearTopEdge = mouseY < tableRect.top + edgeProximity && mouseY >= tableRect.top - edgeProximity;
  if (!nearLeftEdge && !nearTopEdge)
    return null;
  const rows = tableEl.querySelectorAll(`:scope > ${rowSelector}`);
  if (rows.length === 0)
    return null;
  const getCellPmPos = (el) => el ? readPaintedStart(el) || 0 : 0;
  if (nearLeftEdge) {
    for (const row of Array.from(rows)) {
      const rowRect = row.getBoundingClientRect();
      if (mouseY >= rowRect.top && mouseY <= rowRect.bottom) {
        const cell = row.querySelector(cellSelector);
        const pmPos = getCellPmPos(cell);
        if (!pmPos)
          break;
        return {
          type: "row",
          clientX: tableRect.left - ROW_BUTTON_OFFSET_X,
          clientY: rowRect.top + rowRect.height / 2 - ROW_BUTTON_OFFSET_Y,
          cellPmPos: pmPos
        };
      }
    }
  }
  const firstRow = rows[0];
  if (nearTopEdge && firstRow) {
    const cells = firstRow.querySelectorAll(`:scope > ${cellSelector}`);
    for (const cell of Array.from(cells)) {
      const cellRect = cell.getBoundingClientRect();
      if (mouseX >= cellRect.left && mouseX <= cellRect.right) {
        const pmPos = getCellPmPos(cell);
        if (!pmPos)
          break;
        return {
          type: "column",
          clientX: cellRect.left + cellRect.width / 2 - COL_BUTTON_OFFSET_X,
          clientY: tableRect.top - COL_BUTTON_OFFSET_Y,
          cellPmPos: pmPos
        };
      }
    }
  }
  return null;
}
export {
  TABLE_INSERT_EDGE_PROXIMITY,
  TABLE_INSERT_HIDE_DELAY_MS,
  detectTableInsertHover
};
