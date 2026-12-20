/**
 * The source's comments carried onto the output.
 *
 * With `comments: "keep"` a comment travels when the output places its
 * reference: the comment itself goes into the output's comments part (a
 * new one, or after the template's own comments with ids above theirs),
 * and its range is written where the output places both of its ends. The
 * parts that extend comments (replies and done state, durable ids, dates,
 * people) come along, holding only the entries of the comments carried.
 * A comment whose reference the output does not place (it sits in an
 * omitted block, in a note or a header) is left out and counted.
 */
import { Result } from "better-result";
import { type XmlElement } from "../../xmlParser.js";
import type { AnalyzedDocument } from "./blocks.js";
import { type ExpectedSegment } from "./plan.js";
import { type SourcePart } from "./sourceHeaders.js";
import type { TemplatePlanError } from "./types.js";
/** The comments part and the parts that extend it, by what they hold. */
/** What names one of the comment parts in a package. */
export type CommentPartDefinition = {
    type: string;
    contentType: string;
    fileName: string;
};
export type CommentPartKind = "comments" | "commentsExtended" | "commentsIds" | "commentsExtensible" | "people";
export declare const COMMENT_PARTS: Readonly<Record<CommentPartKind, CommentPartDefinition>>;
export type CommentExtension = Exclude<CommentPartKind, "comments">;
export declare const COMMENT_EXTENSIONS: readonly CommentExtension[];
/** A part of a document read raw. */
export type CommentExtensionPart = {
    kind: CommentExtension;
    path: string;
    xml: string;
    root: XmlElement;
};
export type SourceComments = {
    part: SourcePart;
    /** Every comment of the part a copy can carry, by its id. */
    byId: Map<string, XmlElement>;
    /** Comments the part holds, carriable or not. */
    total: number;
    extensions: CommentExtensionPart[];
};
/** The path of the part a document's main part names for `type`. */
export declare const commentPartPath: ({ pkg }: AnalyzedDocument, type: string) => string | null;
/** A part read raw; null where the package holds none there. */
export declare const readCommentExtension: (document: AnalyzedDocument, kind: CommentExtension) => Promise<Result<CommentExtensionPart | null, TemplatePlanError>>;
/** The source's comments and the parts that extend them; null without any. */
export declare const readSourceComments: (source: AnalyzedDocument) => Promise<Result<SourceComments | null, TemplatePlanError>>;
/** The comment marks a list of placed paragraphs' segments holds, by kind. */
export declare const placedCommentMarks: (paragraphs: Iterable<readonly ExpectedSegment[]>) => Record<"start" | "end" | "reference", Set<string>>;
/** The highest comment id a document's comments part uses; -1 for none. */
export declare const highestCommentId: (root: XmlElement | null) => number;
/** Paragraph ids (`w14:paraId`) the given comments hold. */
export declare const commentParagraphIds: (comments: Iterable<XmlElement>) => Set<string>;
/**
 * The entries of an extension part the carried comments use: an entry
 * that names a paragraph (`paraId`) is kept when a carried comment holds
 * it, one that names only a durable id when a kept entry names that id.
 * People stay whole.
 */
export declare const keptExtensionEntries: (extensions: readonly CommentExtensionPart[], paragraphIds: ReadonlySet<string>) => Map<CommentExtension, XmlElement[]>;
/** The part's own XML without the entries it does not keep; null when a
 *  removal cannot be placed. */
export declare const withEntriesOnly: (part: CommentExtensionPart, kept: readonly XmlElement[]) => string | null;
/** Entries of a source part as markup for another part's root: each brings
 *  the namespaces its own root declares. */
export declare const entriesMarkup: (root: XmlElement, entries: readonly XmlElement[]) => string;
