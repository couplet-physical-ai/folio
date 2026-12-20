/**
 * Formatting Toolbar Component
 *
 * A toolbar with formatting controls for the DOCX editor:
 * - Font family picker
 * - Bold (Ctrl+B), Italic (Ctrl+I), Underline (Ctrl+U), Strikethrough
 * - Superscript, Subscript buttons
 * - Shows active state for current selection formatting
 * - Applies formatting to selection
 *
 * Classic single-row layout: menus (File, Format, Insert) + formatting icons.
 * Uses FormattingBar internally for the icon toolbar.
 */
import React from "react";
import { ToolbarButton, ToolbarGroup, ToolbarSeparator } from "./toolbarPrimitives.js";
import type { FormattingAction, SelectionFormatting, ToolbarButtonProps, ToolbarGroupProps, ToolbarProps } from "./toolbarPrimitives.js";
export { ToolbarButton, ToolbarGroup, ToolbarSeparator };
export type { SelectionFormatting, FormattingAction, ToolbarProps, ToolbarButtonProps, ToolbarGroupProps, };
/**
 * Classic single-row formatting toolbar: menus + formatting icons.
 * Uses FormattingBar internally with inline mode so everything stays in one flex row.
 */
export declare function Toolbar({ children, className, style, onFormat, onPrint, showPrintButton, onPageSetup, onInsertImage, onInsertTable, showTableInsert, onInsertPageBreak, onInsertTOC, onRefocusEditor, ...restProps }: ToolbarProps): React.JSX.Element;
export { getSelectionFormatting, applyFormattingAction, hasActiveFormatting, mapHexToHighlightName, } from "./toolbarUtils.js";
