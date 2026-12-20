// src/controller/canonicalRoomHost.ts
import { Result, TaggedError } from "better-result";
import {
  BATCH_REJECTION_REASONS,
  BatchRejection,
  DOCUMENT_OP_TYPES,
  ID_LEASE_REFUSAL_REASONS,
  IdLeaseRefusal,
  validateDocumentBatch
} from "@stll/docx-core/ops";
import { readXml } from "@stll/docx-core/xml";
import { serializedTrackedChangeAuthor } from "../docx/serializer/trackedChangeAttributes.js";
import { decodeText } from "../utils/textEncoding.js";
import {
  restoreCanonicalRoomAuthority
} from "./canonicalRoomAuthority.js";
import {
  decodeRoomFrame,
  encodeLeaseGrant,
  encodeLeaseRenewal,
  encodeRoomFrame,
  encodeRoomSubmission
} from "./canonicalRoomWire.js";
var CanonicalRoomHostErrorBase = TaggedError("CanonicalRoomHostError");

class CanonicalRoomHostError extends CanonicalRoomHostErrorBase {
}
var hostError = (reason, message, cause) => new CanonicalRoomHostError({
  reason,
  message,
  ...cause === undefined ? {} : { cause }
});
var AUTHOR = "author";
var localName = (name) => name.slice(name.lastIndexOf(":") + 1);
var isBytes = (values) => values.length > 0 && values.every((value) => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 255);
var ENCODING_SIGNATURES = [
  { bytes: [0, 0, 254, 255], encoding: undefined },
  { bytes: [255, 254, 0, 0], encoding: undefined },
  { bytes: [0, 0, 255, 254], encoding: undefined },
  { bytes: [254, 255, 0, 0], encoding: undefined },
  { bytes: [0, 0, 0, 60], encoding: undefined },
  { bytes: [60, 0, 0, 0], encoding: undefined },
  { bytes: [0, 0, 60, 0], encoding: undefined },
  { bytes: [0, 60, 0, 0], encoding: undefined },
  { bytes: [76, 111, 167, 148], encoding: undefined },
  { bytes: [239, 187, 191], encoding: "utf-8" },
  { bytes: [254, 255], encoding: "utf-16be" },
  { bytes: [255, 254], encoding: "utf-16le" },
  { bytes: [0, 60, 0, 63], encoding: "utf-16be" },
  { bytes: [60, 0, 63, 0], encoding: "utf-16le" }
];
var DECLARED_NAMES = {
  "utf-8": ["utf-8"],
  "utf-16le": ["utf-16", "utf-16le"],
  "utf-16be": ["utf-16", "utf-16be"]
};
var DECLARED_ENCODING = /^\uFEFF?<\?xml\s[^?]*?\bencoding\s*=\s*(["'])(.*?)\1/u;
var decodePart = (bytes) => {
  const signature = ENCODING_SIGNATURES.find((candidate) => candidate.bytes.every((byte, index) => bytes[index] === byte));
  const encoding = signature === undefined ? "utf-8" : signature.encoding;
  if (encoding === undefined)
    return;
  const decoded = Result.try(() => decodeText(bytes, { encoding, fatal: true }));
  if (decoded.isErr())
    return;
  const declared = DECLARED_ENCODING.exec(decoded.value)?.[2]?.toLowerCase();
  const names = DECLARED_NAMES[encoding];
  return declared === undefined || names.includes(declared) ? decoded.value : undefined;
};
var listBatchAuthors = (batch) => {
  const authors = new Set;
  let listing = "complete";
  const visitElement = (element) => {
    for (const [name, value] of Object.entries(element.attributes ?? {}))
      if (localName(name) === AUTHOR && value !== undefined)
        authors.add(String(value));
    for (const child of element.elements ?? [])
      visitElement(child);
  };
  const readMarkup = (markup, fragment) => {
    if (!markup.replaceAll("\x00", "").includes(AUTHOR))
      return;
    const read = readXml(fragment ? `<fragment>${markup}</fragment>` : markup, {
      conformance: "well-formed"
    });
    if (read.status === "rejected")
      listing = "opaque";
    else
      visitElement(read.value);
  };
  const visit = (value, key) => {
    if (typeof value === "string") {
      if (key !== undefined && localName(key) === AUTHOR)
        authors.add(value);
      else if (key === "xml" || key?.endsWith("Xml"))
        readMarkup(value, true);
      return;
    }
    if (typeof value !== "object" || value === null)
      return;
    if (Array.isArray(value)) {
      for (const item of value)
        visit(item, key);
      return;
    }
    const fields = new Map(Object.entries(value));
    const mime = fields.get("contentType") ?? fields.get("mimeType");
    const path = fields.get("path");
    const data = fields.get("data");
    if (Array.isArray(data) && (typeof mime === "string" && /[+/]xml(?:;|$)/iu.test(mime) || typeof path === "string" && /\.(?:xml|rels)$/iu.test(path))) {
      const text = isBytes(data) ? decodePart(new Uint8Array(data)) : undefined;
      if (text === undefined)
        listing = "opaque";
      else
        readMarkup(text, false);
    }
    const name = fields.get("name");
    const kept = fields.get("value");
    if (typeof name === "string" && localName(name) === AUTHOR && typeof kept === "string")
      authors.add(kept);
    const opening = fields.get("openingXml");
    const closing = fields.get("closingXml");
    if (typeof opening === "string" && typeof closing === "string") {
      readMarkup(opening + closing, true);
      fields.delete("openingXml");
      fields.delete("closingXml");
    }
    if (key === "revision" || key === "info") {
      const author = fields.get(AUTHOR);
      if (typeof author === "string") {
        authors.add(serializedTrackedChangeAuthor(author));
        fields.delete(AUTHOR);
      }
    }
    fields.delete("data");
    for (const [field, child] of fields)
      visit(child, field);
  };
  for (const op of batch.ops) {
    if (op.type === DOCUMENT_OP_TYPES.SET_PACKAGE_RESOURCES) {
      visit(op.resources, undefined);
      for (const changes of [op.media, op.copiedParts])
        for (const entry of changes?.entries ?? [])
          visit(entry.next, undefined);
      continue;
    }
    for (const [field, value] of Object.entries(op))
      if (field !== "expected")
        visit(value, field);
  }
  return { authors, listing };
};
var leadCanonicalRoom = async ({
  document,
  store,
  idBlockSizes,
  send,
  admit = () => ({ type: "admit" }),
  onStop = () => {},
  onError = () => {}
}) => {
  const taken = await Result.tryPromise({
    try: () => store.takeOver(),
    catch: (error) => error
  });
  if (taken.isErr())
    return Result.err(hostError("storeUnavailable", "The room's store could not be taken over.", taken.error));
  const { term, records } = taken.value;
  const restored = restoreCanonicalRoomAuthority({
    document,
    records,
    ...idBlockSizes === undefined ? {} : { idBlockSizes }
  });
  if (restored.isErr())
    return Result.err(hostError("restoreFailed", restored.error.message, restored.error));
  const authority = restored.value;
  let stored = records.length;
  let storedHeadRev = authority.headRev;
  let serving = true;
  const stepDown = (error) => {
    if (!serving)
      return;
    serving = false;
    onStop(error);
  };
  let work = Promise.resolve();
  const runWhileServing = async (task) => {
    if (!serving)
      return;
    const completed = await Result.tryPromise({
      try: task,
      catch: (error) => error
    });
    if (completed.isErr())
      stepDown(hostError("taskFailed", "A room request could not finish.", completed.error));
  };
  const serially = (task) => {
    work = work.then(() => runWhileServing(task));
  };
  const append = async (added) => {
    if (!serving)
      return false;
    if (added.length === 0)
      return true;
    const appended = await Result.tryPromise({
      try: () => store.append({ term, fromSeq: stored, records: added }),
      catch: (error) => error
    });
    if (!serving)
      return false;
    if (appended.isErr()) {
      stepDown(hostError("storeUnavailable", "The room's store could not be written.", appended.error));
      return false;
    }
    if (appended.value.isErr()) {
      const { reason } = appended.value.error;
      stepDown(hostError(reason, reason === "staleTerm" ? "A later host took the room over." : "The room's store does not hold the records this host counted."));
      return false;
    }
    stored += added.length;
    storedHeadRev = authority.headRev;
    return true;
  };
  const submit = async (from, value) => {
    const batch = validateDocumentBatch(value);
    if (batch.isErr()) {
      onError(hostError("invalidRequest", batch.error.message, batch.error));
      return;
    }
    const admission = admit(from, { type: "submit", batch: batch.value });
    if (!serving)
      return;
    if (admission.type === "refuse") {
      send({
        type: "answer",
        term,
        to: from,
        outcome: encodeRoomSubmission({
          type: "reject",
          opId: batch.value.opId,
          headRev: authority.headRev,
          reason: new BatchRejection({
            reason: BATCH_REJECTION_REASONS.NOT_ADMITTED,
            message: admission.message
          })
        })
      });
      return;
    }
    const { answer, records: added } = authority.submit(batch.value);
    if (!await append(added) || !serving)
      return;
    const batches = added.flatMap((record) => record.type === "sequenced" ? [record.batch] : []);
    if (batches.length > 0)
      send({ type: "sequenced", term, batches });
    if (!serving)
      return;
    send({
      type: "answer",
      term,
      to: from,
      outcome: encodeRoomSubmission(answer)
    });
  };
  const lease = async (frame) => {
    const { from, request, actor, kind } = frame;
    if (actor.length === 0 || request.length === 0) {
      onError(hostError("invalidRequest", "A lease request requires an actor and id."));
      return;
    }
    const admission = admit(from, {
      type: "lease",
      actor,
      ...kind === undefined ? {} : { kind }
    });
    if (!serving)
      return;
    const answered = (() => {
      if (admission.type === "refuse") {
        const refusal = Result.err(new IdLeaseRefusal({
          reason: ID_LEASE_REFUSAL_REASONS.NOT_ADMITTED,
          message: admission.message,
          ...kind === undefined ? {} : { kind }
        }));
        return {
          records: [],
          wire: kind === undefined ? encodeLeaseGrant(refusal) : encodeLeaseRenewal(refusal)
        };
      }
      if (kind === undefined) {
        const granted = authority.grantIdLease(actor);
        return {
          records: granted.records,
          wire: encodeLeaseGrant(granted.answer)
        };
      }
      const renewed = authority.renewIdLease({ actor, kind, request });
      return {
        records: renewed.records,
        wire: encodeLeaseRenewal(renewed.answer)
      };
    })();
    if (!await append(answered.records) || !serving)
      return;
    send({
      type: "leaseAnswer",
      term,
      to: from,
      request,
      answer: answered.wire
    });
  };
  const receive = (frame) => {
    if (!serving)
      return;
    switch (frame.type) {
      case "discover":
        send({ type: "leader", term, headRev: storedHeadRev });
        return;
      case "submit":
        if (frame.term === term)
          serially(() => submit(frame.from, frame.batch));
        return;
      case "catchUp":
        if (frame.term === term)
          serially(() => {
            send({
              type: "sequenced",
              term,
              to: frame.from,
              batches: authority.journal.slice(frame.afterRev)
            });
            return Promise.resolve();
          });
        return;
      case "lease":
        if (frame.term === term)
          serially(() => lease(frame));
        return;
      case "leader":
      case "answer":
      case "sequenced":
      case "leaseAnswer":
      case "presence":
      case "presenceQuery":
        return;
      default: {
        const exhaustive = frame;
        return exhaustive;
      }
    }
  };
  return Result.ok({
    term,
    get headRev() {
      return storedHeadRev;
    },
    get serving() {
      return serving;
    },
    receive,
    stop: () => {
      serving = false;
    }
  });
};
var addressee = (frame) => {
  switch (frame.type) {
    case "answer":
    case "sequenced":
    case "leaseAnswer":
      return frame.to;
    case "discover":
    case "leader":
    case "submit":
    case "catchUp":
    case "lease":
    case "presence":
    case "presenceQuery":
      return;
    default: {
      const exhaustive = frame;
      return exhaustive;
    }
  }
};
var serveCanonicalRoom = async ({
  admit = () => ({ type: "admit" }),
  onStop = () => {},
  onError = () => {},
  ...options
}) => {
  const attached = new Map;
  const closeSocket = (socket) => Result.try(() => socket.close());
  const reportSocket = (message, cause) => onError(hostError("socketUnavailable", message, cause));
  const detach = (connection) => {
    const { name, presence } = connection;
    if (attached.get(name) !== connection)
      return;
    attached.delete(name);
    if (presence === null)
      return;
    sendFrame({ type: "presence", from: name, state: null });
  };
  const sendTo = (connection, frame) => {
    const sent = Result.try(() => connection.socket.send(encodeRoomFrame(frame)));
    if (sent.isOk())
      return;
    detach(connection);
    const closed = closeSocket(connection.socket);
    if (closed.isErr())
      reportSocket("A peer socket could not be closed.", closed.error);
    reportSocket("A peer message could not be sent.", sent.error);
  };
  const sendFrame = (frame) => {
    const to = addressee(frame);
    if (to !== undefined) {
      const connection = attached.get(to);
      if (connection !== undefined)
        sendTo(connection, frame);
      return;
    }
    for (const connection of attached.values())
      sendTo(connection, frame);
  };
  const closeAll = () => {
    const connections = [...attached.values()];
    attached.clear();
    const closed = connections.map(({ socket }) => closeSocket(socket));
    for (const result of closed)
      if (result.isErr())
        reportSocket("A peer socket could not be closed.", result.error);
  };
  const led = await leadCanonicalRoom({
    ...options,
    send: sendFrame,
    admit: (name, request) => {
      const connection = attached.get(name);
      return connection === undefined ? { type: "refuse", message: "The peer left the room." } : admit(connection.peer, request);
    },
    onStop: (error) => {
      try {
        closeAll();
      } finally {
        onStop(error);
      }
    },
    onError
  });
  if (led.isErr())
    return Result.err(led.error);
  const leader = led.value;
  const relayPresence = (name, connection, state) => {
    if (state !== null && admit(connection.peer, { type: "presence", state }).type === "refuse")
      return;
    connection.presence = state;
    for (const [other, peer] of attached)
      if (other !== name)
        sendTo(peer, { type: "presence", from: name, state });
  };
  const attach = (peer, socket) => {
    const name = crypto.randomUUID();
    const connection = { name, peer, socket, presence: null };
    if (!leader.serving) {
      const closed = closeSocket(socket);
      if (closed.isErr())
        reportSocket("A peer socket could not be closed.", closed.error);
      return { receive: () => {}, detach: () => {} };
    }
    attached.set(name, connection);
    sendTo(connection, {
      type: "leader",
      term: leader.term,
      headRev: leader.headRev
    });
    return {
      receive: (text) => {
        if (attached.get(name) !== connection)
          return;
        const frame = decodeRoomFrame(text);
        if (frame === undefined) {
          onError(hostError("invalidRequest", "A peer's message is malformed."));
          return;
        }
        switch (frame.type) {
          case "discover":
            sendTo(connection, {
              type: "leader",
              term: leader.term,
              headRev: leader.headRev
            });
            return;
          case "submit":
          case "catchUp":
          case "lease":
            leader.receive({ ...frame, from: name });
            return;
          case "presence":
            relayPresence(name, connection, frame.state);
            return;
          case "presenceQuery":
            for (const [other, { presence }] of attached)
              if (other !== name && presence !== null)
                sendTo(connection, {
                  type: "presence",
                  from: other,
                  state: presence
                });
            return;
          case "leader":
          case "answer":
          case "sequenced":
          case "leaseAnswer":
            return;
          default: {
            const exhaustive = frame;
            return exhaustive;
          }
        }
      },
      detach: () => detach(connection)
    };
  };
  return Result.ok({
    get term() {
      return leader.term;
    },
    get headRev() {
      return leader.headRev;
    },
    get serving() {
      return leader.serving;
    },
    attach,
    stop: () => {
      leader.stop();
      closeAll();
    }
  });
};
export {
  CanonicalRoomHostError,
  leadCanonicalRoom,
  listBatchAuthors,
  serveCanonicalRoom
};
