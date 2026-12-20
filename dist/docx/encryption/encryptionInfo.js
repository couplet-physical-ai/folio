// src/docx/encryption/encryptionInfo.ts
import { decodeText } from "../../utils/textEncoding.js";
import { decodeBase64 } from "./cryptoBytes.js";
import { DOCX_ENCRYPTION_ERROR_CODES, DocxEncryptionError } from "./errors.js";
var AGILE_STREAM_VERSION = 4;
var AGILE_STREAM_KIND = 4;
var STANDARD_STREAM_KIND = 3;
var STREAM_PREFIX_BYTES = 8;
var readUint16Le = (bytes, offset) => bytes[offset] | bytes[offset + 1] << 8;
var findElement = (xml, localName) => {
  let index = 0;
  while (index < xml.length) {
    const hit = xml.indexOf(localName, index);
    if (hit === -1) {
      return null;
    }
    const tagStart = xml.lastIndexOf("<", hit);
    if (tagStart === -1 || hit - tagStart > 24) {
      index = hit + localName.length;
      continue;
    }
    const tagEnd = xml.indexOf(">", hit);
    if (tagEnd === -1) {
      return null;
    }
    const tag = xml.slice(tagStart, tagEnd + 1);
    if (tag.includes(localName)) {
      return tag;
    }
    index = hit + localName.length;
  }
  return null;
};
var parseAttributes = (tag) => {
  const attrs = {};
  let i = tag.indexOf(" ");
  if (i === -1) {
    return attrs;
  }
  while (i < tag.length) {
    while (i < tag.length && (tag[i] === " " || tag[i] === `
` || tag[i] === "\r" || tag[i] === "\t")) {
      i++;
    }
    const nameStart = i;
    while (i < tag.length && tag[i] !== "=" && tag[i] !== ">" && tag[i] !== "/") {
      i++;
    }
    if (i >= tag.length || tag[i] !== "=") {
      break;
    }
    const name = tag.slice(nameStart, i).trim();
    i++;
    const quote = tag[i];
    if (quote !== '"' && quote !== "'") {
      break;
    }
    i++;
    const valueStart = i;
    while (i < tag.length && tag[i] !== quote) {
      i++;
    }
    if (i >= tag.length) {
      break;
    }
    attrs[name] = tag.slice(valueStart, i);
    i++;
  }
  return attrs;
};
var requireAttr = (attrs, name, element) => {
  const value = attrs[name];
  if (value === undefined) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: `EncryptionInfo <${element}> missing attribute "${name}"`
    });
  }
  return value;
};
var requireInt = (attrs, name, element) => {
  const parsed = Number.parseInt(requireAttr(attrs, name, element), 10);
  if (Number.isNaN(parsed)) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: `EncryptionInfo <${element}> attribute "${name}" is not an integer`
    });
  }
  return parsed;
};
var requireBase64 = (attrs, name, element) => decodeBase64(requireAttr(attrs, name, element));
var MAX_SPIN_COUNT = 200000;
var requireSpinCount = (attrs, element) => {
  const spinCount = requireInt(attrs, "spinCount", element);
  if (spinCount < 0 || spinCount > MAX_SPIN_COUNT) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: `EncryptionInfo <${element}> attribute "spinCount" out of range: ${spinCount}`
    });
  }
  return spinCount;
};
var AES_BLOCK_BYTES = 16;
var requireAesBlockSize = (attrs, element) => {
  const blockSize = requireInt(attrs, "blockSize", element);
  if (blockSize !== AES_BLOCK_BYTES) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: `EncryptionInfo <${element}> attribute "blockSize" must be ${AES_BLOCK_BYTES}: ${blockSize}`
    });
  }
  return blockSize;
};
var parseAgileXml = (xmlBytes) => {
  const xml = decodeText(xmlBytes, { encoding: "utf-8" });
  const keyDataTag = findElement(xml, "keyData");
  const integrityTag = findElement(xml, "dataIntegrity");
  const encryptedKeyTag = findElement(xml, "encryptedKey");
  if (!keyDataTag || !integrityTag || !encryptedKeyTag) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: "EncryptionInfo XML is missing required agile encryption elements"
    });
  }
  const keyData = parseAttributes(keyDataTag);
  const integrity = parseAttributes(integrityTag);
  const encryptedKey = parseAttributes(encryptedKeyTag);
  return {
    packageSalt: requireBase64(keyData, "saltValue", "keyData"),
    packageKeyBits: requireInt(keyData, "keyBits", "keyData"),
    packageHash: requireAttr(keyData, "hashAlgorithm", "keyData"),
    packageHashBytes: requireInt(keyData, "hashSize", "keyData"),
    cipherBlockBytes: requireAesBlockSize(keyData, "keyData"),
    cipherName: requireAttr(keyData, "cipherAlgorithm", "keyData"),
    cipherMode: requireAttr(keyData, "cipherChaining", "keyData"),
    passwordIterations: requireSpinCount(encryptedKey, "encryptedKey"),
    passwordSalt: requireBase64(encryptedKey, "saltValue", "encryptedKey"),
    passwordHash: requireAttr(encryptedKey, "hashAlgorithm", "encryptedKey"),
    passwordKeyBits: requireInt(encryptedKey, "keyBits", "encryptedKey"),
    passwordBlockBytes: requireAesBlockSize(encryptedKey, "encryptedKey"),
    encryptedVerifierInput: requireBase64(encryptedKey, "encryptedVerifierHashInput", "encryptedKey"),
    encryptedVerifierDigest: requireBase64(encryptedKey, "encryptedVerifierHashValue", "encryptedKey"),
    encryptedIntermediateKey: requireBase64(encryptedKey, "encryptedKeyValue", "encryptedKey"),
    encryptedIntegrityKey: requireBase64(integrity, "encryptedHmacKey", "dataIntegrity"),
    encryptedIntegrityDigest: requireBase64(integrity, "encryptedHmacValue", "dataIntegrity")
  };
};
var parseAgileEncryptionInfo = (stream) => {
  if (stream.length < STREAM_PREFIX_BYTES) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: `EncryptionInfo stream too short (${stream.length} bytes)`
    });
  }
  const version = readUint16Le(stream, 0);
  const kind = readUint16Le(stream, 2);
  if (version === AGILE_STREAM_VERSION && kind === AGILE_STREAM_KIND) {
    return {
      scheme: "agile",
      material: parseAgileXml(stream.subarray(STREAM_PREFIX_BYTES))
    };
  }
  if ((version === 3 || version === AGILE_STREAM_VERSION) && kind === STANDARD_STREAM_KIND) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.ENCRYPTION_UNSUPPORTED,
      message: "Standard Encryption (Office 2007) is not supported. Only Agile Encryption (Office 2010+) is supported."
    });
  }
  if (version <= 2) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.ENCRYPTION_UNSUPPORTED,
      message: "Legacy RC4 encryption is not supported. Only Agile Encryption (Office 2010+) is supported."
    });
  }
  throw new DocxEncryptionError({
    code: DOCX_ENCRYPTION_ERROR_CODES.ENCRYPTION_UNSUPPORTED,
    message: `Unrecognized EncryptionInfo header version=${version} kind=${kind}`
  });
};
export {
  MAX_SPIN_COUNT,
  parseAgileEncryptionInfo
};
