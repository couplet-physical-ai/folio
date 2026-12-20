/**
 * Selective Save Tripwire
 *
 * Compares the bytes produced by selective save against a full repack of the
 * same document, so CI and local soak can detect divergence between the two
 * paths before it reaches a user's `.docx`.
 *
 * Tripwire NEVER blocks a save. The host receives a structured `TripwireResult`
 * via callback and decides what to do (log, surface as observability event,
 * fail a CI assertion, etc.).
 *
 * The diff ignores `docProps/core.xml` because both paths refresh
 * `dcterms:modified` with the current wall clock and would always disagree.
 */
export type TripwireResult = {
    kind: "match";
} | {
    kind: "selective-skipped";
    reason: string;
} | {
    kind: "entry-set-diff";
    onlyInSelective: readonly string[];
    onlyInFull: readonly string[];
} | {
    kind: "entry-byte-diff";
    path: string;
    selectiveSize: number;
    fullSize: number;
};
export declare function compareSelectiveVsFull(selective: ArrayBuffer | null, full: ArrayBuffer): Promise<TripwireResult>;
