import { type Node as PMNode } from "prosemirror-model";
import type { Transform } from "prosemirror-transform";
import { type ParagraphRunStyleContext, type RunStyleResolver } from "./runStyleFormatting.js";
export declare const paragraphAt: (tr: Transform, paragraphPosition: number) => PMNode;
type RebaseParagraphRunsOptions<T extends Transform> = {
    /** The style context the runs' marks were resolved in. */
    previousContext: ParagraphRunStyleContext;
    paragraphPosition: number;
    /** Content offsets inside the paragraph to rebase; all of it when omitted. */
    range?: {
        from: number;
        to: number;
    };
    shouldRebase?: (node: PMNode) => boolean;
    styleResolver: RunStyleResolver;
    tr: T;
};
/**
 * Re-resolve the inherited marks of runs resolved in `previousContext` in the
 * paragraph's current style context: direct formatting stays direct, and what
 * the old context lent the runs goes with it.
 */
export declare const rebaseParagraphRuns: <T extends Transform>({ previousContext, paragraphPosition, range, shouldRebase, styleResolver, tr, }: RebaseParagraphRunsOptions<T>) => T;
export {};
