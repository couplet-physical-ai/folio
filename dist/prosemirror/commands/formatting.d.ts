/**
 * Text Formatting Commands — thin re-exports from extension system
 *
 * Toggle marks, set marks, clear formatting, hyperlinks.
 * All implementations live in extensions/marks/; this file re-exports
 * for backward compatibility.
 */
import type { Mark } from "prosemirror-model";
import type { Command } from "prosemirror-state";
import type { TextFormatting } from "../../types/document.js";
import type { TextColorAttrs } from "../schema/index.js";
export { isMarkActive, getMarkAttr, clearFormatting, createSetMarkCommand, createRemoveMarkCommand, } from "../extensions/marks/markUtils.js";
export { isHyperlinkActive, getHyperlinkAttrs, getSelectedText, } from "../extensions/marks/HyperlinkExtension.js";
/**
 * textFormattingToMarks — wraps markUtils version to use singleton schema
 */
export declare function textFormattingToMarks(formatting: TextFormatting): Mark[];
export declare const toggleBold: Command;
export declare const toggleItalic: Command;
export declare const toggleUnderline: Command;
export declare const toggleStrike: Command;
export declare const toggleSuperscript: Command;
export declare const toggleSubscript: Command;
export declare function setTextColor(attrs: TextColorAttrs): Command;
export declare const clearTextColor: Command;
export declare function setHighlight(color: string): Command;
export declare const clearHighlight: Command;
export declare function setFontSize(size: number): Command;
export declare const clearFontSize: Command;
export declare function setFontFamily(fontName: string): Command;
export declare const clearFontFamily: Command;
export declare function setUnderlineStyle(style: string, color?: TextColorAttrs): Command;
export declare function setHyperlink(href: string, tooltip?: string): Command;
export declare const removeHyperlink: Command;
export declare function insertHyperlink(text: string, href: string, tooltip?: string): Command;
