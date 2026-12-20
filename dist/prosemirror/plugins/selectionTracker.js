// src/prosemirror/plugins/selectionTracker.ts
import { Plugin } from "prosemirror-state";
import { expectCommentMarkAttrs, expectTrackedChangeMarkAttrs } from "../attrs/index.js";
import { sameListState } from "../listState.js";
import { createPluginKeyOwner } from "../pluginKeyOwner.js";
import { extractSelectionSnapshot } from "../selectionState.js";
var selectionTrackerKey = createPluginKeyOwner("selectionTracker");
function extractSelectionContext(state) {
  const { selection } = state;
  const { empty } = selection;
  const snapshot = extractSelectionSnapshot(state);
  const paragraphFormatting = snapshot.styleId === null ? snapshot.paragraphFormatting : { ...snapshot.paragraphFormatting, styleId: snapshot.styleId };
  const allMarks = state.storedMarks || (empty ? selection.$from.marks() : []);
  const activeCommentIds = [];
  let inInsertion = false;
  let inDeletion = false;
  for (const mark of allMarks) {
    if (mark.type.name === "comment") {
      activeCommentIds.push(expectCommentMarkAttrs(mark).commentId);
    }
    if (mark.type.name === "insertion") {
      expectTrackedChangeMarkAttrs(mark);
      inInsertion = true;
    }
    if (mark.type.name === "deletion") {
      expectTrackedChangeMarkAttrs(mark);
      inDeletion = true;
    }
  }
  return {
    hasSelection: snapshot.hasSelection,
    isMultiParagraph: snapshot.isMultiParagraph,
    textFormatting: snapshot.textFormatting,
    paragraphFormatting,
    startParagraphIndex: snapshot.startParagraphIndex,
    endParagraphIndex: snapshot.endParagraphIndex,
    listState: snapshot.listState,
    activeCommentIds,
    inInsertion,
    inDeletion
  };
}
function createSelectionTrackerPlugin(onSelectionChange) {
  return new Plugin({
    key: selectionTrackerKey.createKey(),
    state: {
      init(_, state) {
        return extractSelectionContext(state);
      },
      apply(tr, prevContext, _, newState) {
        if (!tr.selectionSet && !tr.docChanged) {
          return prevContext;
        }
        const newContext = extractSelectionContext(newState);
        if (onSelectionChange && !contextsEqual(prevContext, newContext)) {
          setTimeout(() => onSelectionChange(newContext), 0);
        }
        return newContext;
      }
    },
    view() {
      return {
        update(view, prevState) {
          if (!onSelectionChange) {
            return;
          }
          if (view.state.selection.eq(prevState.selection) && view.state.doc.eq(prevState.doc)) {
            return;
          }
          const context = selectionTrackerKey.getState(view.state);
          if (context) {
            onSelectionChange(context);
          }
        }
      };
    }
  });
}
function arraysEqual(a, b) {
  if (a === b) {
    return true;
  }
  if (!a || !b || a.length !== b.length) {
    return false;
  }
  for (let i = 0;i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}
function contextsEqual(a, b) {
  return a.hasSelection === b.hasSelection && a.isMultiParagraph === b.isMultiParagraph && a.startParagraphIndex === b.startParagraphIndex && a.endParagraphIndex === b.endParagraphIndex && sameListState(a.listState, b.listState) && a.inInsertion === b.inInsertion && a.inDeletion === b.inDeletion && arraysEqual(a.activeCommentIds, b.activeCommentIds) && JSON.stringify(a.textFormatting) === JSON.stringify(b.textFormatting) && JSON.stringify(a.paragraphFormatting) === JSON.stringify(b.paragraphFormatting);
}
function getSelectionContext(state) {
  return selectionTrackerKey.getState(state) || null;
}
export {
  createSelectionTrackerPlugin,
  extractSelectionContext,
  getSelectionContext,
  selectionTrackerKey
};
