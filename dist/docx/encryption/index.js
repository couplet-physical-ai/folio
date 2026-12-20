// src/docx/encryption/index.ts
import {
  DOCX_CONTAINER_TYPES,
  detectDocxContainerType
} from "./containerFormat.js";
import {
  DOCX_ENCRYPTION_ERROR_CODES,
  DocxEncryptionError,
  isDocxEncryptionError
} from "./errors.js";
import {
  decryptDocxIfNeeded,
  openDocxBuffer
} from "./openEncryptedDocx.js";
export {
  DOCX_CONTAINER_TYPES,
  DOCX_ENCRYPTION_ERROR_CODES,
  DocxEncryptionError,
  decryptDocxIfNeeded,
  detectDocxContainerType,
  isDocxEncryptionError,
  openDocxBuffer
};
