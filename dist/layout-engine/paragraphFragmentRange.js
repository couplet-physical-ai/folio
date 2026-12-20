// src/layout-engine/paragraphFragmentRange.ts
function clampCharOffset(value, length) {
  if (value == null || !Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(length, value));
}
function runBoundaryPmPos(run, charOffset, edge) {
  if (!run) {
    return;
  }
  if (run.kind === "text") {
    if (typeof run.pmStart === "number") {
      return run.pmStart + clampCharOffset(charOffset, run.text.length);
    }
    return edge === "end" ? run.pmEnd : undefined;
  }
  if (edge === "end") {
    if (typeof run.pmEnd === "number") {
      return run.pmEnd;
    }
    return typeof run.pmStart === "number" ? run.pmStart + 1 : undefined;
  }
  return run.pmStart;
}
function getParagraphFragmentPmRange(block, measure, fromLine, toLine) {
  if (measure.lines.length === 0 || fromLine >= toLine) {
    const res = {};
    if (block.pmStart !== undefined) {
      res.pmStart = block.pmStart;
    }
    if (block.pmEnd !== undefined) {
      res.pmEnd = block.pmEnd;
    }
    return res;
  }
  const firstLine = measure.lines[fromLine];
  const lastLine = measure.lines[toLine - 1];
  const firstRun = firstLine ? block.runs[firstLine.fromRun] : undefined;
  const lastRun = lastLine ? block.runs[lastLine.toRun] : undefined;
  let pmStart = fromLine === 0 ? block.pmStart ?? runBoundaryPmPos(firstRun, firstLine?.fromChar ?? 0, "start") : runBoundaryPmPos(firstRun, firstLine?.fromChar ?? 0, "start");
  let pmEnd = toLine >= measure.lines.length ? block.pmEnd ?? runBoundaryPmPos(lastRun, lastLine?.toChar ?? 0, "end") : runBoundaryPmPos(lastRun, lastLine?.toChar ?? 0, "end");
  if (pmStart == null) {
    pmStart = block.pmStart;
  }
  if (pmEnd == null) {
    pmEnd = block.pmEnd;
  }
  if (pmStart != null && pmEnd != null && pmEnd <= pmStart) {
    pmEnd = pmStart + 1;
  }
  const result = {};
  if (pmStart !== undefined) {
    result.pmStart = pmStart;
  }
  if (pmEnd !== undefined) {
    result.pmEnd = pmEnd;
  }
  return result;
}
export {
  getParagraphFragmentPmRange
};
