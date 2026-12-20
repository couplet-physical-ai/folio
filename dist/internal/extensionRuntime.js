// src/internal/extensionRuntime.ts
import { keymap } from "prosemirror-keymap";
import { createNativeNavigationPlugin } from "../prosemirror/nativeSelection.js";
import {
  areTransactionInvariantsEnabled,
  createTransactionInvariantPlugin
} from "../prosemirror/plugins/transactionInvariants.js";
import { createTextInputPlugin } from "../prosemirror/textInput.js";
var createExtensionRuntime = (extensions, schema) => {
  const ctx = { schema };
  const allKeyboardShortcuts = [];
  const allPlugins = [];
  const allCommands = {};
  for (const ext of extensions) {
    const runtime = ext.onSchemaReady(ctx);
    if (runtime.commands) {
      Object.assign(allCommands, runtime.commands);
    }
    if (runtime.keyboardShortcuts) {
      allKeyboardShortcuts.push(runtime.keyboardShortcuts);
    }
    if (runtime.plugins) {
      allPlugins.push(...runtime.plugins);
    }
  }
  const plugins = [
    createTextInputPlugin(),
    createNativeNavigationPlugin(),
    ...allPlugins,
    ...allKeyboardShortcuts.map((shortcuts) => keymap(shortcuts)),
    ...areTransactionInvariantsEnabled() ? [createTransactionInvariantPlugin()] : []
  ];
  return { plugins, commandRegistry: allCommands };
};
export {
  createExtensionRuntime
};
