/**
 * Resolve the style cascade onto paragraphs an edit creates.
 *
 * A loaded paragraph carries its effective formatting as attrs: `toProseDoc`
 * projects the style cascade (docDefaults, the paragraph style chain) onto
 * every paragraph, and the painter reads those attrs. A paragraph an edit
 * creates — a paste, a structural table command, a replacement that joins
 * paragraphs, a cut that empties the document — starts from the node spec's
 * defaults instead, so it paints without its inherited spacing and run
 * defaults until the document is saved and reopened.
 *
 * {@link resolveEditedParagraphStyles} closes that gap in one place: after
 * every edit it projects the same cascade onto each paragraph the edit touched
 * and that the load path never saw, filling only what the paragraph leaves
 * unstated, with the provenance a save needs to keep those inherited values
 * out of the paragraph's own `w:pPr`.
 */
import type { EditorState, Transaction } from "prosemirror-state";
import type { NumberingMap } from "../../docx/numberingParser.js";
import type { StyleEngine } from "../../style-engine/index.js";
import { type ParagraphCascadeResolver } from "../styles/paragraphStyleCascade.js";
type ParagraphStyleResolver = ParagraphCascadeResolver & Pick<StyleEngine, "getDefaultTableStyle">;
/**
 * Project the style cascade onto every paragraph the transactions touched
 * that has not been projected yet. Returns the transaction to append, or null
 * when every touched paragraph already reads as a reopened document would.
 */
export declare const resolveEditedParagraphStyles: (transactions: readonly Transaction[], state: EditorState, resolver: ParagraphStyleResolver, numbering: () => NumberingMap | null) => Transaction | null;
export {};
