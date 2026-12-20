// src/prosemirror/extensions/features/AutoBidiDetectionExtension.ts
import { Plugin } from "prosemirror-state";
import { setProseParagraphMarkupWithPropertySource } from "../../../docx/paragraphPropertySource.js";
import { getTransactionDirtyRange } from "../../../paged-layout/transactionDirtyRange.js";
import { detectBaseDirection } from "../../../utils/baseDirection.js";
import { ignoreTrackedChanges } from "../../paragraphChangeTrackerMeta.js";
import { directionIsAutoManaged } from "../../paragraphDirection.js";
import { createPluginKeyOwner } from "../../pluginKeyOwner.js";
import { afterNativeCompositionFlush } from "../../textInput.js";
import { createExtension } from "../create.js";
var autoBidiDetectionKey = createPluginKeyOwner("autoBidiDetection");
var paragraphDirectionalText = (node) => {
  let text = "";
  node.descendants((child) => {
    const deleted = child.marks.some((mark) => mark.type.name === "deletion");
    if (deleted) {
      return false;
    }
    if (child.isText) {
      text += child.text ?? "";
      return false;
    }
    if (child.isLeaf && child.textContent) {
      text += child.textContent;
      return false;
    }
    return true;
  });
  return text;
};
var evaluateParagraph = (node, pos) => {
  const current = node.attrs["direction"];
  if (!directionIsAutoManaged(current)) {
    return null;
  }
  const wantRtl = detectBaseDirection(paragraphDirectionalText(node)) === "rtl";
  const currentIsAuto = current?.source === "auto";
  if (currentIsAuto === wantRtl) {
    return null;
  }
  const desired = wantRtl ? { source: "auto" } : null;
  return { pos, attrs: { ...node.attrs, direction: desired } };
};
var collectBidiUpdates = (doc) => {
  const updates = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== "paragraph") {
      return;
    }
    const update = evaluateParagraph(node, pos);
    if (update) {
      updates.push(update);
    }
    return false;
  });
  return updates;
};
var collectBidiUpdatesInRange = (doc, range) => {
  const from = Math.max(0, Math.min(range.from, doc.content.size));
  const to = Math.max(from, Math.min(range.to, doc.content.size));
  const seen = new Set;
  const updates = [];
  doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name === "paragraph" && !seen.has(pos)) {
      seen.add(pos);
      const update = evaluateParagraph(node, pos);
      if (update) {
        updates.push(update);
      }
    }
  });
  return updates;
};
var applyBidiUpdates = (state, updates) => {
  const tr = state.tr;
  for (const update of updates) {
    setProseParagraphMarkupWithPropertySource({
      attrs: update.attrs,
      ownership: "preserve",
      pos: update.pos,
      transaction: tr
    });
  }
  ignoreTrackedChanges(tr);
  tr.setMeta(autoBidiDetectionKey, "applied");
  tr.setMeta("addToHistory", false);
  return tr;
};
var ensureBaseDirectionInState = (state) => {
  if (!autoBidiDetectionKey.get(state)) {
    return state;
  }
  const updates = collectBidiUpdates(state.doc);
  if (updates.length === 0) {
    return state;
  }
  return state.apply(applyBidiUpdates(state, updates));
};
var createAutoBidiDetectionPlugin = () => {
  const composing = new Set;
  let deferred = false;
  const finish = (view) => {
    composing.delete(view);
    if (!deferred || composing.size > 0 || view.isDestroyed)
      return;
    deferred = false;
    const updates = collectBidiUpdates(view.state.doc);
    if (updates.length > 0) {
      view.dispatch(applyBidiUpdates(view.state, updates));
    }
  };
  return new Plugin({
    key: autoBidiDetectionKey.createKey(),
    view: (view) => ({
      destroy: () => {
        composing.delete(view);
      }
    }),
    props: {
      handleDOMEvents: {
        compositionstart(view) {
          composing.add(view);
          return false;
        },
        compositionend(view) {
          afterNativeCompositionFlush(() => {
            finish(view);
          });
          return false;
        },
        blur(view) {
          finish(view);
          return false;
        }
      }
    },
    appendTransaction(transactions, _oldState, newState) {
      if (!transactions.some((t) => t.docChanged)) {
        return null;
      }
      if (composing.size > 0) {
        deferred = true;
        return null;
      }
      const [first, ...rest] = transactions;
      const range = first && rest.length === 0 ? getTransactionDirtyRange(first) : null;
      const updates = range ? collectBidiUpdatesInRange(newState.doc, range) : collectBidiUpdates(newState.doc);
      if (updates.length === 0) {
        return null;
      }
      return applyBidiUpdates(newState, updates);
    }
  });
};
var AutoBidiDetectionExtension = createExtension({
  name: "autoBidiDetection",
  defaultOptions: {},
  onSchemaReady() {
    return {
      plugins: [createAutoBidiDetectionPlugin()]
    };
  }
});
export {
  AutoBidiDetectionExtension,
  autoBidiDetectionKey,
  ensureBaseDirectionInState
};
