// src/layout-engine/measure/tableMeasureMemo.ts
import { getLineBreakProviderGeneration } from "./lineBreakProvider.js";
var origins = new WeakMap;
var taken = new WeakMap;
var generation = 0;
var noteTableOrigin = (copy, origin) => {
  origins.set(copy, origins.get(origin) ?? origin);
};
var takenTableMeasure = (block, width) => {
  const own = taken.get(block);
  const origin = origins.get(block);
  const entry = own ?? (origin === undefined ? undefined : taken.get(origin));
  if (entry === undefined || entry.width !== width || entry.generation !== generation || entry.lineBreaks !== getLineBreakProviderGeneration())
    return;
  if (own === undefined)
    taken.set(block, entry);
  return entry.measure;
};
var recordTableMeasure = (block, width, measure) => {
  const entry = {
    measure,
    width,
    generation,
    lineBreaks: getLineBreakProviderGeneration()
  };
  taken.set(block, entry);
  const origin = origins.get(block);
  if (origin !== undefined)
    taken.set(origin, entry);
};
var forgetTableMeasures = () => {
  generation += 1;
};
export {
  forgetTableMeasures,
  noteTableOrigin,
  recordTableMeasure,
  takenTableMeasure
};
