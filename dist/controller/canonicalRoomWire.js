// src/controller/canonicalRoomWire.ts
import { Result } from "better-result";
import * as v from "valibot";
import {
  BATCH_REJECTION_REASONS,
  BatchRejection,
  DOCUMENT_OP_TYPES,
  EXCLUSIVE_PARTS,
  ID_LEASE_KINDS,
  ID_LEASE_REFUSAL_REASONS,
  IdLeaseRefusal
} from "@stll/docx-core/ops";
var LEASE_KINDS = v.picklist(Object.values(ID_LEASE_KINDS));
var REVISION = v.pipe(v.number(), v.integer(), v.minValue(0));
var ID = v.pipe(v.number(), v.safeInteger(), v.minValue(1));
var REJECTION = v.object({
  reason: v.picklist(Object.values(BATCH_REJECTION_REASONS)),
  message: v.string(),
  opId: v.exactOptional(v.string()),
  opType: v.exactOptional(v.picklist(Object.values(DOCUMENT_OP_TYPES))),
  overType: v.exactOptional(v.picklist(Object.values(DOCUMENT_OP_TYPES))),
  idKind: v.exactOptional(LEASE_KINDS),
  part: v.exactOptional(v.picklist(Object.values(EXCLUSIVE_PARTS)))
});
var SUBMISSION = v.variant("type", [
  v.object({ type: v.literal("ack"), opId: v.string(), rev: REVISION }),
  v.object({
    type: v.literal("reject"),
    opId: v.string(),
    reason: REJECTION,
    headRev: REVISION
  }),
  v.object({ type: v.literal("disconnected"), opId: v.string() })
]);
var BLOCK = v.object({ kind: LEASE_KINDS, start: ID, end: ID });
var REFUSAL = v.object({
  reason: v.picklist(Object.values(ID_LEASE_REFUSAL_REASONS)),
  message: v.string(),
  kind: v.exactOptional(LEASE_KINDS)
});
var GRANTED = v.variant("ok", [
  v.object({
    ok: v.literal(true),
    lease: v.object({ blocks: v.array(BLOCK) })
  }),
  v.object({ ok: v.literal(false), refusal: REFUSAL })
]);
var RENEWED = v.variant("ok", [
  v.object({ ok: v.literal(true), block: BLOCK }),
  v.object({ ok: v.literal(false), refusal: REFUSAL })
]);
var TERM = v.pipe(v.number(), v.safeInteger(), v.minValue(1));
var FRAME_REVISION = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
var NAME = v.pipe(v.string(), v.minLength(1));
var FRAME = v.variant("type", [
  v.object({ type: v.literal("discover"), from: NAME }),
  v.object({ type: v.literal("leader"), term: TERM, headRev: FRAME_REVISION }),
  v.object({
    type: v.literal("submit"),
    term: TERM,
    from: NAME,
    batch: v.unknown()
  }),
  v.object({
    type: v.literal("answer"),
    term: TERM,
    to: NAME,
    outcome: v.unknown()
  }),
  v.object({
    type: v.literal("catchUp"),
    term: TERM,
    from: NAME,
    afterRev: FRAME_REVISION
  }),
  v.object({
    type: v.literal("sequenced"),
    term: TERM,
    to: v.exactOptional(NAME),
    batches: v.array(v.unknown())
  }),
  v.object({
    type: v.literal("lease"),
    term: TERM,
    from: NAME,
    request: NAME,
    actor: NAME,
    kind: v.exactOptional(LEASE_KINDS)
  }),
  v.object({
    type: v.literal("leaseAnswer"),
    term: TERM,
    to: NAME,
    request: NAME,
    answer: v.unknown()
  }),
  v.object({ type: v.literal("presence"), from: NAME, state: v.unknown() }),
  v.object({ type: v.literal("presenceQuery"), from: NAME })
]);
var encodeRoomFrame = (frame) => JSON.stringify(frame);
var decodeRoomFrame = (text) => {
  const json = Result.try(() => JSON.parse(text));
  if (json.isErr())
    return;
  const parsed = v.safeParse(FRAME, json.value);
  return parsed.success ? parsed.output : undefined;
};
var encodeRoomSubmission = (outcome) => {
  switch (outcome.type) {
    case "ack":
      return { type: "ack", opId: outcome.opId, rev: outcome.rev };
    case "disconnected":
      return { type: "disconnected", opId: outcome.opId };
    case "reject": {
      const { reason } = outcome;
      return {
        type: "reject",
        opId: outcome.opId,
        headRev: outcome.headRev,
        reason: {
          reason: reason.reason,
          message: reason.message,
          ...reason.opId === undefined ? {} : { opId: reason.opId },
          ...reason.opType === undefined ? {} : { opType: reason.opType },
          ...reason.overType === undefined ? {} : { overType: reason.overType },
          ...reason.idKind === undefined ? {} : { idKind: reason.idKind },
          ...reason.part === undefined ? {} : { part: reason.part }
        }
      };
    }
    default: {
      const exhaustive = outcome;
      return exhaustive;
    }
  }
};
var decodeRoomSubmission = (value) => {
  const parsed = v.safeParse(SUBMISSION, value);
  if (!parsed.success)
    return;
  const outcome = parsed.output;
  switch (outcome.type) {
    case "ack":
    case "disconnected":
      return outcome;
    case "reject":
      return {
        type: "reject",
        opId: outcome.opId,
        headRev: outcome.headRev,
        reason: new BatchRejection(outcome.reason)
      };
    default: {
      const exhaustive = outcome;
      return exhaustive;
    }
  }
};
var refusalFields = (refusal) => ({
  reason: refusal.reason,
  message: refusal.message,
  ...refusal.kind === undefined ? {} : { kind: refusal.kind }
});
var encodeLeaseGrant = (result) => result.isOk() ? { ok: true, lease: { blocks: [...result.value.blocks] } } : { ok: false, refusal: refusalFields(result.error) };
var decodeLeaseGrant = (value) => {
  const parsed = v.safeParse(GRANTED, value);
  if (!parsed.success)
    return;
  const answer = parsed.output;
  return answer.ok ? Result.ok(answer.lease) : Result.err(new IdLeaseRefusal(answer.refusal));
};
var encodeLeaseRenewal = (result) => result.isOk() ? { ok: true, block: result.value } : { ok: false, refusal: refusalFields(result.error) };
var decodeLeaseRenewal = (value) => {
  const parsed = v.safeParse(RENEWED, value);
  if (!parsed.success)
    return;
  const answer = parsed.output;
  return answer.ok ? Result.ok(answer.block) : Result.err(new IdLeaseRefusal(answer.refusal));
};
var UNAVAILABLE_LEASE_ANSWER = {
  ok: false,
  refusal: {
    reason: ID_LEASE_REFUSAL_REASONS.UNAVAILABLE,
    message: "The room closed before its authority answered."
  }
};
var toWireJson = (value) => JSON.parse(JSON.stringify(value));
export {
  UNAVAILABLE_LEASE_ANSWER,
  decodeLeaseGrant,
  decodeLeaseRenewal,
  decodeRoomFrame,
  decodeRoomSubmission,
  encodeLeaseGrant,
  encodeLeaseRenewal,
  encodeRoomFrame,
  encodeRoomSubmission,
  toWireJson
};
