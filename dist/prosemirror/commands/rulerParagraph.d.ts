import type { Command } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";
/** A paragraph edit made by dragging or clicking the horizontal ruler. */
export type RulerParagraphEdit = {
    type: "indentLeft";
    twips: number;
} | {
    type: "indentRight";
    twips: number;
}
/** Negative twips are a hanging indent of that size. */
 | {
    type: "indentFirstLine";
    twips: number;
} | {
    type: "removeTabStop";
    position: number;
};
/** The registry command for a ruler edit, which carries its canonical intent. */
export declare const rulerParagraphCommand: (edit: RulerParagraphEdit) => Command;
/**
 * Apply a ruler edit to the selected paragraphs through the view's command
 * owner, so a canonical session journals it as paragraph formatting.
 */
export declare const applyRulerParagraphEdit: (view: EditorView, edit: RulerParagraphEdit) => boolean;
