// src/controller/canonicalComposition.ts
import { Result } from "better-result";
import {
  DOMParser as ProseMirrorDOMParser,
  DOMSerializer,
  Fragment
} from "prosemirror-model";
import {
  EditorState,
  TextSelection
} from "prosemirror-state";
import { splitsSurrogatePair } from "../ai-edits/character-boundaries.js";
import { CanonicalSessionError } from "../canonical/canonicalSession.js";
import {
  CANONICAL_CONDITION
} from "../types/canonicalCapabilities.js";
import {
  CANONICAL_COMPOSITION_FLUSH_DELAY_MS,
  setCanonicalInputTimer
} from "./canonicalInputTimer.js";
var UNSUPPORTED_COMPOSITION = {
  condition: CANONICAL_CONDITION.invalidRequest
};
var REVIEW_MARK_NAMES = new Set([
  "insertion",
  "deletion"
]);
var readBackCache = new WeakMap;
var readBack = (mark) => {
  const cached = readBackCache.get(mark);
  if (cached !== undefined)
    return cached;
  if (typeof document === "undefined")
    return;
  const { schema } = mark.type;
  const container = document.createElement("div");
  container.append(DOMSerializer.fromSchema(schema).serializeFragment(Fragment.from(schema.text("x", [mark])), { document }));
  const texts = [];
  ProseMirrorDOMParser.fromSchema(schema).parseSlice(container).content.descendants((node) => {
    if (node.isText)
      texts.push(node);
    return texts.length === 0;
  });
  const read = mark.type.isInSet(texts.at(0)?.marks ?? []) ?? null;
  readBackCache.set(mark, read);
  return read;
};
var textblockDepth = (position) => {
  for (let depth = position.depth;depth >= 0; depth -= 1)
    if (position.node(depth).isTextblock)
      return depth;
  return;
};
var childAround = (fragment, position) => {
  let found;
  fragment.forEach((node, offset) => {
    if (found === undefined && position < offset + node.nodeSize)
      found = { node, offset };
  });
  return found;
};
var positionText = (fragment) => {
  let text = "";
  fragment.forEach((node) => {
    if (node.isText)
      text += node.text ?? "";
    else if (node.isLeaf)
      text += "￼".repeat(node.nodeSize);
    else
      text += `${positionText(node.content)}`;
  });
  return text;
};
var matchesNativeReplacement = ({
  baseline,
  proposed,
  from,
  to,
  text
}) => {
  const expected = baseline.tr.insertText(text, from, to);
  if (expected.doc.eq(proposed.doc))
    return true;
  const $from = baseline.doc.resolve(from);
  const $to = baseline.doc.resolve(to);
  if (expected.doc.content.size !== proposed.doc.content.size)
    return false;
  const position = expected.doc.resolve(from);
  const paragraph = position.parent;
  const start = position.start();
  const native = proposed.doc.nodeAt(start - 1);
  if (native === null || native.type !== paragraph.type)
    return false;
  if (!$from.sameParent($to) && native.sameMarkup($to.parent))
    expected.setNodeMarkup(start - 1, undefined, native.attrs, native.marks);
  const composedFrom = from;
  const composedTo = from + text.length;
  const types = Object.values(baseline.schema.marks);
  const beside = [$from.nodeBefore, $to.nodeAfter];
  const corrections = [];
  let index = 0;
  let offset = 0;
  native.forEach((node, nodeOffset) => {
    const end = nodeOffset + node.nodeSize;
    let cursor = nodeOffset;
    while (cursor < end && index < paragraph.childCount) {
      const authored = paragraph.child(index);
      const authoredEnd = offset + authored.nodeSize;
      const overlapEnd = Math.min(end, authoredEnd);
      if (node.isText && authored.isText) {
        const rangeFrom = start + cursor;
        const rangeTo = start + overlapEnd;
        for (const type of types) {
          const held = type.isInSet(authored.marks);
          const read = type.isInSet(node.marks);
          if (held && !read) {
            const rebuilt = readBack(held);
            if (type.spec.inclusive === false || rebuilt === null || rebuilt === undefined && (type.spec.parseDOM ?? []).length === 0)
              corrections.push(() => expected.removeMark(rangeFrom, rangeTo, type));
            continue;
          }
          if (held && read && !held.eq(read) && !REVIEW_MARK_NAMES.has(type.name)) {
            if (readBack(held)?.eq(read))
              corrections.push(() => expected.addMark(rangeFrom, rangeTo, read));
            continue;
          }
          if (!read || !REVIEW_MARK_NAMES.has(type.name))
            continue;
          const sameRevision = held?.attrs["revisionId"] === read.attrs["revisionId"];
          const inWrapperBeside = rangeFrom >= composedFrom && rangeTo <= composedTo && beside.some((neighbour) => type.isInSet(neighbour?.marks ?? []));
          if (held ? sameRevision : inWrapperBeside)
            corrections.push(() => expected.addMark(rangeFrom, rangeTo, read));
        }
      }
      cursor = overlapEnd;
      if (cursor === authoredEnd) {
        offset = authoredEnd;
        index += 1;
      }
    }
  });
  for (const correction of corrections)
    correction();
  return expected.doc.eq(proposed.doc);
};
var createCanonicalComposition = (options) => {
  let state = { type: "committed" };
  let authorizedNativeState = null;
  let completed = { type: "idle" };
  let timer;
  let restarted = false;
  let acceptedUpdate = false;
  let explicitFinal = null;
  const clearTimer = () => {
    if (timer !== undefined)
      clearTimeout(timer);
    timer = undefined;
  };
  const show = (view, shown) => {
    view.updateState(shown);
    options.shown?.();
  };
  const selectedText = (baseline, proposed) => {
    const { from, to } = baseline.selection;
    const size = proposed.doc.content.size - baseline.doc.content.size + to - from;
    if (size < 0 || from + size > proposed.doc.content.size)
      return null;
    const text = proposed.doc.textBetween(from, from + size, "", "");
    return text.length === size ? text : null;
  };
  const selectedReplacement = (baseline, proposed) => {
    const { from, to } = baseline.selection;
    const text = selectedText(baseline, proposed);
    if (text === null || !matchesNativeReplacement({ baseline, proposed, from, to, text }))
      return null;
    return { from, to, text, semantic: "composition" };
  };
  const replacement = (baseline, proposed) => {
    const { $from, $to } = baseline.selection;
    const fromDepth = textblockDepth($from);
    const toDepth = textblockDepth($to);
    if (fromDepth === undefined || toDepth === undefined)
      return null;
    const selected = selectedReplacement(baseline, proposed);
    if (selected) {
      if ($from.sameParent($to) && selected.text === baseline.doc.textBetween(selected.from, selected.to, "", "")) {
        return {
          from: selected.from,
          to: selected.from,
          text: "",
          semantic: "composition"
        };
      }
      return selected;
    }
    const paragraphStart = $from.start(fromDepth);
    if (paragraphStart !== $to.start(toDepth))
      return null;
    const textblock = $from.node(fromDepth);
    const proposedParagraph = proposed.doc.nodeAt(paragraphStart - 1);
    if (!proposedParagraph || proposedParagraph.type !== textblock.type)
      return null;
    const changedFrom = textblock.content.findDiffStart(proposedParagraph.content);
    if (changedFrom === null) {
      if (!baseline.doc.eq(proposed.doc))
        return null;
      return {
        from: baseline.selection.from,
        to: baseline.selection.from,
        text: "",
        semantic: "composition"
      };
    }
    const changedEnd = textblock.content.findDiffEnd(proposedParagraph.content);
    if (changedEnd === null)
      return null;
    let from = changedFrom;
    let oldEnd = changedEnd.a;
    let newEnd = changedEnd.b;
    const overlap = from - Math.min(oldEnd, newEnd);
    if (overlap > 0) {
      oldEnd += overlap;
      newEnd += overlap;
    }
    let start = paragraphStart;
    let previous = textblock.content;
    let next = proposedParagraph.content;
    for (;; ) {
      const held = childAround(previous, from);
      const read = childAround(next, from);
      if (held === undefined || read === undefined || held.node.isText || held.node.isLeaf || held.offset !== read.offset || !held.node.sameMarkup(read.node) || from <= held.offset || oldEnd >= held.offset + held.node.nodeSize || newEnd >= read.offset + read.node.nodeSize)
        break;
      const inner = held.offset + 1;
      start += inner;
      from -= inner;
      oldEnd -= inner;
      newEnd -= inner;
      previous = held.node.content;
      next = read.node.content;
    }
    const before = positionText(previous);
    const after = positionText(next);
    while (from < oldEnd && from < newEnd && before[from] === after[from])
      from++;
    while (oldEnd > from && newEnd > from && before[oldEnd - 1] === after[newEnd - 1]) {
      oldEnd--;
      newEnd--;
    }
    while (splitsSurrogatePair(before, from) || splitsSurrogatePair(after, from))
      from--;
    while (splitsSurrogatePair(before, oldEnd) || splitsSurrogatePair(after, newEnd)) {
      oldEnd++;
      newEnd++;
    }
    const removed = previous.cut(from, oldEnd);
    const inserted = next.cut(from, newEnd);
    const text = inserted.textBetween(0, inserted.size, "", "");
    if (removed.textBetween(0, removed.size, "", "").length !== removed.size || text.length !== inserted.size)
      return null;
    if (!matchesNativeReplacement({
      baseline,
      proposed,
      from: start + from,
      to: start + oldEnd,
      text
    }))
      return null;
    return {
      from: start + from,
      to: start + oldEnd,
      text,
      semantic: "composition"
    };
  };
  const finalInput = (pending, native) => {
    const { phase, baseline } = pending;
    const final = explicitFinal ?? (phase.type === "ended" ? phase.data : null);
    if (!final || native.text === final)
      return native;
    const { from, to, empty } = baseline.selection;
    const atCaret = empty && native.from <= from && native.to >= from && native.text.includes(final);
    if (!restarted && !atCaret)
      return native;
    return { from, to, text: final, semantic: "composition" };
  };
  const applyNative = (view, transaction) => Result.try({
    try: () => view.state.applyTransaction(transaction),
    catch: (cause) => new CanonicalSessionError({
      ground: { condition: CANONICAL_CONDITION.internal },
      reason: "refused",
      message: `Composition projection failed: ${String(cause)}`
    })
  });
  const finish = (view, commit) => {
    clearTimer();
    authorizedNativeState = null;
    const pending = state;
    if (pending.type === "committed")
      return { type: "idle" };
    const native = commit && pending.type === "provisional" ? replacement(pending.baseline, view.state) : null;
    const input = native && pending.type === "provisional" ? finalInput(pending, native) : native;
    const committedText = input && input !== native ? input.text : selectedText(pending.baseline, view.state);
    const proposed = view.state;
    const from = pending.baseline.selection.from;
    completed = { type: "idle" };
    state = { type: "committed" };
    if (!view.isDestroyed) {
      if (view.composing)
        view.dom.dispatchEvent(new Event("compositionend", { bubbles: true }));
      view.updateState(pending.baseline);
    }
    options.end();
    if (!commit || view.isDestroyed || pending.phase.type === "ended" && pending.phase.data === "" && pending.phase.completion === "provisional")
      return { type: "cancelled" };
    if (pending.type === "refused")
      return { type: "refused", text: pending.text };
    if (!input) {
      options.refuse("Composition changed unsupported content; the canonical document was restored.", UNSUPPORTED_COMPOSITION);
      return { type: "refused", text: committedText };
    }
    if (input.from !== input.to || input.text !== "")
      options.replace(input);
    if (committedText !== null && !view.isDestroyed && view.state.doc.textContent === proposed.doc.textContent && from + committedText.length <= view.state.doc.content.size && view.state.doc.textBetween(from, from + committedText.length, "", "") === committedText) {
      completed = {
        type: "completed",
        receipt: {
          view,
          state: view.state,
          from,
          to: from + committedText.length,
          text: committedText,
          marks: pending.baseline.storedMarks ?? pending.baseline.selection.$from.marksAcross(pending.baseline.selection.$to)
        }
      };
    }
    return { type: "committed", text: committedText };
  };
  const schedule = (view) => {
    clearTimer();
    timer = setCanonicalInputTimer(() => finish(view, true), CANONICAL_COMPOSITION_FLUSH_DELAY_MS);
  };
  return {
    get status() {
      return state.type;
    },
    get active() {
      return state.type !== "committed";
    },
    matchesCancellationRange: (view, range) => {
      if (state.type === "committed" || state.view !== view)
        return false;
      if (state.type === "refused")
        return true;
      const text = selectedText(state.baseline, view.state);
      if (text === null || text.length === 0)
        return false;
      const from = state.baseline.selection.from;
      if (range.from !== from || range.to !== from + text.length)
        return false;
      const selection = view.dom.ownerDocument.getSelection();
      if (!selection || selection.rangeCount !== 1)
        return false;
      const selected = selection.getRangeAt(0);
      if (!view.dom.contains(selected.startContainer) || !view.dom.contains(selected.endContainer))
        return false;
      return view.posAtDOM(selected.startContainer, selected.startOffset) === range.from && view.posAtDOM(selected.endContainer, selected.endOffset) === range.to;
    },
    start: (view) => {
      if (state.type === "provisional" && state.phase.type === "active" && acceptedUpdate)
        restarted = true;
      if (state.type !== "committed")
        return;
      if (!options.begin())
        return;
      restarted = false;
      acceptedUpdate = false;
      explicitFinal = null;
      if (!view.state.selection.empty)
        authorizedNativeState = view.state;
      state = {
        type: "provisional",
        baseline: view.state,
        view,
        phase: { type: "active", completion: "provisional" }
      };
    },
    ended: (view, data) => {
      if (state.type === "committed")
        return;
      switch (state.type) {
        case "provisional":
          state = {
            type: "provisional",
            baseline: state.baseline,
            view: state.view,
            phase: { type: "ended", data, completion: state.phase.completion }
          };
          break;
        case "refused":
          state = {
            type: "refused",
            baseline: state.baseline,
            view: state.view,
            phase: { type: "ended", data, completion: state.phase.completion },
            text: state.text
          };
          break;
        default:
      }
      schedule(view);
    },
    forgetCompleted: () => {
      completed = { type: "idle" };
    },
    get pendingFinal() {
      return completed.type === "authorized";
    },
    authorizeLateFinal: (view, text) => {
      if (completed.type === "idle")
        return false;
      const { receipt } = completed;
      if (view.isDestroyed || receipt.view !== view || receipt.state !== view.state || text === null) {
        completed = { type: "idle" };
        return false;
      }
      completed = { type: "authorized", receipt, text };
      return true;
    },
    authorizeNative: (view, completion, finalText) => {
      if (completion === "explicitFinal" && typeof finalText === "string")
        explicitFinal = finalText;
      authorizedNativeState = view.state;
      if (state.type !== "committed" && completion === "explicitFinal") {
        state.phase = state.phase.type === "active" ? { type: "active", completion } : { type: "ended", data: state.phase.data, completion };
      }
    },
    flushed: (view) => {
      const authorized = authorizedNativeState;
      queueMicrotask(() => {
        if (authorizedNativeState === authorized)
          authorizedNativeState = null;
      });
      if (state.type !== "committed" && state.phase.type === "ended")
        schedule(view);
    },
    recover: (view) => finish(view, true),
    cancel: (view) => finish(view, false),
    reset: () => {
      completed = { type: "idle" };
      if (state.type !== "committed")
        finish(state.view, false);
      else {
        clearTimer();
        authorizedNativeState = null;
      }
    },
    accept: (view, transaction) => {
      if (state.type === "committed") {
        const final = completed;
        if (final.type !== "authorized" || final.receipt.view !== view)
          return false;
        completed = { type: "idle" };
        if (view.isDestroyed || final.receipt.state !== view.state)
          return false;
        const applied = applyNative(view, transaction);
        const baseline = EditorState.create({
          schema: final.receipt.state.schema,
          doc: final.receipt.state.doc,
          selection: TextSelection.create(final.receipt.state.doc, final.receipt.from, final.receipt.to),
          storedMarks: final.receipt.marks
        });
        const input = applied.isOk() ? replacement(baseline, applied.value.state) : null;
        if (applied.isErr() || !input || input.from < final.receipt.from || input.to > final.receipt.to || selectedText(baseline, applied.value.state) !== final.text) {
          view.updateState(final.receipt.state);
          options.refuse(applied.isErr() ? applied.error.message : "Final composition changed unsupported content; the canonical document was restored.", applied.isErr() ? applied.error.ground : UNSUPPORTED_COMPOSITION);
          return true;
        }
        if (final.receipt.text !== final.text)
          options.replace({
            from: final.receipt.from,
            to: final.receipt.to,
            text: final.text,
            semantic: "composition",
            compositionPhase: "correction"
          });
        if (!view.isDestroyed)
          view.updateState(view.state);
        if (!view.isDestroyed && view.state.doc.textContent === applied.value.state.doc.textContent && final.receipt.from + final.text.length <= view.state.doc.content.size && view.state.doc.textBetween(final.receipt.from, final.receipt.from + final.text.length, "", "") === final.text) {
          completed = {
            type: "completed",
            receipt: {
              view,
              state: view.state,
              from: final.receipt.from,
              to: final.receipt.from + final.text.length,
              text: final.text,
              marks: final.receipt.marks
            }
          };
        }
        return true;
      }
      if (state.type === "refused") {
        show(view, state.baseline);
        return true;
      }
      if (restarted) {
        show(view, state.baseline);
        return true;
      }
      if (typeof transaction.getMeta("composition") !== "number" && authorizedNativeState !== view.state) {
        options.refuse("Other edits must wait until composition finishes.", {
          condition: CANONICAL_CONDITION.composing
        });
        return true;
      }
      authorizedNativeState = null;
      const applied = applyNative(view, transaction);
      if (applied.isErr()) {
        show(view, state.baseline);
        state = {
          type: "refused",
          baseline: state.baseline,
          view: state.view,
          phase: state.phase,
          text: selectedText(state.baseline, transaction)
        };
        options.refuse(applied.error.message, applied.error.ground);
        return true;
      }
      if (!replacement(state.baseline, applied.value.state)) {
        show(view, state.baseline);
        state = {
          type: "refused",
          baseline: state.baseline,
          view: state.view,
          phase: state.phase,
          text: selectedText(state.baseline, applied.value.state)
        };
        options.refuse("Composition changed unsupported content; the canonical document was restored.", UNSUPPORTED_COMPOSITION);
        return true;
      }
      acceptedUpdate = true;
      show(view, applied.value.state);
      return true;
    }
  };
};
export {
  createCanonicalComposition
};
