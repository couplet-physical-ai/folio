/**
 * A package names its main document through the `officeDocument` relationship,
 * and nothing requires that name to be `word/document.xml`: some producers write
 * `word/document2.xml`. The parts the main document names by relationship
 * (styles, numbering, settings, notes, comments and the like, ECMA-376 Part 1
 * §11.3) are not bound to their conventional names either. Every reader and
 * writer here works at the standard paths, so a package opens with those parts
 * moved there, and every save reads the package it writes over through
 * {@link readPackageForSave}, which moves them the same way. Which part a
 * package names as its main document is answered by
 * {@link mainDocumentPartPath} alone.
 */
import { ZipArchive } from "@stll/docx-core/zip";
/** The reads that find a package's main document. */
export type PackagePartReader = {
    paths: () => readonly string[];
    text: (path: string) => Promise<string | undefined>;
};
/**
 * The part the package's `officeDocument` relationship names, as the archive
 * spells it, or `undefined` when the package names no part it holds.
 */
export declare const mainDocumentPartPath: (source: ZipArchive | PackagePartReader) => Promise<string | undefined>;
/**
 * Moves the main document, and each part it names by a known relationship
 * type, to the standard path every reader and writer here works at. Returns
 * whether anything moved. What is not a word processing main part, a theme
 * package say, stays put.
 */
export declare const moveToStandardPartPaths: (zip: ZipArchive) => Promise<boolean>;
/**
 * The package a save writes over, with its main document at the standard
 * path. Every save entry that takes the bytes of an opened package reads them
 * here, so bytes handed over as the producer wrote them save to one main part
 * exactly as the bytes the reader kept do.
 */
export declare const readPackageForSave: (bytes: Uint8Array | ArrayBuffer) => Promise<ZipArchive>;
