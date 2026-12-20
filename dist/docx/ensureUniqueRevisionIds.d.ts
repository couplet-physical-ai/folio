/**
 * Headless revision `w:id` normalization for a `.docx` buffer.
 *
 * Each tracked change (`w:ins`, `w:del`, a property change, a table cell
 * change) carries a `w:id`, and the package model holds every revision by it.
 * A package can repeat one: a producer that numbered per part, copied a
 * change, or wrote one id across the records of one edit. Each record is
 * still a change of its own. The first record in
 * document order keeps its id; each later record carrying it gets an id the
 * package does not use. Every record is kept, and so is everything else in
 * the part. Range markers (bookmarks, comments, move and custom XML ranges)
 * pair their start and end by id and are left alone.
 *
 * Alternate content (`mc:Fallback`) restates the records of its `mc:Choice`
 * under the same ids for older readers, and the parser reads one of the two,
 * so a fallback's ids are reserved but never counted as a repeat.
 */
/** Part texts that renumber repeated ids, and how many they renumber. */
export type PackageRevisionIdUpdates = {
    /** The rewritten text of each part that repeats an id, by path. */
    updates: Map<string, string>;
    reminted: number;
    /** Every physical revision id claimed by the package. */
    ids: ReadonlySet<number>;
};
/**
 * The part texts that give each revision record after the first carrying an
 * id an id of its own; `undefined` when a part does not scan, since it may
 * hold ids a new one would repeat. The body's records win the
 * first-occurrence rule.
 */
export declare const uniqueRevisionIdUpdates: (partTexts: ReadonlyMap<string, string>) => PackageRevisionIdUpdates | undefined;
export type EnsureUniqueRevisionIdsResult = {
    /** The normalized `.docx`; the input bytes when nothing repeated. */
    docx: Uint8Array;
    /** Revision records given a new id. */
    reminted: number;
};
/**
 * Give each revision record after the first carrying an id an id of its own.
 * A signed package, or a part that does not scan, is left as it is.
 */
export declare const ensureUniqueRevisionIds: (docx: Uint8Array) => Promise<EnsureUniqueRevisionIdsResult>;
