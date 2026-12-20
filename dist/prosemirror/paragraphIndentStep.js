// src/prosemirror/paragraphIndentStep.ts
import { panic } from "better-result";
import { CellSelection } from "prosemirror-tables";
import { expectParagraphAttrs } from "./attrs/index.js";
import {
  withCanonicalCommand
} from "./canonicalCommands.js";
import {
  effectiveParagraphNumberingReference,
  paragraphNumberingSourcesFromBoundary
} from "./numberingAttr.js";
import { recordReplacedParagraphProperties } from "./paragraphPropertyCarry.js";
import { makeRevisionInfo, SUGGESTION_META } from "./suggestionCommands.js";
var INDENT_STEP_TWIPS = 720;
var isNumbered = (paragraph) => {
  const attrs = expectParagraphAttrs(paragraph);
  return effectiveParagraphNumberingReference(paragraphNumberingSourcesFromBoundary({
    numPr: attrs.numPr,
    numPrFromStyle: attrs.numPrFromStyle
  })) !== undefined;
};
var steppedIndentLeft = (paragraph, direction, amount = INDENT_STEP_TWIPS) => {
  const attrs = expectParagraphAttrs(paragraph);
  const current = attrs.indentLeft ?? 0;
  if (direction === "increase")
    return current + amount;
  const next = Math.max(0, current - amount);
  const inherited = attrs._resolvedFormatting?.indentLeft ?? 0;
  return next > 0 || inherited > 0 || isNumbered(paragraph) ? next : null;
};
var endsDocument = ($position) => {
  let later = false;
  $position.doc.nodesBetween($position.after(), $position.doc.content.size, (node) => {
    if (node.type.name === "paragraph")
      later = true;
    return !later;
  });
  return !later;
};
var coveredParagraphs = (state) => {
  const { selection, doc } = state;
  const positions = [];
  doc.nodesBetween(selection.from, selection.to, (node, position) => {
    if (node.type.name !== "paragraph")
      return true;
    positions.push(position);
    return false;
  });
  const { $to } = selection;
  if (positions.length > 1 && $to.parent.type.name === "paragraph" && $to.parentOffset === 0 && !($to.parent.content.size === 0 && endsDocument($to)))
    positions.pop();
  return positions;
};
var PLAIN = { kind: "plain" };
var firstLineEdit = (paragraph, position, direction) => {
  const attrs = expectParagraphAttrs(paragraph);
  const firstLine = attrs.indentFirstLine ?? 0;
  const signed = attrs.hangingIndent === true ? -Math.abs(firstLine) : firstLine;
  if (direction === "increase") {
    const patch = signed >= 0 && signed < INDENT_STEP_TWIPS ? { indentFirstLine: INDENT_STEP_TWIPS, hangingIndent: null } : { indentLeft: steppedIndentLeft(paragraph, "increase") };
    return { kind: "indent", edits: [{ position, patch }] };
  }
  if (signed > 0)
    return {
      kind: "indent",
      edits: [
        { position, patch: { indentFirstLine: null, hangingIndent: null } }
      ]
    };
  const indentLeft = steppedIndentLeft(paragraph, "decrease");
  return indentLeft === (attrs.indentLeft ?? null) ? PLAIN : { kind: "indent", edits: [{ position, patch: { indentLeft } }] };
};
var tabKeyAction = (state, direction) => {
  const { selection, doc } = state;
  const { $from } = selection;
  if (selection instanceof CellSelection) {
    if ($from.parent.type.name !== "paragraph" || !isNumbered($from.parent))
      return PLAIN;
    const positions = [];
    doc.nodesBetween(selection.from, selection.to, (node, position) => {
      if (node.type.name !== "paragraph")
        return true;
      if (isNumbered(node))
        positions.push(position);
      return false;
    });
    return { kind: "list", positions };
  }
  const caretParagraph = $from.parent.type.name === "paragraph" ? [$from.before()] : [];
  const positions = selection.empty ? caretParagraph : coveredParagraphs(state);
  const paragraphs = positions.map((position) => doc.nodeAt(position) ?? panic(`No paragraph at ${position}.`));
  if (paragraphs.some(isNumbered))
    return {
      kind: "list",
      positions: positions.filter((_, index) => {
        const paragraph = paragraphs[index];
        return paragraph !== undefined && isNumbered(paragraph);
      })
    };
  if (positions.length > 1)
    return {
      kind: "indent",
      edits: positions.map((position, index) => ({
        position,
        patch: {
          indentLeft: steppedIndentLeft(paragraphs[index] ?? panic(`No paragraph at ${position}.`), direction)
        }
      }))
    };
  const [position] = positions;
  const [paragraph] = paragraphs;
  if (position === undefined || paragraph === undefined || $from.parentOffset !== 0 || selection.empty && paragraph.content.size === 0)
    return PLAIN;
  return firstLineEdit(paragraph, position, direction);
};
var tabIndentIntents = (state, direction) => {
  const action = tabKeyAction(state, direction);
  return action.kind === "indent" ? action.edits.map(({ position, patch }) => ({
    type: "formatParagraph",
    at: position + 1,
    patch
  })) : undefined;
};
var tabIndent = (direction) => withCanonicalCommand((state, dispatch) => {
  const action = tabKeyAction(state, direction);
  if (action.kind !== "indent")
    return false;
  if (dispatch) {
    const tr = state.tr;
    const revision = makeRevisionInfo(state);
    for (const { position, patch } of action.edits) {
      const paragraph = tr.doc.nodeAt(position) ?? panic(`No paragraph at ${position}.`);
      tr.setNodeMarkup(position, undefined, {
        ...paragraph.attrs,
        ...patch
      });
      if (revision)
        recordReplacedParagraphProperties({
          tr,
          position,
          replaced: paragraph,
          revision
        });
    }
    if (revision)
      tr.setMeta(SUGGESTION_META, true);
    dispatch(tr.scrollIntoView());
  }
  return true;
}, (state) => tabIndentIntents(state, direction));
export {
  INDENT_STEP_TWIPS,
  steppedIndentLeft,
  tabIndent,
  tabIndentIntents,
  tabKeyAction
};
