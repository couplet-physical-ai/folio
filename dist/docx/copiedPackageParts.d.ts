/**
 * Package parts a paste copied in from another package: the parts kept markup
 * names (a chart, an embedding, a diagram's parts) and the relationships that
 * name them, in the main document's relationships or in those of the note,
 * comment, header or footer part holding the markup. The model carries such a part as bytes
 * until a save writes it.
 */
import { type OpStory } from "@stll/docx-core/ops";
import type { ZipArchive } from "@stll/docx-core/zip";
import type { Document, Relationship } from "../types/document.js";
/** The main document part, and its relationships. */
export declare const MAIN_DOCUMENT_PART = "word/document.xml";
export declare const MAIN_RELATIONSHIPS_PART = "word/_rels/document.xml.rels";
/** The content type of every relationships part. */
export declare const RELATIONSHIPS_CONTENT_TYPE = "application/vnd.openxmlformats-package.relationships+xml";
/** The relationships part of the part at `path`: `<dir>/_rels/<name>.rels`. */
export declare const relationshipsPartOf: (path: string) => string;
/**
 * A relationship target relative to the part at `partPath`, naming the part
 * at `absolute`: the inverse of {@link resolveRelativePath}.
 */
export declare const relativeTarget: (partPath: string, absolute: string) => string;
/** A target as a part name: percent escapes decoded where they decode. */
export declare const decodedTarget: (target: string) => string;
/** The package path a relationship of the part at `partPath` targets. */
export declare const relationshipTargetPath: (partPath: string, target: string) => string;
/** A relationship, with the path of the part whose relationships hold it. */
export type OwnedRelationship = {
    relationship: Relationship | undefined;
    part: string | undefined;
};
/**
 * Whether two relationships name the same target in the same way: an
 * internal target resolved against the part each belongs to, since the same
 * relative target names another part from another folder.
 */
export declare const sameRelationship: (left: OwnedRelationship, right: OwnedRelationship) => boolean;
/**
 * The relationship ids kept markup names, in any office relationship
 * attribute; undefined when the markup cannot be read.
 */
export declare const relationshipIdsInMarkup: (xml: string) => string[] | undefined;
/**
 * Kept markup with each relationship id `ids` maps renamed, as the same
 * markup otherwise; undefined when the markup cannot be read.
 */
export declare const withRelationshipIds: (xml: string, ids: ReadonlyMap<string, string>) => string | undefined;
/**
 * The model fields holding markup kept verbatim, whose office relationship
 * attributes name relationships of the part holding it: a drawing's or a
 * shape's capture, kept block and inline markup, an image's click and hover
 * links, and a shape's alternate content.
 */
export declare const KEPT_MARKUP_KEYS: ReadonlySet<string>;
/** Every piece of markup kept verbatim in a model value: a note, a comment. */
export declare const keptMarkupIn: (value: unknown) => string[];
type PublishCopiedPackagePartsOptions = {
    document: Document;
    zip: ZipArchive;
    compressionLevel: number;
};
/**
 * Write the parts a paste copied in, each under its content type, and the
 * relationships its kept markup names that the package does not hold yet:
 * the main document's for the body, and a note, comment, header or footer
 * part's own for the content in it. A part the package already holds stays
 * as it is.
 */
export declare const publishCopiedPackageParts: ({ document, zip, compressionLevel, }: PublishCopiedPackagePartsOptions) => Promise<void>;
/** The key a header's or footer's part relationships are kept under. */
export declare const headerFooterRelationshipsKey: (kind: "header" | "footer", rId: string) => string;
/**
 * The relationships the ids of the story part kept under `key` resolve
 * through, as the parser reads them: the part's own, or, for a note or
 * comment part without its own, the main document's. A header or footer
 * part without its own has none: its ids restart in every part.
 */
export declare const partRelationshipsOf: (document: Document, key: string) => ReadonlyMap<string, Relationship> | undefined;
/** Whether `key` names a header's or a footer's part relationships. */
export declare const isHeaderFooterRelationshipsKey: (key: string) => boolean;
/**
 * The key the model keeps a story part's own relationships under, in
 * `annotationRelationships`; undefined for the body, whose relationships are
 * the main document's.
 */
export declare const storyRelationshipsKey: (story: OpStory) => string | undefined;
/**
 * The path of the part holding `story`: a header's or a footer's as the main
 * document's relationships name it, undefined when they name none.
 */
export declare const storyPartPath: (document: Document, story: OpStory) => string | undefined;
/** The absolute package path a main document relationship targets. */
export declare const mainRelationshipTarget: (target: string) => string;
export {};
