// src/controller/canonicalYjsRoom.ts
import { Result, TaggedError } from "better-result";
import * as v from "valibot";
import {
  ID_LEASE_KINDS,
  validateDocumentBatch
} from "@stll/docx-core/ops";
import { itemBefore } from "../utils/listItems.js";
import {
  decodeRoomRecord,
  restoreCanonicalRoomAuthority
} from "./canonicalRoomAuthority.js";
import {
  decodeLeaseGrant,
  decodeLeaseRenewal,
  decodeRoomSubmission,
  encodeLeaseGrant,
  encodeLeaseRenewal,
  encodeRoomSubmission,
  toWireJson,
  UNAVAILABLE_LEASE_ANSWER
} from "./canonicalRoomWire.js";
var CANONICAL_YJS_AUTHORITY = 1179601993;
var INBOX = "folio.canonical.inbox";
var JOURNAL = "folio.canonical.journal";
var ANSWERS = "folio.canonical.answers";
var ROOM = "folio.canonical.room";
var SNAPSHOT_KEY = "snapshot";
var CANONICAL_YJS_AWARENESS_FIELD = "folioCanonical";
var CanonicalYjsRoomErrorBase = TaggedError("CanonicalYjsRoomError");

class CanonicalYjsRoomError extends CanonicalYjsRoomErrorBase {
}
var yjsRoomError = (reason, message, cause) => new CanonicalYjsRoomError({
  reason,
  message,
  ...cause === undefined ? {} : { cause }
});
var NAME = v.pipe(v.string(), v.minLength(1));
var INBOX_ENTRY = v.variant("type", [
  v.object({ type: v.literal("submit"), batch: v.unknown() }),
  v.object({
    type: v.literal("lease"),
    actor: NAME,
    request: NAME,
    kind: v.exactOptional(v.picklist(Object.values(ID_LEASE_KINDS)))
  })
]);
var SUBMITTED = v.object({
  type: v.literal("submit"),
  batch: v.object({ actor: v.string(), opId: v.string() })
});
var submitKey = (actor, opId) => JSON.stringify(["submit", actor, opId]);
var leaseKey = (actor, request) => JSON.stringify(["lease", actor, request]);
var roomTypes = (doc) => ({
  inbox: doc.getArray(INBOX),
  journal: doc.getArray(JOURNAL),
  answers: doc.getMap(ANSWERS),
  room: doc.getMap(ROOM)
});
var itemsOf = (array) => {
  const items = [];
  for (let item = array._start;item !== null; item = item.right)
    items.push(item);
  return items;
};
var valuesOf = (item) => item.deleted || !item.countable ? [] : item.content.getContent();
var readCanonicalYjsJournal = ({
  doc,
  snapshot,
  authority = CANONICAL_YJS_AUTHORITY
}) => {
  const { journal, room } = roomTypes(doc);
  const seeded = room.get(SNAPSHOT_KEY);
  if (seeded !== undefined && seeded !== snapshot)
    return Result.err(yjsRoomError("snapshotMismatch", "The room was seeded from another document."));
  const batches = [];
  for (const item of itemsOf(journal)) {
    if (item.id.client !== authority)
      continue;
    for (const value of valuesOf(item)) {
      const record = decodeRoomRecord(value);
      if (record === undefined)
        return Result.err(yjsRoomError("invalidJournalEntry", "An authority journal entry is malformed."));
      if (record.type === "sequenced")
        batches.push(record.batch);
    }
  }
  return Result.ok(batches);
};
var serveCanonicalYjsRoom = ({
  doc,
  snapshot,
  document,
  idBlockSizes,
  authority = CANONICAL_YJS_AUTHORITY,
  onError = () => {}
}) => {
  const { inbox, journal, answers, room } = roomTypes(doc);
  const seeded = room.get(SNAPSHOT_KEY);
  if (seeded !== undefined && seeded !== snapshot)
    return Result.err(yjsRoomError("snapshotMismatch", "The room was seeded from another document."));
  const records = itemsOf(journal).flatMap((item) => item.id.client === authority ? valuesOf(item) : []);
  const restored = restoreCanonicalRoomAuthority({
    document,
    records,
    ...idBlockSizes === undefined ? {} : { idBlockSizes }
  });
  if (restored.isErr())
    return Result.err(yjsRoomError("restoreFailed", restored.error.message, restored.error));
  const sequencer = restored.value;
  const origin = { serveCanonicalYjsRoom: true };
  const write = (change) => {
    doc.clientID = authority;
    doc.transact(change, origin);
  };
  const append = (added) => {
    if (added.length > 0)
      journal.push(added.map((record) => toWireJson(record)));
  };
  const take = (value) => {
    const parsed = v.safeParse(INBOX_ENTRY, value);
    if (!parsed.success) {
      onError(yjsRoomError("invalidInboxEntry", "An inbox entry is malformed."));
      return;
    }
    const entry = parsed.output;
    switch (entry.type) {
      case "submit": {
        const batch = validateDocumentBatch(entry.batch);
        if (batch.isErr()) {
          onError(yjsRoomError("invalidInboxEntry", batch.error.message, batch.error));
          return;
        }
        const { answer, records: added } = sequencer.submit(batch.value);
        append(added);
        answers.set(submitKey(batch.value.actor, batch.value.opId), toWireJson(encodeRoomSubmission(answer)));
        return;
      }
      case "lease": {
        const { actor, request, kind } = entry;
        if (kind === undefined) {
          const granted = sequencer.grantIdLease(actor);
          append(granted.records);
          answers.set(leaseKey(actor, request), toWireJson(encodeLeaseGrant(granted.answer)));
          return;
        }
        const renewed = sequencer.renewIdLease({ actor, kind, request });
        append(renewed.records);
        answers.set(leaseKey(actor, request), toWireJson(encodeLeaseRenewal(renewed.answer)));
        return;
      }
      default: {
        const exhaustive = entry;
        return exhaustive;
      }
    }
  };
  let taking = false;
  let stopped = false;
  const takeInbox = () => {
    if (taking || stopped)
      return;
    taking = true;
    while (inbox.length > 0) {
      const entries = inbox.toArray();
      write(() => {
        for (const entry of entries)
          take(entry);
        inbox.delete(0, entries.length);
      });
    }
    taking = false;
  };
  const watchJournal = (event) => {
    for (const item of event.changes.added) {
      if (item.id.client === authority)
        continue;
      for (const _ of valuesOf(item))
        onError(yjsRoomError("foreignJournalEntry", `Yjs client ${item.id.client} wrote the journal.`));
    }
  };
  if (seeded === undefined)
    write(() => room.set(SNAPSHOT_KEY, snapshot));
  inbox.observe(takeInbox);
  journal.observe(watchJournal);
  takeInbox();
  return Result.ok({
    get document() {
      return sequencer.document;
    },
    get headRev() {
      return sequencer.headRev;
    },
    get journal() {
      return sequencer.journal;
    },
    stop: () => {
      stopped = true;
      inbox.unobserve(takeInbox);
      journal.unobserve(watchJournal);
    }
  });
};
var openCanonicalYjsRoom = ({
  doc,
  snapshot,
  authority = CANONICAL_YJS_AUTHORITY,
  connection,
  awareness,
  onError = () => {}
}) => {
  const { inbox, journal, answers, room } = roomTypes(doc);
  const origin = { openCanonicalYjsRoom: true };
  const sequenced = [];
  const waiting = new Map;
  const refused = new WeakSet;
  const submissions = new Map;
  const leaseRequests = new Map;
  const subscriptions = new Set;
  const connectionListeners = new Set;
  let failure;
  let closed = false;
  const connected = () => !closed && failure === undefined && (connection?.connected ?? true);
  const loseConnection = () => {
    const lost = [...submissions];
    submissions.clear();
    subscriptions.clear();
    for (const [, resolve] of lost)
      resolve({ type: "disconnected", opId: "" });
    for (const listener of [...connectionListeners])
      listener(false);
  };
  const abandonLeases = () => {
    const unanswered = [...leaseRequests.values()];
    leaseRequests.clear();
    for (const answer of unanswered)
      answer(UNAVAILABLE_LEASE_ANSWER);
  };
  const fail = (error) => {
    if (failure !== undefined)
      return;
    const wasConnected = connected();
    failure = error;
    onError(error);
    abandonLeases();
    if (wasConnected)
      loseConnection();
  };
  const checkSnapshot = () => {
    const seeded = room.get(SNAPSHOT_KEY);
    if (seeded !== undefined && seeded !== snapshot)
      fail(yjsRoomError("snapshotMismatch", "The room was seeded from another document."));
  };
  const readEntries = (items) => {
    for (const item of items) {
      if (failure !== undefined)
        return;
      const values = valuesOf(item);
      if (values.length === 0)
        continue;
      if (item.id.client !== authority) {
        if (refused.has(item))
          continue;
        refused.add(item);
        for (const _ of values)
          onError(yjsRoomError("foreignJournalEntry", `Yjs client ${item.id.client} wrote the journal; its entry is refused.`));
        continue;
      }
      for (const value of values) {
        const record = decodeRoomRecord(value);
        if (record === undefined) {
          fail(yjsRoomError("invalidJournalEntry", "A journal entry is malformed."));
          return;
        }
        if (record.type === "leased")
          continue;
        const { batch } = record;
        const known = itemBefore(sequenced, batch.revision) ?? waiting.get(batch.revision);
        if (known !== undefined) {
          if (known.opId !== batch.opId)
            fail(yjsRoomError("journalConflict", `Two journal entries claim revision ${batch.revision}.`));
          continue;
        }
        waiting.set(batch.revision, batch);
      }
    }
    for (let next = waiting.get(sequenced.length + 1);next !== undefined && failure === undefined; next = waiting.get(sequenced.length + 1)) {
      waiting.delete(next.revision);
      sequenced.push(next);
      for (const listener of [...subscriptions])
        listener(next);
    }
  };
  const settle = (key) => {
    const value = answers.get(key);
    if (value === undefined)
      return;
    const submission = submissions.get(key);
    if (submission !== undefined) {
      const outcome = decodeRoomSubmission(value);
      if (outcome === undefined) {
        onError(yjsRoomError("invalidAnswer", "An answer is malformed."));
        return;
      }
      submissions.delete(key);
      submission(outcome);
      return;
    }
    const lease = leaseRequests.get(key);
    if (lease !== undefined && lease(value))
      leaseRequests.delete(key);
    else if (lease !== undefined)
      onError(yjsRoomError("invalidAnswer", "A lease answer is malformed."));
  };
  const watchJournal = (event) => {
    if (closed || failure !== undefined)
      return;
    for (const item of event.changes.deleted)
      if (item.id.client === authority) {
        fail(yjsRoomError("journalRewritten", "An authority entry was deleted."));
        return;
      }
    readEntries(event.changes.added);
  };
  const watchAnswers = (event) => {
    if (closed)
      return;
    for (const key of event.keysChanged)
      if (typeof key === "string")
        settle(key);
  };
  const watchRoom = () => {
    if (!closed)
      checkSnapshot();
  };
  const requestLease = (actor, kind, decode) => new Promise((resolve) => {
    const answerLease = (answer) => {
      const decoded = decode(answer);
      if (decoded === undefined)
        return false;
      resolve(decoded);
      return true;
    };
    if (closed || failure !== undefined) {
      answerLease(UNAVAILABLE_LEASE_ANSWER);
      return;
    }
    const request = crypto.randomUUID();
    const key = leaseKey(actor, request);
    leaseRequests.set(key, answerLease);
    doc.transact(() => {
      inbox.push([
        {
          type: "lease",
          actor,
          request,
          ...kind === undefined ? {} : { kind }
        }
      ]);
    }, origin);
  });
  checkSnapshot();
  readEntries(itemsOf(journal));
  journal.observe(watchJournal);
  answers.observe(watchAnswers);
  room.observe(watchRoom);
  const offConnection = connection?.onChange((next) => {
    if (closed || failure !== undefined)
      return;
    if (!next) {
      loseConnection();
      return;
    }
    for (const listener of [...connectionListeners])
      listener(true);
  }) ?? (() => {});
  const presence = awareness === undefined ? undefined : {
    publish: (state) => {
      if (!closed)
        awareness.setLocalStateField(CANONICAL_YJS_AWARENESS_FIELD, state);
    },
    subscribe: (listener) => {
      const stateOf = (id) => awareness.getStates().get(id)?.[CANONICAL_YJS_AWARENESS_FIELD] ?? null;
      const onChange = ({
        added,
        updated,
        removed
      }) => {
        for (const id of [...added, ...updated])
          if (id !== awareness.clientID)
            listener(String(id), stateOf(id));
        for (const id of removed)
          if (id !== awareness.clientID)
            listener(String(id), null);
      };
      awareness.on("change", onChange);
      let subscribed = true;
      queueMicrotask(() => {
        if (!subscribed)
          return;
        for (const id of awareness.getStates().keys())
          if (id !== awareness.clientID)
            listener(String(id), stateOf(id));
      });
      return () => {
        subscribed = false;
        awareness.off("change", onChange);
      };
    }
  };
  return {
    snapshot,
    get headRev() {
      return sequenced.length;
    },
    get connected() {
      return connected();
    },
    get error() {
      return failure;
    },
    ...presence === undefined ? {} : { presence },
    submit: (batch) => {
      if (!connected())
        return Promise.resolve({ type: "disconnected", opId: batch.opId });
      const valid = validateDocumentBatch(batch);
      if (valid.isErr())
        return Promise.resolve({
          type: "reject",
          opId: batch.opId,
          reason: valid.error,
          headRev: sequenced.length
        });
      const key = submitKey(batch.actor, batch.opId);
      return new Promise((resolve) => {
        submissions.get(key)?.({ type: "disconnected", opId: batch.opId });
        submissions.set(key, (outcome) => resolve(outcome.type === "disconnected" ? { type: "disconnected", opId: batch.opId } : outcome));
        if (answers.has(key)) {
          queueMicrotask(() => settle(key));
          return;
        }
        const queued = inbox.toArray().some((entry) => {
          const parsed = v.safeParse(SUBMITTED, entry);
          return parsed.success && parsed.output.batch.actor === batch.actor && parsed.output.batch.opId === batch.opId;
        });
        if (!queued)
          doc.transact(() => {
            inbox.push([toWireJson({ type: "submit", batch: valid.value })]);
          }, origin);
      });
    },
    subscribe: (afterRev, onSequenced) => {
      if (!connected())
        return () => {};
      subscriptions.add(onSequenced);
      const replay = sequenced.slice(afterRev);
      queueMicrotask(() => {
        if (!subscriptions.has(onSequenced))
          return;
        for (const batch of replay)
          onSequenced(batch);
      });
      return () => {
        subscriptions.delete(onSequenced);
      };
    },
    onConnection: (listener) => {
      connectionListeners.add(listener);
      return () => {
        connectionListeners.delete(listener);
      };
    },
    grantIdLease: (actor) => requestLease(actor, undefined, decodeLeaseGrant),
    renewIdLease: (actor, kind) => requestLease(actor, kind, decodeLeaseRenewal),
    close: () => {
      if (closed)
        return;
      const wasConnected = connected();
      if (awareness !== undefined)
        awareness.setLocalStateField(CANONICAL_YJS_AWARENESS_FIELD, null);
      closed = true;
      journal.unobserve(watchJournal);
      answers.unobserve(watchAnswers);
      room.unobserve(watchRoom);
      offConnection();
      abandonLeases();
      if (wasConnected)
        loseConnection();
    }
  };
};
export {
  CANONICAL_YJS_AUTHORITY,
  CANONICAL_YJS_AWARENESS_FIELD,
  CanonicalYjsRoomError,
  openCanonicalYjsRoom,
  readCanonicalYjsJournal,
  serveCanonicalYjsRoom
};
