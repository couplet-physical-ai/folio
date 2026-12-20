import { Result } from "better-result";
import type { EditorState } from "prosemirror-state";
import { type OpStory } from "@stll/docx-core/ops";
import { type CanonicalCommit, type CanonicalSession, CanonicalSessionError } from "../canonical/canonicalSession.js";
import type { CanonicalCommandIntent } from "../prosemirror/canonicalCommands.js";
import type { Paragraph } from "../types/document.js";
import type { CanonicalStructureInput } from "./canonicalInput.js";
/** Whether a paragraph is in a list, by numbering of its own or its style's. */
export declare const isCanonicalListParagraph: (paragraph: Paragraph | undefined) => boolean;
/**
 * Toolbar meanings enter the same operation journal as native input, in the
 * story whose editor holds `state`: the body, or a header, footer or note.
 */
export declare const prepareCanonicalCommands: (session: CanonicalSession, state: EditorState, requested: readonly CanonicalCommandIntent[], story?: OpStory) => Result<CanonicalCommit, CanonicalSessionError>;
/**
 * The structure edit a key asks for at the selection of the editor showing
 * `story`, the body or a header, footer or note, as one commit: Enter splits
 * the paragraph (or takes an empty list paragraph out of its list),
 * Backspace and Delete at a paragraph's edge join it with its neighbour
 * (Backspace first takes the paragraph out of its list or clears its
 * indent), Tab and Shift+Tab change a list paragraph's level or step the
 * left indent of several selected paragraphs (or the first line of one at
 * its start), and Tab, a line break and a page break go in as atoms. Over selected cells, each is
 * cleared and the edit happens in the first. A table's deletion is the
 * caller's: it runs the table command.
 */
export declare const prepareCanonicalStructure: (session: CanonicalSession, state: EditorState, story: OpStory, type: Exclude<CanonicalStructureInput, "deleteTable" | "nextCell" | "previousCell">) => Result<CanonicalCommit, CanonicalSessionError>;
type CanonicalAutoformatTrigger = {
    from: number;
    to: number;
    text: string;
};
/**
 * The rule that `typed`, already committed as typed, completes at the caret of
 * `state`: the marker's removal and the paragraph change as one atomic edit.
 *
 * The typed text is its own history step before the rule, so undoing the rule
 * (or Backspace straight after it) gives back exactly what was typed, the
 * trigger space included.
 */
export declare const prepareCanonicalAutoformat: (session: CanonicalSession, state: EditorState, typed: CanonicalAutoformatTrigger) => Result<CanonicalCommit, CanonicalSessionError> | undefined;
export {};
