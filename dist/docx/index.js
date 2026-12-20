// src/docx/index.ts
import {
  DOCX_ENCRYPTION_ERROR_CODES,
  DocxEncryptionError,
  decryptDocxIfNeeded,
  isDocxEncryptionError,
  openDocxBuffer
} from "./encryption/index.js";
import {
  applyLetterhead,
  LETTERHEAD_ERROR_CODES,
  LetterheadError
} from "./letterhead.js";
import {
  FOLIO_DOCUMENT_METADATA_PROPERTIES,
  FOLIO_DOCUMENT_PRIVACY_TRANSFORMS,
  FolioDocumentPrivacyArchiveError,
  InvalidFolioDocumentPrivacyOptionsError,
  isFolioDocumentPrivacyTransform,
  rewriteDocxMetadataPrivacy
} from "./metadataPrivacy.js";
import { getCachedNumberingMap } from "./numberingParser.js";
import {
  isNumberingReference,
  mergeParagraphNumbering,
  NO_NUMBERING_NUM_ID,
  NO_PARAGRAPH_NUMBERING,
  paragraphNumberingFromSlots,
  paragraphNumberingLevel,
  paragraphNumberingReferenceId,
  paragraphNumberingSlots,
  readParagraphNumbering,
  resolveParagraphNumbering,
  sameEffectiveParagraphNumbering,
  sameStatedParagraphNumbering
} from "./numberingReference.js";
import { removeReviewHistory } from "./reviewHistoryRemoval.js";
export {
  DOCX_ENCRYPTION_ERROR_CODES,
  DocxEncryptionError,
  FOLIO_DOCUMENT_METADATA_PROPERTIES,
  FOLIO_DOCUMENT_PRIVACY_TRANSFORMS,
  FolioDocumentPrivacyArchiveError,
  InvalidFolioDocumentPrivacyOptionsError,
  LETTERHEAD_ERROR_CODES,
  LetterheadError,
  NO_NUMBERING_NUM_ID,
  NO_PARAGRAPH_NUMBERING,
  applyLetterhead,
  decryptDocxIfNeeded,
  getCachedNumberingMap,
  isDocxEncryptionError,
  isFolioDocumentPrivacyTransform,
  isNumberingReference,
  mergeParagraphNumbering,
  openDocxBuffer,
  paragraphNumberingFromSlots,
  paragraphNumberingLevel,
  paragraphNumberingReferenceId,
  paragraphNumberingSlots,
  readParagraphNumbering,
  removeReviewHistory,
  resolveParagraphNumbering,
  rewriteDocxMetadataPrivacy,
  sameEffectiveParagraphNumbering,
  sameStatedParagraphNumbering
};
