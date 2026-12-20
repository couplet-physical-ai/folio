export { DOCX_ENCRYPTION_ERROR_CODES, DocxEncryptionError, type DocxEncryptionErrorCode, isDocxEncryptionError, } from "./errors.js";
export { DOCX_CONTAINER_TYPES, detectDocxContainerType, type DocxContainerType, } from "./containerFormat.js";
export { decryptDocxIfNeeded, openDocxBuffer, type DecryptDocxOptions, type DecryptDocxResult, } from "./openEncryptedDocx.js";
