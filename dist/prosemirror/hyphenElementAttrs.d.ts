import type { Mark } from "prosemirror-model";
import type { ReadProseMirrorAttrsResult } from "./attrs/index.js";
type HyphenElementMarkAttrs = {
    /** Tells this carrier from its neighbours. Monotonic within one paragraph. */
    id: number;
};
export declare const readHyphenElementMarkAttrs: (mark: Mark) => ReadProseMirrorAttrsResult<HyphenElementMarkAttrs>;
export declare const expectHyphenElementMarkAttrs: (mark: Mark) => HyphenElementMarkAttrs;
export {};
