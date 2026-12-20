// src/controller/autocompleteSuggestion.ts
import { isHistoryTransaction } from "prosemirror-history";
import { ReplaceStep } from "prosemirror-transform";
import {
  DOCUMENT_OP_SCHEMA_VERSION,
  sameStory,
  transformPosition
} from "@stll/docx-core/ops";
import { canonicalTypingOf } from "../internal/canonicalTyping.js";
import { Subscribable } from "../managers/Subscribable.js";
import { legacyTextAddressAt } from "./legacyTextAddress.js";
var IDLE_AUTOCOMPLETE = Object.freeze({
  status: "idle"
});
var classifyAutocompleteEdit = (batch) => {
  if (batch.origin === "remote")
    return { type: "moved", ops: batch.ops };
  if (batch.origin !== "input")
    return { type: "other" };
  const typing = canonicalTypingOf(batch)?.typing;
  return typing === undefined ? { type: "other" } : { type: "typed", ...typing };
};
var legacyAutocompleteEdit = (transaction) => {
  if (isHistoryTransaction(transaction) || transaction.getMeta("uiEvent") !== undefined || transaction.getMeta("paste") === true)
    return { type: "other" };
  const [step, ...rest] = transaction.steps;
  if (!(step instanceof ReplaceStep) || rest.length > 0 || step.from !== step.to || step.slice.openStart !== 0 || step.slice.openEnd !== 0)
    return { type: "other" };
  let text = "";
  let plain = true;
  step.slice.content.forEach((node) => {
    if (node.isText)
      text += node.text ?? "";
    else
      plain = false;
  });
  const at = legacyTextAddressAt(transaction.before, step.from);
  const after = legacyTextAddressAt(transaction.doc, step.from + text.length);
  return plain && at !== null && after !== null ? { type: "typed", at, after, text } : { type: "other" };
};
var nextAutocompleteWord = (text) => {
  const match = /^\s*\S+\s?/u.exec(text);
  return match === null ? text : match[0];
};

class AutocompleteStore extends Subscribable {
  update = (next) => {
    if (next !== this.getSnapshot())
      this.setSnapshot(next);
  };
}
var createAutocompleteSuggestion = () => {
  const store = new AutocompleteStore(IDLE_AUTOCOMPLETE);
  const set = store.update;
  const active = (requestId) => {
    const current = store.getSnapshot();
    return current.status !== "idle" && current.requestId === requestId ? current : null;
  };
  return {
    get: store.getSnapshot,
    start: (anchor, requestId) => set({ status: "streaming", requestId, anchor, text: "" }),
    append: (requestId, delta) => {
      const current = active(requestId);
      if (current === null)
        return false;
      if (delta.length > 0)
        set({
          status: "streaming",
          requestId: current.requestId,
          anchor: current.anchor,
          text: current.text + delta
        });
      return true;
    },
    finish: (requestId) => {
      const current = active(requestId);
      if (current === null)
        return false;
      set(current.text.length === 0 ? IDLE_AUTOCOMPLETE : {
        status: "shown",
        requestId: current.requestId,
        anchor: current.anchor,
        text: current.text
      });
      return true;
    },
    clear: () => set(IDLE_AUTOCOMPLETE),
    noteEdit: (edit) => {
      const current = store.getSnapshot();
      if (current.status === "idle")
        return;
      switch (edit.type) {
        case "typed": {
          const atAnchor = sameStory(edit.at.story, current.anchor.story) && edit.at.blockId === current.anchor.blockId && edit.at.offset === current.anchor.offset && (edit.at.zeroWidthBefore ?? 0) === (current.anchor.zeroWidthBefore ?? 0);
          if (!atAnchor || edit.text.length === 0 || !current.text.startsWith(edit.text)) {
            set(IDLE_AUTOCOMPLETE);
            return;
          }
          const rest = current.text.slice(edit.text.length);
          set(rest.length === 0 && current.status === "shown" ? IDLE_AUTOCOMPLETE : {
            ...current,
            anchor: edit.after,
            text: rest
          });
          return;
        }
        case "moved": {
          const anchor = transformPosition(current.anchor, [
            {
              schema: DOCUMENT_OP_SCHEMA_VERSION,
              opId: "autocomplete-anchor",
              actor: "peer",
              baseRev: 0,
              revision: 1,
              ops: edit.ops
            }
          ], "before");
          set(anchor === undefined ? IDLE_AUTOCOMPLETE : { ...current, anchor });
          return;
        }
        case "other":
          set(IDLE_AUTOCOMPLETE);
          return;
        default: {
          const unreachable = edit;
          return unreachable;
        }
      }
    },
    subscribe: (listener) => store.subscribe(() => listener(store.getSnapshot()))
  };
};
var AUTOCOMPLETE_DEAD_ZONE_NODES = new Set([
  "heading",
  "title",
  "code",
  "code_block",
  "codeBlock",
  "horizontal_rule",
  "horizontalRule",
  "math_block",
  "math_inline",
  "inline_math",
  "inlineMath",
  "equation",
  "citation",
  "citationPreview",
  "pendingCitation",
  "image",
  "imageBlock"
]);
var WORD_CONTINUATION_CHAR = /[\p{L}\p{N}\p{M}_'-]/u;
var canTriggerAutocomplete = (state) => {
  const sel = state.selection;
  if (!sel.empty) {
    return { ok: false, reason: "selection-non-empty" };
  }
  if (state.doc.content.size === 0) {
    return { ok: false, reason: "empty-doc" };
  }
  const $cursor = sel.$from;
  for (let depth = $cursor.depth;depth >= 0; depth--) {
    const nodeName = $cursor.node(depth).type.name;
    if (AUTOCOMPLETE_DEAD_ZONE_NODES.has(nodeName)) {
      return { ok: false, reason: "deadzone", detail: nodeName };
    }
  }
  const parentOffset = $cursor.parentOffset;
  if (parentOffset > 0) {
    const before = $cursor.parent.textBetween(Math.max(0, parentOffset - 2), parentOffset, `
`, `
`);
    const character = [...before].at(-1);
    if (character !== undefined && WORD_CONTINUATION_CHAR.test(character)) {
      return { ok: false, reason: "midword", detail: character };
    }
  }
  return { ok: true };
};
export {
  IDLE_AUTOCOMPLETE,
  canTriggerAutocomplete,
  classifyAutocompleteEdit,
  createAutocompleteSuggestion,
  legacyAutocompleteEdit,
  nextAutocompleteWord
};
