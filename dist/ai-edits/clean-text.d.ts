import type { Mark, Node as PMNode, Schema } from "prosemirror-model";
import type { PageBreakRunAttrs } from "../prosemirror/schema/nodes.js";
import { type NoteReferenceKind } from "../utils/noteReferenceLabels.js";
import { type NoteReferenceLabels } from "./note-references.js";
/**
 * "Post-tracked-changes" view of a textblock: the string the user
 * would see if every existing tracked change were accepted.
 * `deletion`-marked text is skipped, `insertion`-marked text is
 * included as plain text, everything else is included as-is.
 *
 * `offsets[i]` is the absolute ProseMirror position to use when you
 * want to anchor at the character at clean-offset `i`. `offsets`
 * has length `text.length + 1` so callers can ask for the position
 * immediately after the last character, which is the right anchor
 * for an insertion at end-of-block.
 *
 * This is the view the AI should reason against (so it doesn't see
 * `"shallmust"` smashed together) and the view the apply engine's
 * find-string lookup should run against (so the same offsets it
 * sent us still resolve to the right PM positions on a doc with
 * pending tracked changes).
 */
export type CleanBlockText = {
    text: string;
    offsets: number[];
    /**
     * Zero-width structural carriers projected at their clean-text boundary.
     *
     * A single clean offset cannot identify both sides of an atom: the PM
     * position immediately after the preceding character is before the atom,
     * while the next character starts after it. Callers that select text must
     * resolve through {@link resolveCleanTextRange}; indexing `offsets`
     * directly can accidentally absorb the carrier into an adjacent range.
     */
    structuralBoundaries: readonly CleanTextStructuralBoundary[];
};
export type CleanTextStructuralBoundary = {
    type: "pageBreakRun";
    /** Clean-text offset at which the zero-width carrier occurs. */
    offset: number;
    /** PM range owned by the carrier. */
    from: number;
    to: number;
    /** Preserved even though `clear` does not alter page-break layout. */
    clear?: PageBreakRunAttrs["clear"];
    /** Whether the post-tracked-changes projection retains this carrier. */
    presentInCleanView: boolean;
} | {
    /**
     * A field result: several clean-text characters over a single PM
     * position. Only the whole span is addressable, so a text range may
     * start or end at its edges but never inside it.
     */
    type: "field";
    offset: number;
    /** Characters the result contributes; always greater than one. */
    length: number;
    from: number;
    to: number;
} | {
    /**
     * A footnote or endnote reference, read as its marker (`[^1]`). The
     * marker is not text: a range may start or end at its edges but never
     * inside it, and no text change may rewrite or remove it.
     */
    type: "noteReference";
    offset: number;
    /** Characters the marker contributes. */
    length: number;
    from: number;
    to: number;
    noteType: NoteReferenceKind;
    noteId: string;
};
type ResolveCleanTextRangeOptions = {
    cleanBlock: CleanBlockText;
    startOffset: number;
    endOffset: number;
};
/**
 * Resolve clean-text offsets without selecting a structural atom.
 *
 * A range wholly on one side of a zero-width boundary is biased away from the
 * atom. A range spanning both sides, or cutting into a field result, is
 * unrepresentable as a generic text selection and returns `null`; a structural
 * operation must own that mutation instead.
 */
export declare const resolveCleanTextRange: ({ cleanBlock, startOffset, endOffset, }: ResolveCleanTextRangeOptions) => {
    from: number;
    to: number;
} | null;
/** Whether the clean view leaves out an inline node. */
export declare const isOmittedFromCleanView: (node: PMNode) => boolean;
/** Read inline text the way the saved story reads it, with proposals rejected. */
export declare const isOmittedFromSavedSuggestionText: (node: PMNode) => boolean;
export type BuildCleanBlockTextOptions = {
    /**
     * `"text"` reads a field as the result Word shows, which is the view a reader
     * and the AI reason against. `"omitted"` drops it, which is what an alignment
     * coordinate needs: an atom present on only one side must not shift the
     * offsets that locate it.
     */
    fieldResults: "text" | "omitted";
    /**
     * How a footnote/endnote reference reads. Labels numbered over the whole
     * story (`collectNoteReferenceLabels`) give the marker every other reader
     * shows; without them a block numbers its own references. `"sourceText"` is
     * the editor's own text for the reference, which only a comparison of two
     * documents' editor text wants.
     */
    noteReferences?: NoteReferenceLabels | "sourceText";
    view?: "saved-without-suggestions";
};
export declare const buildCleanBlockText: (blockNode: PMNode, blockFrom: number, { fieldResults, noteReferences, view, }?: BuildCleanBlockTextOptions) => CleanBlockText;
/**
 * A "redline-aware" view of a textblock: the same left-to-right traversal as
 * {@link buildCleanBlockText}, but every tracked change and comment anchor is
 * rendered inline with a simple tag rather than being flattened away:
 *
 * - `<ins author="…">text</ins>` for insertion-marked runs,
 * - `<del author="…">text</del>` for deletion-marked runs (tracked moves
 *   surface as plain ins/del, since a move carries the same marks),
 * - `<comment id="N">quoted text</comment>` for comment-anchored runs.
 *
 * Nested annotations (e.g. an inserted run that is also commented) nest their
 * tags in a stable `comment > ins > del` order. Text content and attribute
 * values are XML-escaped so the tags stay unambiguous when embedded in a
 * prompt. Adjacent runs sharing the same annotation coalesce into one tag.
 *
 * This is the view a consumer embeds when it wants the model to reason about
 * the redline itself, in contrast to {@link buildCleanBlockText}'s
 * post-tracked-changes view. A footnote or endnote reference reads as its
 * marker (`[^1]`), numbered within the block.
 */
export declare const buildAnnotatedBlockText: (blockNode: PMNode) => string;
/**
 * {@link buildAnnotatedBlockText} with a story's reference numbering, so a
 * reference reads as the marker every other reader of the story shows.
 */
export declare const buildAnnotatedBlockTextWithNoteReferences: (blockNode: PMNode, noteReferences: NoteReferenceLabels | undefined) => string;
type CleanTextInlineNodesOptions = {
    schema: Schema;
    text: string;
    marks?: readonly Mark[] | undefined;
};
export declare const cleanTextInlineNodes: ({ schema, text, marks, }: CleanTextInlineNodesOptions) => PMNode[];
export {};
