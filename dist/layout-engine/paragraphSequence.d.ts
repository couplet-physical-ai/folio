import type { FlowBlock } from "./types.js";
/** Automatic gaps follow the list across levels. Cached breaks follow one level. */
export declare const continuesNumberedSequence: (previous: FlowBlock | undefined, current: FlowBlock, scope: "list" | "level") => boolean;
export declare const continuesTabbedParagraphSequence: (previous: FlowBlock | undefined, current: FlowBlock) => boolean;
