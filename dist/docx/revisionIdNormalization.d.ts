import { type TaggedErrorClass } from "better-result";
declare const RevisionIdCollisionErrorBase: TaggedErrorClass<"RevisionIdCollisionError">;
/**
 * Two revision elements in one package claimed the same `w:id`.
 *
 * `w:id` on a revision element is unique across the package, so a collision is
 * a package a consumer may reject rather than a cosmetic detail. The
 * normalization below hands every id it emits to one choke point, which throws
 * this rather than letting the duplicate reach the ZIP.
 */
export declare class RevisionIdCollisionError extends RevisionIdCollisionErrorBase<{
    message: string;
    revisionId: number;
    part: string;
}> {
}
export declare const REVISION_ELEMENT_NAMES: Set<string>;
/**
 * Keep physical tracked-change element ids unique across a package.
 *
 * Live editor marks and operation receipts keep their logical revision IDs.
 * Saving assigns fresh IDs only where one logical change was split into
 * multiple physical OOXML wrappers; reopening therefore exposes the physical
 * wrapper IDs that the file format requires.
 */
export declare const normalizeRevisionIdsInXmlParts: (parts: ReadonlyMap<string, string>) => Map<string, string>;
export {};
