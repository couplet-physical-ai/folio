import { Result } from "better-result";
import { Fragment, type Node as ProseNode, Slice } from "prosemirror-model";
import { type EditorState, type Selection } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
import { type OpStory, type PasteAnnotations } from "@stll/docx-core/ops";
import { type CanonicalCommit, type CanonicalSession, CanonicalSessionError } from "../canonical/canonicalSession.js";
import type { Document, Paragraph } from "../types/document.js";
import { type ClipboardPackageParts } from "./canonicalClipboardParts.js";
type ClipboardAnnotationsOptions = {
    paragraphs: readonly Paragraph[];
    source: Document | undefined;
};
/**
 * The notes and comments the clipboard's references and markers name, read
 * from the document they were copied from; the paste copies each under a
 * fresh id. Without that document the ids could name the destination's own
 * notes and comments: the paste keeps the text and leaves the markers and
 * references out, as a copy made outside the editor holds no comment or note.
 */
export declare const clipboardAnnotations: ({ paragraphs, source, }: ClipboardAnnotationsOptions) => Result<PasteAnnotations | undefined, CanonicalSessionError>;
/**
 * What a copy of a selection takes: its content, and the text boxes lifted
 * out of the group drawings in it, which stand after their paragraph and so
 * outside it. A group's picture takes them along, with the edits made in them.
 */
export type CanonicalCopy = {
    slice: Slice;
    /** By anchor id. */
    textBoxes: ReadonlyMap<string, ProseNode>;
};
export declare const canonicalCopy: ({ doc, selection, }: Pick<EditorState, "doc" | "selection">) => CanonicalCopy;
/** Everything `copy` holds: its content, then the text boxes it takes along. */
export declare const canonicalCopyContent: ({ slice, textBoxes, }: CanonicalCopy) => Fragment;
/** Clipboard slices are input payloads; their paragraph identities and private captures are not owners. */
type PrepareCanonicalPasteOptions = {
    session: CanonicalSession;
    state: EditorState;
    slice: Slice;
    plain?: boolean;
    moveTarget?: number;
    pasteTarget?: number;
    sourceDocument?: Document;
    /**
     * What was copied from `sourceDocument`: the clipboard's HTML, which
     * `slice` was read from, carries neither a picture's markup nor the text
     * boxes drawn in it.
     */
    sourceCopy?: CanonicalCopy;
    /**
     * The parts `sourceDocument`'s package holds that the copied markup names,
     * read ahead of the paste: with them, markup naming parts pastes into
     * another package.
     */
    sourceParts?: ClipboardPackageParts;
    /** The story of `sourceDocument` the slice was copied from; the body when absent. */
    sourceStory?: OpStory;
    /** The story `state` shows, which the paste lands in; the body when absent. */
    story?: OpStory;
    /** The range a move takes, across any group drawing it holds part of. */
    moveSource?: {
        from: number;
        to: number;
    };
};
/**
 * What a paste did in place of keeping markup whose package parts cannot
 * come with it: a clipboard from outside the editor, or a copy whose source
 * package could not be read.
 */
export declare const CANONICAL_PASTE_WARNING_CODES: {
    readonly keptMarkupAsPicture: "kept-markup-as-picture";
    readonly keptMarkupAsText: "kept-markup-as-text";
    readonly keptMarkupDropped: "kept-markup-dropped";
};
/** One substitution a paste made, as data. */
export type CanonicalPasteWarning = {
    code: (typeof CANONICAL_PASTE_WARNING_CODES)[keyof typeof CANONICAL_PASTE_WARNING_CODES];
    /**
     * The part the markup was pasted into: `document`, `footnotes`,
     * `endnotes`, `comments`, or a header's or footer's `header:<rId>` or
     * `footer:<rId>`.
     */
    part: string;
    /** The kept element's name as the markup spells it, such as `w:altChunk`. */
    element: string;
};
/** A prepared paste, with what it pasted in place of markup it could not keep. */
export type CanonicalPasteCommit = CanonicalCommit & {
    readonly warnings: readonly CanonicalPasteWarning[];
};
/**
 * A paste refused or changing nothing. One that changes nothing because it
 * left out every piece it held carries a warning for each piece.
 */
export type CanonicalPasteError = CanonicalSessionError & {
    readonly warnings?: readonly CanonicalPasteWarning[];
};
export declare const prepareCanonicalPaste: ({ session, state, slice: received, plain, moveTarget: dropTarget, pasteTarget: requestedTarget, sourceDocument, sourceCopy, sourceParts, sourceStory, story, moveSource, }: PrepareCanonicalPasteOptions) => Result<CanonicalPasteCommit, CanonicalPasteError>;
/**
 * What a drag that began in the editor takes: the node ProseMirror drags in
 * place of the selection, as for a picture dragged while something else is
 * selected, or else the selection the drag began with.
 */
export declare const draggedSelection: (dragging: EditorView["dragging"], selection: Selection) => Selection;
/** A drag the editor that shows the document took from it. */
type CanonicalDrag = {
    type: "move" | "copy";
    /** What the drag takes, from {@link draggedSelection}. */
    selection: Selection;
    /**
     * The editor's clipboard transforms, which the drop's slice went through:
     * a drag that also takes a group drawing's anchors passes its wider slice
     * through them too.
     */
    transform: (slice: Slice) => Slice;
};
type PrepareCanonicalDropOptions = {
    session: CanonicalSession;
    state: EditorState;
    /** What the drop carries, as the editor reads it. */
    slice: Slice;
    target: number;
    /** Absent for a drag from anywhere else. */
    drag?: CanonicalDrag;
};
/**
 * Prepare a drop. A drag within the editor moves its selection, or copies
 * it as Copy and Paste do: with the text boxes a group drawing in it takes
 * along and the edits made in them.
 */
export declare const prepareCanonicalDrop: ({ session, state, slice, target, drag, }: PrepareCanonicalDropOptions) => Result<CanonicalPasteCommit, CanonicalPasteError>;
export {};
