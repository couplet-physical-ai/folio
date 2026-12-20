// src/docx/verticalMergeProjection.ts
import { isCellMergeContinuation } from "./tableParser.js";
function calculateRowSpans(table) {
  const result = new Map;
  const numRows = table.rows.length;
  const activeMerges = new Map;
  for (let rowIndex = 0;rowIndex < numRows; rowIndex++) {
    const row = table.rows[rowIndex];
    if (row.cells.length === 0) {
      clearActiveVerticalMerges(activeMerges, result);
      continue;
    }
    let colIndex = row.formatting?.gridBefore ?? 0;
    const rowCells = row.cells.map((cell) => {
      const colspan = cell.formatting?.gridSpan ?? 1;
      const vMerge = cell.formatting?.vMerge;
      const isMergeContinuation = isCellMergeContinuation(cell);
      const startRow = isMergeContinuation ? activeMerges.get(colIndex) : undefined;
      const info = {
        cell,
        colIndex,
        colspan,
        vMerge,
        isMergeContinuation,
        startRow,
        hasMeaningfulContent: tableCellHasMeaningfulContent(cell),
        shouldSkip: isMergeContinuation && startRow !== undefined
      };
      colIndex += colspan;
      return info;
    });
    const rowWouldBeEmpty = rowCells.length > 0 && rowCells.every((cell) => cell.shouldSkip);
    const heldColumns = new Set;
    for (const cellInfo of rowCells) {
      const {
        colIndex: cellColIndex,
        vMerge,
        isMergeContinuation,
        startRow,
        hasMeaningfulContent
      } = cellInfo;
      const key = `${rowIndex}-${cellColIndex}`;
      if (vMerge === "restart") {
        closeVerticalMerge(activeMerges, result, cellColIndex);
        activeMerges.set(cellColIndex, rowIndex);
        heldColumns.add(cellColIndex);
        result.set(key, { rowSpan: 1, skip: false });
      } else if (isMergeContinuation) {
        if (startRow === undefined || rowWouldBeEmpty || hasMeaningfulContent) {
          result.set(key, { rowSpan: 1, skip: false });
          if ((rowWouldBeEmpty || hasMeaningfulContent) && startRow !== undefined) {
            const restartCell = result.get(`${startRow}-${cellColIndex}`);
            if (restartCell) {
              restartCell.preserveVMergeRestart = true;
            }
            activeMerges.delete(cellColIndex);
          }
          continue;
        }
        const startKey = `${startRow}-${cellColIndex}`;
        const startCell = result.get(startKey);
        if (startCell) {
          startCell.rowSpan++;
          startCell.continuationCells ??= [];
          startCell.continuationCells.push(cellInfo.cell);
        }
        heldColumns.add(cellColIndex);
        result.set(key, { rowSpan: 1, skip: true });
      } else {
        closeVerticalMerge(activeMerges, result, cellColIndex);
        result.set(key, { rowSpan: 1, skip: false });
      }
    }
    for (const activeColumn of [...activeMerges.keys()]) {
      if (!heldColumns.has(activeColumn)) {
        closeVerticalMerge(activeMerges, result, activeColumn);
      }
    }
  }
  clearActiveVerticalMerges(activeMerges, result);
  return result;
}
function closeVerticalMerge(activeMerges, result, colIndex) {
  const startRow = activeMerges.get(colIndex);
  if (startRow === undefined) {
    return;
  }
  const restartCell = result.get(`${startRow}-${colIndex}`);
  if (restartCell && restartCell.rowSpan === 1) {
    restartCell.preserveVMergeRestart = true;
  }
  activeMerges.delete(colIndex);
}
function clearActiveVerticalMerges(activeMerges, result) {
  for (const colIndex of [...activeMerges.keys()]) {
    closeVerticalMerge(activeMerges, result, colIndex);
  }
}
function tableCellHasMeaningfulContent(cell) {
  return cell.content.some(blockHasMeaningfulContent);
}
function blockHasMeaningfulContent(block) {
  if (block.type === "preservedBlock") {
    return true;
  }
  if (block.type === "bookmarkStart" || block.type === "bookmarkEnd" || block.type === "commentRangeStart" || block.type === "commentRangeEnd" || block.type === "moveFromRangeStart" || block.type === "moveFromRangeEnd" || block.type === "moveToRangeStart" || block.type === "moveToRangeEnd") {
    return true;
  }
  if (block.type === "table") {
    return block.rows.some((row) => row.cells.some((cell) => tableCellHasMeaningfulContent(cell)));
  }
  if (block.type === "blockSdt" || block.type === "blockCustomXml") {
    return true;
  }
  return block.content.some(paragraphContentHasMeaningfulContent);
}
function paragraphContentHasMeaningfulContent(content) {
  if (content.type === "run") {
    return content.content.some((item) => item.type !== "text" || item.text.length > 0);
  }
  if (content.type === "hyperlink") {
    return content.children.some(paragraphContentHasMeaningfulContent);
  }
  if (content.type === "insertion" || content.type === "deletion" || content.type === "moveFrom" || content.type === "moveTo") {
    return content.content.some(paragraphContentHasMeaningfulContent);
  }
  return true;
}
export {
  calculateRowSpans,
  tableCellHasMeaningfulContent
};
