import { type Node as PMNode } from "prosemirror-model";
type InlineBookmarksForParagraphJoinOptions = {
    first: PMNode;
    boundaries: readonly PMNode[];
    second: PMNode;
};
/** The inline form of boundaries whose enclosing paragraph break was removed. */
export declare const inlineBookmarksOf: (boundaries: readonly PMNode[]) => PMNode[] | null;
/** Inline boundaries that can replace the paragraph break without replacing either paragraph's content. */
export declare const inlineBookmarksForParagraphJoin: ({ first, boundaries, second, }: InlineBookmarksForParagraphJoinOptions) => PMNode[] | null;
type ParagraphJoin = {
    next: PMNode;
    nextPosition: number;
    inlineBookmarks: PMNode[];
};
/** Paragraph siblings separated only by typed range boundaries. */
export declare const paragraphJoinAfter: (doc: PMNode, position: number) => ParagraphJoin | null;
/**
 * Where the paragraph is that the one at `paragraphPos` runs into once its
 * break goes. Unlike `paragraphJoinAfter`, it reads past the text boxes drawn
 * in that paragraph, which are its content in the package, so the two need
 * not stand side by side here.
 */
export declare const joinedParagraphPosition: (doc: PMNode, paragraphPos: number) => number | null;
export {};
