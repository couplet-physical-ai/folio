import { type OpStory } from "@stll/docx-core/ops";
import type { DisplayMode } from "../managers/EditorModeManager.js";
import type { Paragraph } from "../types/content.js";
import type { Document } from "../types/document.js";
export type ReplaceEligibility = {
    status: "allowed";
} | {
    status: "blocked";
    reason: "field-result" | "atomic-content" | "hidden-content" | "non-body-story";
};
export type ReplaceAllSummary = {
    replacedCount: number;
    skippedCount: number;
};
type ParagraphFindMatch = {
    paragraphIndex: number;
    contentIndex: number;
    replacement: ReplaceEligibility;
    startOffset: number;
    endOffset: number;
    text: string;
    /** Authored editor range when the match was found in a resolved markup view. */
    authoredRange?: {
        from: number;
        to: number;
        /** Navigation anchors inside the logical match, excluded from decorations. */
        excludedRanges?: {
            from: number;
            to: number;
        }[];
        /** Character subranges inside source atoms, whose text exceeds their editor size. */
        atomicTextRanges?: {
            from: number;
            to: number;
            startOffset: number;
            endOffset: number;
        }[];
    };
};
export type FindMatch = ParagraphFindMatch & ({
    /** Package story; omitted only by paragraph-local search. */
    story?: OpStory;
    textBoxIndex?: never;
    anchorParagraphIndex?: never;
    commentId?: never;
} | {
    story: OpStory;
    /** Zero-based authored shape text-body index within the package story. */
    textBoxIndex: number;
    /** Parent-story paragraph containing the outer shape anchor. */
    anchorParagraphIndex: number;
    commentId?: never;
} | {
    story: "main";
    /** Comment sidebar address; present only for opt-in comment searching. */
    commentId: number;
    textBoxIndex?: never;
    anchorParagraphIndex?: never;
});
/** One replacement policy for every host; searchability does not imply editability. */
export declare const replaceEligibility: (match: Pick<FindMatch, "story" | "textBoxIndex" | "commentId" | "replacement">) => ReplaceEligibility;
export type FindOptions = {
    matchCase: boolean;
    matchWholeWord: boolean;
    useRegex?: boolean;
    displayMode?: DisplayMode;
    includeComments?: boolean;
};
export type FindResult = {
    matches: FindMatch[];
    totalCount: number;
    currentIndex: number;
};
/** Rendering eligibility supplied by the view; matching remains owned here. */
export type FindSearchContext = {
    renderedStories?: readonly OpStory[];
};
export declare const createDefaultFindOptions: () => FindOptions;
export declare const escapeRegexString: (value: string) => string;
export declare const createSearchPattern: (searchText: string, options: FindOptions) => RegExp | null;
export declare const findAllMatches: (content: string, searchText: string, options: FindOptions) => Array<{
    start: number;
    end: number;
}>;
export declare const findInDocument: (document: Document | null | undefined, searchText: string, options: FindOptions, context?: FindSearchContext) => Array<FindMatch & {
    story: OpStory;
}>;
/** Authored paragraph text displayed by comment UI, using the search owner. */
export declare const getFindParagraphText: (paragraph: Paragraph) => string;
export declare const findInParagraph: (paragraph: Paragraph, searchText: string, options: FindOptions, paragraphIndex: number) => ParagraphFindMatch[];
export declare const isPageDependentSearchField: (instruction: string) => boolean;
export {};
