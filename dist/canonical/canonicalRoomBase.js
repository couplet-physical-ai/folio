// src/canonical/canonicalRoomBase.ts
import { Result } from "better-result";
import {
  CANONICAL_DOCX_PARSE_OPTIONS,
  openCanonicalDocx
} from "../docx/canonicalSessionInput.js";
import { readModel } from "../types/documentModel.js";
import {
  createCanonicalSession
} from "./canonicalSession.js";
var canonicalSnapshotId = async (docx) => {
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(docx));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};
var openCanonicalDocxSession = async (docx, { password, lockAdmission } = {}) => {
  const opened = await openCanonicalDocx(docx, {
    ...CANONICAL_DOCX_PARSE_OPTIONS,
    password
  });
  if (opened.isErr())
    return Result.err(opened.error);
  const { document } = opened.value;
  const session = createCanonicalSession(document, document.package.styles, lockAdmission === undefined ? {} : { lockAdmission });
  if (session.isErr())
    return Result.err(session.error);
  return Result.ok({ ...opened.value, session: session.value });
};
var openCanonicalRoomBase = async (docx) => {
  const opened = await openCanonicalDocxSession(docx);
  if (opened.isErr())
    return Result.err(opened.error);
  return Result.ok({
    document: readModel(opened.value.session.document),
    snapshot: await canonicalSnapshotId(docx)
  });
};
export {
  canonicalSnapshotId,
  openCanonicalDocxSession,
  openCanonicalRoomBase
};
