/** Read note references and retain the corresponding model stories. */
import type { Node as PMNode } from "prosemirror-model";
import type { Document } from "../types/document.js";
type NoteKind = "footnote" | "endnote";
/** `footnote:<id>` or `endnote:<id>`. */
export type NoteKey = `${NoteKind}:${number}`;
/**
 * The notes a story's text refers to, and whether each reference is pending
 * deletion: a reference is deleted when every character of it is.
 */
export declare const noteReferenceStates: (doc: PMNode) => Map<NoteKey, "live" | "deleted">;
/** The notes model content refers to, live or pending deletion. */
export declare const noteKeysReferencedIn: (content: unknown) => Set<NoteKey>;
/**
 * The notes anything refers to, live or pending deletion: the main story, and
 * the stories the body does not hold (headers, footers, comments, notes).
 * References inside the `skipped` notes do not count: those notes are going.
 */
export declare const referencedNotes: (document: Document, skipped?: ReadonlySet<string>) => Set<NoteKey>;
/**
 * The notes `source` holds that nothing in it refers to: the package's own
 * content, which no edit has touched. Taken when a document is opened, so a
 * save can tell them from the notes an edit left without a reference.
 */
export declare const heldUnreferencedNotes: (source: Document) => ReadonlySet<string>;
/**
 * The document without the notes an edit left with no reference: a note goes
 * with its reference, so accepting the reference's deletion leaves a note no
 * reader can reach, and saving drops it, with the comments anchored only in
 * it. A note the opened package already held without a reference
 * (`heldUnreferenced`, from {@link heldUnreferencedNotes}) is the package's
 * content, not an edit's leftover, and stays. Separators stay.
 */
export declare const withoutUnreferencedNotes: (document: Document, heldUnreferenced: ReadonlySet<string>) => Document;
export {};
