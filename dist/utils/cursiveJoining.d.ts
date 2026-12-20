/**
 * Cursive-joining queries for scripts whose letters change shape by position.
 *
 * In Arabic, Syriac, N'Ko, Adlam and friends a letter's glyph depends on its
 * neighbours: isolated, initial, medial or final. Shaping stops at an element
 * boundary whenever the two sides resolve to a different font face, so a run
 * split inside a word — bold on one letter, a different size, a different
 * family — makes the word come apart visually, while Word joins straight
 * through it. These predicates say whether a given split severed a connection,
 * so the painter and the measurer can repair it identically.
 *
 * A boundary where both sides share a face is NOT a problem: browsers shape
 * across inline boxes when no shaping-relevant property changes, so ordinary
 * colour or underline marks (tracked changes, comment anchors) already join.
 *
 * The tables come from the pinned UCD via `scripts/generate-joining-types.ts`;
 * see {@link joiningTypes.gen} for why they are generated rather than authored.
 */
/** Joining_Type D, L or C: this code point can connect to the one after it. */
export declare const joinsToFollowing: (cp: number) => boolean;
/** Joining_Type D, R or C: this code point can connect to the one before it. */
export declare const joinsToPreceding: (cp: number) => boolean;
/**
 * Joining_Type T: invisible to joining. Combining marks (harakat, Syriac
 * vowels) sit between two letters without breaking their connection, so they
 * must be skipped when looking for a joining neighbour.
 */
export declare const isJoiningTransparent: (cp: number) => boolean;
/** Joining_Type D, L or R: a cursive letter, as opposed to ZWJ or punctuation. */
export declare const isCursiveLetter: (cp: number) => boolean;
/**
 * Whether the text contains any cursive letter at all.
 *
 * Callers gate on this so the all-Latin hot path never pays for joining
 * analysis, mirroring how `hasCjk` gates script segmentation.
 */
export declare function hasCursiveLetter(text: string): boolean;
/**
 * Whether `before` and `after` were cursively connected before something split
 * them apart.
 *
 * True means the two sides need a joiner to keep rendering as one word. False
 * means the split is harmless: a space, a non-joining letter such as alef on
 * the left of the cut, punctuation, or a script that does not join at all.
 */
export declare function joinsAcrossBoundary(before: string, after: string): boolean;
