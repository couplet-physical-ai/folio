// src/controller/canonicalSocketTransport.ts
import { createCanonicalRoomClient } from "./canonicalRoomClient.js";
import {
  decodeRoomFrame,
  encodeRoomFrame
} from "./canonicalRoomWire.js";
var createCanonicalSocketTransport = ({
  socket,
  snapshot,
  onError = () => {}
}) => {
  const self = crypto.randomUUID();
  const post = (frame) => {
    if (socket.open)
      socket.send(encodeRoomFrame(frame));
  };
  const client = createCanonicalRoomClient({
    snapshot,
    self,
    post,
    addressed: () => true,
    presenceRefreshMs: 0,
    onInvalid: onError
  });
  const opened = () => {
    post({ type: "discover", from: self });
    client.queryPresence();
  };
  const offOpen = socket.onOpen(opened);
  const offClose = socket.onClose(() => {
    client.unfollow({ forgetTerm: true });
  });
  const offMessage = socket.onMessage((text) => {
    const frame = decodeRoomFrame(text);
    if (frame === undefined) {
      onError("A message from the room's server is malformed.");
      return;
    }
    client.receive(frame);
  });
  if (socket.open)
    opened();
  const { transport } = client;
  return {
    snapshot: transport.snapshot,
    get headRev() {
      return transport.headRev;
    },
    get connected() {
      return transport.connected;
    },
    submit: transport.submit,
    subscribe: transport.subscribe,
    onConnection: transport.onConnection,
    grantIdLease: transport.grantIdLease,
    renewIdLease: transport.renewIdLease,
    presence: transport.presence,
    close: () => {
      try {
        client.withdrawPresence();
      } finally {
        offOpen();
        offClose();
        offMessage();
        client.close();
      }
    }
  };
};
export {
  createCanonicalSocketTransport
};
