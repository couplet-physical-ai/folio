/**
 * Per-editor follow-up for hyphenation dictionaries a layout run lacked.
 *
 * Framework-neutral so both adapters share one implementation. The layout
 * pipeline hands {@link HyphenationReadiness.track} the dictionaries its run
 * requested but could not use; this editor then re-runs layout when one loads
 * (the load has already invalidated measured paragraphs) and reports a failed
 * one once. Editors that never asked for a dictionary hear nothing about it,
 * and an editor mounted after a failure still learns of it on its first run.
 */
import { type HyphenationDictionaryError, type HyphenationDictionaryId } from "../layout-engine/measure/hyphenationDictionaries.js";
export type HyphenationReadiness = {
    /** Follow up on the dictionaries one layout run lacked. */
    track: (missing: ReadonlySet<HyphenationDictionaryId>) => void;
    /**
     * Ignore loads still pending, as on unmount. A later `track` follows up
     * afresh, so an adapter whose lifecycle re-attaches (React Strict Mode
     * effects) keeps working.
     */
    cancel: () => void;
};
export type HyphenationReadinessOptions = {
    relayout: () => void;
    onError: (error: HyphenationDictionaryError) => void;
};
export declare const createHyphenationReadiness: ({ relayout, onError, }: HyphenationReadinessOptions) => HyphenationReadiness;
