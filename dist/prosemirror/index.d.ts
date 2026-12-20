/**
 * ProseMirror Integration for DOCX Editor
 *
 * This module provides ProseMirror-based editing:
 * - Schema for DOCX document structure
 * - Bidirectional conversion between Document and PM
 * - Plugins for selection tracking
 * - Commands for formatting
 * - Extension system for schema, plugins, and keymaps
 */
export { schema, singletonManager } from "./schema/index.js";
export type { ParagraphAttrs, ImageAttrs, TextColorAttrs, UnderlineAttrs, FontSizeAttrs, FontFamilyAttrs, HyperlinkAttrs, } from "./schema/index.js";
export { toProseDoc, createEmptyDoc, fromProseDoc } from "./conversion/index.js";
export type { FromProseDocOptions, ProjectionReuse, ToProseDocOptions, } from "./conversion/index.js";
export { assertValidProseMirrorDocument, formatProseMirrorDocumentIssues, validateProseMirrorDocument, } from "./validation.js";
export type { ProseMirrorDocumentValidationIssue, ValidateProseMirrorDocumentResult, } from "./validation.js";
export { StyleResolver, createStyleResolver } from "./styles/index.js";
export type { ResolvedParagraphStyle } from "./styles/index.js";
export { extractSelectionState } from "./selectionState.js";
export type { SelectionState } from "./selectionState.js";
export { isInListState, listStateLevel, NO_LIST_STATE, resolveListState, sameListState, } from "./listState.js";
export type { ActiveListState, ListState, ListType } from "./listState.js";
export { listNumberingMenuState, NO_LIST_NUMBERING_MENU, type ListNumberingMenuState, } from "./listNumbering.js";
export { TextSelection } from "prosemirror-state";
export { ensureParaIdsInState } from "./paraIds.js";
export { createSelectionTrackerPlugin, extractSelectionContext, getSelectionContext, selectionTrackerKey, createDocumentStylesPlugin, getDocumentStyleResolver, getDocumentBuiltInStyles, documentStylesKey, } from "./plugins/index.js";
export type { SelectionContext, SelectionChangeCallback } from "./plugins/index.js";
export { toggleBold, toggleItalic, toggleUnderline, toggleStrike, toggleSuperscript, toggleSubscript, setTextColor, clearTextColor, setHighlight, clearHighlight, setFontSize, clearFontSize, setFontFamily, clearFontFamily, clearFormatting, isMarkActive, getMarkAttr, isHyperlinkActive, getHyperlinkAttrs, getSelectedText, setHyperlink, removeHyperlink, insertHyperlink, setAlignment, alignLeft, alignCenter, alignRight, alignJustify, setLineSpacing, increaseIndent, decreaseIndent, setIndentLeft, setIndentRight, setIndentFirstLine, addTabStop, removeTabStop, toggleBulletList, toggleNumberedList, increaseListLevel, decreaseListLevel, removeList, restartNumbering, continueNumbering, setNumberingValue, getParagraphAlignment, getParagraphBidi, isInList, getListInfo, applyStyle, clearStyle, getStyleId, toggleBidi, setRtl, setLtr, isInTable, getTableContext, insertTable, addRowAbove, addRowBelow, deleteRow, addColumnLeft, addColumnRight, deleteColumn, deleteTable, selectTable, selectRow, selectColumn, mergeCells, splitCell, setTableBorderPreset, setTableBorders, removeTableBorders, setAllTableBorders, setOutsideTableBorders, setInsideTableBorders, setCellBorder, setCellVerticalAlign, setCellMargins, setCellTextDirection, toggleNoWrap, setRowHeight, toggleHeaderRow, distributeColumns, autoFitContents, setTableProperties, applyTableStyle, setCellFillColor, setTableBorderColor, setTableBorderWidth, captureFormatMarks, applyFormatMarks, PAINTABLE_MARK_NAMES, insertPageBreak, generateTableOfContents, } from "./commands/index.js";
export type { TableContextInfo, BorderPreset, TableBorderPreset, } from "./commands/index.js";
export type { TableBorderCommandSpec, TableCellBorderCommandSpec, } from "./extensions/types.js";
export type { CapturedTextFormatting } from "./commands/index.js";
export { ImageFileError, type ImageFileOutcome, insertImageFromFile, insertPageBreakInView, insertTableInView, insertTableOfContentsInView, } from "./insertOperations.js";
