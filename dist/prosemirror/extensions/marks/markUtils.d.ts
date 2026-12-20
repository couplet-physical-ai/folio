/**
 * Shared mark utility functions
 *
 * setMark, removeMark, isMarkActive, getMarkAttr, marksToTextFormatting,
 * textFormattingToMarks, clearFormatting
 */
import type { Attrs, Mark, MarkType, Schema } from "prosemirror-model";
import type { Command, EditorState } from "prosemirror-state";
import type { FormattingPatch } from "@stll/docx-core/ops";
import type { ColorValue, EmphasisMark, PreservedMarkup, ShadingProperties, TextEffect, TextFormatting, UnderlineStyle } from "../../../types/document.js";
import type { DeepReadonly } from "../../../types/documentModel.js";
import { type CanonicalCommandIntent } from "../../canonicalCommands.js";
type MarkAttrs = Record<string, unknown>;
export declare const withRunFormattingLock: (command: Command, describe: (state: EditorState) => readonly CanonicalCommandIntent[] | undefined) => Command;
export declare function marksToTextFormatting(marks: readonly Mark[]): TextFormatting;
type CanonicalSetMarkFormattingOptions = {
    state: EditorState;
    type: MarkType;
    attrs: MarkAttrs;
};
export declare const canonicalSetMarkFormatting: ({ state, type, attrs, }: CanonicalSetMarkFormattingOptions) => {
    type: "formatRun";
    from: number;
    to: number;
    patch: FormattingPatch<{
        bold?: boolean | undefined;
        boldCs?: boolean | undefined;
        italic?: boolean | undefined;
        italicCs?: boolean | undefined;
        underline?: {
            style: UnderlineStyle;
            color?: ColorValue;
        } | undefined;
        strike?: boolean | undefined;
        doubleStrike?: boolean | undefined;
        vertAlign?: "baseline" | "superscript" | "subscript" | undefined;
        smallCaps?: boolean | undefined;
        allCaps?: boolean | undefined;
        hidden?: boolean | undefined;
        noProof?: boolean | undefined;
        color?: ColorValue | undefined;
        highlight?: "black" | "blue" | "cyan" | "darkBlue" | "darkCyan" | "darkGray" | "darkGreen" | "darkMagenta" | "darkRed" | "darkYellow" | "green" | "lightGray" | "magenta" | "none" | "red" | "white" | "yellow" | undefined;
        shading?: ShadingProperties | undefined;
        fontSize?: number | undefined;
        fontSizeCs?: number | undefined;
        fontFamily?: {
            ascii?: string;
            hAnsi?: string;
            eastAsia?: string;
            cs?: string;
            hint?: "default" | "eastAsia" | "cs";
            asciiTheme?: "majorAscii" | "majorHAnsi" | "majorEastAsia" | "majorBidi" | "minorAscii" | "minorHAnsi" | "minorEastAsia" | "minorBidi";
            hAnsiTheme?: string;
            eastAsiaTheme?: string;
            csTheme?: string;
        } | undefined;
        language?: {
            val?: string;
            eastAsia?: string;
            bidi?: string;
        } | undefined;
        spacing?: number | undefined;
        position?: number | undefined;
        scale?: number | undefined;
        kerning?: number | undefined;
        effect?: TextEffect | undefined;
        emphasisMark?: EmphasisMark | undefined;
        emboss?: boolean | undefined;
        imprint?: boolean | undefined;
        outline?: boolean | undefined;
        shadow?: boolean | undefined;
        rtl?: boolean | undefined;
        cs?: boolean | undefined;
        styleId?: string | undefined;
        preserved?: PreservedMarkup | undefined;
    }>;
}[];
export declare function setMark(type: MarkType, attrs: MarkAttrs): Command;
type PairedToggleProperty = "bold" | "italic";
/** `toggleMark` for the document's own counterpart of `type`. */
export declare const toggleDocumentMark: (type: MarkType) => Command;
/** UI toggle whose direct-formatting contract explicitly targets both script families. */
export declare const toggleMarkForAllScripts: (type: MarkType, property: PairedToggleProperty) => Command;
/** UI size command whose direct-formatting contract explicitly targets both script families. */
export declare const setFontSizeForAllScripts: (markType: MarkType, size: number) => Command;
/** Clears both ordinary and complex-script direct size through the UI command boundary. */
export declare const clearFontSizeForAllScripts: (markType: MarkType) => Command;
export declare function toggleUnderlineMark(markType: MarkType): Command;
export declare function removeMark(type: MarkType): Command;
/**
 * Check if a mark is active in the current selection
 */
export declare function isMarkActive(state: EditorState, type: MarkType, attrs?: Record<string, unknown>): boolean;
/**
 * Get the current value of a mark attribute
 */
export declare function getMarkAttr(state: EditorState, type: MarkType, attr: string): unknown;
export type AuthoredRunFormattingCarrier = "preserve" | "reconstruct";
/** Builds a mark by type name; a conversion passes one that shares equal marks. */
export type MarkFactory = (type: string, attrs?: Attrs | null) => Mark;
/**
 * Convert TextFormatting to ProseMirror marks
 */
type TextFormattingToMarksOptions = {
    overrideFormatting: DeepReadonly<TextFormatting> | undefined;
    /** Direct standard font properties whose authored provenance must survive. */
    directFormatting?: DeepReadonly<TextFormatting> | undefined;
    /** Whether direct authorship is reconstructible from structural marks and the style context. */
    authoredCarrier?: AuthoredRunFormattingCarrier;
    /** Builds each mark; defaults to `schema.mark`. */
    createMark?: MarkFactory;
};
export declare function textFormattingToMarks(formatting: DeepReadonly<TextFormatting> | undefined, schema: Schema, options?: TextFormattingToMarksOptions): Mark[];
/** Clear character formatting from the selection. */
export declare const clearFormatting: Command;
/**
 * Create a command that sets a mark on the selection
 */
export declare function createSetMarkCommand(markType: MarkType, attrs?: Record<string, unknown>): Command;
/**
 * Create a command that removes a mark from the selection
 */
export declare function createRemoveMarkCommand(markType: MarkType): Command;
export {};
