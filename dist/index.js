// src/index.ts
import { compareDocx, MAX_COMPARE_OPERATIONS } from "./compare/compare.js";
import {
  compareContent,
  FOLIO_CONTENT_COMPARISON_LIMITS,
  FolioContentComparisonLimitError,
  FolioContentInlinePresentationProjectionError,
  InvalidFolioContentComparisonError
} from "./compare/content.js";
import {
  COMPARE_REVISION_FORMATS,
  COMPARE_UNSUPPORTED_REASONS,
  CompareDocxApplyError,
  CompareDocxFinalParagraphMarkError,
  CompareDocxOperationLimitError,
  CompareDocxParseError,
  CompareDocxRoundTripError,
  CompareDocxSerializeError,
  InvalidCompareDocxOptionsError
} from "./compare/types.js";
import {
  COMPARE_VERIFICATION_CAUSES,
  COMPARE_VERIFICATION_INVARIANTS
} from "./compare/verification.js";
import {
  applyLetterhead,
  LETTERHEAD_ERROR_CODES,
  LetterheadError
} from "./docx/letterhead.js";
import { createDocx } from "./docx/rezip.js";
import {
  extractDocumentStyleSet,
  extractDocumentStyleSetFromDocx,
  inspectDocumentStyles,
  inspectDocumentStylesFromDocx
} from "./style-sets/extract.js";
import {
  createStellaStyleDocumentPreset,
  createStellaStyleSet,
  STELLA_STYLE_SET_NAME
} from "./style-sets/stellaStyle.js";
import {
  DOCUMENT_PRESET_VERSION,
  DOCUMENT_STYLE_SET_VERSION
} from "./style-sets/types.js";
import {
  createEmptyDocument
} from "./utils/createDocument.js";
import { mergeDocumentContent } from "./utils/mergeDocumentContent.js";
import {
  DEFAULT_OUTLINE_DEPTH,
  filterHeadingsByDepth
} from "./utils/outlineDepth.js";
import { DOCX_CONFORMANCE_CLASSES } from "@stll/docx-core/model";
import {
  OP_STORIES
} from "@stll/docx-core/ops";
import {
  createFolioAIEditSnapshot,
  diffWordSegments,
  hashFolioAIBlockText,
  isFolioAIContentBlock,
  normalizeFolioAIBlockText,
  WORD_DIFF_GRANULARITIES,
  assertSupportedFolioDocumentOperationVersion,
  FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
  FOLIO_DOCUMENT_OPERATION_BATCH_MODES,
  FOLIO_DOCUMENT_OPERATION_MODES,
  FOLIO_DOCUMENT_OPERATION_MODES_BY_TYPE,
  FOLIO_HIGHLIGHT_COLOR_VALUES,
  FOLIO_LINE_SPACING_RULE_VALUES,
  FOLIO_PARAGRAPH_ALIGNMENT_VALUES,
  FOLIO_DOCUMENT_OPERATION_PRECONDITIONS,
  FOLIO_DOCUMENT_OPERATION_STORIES,
  FOLIO_DOCUMENT_OPERATION_TYPES,
  getFolioDocumentOperationCapabilities,
  getFolioDocumentOperationIssues,
  getFolioDocumentOperationReceipts,
  InvalidFolioDocumentOperationBatchError,
  isSupportedFolioDocumentOperationVersion,
  isFolioDocumentOperationModeSupported,
  parseFolioDocumentOperationBatch,
  UnsupportedFolioDocumentOperationVersionError
} from "./ai-edits/index.js";
import { applySuggestions } from "./ai-suggestions/apply.js";
import {
  resolveSuggestionAnchor,
  isSuggestionStale
} from "./ai-suggestions/conflict.js";
import {
  buildPositionalText
} from "./ai-suggestions/text-positions.js";
import {
  DEFAULT_AI_SUGGESTION_PRESETS
} from "./ai-suggestions/types.js";
import {
  inspectDocxCompatibility
} from "./docx/compatibility.js";
import {
  DRAWING_SAFETY_CLASSES
} from "./docx/imageRawXml.js";
import {
  extractEmbeddedFonts,
  getEmbeddedFontFaces,
  buildEmbeddedFontFamilyMap,
  scopeEmbeddedFontFamily
} from "./fonts/embeddedFonts.js";
import {
  fromMarkdown,
  toMarkdown,
  toMarkdownResult
} from "./markdown/index.js";
import { scrollFolioPositionIntoView } from "./paged-layout/scrollToPmPosition.js";
import {
  getFolioCaretViewportRect,
  getFolioSelectionViewportRect
} from "./paged-layout/selectionViewportRect.js";
import {
  createAICitationDecorationsPlugin,
  setAICitationsMeta,
  setActiveCitationMeta
} from "./prosemirror/plugins/aiCitationDecorations.js";
import {
  setAISuggestionsMeta,
  setFocusedSuggestionMeta
} from "./prosemirror/plugins/aiSuggestionDecorations.js";
import {
  getTemplateDirectives,
  scanDirectives
} from "./prosemirror/plugins/templateDirectives.js";
import {
  setTemplatePreviewValues
} from "./prosemirror/plugins/templatePreviewValues.js";
import {
  clearTemplateSlashMenu,
  consumeTemplateSlashQuery,
  getTemplateSlashMenu,
  resetTemplateSlashQuery,
  templateSlashMenuKey
} from "./prosemirror/plugins/templateSlashMenu.js";
import {
  currentFolioBlockId,
  deriveBlockId,
  getFolioParaIdFromBlockId,
  isFolioBlockId,
  isSequentialFolioBlockId
} from "./types/block-id.js";
import {
  getGoogleFontsEnabled,
  setGoogleFontsEnabled
} from "./utils/fontResolver.js";
export {
  COMPARE_REVISION_FORMATS,
  COMPARE_UNSUPPORTED_REASONS,
  COMPARE_VERIFICATION_CAUSES,
  COMPARE_VERIFICATION_INVARIANTS,
  CompareDocxApplyError,
  CompareDocxFinalParagraphMarkError,
  CompareDocxOperationLimitError,
  CompareDocxParseError,
  CompareDocxRoundTripError,
  CompareDocxSerializeError,
  DEFAULT_AI_SUGGESTION_PRESETS,
  DEFAULT_OUTLINE_DEPTH,
  DOCUMENT_PRESET_VERSION,
  DOCUMENT_STYLE_SET_VERSION,
  DOCX_CONFORMANCE_CLASSES,
  DRAWING_SAFETY_CLASSES,
  FOLIO_CONTENT_COMPARISON_LIMITS,
  FOLIO_DOCUMENT_OPERATION_BATCH_MODES,
  FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
  FOLIO_DOCUMENT_OPERATION_MODES,
  FOLIO_DOCUMENT_OPERATION_MODES_BY_TYPE,
  FOLIO_DOCUMENT_OPERATION_PRECONDITIONS,
  FOLIO_DOCUMENT_OPERATION_STORIES,
  FOLIO_DOCUMENT_OPERATION_TYPES,
  FOLIO_HIGHLIGHT_COLOR_VALUES,
  FOLIO_LINE_SPACING_RULE_VALUES,
  FOLIO_PARAGRAPH_ALIGNMENT_VALUES,
  FolioContentComparisonLimitError,
  FolioContentInlinePresentationProjectionError,
  InvalidCompareDocxOptionsError,
  InvalidFolioContentComparisonError,
  InvalidFolioDocumentOperationBatchError,
  LETTERHEAD_ERROR_CODES,
  LetterheadError,
  MAX_COMPARE_OPERATIONS,
  OP_STORIES,
  STELLA_STYLE_SET_NAME,
  UnsupportedFolioDocumentOperationVersionError,
  WORD_DIFF_GRANULARITIES,
  applyLetterhead,
  applySuggestions,
  assertSupportedFolioDocumentOperationVersion,
  buildEmbeddedFontFamilyMap,
  buildPositionalText,
  clearTemplateSlashMenu,
  compareContent,
  compareDocx,
  consumeTemplateSlashQuery,
  createAICitationDecorationsPlugin,
  createDocx,
  createEmptyDocument,
  createFolioAIEditSnapshot,
  createStellaStyleDocumentPreset,
  createStellaStyleSet,
  currentFolioBlockId,
  deriveBlockId,
  diffWordSegments,
  extractDocumentStyleSet,
  extractDocumentStyleSetFromDocx,
  extractEmbeddedFonts,
  filterHeadingsByDepth,
  fromMarkdown,
  getEmbeddedFontFaces,
  getFolioCaretViewportRect,
  getFolioDocumentOperationCapabilities,
  getFolioDocumentOperationIssues,
  getFolioDocumentOperationReceipts,
  getFolioParaIdFromBlockId,
  getFolioSelectionViewportRect,
  getGoogleFontsEnabled,
  getTemplateDirectives,
  getTemplateSlashMenu,
  hashFolioAIBlockText,
  inspectDocumentStyles,
  inspectDocumentStylesFromDocx,
  inspectDocxCompatibility,
  isFolioAIContentBlock,
  isFolioBlockId,
  isFolioDocumentOperationModeSupported,
  isSequentialFolioBlockId,
  isSuggestionStale,
  isSupportedFolioDocumentOperationVersion,
  mergeDocumentContent,
  normalizeFolioAIBlockText,
  parseFolioDocumentOperationBatch,
  resetTemplateSlashQuery,
  resolveSuggestionAnchor,
  scanDirectives,
  scopeEmbeddedFontFamily,
  scrollFolioPositionIntoView,
  setAICitationsMeta,
  setAISuggestionsMeta,
  setActiveCitationMeta,
  setFocusedSuggestionMeta,
  setGoogleFontsEnabled,
  setTemplatePreviewValues,
  templateSlashMenuKey,
  toMarkdown,
  toMarkdownResult
};
