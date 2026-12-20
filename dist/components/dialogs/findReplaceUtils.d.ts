import { createDefaultFindOptions, createSearchPattern, escapeRegexString, findAllMatches, findInDocument, findInParagraph } from "@stll/folio-core/utils/findReplace";
import type { FindMatch, FindOptions, FindResult } from "@stll/folio-core/utils/findReplace";
export type { FindMatch, FindOptions, FindResult };
export { createDefaultFindOptions, createSearchPattern, escapeRegexString, findAllMatches, findInDocument, findInParagraph, };
export type HighlightOptions = {
    currentMatchColor: string;
    otherMatchColor: string;
};
export declare const replaceAllInContent: (content: string, searchText: string, replaceText: string, options: FindOptions) => string;
export declare const replaceFirstInContent: (content: string, searchText: string, replaceText: string, options: FindOptions, startIndex?: number) => {
    content: string;
    replaced: boolean;
    matchStart: number;
    matchEnd: number;
};
export declare const getMatchCountText: (result: FindResult | null) => string;
export declare const isEmptySearch: (searchText: string) => boolean;
export declare const getDefaultHighlightOptions: () => HighlightOptions;
export declare const scrollToMatch: (containerElement: HTMLElement | null, match: FindMatch) => void;
