import { type Fragment, Mark, type Node as PMNode } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
import { type ParagraphRunStyleContext, type RunStyleResolver } from "./runStyleFormatting.js";
/** Two contexts that lend runs the same formatting: rebasing between them changes nothing. */
export declare const sameRunStyleContext: (source: ParagraphRunStyleContext, target: ParagraphRunStyleContext) => boolean;
type RebaseParagraphRunsOptions = {
    tr: Transaction;
    position: number;
    previous: PMNode;
    target?: PMNode;
    styleResolver: RunStyleResolver | null;
    range?: {
        from: number;
        to: number;
    };
    storedMarks?: readonly Mark[] | null;
};
/** Rebuild rendered marks after the paragraph's style cascade changes. */
export declare const rebaseParagraphRuns: ({ tr, position, previous, target, styleResolver, range, storedMarks: initialStoredMarks, }: RebaseParagraphRunsOptions) => Transaction;
type RebasedRunFormatting = {
    before: PMNode;
    after: PMNode;
    position: number;
};
type RebaseParagraphRunContentOptions = {
    paragraph: PMNode;
    target: PMNode;
    position: number;
    styleResolver: RunStyleResolver | null;
    onRebased: (resolution: RebasedRunFormatting) => void;
};
/** Rebase an immutable paragraph chunk once, before assembling a resolved join chain. */
export declare const rebaseParagraphRunContent: ({ paragraph, target, position, styleResolver, onRebased, }: RebaseParagraphRunContentOptions) => Fragment;
export {};
