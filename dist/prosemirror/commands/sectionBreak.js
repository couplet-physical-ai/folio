// src/prosemirror/commands/sectionBreak.ts
import { TextSelection } from "prosemirror-state";
import { idKey, sectionReferenceCarry } from "@stll/docx-core/ops";
import { markSectionBreakRemoval } from "../paragraphChangeTrackerMeta.js";
import {
  mintSectionProperties,
  sectionPropertiesOf
} from "../sectionCarrier.js";
var sectionEndingMarks = (doc) => {
  const marks = [];
  doc.descendants((node, position) => {
    if (node.type.name !== "paragraph") {
      return true;
    }
    const properties = sectionPropertiesOf(node);
    if (properties) {
      marks.push({ markPosition: position + node.nodeSize - 1, properties });
    }
    return false;
  });
  return marks;
};
var withSectionProperties = (attrs, properties) => {
  const next = { ...attrs };
  if (properties === null) {
    delete next["_sectionProperties"];
    return next;
  }
  next["_sectionProperties"] = properties;
  return next;
};
var reconcileSectionEndingMarks = (transaction, marks) => {
  const survivors = new Map;
  for (const { markPosition, properties } of marks) {
    const mapped = transaction.mapping.mapResult(markPosition, 1);
    if (!mapped.deleted) {
      survivors.set(mapped.pos, properties);
    }
  }
  const corrections = [];
  transaction.doc.descendants((node, position) => {
    if (node.type.name !== "paragraph") {
      return true;
    }
    const survived = survivors.get(position + node.nodeSize - 1) ?? null;
    if (survived !== sectionPropertiesOf(node)) {
      corrections.push({ position, properties: survived });
    }
    return false;
  });
  for (const { position, properties } of corrections) {
    const paragraph = transaction.doc.nodeAt(position);
    if (paragraph) {
      transaction.setNodeMarkup(position, undefined, withSectionProperties(paragraph.attrs, properties));
    }
  }
};
var keepSectionBreaksOnSurvivingMarks = (command) => (state, dispatch, view) => {
  if (!dispatch) {
    return command(state, undefined, view);
  }
  const marks = sectionEndingMarks(state.doc);
  if (marks.length === 0) {
    return command(state, dispatch, view);
  }
  let captured = null;
  const capture = (transaction) => {
    captured = transaction;
  };
  if (!command(state, capture, view)) {
    return false;
  }
  const transaction = captured;
  if (transaction === null) {
    return true;
  }
  reconcileSectionEndingMarks(transaction, marks);
  dispatch(transaction);
  return true;
};
var selectedParagraphs = (state) => {
  const paragraphs = [];
  const { $from, $to } = state.selection;
  state.doc.nodesBetween($from.pos, $to.pos, (node, position) => {
    if (node.type.name !== "paragraph") {
      return true;
    }
    paragraphs.push({ position, node });
    return false;
  });
  return paragraphs;
};
var sectionBreakSelectionIsTopLevel = (state) => {
  let found = false;
  let topLevel = true;
  state.doc.nodesBetween(state.selection.from, state.selection.to, (node, position) => {
    if (node.type.name !== "paragraph")
      return true;
    found = true;
    if (state.doc.resolve(position).depth !== 0)
      topLevel = false;
    return false;
  });
  return found && topLevel;
};
var rewriteSelectedSectionRecords = (rewrite, settle = () => new Map) => (state, dispatch) => {
  if (!sectionBreakSelectionIsTopLevel(state))
    return false;
  const selected = selectedParagraphs(state);
  if (selected.length === 0) {
    return false;
  }
  const replacements = new Map;
  for (const { node } of selected) {
    const current = sectionPropertiesOf(node);
    if (current !== null && !replacements.has(current)) {
      replacements.set(current, rewrite(current));
    }
  }
  const selectedPositions = new Set(selected.map(({ position }) => position));
  const corrections = [];
  state.doc.descendants((node, position) => {
    if (node.type.name !== "paragraph") {
      return true;
    }
    const current = sectionPropertiesOf(node);
    if (current === null) {
      if (selectedPositions.has(position)) {
        const minted = rewrite(null);
        if (minted !== null) {
          corrections.push({ position, properties: minted });
        }
      }
      return false;
    }
    if (replacements.has(current)) {
      const replacement = replacements.get(current) ?? null;
      if (replacement !== current) {
        corrections.push({ position, properties: replacement });
      }
    }
    return false;
  });
  if (corrections.length === 0) {
    return false;
  }
  if (dispatch) {
    const transaction = state.tr;
    for (const { position, properties } of corrections) {
      const paragraph = transaction.doc.nodeAt(position);
      if (paragraph) {
        transaction.setNodeMarkup(position, undefined, withSectionProperties(paragraph.attrs, properties));
      }
    }
    const carried = settle(transaction, state.doc);
    dispatch(markSectionBreakRemoval(transaction, state.doc, carried).scrollIntoView());
  }
  return true;
};
var setSectionBreakType = (breakType) => rewriteSelectedSectionRecords((current) => current === null ? mintSectionProperties(breakType) : { ...current, sectionStart: breakType });
var sectionBodyOf = (doc, finalSectionProperties) => {
  const read = [];
  const holders = new Map;
  doc.forEach((node) => {
    if (node.type.name !== "paragraph")
      return;
    const properties = sectionPropertiesOf(node);
    if (properties !== null)
      holders.set(properties, read.length);
    read.push({ paraId: node.attrs["paraId"], properties });
  });
  const content = read.map(({ paraId, properties }, index) => {
    const paragraph = { type: "paragraph", content: [] };
    if (typeof paraId === "string")
      paragraph.paraId = paraId;
    if (properties !== null && holders.get(properties) === index)
      paragraph.sectionProperties = properties;
    return paragraph;
  });
  return { content, finalSectionProperties };
};
var carrySectionReferences = (transaction, sourceDoc) => {
  const final = {};
  const restated = new Map;
  for (const op of sectionReferenceCarry({
    before: sectionBodyOf(sourceDoc, final),
    after: sectionBodyOf(transaction.doc, final)
  }))
    if (op.endpoint.type === "paragraph" && op.properties.type === "present")
      restated.set(idKey(op.endpoint.blockId), op.properties.value);
  const replaced = new Map;
  if (restated.size === 0)
    return replaced;
  transaction.doc.forEach((node) => {
    const paraId = node.attrs["paraId"];
    const current = sectionPropertiesOf(node);
    const next = typeof paraId === "string" ? restated.get(idKey(paraId)) : undefined;
    if (current !== null && next !== undefined)
      replaced.set(current, next);
  });
  const holders = [];
  transaction.doc.forEach((node, position) => {
    const current = sectionPropertiesOf(node);
    const next = current === null ? undefined : replaced.get(current);
    if (next !== undefined)
      holders.push({ position, properties: next });
  });
  for (const { position, properties } of holders) {
    const paragraph = transaction.doc.nodeAt(position);
    if (paragraph)
      transaction.setNodeMarkup(position, undefined, withSectionProperties(paragraph.attrs, properties));
  }
  return new Map([...replaced].map(([previous, next]) => [next, previous]));
};
var removeSectionBreakAtSelection = rewriteSelectedSectionRecords(() => null, carrySectionReferences);
function insertSectionBreakAtCursor(breakType) {
  return (state, dispatch) => {
    const { schema } = state;
    const paragraphType = schema.nodes["paragraph"];
    if (!paragraphType)
      return false;
    const { $from } = state.selection;
    const isTopLevel = $from.parent.isTextblock ? state.doc.resolve($from.before()).depth === 0 : $from.depth === 0;
    if (!isTopLevel)
      return false;
    if (dispatch) {
      const tr = state.tr;
      const sectionProperties = mintSectionProperties(breakType);
      let cursorPos;
      if ($from.parent.isTextblock) {
        const paraPos = $from.before();
        tr.split($from.pos);
        const firstPara = tr.doc.nodeAt(paraPos);
        if (firstPara) {
          tr.setNodeMarkup(paraPos, undefined, withSectionProperties(firstPara.attrs, sectionProperties));
        }
        cursorPos = tr.mapping.map($from.pos);
      } else {
        const pos = $from.pos;
        tr.insert(pos, paragraphType.create({ _sectionProperties: sectionProperties }));
        cursorPos = pos + 1;
      }
      tr.setSelection(TextSelection.create(tr.doc, cursorPos));
      dispatch(tr.scrollIntoView());
    }
    return true;
  };
}
var insertSectionBreakNextPage = insertSectionBreakAtCursor("nextPage");
var insertSectionBreakContinuous = insertSectionBreakAtCursor("continuous");
export {
  insertSectionBreakContinuous,
  insertSectionBreakNextPage,
  keepSectionBreaksOnSurvivingMarks,
  removeSectionBreakAtSelection,
  sectionBreakSelectionIsTopLevel,
  setSectionBreakType
};
