// src/prosemirror/textInput.ts
import {
  AllSelection,
  Plugin,
  Selection,
  TextSelection
} from "prosemirror-state";
import { Mapping } from "prosemirror-transform";
import { adoptNativeSelection, isCompositionKeyDown } from "./nativeSelection.js";
import { createPluginKeyOwner } from "./pluginKeyOwner.js";
import { RUN_FORMATTING_MARK_NAMES } from "./runFormattingMarkNames.js";
import { rangeOutsideFields } from "./structuredFieldSelection.js";
import { isZeroWidthAnchor } from "./zeroWidthAnchors.js";
var LOCKED_CONTROL_LOCKS = new Set(["contentLocked", "sdtContentLocked"]);
var isLockedControl = (node) => node?.type.name === "sdt" && LOCKED_CONTROL_LOCKS.has(node.attrs["lock"]);
var formattingMarksBesideLockedControl = ({
  state,
  from,
  to
}) => {
  if (from !== to || state.storedMarks !== null)
    return;
  const $from = state.doc.resolve(from);
  const { parent } = $from;
  if (!parent.isTextblock)
    return;
  const before = $from.nodeBefore;
  const after = $from.nodeAfter;
  const control = [before, after].find(isLockedControl);
  if (!control)
    return;
  const afterControl = before === control;
  const controlIndex = afterControl ? $from.index() - 1 : $from.index();
  const adjacent = parent.maybeChild(controlIndex + (afterControl ? 1 : -1)) ?? parent.maybeChild(controlIndex + (afterControl ? -1 : 1));
  if (!adjacent?.isText || adjacent.marks.some((mark) => mark.type.name === "deletion" || mark.type.name === "moveFrom")) {
    return [];
  }
  return adjacent.marks.filter((mark) => RUN_FORMATTING_MARK_NAMES.has(mark.type.name));
};
var isCommentMark = (mark) => mark.type.name === "comment";
var isCoverableContent = (node) => node.isText || node.isInline && (node.isLeaf || node.isAtom) && !isZeroWidthAnchor(node);
var commentMarksCovering = (doc, from, to) => {
  let covering = null;
  doc.nodesBetween(from, to, (node) => {
    if (!isCoverableContent(node))
      return true;
    const comments = node.marks.filter(isCommentMark);
    covering = covering === null ? comments : covering.filter((mark) => mark.isInSet(comments));
    return false;
  });
  return covering ?? [];
};
var typingInCommentsOwner = createPluginKeyOwner("typingInComments");
var keepTypedTextInComments = ({
  state,
  tr,
  replaced,
  typed
}) => {
  if (typed.from >= typed.to)
    return;
  const carried = (() => {
    if (replaced.from < replaced.to)
      return commentMarksCovering(state.doc, replaced.from, replaced.to);
    const typing = typingInCommentsOwner.getState(state);
    if (!typing || typing.at !== replaced.from)
      return [];
    const before = state.doc.resolve(replaced.from).nodeBefore?.marks ?? [];
    return typing.comments.filter((mark) => mark.isInSet(before));
  })();
  if (carried.length === 0)
    return;
  for (const mark of carried)
    tr.removeMark(typed.from, typed.to, mark);
  for (const mark of carried)
    tr.addMark(typed.from, typed.to, mark);
  tr.setMeta(typingInCommentsOwner.key, { comments: carried, at: typed.to });
};
var dispatchEditorTextInput = (view, input) => {
  const { from, to } = rangeOutsideFields(view.state.doc, typeof input === "string" ? view.state.selection : input);
  const text = typeof input === "string" ? input : input.text;
  const defaultTransaction = () => {
    const { selection } = view.state;
    if (!(selection instanceof AllSelection)) {
      const formattingMarks = formattingMarksBesideLockedControl({
        state: view.state,
        from,
        to
      });
      const tr = view.state.tr;
      if (formattingMarks !== undefined) {
        tr.setStoredMarks(formattingMarks);
      }
      const typesOverSelection = !selection.empty && selection.from === from && selection.to === to;
      if (typesOverSelection && !selection.$from.parent.inlineContent) {
        return tr.insertText(text);
      }
      tr.insertText(text, from, to);
      if (typesOverSelection)
        tr.setSelection(TextSelection.create(tr.doc, from + text.length));
      keepTypedTextInComments({
        state: view.state,
        tr,
        replaced: { from, to },
        typed: { from, to: from + text.length }
      });
      return tr;
    }
    const start = Selection.atStart(view.state.doc);
    const end = Selection.atEnd(view.state.doc);
    const last = end.$to.parent;
    const tr = view.state.tr.insertText(text, start.from, end.to);
    const $typed = tr.doc.resolve(start.from);
    if (start.$from.parent.type.name === "paragraph" && last.type.name === "paragraph" && $typed.parent.type.name === "paragraph" && start.$from.parent !== last) {
      tr.setNodeMarkup($typed.before(), undefined, last.attrs);
    }
    tr.setSelection(TextSelection.create(tr.doc, start.from + text.length));
    keepTypedTextInComments({
      state: view.state,
      tr,
      replaced: { from: start.from, to: end.to },
      typed: { from: start.from, to: start.from + text.length }
    });
    return tr;
  };
  const handled = view.someProp("handleTextInput", (handler) => handler(view, from, to, text, defaultTransaction));
  if (!handled) {
    view.dispatch(defaultTransaction());
  }
};
var getEditorInputTargetRange = (view, event) => {
  if (typeof event.getTargetRanges !== "function")
    return null;
  const ranges = event.getTargetRanges();
  if (ranges.length !== 1)
    return null;
  const range = ranges[0];
  if (!range || !view.dom.contains(range.startContainer) || !view.dom.contains(range.endContainer)) {
    return null;
  }
  const from = view.posAtDOM(range.startContainer, range.startOffset);
  const to = view.posAtDOM(range.endContainer, range.endOffset);
  if (from < 0 || to < from || to > view.state.doc.content.size)
    return null;
  return { from, to };
};
var handleEditorBeforeInput = (view, event) => {
  if (!view.editable || !event.cancelable || event.defaultPrevented || view.composing || event.isComposing) {
    return false;
  }
  if (event.inputType !== "insertText" && event.inputType !== "insertReplacementText") {
    return false;
  }
  const text = event.data ?? (event.dataTransfer?.types.includes("text/plain") ? event.dataTransfer.getData("text/plain") : null);
  if (text === null)
    return false;
  const selection = event.inputType === "insertReplacementText" ? getEditorInputTargetRange(view, event) : view.state.selection;
  if (!selection)
    return false;
  event.preventDefault();
  dispatchEditorTextInput(view, {
    text,
    from: selection.from,
    to: selection.to
  });
  return true;
};
var afterNativeCompositionFlush = (callback) => {
  queueMicrotask(() => queueMicrotask(callback));
};
var createTextInputPlugin = () => {
  const compositions = new WeakMap;
  return new Plugin({
    key: typingInCommentsOwner.createKey(),
    state: {
      init: () => null,
      apply: (tr, value) => {
        const typed = tr.getMeta(typingInCommentsOwner.key);
        if (typed !== undefined)
          return typed;
        if (!value)
          return null;
        const at = tr.mapping.map(value.at, -1);
        return tr.selection.empty && tr.selection.from === at ? { comments: value.comments, at } : null;
      }
    },
    appendTransaction: (transactions, oldState, newState) => {
      const typing = typingInCommentsOwner.getState(oldState);
      if (!typing || !transactions.some((tr) => tr.docChanged) || transactions.some((tr) => tr.getMeta(typingInCommentsOwner.key) !== undefined))
        return null;
      const mapping = new Mapping;
      for (const tr of transactions)
        mapping.appendMapping(tr.mapping);
      const from = mapping.map(typing.at, -1);
      const to = mapping.map(typing.at, 1);
      const { selection, doc } = newState;
      if (from >= to || !selection.empty || selection.from !== to)
        return null;
      const $from = doc.resolve(from);
      if (!$from.parent.inlineContent || !$from.sameParent(doc.resolve(to)))
        return null;
      let textOnly = true;
      doc.nodesBetween(from, to, (node) => {
        if (node.isInline && !node.isText)
          textOnly = false;
        return textOnly;
      });
      if (!textOnly)
        return null;
      const before = oldState.doc.resolve(typing.at).nodeBefore?.marks ?? [];
      const carried = typing.comments.filter((mark) => mark.isInSet(before));
      if (carried.length === 0)
        return null;
      const tr = newState.tr;
      for (const mark of carried)
        tr.removeMark(from, to, mark);
      for (const mark of carried)
        tr.addMark(from, to, mark);
      return tr.setMeta(typingInCommentsOwner.key, {
        comments: carried,
        at: to
      });
    },
    props: {
      handleDOMEvents: {
        compositionstart(view, event) {
          compositions.set(view, event);
          return false;
        },
        compositionend(view, event) {
          compositions.set(view, event);
          afterNativeCompositionFlush(() => {
            if (compositions.get(view) === event)
              compositions.delete(view);
          });
          return false;
        },
        keydown(view, event) {
          if (!compositions.has(view) && !isCompositionKeyDown(event))
            adoptNativeSelection(view);
          return false;
        },
        beforeinput(view, event) {
          if (compositions.has(view))
            return false;
          adoptNativeSelection(view);
          return handleEditorBeforeInput(view, event);
        }
      }
    }
  });
};
export {
  afterNativeCompositionFlush,
  commentMarksCovering,
  createTextInputPlugin,
  dispatchEditorTextInput,
  formattingMarksBesideLockedControl,
  getEditorInputTargetRange,
  handleEditorBeforeInput,
  keepTypedTextInComments
};
