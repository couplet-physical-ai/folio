import { type Err, type Ok, Result, type TaggedErrorClass } from "better-result";
import { MalformedXmlReferenceError } from "@stll/docx-core/xml";
import type { Document } from "../types/document.js";
import { type DocxInput } from "../utils/docxInput.js";
import { MalformedPackageRelationshipsError } from "./packageRelationshipsRoot.js";
import { type ParseOptions } from "./parser.js";
declare const CanonicalDocxInputErrorBase: TaggedErrorClass<"CanonicalDocxInputError">;
export declare class CanonicalDocxInputError extends CanonicalDocxInputErrorBase<{
    message: string;
    cause?: unknown;
}> {
}
/** Why a package cannot seed a canonical session. */
export type CanonicalDocxInputFailure = CanonicalDocxInputError | MalformedXmlReferenceError | MalformedPackageRelationshipsError;
/**
 * Canonical seeding supports plaintext packages; refuse encryption before ZIP
 * normalization. A package that repeats a paragraph, content control or
 * revision id is given unique ones, every paragraph, control and revision
 * kept.
 */
export declare const prepareCanonicalDocxInput: (input: DocxInput) => Promise<Err<ArrayBuffer, CanonicalDocxInputFailure> | Ok<Uint8Array<ArrayBufferLike>, CanonicalDocxInputFailure>>;
/** A canonical input package and the paragraph ids normalizing it minted. */
export type CanonicalDocxSource = {
    docx: Uint8Array<ArrayBufferLike>;
    /**
     * Ids written for paragraphs the package names none for, or names one
     * another paragraph already holds: they say nothing about the paragraph
     * across versions of the document.
     */
    mintedParaIds: ReadonlySet<string>;
    /** IDs of the physical revision records the package holds. */
    revisionIds: ReadonlySet<number> | undefined;
};
/** {@link prepareCanonicalDocxInput}, with the paragraph ids it minted. */
export declare const prepareCanonicalDocxSource: (input: DocxInput) => Promise<Result<CanonicalDocxSource, CanonicalDocxInputFailure>>;
/** A package read for a canonical session. */
export type CanonicalDocx = {
    document: Document;
    /** The paragraph ids normalizing the package minted. */
    mintedParaIds: ReadonlySet<string>;
};
/**
 * How an editor parses a package it opens in a canonical session: no
 * template-variable scan, fonts loaded after the first render.
 */
export declare const CANONICAL_DOCX_PARSE_OPTIONS: Readonly<Pick<ParseOptions, "detectVariables" | "preloadFonts">>;
/**
 * Read a package for a canonical session: normalize it
 * ({@link prepareCanonicalDocxSource}) and parse the result. A save of the
 * document writes each part the session leaves as read with the package's
 * own bytes, so normalizing changes no part an edit does not reach.
 */
export declare const openCanonicalDocx: (input: DocxInput, options?: ParseOptions) => Promise<Result<CanonicalDocx, CanonicalDocxInputFailure>>;
type OpenScheduler = {
    now: () => number;
    yield: () => Promise<void>;
};
/**
 * {@link openCanonicalDocx} for an editor that keeps the document it opens to
 * itself, so the first session it seeds may take the document without a copy.
 */
export declare const openOwnedCanonicalDocx: (input: DocxInput, options?: ParseOptions, scheduler?: OpenScheduler | undefined) => Promise<Result<CanonicalDocx, CanonicalDocxInputFailure>>;
/**
 * Whether `document` is one an editor opened for itself and no session has
 * taken yet; asking takes it, so only the first session shares it.
 */
export declare const takeOwnedDocument: (document: object) => boolean;
/**
 * Whether each story paragraph holds a paraId and no two paragraphs hold the
 * same one: the ids a canonical session addresses paragraphs by.
 */
export declare const holdsUniqueParagraphIds: (document: Document) => boolean;
/**
 * Whether a model already holds the ids a canonical session addresses its
 * paragraphs and revisions by, each once.
 */
export declare const holdsUniqueSeedIds: (document: Document) => boolean;
/**
 * A host's document model, ready to seed a canonical session. A model whose
 * paragraphs and revisions already hold unique ids opens as it is. Any other is written to
 * its package and read back through {@link prepareCanonicalDocxInput}, so its
 * paragraphs get exactly the ids that package gets when it is opened as
 * bytes: one owner establishes ids for both entry points.
 */
export declare const prepareCanonicalDocumentInput: (document: Document) => Promise<Err<Document, CanonicalDocxInputFailure> | Ok<Document, CanonicalDocxInputFailure>>;
export {};
