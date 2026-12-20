/**
 * Runs that a join moves into another paragraph take that paragraph's style.
 *
 * Deleting across a paragraph break (Backspace or Delete at the break, a
 * deletion or typing over a selection that spans paragraphs) runs the later
 * paragraph's remaining text on into the earlier one. A run's direct
 * formatting is its own and stays; what the later paragraph's style lent it
 * does not travel, and it reads in the style of the paragraph it now belongs
 * to. The document styles plugin re-reads those runs after an ordinary edit.
 *
 * A transaction that re-reads the runs it moves itself (resolving a tracked
 * change, an operation that merges paragraphs) says so with
 * {@link JOINED_RUNS_RESTYLED_META}, and is left as it is.
 */
import type { Extension } from "../types.js";
export declare const JOINED_RUNS_RESTYLED_META = "joinedRunsRestyled";
export declare const JoinedRunStyleExtension: (options?: Partial<Record<never, never>> | undefined) => Extension;
