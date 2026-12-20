// src/ai-edits/index.ts
import {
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
} from "../document-operations.js";
import { getFolioParaIdFromBlockId } from "../types/block-id.js";
import {
  clampRangeToDocSize,
  resolveFolioAIBlockRange,
  resolveFolioAITextRange,
  resolvePassageRange
} from "./blockRange.js";
import { buildAnnotatedBlockText } from "./clean-text.js";
import {
  FOLIO_RESOLVED_REVIEWED_VIEWS,
  FOLIO_REVIEWED_VIEWS,
  FolioDocumentStoryNotFoundError,
  UnsupportedFolioReviewedViewError,
  isFolioResolvedReviewedView,
  isFolioReviewedView
} from "./headless.js";
import {
  FOLIO_PENDING_SUGGESTION_VERSION,
  FolioPendingSuggestionRegistry,
  createPendingSuggestionSourceSnapshot
} from "./pending-suggestions.js";
import {
  getCommentAnchorsFromDoc,
  getTrackedChangesFromDoc
} from "./read.js";
import { getFolioDocumentOperationRemovedBlockIds } from "./removed-blocks.js";
import {
  getFolioDocumentOutline,
  readFolioDocumentSection
} from "./scoped-reading.js";
import {
  createFolioAIEditSnapshot,
  createFolioAIEditSnapshotWithStyleResolver,
  createFolioAITextRangeHandle,
  hashFolioAIBlockText,
  isFolioAIContentBlock,
  normalizeFolioAIBlockText
} from "./snapshot.js";
import { diffWordSegments, WORD_DIFF_GRANULARITIES } from "./word-diff.js";
export {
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
  FOLIO_PENDING_SUGGESTION_VERSION,
  FOLIO_RESOLVED_REVIEWED_VIEWS,
  FOLIO_REVIEWED_VIEWS,
  FolioDocumentStoryNotFoundError,
  FolioPendingSuggestionRegistry,
  InvalidFolioDocumentOperationBatchError,
  UnsupportedFolioDocumentOperationVersionError,
  UnsupportedFolioReviewedViewError,
  WORD_DIFF_GRANULARITIES,
  assertSupportedFolioDocumentOperationVersion,
  buildAnnotatedBlockText,
  clampRangeToDocSize,
  createFolioAIEditSnapshot,
  createFolioAIEditSnapshotWithStyleResolver,
  createFolioAITextRangeHandle,
  createPendingSuggestionSourceSnapshot,
  diffWordSegments,
  getCommentAnchorsFromDoc,
  getFolioDocumentOperationCapabilities,
  getFolioDocumentOperationIssues,
  getFolioDocumentOperationReceipts,
  getFolioDocumentOperationRemovedBlockIds,
  getFolioDocumentOutline,
  getFolioParaIdFromBlockId,
  getTrackedChangesFromDoc,
  hashFolioAIBlockText,
  isFolioAIContentBlock,
  isFolioDocumentOperationModeSupported,
  isFolioResolvedReviewedView,
  isFolioReviewedView,
  isSupportedFolioDocumentOperationVersion,
  normalizeFolioAIBlockText,
  parseFolioDocumentOperationBatch,
  readFolioDocumentSection,
  resolveFolioAIBlockRange,
  resolveFolioAITextRange,
  resolvePassageRange
};
