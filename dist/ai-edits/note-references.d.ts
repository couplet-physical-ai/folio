/**
 * Footnote and endnote references in the AI text view.
 *
 * The editor holds a note reference as a text node carrying a `footnoteRef`
 * mark whose characters are the note's package `w:id` (`10`, `30`). Those
 * characters are not document text: the page shows the note's reading-order number
 * there, and the save writes a `w:footnoteReference` whatever the node holds.
 * Read as text, an id looks like prose (`Term A10`), a search for `10` finds
 * it, and a replacement of it silently deletes the reference.
 *
 * So every AI-facing reader shows a reference as its marker — `[^1]` for the
 * first footnote, `[^e1]` for the first endnote, the numbering the Markdown
 * export uses (`utils/noteReferenceLabels`) — and the clean-text builder
 * records it as an atomic structural span that no text range may cut into and
 * no text change may alter.
 */
import type { Node as PMNode } from "prosemirror-model";
import { type NoteReferenceKind } from "../utils/noteReferenceLabels.js";
import type { CleanBlockText } from "./clean-text.js";
import type { TextChange } from "./minimal-replacement.js";
/** Which note a reference names: its kind and its package id. */
export type NoteReferenceIdentity = {
    noteType: NoteReferenceKind;
    noteId: string;
};
/** The reference a text node carries, or `null` for ordinary text. */
export declare const noteReferenceOf: (node: PMNode) => NoteReferenceIdentity | null;
/**
 * The marker each reference of a story shows, keyed by note: numbered once
 * for a whole story so every block reads the same number the Markdown export
 * gives it, and so an edit elsewhere in one batch cannot renumber a block the
 * batch resolved earlier.
 */
export type NoteReferenceLabels = {
    labelOf: (reference: NoteReferenceIdentity) => string | undefined;
};
/** Labels that grow as the blocks of a story are numbered, in reading order. */
export type NoteReferenceLabeler = NoteReferenceLabels & {
    /**
     * Number the references of one block. A reference the clean view omits
     * (tracked-deleted, hidden) takes no number, exactly as its characters take
     * no place in the clean text.
     */
    numberBlock: (block: PMNode) => void;
};
/**
 * The one numbering every AI reader of a story shares. The snapshot numbers
 * block by block inside its own walk; `collectNoteReferenceLabels` (with the
 * snapshot, so both skip what the snapshot skips) numbers a whole story.
 */
export declare const createNoteReferenceLabeler: () => NoteReferenceLabeler;
/**
 * The text a reader shows for an inline text node: a note reference's marker
 * instead of its package id. A reference the clean view omits (a tracked
 * deletion) has no number there, and reads as an unnumbered marker.
 */
export declare const readerTextOf: (node: PMNode, labels: NoteReferenceLabels) => string;
/** A note reference's marker inside a span of clean text, relative to the span. */
export type NoteReferenceSpan = {
    offset: number;
    length: number;
};
type StructuralBoundaries = Pick<CleanBlockText, "structuralBoundaries">;
/** The markers lying wholly inside clean text `[start, end)`, relative to `start`. */
export declare const noteReferenceSpansWithin: ({ structuralBoundaries }: StructuralBoundaries, start: number, end: number) => NoteReferenceSpan[];
/** Whether clean text `[start, end)` starts or ends inside a reference's marker. */
export declare const cutsIntoNoteReference: ({ structuralBoundaries }: StructuralBoundaries, start: number, end: number) => boolean;
/** Whether clean text `[start, end)` ends with a whole reference's marker. */
export declare const endsWithNoteReference: ({ structuralBoundaries }: StructuralBoundaries, start: number, end: number) => boolean;
/**
 * @internal Run `apply` with its text operations free to remove note
 * references and to write marker text in place of new ones.
 *
 * Only a document comparison does this. Its operations come from a revised
 * document that adds and removes references, so refusing them would drop the
 * edit; each marker it writes is turned back into the reference the revised
 * document holds once the operations land (`compare/inline-atoms-model.ts`), and a
 * removed reference is a tracked deletion of the reference itself. Every other
 * caller keeps the protection. The scope is synchronous, like the applier.
 */
export declare const withComparisonNoteReferenceEdits: <T>(apply: () => T) => T;
/** @internal Whether the running apply belongs to a comparison (see above). */
export declare const noteReferenceEditsAllowed: () => boolean;
/**
 * @internal Whether the running apply belongs to a comparison. Its operations
 * describe differences two documents already hold, so the content-control
 * locks, which guard editing a document, do not refuse them.
 */
export declare const comparisonApplying: () => boolean;
/** The pieces of a replacement between the markers it has to keep. */
type NoteReferenceSegments = {
    /** The source text between markers, with its offset in the source. */
    source: {
        offset: number;
        text: string;
    }[];
    /** What each source piece becomes. */
    replacement: string[];
};
/**
 * Pair a text replacement with the reference markers its source holds.
 *
 * A reference is not text, so a replacement may only rewrite the prose around
 * it: every marker of `source` has to reappear in `replacement`, in order, and
 * the prose between two markers becomes the prose between the same two. A
 * replacement that drops, reorders or rewrites a marker — or writes a new
 * marker-shaped string, which would read as a reference and be none — answers
 * `null`: the edit is refused rather than deleting a reference, or leaving
 * text behind that claims to be one.
 */
export declare const segmentsAroundNoteReferences: (source: string, replacement: string, spans: readonly NoteReferenceSpan[]) => NoteReferenceSegments | null;
/**
 * Plan a replacement's changes piece by piece between the markers it keeps, so
 * no change ever touches a reference. `null` when the replacement does not
 * keep them (see {@link segmentsAroundNoteReferences}).
 */
export declare const planChangesAroundNoteReferences: (source: string, replacement: string, spans: readonly NoteReferenceSpan[], planChanges: (source: string, replacement: string) => readonly TextChange[]) => TextChange[] | null;
export {};
