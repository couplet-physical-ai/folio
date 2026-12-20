/**
 * Linear scans over the end of a text run. Layout calls these on every
 * measure and paint pass, and run text can be arbitrarily long, so they
 * must not backtrack the way an end-anchored regular expression does.
 */
/** Index where the trailing run of U+0020 spaces begins; `text.length` when there is none. */
export declare function trailingSpaceStart(text: string): number;
export type TrailingToken = {
    /** Last run of non-whitespace characters. */
    token: string;
    /** Whitespace after the token, up to the end of the text. */
    separator: string;
};
/**
 * Split off the last whitespace-delimited token and the whitespace that
 * follows it, or return undefined when the text has no non-whitespace
 * character.
 */
export declare function splitTrailingToken(text: string): TrailingToken | undefined;
