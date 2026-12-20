/**
 * Diff between two strings, as the segments a redline is drawn from.
 *
 * Tokenises (by default into words and the punctuation marks at their edges,
 * preserving the whitespace as part of each token; see {@link pushRunTokens}),
 * runs an LCS, and returns a left-to-right ordered list of
 * segments where shared runs render as `equal`, removed runs as `del`, and
 * added runs as `ins`. Used by the panel (to render minimal-change redlines),
 * the version comparison, and the apply engine (so tracked changes mark only
 * the divergent tokens, not the whole replaced span).
 *
 * ## The shortest diff is not the most readable one
 *
 * An LCS maximises matched characters, which on a rewritten sentence means
 * matching every stray "the" and comma it can reach. The reader then gets a
 * shredded paragraph — a dozen struck-through fragments interleaved with a
 * dozen inserted ones — where one deletion followed by one insertion says the
 * same thing and can actually be read. Three rules pull the output back:
 *
 * 1. A match made only of separators is not a match ({@link isSeparatorOnly}).
 * 2. A match too short to carry meaning is dropped when changes sit on both
 *    sides of it and at least one of them changes words. At either end of the
 *    string it is the reader's anchor, and
 *    between two punctuation or whitespace edits it is what they were made
 *    around; neither is an island.
 * 3. When what survives is still too fragmented for its length, the whole
 *    paragraph is one replacement ({@link isTooFragmented}). Punctuation and
 *    whitespace edits alone never are.
 *
 * At word granularity the LCS itself prefers words: one matched word outweighs
 * any number of matched marks, and a unique mark is never an anchor.
 *
 * A word token carries the whitespace before it, so a string's first word has
 * none while the same word inside the other string does. Word tokens are
 * therefore matched on their text alone; the rules above judge that
 * alignment, and a whitespace difference around a matched word is marked
 * afterwards as a change of the whitespace only
 * ({@link separateWhitespaceChanges}). Otherwise prefixing "(1) " would strike
 * through the unchanged first word.
 *
 * Common affixes and unique-token anchors split the input into independent
 * gaps before any quadratic work. The residual gaps share one
 * {@link MAX_WORD_DIFF_CELLS} allowance per comparison or apply scope; once it
 * is spent, a gap is a single `del` + `ins` pair. A standalone call owns one
 * fresh scope.
 */
export type WordDiffSegment = {
    type: "equal" | "del" | "ins";
    text: string;
};
/**
 * What one token is. `"word"` tokenises on whitespace and is what a redline
 * over prose should use; `"character"` marks the changed letters inside a
 * word, which reads well for a reference number or a date and badly for a
 * sentence.
 */
export declare const WORD_DIFF_GRANULARITIES: readonly ["word", "character"];
export type WordDiffGranularity = (typeof WORD_DIFF_GRANULARITIES)[number];
/**
 * Differences the caller does not want marked.
 *
 * A normalized run is reported as `equal` and carries the BEFORE string's
 * text, so the before side still reconstructs exactly while the after side
 * reconstructs only up to the normalization. A caller that must reproduce the
 * after string — anything generating tracked changes — leaves both off.
 */
export type WordDiffNormalization = {
    /** `"Shall"` and `"shall"` are the same token. */
    case?: boolean;
    /** Whitespace around and inside a token does not distinguish it. */
    whitespace?: boolean;
};
export type WordDiffOptions = {
    /** Default `"word"`. */
    granularity?: WordDiffGranularity;
    /** Default: nothing normalized, so both strings reconstruct exactly. */
    normalization?: WordDiffNormalization;
};
/** Keep token storage bounded when a run has an unusually long punctuation edge. */
export declare const MAX_EDGE_PUNCTUATION_TOKENS = 64;
export declare const tokenizeWords: (value: string) => string[];
/**
 * One internal comparison/apply scope. Every diff shares the same quadratic
 * allowance; public standalone calls below still receive a fresh allowance.
 * Not re-exported from a package entry point.
 */
export declare const createWordDiffSession: (options?: WordDiffOptions) => {
    diff: (before: string, after: string) => WordDiffSegment[];
};
/** Attach one internal work scope without widening a caller-facing option type. */
export declare const createScopedWordDiffOptions: <Options extends WordDiffOptions>(options: Options) => Options;
/** Reuse an internal scope when present; ordinary public callers get a fresh one. */
export declare const wordDiffSessionFromOptions: (options: WordDiffOptions | undefined) => ReturnType<typeof createWordDiffSession>;
export declare const diffWordSegments: (before: string, after: string, options?: WordDiffOptions) => WordDiffSegment[];
