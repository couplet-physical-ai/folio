/**
 * How a comparison lines up the inline atoms (fields, pictures, page breaks)
 * of one reviewed block with the revised block it stands for, whatever the
 * atoms are read from. A reader gives each block its clean text, its supported
 * atoms with their clean-text offsets and identity keys, and the zero-width
 * topology it cannot restore; everything here is decided on those alone.
 */
/** One supported atom of a block, as alignment sees it. */
export type AlignableAtom = {
    /** Clean-text characters before the atom in its block. */
    readonly offset: number;
    /** The atom's document facts, equal exactly when the atoms are the same. */
    readonly key: string;
    /** The field result the atom shows as text, or `null` for any other atom. */
    readonly resultText: string | null;
};
/** One block of a story, as alignment sees it. */
type AlignableBlock = {
    /** The block's kind: blocks of two kinds never align. */
    readonly blockType: string;
    readonly cleanText: string;
    readonly supported: readonly AlignableAtom[];
    /** Inline atoms the comparison cannot restore, which must agree where it restores one. */
    readonly unsupportedTopology: readonly {
        readonly offset: number;
        readonly key: string;
    }[];
};
/** A revised reference names a note the redline's package does not have. */
export declare const MISSING_NOTE_DETAIL = "a note reference names a footnote or endnote the base document does not have";
/** Whether two blocks read the same and agree on the atoms beside supported ones. */
export declare const sameBlockTopology: (left: AlignableBlock, right: AlignableBlock) => boolean;
/** Whether two blocks hold the same supported atoms at the same offsets. */
export declare const sameSupportedAtoms: (left: AlignableBlock, right: AlignableBlock) => boolean;
/** Which field results each clean-text offset's atoms show. */
export declare const fieldResultOwnershipOf: (atoms: readonly AlignableAtom[]) => ReadonlyMap<number, ReadonlySet<string>>;
type OwnsFieldResultOptions = {
    ownership: ReadonlyMap<number, ReadonlySet<string>>;
    offset: number;
    resultText: string;
};
/** Whether the other side has a field showing `resultText` at `offset`. */
export declare const ownsFieldResult: ({ ownership, offset, resultText, }: OwnsFieldResultOptions) => boolean;
type MatchingAtomsOptions = {
    live: readonly AlignableAtom[];
    target: readonly AlignableAtom[];
};
/**
 * The atoms both blocks keep, as `[liveIndex, targetIndex]` pairs: atoms at
 * one clean-text offset are matched in order among themselves, never across
 * offsets.
 */
export declare const matchingAtoms: ({ live, target, }: MatchingAtomsOptions) => readonly [number, number][];
/** Where an unmatched revised atom goes: beside a matched reviewed atom of its offset. */
type InsertionAnchor = {
    readonly liveIndex: number;
    readonly side: "before" | "after";
};
type InsertionAnchorsOptions = MatchingAtomsOptions & {
    matches: readonly (readonly [number, number])[];
};
/**
 * For each revised atom no reviewed atom matches, the matched reviewed atom
 * at the same offset it goes before (the next one) or, failing that, after
 * (the previous one). Atoms of an offset with no match have no anchor.
 */
export declare const insertionAnchors: ({ live, target, matches, }: InsertionAnchorsOptions) => ReadonlyMap<number, InsertionAnchor>;
/** What a planned atom action does to content it replaces or removes. */
export type AtomActionDisposition = "inserted" | "retained";
/**
 * Inline presentation ranges an action writes: replacing retained content
 * writes a deletion beside the insertion.
 */
export declare const atomActionRangeCount: (replaces: AtomActionDisposition | null) => number;
/**
 * Which of the actions at one point goes first. Each writes past what the
 * earlier ones wrote there, so they run in the revised paragraph's order:
 * an atom the revised paragraph holds at an offset stands before the text
 * that starts there, which a replaced atom or a restored note reference
 * writes.
 */
export declare const atomActionTieRank: (kind: "delete" | "insert" | "replace-text" | "replace-atom" | "note-reference") => number;
export {};
