// src/layout-bridge/engine/blockIndex.ts
var indexBlocksById = (blocks) => {
  const indices = new Map;
  for (const [index, block] of blocks.entries()) {
    if (!indices.has(block.id))
      indices.set(block.id, index);
  }
  return indices;
};
export {
  indexBlocksById
};
