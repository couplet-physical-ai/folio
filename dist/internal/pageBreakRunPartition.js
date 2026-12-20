// src/internal/pageBreakRunPartition.ts
var partitionRunsAtPageBreaks = (runs, pageBreaks) => {
  const partitions = [];
  let nextRunIndex = 0;
  for (const pageBreak of pageBreaks) {
    const before = [];
    while (nextRunIndex < runs.length) {
      const run = runs[nextRunIndex];
      if (!run) {
        break;
      }
      if (run.pmEnd !== undefined && run.pmEnd <= pageBreak.pmStart) {
        before.push(run);
        nextRunIndex += 1;
        continue;
      }
      if (run.pmStart !== undefined && run.pmStart >= pageBreak.pmEnd) {
        break;
      }
      return { type: "overlap", pageBreak, run };
    }
    partitions.push({ before, pageBreak });
  }
  return {
    type: "partitioned",
    partitions,
    remaining: runs.slice(nextRunIndex)
  };
};
export {
  partitionRunsAtPageBreaks
};
