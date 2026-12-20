import type { FieldRun, FlowBlock } from "./types.js";
/** Every field run in a block, through tables and text boxes, in source order. */
export declare function collectFieldRuns(block: FlowBlock, out: FieldRun[]): void;
