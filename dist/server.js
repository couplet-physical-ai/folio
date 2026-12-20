// src/server.ts
import {
  FOLIO_RESOLVED_REVIEWED_VIEWS,
  FOLIO_REVIEWED_VIEWS,
  FolioDocxReviewer,
  FolioDocumentStoryNotFoundError,
  FolioRoomJournalError,
  UnsupportedFolioReviewedViewError,
  applyFolioAIEditsToBuffer,
  FOLIO_REJECT_MODES,
  isFolioResolvedReviewedView,
  isFolioReviewedView
} from "./ai-edits/headless.js";
import {
  getFolioDocumentOperationRemovedBlockIds,
  getTrackedFolioDocumentOperationRemovedBlockIds
} from "./ai-edits/removed-blocks.js";
import {
  getFolioDocumentOutline,
  readFolioDocumentSection
} from "./ai-edits/scoped-reading.js";
import {
  createFolioAITextRangeHandle,
  hashFolioAIBlockText,
  isFolioAIContentBlock,
  normalizeFolioAIBlockText
} from "./ai-edits/snapshot.js";
import {
  assertSupportedFolioDocumentOperationVersion,
  FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
  FOLIO_DOCUMENT_OPERATION_BATCH_MODES,
  FOLIO_DOCUMENT_OPERATION_BATCH_PRECONDITIONS,
  FOLIO_DOCUMENT_OPERATION_KEYS_BY_TYPE,
  FOLIO_DOCUMENT_OPERATION_MODES,
  FOLIO_DOCUMENT_OPERATION_MODES_BY_TYPE,
  FOLIO_HIGHLIGHT_COLOR_VALUES,
  FOLIO_LINE_SPACING_RULE_VALUES,
  FOLIO_LIST_NUMBER_FORMAT_VALUES,
  FOLIO_PAGE_BREAK_CLEAR_VALUES,
  FOLIO_PARAGRAPH_ALIGNMENT_VALUES,
  FOLIO_DOCUMENT_OPERATION_PRECONDITIONS,
  FOLIO_DOCUMENT_OPERATION_STORIES,
  FOLIO_DOCUMENT_OPERATION_TYPES,
  FOLIO_EXISTING_REVISION_POLICIES,
  getFolioDocumentOperationCapabilities,
  getFolioDocumentOperationIssues,
  getFolioDocumentOperationReceipts,
  InvalidFolioDocumentOperationBatchError,
  isSupportedFolioDocumentOperationVersion,
  isFolioDocumentOperationModeSupported,
  parseFolioDocumentOperationBatch,
  UnsupportedFolioDocumentOperationVersionError
} from "./document-operations.js";
import {
  ensureParaIds,
  EnsureParaIdsError
} from "./docx/ensureParaIds.js";
import {
  applyLetterhead,
  LETTERHEAD_ERROR_CODES,
  LetterheadError
} from "./docx/letterhead.js";
import {
  FOLIO_DOCUMENT_PRIVACY_TRANSFORMS,
  FolioDocumentPrivacyArchiveError,
  InvalidFolioDocumentPrivacyOptionsError,
  isFolioDocumentPrivacyTransform,
  rewriteDocxMetadataPrivacy
} from "./docx/metadataPrivacy.js";
import { parseDocx } from "./docx/parser.js";
import {
  replyToComment
} from "./docx/replyToComment.js";
import { removeReviewHistory } from "./docx/reviewHistoryRemoval.js";
import { createDocx } from "./docx/rezip.js";
import {
  applyDocxXmlPatchProposal,
  FOLIO_DOCX_XML_PATCH_APPLICATION_PROFILE,
  FOLIO_DOCX_XML_PATCH_APPLICATION_VERSION,
  FolioDocxXmlPatchApplicationError,
  UnsupportedFolioDocxXmlPatchApplicationProfileError
} from "./docx/server/applyDocxXmlPatchProposal.js";
import {
  DocxArchiveError
} from "./docx/server/boundedArchive.js";
import {
  bookmark,
  createTableOfContentsField,
  endnote,
  heading,
  HEADING_LEVELS,
  hyperlink,
  InvalidFolioReportBuilderOptionsError,
  pageBreak,
  paragraph,
  run,
  table
} from "./docx/server/build.js";
import {
  changeListFormat
} from "./docx/server/changeListFormat.js";
import {
  BILINGUAL_TABLE_LAYOUTS,
  createBilingualDocument,
  InvalidBilingualDocumentOptionsError,
  readBilingualDocument
} from "./docx/server/createBilingualDocument.js";
import {
  createBilingualDocx,
  readBilingualDocx
} from "./docx/server/createBilingualDocx.js";
import { docxToMarkdown } from "./docx/server/docxToMarkdown.js";
import {
  evaluateDocxXmlPatchProposal,
  FOLIO_DOCX_XML_PATCH_PROPOSAL_DEFAULTS,
  FOLIO_DOCX_XML_PATCH_PROPOSAL_ISSUE_CODES,
  FOLIO_DOCX_XML_PATCH_PROPOSAL_PROFILE,
  FOLIO_DOCX_XML_PATCH_PROPOSAL_VERSION,
  InvalidFolioDocxXmlPatchProposalError,
  InvalidFolioDocxXmlPatchProposalOptionsError,
  parseFolioDocxXmlPatchProposal
} from "./docx/server/evaluateDocxXmlPatchProposal.js";
import {
  extractDocxText
} from "./docx/server/extractDocxText.js";
import {
  FOLIO_DOCX_PACKAGE_INSPECTION_DEFAULTS,
  FOLIO_DOCX_PACKAGE_INSPECTION_ERROR_CODES,
  FOLIO_DOCX_PACKAGE_INSPECTION_VERSION,
  FolioDocxPackageInspectionError,
  inspectDocxPackage
} from "./docx/server/inspectDocxPackage.js";
import { applyTemplatePlan } from "./docx/server/templatePlan/apply.js";
import { analyzeDocxBlocks } from "./docx/server/templatePlan/blocks.js";
import { inspectDocxTemplate } from "./docx/server/templatePlan/inspect.js";
import {
  TEMPLATE_PLAN_ERROR_CODES,
  TemplatePlanError
} from "./docx/server/templatePlan/types.js";
import { verifyTemplatePlanOutput } from "./docx/server/templatePlan/verify.js";
import {
  FOLIO_DOCX_CONFORMANCE_CHECKS,
  FOLIO_DOCX_CONFORMANCE_ISSUE_CODES,
  FOLIO_DOCX_CONFORMANCE_PROFILE,
  FOLIO_DOCX_CONFORMANCE_REPORT_VERSION,
  validateDocxConformance
} from "./docx/server/validateDocxConformance.js";
import {
  generateRedlineDocx,
  InvalidGenerateRedlineDocxOptionsError,
  GenerateRedlineDocxResourceImportError
} from "./redline.js";
import { InvalidFolioOptionsError } from "./strict-options.js";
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
  deriveBlockId,
  getFolioParaIdFromBlockId,
  isFolioBlockId,
  isSequentialFolioBlockId
} from "./types/block-id.js";
import {
  createEmptyDocument
} from "./utils/createDocument.js";
import {
  applyFolioVersionDiffPrivacy,
  compareDocxVersions,
  FOLIO_DOCUMENT_METADATA_PROPERTIES,
  FOLIO_VERSION_COMPARISON_SCOPES,
  FOLIO_VERSION_COMPARISON_PRIVACY_TRANSFORMS,
  InvalidFolioVersionComparisonOptionsError,
  isFolioVersionComparisonScope,
  isFolioVersionComparisonPrivacyTransform
} from "./version-comparison.js";
export {
  BILINGUAL_TABLE_LAYOUTS,
  DOCUMENT_PRESET_VERSION,
  DOCUMENT_STYLE_SET_VERSION,
  DocxArchiveError,
  EnsureParaIdsError,
  FOLIO_DOCUMENT_METADATA_PROPERTIES,
  FOLIO_DOCUMENT_OPERATION_BATCH_MODES,
  FOLIO_DOCUMENT_OPERATION_BATCH_PRECONDITIONS,
  FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
  FOLIO_DOCUMENT_OPERATION_KEYS_BY_TYPE,
  FOLIO_DOCUMENT_OPERATION_MODES,
  FOLIO_DOCUMENT_OPERATION_MODES_BY_TYPE,
  FOLIO_DOCUMENT_OPERATION_PRECONDITIONS,
  FOLIO_DOCUMENT_OPERATION_STORIES,
  FOLIO_DOCUMENT_OPERATION_TYPES,
  FOLIO_DOCUMENT_PRIVACY_TRANSFORMS,
  FOLIO_DOCX_CONFORMANCE_CHECKS,
  FOLIO_DOCX_CONFORMANCE_ISSUE_CODES,
  FOLIO_DOCX_CONFORMANCE_PROFILE,
  FOLIO_DOCX_CONFORMANCE_REPORT_VERSION,
  FOLIO_DOCX_PACKAGE_INSPECTION_DEFAULTS,
  FOLIO_DOCX_PACKAGE_INSPECTION_ERROR_CODES,
  FOLIO_DOCX_PACKAGE_INSPECTION_VERSION,
  FOLIO_DOCX_XML_PATCH_APPLICATION_PROFILE,
  FOLIO_DOCX_XML_PATCH_APPLICATION_VERSION,
  FOLIO_DOCX_XML_PATCH_PROPOSAL_DEFAULTS,
  FOLIO_DOCX_XML_PATCH_PROPOSAL_ISSUE_CODES,
  FOLIO_DOCX_XML_PATCH_PROPOSAL_PROFILE,
  FOLIO_DOCX_XML_PATCH_PROPOSAL_VERSION,
  FOLIO_EXISTING_REVISION_POLICIES,
  FOLIO_HIGHLIGHT_COLOR_VALUES,
  FOLIO_LINE_SPACING_RULE_VALUES,
  FOLIO_LIST_NUMBER_FORMAT_VALUES,
  FOLIO_PAGE_BREAK_CLEAR_VALUES,
  FOLIO_PARAGRAPH_ALIGNMENT_VALUES,
  FOLIO_REJECT_MODES,
  FOLIO_RESOLVED_REVIEWED_VIEWS,
  FOLIO_REVIEWED_VIEWS,
  FOLIO_VERSION_COMPARISON_PRIVACY_TRANSFORMS,
  FOLIO_VERSION_COMPARISON_SCOPES,
  FolioDocumentPrivacyArchiveError,
  FolioDocumentStoryNotFoundError,
  FolioDocxPackageInspectionError,
  FolioDocxReviewer,
  FolioDocxXmlPatchApplicationError,
  FolioRoomJournalError,
  GenerateRedlineDocxResourceImportError,
  HEADING_LEVELS,
  InvalidBilingualDocumentOptionsError,
  InvalidFolioDocumentOperationBatchError,
  InvalidFolioDocumentPrivacyOptionsError,
  InvalidFolioDocxXmlPatchProposalError,
  InvalidFolioDocxXmlPatchProposalOptionsError,
  InvalidFolioOptionsError,
  InvalidFolioReportBuilderOptionsError,
  InvalidFolioVersionComparisonOptionsError,
  InvalidGenerateRedlineDocxOptionsError,
  LETTERHEAD_ERROR_CODES,
  LetterheadError,
  STELLA_STYLE_SET_NAME,
  TEMPLATE_PLAN_ERROR_CODES,
  TemplatePlanError,
  UnsupportedFolioDocumentOperationVersionError,
  UnsupportedFolioDocxXmlPatchApplicationProfileError,
  UnsupportedFolioReviewedViewError,
  analyzeDocxBlocks,
  applyDocxXmlPatchProposal,
  applyFolioAIEditsToBuffer,
  applyFolioVersionDiffPrivacy,
  applyLetterhead,
  applyTemplatePlan,
  assertSupportedFolioDocumentOperationVersion,
  bookmark,
  changeListFormat,
  compareDocxVersions,
  createBilingualDocument,
  createBilingualDocx,
  createDocx,
  createEmptyDocument,
  createFolioAITextRangeHandle,
  createStellaStyleDocumentPreset,
  createStellaStyleSet,
  createTableOfContentsField,
  deriveBlockId,
  docxToMarkdown,
  endnote,
  ensureParaIds,
  evaluateDocxXmlPatchProposal,
  extractDocumentStyleSet,
  extractDocumentStyleSetFromDocx,
  extractDocxText,
  generateRedlineDocx,
  getFolioDocumentOperationCapabilities,
  getFolioDocumentOperationIssues,
  getFolioDocumentOperationReceipts,
  getFolioDocumentOperationRemovedBlockIds,
  getFolioDocumentOutline,
  getFolioParaIdFromBlockId,
  getTrackedFolioDocumentOperationRemovedBlockIds,
  hashFolioAIBlockText,
  heading,
  hyperlink,
  inspectDocumentStyles,
  inspectDocumentStylesFromDocx,
  inspectDocxPackage,
  inspectDocxTemplate,
  isFolioAIContentBlock,
  isFolioBlockId,
  isFolioDocumentOperationModeSupported,
  isFolioDocumentPrivacyTransform,
  isFolioResolvedReviewedView,
  isFolioReviewedView,
  isFolioVersionComparisonPrivacyTransform,
  isFolioVersionComparisonScope,
  isSequentialFolioBlockId,
  isSupportedFolioDocumentOperationVersion,
  normalizeFolioAIBlockText,
  pageBreak,
  paragraph,
  parseDocx,
  parseFolioDocumentOperationBatch,
  parseFolioDocxXmlPatchProposal,
  readBilingualDocument,
  readBilingualDocx,
  readFolioDocumentSection,
  removeReviewHistory,
  replyToComment,
  rewriteDocxMetadataPrivacy,
  run,
  table,
  validateDocxConformance,
  verifyTemplatePlanOutput
};
