// src/paged-layout/incrementalMeasure.ts
function findDirtyBlockIndexes(blocks, dirtyRange) {
  const indexes = [];
  const dirtyFrom = Math.min(dirtyRange.from, dirtyRange.to);
  const dirtyTo = Math.max(dirtyRange.from, dirtyRange.to);
  const ranges = [];
  for (const block of blocks) {
    const blockStart = "pmStart" in block ? block.pmStart : undefined;
    const blockEnd = "pmEnd" in block ? block.pmEnd : undefined;
    if (blockStart === undefined || blockEnd === undefined) {
      return [];
    }
    ranges.push({ start: blockStart, end: blockEnd });
  }
  for (const [i, { start, end }] of ranges.entries()) {
    const previousEnd = ranges[i - 1]?.end;
    const nextStart = ranges[i + 1]?.start;
    if (rangesTouch(start, end, dirtyFrom, dirtyTo) || insideGap(previousEnd, start, dirtyFrom, dirtyTo) || insideGap(end, nextStart, dirtyFrom, dirtyTo)) {
      indexes.push(i);
    }
  }
  return indexes;
}
function insideGap(gapStart, gapEnd, dirtyFrom, dirtyTo) {
  return gapStart !== undefined && gapEnd !== undefined && dirtyFrom < gapEnd && dirtyTo > gapStart;
}
function tryBuildIncrementalMeasures({
  previousBlocks,
  previousMeasures,
  previousBlockWidths,
  nextBlocks,
  nextBlockWidths,
  dirtyRange,
  measureBlock
}) {
  if (previousBlocks.length !== nextBlocks.length || previousMeasures.length !== nextBlocks.length || previousBlockWidths.length !== nextBlockWidths.length) {
    return null;
  }
  for (let i = 0;i < nextBlockWidths.length; i += 1) {
    if (previousBlockWidths[i] !== nextBlockWidths[i]) {
      return null;
    }
  }
  if (!nextBlocks.every(isIncrementalMeasureEligibleBlock)) {
    return null;
  }
  const dirtyBlockIndexes = findDirtyBlockIndexes(nextBlocks, dirtyRange);
  if (dirtyBlockIndexes.length === 0) {
    return null;
  }
  const measures = previousMeasures.slice();
  for (const blockIndex of dirtyBlockIndexes) {
    const block = nextBlocks[blockIndex];
    const blockWidth = nextBlockWidths[blockIndex];
    if (!block || blockWidth === undefined) {
      return null;
    }
    measures[blockIndex] = measureBlock(block, blockWidth, blockIndex);
  }
  return {
    measures,
    measuredBlockIndexes: dirtyBlockIndexes
  };
}
function rangesTouch(blockStart, blockEnd, dirtyFrom, dirtyTo) {
  if (dirtyFrom === dirtyTo) {
    return dirtyFrom >= blockStart && dirtyFrom <= blockEnd;
  }
  return dirtyFrom <= blockEnd && dirtyTo >= blockStart;
}
function isIncrementalMeasureEligibleBlock(block) {
  if (block.kind !== "paragraph") {
    return false;
  }
  const paragraph = block;
  if (paragraph.attrs?.listMarker || paragraph.attrs?.contextualSpacing || paragraph.attrs?.borders) {
    return false;
  }
  return paragraph.runs.every((run) => {
    if (run.kind === "field" || run.kind === "image") {
      return false;
    }
    return !(("footnoteRefId" in run) || ("endnoteRefId" in run) || ("isInsertion" in run) || ("isDeletion" in run) || ("changeRevisionId" in run));
  });
}
export {
  findDirtyBlockIndexes,
  tryBuildIncrementalMeasures
};
