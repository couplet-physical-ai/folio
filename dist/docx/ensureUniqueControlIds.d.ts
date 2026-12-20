/**
 * Headless `w:sdtPr/w:id` normalization for a `.docx` buffer.
 *
 * A content control names itself by `w:id`, and the package model holds
 * every control by that id. A package can repeat one: a producer that copied
 * a control, or merged two documents, wrote the same id twice. The first
 * control in document order keeps its id; each later control carrying it gets
 * an id the package does not use. Every control is kept, and so is everything
 * else in the part.
 *
 * Alternate content (`mc:Fallback`) restates the controls of its `mc:Choice`
 * under the same ids for older readers, and the parser reads one of the two,
 * so a fallback's ids are reserved but never counted as a repeat.
 */
/** Part texts that renumber repeated ids, and how many they renumber. */
export type PackageControlIdUpdates = {
    /** The rewritten text of each part that repeats an id, by path. */
    updates: Map<string, string>;
    reminted: number;
};
/**
 * The part texts that give each content control after the first carrying an
 * id an id of its own; `undefined` when a part does not scan, since it may
 * hold ids a new one would repeat. The body's controls win the
 * first-occurrence rule.
 */
export declare const uniqueControlIdUpdates: (partTexts: ReadonlyMap<string, string>) => PackageControlIdUpdates | undefined;
export type EnsureUniqueControlIdsResult = {
    /** The normalized `.docx`; the input bytes when nothing repeated. */
    docx: Uint8Array;
    /** Controls given a new id. */
    reminted: number;
};
/**
 * Give each content control after the first carrying an id an id of its own.
 * A signed package, or a part that does not scan, is left as it is.
 */
export declare const ensureUniqueControlIds: (docx: Uint8Array) => Promise<EnsureUniqueControlIdsResult>;
