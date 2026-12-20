// src/managers/editorShortcuts.ts
import { getTableContext } from "../prosemirror/commands/table.js";
import { executeEditorCommand } from "../prosemirror/executeEditorCommand.js";
import { singletonManager } from "../prosemirror/schema/index.js";
var DEFAULT_KEYBOARD_SHORTCUT_SCOPE = "editor";
function isMacPlatform() {
  if (typeof navigator === "undefined") {
    return false;
  }
  return /Mac|iPod|iPhone|iPad/u.test(navigator.platform);
}
function isFocusInInputLike(target, editorDom) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT") {
    return true;
  }
  if (target.isContentEditable && target !== editorDom) {
    return true;
  }
  return false;
}
var historyShortcutOwner = (hostShortcuts) => hostShortcuts.includes("history") ? "host" : "editor";
function classifyEditorKeydown(e, { isMac, isInputLike, hostShortcuts }) {
  const cmdOrCtrl = isMac ? e.metaKey : e.ctrlKey;
  if (!cmdOrCtrl && !e.shiftKey && !e.altKey && (e.key === "Delete" || e.key === "Backspace") && !isInputLike) {
    return { type: "deleteSelectedTable" };
  }
  if (cmdOrCtrl && !e.shiftKey && !e.altKey) {
    const key = e.key.toLowerCase();
    if (key === "f" || key === "h") {
      return { type: "openFind" };
    }
    if (key === "p" && !e.repeat && !hostShortcuts.includes("print")) {
      return { type: "print" };
    }
  }
  return { type: "none" };
}
function isNode(target) {
  return typeof target === "object" && target !== null && "nodeType" in target;
}
function isKeydownInShortcutScope(event, { scope, roots }) {
  switch (scope) {
    case "document":
      return true;
    case "none":
      return false;
    case "editor": {
      if (!isNode(event.target)) {
        return false;
      }
      return roots.some((root) => root?.contains(event.target) === true);
    }
    default: {
      const exhaustive = scope;
      return exhaustive;
    }
  }
}
function deleteSelectedTable(view) {
  const { state } = view;
  const sel = state.selection;
  const isCellSel = "$anchorCell" in sel && typeof sel.forEachCell === "function";
  if (!isCellSel) {
    return false;
  }
  const context = getTableContext(state);
  if (!(context.isInTable && context.table)) {
    return false;
  }
  let totalCells = 0;
  context.table.descendants((node) => {
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      totalCells += 1;
    }
  });
  let selectedCells = 0;
  sel.forEachCell(() => {
    selectedCells += 1;
  });
  if (totalCells > 0 && selectedCells >= totalCells) {
    executeEditorCommand(view, singletonManager.requireCommand("deleteTable")());
    return true;
  }
  return false;
}
export {
  DEFAULT_KEYBOARD_SHORTCUT_SCOPE,
  classifyEditorKeydown,
  deleteSelectedTable,
  historyShortcutOwner,
  isFocusInInputLike,
  isKeydownInShortcutScope,
  isMacPlatform
};
