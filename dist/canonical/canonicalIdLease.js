// src/canonical/canonicalIdLease.ts
import {
  idLeaseHolds,
  introducedIds,
  leasedIdCensus,
  trimIdLease
} from "@stll/docx-core/ops";
var mergeBlocks = (blocks) => {
  const merged = [];
  const sorted = blocks.toSorted((left, right) => left.kind.localeCompare(right.kind) || left.start - right.start);
  for (const block of sorted) {
    const last = merged.at(-1);
    if (last !== undefined && last.kind === block.kind && block.start <= last.end)
      merged[merged.length - 1] = {
        ...last,
        end: Math.max(last.end, block.end)
      };
    else
      merged.push(block);
  }
  return merged;
};

class CanonicalIdLease {
  current;
  census;
  seen;
  floors = new Map;
  constructor(lease, document) {
    this.current = { blocks: mergeBlocks(lease.blocks) };
    this.census = leasedIdCensus(document);
    this.seen = {
      paragraph: new Set(this.census.paragraph),
      revision: new Set(this.census.revision),
      control: new Set(this.census.control),
      comment: new Set(this.census.comment)
    };
  }
  get lease() {
    return this.current;
  }
  judge(after) {
    const census = leasedIdCensus(after);
    const ids = introducedIds(this.census, census);
    for (const id of ids) {
      if (this.seen[id.kind].has(id.id))
        continue;
      if (idLeaseHolds(this.current, id.kind, id.id))
        continue;
      return { type: "outside", id };
    }
    return { type: "allowed", census, ids };
  }
  admit(after) {
    const census = leasedIdCensus(after);
    return { type: "allowed", census, ids: introducedIds(this.census, census) };
  }
  commit(census, ids) {
    this.census = census;
    for (const { kind, id } of ids) {
      this.seen[kind].add(id);
      if (idLeaseHolds(this.current, kind, id))
        this.floors.set(kind, Math.max(this.floors.get(kind) ?? 0, id));
    }
    this.current = trimIdLease(this.current, ids);
  }
  extend(lease) {
    const blocks = [];
    for (const block of mergeBlocks([
      ...this.current.blocks,
      ...lease.blocks
    ])) {
      const floor = this.floors.get(block.kind);
      const start = floor === undefined ? block.start : Math.max(block.start, floor + 1);
      if (start < block.end)
        blocks.push({ ...block, start });
    }
    this.current = { blocks };
  }
}
export {
  CanonicalIdLease
};
