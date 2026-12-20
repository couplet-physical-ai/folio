// src/controller/canonicalRoomTransport.ts
import {
  createSequencer
} from "@stll/docx-core/ops";
var createCanonicalMemoryRoom = ({
  document,
  snapshot,
  sequencer: sequencerOptions,
  schedule = queueMicrotask
}) => {
  const sequencer = createSequencer(document, sequencerOptions);
  const broadcastListeners = new Set;
  const connect = () => {
    let connected = true;
    let epoch = 0;
    const subscriptions = new Set;
    const connectionListeners = new Set;
    const unanswered = new Set;
    const hop = (run) => {
      const sentOn = epoch;
      schedule(() => {
        if (connected && epoch === sentOn)
          run();
      });
    };
    const fromRoom = (batch) => {
      for (const listener of subscriptions)
        hop(() => listener(batch));
    };
    broadcastListeners.add(fromRoom);
    const setConnected = (next) => {
      if (connected === next)
        return;
      connected = next;
      epoch += 1;
      if (!next) {
        subscriptions.clear();
        for (const answer of unanswered)
          answer();
        unanswered.clear();
      }
      for (const listener of connectionListeners)
        listener(next);
    };
    return {
      snapshot,
      get headRev() {
        return sequencer.headRev;
      },
      get connected() {
        return connected;
      },
      submit: (batch) => {
        if (!connected)
          return Promise.resolve({ type: "disconnected", opId: batch.opId });
        return new Promise((resolve) => {
          const lost = () => resolve({ type: "disconnected", opId: batch.opId });
          unanswered.add(lost);
          hop(() => {
            const before = sequencer.headRev;
            const outcome = sequencer.submit(batch);
            const sequenced = sequencer.broadcasts.at(-1);
            if (sequencer.headRev > before && sequenced !== undefined)
              for (const listener of broadcastListeners)
                listener(sequenced);
            hop(() => {
              unanswered.delete(lost);
              resolve(outcome);
            });
          });
        });
      },
      subscribe: (afterRev, onSequenced) => {
        if (!connected)
          return () => {};
        for (const batch of sequencer.broadcasts.slice(afterRev))
          hop(() => onSequenced(batch));
        subscriptions.add(onSequenced);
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
      grantIdLease: (actor) => Promise.resolve(sequencer.grantIdLease(actor)),
      renewIdLease: (actor, kind) => Promise.resolve(sequencer.renewIdLease(actor, kind)),
      disconnect: () => setConnected(false),
      reconnect: () => setConnected(true)
    };
  };
  return {
    connect,
    get document() {
      return sequencer.document;
    },
    get headRev() {
      return sequencer.headRev;
    },
    get journal() {
      return sequencer.broadcasts;
    },
    get idLeases() {
      return sequencer.idLeases;
    }
  };
};
export {
  createCanonicalMemoryRoom
};
