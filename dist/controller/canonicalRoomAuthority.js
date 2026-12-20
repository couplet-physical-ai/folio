// src/controller/canonicalRoomAuthority.ts
import { Result, TaggedError } from "better-result";
import * as v from "valibot";
import {
  createSequencer,
  DEFAULT_ID_BLOCK_SIZES,
  DOCUMENT_OP_SCHEMA_VERSION,
  ID_LEASE_KINDS,
  isWellFormedIdLeaseGrant,
  validateSequencedBatch
} from "@stll/docx-core/ops";
var CanonicalRoomAuthorityErrorBase = TaggedError("CanonicalRoomAuthorityError");

class CanonicalRoomAuthorityError extends CanonicalRoomAuthorityErrorBase {
}
var GRANT = v.object({
  type: v.literal("leased"),
  grant: v.object({
    actor: v.pipe(v.string(), v.minLength(1)),
    block: v.object({
      kind: v.picklist(Object.values(ID_LEASE_KINDS)),
      start: v.number(),
      end: v.number()
    })
  }),
  renewalRequest: v.exactOptional(v.pipe(v.string(), v.minLength(1)))
});
var SEQUENCED = v.object({
  type: v.literal("sequenced"),
  batch: v.unknown()
});
var decodeRoomRecord = (value) => {
  const grant = v.safeParse(GRANT, value);
  if (grant.success)
    return isWellFormedIdLeaseGrant(grant.output.grant) ? grant.output : undefined;
  const sequenced = v.safeParse(SEQUENCED, value);
  if (!sequenced.success)
    return;
  const batch = validateSequencedBatch(sequenced.output.batch);
  return batch.isOk() ? { type: "sequenced", batch: batch.value } : undefined;
};
var authorityError = (reason, message, cause) => Result.err(new CanonicalRoomAuthorityError({
  reason,
  message,
  ...cause === undefined ? {} : { cause }
}));
var restoreCanonicalRoomAuthority = ({
  document,
  records,
  idBlockSizes = DEFAULT_ID_BLOCK_SIZES
}) => {
  const grants = [];
  const journal = [];
  const renewed = new Map;
  for (const value of records) {
    const record = decodeRoomRecord(value);
    if (record === undefined)
      return authorityError("invalidRecord", "A stored room record is malformed.");
    if (record.type === "sequenced") {
      journal.push(record.batch);
      continue;
    }
    grants.push(record.grant);
    if (record.renewalRequest !== undefined) {
      const { actor, block } = record.grant;
      const key = JSON.stringify([actor, block.kind, record.renewalRequest]);
      if (renewed.has(key))
        return authorityError("invalidRecord", "A stored lease renewal was repeated.");
      renewed.set(key, block);
    }
  }
  const created = Result.try(() => createSequencer(document, {
    idLeases: { blockSizes: idBlockSizes, grants, minted: [] }
  }));
  if (created.isErr())
    return authorityError("invalidLeases", "The stored lease blocks do not form a lease table.", created.error);
  const sequencer = created.value;
  for (const batch of journal) {
    const outcome = sequencer.submit({
      schema: DOCUMENT_OP_SCHEMA_VERSION,
      opId: batch.opId,
      actor: batch.actor,
      baseRev: batch.revision - 1,
      ops: batch.ops
    });
    if (outcome.type !== "ack" || outcome.rev !== batch.revision)
      return authorityError("replayDiverged", `The stored batch ${batch.opId} does not sequence again at revision ${batch.revision}.`, outcome.type === "reject" ? outcome.reason : undefined);
  }
  const leasedSince = (before) => sequencer.idLeases.grants.slice(before).map((grant) => ({ type: "leased", grant }));
  const authority = {
    submit: (batch) => {
      const before = sequencer.headRev;
      const answer = sequencer.submit(batch);
      const sequenced = sequencer.headRev > before ? sequencer.broadcasts.at(-1) : undefined;
      return {
        answer,
        records: sequenced === undefined ? [] : [{ type: "sequenced", batch: sequenced }]
      };
    },
    grantIdLease: (actor) => {
      const before = sequencer.idLeases.grants.length;
      const answer = sequencer.grantIdLease(actor);
      return { answer, records: leasedSince(before) };
    },
    renewIdLease: ({ actor, kind, request }) => {
      const key = JSON.stringify([actor, kind, request]);
      const previous = renewed.get(key);
      if (previous !== undefined)
        return { answer: Result.ok(previous), records: [] };
      const answer = sequencer.renewIdLease(actor, kind);
      if (answer.isErr())
        return { answer, records: [] };
      renewed.set(key, answer.value);
      return {
        answer,
        records: [
          {
            type: "leased",
            grant: { actor, block: answer.value },
            renewalRequest: request
          }
        ]
      };
    },
    get document() {
      return sequencer.document;
    },
    get headRev() {
      return sequencer.headRev;
    },
    get journal() {
      return sequencer.broadcasts;
    }
  };
  return Result.ok(authority);
};
export {
  CanonicalRoomAuthorityError,
  decodeRoomRecord,
  restoreCanonicalRoomAuthority
};
