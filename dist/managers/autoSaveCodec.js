// src/managers/autoSaveCodec.ts
import { validateFolioDocumentModel } from "../docx/modelValidation.js";
import { bytesToBase64 } from "../utils/base64.js";
import { base64ToBytes } from "../utils/textEncoding.js";
var AUTOSAVE_FORMAT_VERSION = 3;
var decodeBase64 = (value) => base64ToBytes(value).buffer;
var encodeValue = (value) => {
  if (value === undefined) {
    return { type: "undefined" };
  }
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (value instanceof Date) {
    return { type: "date", value: value.toISOString() };
  }
  if (value instanceof ArrayBuffer) {
    return { type: "arrayBuffer", value: bytesToBase64(new Uint8Array(value)) };
  }
  if (value instanceof Map) {
    return {
      type: "map",
      value: [...value.entries()].map(([key, entry]) => [
        encodeValue(key),
        encodeValue(entry)
      ])
    };
  }
  if (Array.isArray(value)) {
    return { type: "array", value: value.map(encodeValue) };
  }
  if (typeof value === "object") {
    const encoded = {};
    for (const [key, entry] of Object.entries(value)) {
      encoded[key] = encodeValue(entry);
    }
    return { type: "object", value: encoded };
  }
  throw new TypeError(`Unsupported auto-save value: ${typeof value}`);
};
var decodeValue = (value) => {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (typeof value !== "object" || !value || !("type" in value)) {
    throw new TypeError("Invalid auto-save encoded value");
  }
  const type = value.type;
  if (type === "undefined") {
    return;
  }
  if (type === "date") {
    if (!("value" in value) || typeof value.value !== "string" || !Number.isFinite(Date.parse(value.value))) {
      throw new TypeError("Invalid auto-save date");
    }
    return new Date(value.value);
  }
  if (type === "arrayBuffer") {
    if (!("value" in value) || typeof value.value !== "string") {
      throw new TypeError("Invalid auto-save binary data");
    }
    return decodeBase64(value.value);
  }
  if (type === "array") {
    if (!("value" in value) || !Array.isArray(value.value)) {
      throw new TypeError("Invalid auto-save array");
    }
    return value.value.map(decodeValue);
  }
  if (type === "map") {
    if (!("value" in value) || !Array.isArray(value.value)) {
      throw new TypeError("Invalid auto-save map");
    }
    return new Map(value.value.map((entry) => {
      if (!Array.isArray(entry) || entry.length !== 2) {
        throw new TypeError("Invalid auto-save map entry");
      }
      return [decodeValue(entry[0]), decodeValue(entry[1])];
    }));
  }
  if (type === "object") {
    if (!("value" in value) || typeof value.value !== "object" || !value.value) {
      throw new TypeError("Invalid auto-save object");
    }
    const decoded = Object.create(null);
    for (const [key, entry] of Object.entries(value.value)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        throw new TypeError("Invalid auto-save object key");
      }
      const decodedEntry = decodeValue(entry);
      if (decodedEntry !== undefined) {
        decoded[key] = decodedEntry;
      }
    }
    return decoded;
  }
  throw new TypeError("Unknown auto-save encoded value");
};
var encodeAutoSaveDocument = (document) => {
  const snapshot = { ...document, originalBuffer: null };
  return { json: JSON.stringify(encodeValue(snapshot)) };
};
var encodeAutoSaveEnvelopeFromDocument = (document, savedAt) => `{"document":${document.json},"savedAt":${JSON.stringify(savedAt)},"version":${AUTOSAVE_FORMAT_VERSION}}`;
var encodeAutoSaveEnvelope = (document, savedAt) => encodeAutoSaveEnvelopeFromDocument(encodeAutoSaveDocument(document), savedAt);
var decodeAutoSaveEnvelope = (json) => {
  try {
    const parsed = JSON.parse(json);
    if (typeof parsed !== "object" || !parsed || !("document" in parsed) || !("savedAt" in parsed) || !("version" in parsed)) {
      return null;
    }
    if (parsed.version !== AUTOSAVE_FORMAT_VERSION || typeof parsed.savedAt !== "string" || !Number.isFinite(Date.parse(parsed.savedAt))) {
      return null;
    }
    const document = decodeValue(parsed.document);
    if (typeof document !== "object" || !document) {
      return null;
    }
    const validation = validateFolioDocumentModel(document);
    if (!validation.valid) {
      return null;
    }
    return {
      document,
      savedAt: parsed.savedAt,
      version: AUTOSAVE_FORMAT_VERSION
    };
  } catch {
    return null;
  }
};
export {
  AUTOSAVE_FORMAT_VERSION,
  decodeAutoSaveEnvelope,
  encodeAutoSaveDocument,
  encodeAutoSaveEnvelope,
  encodeAutoSaveEnvelopeFromDocument
};
