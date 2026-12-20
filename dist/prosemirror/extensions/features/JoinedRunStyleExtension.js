// src/prosemirror/extensions/features/JoinedRunStyleExtension.ts
import { Plugin } from "prosemirror-state";
import { createPluginKeyOwner } from "../../pluginKeyOwner.js";
import { createExtension } from "../create.js";
var JOINED_RUNS_RESTYLED_META = "joinedRunsRestyled";
var pastedTableEndKey = createPluginKeyOwner("pastedTableEnd");
var createPastedTableEndPlugin = () => new Plugin({
  key: pastedTableEndKey.createKey(),
  appendTransaction(transactions, oldState, newState) {
    const pasted = transactions.some((transaction) => transaction.docChanged && transaction.getMeta("uiEvent") === "paste");
    if (!pasted) {
      return null;
    }
    const last = newState.doc.lastChild;
    if (last?.type.spec["tableRole"] !== "table" || oldState.doc.lastChild?.type.name !== "paragraph") {
      return null;
    }
    const paragraph = newState.schema.nodes["paragraph"]?.createAndFill();
    return paragraph ? newState.tr.insert(newState.doc.content.size, paragraph) : null;
  }
});
var JoinedRunStyleExtension = createExtension({
  name: "joinedRunStyle",
  defaultOptions: {},
  onSchemaReady() {
    return {
      plugins: [createPastedTableEndPlugin()]
    };
  }
});
export {
  JOINED_RUNS_RESTYLED_META,
  JoinedRunStyleExtension
};
