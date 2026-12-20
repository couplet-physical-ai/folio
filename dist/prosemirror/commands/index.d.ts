/**
 * ProseMirror Commands
 *
 * Commands for formatting text and paragraphs.
 */
export { toggleBold, toggleItalic, toggleUnderline, toggleStrike, toggleSuperscript, toggleSubscript, setTextColor, clearTextColor, setHighlight, clearHighlight, setFontSize, clearFontSize, setFontFamily, clearFontFamily, setUnderlineStyle, clearFormatting, isMarkActive, getMarkAttr, createSetMarkCommand, createRemoveMarkCommand, isHyperlinkActive, getHyperlinkAttrs, getSelectedText, setHyperlink, removeHyperlink, insertHyperlink, } from "./formatting.js";
export { setAlignment, alignLeft, alignCenter, alignRight, alignJustify, setLineSpacing, singleSpacing, oneAndHalfSpacing, doubleSpacing, increaseIndent, decreaseIndent, setIndentLeft, setIndentRight, setIndentFirstLine, addTabStop, removeTabStop, toggleBulletList, toggleNumberedList, increaseListLevel, decreaseListLevel, removeList, restartNumbering, continueNumbering, setNumberingValue, setSpaceBefore, setSpaceAfter, getParagraphAlignment, getParagraphBidi, isInList, getListInfo, applyStyle, clearStyle, getStyleId, toggleBidi, setRtl, setLtr, } from "./paragraph.js";
export type { ResolvedStyleAttrs } from "./paragraph.js";
export { isInTable, getTableContext, insertTable, addRowAbove, addRowBelow, deleteRow, addColumnLeft, addColumnRight, deleteColumn, deleteTable, selectTable, selectRow, selectColumn, mergeCells, splitCell, setTableBorderPreset, setTableBorders, removeTableBorders, setAllTableBorders, setOutsideTableBorders, setInsideTableBorders, setCellBorder, setCellVerticalAlign, setCellMargins, setCellTextDirection, toggleNoWrap, setRowHeight, toggleHeaderRow, distributeColumns, autoFitContents, setTableProperties, applyTableStyle, setCellFillColor, setTableBorderColor, setTableBorderWidth, } from "./table.js";
export type { TableContextInfo, BorderPreset, TableBorderPreset, } from "./table.js";
export { captureFormatMarks, applyFormatMarks, PAINTABLE_MARK_NAMES, } from "./formatPainter.js";
export type { CapturedTextFormatting } from "./formatPainter.js";
export { insertPageBreak } from "./pageBreak.js";
export { buildPlainTextSlice, CLIPBOARD_READ_ERROR_EVENT, pasteWithoutFormatting, } from "./pastePlainText.js";
export { generateTableOfContents } from "./paragraph.js";
export type { GenerateTableOfContentsOptions } from "./paragraph.js";
export { addCommentMark, findNextChange, findPreviousChange, removeCommentMark, } from "../projectionReview.js";
export { findAIEditRevisionRange } from "../revisionRangeQueries.js";
export { findSuggestionRange, getSuggestions, type FolioSuggestion, type SuggestionAppliedAs, type SuggestionKind, } from "../suggestionQueries.js";
