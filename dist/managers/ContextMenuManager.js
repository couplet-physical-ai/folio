// src/managers/ContextMenuManager.ts
import { isInTable } from "../prosemirror/commands/table.js";
import {
  listNumberingMenuState,
  NO_LIST_NUMBERING_MENU
} from "../prosemirror/listNumbering.js";
import { selectionBounds } from "../prosemirror/selectionBounds.js";
import { Subscribable } from "./Subscribable.js";
var CLOSED_STATE = {
  isOpen: false,
  position: { x: 0, y: 0 },
  hasSelection: false,
  selectionRange: { from: 0, to: 0 },
  cursorInTable: false,
  trackedChange: null,
  listNumbering: NO_LIST_NUMBERING_MENU
};

class ContextMenuManager extends Subscribable {
  constructor() {
    super(CLOSED_STATE);
  }
  openMenu(anchor, { state, hasSelectionOverride, trackedChange }) {
    const selection = state ? selectionBounds(state.selection) : { from: 0, to: 0 };
    const hasSelection = hasSelectionOverride ?? selection.from !== selection.to;
    const cursorInTable = state ? isInTable(state) : false;
    this.setSnapshot({
      isOpen: true,
      position: anchor,
      hasSelection,
      selectionRange: { from: selection.from, to: selection.to },
      cursorInTable,
      trackedChange,
      listNumbering: state ? listNumberingMenuState(state) : NO_LIST_NUMBERING_MENU
    });
  }
  closeMenu() {
    this.setSnapshot(CLOSED_STATE);
  }
}
export {
  ContextMenuManager
};
