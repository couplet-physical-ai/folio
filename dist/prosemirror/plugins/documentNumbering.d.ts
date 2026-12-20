/** Document-scoped numbering definitions for list-editing commands. */
import type { Node as PMNode } from "prosemirror-model";
import { type EditorState, Plugin } from "prosemirror-state";
import { type NumberingMap } from "../../docx/numberingParser.js";
import type { NumberingDefinitions } from "../../types/document.js";
export declare const createDocumentNumberingPlugin: (definitions: NumberingDefinitions | null | undefined) => Plugin;
/** Numbering derived from a document when no editor plugin owns package definitions. */
export declare const getDocumentNumberingForDoc: (doc: PMNode) => NumberingMap | null;
/**
 * The numbering the document's paragraphs resolve against: the package's
 * definitions plus every instance a list command defined in this document.
 * An instance whose paragraphs were all deleted may linger until the next
 * completion; the save completes from the document itself.
 */
export declare const getDocumentNumbering: (state: EditorState) => NumberingMap | null;
/** The package's own definitions, without the instances the document defines. */
export declare const getPackageNumberingDefinitions: (state: EditorState) => NumberingDefinitions | null;
/**
 * Whether the state knows its document's numbering at all. A state without
 * the plugin cannot tell a package with no numbering part from one it was
 * never told about.
 */
export declare const hasDocumentNumbering: (state: EditorState) => boolean;
/**
 * The document's numbering definitions: `null` for a document without a
 * numbering part, `undefined` when the state carries no numbering plugin and
 * so cannot say what the document defines.
 */
export declare const getStatedDocumentNumbering: (state: EditorState) => NumberingDefinitions | null | undefined;
/**
 * The numbering instances (`w:num` ids) the document defines, or `null` when
 * the state carries no numbering plugin and so cannot say. A document without
 * a numbering part defines none.
 */
export declare const getDocumentNumberingInstanceIds: (state: EditorState) => ReadonlySet<number> | null;
/** Replace numbering state while retaining every unrelated plugin state. */
export declare const withDocumentNumbering: (state: EditorState, definitions: NumberingDefinitions) => EditorState;
