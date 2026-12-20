// src/display-list/build/unsupported.ts
import { panic } from "better-result";

class UnsupportedCollector {
  entries = [];
  seen = new Set;
  report(entry) {
    const { construct, pageIndex, scope, detail, item } = entry;
    const key = JSON.stringify([
      construct,
      pageIndex,
      scope ?? null,
      detail,
      item ?? null
    ]);
    if (this.seen.has(key)) {
      return;
    }
    this.seen.add(key);
    this.entries.push(entry);
  }
  snapshot() {
    return this.entries;
  }
}
var unsupportedItem = (context, blockId, part) => ({
  story: context.story,
  blockId: String(blockId),
  ...part === undefined ? {} : { part }
});
var unsupportedRunItem = (context, block, run) => ({
  story: context.story,
  blockId: String(block.id),
  run: run.pmStart === undefined || run.pmEnd === undefined ? { type: "index", index: runIndexIn(block.runs, run) } : { type: "range", pmStart: run.pmStart, pmEnd: run.pmEnd }
});
var runIndexIn = (runs, run) => {
  const index = runs.indexOf(run);
  return index === -1 ? panic("A reported run is not one of its block's runs.") : index;
};
export {
  UnsupportedCollector,
  unsupportedItem,
  unsupportedRunItem
};
