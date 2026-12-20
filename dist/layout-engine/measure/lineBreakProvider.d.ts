/**
 * Replaceable line-break policy for the layout engine.
 *
 * Providers return UTF-16 offsets so their output composes directly with the
 * run and ProseMirror positions used by the rest of the layout pipeline. The
 * default provider uses the platform's Unicode segmenter, then applies the
 * OOXML line-edge restrictions that are available in the flow model.
 */
export type LineBreakPolicy = {
    /** BCP-47 language tag resolved from `w:lang` for this run. */
    locale?: string;
    /** Apply East Asian first/last-character restrictions (`w:kinsoku`). */
    kinsoku?: boolean;
    /** Document replacement list: characters that may not begin a line. */
    noLineBreaksBefore?: ReadonlySet<string>;
    /** Document replacement list: characters that may not end a line. */
    noLineBreaksAfter?: ReadonlySet<string>;
    /** Use the legacy Ethiopic/Amharic compatibility behavior. */
    useLegacyEthiopicAmharicRules?: boolean;
    /** Keep words made entirely of capital letters unhyphenated. */
    doNotHyphenateCaps?: boolean;
    /** The run renders with the DOCX all-caps transform. */
    renderedAllCaps?: boolean;
};
export type LineBreakProvider = {
    /** Legal soft-wrap offsets, in ascending UTF-16 order. */
    findBreaks: (text: string, policy?: LineBreakPolicy) => number[];
    /** Grapheme-safe emergency-wrap offsets, in ascending UTF-16 order. */
    findGraphemeBreaks: (text: string, policy?: LineBreakPolicy) => number[];
    /** Dictionary-based discretionary hyphen offsets, in ascending UTF-16 order. */
    findHyphenationBreaks?: (text: string, policy?: LineBreakPolicy) => number[];
    /** Whether a trailing grapheme may overhang the line edge. */
    isHangingPunctuation?: (text: string, policy?: LineBreakPolicy) => boolean;
};
export declare const MAX_HYPHENATION_WORD_LENGTH = 256;
export declare const DICTIONARY_BREAK_SCRIPT: RegExp;
export declare const isNonBreakingGlue: (character: string | undefined) => boolean;
/**
 * Whether glue characters permit a line break between `previous` and `next`.
 * Only the character after the break matters here: glue characters are never
 * break opportunities themselves, so a break after one is never proposed.
 */
export declare const gluePermitsBreakBefore: (previous: string | undefined, next: string | undefined) => boolean;
type LineBoundaryOptions = {
    previous: string | undefined;
    next: string | undefined;
};
export declare const unicodeLineBoundaryPermitsBreak: ({ previous, next, }: LineBoundaryOptions) => boolean;
/**
 * The boundaries between dictionary words of scripts written without spaces
 * (Thai, Lao, Khmer, Myanmar), as UTF-16 offsets into `text`. Only the word
 * segmentation decides them: hyphen and punctuation breaks are not words.
 */
export declare const dictionaryWordBreaks: (text: string, locale?: string) => number[];
export declare const defaultLineBreakProvider: LineBreakProvider;
export declare const getLineBreakProvider: () => LineBreakProvider;
/**
 * Changes whenever the active provider or a hyphenation dictionary changes, so
 * layout caches cannot go stale. Both counters only grow, so their sum does too.
 */
export declare const getLineBreakProviderGeneration: () => number;
export declare const setLineBreakProvider: (provider: LineBreakProvider) => void;
export declare const resetLineBreakProvider: () => void;
export {};
