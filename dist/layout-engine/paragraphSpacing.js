// src/layout-engine/paragraphSpacing.ts
import { isTextAnchoredTable } from "./measure/floatingTablePosition.js";
import {
  buildTableCellGrid,
  getSourceCellAt,
  getSourceCellColumn,
  getTableGridColumnCount
} from "./measure/tableCellGrid.js";
import { noteTableOrigin } from "./measure/tableMeasureMemo.js";
import { continuesNumberedSequence } from "./paragraphSequence.js";
var collapseParagraphSpacing = ({
  before,
  after
}) => Math.max(before, after);
var isAtFollowingColumnStart = (columnIndex, isAtRegionStart) => columnIndex > 0 && isAtRegionStart;
function isEmptyParagraph(block) {
  if (block.runs.length === 0) {
    return true;
  }
  if (block.runs.length !== 1) {
    return false;
  }
  const run = block.runs.at(0);
  return run?.kind === "text" && run.text === "";
}
var isAuthoredEmptyParagraph = (block) => isEmptyParagraph(block) && (block.attrs?.styleId !== undefined || block.attrs?.hasDirectParagraphFormatting === true || block.attrs?.hasDirectParagraphMarkFormatting === true);
var getParagraphSpacingBefore = (block) => resolveEffectiveParagraphSpacing(block).before;
var getParagraphSpacingAfter = (block) => resolveEffectiveParagraphSpacing(block).after;
var resolveEffectiveParagraphSpacing = (block) => {
  const before = block.attrs?.spacing?.before ?? 0;
  const after = block.attrs?.spacing?.after ?? 0;
  if (!isEmptyParagraph(block) || isAuthoredEmptyParagraph(block)) {
    return { before, after };
  }
  return {
    before: block.attrs?.spacingExplicit?.before ? before : 0,
    after: block.attrs?.spacingExplicit?.after ? after : 0
  };
};
var resolveEffectiveParagraphSpacingTree = (blocks, cellEdges) => {
  blocks = resolveFloatingTableAnchorContextualSpacing(blocks);
  let changed = false;
  const resolved = blocks.map((block, index) => {
    const next = resolveBlockSpacing({ blocks, index, cellEdges });
    if (next !== block) {
      changed = true;
    }
    return next;
  });
  return changed ? resolved : blocks;
};
var paragraphsShareStyle = (previous, current) => previous.attrs?.styleId === current.attrs?.styleId;
var resolveFloatingTableAnchorContextualSpacing = (blocks) => {
  let result = blocks;
  for (let index = 1;index < blocks.length; index++) {
    if (!isTextAnchoredTable(blocks[index])) {
      continue;
    }
    const leadIndex = index - 1;
    do {
      index += 1;
    } while (isTextAnchoredTable(blocks[index]));
    const lead = result[leadIndex];
    const anchor = result[index];
    if (lead?.kind !== "paragraph" || anchor?.kind !== "paragraph" || !paragraphsShareStyle(lead, anchor)) {
      continue;
    }
    if (lead.attrs?.contextualSpacing && lead.attrs.spacing?.after) {
      if (result === blocks)
        result = blocks.slice();
      result[leadIndex] = {
        ...lead,
        attrs: { ...lead.attrs, spacing: { ...lead.attrs.spacing, after: 0 } }
      };
    }
    if (anchor.attrs?.contextualSpacing && anchor.attrs.spacing?.before) {
      if (result === blocks)
        result = blocks.slice();
      result[index] = {
        ...anchor,
        attrs: {
          ...anchor.attrs,
          spacing: { ...anchor.attrs.spacing, before: 0 }
        }
      };
    }
  }
  return result;
};
var tablesWithoutLeadingSpace = new WeakMap;
var resolveBodyTableLeadingSpacing = (blocks) => {
  let changed = false;
  const resolved = blocks.map((block, index) => {
    const lead = blocks[index - 1];
    if (block.kind !== "table" || lead?.kind !== "paragraph") {
      return block;
    }
    const paragraph = block.rows.at(0)?.cells.at(0)?.blocks.at(0);
    if (paragraph?.kind !== "paragraph" || paragraph.attrs?.contextualSpacing !== true || !paragraph.attrs.spacing?.before || !paragraphsShareStyle(lead, paragraph)) {
      return block;
    }
    changed = true;
    const cached = tablesWithoutLeadingSpace.get(block);
    if (cached !== undefined) {
      return cached;
    }
    const table = resolveTableSpacing(block, { bodyLead: lead });
    tablesWithoutLeadingSpace.set(block, table);
    return table;
  });
  return changed ? resolved : blocks;
};
var resolveBlockSpacing = (context) => {
  const { blocks, index } = context;
  const block = blocks[index];
  if (block.kind === "paragraph") {
    return resolveParagraphSequenceSpacing(block, context);
  }
  if (block.kind === "table") {
    return resolveTableSpacing(block, context.cellEdges === undefined ? {} : { inCell: true });
  }
  if (block.kind === "textBox") {
    return resolveTextBoxSpacing(block);
  }
  return block;
};
var resolveParagraphSequenceSpacing = (block, { blocks, index, cellEdges }) => {
  const spacing = block.attrs?.spacing;
  if (!spacing) {
    return block;
  }
  const previous = blocks[index - 1];
  const next = blocks[index + 1];
  const contextualPrevious = index === 0 ? cellEdges?.previous : previous;
  const contextualNext = index === blocks.length - 1 ? cellEdges?.next : next;
  const suppressBefore = contextualPrevious?.kind === "paragraph" && block.attrs?.contextualSpacing === true && paragraphsShareStyle(contextualPrevious, block) || block.attrs?.automaticSpacing?.before === true && continuesNumberedSequence(previous, block, "list");
  const suppressAfter = contextualNext?.kind === "paragraph" && block.attrs?.contextualSpacing === true && paragraphsShareStyle(block, contextualNext) || next !== undefined && block.attrs?.automaticSpacing?.after === true && continuesNumberedSequence(block, next, "list");
  const beforeChanged = suppressBefore && spacing.before !== 0;
  const afterChanged = suppressAfter && spacing.after !== 0;
  if (!beforeChanged && !afterChanged) {
    return block;
  }
  const effectiveSpacing = { ...spacing };
  if (beforeChanged) {
    effectiveSpacing.before = 0;
  }
  if (afterChanged) {
    effectiveSpacing.after = 0;
  }
  return {
    ...block,
    attrs: {
      ...block.attrs,
      spacing: effectiveSpacing
    }
  };
};
var resolveTextBoxContentSpacing = (blocks) => {
  let changed = false;
  const resolved = blocks.map((block, index) => {
    const next = block.kind === "table" ? resolveTableSpacing(block) : resolveParagraphSequenceSpacing(block, { blocks, index });
    if (next !== block) {
      changed = true;
    }
    return next;
  });
  return changed ? resolved : blocks;
};
var ROW_END_MARK = {
  kind: "paragraph",
  id: "row-end-mark",
  runs: []
};
var isRowEdgeCell = (grid, rowIndex, cell, side) => {
  const column = getSourceCellColumn(grid, cell);
  if (column === undefined) {
    return false;
  }
  const end = column + Math.max(1, Math.trunc(cell.colSpan ?? 1));
  for (const covered of grid.occupiedColumnsByRow.get(rowIndex) ?? []) {
    if (side === "start" ? covered < column : covered >= end) {
      return false;
    }
  }
  return true;
};
var resolveTableSpacing = (block, {
  bodyLead,
  inCell = false,
  grid: measuredGrid
} = {}) => {
  const grid = measuredGrid ?? buildTableCellGrid(block.rows, getTableGridColumnCount(block));
  let changed = false;
  const rows = block.rows.map((row, rowIndex) => {
    let rowChanged = false;
    const cells = row.cells.map((cell, index) => {
      const column = getSourceCellColumn(grid, cell);
      const previous = row.cells[index - 1];
      const next = row.cells[index + 1];
      const previousCell = column !== undefined && previous && getSourceCellAt(grid, rowIndex, column - 1) === previous ? previous : undefined;
      const nextColumn = next && getSourceCellColumn(grid, next);
      const nextCell = nextColumn !== undefined && getSourceCellAt(grid, rowIndex, nextColumn - 1) === cell ? next : undefined;
      let previousNeighbour = previousCell?.blocks.at(-1);
      if (rowIndex === 0 && index === 0 && !inCell) {
        previousNeighbour = bodyLead;
      } else if (index === 0 && isRowEdgeCell(grid, rowIndex, cell, "start")) {
        previousNeighbour = ROW_END_MARK;
      }
      const blocks = resolveEffectiveParagraphSpacingTree(cell.blocks, {
        previous: previousNeighbour,
        next: index === row.cells.length - 1 && isRowEdgeCell(grid, rowIndex, cell, "end") ? ROW_END_MARK : nextCell?.blocks.at(0)
      });
      if (blocks === cell.blocks) {
        return cell;
      }
      rowChanged = true;
      return { ...cell, blocks };
    });
    if (!rowChanged) {
      return row;
    }
    changed = true;
    return { ...row, cells };
  });
  if (!changed)
    return block;
  const resolved = { ...block, rows };
  if (bodyLead === undefined && !inCell) {
    noteTableOrigin(resolved, block);
  }
  return resolved;
};
var resolveTextBoxSpacing = (block) => {
  const content = resolveTextBoxContentSpacing(block.content);
  if (content === block.content) {
    return block;
  }
  return { ...block, content };
};
export {
  collapseParagraphSpacing,
  getParagraphSpacingAfter,
  getParagraphSpacingBefore,
  isAtFollowingColumnStart,
  isAuthoredEmptyParagraph,
  isEmptyParagraph,
  paragraphsShareStyle,
  resolveBodyTableLeadingSpacing,
  resolveEffectiveParagraphSpacing,
  resolveEffectiveParagraphSpacingTree,
  resolveFloatingTableAnchorContextualSpacing,
  resolveTableSpacing
};
