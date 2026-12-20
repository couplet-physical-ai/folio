// src/controller/canonicalInput.ts
import { Selection, TextSelection } from "prosemirror-state";
import { CellSelection } from "prosemirror-tables";
import { ReplaceStep } from "prosemirror-transform";
import {
  deletionRange,
  isCanonicalJoinBoundary,
  measuredDeletionRange
} from "../canonical/canonicalSession.js";
import { textCaretOf } from "../prosemirror/nativeSelection.js";
import { tabKeyAction } from "../prosemirror/paragraphIndentStep.js";
import {
  getEditorInputTargetRange,
  handleEditorBeforeInput
} from "../prosemirror/textInput.js";
import {
  CANONICAL_CONDITION
} from "../types/canonicalCapabilities.js";
import { createCanonicalComposition } from "./canonicalComposition.js";
var INVALID_REQUEST = {
  condition: CANONICAL_CONDITION.invalidRequest
};
var COMPOSING = {
  condition: CANONICAL_CONDITION.composing
};
var NO_HANDLER = INVALID_REQUEST;
var WORD_AND_LINE_DELETIONS = new Set([
  "deleteWordBackward",
  "deleteWordForward",
  "deleteSoftLineBackward",
  "deleteSoftLineForward",
  "deleteHardLineBackward",
  "deleteHardLineForward",
  "deleteEntireSoftLine"
]);
var browserTargetRange = (view, event) => {
  const [target] = event.getTargetRanges();
  if (target === undefined)
    return;
  try {
    const start = view.posAtDOM(target.startContainer, target.startOffset);
    const end = view.posAtDOM(target.endContainer, target.endOffset);
    return { from: Math.min(start, end), to: Math.max(start, end) };
  } catch {
    return;
  }
};
var NATIVE_META_KEYS = new Set([
  "addToHistory",
  "appendedTransaction",
  "composition",
  "paste",
  "pointer",
  "uiEvent"
]);
var transactionMetaKeys = (transaction) => {
  const meta = Reflect.get(transaction, "meta");
  return typeof meta === "object" && meta !== null ? Object.keys(meta).filter((key) => !NATIVE_META_KEYS.has(key)) : [];
};
var unclassifiedMutationMessage = (transactions, unnamed = "Unclassified native text is unavailable in this session.") => {
  const keys = [
    ...new Set(transactions.filter(({ docChanged }) => docChanged).flatMap(transactionMetaKeys))
  ];
  return keys.length === 0 ? unnamed : `A transaction with meta ${keys.join(", ")} changed the document outside the session's operations; express the edit as document operations.`;
};
var unclassifiedMutationGround = (transactions) => transactions.some((transaction) => transaction.docChanged && transactionMetaKeys(transaction).length > 0) ? { condition: CANONICAL_CONDITION.hostTransaction } : INVALID_REQUEST;
var CANONICAL_COMPOSITION_INPUT_TYPES = [
  "insertCompositionText",
  "insertFromComposition",
  "deleteCompositionText",
  "deleteByComposition"
];
var inTableCell = (state) => {
  const { $from } = state.selection;
  for (let depth = $from.depth;depth > 0; depth -= 1) {
    const name = $from.node(depth).type.name;
    if (name === "tableCell" || name === "tableHeader")
      return true;
  }
  return false;
};
var placeCompositionCaret = (view) => {
  const native = view.dom.ownerDocument.getSelection();
  const caret = textCaretOf(view);
  if (!native?.isCollapsed || caret === null)
    return;
  native.removeAllRanges();
  native.collapse(caret.node, caret.offset);
};
var createCanonicalInputBoundary = (options) => {
  const composingBeforeInput = new WeakSet;
  let stopObservingInput;
  let nativeKeyView;
  const composition = createCanonicalComposition({
    begin: () => options.beginComposition?.() ?? true,
    end: () => {
      stopObservingInput?.();
      stopObservingInput = undefined;
      nativeKeyView = undefined;
      options.endComposition?.();
    },
    replace: options.replace,
    refuse: options.refuse,
    shown: () => options.compositionShown?.()
  });
  let proposal = { type: "idle" };
  let authorizedInput = null;
  let groupClosed = false;
  const beginGesture = (lifecycle = "new") => {
    if (lifecycle === "new")
      composition.forgetCompleted();
    proposal = { type: "idle" };
    authorizedInput = null;
    groupClosed = false;
  };
  const closeGroup = () => {
    if (groupClosed)
      return;
    groupClosed = true;
    options.breakUndoGroup?.();
  };
  const repaint = (view) => {
    queueMicrotask(() => {
      if (!view.isDestroyed)
        view.updateState(view.state);
    });
  };
  const refuseEvent = (event, reason, ground) => {
    event.preventDefault();
    closeGroup();
    if (!composition.active && proposal.type !== "refused")
      options.refuse(reason, ground);
    if (!composition.active)
      proposal = { type: "refused" };
    return true;
  };
  const refuseClipboardGesture = (event, reason) => {
    event.preventDefault();
    closeGroup();
    options.refuse(reason, COMPOSING);
    return true;
  };
  const refuseNativeMutation = (view, transaction) => {
    if (!composition.active && proposal.type !== "refused") {
      const transactions = transaction ? [transaction] : [];
      options.refuse(unclassifiedMutationMessage(transactions), unclassifiedMutationGround(transactions));
      proposal = { type: "refused" };
    }
    repaint(view);
  };
  const takeNativeProposal = (state, transaction) => {
    const pending = proposal;
    if (pending.type !== "replacement")
      return null;
    proposal = { type: "idle" };
    if (pending.state !== state || transaction.steps.length !== 1)
      return null;
    const step = transaction.steps.at(0);
    if (!(step instanceof ReplaceStep) || "structure" in step && step.structure === true || step.from !== pending.input.from || step.to !== pending.input.to)
      return null;
    if (step.slice.openStart !== 0 || step.slice.openEnd !== 0)
      return null;
    let text = "";
    let plain = true;
    step.slice.content.forEach((node) => {
      if (!node.isText)
        plain = false;
      text += node.text ?? "";
    });
    if (!plain || text !== pending.input.text)
      return null;
    const expected = state.tr.insertText(text, step.from, step.to);
    return expected.doc.eq(transaction.doc) ? pending.input : null;
  };
  return {
    reset: () => {
      proposal = { type: "idle" };
      authorizedInput = null;
      composition.reset();
    },
    get isComposing() {
      return composition.active;
    },
    acceptComposition: composition.accept,
    handleTextInput: (view, from, to, text) => {
      if (composition.active || composition.pendingFinal)
        return false;
      const pending = proposal;
      if (authorizedInput?.view === view && authorizedInput.state === view.state) {
        options.replace({ from, to, text, semantic: "typing" });
        return true;
      }
      if (pending.type === "replacement" && pending.state === view.state && pending.input.from === from && pending.input.to === to && pending.input.text === text) {
        proposal = { type: "idle" };
        options.replace(pending.input);
        return true;
      }
      refuseNativeMutation(view);
      return true;
    },
    handleKeyPress: (view, event) => {
      if (composition.active || composition.pendingFinal)
        return false;
      const { selection } = view.state;
      if (selection instanceof TextSelection && selection.$from.sameParent(selection.$to))
        return false;
      const text = String.fromCharCode(event.charCode);
      if (/[\r\n]/u.test(text))
        return false;
      options.replace({
        from: selection.from,
        to: selection.to,
        text,
        semantic: "typing"
      });
      return true;
    },
    handleKeyDown: (view, event) => {
      if (event.isComposing || event.keyCode === 229)
        return false;
      beginGesture();
      if (composition.active) {
        if (event.key === "Escape") {
          event.preventDefault();
          composition.cancel(view);
          return true;
        }
        if (event.metaKey || event.ctrlKey) {
          event.preventDefault();
          return true;
        }
        return false;
      }
      const modifier = event.metaKey || event.ctrlKey;
      if (modifier || event.altKey || /^(?:Arrow|Home$|End$|Page|Escape$|Tab$)/u.test(event.key))
        closeGroup();
      if (modifier && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey)
          options.redo();
        else
          options.undo();
        return true;
      }
      if (modifier && event.key.toLowerCase() === "y") {
        event.preventDefault();
        options.redo();
        return true;
      }
      if (!modifier && !event.altKey && !event.shiftKey && event.key === "F9" && options.updateFields !== undefined) {
        event.preventDefault();
        closeGroup();
        options.updateFields();
        return true;
      }
      if (modifier && event.key.toLowerCase() === "a") {
        event.preventDefault();
        view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, Selection.atStart(view.state.doc).from, Selection.atEnd(view.state.doc).to)));
        return true;
      }
      if (modifier && (event.key.toLowerCase() === "b" || event.key.toLowerCase() === "i" || event.key.toLowerCase() === "u") && options.command !== undefined) {
        event.preventDefault();
        switch (event.key.toLowerCase()) {
          case "b":
            options.command("toggleBold");
            break;
          case "i":
            options.command("toggleItalic");
            break;
          case "u":
            options.command("toggleUnderline");
            break;
        }
        return true;
      }
      if (modifier && event.altKey && event.key.toLowerCase() === "v" && options.pastePlainText) {
        event.preventDefault();
        closeGroup();
        options.pastePlainText(view);
        return true;
      }
      if (event.key === "Enter") {
        if (view.composing)
          return refuseEvent(event, "Paragraph structure edits are unavailable during composition.", COMPOSING);
        event.preventDefault();
        closeGroup();
        if (options.structure === undefined)
          return refuseEvent(event, "Paragraph structure edits are unavailable in this session.", NO_HANDLER);
        if (modifier)
          options.structure("pageBreak");
        else
          options.structure(event.shiftKey ? "lineBreak" : "split");
        return true;
      }
      if (event.key === "Tab" && !modifier && !event.altKey && options.structure !== undefined) {
        event.preventDefault();
        if (inTableCell(view.state)) {
          options.structure(event.shiftKey ? "previousCell" : "nextCell");
          return true;
        }
        const action = tabKeyAction(view.state, event.shiftKey ? "decrease" : "increase");
        if (action.kind === "list")
          options.structure(event.shiftKey ? "outdent" : "indent");
        else if (action.kind === "indent")
          options.structure(event.shiftKey ? "outdentParagraphs" : "indentParagraphs");
        else if (!event.shiftKey)
          options.structure("tab");
        return true;
      }
      if (event.key !== "Backspace" && event.key !== "Delete")
        return false;
      if (view.composing || composition.active) {
        event.preventDefault();
        closeGroup();
        if (!composition.active)
          options.refuse("Only plain character deletion is available in this session.", COMPOSING);
        return true;
      }
      const selection = view.state.selection;
      event.preventDefault();
      if (selection instanceof CellSelection && selection.isRowSelection() && selection.isColSelection() && options.structure !== undefined) {
        closeGroup();
        options.structure("deleteTable");
        return true;
      }
      if (selection.empty && options.structure !== undefined && isCanonicalJoinBoundary(view.state, event.key === "Backspace" ? "backward" : "forward")) {
        closeGroup();
        options.structure(event.key === "Backspace" ? "joinBackward" : "joinForward");
        return true;
      }
      const range = deletionRange(view.state, event.key === "Backspace" ? "backward" : "forward");
      if (range.isErr()) {
        closeGroup();
        options.refuse(range.error.message, range.error.ground);
      } else
        options.replace({
          ...range.value,
          text: "",
          semantic: event.key === "Backspace" ? "deleteBackward" : "deleteForward"
        });
      return true;
    },
    handleDOMEvents: {
      keydown: (view, event) => {
        if (event.isComposing || event.keyCode === 229) {
          if (composition.active)
            nativeKeyView = view;
          return true;
        }
        nativeKeyView = undefined;
        if (composition.active) {
          if (event.key !== "Escape")
            return false;
          event.preventDefault();
          composition.cancel(view);
          return true;
        }
        if ((event.key === "Backspace" || event.key === "Delete") && (event.ctrlKey || event.metaKey || event.altKey) && !view.composing && view.state.selection.empty && !isCanonicalJoinBoundary(view.state, event.key === "Backspace" ? "backward" : "forward")) {
          beginGesture();
          closeGroup();
          return true;
        }
        return false;
      },
      compositionstart: (view) => {
        beginGesture();
        composition.start(view);
        if (composition.active && stopObservingInput === undefined) {
          const remember = (event) => {
            if (view.composing || nativeKeyView === view)
              composingBeforeInput.add(event);
          };
          const { dom } = view;
          dom.addEventListener("beforeinput", remember, true);
          stopObservingInput = () => dom.removeEventListener("beforeinput", remember, true);
        }
        placeCompositionCaret(view);
        return false;
      },
      compositionend: (view, event) => {
        nativeKeyView = undefined;
        composition.ended(view, event instanceof CompositionEvent && typeof event.data === "string" ? event.data : null);
        return false;
      },
      mousedown: (view) => {
        composition.recover(view);
        beginGesture();
        closeGroup();
        return false;
      },
      blur: (view) => {
        composition.recover(view);
        beginGesture();
        closeGroup();
        repaint(view);
        return false;
      },
      beforeinput: (view, event) => {
        beginGesture(event.inputType === "insertFromComposition" ? "compositionFinal" : "new");
        if (event.isComposing || CANONICAL_COMPOSITION_INPUT_TYPES.some((inputType) => inputType === event.inputType)) {
          if (composition.active) {
            composition.authorizeNative(view, event.inputType === "insertFromComposition" ? "explicitFinal" : "provisional");
            return false;
          }
          if (event.inputType === "insertFromComposition" && composition.authorizeLateFinal(view, event.data))
            return false;
          return refuseEvent(event, "Composition has no captured canonical baseline.", { condition: CANONICAL_CONDITION.internal });
        }
        if (composition.active) {
          const nativeStillComposing = composingBeforeInput.delete(event) || view.composing;
          if (nativeStillComposing && (event.inputType === "deleteContentBackward" || event.inputType === "deleteContentForward")) {
            const range = getEditorInputTargetRange(view, event);
            if (range && composition.matchesCancellationRange(view, range)) {
              event.preventDefault();
              composition.cancel(view);
              closeGroup();
              return true;
            }
          }
          const nativeFinal = nativeStillComposing && (event.inputType === "insertText" || event.inputType === "insertReplacementText");
          if (nativeFinal)
            composition.authorizeNative(view, "explicitFinal", event.data);
          const recovered = composition.recover(view);
          composition.forgetCompleted();
          proposal = { type: "idle" };
          if (nativeFinal && (recovered.type === "refused" && nativeStillComposing || (recovered.type === "committed" || recovered.type === "refused") && recovered.text !== null && recovered.text === event.data)) {
            event.preventDefault();
            return true;
          }
        }
        if (event.inputType === "insertText" || event.inputType === "insertReplacementText") {
          if (event.cancelable) {
            if (view.composing && event.inputType === "insertText" && event.data !== null) {
              event.preventDefault();
              proposal = { type: "idle" };
              options.replace({
                from: view.state.selection.from,
                to: view.state.selection.to,
                text: event.data,
                semantic: "typing"
              });
              return true;
            }
            proposal = { type: "idle" };
            authorizedInput = { view, state: view.state };
            try {
              if (handleEditorBeforeInput(view, event))
                return true;
              return refuseEvent(event, "This native replacement cannot be addressed safely.", INVALID_REQUEST);
            } finally {
              authorizedInput = null;
            }
          }
          if (event.inputType !== "insertText" || event.data === null) {
            return refuseEvent(event, "This native replacement cannot be addressed safely.", INVALID_REQUEST);
          }
          proposal = {
            type: "replacement",
            state: view.state,
            input: {
              from: view.state.selection.from,
              to: view.state.selection.to,
              text: event.data,
              semantic: "typing"
            }
          };
          return false;
        }
        if ((event.inputType === "insertParagraph" || event.inputType === "insertLineBreak") && event.cancelable && options.structure !== undefined) {
          event.preventDefault();
          closeGroup();
          options.structure(event.inputType === "insertParagraph" ? "split" : "lineBreak");
          return true;
        }
        if (event.inputType === "deleteContentBackward" || event.inputType === "deleteContentForward") {
          const selection = view.state.selection;
          const backward = event.inputType === "deleteContentBackward";
          if (event.cancelable && selection.empty && options.structure !== undefined && isCanonicalJoinBoundary(view.state, backward ? "backward" : "forward")) {
            event.preventDefault();
            closeGroup();
            options.structure(backward ? "joinBackward" : "joinForward");
            return true;
          }
          const range = deletionRange(view.state, event.inputType === "deleteContentBackward" ? "backward" : "forward");
          if (range.isErr())
            return refuseEvent(event, range.error.message, range.error.ground);
          const input = {
            ...range.value,
            text: "",
            semantic: event.inputType === "deleteContentBackward" ? "deleteBackward" : "deleteForward"
          };
          if (event.cancelable) {
            event.preventDefault();
            options.replace(input);
            return true;
          }
          proposal = { type: "replacement", state: view.state, input };
          return false;
        }
        if (WORD_AND_LINE_DELETIONS.has(event.inputType)) {
          const measured = browserTargetRange(view, event);
          if (measured === undefined)
            return refuseEvent(event, "The browser named no range for this deletion.", INVALID_REQUEST);
          const range = measuredDeletionRange({
            state: view.state,
            measured,
            direction: event.inputType.endsWith("Backward") ? "backward" : "forward"
          });
          if (range.isErr())
            return refuseEvent(event, range.error.message, range.error.ground);
          closeGroup();
          if (range.value === null) {
            event.preventDefault();
            return true;
          }
          const input = {
            ...range.value,
            text: "",
            semantic: event.inputType.endsWith("Backward") ? "deleteBackward" : "deleteForward"
          };
          if (event.cancelable) {
            event.preventDefault();
            options.replace(input);
            return true;
          }
          proposal = { type: "replacement", state: view.state, input };
          return false;
        }
        if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
          event.preventDefault();
          if (event.inputType === "historyUndo")
            options.undo();
          else
            options.redo();
          return true;
        }
        return refuseEvent(event, `Input ${event.inputType} is unavailable in this session.`, INVALID_REQUEST);
      },
      input: (view) => {
        if (composition.active || composition.pendingFinal) {
          composition.flushed(view);
          return false;
        }
        const pending = proposal;
        queueMicrotask(() => {
          if (view.isDestroyed)
            return;
          view.updateState(view.state);
          if (proposal === pending && !composition.active)
            proposal = { type: "idle" };
        });
        return false;
      },
      paste: (_view, event) => {
        beginGesture();
        closeGroup();
        if (composition.active)
          return refuseClipboardGesture(event, "Composition must finish before pasting.");
        return false;
      },
      cut: (view, event) => {
        beginGesture();
        if (composition.active)
          return refuseClipboardGesture(event, "Composition must finish before cutting.");
        if (options.cut !== undefined) {
          closeGroup();
          return options.cut(view, event);
        }
        return refuseEvent(event, "The canonical clipboard owner is unavailable.", NO_HANDLER);
      },
      drop: (_view, event) => {
        beginGesture();
        closeGroup();
        if (composition.active)
          return refuseClipboardGesture(event, "Composition must finish before dropping.");
        return false;
      }
    },
    takeNativeProposal,
    refuseNativeMutation,
    commitNativeProposal: (view, transaction) => {
      const input = takeNativeProposal(view.state, transaction);
      if (!input)
        return false;
      options.replace(input);
      return true;
    }
  };
};
export {
  CANONICAL_COMPOSITION_INPUT_TYPES,
  WORD_AND_LINE_DELETIONS,
  createCanonicalInputBoundary,
  unclassifiedMutationMessage
};
