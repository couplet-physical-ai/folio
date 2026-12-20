// src/controller/canonicalCollaboration.ts
import { Result, TaggedError } from "better-result";
import {
  createClient,
  DOCUMENT_OP_SCHEMA_VERSION,
  ID_LEASE_KINDS,
  ID_LEASE_REFUSAL_REASONS,
  idLeaseRemaining
} from "@stll/docx-core/ops";
import { readModel } from "../types/documentModel.js";
import {
  createPresenceTracker
} from "./canonicalPresence.js";
import { toWireJson } from "./canonicalRoomWire.js";
var CanonicalCollaborationErrorBase = TaggedError("CanonicalCollaborationError");

class CanonicalCollaborationError extends CanonicalCollaborationErrorBase {
}
var DEFAULT_RENEW_BELOW = 64;
var collaborationError = (reason, message, cause) => new CanonicalCollaborationError({
  reason,
  message,
  ...cause === undefined ? {} : { cause }
});
var failure = (reason, message, cause) => Result.err(collaborationError(reason, message, cause));
var joinCanonicalRoom = (options) => connectCanonicalRoom(options);
var connectCanonicalRoom = async ({
  transport,
  actor,
  snapshot,
  open,
  onEvent = () => {},
  renewBelow = DEFAULT_RENEW_BELOW,
  presence: presenceOptions
}, fault) => {
  if (transport.snapshot !== snapshot)
    return failure("snapshotMismatch", "The room was seeded from another document.");
  const granted = await transport.grantIdLease(actor);
  if (granted.isErr())
    return failure("leaseRefused", granted.error.message, granted.error);
  const opened = open(granted.value);
  if (opened.isErr())
    return failure("sessionRefused", opened.error.message, opened.error);
  const { session, editor } = opened.value;
  if (session.version !== 0)
    return failure("edited", "The session was edited before it joined.");
  const client = createClient(readModel(session.document));
  const joinedAt = transport.headRev;
  const inbox = [];
  const renewing = new Set;
  const unrebased = new Map;
  let awaiting;
  let resubmissions = 0;
  let reported = 0;
  let synced = false;
  let draining = false;
  let stopped = false;
  let unsubscribe = () => {};
  const presence = presenceOptions === undefined || transport.presence === undefined ? undefined : followPresence({
    channel: transport.presence,
    actor,
    user: presenceOptions.user,
    session,
    editor,
    headRev: () => client.headRev
  });
  const stop = (error) => {
    if (stopped)
      return;
    leave();
    onEvent({ type: "stopped", error });
  };
  const diverge = (message, cause) => {
    stop(collaborationError("diverged", message, cause));
  };
  let reportedPending = 0;
  const reportPending = () => {
    const batches = client.pending.length;
    if (stopped || batches === reportedPending)
      return;
    reportedPending = batches;
    onEvent({ type: "pending", batches });
  };
  const reportRefusals = () => {
    const notices = client.notices;
    for (const notice of notices.slice(reported))
      onEvent({
        type: "localEditRefused",
        opId: notice.opId,
        reason: notice.reason,
        ops: notice.ops
      });
    reported = notices.length;
  };
  const show = (change) => {
    const prepared = session.prepareRemote(editor.state(), change);
    if (prepared.isErr()) {
      if (prepared.error.reason === "noChange")
        return true;
      diverge(prepared.error.message, prepared.error);
      return false;
    }
    const published = editor.publish(prepared.value);
    if (published.isErr()) {
      diverge(published.error.message, published.error);
      return false;
    }
    return true;
  };
  const receive = (item) => {
    if (item.type === "sequenced") {
      const { batch } = item;
      if (batch.revision <= client.headRev)
        return true;
      if (awaiting?.opId === batch.opId)
        awaiting = undefined;
      if (fault === "unrebasedRemote")
        unrebased.set(batch.revision, batch);
      const before = client.headRev;
      presence?.received(batch);
      const received = client.receiveBroadcast(batch);
      if (received.isErr()) {
        diverge(received.error.message, received.error);
        return false;
      }
      const shown = received.value.every((change) => {
        const sequenced = unrebased.get(change.batch.revision);
        return show(change.type === "rebased" && sequenced !== undefined ? { type: "rebased", batch: sequenced } : change);
      });
      if (shown)
        presence?.applied(before, client.headRev);
      return shown;
    }
    const { outcome } = item;
    if (outcome.type === "disconnected")
      return true;
    if (awaiting?.opId === outcome.opId)
      awaiting = undefined;
    if (outcome.type === "ack") {
      client.receiveAck(outcome);
      return true;
    }
    return client.receiveReject(outcome).every(show);
  };
  const answer = async (batch) => {
    const outcome = await transport.submit(batch);
    inbox.push({ type: "answer", outcome });
    drain();
  };
  const send = (batch) => {
    answer(batch);
  };
  const pump = () => {
    if (stopped || !transport.connected || awaiting !== undefined)
      return;
    const next = client.nextSubmission();
    if (next === undefined)
      return;
    awaiting = next;
    send(next);
  };
  const drain = () => {
    if (draining || stopped)
      return;
    draining = true;
    try {
      while (inbox.length > 0 && !session.isComposing) {
        const item = inbox.shift();
        if (item === undefined || !receive(item))
          break;
        reportRefusals();
      }
    } finally {
      draining = false;
    }
    if (stopped)
      return;
    if (!synced && client.headRev >= joinedAt) {
      synced = true;
      onEvent({ type: "synced", rev: client.headRev });
    }
    pump();
    reportPending();
    presence?.publish();
  };
  const renewKind = async (kind) => {
    renewing.add(kind);
    const renewed = await transport.renewIdLease(actor, kind);
    renewing.delete(kind);
    if (stopped)
      return;
    if (renewed.isOk()) {
      session.extendIdLease({ blocks: [renewed.value] });
      return;
    }
    if (renewed.error.reason !== ID_LEASE_REFUSAL_REASONS.NOT_DUE)
      onEvent({ type: "leaseRefused", refusal: renewed.error });
  };
  const renew = () => {
    const lease = session.idLease;
    if (lease === undefined)
      return;
    for (const kind of Object.values(ID_LEASE_KINDS))
      if (!renewing.has(kind) && idLeaseRemaining(lease, kind) < renewBelow)
        renewKind(kind);
  };
  const onCommitted = (committed) => {
    if (stopped || committed.origin === "remote")
      return;
    const enqueued = client.enqueue({
      schema: DOCUMENT_OP_SCHEMA_VERSION,
      opId: committed.opId,
      actor,
      baseRev: client.headRev,
      ops: toWireJson([
        ...committed.ops,
        ...committed.normalization
      ])
    });
    if (enqueued.isErr()) {
      diverge(enqueued.error.message, enqueued.error);
      return;
    }
    renew();
    pump();
    reportPending();
  };
  const subscribe = () => {
    unsubscribe();
    unsubscribe = transport.subscribe(client.headRev, (batch) => {
      inbox.push({ type: "sequenced", batch });
      drain();
    });
  };
  const onConnection = (connected) => {
    if (stopped || !connected)
      return;
    subscribe();
    if (awaiting === undefined) {
      pump();
      return;
    }
    send(fault === "freshOpIdOnResubmit" ? { ...awaiting, opId: `${awaiting.opId}~${resubmissions += 1}` } : awaiting);
  };
  const offCommitted = session.onCommitted(onCommitted);
  const offConnection = transport.onConnection(onConnection);
  const leave = () => {
    if (stopped)
      return;
    stopped = true;
    unsubscribe();
    offCommitted();
    offConnection();
    presence?.leave();
  };
  if (transport.connected)
    subscribe();
  renew();
  drain();
  return Result.ok({
    session,
    get headRev() {
      return client.headRev;
    },
    get pending() {
      return client.pending;
    },
    get stopped() {
      return stopped;
    },
    presence: presence?.api,
    flush: drain,
    leave
  });
};
var followPresence = ({
  channel,
  actor,
  user,
  session,
  editor,
  headRev
}) => {
  const tracker = createPresenceTracker(actor);
  const unapplied = new Map;
  const listeners = new Set;
  const instance = crypto.randomUUID();
  let clock = 0;
  let published;
  let left = false;
  const changed = () => {
    for (const listener of listeners)
      listener();
  };
  const publish = () => {
    if (left)
      return;
    const shown = session.projection.selectionAt(editor.state());
    const selection = shown.isOk() ? { anchor: shown.value.anchor, head: shown.value.head } : null;
    const rev = headRev();
    const key = JSON.stringify([rev, selection]);
    if (key === published)
      return;
    published = key;
    clock += 1;
    channel.publish({ actor, instance, clock, user, rev, selection });
  };
  const shownAt = (selection) => {
    if (selection === undefined)
      return;
    const anchor = session.projection.positionAt(selection.anchor);
    const head = session.projection.positionAt(selection.head);
    return anchor.isOk() && head.isOk() ? { anchor: anchor.value, head: head.value } : undefined;
  };
  const unsubscribe = channel.subscribe((peer, state) => {
    if (!left && tracker.receive(peer, state))
      changed();
  });
  return {
    received(batch) {
      unapplied.set(batch.revision, batch);
    },
    applied(from, to) {
      let moved = false;
      for (let revision = from + 1;revision <= to; revision += 1) {
        const batch = unapplied.get(revision);
        unapplied.delete(revision);
        if (batch !== undefined && tracker.applied(batch))
          moved = true;
      }
      if (moved)
        changed();
    },
    publish,
    leave() {
      if (left)
        return;
      left = true;
      unsubscribe();
      channel.publish(null);
    },
    api: {
      update: publish,
      peers: () => tracker.peers().map(({ actor: peerActor, user: peerUser, selection }) => ({
        actor: peerActor,
        user: peerUser,
        selection,
        shown: shownAt(selection)
      })),
      onChange: (listener) => {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      }
    }
  };
};
export {
  CanonicalCollaborationError,
  connectCanonicalRoom,
  joinCanonicalRoom
};
