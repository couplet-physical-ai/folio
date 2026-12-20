/**
 * Format Painter commands — copy the character formatting of one selection and
 * apply ("paint") it onto another, mirroring a word processor's copy/paste
 * formatting (Ctrl+Shift+C / Ctrl+Shift+V).
 *
 * These are pure, headless commands: capture reads the marks at the current
 * selection, apply lays a captured mark set onto the current selection's range.
 * The armed/sticky toolbar interaction lives in the React layer; all editor-state
 * logic is here so it can be unit-tested without a DOM.
 */
import type { Mark } from "prosemirror-model";
import type { Command, EditorState } from "prosemirror-state";
import type { TextFormatting } from "../../types/document.js";
/**
 * Character-formatting marks the painter copies. Structural marks — comments,
 * hyperlinks, tracked changes (insertion/deletion), footnote references — are
 * deliberately excluded so painting never moves an anchor, link, or revision.
 * `rtl` (run direction) and `hidden` are excluded too: painting them could flip
 * text direction or hide content, which is surprising for a formatting brush.
 */
export declare const PAINTABLE_MARK_NAMES: ReadonlySet<string>;
type PaintableFormatting = {
    allCaps?: TextFormatting["allCaps"];
    bold?: TextFormatting["bold"];
    boldCs?: TextFormatting["boldCs"];
    color?: TextFormatting["color"];
    cs?: TextFormatting["cs"];
    doubleStrike?: TextFormatting["doubleStrike"];
    effect?: TextFormatting["effect"];
    emboss?: TextFormatting["emboss"];
    emphasisMark?: TextFormatting["emphasisMark"];
    fontFamily?: TextFormatting["fontFamily"];
    fontSize?: TextFormatting["fontSize"];
    fontSizeCs?: TextFormatting["fontSizeCs"];
    highlight?: TextFormatting["highlight"];
    imprint?: TextFormatting["imprint"];
    italic?: TextFormatting["italic"];
    italicCs?: TextFormatting["italicCs"];
    kerning?: TextFormatting["kerning"];
    outline?: TextFormatting["outline"];
    position?: TextFormatting["position"];
    scale?: TextFormatting["scale"];
    shading?: TextFormatting["shading"];
    shadow?: TextFormatting["shadow"];
    smallCaps?: TextFormatting["smallCaps"];
    spacing?: TextFormatting["spacing"];
    strike?: TextFormatting["strike"];
    underline?: TextFormatting["underline"];
    vertAlign?: TextFormatting["vertAlign"];
};
export type CapturedTextFormatting = Readonly<{
    effectiveFormatting: Readonly<PaintableFormatting>;
    marks: readonly Mark[];
    type: "capturedTextFormatting";
}>;
/**
 * Capture the paintable character formatting active over the current selection.
 * An empty selection reads the stored/insertion marks; a range reads its leading
 * run. The discriminated result deliberately represents an effectively plain run:
 * `null` belongs to the host's “nothing captured” state, not this command.
 */
export declare function captureFormatMarks(state: EditorState): CapturedTextFormatting;
/**
 * Apply captured marks onto the current selection's range: clear every paintable
 * mark type first (replace, not merge — so painting Georgia-12-bold onto
 * Arial-10 leaves only Georgia-12-bold), then lay down the captured marks.
 *
 * Best-effort: a collapsed selection, no capture, or a target-relative delta
 * that cannot be represented without guessing document defaults is a no-op.
 * Returns false so a keymap binding stays unclaimed; never partially mutates.
 */
export declare function applyFormatMarks(captured: CapturedTextFormatting | null): Command;
export {};
