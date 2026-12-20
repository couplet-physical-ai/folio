import type { FlowBlock } from "../layout-engine/types.js";
/**
 * Assign each SEQ field instance its sequence number in document order, keyed by
 * the field run's `pmStart`. SEQ counters are per identifier (the field
 * argument, e.g. `Figure`), so `SEQ Figure` and `SEQ Table` count
 * independently. Honours `\r n` (reset to n) and `\c` (repeat current without
 * advancing); every other SEQ advances its counter by one. Independent of
 * pagination, so it runs once per document, not per layout pass.
 */
export declare function buildSeqValues(blocks: readonly FlowBlock[]): Map<number, number>;
