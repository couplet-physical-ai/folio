// src/docx/encryption/openEncryptedDocx.ts
import { decryptAgileEncryptedPackage } from "./agileDecryption.js";
import {
  COMPOUND_FILE_CONTENTS,
  compoundFileContents,
  readEncryptedPackageStreams
} from "./compoundFile.js";
import {
  detectDocxContainerType,
  DOCX_CONTAINER_TYPES
} from "./containerFormat.js";
import { toArrayBuffer } from "./cryptoBytes.js";
import { parseAgileEncryptionInfo } from "./encryptionInfo.js";
import {
  DOCX_ENCRYPTION_ERROR_CODES,
  DocxEncryptionError,
  LEGACY_CONTAINER_MESSAGE
} from "./errors.js";
var assertZipPayload = (bytes) => {
  if (detectDocxContainerType(bytes) !== DOCX_CONTAINER_TYPES.ZIP) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: "Decrypted output is not a valid ZIP archive — the file may be corrupt"
    });
  }
};
var decryptDocxIfNeeded = async (data, options = {}) => {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const container = detectDocxContainerType(bytes);
  if (container === DOCX_CONTAINER_TYPES.ZIP) {
    return { data: toArrayBuffer(bytes), wasEncrypted: false };
  }
  if (container !== DOCX_CONTAINER_TYPES.CFB) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: "Unrecognized file format — expected a .docx (ZIP) or encrypted .docx (OLE/CFB)"
    });
  }
  if (compoundFileContents(bytes) === COMPOUND_FILE_CONTENTS.otherFormat) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.LEGACY_FORMAT,
      message: LEGACY_CONTAINER_MESSAGE
    });
  }
  if (options.password == null) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.PASSWORD_REQUIRED,
      message: "This document is password-protected. A password is required to open it."
    });
  }
  let streams;
  try {
    streams = readEncryptedPackageStreams(bytes);
  } catch (cause) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: "Failed to read encrypted OOXML streams",
      cause
    });
  }
  const descriptor = parseAgileEncryptionInfo(streams.encryptionInfo);
  const decryptedZip = await decryptAgileEncryptedPackage(options.password, descriptor.material, streams.encryptedPackage);
  assertZipPayload(decryptedZip);
  return { data: toArrayBuffer(decryptedZip), wasEncrypted: true };
};
var openDocxBuffer = async (data, options = {}) => (await decryptDocxIfNeeded(data, options)).data;
export {
  decryptDocxIfNeeded,
  openDocxBuffer
};
