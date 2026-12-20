import { type ZipArchive } from "@stll/docx-core/zip";
/** Resolve an internal URI reference once, before comparing it with ZIP entries. */
export declare const resolvePackageRelationshipTarget: (target: string, relsPath: string) => string | undefined;
/**
 * Whether an entry path would escape the package when a host writes the archive
 * to disk: absolute, backslash-separated, or climbing out through `..`. This is
 * the only thing a save refuses, and it is about the archive, not the document.
 *
 * The full repack removes such an entry along with its references; the
 * selective path bails to the full repack rather than overlay one part on top
 * of a package carrying one. Both read this predicate, so neither can drift
 * into passing what the other blocks.
 */
export declare const isUnsafePackagePath: (path: string) => boolean;
/** Drop the entries whose path a save refuses. Every other part survives. */
export declare const removeUnsafeEntries: (zip: ZipArchive) => void;
/** What reconciliation removed to make the package internally consistent. */
export type PackageReferenceRepair = {
    /** Parts a relationship named that the package does not hold. */
    danglingRelationships: string[];
    /** Parts a content-type override named that the package does not hold. */
    danglingOverrides: string[];
    /**
     * `<part>|<id>` pairs: an `r:*`-style attribute in `part` named a
     * relationship id that reconciliation just removed from `part`'s own
     * `.rels` (because that relationship's target was itself a dangling
     * reference). Dropping the relationship without also dropping the
     * attribute that names it would trade one dangling reference for another —
     * a `.rels` entry pointing nowhere becomes a content attribute pointing at
     * nothing in its own `.rels`, which is no more valid.
     */
    orphanedIdReferences: string[];
};
/**
 * Make the package internally consistent before it is written: every internal
 * relationship target and every content-type override must name a part the
 * output actually holds.
 *
 * A part is rewritten only when something was dropped from it, so a package
 * that needs no repair leaves byte for byte as it arrived. Running this on an
 * already-reconciled package therefore reports nothing and changes nothing,
 * which is what the repack tests assert about their own output.
 */
export declare const reconcilePackageReferences: (zip: ZipArchive, compressionLevel: number, source?: ZipArchive) => Promise<PackageReferenceRepair>;
/**
 * What {@link checkPackageIntegrity} found wrong with a package. Both fields
 * are empty for a package where every internal relationship resolves and
 * every reference to one does too — the state {@link reconcilePackageReferences}
 * is meant to leave behind, and the state a save must never regress from.
 */
export type PackageIntegrityReport = {
    /**
     * `<part>|<id>` pairs: an `r:*`-style attribute in `part` names a
     * relationship id absent from `part`'s own `.rels` — the id was never
     * declared, or a repair (this module's or any other) dropped it without
     * also dropping the attribute that names it.
     */
    unresolvedReferences: string[];
    /**
     * `<relsPart>|<target>` pairs: an internal (non-external) relationship in
     * `relsPart` names a target the package does not hold.
     */
    danglingRelationshipTargets: string[];
};
/**
 * Verify the two invariants an OPC package must hold for a conforming
 * consumer to accept it: every `r:*` reference in an XML part resolves in
 * that part's own `.rels`, and every internal relationship target names a
 * part the package actually holds.
 *
 * A read-only counterpart to {@link reconcilePackageReferences} — that
 * function repairs a package by removing what does not resolve; this one
 * only reports what still does not, so a test can assert a save produced
 * nothing for it to find. Cheap enough to run after every repack in a test
 * or a corpus-gate invariant: one pass over the `.rels` parts building an id
 * census, one pass over the XML parts checking references against it.
 */
export declare const checkPackageIntegrity: (zip: ZipArchive) => Promise<PackageIntegrityReport>;
