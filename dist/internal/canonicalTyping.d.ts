import type { TextPosition } from "@stll/docx-core/ops";
/** Input meaning belongs to the producer, not the compiled operation shape. */
export type CanonicalTyping = {
    at: TextPosition;
    after: TextPosition;
    text: string;
};
type PublishedTyping = {
    typing: CanonicalTyping;
    baseVersion: number;
};
export declare const recordCanonicalTyping: (batch: object, transaction: object, input: PublishedTyping) => void;
export declare const canonicalTypingOf: (owner: object) => PublishedTyping | undefined;
export {};
