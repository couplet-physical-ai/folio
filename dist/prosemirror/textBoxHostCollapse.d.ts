/**
 * The projection of a paragraph that holds nothing but text boxes.
 *
 * Opening a package folds such a paragraph into its boxes: the parser keeps
 * the wrapper only when it carries a section break, a property change, a
 * bookmark or an empty hyperlink, and the first box then stands in for it
 * (`_docxPlacement: "standalone"`). A document edited in place can leave a
 * paragraph in that state without having been opened that way, for instance
 * once its text is rejected. Folding it the same way keeps the edited
 * document and the package it saves to one projection, positions included.
 */
import type { EditorState } from "prosemirror-state";
/**
 * `state` with every paragraph that hosts only text boxes folded into them,
 * or `state` itself when there is none.
 */
export declare const collapseEmptyTextBoxHosts: (state: EditorState) => EditorState;
