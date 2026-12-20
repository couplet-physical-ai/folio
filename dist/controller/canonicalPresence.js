// src/controller/canonicalPresence.ts
import * as v from "valibot";
import {
  OP_STORIES
} from "@stll/docx-core/ops";
import { remapSelection } from "../canonical/canonicalRemoteHistory.js";
var COUNT = v.pipe(v.number(), v.safeInteger(), v.minValue(0));
var STORY = v.union([
  v.literal(OP_STORIES.MAIN),
  v.strictObject({
    kind: v.picklist(["header", "footer"]),
    rId: v.string()
  }),
  v.strictObject({
    kind: v.picklist(["footnote", "endnote"]),
    id: COUNT
  })
]);
var POSITION = v.strictObject({
  story: STORY,
  blockId: v.pipe(v.string(), v.minLength(1)),
  offset: COUNT,
  zeroWidthBefore: v.exactOptional(COUNT)
});
var MAX_LABEL = 256;
var PRESENCE = v.strictObject({
  actor: v.pipe(v.string(), v.minLength(1)),
  instance: v.pipe(v.string(), v.minLength(1)),
  clock: COUNT,
  user: v.strictObject({
    name: v.pipe(v.string(), v.maxLength(MAX_LABEL)),
    color: v.pipe(v.string(), v.maxLength(MAX_LABEL))
  }),
  rev: COUNT,
  selection: v.nullable(v.strictObject({ anchor: POSITION, head: POSITION }))
});
var parseCanonicalPresence = (value) => {
  const parsed = v.safeParse(PRESENCE, value);
  return parsed.success ? parsed.output : undefined;
};
var remap = (selection, over) => {
  const moved = remapSelection({ type: "text", ...selection }, over);
  return moved === undefined ? undefined : { anchor: moved.anchor, head: moved.head };
};
var unseenBy = (state, batch) => batch.revision > state.rev && batch.actor !== state.actor;
var RECENT_BATCHES = 256;
var createPresenceTracker = (self) => {
  const byActor = new Map;
  const recent = [];
  let headRev = 0;
  const moveOverRecent = (state) => {
    if (state.selection === null)
      return;
    if (state.rev >= headRev)
      return state.selection;
    const oldest = recent.at(0)?.revision ?? headRev + 1;
    if (oldest > state.rev + 1)
      return;
    let selection = state.selection;
    for (const batch of recent) {
      if (selection === undefined)
        return;
      if (unseenBy(state, batch))
        selection = remap(selection, batch);
    }
    return selection;
  };
  return {
    receive(peer, value) {
      if (value === null || value === undefined) {
        let changed = false;
        for (const [actor, tracked] of byActor)
          if (tracked.peer === peer) {
            byActor.delete(actor);
            changed = true;
          }
        return changed;
      }
      const state = parseCanonicalPresence(value);
      if (state === undefined || state.actor === self)
        return false;
      const known = byActor.get(state.actor);
      if (known !== undefined && known.state.instance === state.instance && known.state.clock >= state.clock)
        return false;
      byActor.set(state.actor, {
        peer,
        state,
        selection: moveOverRecent(state)
      });
      return true;
    },
    applied(batch) {
      headRev = batch.revision;
      recent.push(batch);
      if (recent.length > RECENT_BATCHES)
        recent.shift();
      let changed = false;
      for (const tracked of byActor.values()) {
        if (tracked.selection === undefined || !unseenBy(tracked.state, batch))
          continue;
        tracked.selection = remap(tracked.selection, batch);
        changed = true;
      }
      return changed;
    },
    peers() {
      return [...byActor.values()].map(({ state, selection }) => ({
        actor: state.actor,
        user: state.user,
        selection
      }));
    }
  };
};
export {
  createPresenceTracker,
  parseCanonicalPresence
};
