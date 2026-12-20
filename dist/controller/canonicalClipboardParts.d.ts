/**
 * The package parts copied markup names, carried from the package it was
 * copied from into the one it is pasted into.
 *
 * Kept markup (an opaque drawing, an embedded object, a kept block) names its
 * parts by relationship id: a chart, an embedding, a diagram's parts, each
 * with relationships of its own. The ids are the main document's in the body
 * and the holding part's own in a note, a comment, a header or a footer. The
 * model does not hold those parts, so a copy reads them from the source
 * package ahead of the paste, and the paste copies each one under a fresh
 * part name and relationship id.
 */
import { Result } from "better-result";
import type { Slice } from "prosemirror-model";
import { type OpStory } from "@stll/docx-core/ops";
import type { CopiedPackagePart, Document, Relationship } from "../types/document.js";
/** A part read from the source package. */
type SourcePart = {
    readonly data: Uint8Array;
    readonly contentType: string;
};
/**
 * The parts of a copy's source package that its kept markup reaches, read
 * ahead of a paste into another package, by their paths in that package.
 */
export type ClipboardPackageParts = {
    /** The document the parts were read from: a paste uses them only with it. */
    readonly source: Document;
    readonly parts: ReadonlyMap<string, SourcePart>;
};
/** Every piece of markup a slice's nodes keep. */
export declare const sliceKeptMarkup: (slice: Slice) => string[];
/**
 * The kept markup of the notes and comments a slice references, read from the
 * document it was copied from, by the part holding them: `footnotes`,
 * `endnotes` or `comments`.
 */
export declare const sliceAnnotationMarkup: (slice: Slice, document: Document) => Map<string, string[]>;
/**
 * The relationships kept markup in `story` names its parts by, with the path
 * of the part holding them: the main document's for the body, the story
 * part's own otherwise, or the main document's for a note part without its
 * own, as the parser reads it.
 */
export declare const storyRelationshipsOf: (document: Document, story: OpStory) => {
    relationships: ReadonlyMap<string, Relationship> | undefined;
    partPath: string | undefined;
};
/**
 * Read the parts the kept markup among `markup` names from `document`'s own
 * package, with every part those parts' relationships reach: the markup
 * copied from `story` through that story's relationships, and each of
 * `annotationMarkup` through its note or comment part's own. Undefined when
 * the document has no package bytes.
 */
export declare const readClipboardPackageParts: ({ document, markup, annotationMarkup, story, }: {
    document: Document;
    markup: readonly string[];
    /** The kept markup of copied notes and comments, by the part holding it. */
    annotationMarkup?: ReadonlyMap<string, readonly string[]>;
    /** The story the markup was copied from; the body when absent. */
    story?: OpStory;
}) => Promise<ClipboardPackageParts | undefined>;
type PartCopierOptions = {
    parts: ClipboardPackageParts;
    /**
     * The source relationships the markup's ids name: the main document's, or
     * those of the story part the markup was copied from.
     */
    sourceRelationships: ReadonlyMap<string, Relationship>;
    /** The part `sourceRelationships` belong to; the main document when absent. */
    sourcePart?: string;
    /** The paste's destination, whose package the copies must not collide with. */
    destination: Document;
    /**
     * The destination's relationships, which receive the copied ones: the main
     * document's, or those of the story part the markup lands in.
     */
    relationships: Map<string, Relationship>;
    /** The part `relationships` belong to; the main document when absent. */
    destinationPart?: string;
    /** The destination's copied parts, which receive the copies. */
    copiedParts: Map<string, CopiedPackagePart>;
    /**
     * The media the paste stages beside the copies, by path: a picture the
     * same paste imports holds its name there, so no copy takes it.
     */
    stagedMedia?: ReadonlyMap<string, unknown>;
    /** A relationship id the destination does not hold yet. */
    freshRelationshipId: () => string;
    /**
     * The name each source part was copied under, shared by the copiers of one
     * paste so a part the body's, a note's and a comment's markup all name is
     * copied once.
     */
    copiedPaths?: Map<string, string>;
};
/**
 * Why a copy failed: the source relationships do not hold what the markup
 * names (`unresolved`), or a part it reaches was not read from the source
 * package or the destination package cannot be read (`unreadable`).
 */
export type PartCopyFailure = {
    type: "unresolved" | "unreadable";
};
/**
 * Copies the parts kept markup names into the destination: each relationship
 * under a fresh id, each internal target with its own relationships under a
 * fresh part name beside its source name. A part outside the main document's
 * folder is copied into it, keeping its own folder below it. A part two
 * pieces of markup share is copied once, and a copy that cannot reach every
 * part it needs copies nothing.
 */
export declare const createPartCopier: ({ parts, sourceRelationships, sourcePart, destination, relationships, destinationPart, copiedParts, stagedMedia, freshRelationshipId, copiedPaths, }: PartCopierOptions) => {
    /** Copy what each of `ids` names; the map from each to its copy's id. */
    copy: (ids: readonly string[]) => Result<ReadonlyMap<string, string>, PartCopyFailure>;
};
export {};
