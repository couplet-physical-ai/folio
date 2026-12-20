// src/controller/canonicalStoryEditor.ts
import { TextSelection } from "prosemirror-state";
import { CanonicalSessionError } from "../canonical/canonicalSession.js";
import { retainMarkupViewSource } from "../prosemirror/conversion/markupViewSource.js";
import {
  adoptNativeSelection,
  isCompositionKeyDown
} from "../prosemirror/nativeSelection.js";
import {
  CANONICAL_CONDITION
} from "../types/canonicalCapabilities.js";
import {
  createCanonicalInputBoundary,
  unclassifiedMutationMessage
} from "./canonicalInput.js";
var refreshCanonicalStoryView = ({
  view,
  story,
  api
}) => {
  const projected = api?.getCanonicalStoryProjection(story);
  if (!api || !projected)
    return;
  const held = api.getCanonicalStorySelection(story);
  if (view.state.doc.eq(projected)) {
    const { anchor, head } = view.state.selection;
    if (!held || held.anchor === anchor && held.head === head)
      return;
    const moved = view.state.tr.setSelection(TextSelection.create(view.state.doc, held.anchor, held.head));
    moved.setMeta("addToHistory", false);
    view.updateState(view.state.apply(moved));
    return;
  }
  const transaction = view.state.tr.replaceWith(0, view.state.doc.content.size, projected.content);
  transaction.setSelection(held ? TextSelection.create(transaction.doc, held.anchor, held.head) : TextSelection.near(transaction.doc.resolve(Math.min(view.state.selection.anchor, projected.content.size))));
  transaction.setMeta("addToHistory", false);
  view.updateState(view.state.apply(transaction));
};
var createCanonicalStoryEditor = ({
  story,
  getView,
  getApi,
  onRefusal,
  onSelectionChange
}) => {
  const refuse = (reason, ground) => {
    const message = reason;
    if (onRefusal)
      onRefusal(message, ground);
    else
      throw new CanonicalSessionError({ ground, message, reason: "refused" });
  };
  const history = (direction) => {
    const view = getView();
    const accepted = getApi()?.applyCanonicalStoryHistory({
      view,
      story,
      direction,
      shortcut: true
    }) ?? false;
    if (accepted && !view.isDestroyed)
      onSelectionChange();
    return accepted;
  };
  const syncNativeSelection = (view) => {
    if (!boundary.isComposing)
      adoptNativeSelection(view);
  };
  const boundary = createCanonicalInputBoundary({
    breakUndoGroup: () => {
      getApi()?.updateCanonicalInputLifecycle("breakUndoGroup");
    },
    beginComposition: () => getApi()?.updateCanonicalInputLifecycle("beginComposition") ?? false,
    endComposition: () => {
      getApi()?.updateCanonicalInputLifecycle("endComposition");
    },
    replace: (intent) => {
      const view = getView();
      if (getApi()?.replaceCanonicalStoryText({ view, story, intent }) && !view.isDestroyed)
        onSelectionChange();
    },
    structure: (type) => {
      const view = getView();
      if (getApi()?.applyCanonicalStoryStructure({ view, story, type }) && !view.isDestroyed)
        onSelectionChange();
    },
    cut: (view, event) => {
      const api = getApi();
      if (!api) {
        event.preventDefault();
        refuse("The document is not ready for a cut.", {
          condition: CANONICAL_CONDITION.notReady
        });
        return true;
      }
      const handled = api.cutCanonicalStory({ view, story, event });
      if (!view.isDestroyed)
        onSelectionChange();
      return handled;
    },
    undo: () => history("undo"),
    redo: () => history("redo"),
    refuse
  });
  return {
    dispatch: (transaction) => {
      const view = getView();
      getApi()?.noteCanonicalStoryView({ story, view });
      if (transaction.docChanged) {
        if (boundary.acceptComposition(view, transaction))
          return;
        if (!boundary.commitNativeProposal(view, transaction))
          boundary.refuseNativeMutation(view, transaction);
        view.updateState(view.state);
        return;
      }
      if (transaction.selectionSet && !boundary.isComposing)
        getApi()?.updateCanonicalInputLifecycle("breakUndoGroup");
      const applied = view.state.applyTransaction(transaction);
      if (!applied.state.doc.eq(view.state.doc)) {
        refuse(unclassifiedMutationMessage(applied.transactions, "A plugin attempted an unclassified canonical story mutation."), { condition: CANONICAL_CONDITION.hostTransaction });
        view.updateState(view.state);
        return;
      }
      retainMarkupViewSource(view.state, applied.state);
      view.updateState(applied.state);
      if (applied.transactions.some((step) => step.selectionSet)) {
        getApi()?.noteCanonicalStoryView({ story, view });
        onSelectionChange();
      }
    },
    props: {
      handleKeyDown: (view, event) => boundary.handleKeyDown(view, event),
      handleTextInput: (view, from, to, text) => boundary.handleTextInput(view, from, to, text),
      handleKeyPress: (view, event) => boundary.handleKeyPress(view, event),
      handlePaste: (view, event, slice) => {
        const api = getApi();
        if (!api) {
          refuse("The document is not ready for a paste.", {
            condition: CANONICAL_CONDITION.notReady
          });
          return true;
        }
        const handled = api.pasteCanonicalStory({ view, story, event, slice });
        if (!view.isDestroyed)
          onSelectionChange();
        return handled;
      },
      handleDOMEvents: {
        keydown: (view, event) => {
          if (!isCompositionKeyDown(event))
            syncNativeSelection(view);
          return boundary.handleDOMEvents.keydown(view, event);
        },
        keyup: (view, event) => {
          if (/^(?:Arrow|Home$|End$|Page)/u.test(event.key))
            syncNativeSelection(view);
          return false;
        },
        mouseup: (view) => {
          syncNativeSelection(view);
          return false;
        },
        beforeinput: (view, event) => {
          if (!event.isComposing)
            syncNativeSelection(view);
          return boundary.handleDOMEvents.beforeinput(view, event);
        },
        mousedown: (view) => boundary.handleDOMEvents.mousedown(view),
        compositionstart: (view) => boundary.handleDOMEvents.compositionstart(view),
        compositionend: (view, event) => boundary.handleDOMEvents.compositionend(view, event),
        input: (view) => boundary.handleDOMEvents.input(view),
        blur: (view) => boundary.handleDOMEvents.blur(view),
        paste: (view, event) => boundary.handleDOMEvents.paste(view, event),
        cut: (view, event) => boundary.handleDOMEvents.cut(view, event),
        drop: (view, event) => boundary.handleDOMEvents.drop(view, event)
      }
    }
  };
};
export {
  createCanonicalStoryEditor,
  refreshCanonicalStoryView
};
