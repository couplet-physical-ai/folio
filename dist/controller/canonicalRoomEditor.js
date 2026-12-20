// src/controller/canonicalRoomEditor.ts
import { EditorState } from "prosemirror-state";
import { readModel } from "../types/documentModel.js";
import {
  joinCanonicalRoom
} from "./canonicalCollaboration.js";
var isCanonicalRoomCollaboration = (collaboration) => "connect" in collaboration;
var remoteSelectionColor = (color) => typeof color === "string" && /^#[0-9A-Fa-f]{6}$/u.test(color) ? color : "var(--doc-image-selection)";
var openCanonicalRoomEditor = ({
  collaboration,
  session,
  getState,
  publish,
  onEditableChange,
  onRemoteSelections
}) => {
  const { snapshot, actor, user, onEvent } = collaboration;
  let status = "joining";
  let left = false;
  let joined;
  let offPresence = () => {};
  const connection = collaboration.connect({
    document: readModel(session.document),
    snapshot
  });
  const setStatus = (next) => {
    if (status === next)
      return;
    status = next;
    onEditableChange();
  };
  const report = (event) => {
    if (left)
      return;
    if (event.type === "stopped")
      setStatus("stopped");
    onEvent?.(event);
  };
  const remoteSelections = () => joined?.presence?.peers().flatMap((peer) => peer.shown === undefined ? [] : [
    {
      peer: peer.actor,
      name: peer.user.name,
      color: remoteSelectionColor(peer.user.color),
      anchor: peer.shown.anchor,
      head: peer.shown.head
    }
  ]) ?? [];
  const showRemoteSelections = () => {
    if (!left)
      onRemoteSelections(remoteSelections());
  };
  const join = async () => {
    const result = await joinCanonicalRoom({
      transport: connection,
      actor,
      snapshot,
      ...user === undefined ? {} : { presence: { user } },
      onEvent: report,
      open: (idLease) => session.adoptIdLease(idLease).map(() => ({
        session,
        editor: {
          state: () => getState() ?? EditorState.create({ doc: session.projection.doc }),
          publish
        }
      }))
    });
    if (left) {
      if (result.isOk())
        result.value.leave();
      return;
    }
    if (result.isErr()) {
      report({ type: "stopped", error: result.error });
      return;
    }
    joined = result.value;
    offPresence = joined.presence?.onChange(showRemoteSelections) ?? offPresence;
    if (!joined.stopped)
      setStatus("joined");
    joined.presence?.update();
    showRemoteSelections();
  };
  join();
  return {
    get editable() {
      return status === "joined" && !left;
    },
    selectionChanged: () => {
      if (!left)
        joined?.presence?.update();
    },
    documentChanged: showRemoteSelections,
    flush: () => {
      if (!left)
        joined?.flush();
    },
    leave: () => {
      if (left)
        return;
      left = true;
      offPresence();
      joined?.leave();
      connection.close();
      onRemoteSelections([]);
    }
  };
};
export {
  isCanonicalRoomCollaboration,
  openCanonicalRoomEditor,
  remoteSelectionColor
};
