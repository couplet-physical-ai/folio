// src/controller/canonicalTabRoom.ts
import { Result, TaggedError } from "better-result";
import { createCanonicalRoomClient } from "./canonicalRoomClient.js";
import {
  leadCanonicalRoom
} from "./canonicalRoomHost.js";
import {
  decodeRoomFrame,
  encodeRoomFrame
} from "./canonicalRoomWire.js";
var browserTabEnvironment = () => ({
  openChannel: (name) => {
    const channel = new BroadcastChannel(name);
    return {
      post: (message) => channel.postMessage(message),
      onMessage: (listener) => {
        const onMessage = (event) => listener(event.data);
        channel.addEventListener("message", onMessage);
        return () => channel.removeEventListener("message", onMessage);
      },
      close: () => channel.close()
    };
  },
  requestLock: async (name, signal, lead) => {
    await navigator.locks.request(name, { signal }, lead);
  }
});
var CanonicalTabRoomErrorBase = TaggedError("CanonicalTabRoomError");

class CanonicalTabRoomError extends CanonicalTabRoomErrorBase {
}
var TAB_ROOM_REASONS = {
  storeUnavailable: "journalUnavailable",
  staleTerm: "journalUnavailable",
  seqConflict: "journalUnavailable",
  restoreFailed: "restoreFailed",
  invalidRequest: "invalidMessage",
  taskFailed: "journalUnavailable",
  socketUnavailable: "invalidMessage"
};
var journalStore = (journal, trackAppend) => ({
  takeOver: async () => {
    const loaded = await journal.load();
    const term = loaded.term + 1;
    await journal.storeTerm(term);
    return { term, records: loaded.records };
  },
  append: async ({ records }) => {
    let finish = () => {};
    trackAppend(new Promise((resolve) => {
      finish = resolve;
    }));
    try {
      await journal.append(records);
    } finally {
      finish();
    }
    return Result.ok(undefined);
  }
});
var DEFAULT_PRESENCE_REFRESH_MS = 1e4;
var openCanonicalTabRoom = ({
  room,
  snapshot,
  document,
  journal,
  idBlockSizes,
  environment = browserTabEnvironment(),
  presenceRefreshMs = DEFAULT_PRESENCE_REFRESH_MS,
  onError = () => {}
}) => {
  const name = `folio-canonical-room:${room}:${snapshot}`;
  const tab = crypto.randomUUID();
  const channel = environment.openChannel(name);
  const abort = new AbortController;
  let closed = false;
  const report = (reason, message, cause) => onError(new CanonicalTabRoomError({
    reason,
    message,
    ...cause === undefined ? {} : { cause }
  }));
  const reportHost = (error) => report(TAB_ROOM_REASONS[error.reason], error.message, error.cause);
  const send = (frame) => {
    if (closed)
      return;
    const data = encodeRoomFrame(frame);
    channel.post(data);
    queueMicrotask(() => receive(data));
  };
  const client = createCanonicalRoomClient({
    snapshot,
    self: tab,
    post: send,
    presenceRefreshMs,
    onInvalid: (message, cause) => report("invalidMessage", message, cause)
  });
  let leader;
  let release = () => {};
  let pendingAppend = Promise.resolve();
  const stepDown = () => {
    leader?.stop();
    leader = undefined;
    const finish = release;
    release = () => {};
    pendingAppend.then(() => {
      finish();
      return;
    }, () => {
      finish();
      return;
    });
  };
  const lead = async () => {
    if (closed)
      return;
    const led = await leadCanonicalRoom({
      document,
      store: journalStore(journal, (write) => {
        pendingAppend = write.catch(() => {
          return;
        });
      }),
      ...idBlockSizes === undefined ? {} : { idBlockSizes },
      send,
      onStop: (error) => {
        reportHost(error);
        const stepped = leader?.term;
        stepDown();
        if (client.term === stepped)
          client.unfollow({ forgetTerm: false });
        if (!closed)
          contend();
      },
      onError: reportHost
    });
    if (led.isErr()) {
      reportHost(led.error);
      return;
    }
    if (closed) {
      led.value.stop();
      return;
    }
    const released = new Promise((resolve) => {
      release = resolve;
    });
    leader = led.value;
    send({ type: "leader", term: leader.term, headRev: leader.headRev });
    await released;
  };
  const receive = (data) => {
    if (closed)
      return;
    if (typeof data !== "string")
      return;
    const frame = decodeRoomFrame(data);
    if (frame === undefined) {
      report("invalidMessage", "A message on the room's channel is malformed.");
      return;
    }
    leader?.receive(frame);
    client.receive(frame);
  };
  const offMessage = channel.onMessage(receive);
  send({ type: "discover", from: tab });
  send({ type: "presenceQuery", from: tab });
  const contend = async () => {
    const held = await Result.tryPromise({
      try: () => environment.requestLock(name, abort.signal, lead),
      catch: (error) => error
    });
    if (held.isErr() && !abort.signal.aborted)
      report("lockUnavailable", "The room's lock could not be requested.", held.error);
  };
  contend();
  const { transport } = client;
  return {
    snapshot,
    get headRev() {
      return transport.headRev;
    },
    get connected() {
      return transport.connected;
    },
    get leading() {
      return leader !== undefined;
    },
    submit: transport.submit,
    subscribe: transport.subscribe,
    onConnection: transport.onConnection,
    grantIdLease: transport.grantIdLease,
    renewIdLease: transport.renewIdLease,
    presence: transport.presence,
    close: () => {
      if (closed)
        return;
      try {
        client.withdrawPresence();
      } finally {
        closed = true;
        abort.abort();
        stepDown();
        offMessage();
        channel.close();
        client.close();
      }
    }
  };
};
export {
  CanonicalTabRoomError,
  browserTabEnvironment,
  openCanonicalTabRoom
};
