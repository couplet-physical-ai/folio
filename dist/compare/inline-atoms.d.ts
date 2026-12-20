import type { Node as PMNode } from "prosemirror-model";
import { type BuildCleanBlockTextOptions } from "../ai-edits/clean-text.js";
import { type NoteReferenceIdentity, type NoteReferenceLabels } from "../ai-edits/note-references.js";
import { type AlignableAtom } from "./inline-atom-alignment.js";
export { MISSING_NOTE_DETAIL } from "./inline-atom-alignment.js";
export type TextBlock = {
    node: PMNode;
    from: number;
};
export type InlineAtom = AlignableAtom & {
    node: PMNode;
    from: number;
};
/** A footnote or endnote reference read as its marker, over `length` clean-text characters. */
type NoteReferenceAt = NoteReferenceIdentity & {
    offset: number;
    length: number;
    from: number;
};
export type AtomBlock = TextBlock & {
    blockType: string;
    cleanText: string;
    offsets: readonly number[];
    supported: readonly InlineAtom[];
    unsupportedTopology: readonly {
        offset: number;
        key: string;
    }[];
    /** Empty unless the block was read with note reference labels. */
    noteReferences: readonly NoteReferenceAt[];
};
/**
 * How a block's note references read. `"sourceText"` is the editor's own text
 * for a reference (its package id); labels read it as the marker (`[^1]`) the
 * comparison planned in, which is the text its operations write for one.
 */
export type NoteReferenceReading = NoteReferenceLabels | "sourceText";
export declare const isSupportedAtom: (node: PMNode) => boolean;
export declare const hasSupportedAtom: (doc: PMNode) => boolean;
export declare const textBlocksOf: (doc: PMNode) => TextBlock[];
export declare const atomBlocksOf: (doc: PMNode, fieldResults: BuildCleanBlockTextOptions["fieldResults"], noteReferences?: NoteReferenceReading) => AtomBlock[];
/**
 * Compare supported inline atom identity after accept or reject projection,
 * and the field characters of fields that span paragraphs.
 */
export declare const sameInlineAtoms: (leftDocument: PMNode, rightDocument: PMNode) => boolean;
