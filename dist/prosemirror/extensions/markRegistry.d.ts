/**
 * Every mark the editor schema declares, and the order they nest in.
 *
 * `StarterKit` builds the schema from this record and from nothing else, so
 * `SchemaMarkName` is the set of marks that exist rather than a list beside it
 * — a table that must decide something per mark (what the painter does with
 * it) can be checked total against this union, and a mark added without that
 * decision does not compile.
 *
 * The record answers which marks exist and how each is built; its key order
 * answers nothing. `MARK_NESTING_ORDER` is the registration order, and
 * registration order is DOM nesting order.
 */
import { HyphenElementExtension } from "./marks/HyphenElementExtension.js";
import type { MarkExtension } from "./types.js";
export declare const MARK_EXTENSIONS: {
    readonly bold: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly italic: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly underline: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly strike: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly textColor: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly runShading: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly highlight: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly fontSize: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly fontFamily: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly language: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly superscript: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly subscript: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly hyperlink: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly allCaps: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly smallCaps: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly footnoteRef: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly characterSpacing: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly emboss: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly imprint: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly hidden: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly textShadow: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly emphasisMark: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly textOutline: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly rtl: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly textEffect: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly runFormattingOverride: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly characterStyle: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly hyphenElement: typeof HyphenElementExtension;
    readonly runIdentity: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly comment: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly insertion: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly deletion: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly runPropertyChange: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
    readonly inlineWrapper: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
};
/** A mark the editor schema declares. */
export type SchemaMarkName = keyof typeof MARK_EXTENSIONS;
/**
 * Outermost first: the order the editor registers marks in, which is the order
 * it nests their DOM elements in.
 *
 * Five of these marks are containers on the save leg as well, and their
 * relative order is that leg's rather than a choice made here.
 * `extractParagraphContent` opens a comment range around everything a leaf
 * produces. For an editor-created revision, the existing wrapper stack owns
 * the change, followed by the hyperlink and the runs it holds. So the save
 * writes `w:commentRangeStart … w:bdo > w:ins > w:hyperlink > w:r`, and the
 * editor DOM nests `span.docx-comment > bdo > span.docx-insertion > a`.
 * `markNestingOrder.test.ts` holds the two legs to each other.
 *
 * `runIdentity` is the fifth: `w:r` is the element it names, and it is the
 * innermost element that leg emits.
 *
 * Every other mark is a run property or run content: it has no element of its
 * own in OOXML, so the save leg ranks it against nothing and its place here is
 * a presentation decision.
 */
export declare const MARK_NESTING_ORDER: readonly [
    "bold",
    "italic",
    "underline",
    "strike",
    "textColor",
    "runShading",
    "highlight",
    "fontSize",
    "fontFamily",
    "language",
    "superscript",
    "subscript",
    "allCaps",
    "smallCaps",
    "footnoteRef",
    "characterSpacing",
    "emboss",
    "imprint",
    "hidden",
    "textShadow",
    "emphasisMark",
    "textOutline",
    "rtl",
    "textEffect",
    "runFormattingOverride",
    "characterStyle",
    "hyphenElement",
    "comment",
    "inlineWrapper",
    "insertion",
    "deletion",
    "hyperlink",
    "runPropertyChange",
    "runIdentity"
];
