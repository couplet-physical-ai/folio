// src/docx/encryption/agileDecryption.ts
import {
  bytesEqual,
  joinBytes,
  padToBlock,
  passwordToUtf16Le,
  toArrayBuffer,
  writeUint32Le
} from "./cryptoBytes.js";
import { MAX_SPIN_COUNT } from "./encryptionInfo.js";
import { DOCX_ENCRYPTION_ERROR_CODES, DocxEncryptionError } from "./errors.js";
var PASSWORD_INPUT_BLOCK_KEY = new Uint8Array([
  254,
  167,
  210,
  118,
  59,
  75,
  158,
  121
]);
var PASSWORD_DIGEST_BLOCK_KEY = new Uint8Array([
  215,
  170,
  15,
  109,
  48,
  97,
  52,
  78
]);
var INTERMEDIATE_KEY_BLOCK_KEY = new Uint8Array([
  20,
  110,
  11,
  231,
  171,
  172,
  208,
  214
]);
var INTEGRITY_KEY_BLOCK_KEY = new Uint8Array([
  95,
  178,
  173,
  1,
  12,
  185,
  225,
  246
]);
var INTEGRITY_DIGEST_BLOCK_KEY = new Uint8Array([
  160,
  103,
  127,
  2,
  178,
  44,
  132,
  51
]);
var PACKAGE_PLAINTEXT_SIZE_BYTES = 8;
var PACKAGE_SEGMENT_BYTES = 4096;
var subtleCrypto = () => {
  const crypto = globalThis.crypto?.subtle;
  if (!crypto) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: "Web Crypto API (SubtleCrypto) is not available in this environment"
    });
  }
  return crypto;
};
var webHashName = (officeName) => {
  const aliases = {
    SHA1: "SHA-1",
    "SHA-1": "SHA-1",
    SHA256: "SHA-256",
    "SHA-256": "SHA-256",
    SHA384: "SHA-384",
    "SHA-384": "SHA-384",
    SHA512: "SHA-512",
    "SHA-512": "SHA-512"
  };
  const resolved = aliases[officeName];
  if (!resolved) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: `Unsupported hash algorithm: ${officeName}`
    });
  }
  return resolved;
};
var digest = async (algorithm, input) => {
  const output = await subtleCrypto().digest(algorithm, toArrayBuffer(input));
  return new Uint8Array(output);
};
var importAesKey = (rawKey, usages) => subtleCrypto().importKey("raw", toArrayBuffer(rawKey), { name: "AES-CBC" }, false, usages);
var decryptAesCbc = async (rawKey, iv, ciphertext) => {
  const blockSize = 16;
  if (ciphertext.length === 0 || ciphertext.length % blockSize !== 0) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: "AES ciphertext length must be a positive multiple of the block size"
    });
  }
  const subtle = subtleCrypto();
  const key = await importAesKey(rawKey, ["encrypt", "decrypt"]);
  const lastBlock = ciphertext.subarray(ciphertext.length - blockSize);
  const pkcs7PadPlaintext = new Uint8Array(blockSize);
  pkcs7PadPlaintext.fill(blockSize);
  const syntheticPadding = new Uint8Array(await subtle.encrypt({ name: "AES-CBC", iv: toArrayBuffer(lastBlock) }, key, pkcs7PadPlaintext)).subarray(0, blockSize);
  const paddedCiphertext = new Uint8Array(ciphertext.length + blockSize);
  paddedCiphertext.set(ciphertext);
  paddedCiphertext.set(syntheticPadding, ciphertext.length);
  const decrypted = await subtle.decrypt({ name: "AES-CBC", iv: toArrayBuffer(iv) }, key, toArrayBuffer(paddedCiphertext));
  return new Uint8Array(decrypted).subarray(0, ciphertext.length);
};
var hashPassword = async (password, salt, iterations, hashName) => {
  const algorithm = webHashName(hashName);
  const boundedIterations = Math.min(Math.max(iterations, 0), MAX_SPIN_COUNT);
  let state = await digest(algorithm, joinBytes([salt, passwordToUtf16Le(password)]));
  for (let i = 0;i < boundedIterations; i++) {
    state = await digest(algorithm, joinBytes([writeUint32Le(i), state]));
  }
  return state;
};
var finalizeDerivedKey = async (passwordHash, blockKey, hashName, keyBits) => {
  const algorithm = webHashName(hashName);
  const hashed = await digest(algorithm, joinBytes([passwordHash, blockKey]));
  return hashed.subarray(0, keyBits / 8);
};
var segmentIv = async (packageSalt, segmentIndex, hashName, blockBytes) => {
  const hashed = await digest(webHashName(hashName), joinBytes([packageSalt, writeUint32Le(segmentIndex)]));
  return hashed.subarray(0, blockBytes);
};
var integrityIv = async (packageSalt, blockKey, hashName, blockBytes) => {
  const hashed = await digest(webHashName(hashName), joinBytes([packageSalt, blockKey]));
  return hashed.subarray(0, blockBytes);
};
var unlockIntermediateKey = async (password, material) => {
  const passwordHash = await hashPassword(password, material.passwordSalt, material.passwordIterations, material.passwordHash);
  const verifierKey = await finalizeDerivedKey(passwordHash, PASSWORD_INPUT_BLOCK_KEY, material.passwordHash, material.passwordKeyBits);
  const digestKey = await finalizeDerivedKey(passwordHash, PASSWORD_DIGEST_BLOCK_KEY, material.passwordHash, material.passwordKeyBits);
  const intermediateKey = await finalizeDerivedKey(passwordHash, INTERMEDIATE_KEY_BLOCK_KEY, material.passwordHash, material.passwordKeyBits);
  const verifierIv = padToBlock(material.passwordSalt, material.passwordBlockBytes);
  const verifierPlaintext = await decryptAesCbc(verifierKey, verifierIv, material.encryptedVerifierInput);
  const digestPlaintext = await decryptAesCbc(digestKey, verifierIv, material.encryptedVerifierDigest);
  const actualDigest = await digest(webHashName(material.passwordHash), verifierPlaintext);
  if (!bytesEqual(actualDigest, digestPlaintext.subarray(0, actualDigest.length))) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.PASSWORD_INVALID,
      message: "The password is incorrect"
    });
  }
  return decryptAesCbc(intermediateKey, verifierIv, material.encryptedIntermediateKey);
};
var assertPackageIntegrity = async (intermediateKey, material, encryptedPackage) => {
  const ivForKey = await integrityIv(material.packageSalt, INTEGRITY_KEY_BLOCK_KEY, material.packageHash, material.cipherBlockBytes);
  const ivForDigest = await integrityIv(material.packageSalt, INTEGRITY_DIGEST_BLOCK_KEY, material.packageHash, material.cipherBlockBytes);
  const integrityKey = await decryptAesCbc(intermediateKey, ivForKey, material.encryptedIntegrityKey);
  const expectedDigest = await decryptAesCbc(intermediateKey, ivForDigest, material.encryptedIntegrityDigest);
  const hmacKey = await subtleCrypto().importKey("raw", toArrayBuffer(integrityKey), { name: "HMAC", hash: webHashName(material.packageHash) }, false, ["sign"]);
  const actualDigest = new Uint8Array(await subtleCrypto().sign("HMAC", hmacKey, toArrayBuffer(encryptedPackage)));
  if (!bytesEqual(actualDigest, expectedDigest.subarray(0, actualDigest.length))) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: "Data integrity check failed — the encrypted package may be corrupt or tampered with"
    });
  }
};
var decryptEncryptedPackage = async (intermediateKey, material, encryptedPackage) => {
  if (encryptedPackage.length < PACKAGE_PLAINTEXT_SIZE_BYTES) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: "EncryptedPackage stream is too short to contain a size prefix"
    });
  }
  const sizeView = new DataView(encryptedPackage.buffer, encryptedPackage.byteOffset, PACKAGE_PLAINTEXT_SIZE_BYTES);
  const plaintextSizeBig = sizeView.getBigUint64(0, true);
  if (plaintextSizeBig > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: "EncryptedPackage plaintext size exceeds JavaScript's safe integer range"
    });
  }
  const plaintextSize = Number(plaintextSizeBig);
  const ciphertext = encryptedPackage.subarray(PACKAGE_PLAINTEXT_SIZE_BYTES);
  const segmentCount = Math.ceil(ciphertext.length / PACKAGE_SEGMENT_BYTES);
  const segments = [];
  for (let index = 0;index < segmentCount; index++) {
    const start = index * PACKAGE_SEGMENT_BYTES;
    const end = Math.min(start + PACKAGE_SEGMENT_BYTES, ciphertext.length);
    const chunk = ciphertext.subarray(start, end);
    const iv = await segmentIv(material.packageSalt, index, material.packageHash, material.cipherBlockBytes);
    segments.push(await decryptAesCbc(intermediateKey, iv, chunk));
  }
  const plaintext = joinBytes(segments);
  if (plaintextSize > plaintext.length) {
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: "EncryptedPackage plaintext size exceeds decrypted payload length"
    });
  }
  return plaintext.subarray(0, plaintextSize);
};
var decryptAgileEncryptedPackage = async (password, material, encryptedPackage) => {
  try {
    const intermediateKey = await unlockIntermediateKey(password, material);
    await assertPackageIntegrity(intermediateKey, material, encryptedPackage);
    return await decryptEncryptedPackage(intermediateKey, material, encryptedPackage);
  } catch (error) {
    if (error instanceof DocxEncryptionError) {
      throw error;
    }
    throw new DocxEncryptionError({
      code: DOCX_ENCRYPTION_ERROR_CODES.DECRYPTION_FAILED,
      message: "Decryption failed unexpectedly",
      cause: error
    });
  }
};
export {
  decryptAgileEncryptedPackage
};
