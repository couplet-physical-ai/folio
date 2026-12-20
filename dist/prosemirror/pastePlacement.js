// src/prosemirror/pastePlacement.ts
import { Mapping } from "prosemirror-transform";
var mapPlacedRanges = (ranges, maps) => ranges.flatMap(({ from, to }) => {
  const mapping = new Mapping(maps);
  const mapped = { from: mapping.map(from, 1), to: mapping.map(to, -1) };
  return mapped.from < mapped.to ? [mapped] : [];
});
var PASTED_REPEATS_META = "folioPastedRepeats";
var setPastedRepeats = (transaction, repeats) => {
  if (repeats.length > 0)
    transaction.setMeta(PASTED_REPEATS_META, repeats);
};
var pastedRepeatsOf = (transaction) => {
  const repeats = transaction.getMeta(PASTED_REPEATS_META);
  return repeats ?? [];
};
export {
  mapPlacedRanges,
  pastedRepeatsOf,
  setPastedRepeats
};
