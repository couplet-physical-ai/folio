// src/docx/encryption/errors.ts
import { TaggedError } from "better-result";
var DOCX_ENCRYPTION_ERROR_CODES = {
  PASSWORD_REQUIRED: "DOCX_PASSWORD_REQUIRED",
  PASSWORD_INVALID: "DOCX_PASSWORD_INVALID",
  ENCRYPTION_UNSUPPORTED: "DOCX_ENCRYPTION_UNSUPPORTED",
  DECRYPTION_FAILED: "DOCX_DECRYPTION_FAILED",
  LEGACY_FORMAT: "DOCX_LEGACY_FORMAT"
};
var LEGACY_CONTAINER_MESSAGE = "This file is a compound file without an encrypted OOXML package, such as a legacy binary .doc; only .docx documents open.";
var DocxEncryptionErrorBase = TaggedError("DocxEncryptionError");

class DocxEncryptionError extends DocxEncryptionErrorBase {
}
var isDocxEncryptionError = (error) => error instanceof DocxEncryptionError;
export {
  DOCX_ENCRYPTION_ERROR_CODES,
  DocxEncryptionError,
  LEGACY_CONTAINER_MESSAGE,
  isDocxEncryptionError
};
