/**
 * Which prefixes a WordprocessingML part spells its namespaces with.
 *
 * A prefix is an alias: `<w:p>`, `<x:p>` and an unprefixed `<p>` under a
 * default namespace are the same paragraph when the prefix (or the default)
 * is bound to the WordprocessingML URI. The parser resolves names by URI, so
 * every such package opens. The patchers that work on part XML as a string
 * (`ensureParaIds`, the selective-save splices) find elements by their
 * literal tags instead, and a literal `<w:p` finds nothing in a part that
 * spells it `<x:p`: the patch reports success having touched nothing.
 *
 * {@link resolveWordprocessingPrefixes} is the one place those patchers ask
 * how a part spells WordprocessingML, the `w14` extensions and
 * markup compatibility (`mc`). A patcher either scans with every prefix the
 * part binds, or checks the names its literal scan needs in their namespace
 * scope. A prefix conflict on one of those names is refused.
 */
/** How one part spells the namespaces a string-level patcher scans for. */
export type WordprocessingPrefixes = {
    /**
     * Prefixes bound to WordprocessingML (Transitional or Strict), `""` for the
     * default namespace. Never empty: an undeclared part reads as `w`.
     */
    main: readonly string[];
    /** Prefixes bound to the `w14` extensions namespace. */
    w14: readonly string[];
    /** Whether a `w14` prefix is declared on the root (else `w14` is assumed). */
    w14Declared: boolean;
    /** Prefixes bound to markup compatibility (`mc`). */
    mc: readonly string[];
    /** Whether an `mc` prefix is declared on the root (else `mc` is assumed). */
    mcDeclared: boolean;
    /**
     * The spelling folio's serializer writes: WordprocessingML only as `w`,
     * `w14` and `mc` under their conventional prefixes. Splicing serializer
     * output into a part is only sound when this holds.
     */
    canonical: boolean;
};
export type WordprocessingPrefixResolution = {
    type: "resolved";
    prefixes: WordprocessingPrefixes;
} | {
    type: "unsupported";
    reason: string;
};
export declare const resolveWordprocessingPrefixes: (xml: string) => WordprocessingPrefixResolution;
/** Root spelling for a selective scan whose relevant nested names are checked separately. */
export declare const resolveSelectiveScanPrefixes: (xml: string) => WordprocessingPrefixResolution;
/**
 * Whether a patcher that reads `<w:…>` literally sees every element it looks
 * for in `xml`, and may splice the serializer's `w:` markup into it.
 *
 * True for the canonical spelling. Also true when the part binds
 * WordprocessingML under an extra prefix besides `w` but never spells the
 * names the patcher scans under that alias, or binds markup compatibility
 * under another prefix. Relevant nested names are checked in their own scope.
 */
export declare const splicesAsCanonical: (xml: string, localNames: readonly string[]) => boolean;
/** The names the paragraph splices scan for: paragraphs, their containers and ids. */
export declare const PARAGRAPH_SCAN_NAMES: readonly ["p", "tc", "txbxContent", "paraId", "textId"];
/** Whether `xml` spells WordprocessingML the way folio's serializer does. */
export declare const hasCanonicalWordprocessingPrefixes: (xml: string) => boolean;
/** `<p`, `<w:p`, … — the open-tag literal of `localName` under `prefix`. */
export declare const openTagLiteral: (prefix: string, localName: string) => string;
/** `</p>`, `</w:p>`, … — the close-tag literal of `localName` under `prefix`. */
export declare const closeTagLiteral: (prefix: string, localName: string) => string;
/**
 * Whether `xml` opens `localName` under one of `prefixes` at `start`, and the
 * length of the literal that matched (`-1` when none did). The character after
 * the name must end it, so `<w:pPr` is not `<w:p`.
 */
export declare const matchOpenTag: (xml: string, start: number, prefixes: readonly string[], localName: string) => number;
/** The length of the close tag of `localName` under one of `prefixes` at `start`, or -1. */
export declare const matchCloseTag: (xml: string, start: number, prefixes: readonly string[], localName: string) => number;
