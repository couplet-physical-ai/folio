// src/controller/canonicalRoomClient.ts
import {
  validateDocumentBatch,
  validateSequencedBatch
} from "@stll/docx-core/ops";
import {
  parseCanonicalPresence
} from "./canonicalPresence.js";
import {
  decodeLeaseGrant,
  decodeLeaseRenewal,
  decodeRoomSubmission,
  UNAVAILABLE_LEASE_ANSWER
} from "./canonicalRoomWire.js";
var PRESENCE_TIMEOUTS = 3;
var createCanonicalRoomClient = ({
  snapshot,
  self,
  post,
  addressed = (to) => to === self,
  presenceRefreshMs,
  onInvalid
}) => {
  let closed = false;
  let term = 0;
  let headRev = 0;
  const answers = new Map;
  const subscriptions = new Set;
  const connectionListeners = new Set;
  const leaseRequests = new Map;
  let following = false;
  let transition = 0;
  const connected = () => !closed && following;
  const notifyConnection = (next) => {
    const current = transition;
    for (const listener of [...connectionListeners]) {
      if (current !== transition)
        return;
      listener(next);
    }
  };
  const loseConnection = () => {
    following = false;
    transition++;
    const lost = [...answers];
    answers.clear();
    subscriptions.clear();
    for (const [opId, resolve] of lost)
      resolve({ type: "disconnected", opId });
    notifyConnection(false);
  };
  const followLeader = (next, announcedHead) => {
    if (next <= term)
      return;
    if (following) {
      const disconnected = transition + 1;
      loseConnection();
      if (closed || transition !== disconnected)
        return;
    }
    term = next;
    following = true;
    headRev = Math.max(headRev, announcedHead);
    const current = ++transition;
    const waiting = [...leaseRequests];
    notifyConnection(true);
    for (const [id, request] of waiting) {
      if (transition !== current)
        return;
      if (leaseRequests.has(id))
        post(request.frame(next));
    }
  };
  const deliver = (batches) => {
    for (const value of batches) {
      const batch = validateSequencedBatch(value);
      if (batch.isErr()) {
        onInvalid(batch.error.message, batch.error);
        continue;
      }
      headRev = Math.max(headRev, batch.value.revision);
      for (const listener of [...subscriptions])
        listener(batch.value);
    }
  };
  const settleAnswer = (value) => {
    const outcome = decodeRoomSubmission(value);
    if (outcome === undefined) {
      onInvalid("A submission's answer is malformed.");
      return;
    }
    if (outcome.type === "ack")
      headRev = Math.max(headRev, outcome.rev);
    const resolve = answers.get(outcome.opId);
    if (resolve === undefined)
      return;
    answers.delete(outcome.opId);
    resolve(outcome);
  };
  const requestLease = (actor, kind, decode) => new Promise((resolve) => {
    const request = crypto.randomUUID();
    const pending = {
      frame: (current) => ({
        type: "lease",
        term: current,
        from: self,
        request,
        actor,
        ...kind === undefined ? {} : { kind }
      }),
      settle: (answer) => {
        const decoded = decode(answer);
        if (decoded === undefined)
          return false;
        leaseRequests.delete(request);
        resolve(decoded);
        return true;
      }
    };
    if (closed) {
      pending.settle(UNAVAILABLE_LEASE_ANSWER);
      return;
    }
    leaseRequests.set(request, pending);
    if (connected())
      post(pending.frame(term));
  });
  const presenceStates = new Map;
  const presenceListeners = new Set;
  let ownPresence = null;
  const notifyPresence = (peer, state) => {
    for (const listener of [...presenceListeners])
      listener(peer, state);
  };
  const olderThanHeld = (held, arriving) => {
    const before = parseCanonicalPresence(held);
    const after = parseCanonicalPresence(arriving);
    return before !== undefined && after !== undefined && before.actor === after.actor && before.instance === after.instance && after.clock <= before.clock;
  };
  const postPresence = () => {
    if (ownPresence !== null)
      post({ type: "presence", from: self, state: ownPresence });
  };
  const receive = (frame) => {
    if (closed)
      return;
    switch (frame.type) {
      case "leader":
        followLeader(frame.term, frame.headRev);
        return;
      case "sequenced":
        if (!following || frame.term !== term)
          return;
        if (frame.to !== undefined && !addressed(frame.to))
          return;
        deliver(frame.batches);
        return;
      case "answer":
        if (following && frame.term === term && addressed(frame.to))
          settleAnswer(frame.outcome);
        return;
      case "leaseAnswer": {
        if (!following || frame.term !== term || !addressed(frame.to))
          return;
        const request = leaseRequests.get(frame.request);
        if (request !== undefined && !request.settle(frame.answer))
          onInvalid("A lease answer is malformed.");
        return;
      }
      case "presence": {
        if (frame.from === self)
          return;
        const held = presenceStates.get(frame.from);
        if (frame.state === null)
          presenceStates.delete(frame.from);
        else if (held !== undefined && olderThanHeld(held.state, frame.state)) {
          held.heard = Date.now();
          return;
        } else
          presenceStates.set(frame.from, {
            state: frame.state,
            heard: Date.now()
          });
        notifyPresence(frame.from, frame.state);
        return;
      }
      case "presenceQuery":
        if (frame.from !== self)
          postPresence();
        return;
      case "discover":
      case "submit":
      case "catchUp":
      case "lease":
        return;
      default: {
        const exhaustive = frame;
        return exhaustive;
      }
    }
  };
  const refresh = presenceRefreshMs > 0 ? setInterval(() => {
    postPresence();
    const silentSince = Date.now() - presenceRefreshMs * PRESENCE_TIMEOUTS;
    for (const [peer, { heard }] of presenceStates)
      if (heard < silentSince) {
        presenceStates.delete(peer);
        notifyPresence(peer, null);
      }
  }, presenceRefreshMs) : undefined;
  const transport = {
    snapshot,
    get headRev() {
      return headRev;
    },
    get connected() {
      return connected();
    },
    submit: (batch) => {
      if (!connected())
        return Promise.resolve({ type: "disconnected", opId: batch.opId });
      const valid = validateDocumentBatch(batch);
      if (valid.isErr())
        return Promise.resolve({
          type: "reject",
          opId: batch.opId,
          reason: valid.error,
          headRev
        });
      return new Promise((resolve) => {
        answers.get(batch.opId)?.({ type: "disconnected", opId: batch.opId });
        answers.set(batch.opId, resolve);
        post({ type: "submit", term, from: self, batch: valid.value });
      });
    },
    subscribe: (afterRev, onSequenced) => {
      if (!connected())
        return () => {};
      const subscription = (batch) => onSequenced(batch);
      subscriptions.add(subscription);
      post({ type: "catchUp", term, from: self, afterRev });
      return () => {
        subscriptions.delete(subscription);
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
    presence: {
      publish: (state) => {
        ownPresence = state;
        post({ type: "presence", from: self, state });
      },
      subscribe: (listener) => {
        presenceListeners.add(listener);
        queueMicrotask(() => {
          if (!presenceListeners.has(listener))
            return;
          for (const [peer, { state }] of presenceStates)
            listener(peer, state);
        });
        return () => {
          presenceListeners.delete(listener);
        };
      }
    }
  };
  return {
    transport,
    get term() {
      return term;
    },
    receive,
    unfollow: ({ forgetTerm }) => {
      const departed = forgetTerm ? [...presenceStates.keys()] : [];
      transition++;
      if (forgetTerm) {
        term = 0;
        presenceStates.clear();
      }
      if (following)
        loseConnection();
      for (const peer of departed)
        if (!presenceStates.has(peer))
          notifyPresence(peer, null);
    },
    queryPresence: () => {
      postPresence();
      post({ type: "presenceQuery", from: self });
    },
    withdrawPresence: () => {
      if (ownPresence === null)
        return;
      ownPresence = null;
      post({ type: "presence", from: self, state: null });
    },
    close: () => {
      if (closed)
        return;
      const wasConnected = connected();
      closed = true;
      transition++;
      if (refresh !== undefined)
        clearInterval(refresh);
      const waiting = [...leaseRequests.values()];
      leaseRequests.clear();
      for (const request of waiting)
        request.settle(UNAVAILABLE_LEASE_ANSWER);
      if (wasConnected)
        loseConnection();
    }
  };
};
export {
  createCanonicalRoomClient
};
