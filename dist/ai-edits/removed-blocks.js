// src/ai-edits/removed-blocks.ts
var blockContainerKey = ({ table }) => table === undefined ? "body" : `${String(table.tableIndex)}:${String(table.rowIndex)}:${String(table.cellIndex)}`;
var isContainerCarrier = (blocks, anchorIndex) => {
  const anchor = blocks[anchorIndex];
  if (anchor === undefined)
    return false;
  const containerKey = blockContainerKey(anchor);
  return blocks.slice(anchorIndex + 1).every((block) => blockContainerKey(block) !== containerKey);
};
var removedBlockIds = (blocks, operation) => {
  const removed = new Set;
  const blockId = "range" in operation ? operation.range.blockId : operation.blockId;
  const anchorIndex = blocks.findIndex(({ id }) => id === blockId);
  const anchor = blocks[anchorIndex];
  switch (operation.type) {
    case "deleteBlock":
      removed.add(operation.blockId);
      break;
    case "mergeBlockWithNext": {
      const next = anchorIndex < 0 ? undefined : blocks[anchorIndex + 1];
      if (next !== undefined)
        removed.add(next.id);
      break;
    }
    case "deleteTable":
      if (anchor?.table !== undefined) {
        for (const block of blocks) {
          if (block.table?.tableIndex === anchor.table.tableIndex)
            removed.add(block.id);
        }
      }
      break;
    case "deleteTableRow":
      if (anchor?.table !== undefined) {
        for (const block of blocks) {
          if (block.table?.tableIndex === anchor.table.tableIndex && block.table.rowIndex === anchor.table.rowIndex) {
            removed.add(block.id);
          }
        }
      }
      break;
    case "deleteTableColumn":
      if (anchor?.table !== undefined) {
        for (const block of blocks) {
          const table = block.table;
          if (table?.tableIndex === anchor.table.tableIndex && table.gridColumnIndex === anchor.table.gridColumnIndex && table.columnSpan === 1) {
            removed.add(block.id);
          }
        }
      }
      break;
    default:
      break;
  }
  return removed;
};
var getFolioDocumentOperationRemovedBlockIds = (blocks, operation) => removedBlockIds(blocks, operation);
var getTrackedFolioDocumentOperationRemovedBlockIds = (blocks, operation) => operation.type === "mergeBlockWithNext" ? new Set : removedBlockIds(blocks, operation);
var getTrackedFolioDocumentOperationCarrierBlockId = (blocks, operation, previouslyRemovedBlockIds) => {
  if (operation.type !== "mergeBlockWithNext")
    return;
  const anchorIndex = blocks.findIndex(({ id }) => id === operation.blockId);
  const anchor = blocks[anchorIndex];
  if (anchor === undefined)
    return;
  const containerKey = blockContainerKey(anchor);
  let carrierIndex = anchorIndex + 1;
  while (blocks[carrierIndex + 1] !== undefined && blockContainerKey(blocks[carrierIndex + 1]) === containerKey) {
    carrierIndex++;
  }
  const carrier = blocks[carrierIndex];
  if (carrier === undefined || !isContainerCarrier(blocks, carrierIndex))
    return;
  return blocks.slice(anchorIndex + 1, carrierIndex + 1).every(({ id }) => previouslyRemovedBlockIds.has(id)) ? carrier.id : undefined;
};
export {
  getFolioDocumentOperationRemovedBlockIds,
  getTrackedFolioDocumentOperationCarrierBlockId,
  getTrackedFolioDocumentOperationRemovedBlockIds
};
