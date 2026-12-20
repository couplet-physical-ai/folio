// src/prosemirror/plugins/documentNumbering.ts
import { panic } from "better-result";
import { Plugin } from "prosemirror-state";
import {
  AddMarkStep,
  DocAttrStep,
  RemoveMarkStep,
  ReplaceAroundStep,
  ReplaceStep
} from "prosemirror-transform";
import {
  getCachedNumberingMap
} from "../../docx/numberingParser.js";
import {
  completeNumberingForDoc,
  paragraphListReferences
} from "../listInstanceReferences.js";
import { createPluginKeyOwner } from "../pluginKeyOwner.js";
var documentNumberingKey = createPluginKeyOwner("documentNumbering");
var completedState = (definitions, doc) => {
  const completed = completeNumberingForDoc(definitions ?? undefined, doc);
  return {
    definitions,
    map: completed ? getCachedNumberingMap(completed) : null
  };
};
var isReplace = (step) => step instanceof ReplaceStep || step instanceof ReplaceAroundStep;
var leavesNumberingUnchanged = (step) => step instanceof AddMarkStep || step instanceof RemoveMarkStep || step instanceof DocAttrStep;
var definedInstances = new WeakMap;
var instancesDefinedBy = (definitions) => {
  if (definitions === null)
    return new Set;
  let defined = definedInstances.get(definitions);
  if (defined === undefined) {
    defined = new Set((definitions.nums ?? []).map(({ numId }) => numId));
    definedInstances.set(definitions, defined);
  }
  return defined;
};
var namesUndefinedInstance = (node, defined) => paragraphListReferences(node).some((numId) => !defined.has(numId));
var containsUndefinedReference = (node, from, to, defined) => {
  let found = false;
  node.nodesBetween(from, to, (child, pos) => {
    if (child.type.name !== "paragraph" || pos < from || pos + child.nodeSize > to || !namesUndefinedInstance(child, defined)) {
      return !found;
    }
    found = true;
    return false;
  });
  return found;
};
var changesNumberingInputs = (tr, defined) => tr.steps.some((step, index) => {
  if (leavesNumberingUnchanged(step))
    return false;
  if (!isReplace(step))
    return true;
  let insertsUndefinedReference = false;
  step.slice.content.descendants((node) => {
    if (!namesUndefinedInstance(node, defined))
      return !insertsUndefinedReference;
    insertsUndefinedReference = true;
    return false;
  });
  if (insertsUndefinedReference)
    return true;
  const before = tr.docs[index];
  if (before === undefined)
    return true;
  const fromParent = before.resolve(step.from).parent;
  const toParent = before.resolve(step.to).parent;
  if (fromParent !== toParent && (namesUndefinedInstance(fromParent, defined) || namesUndefinedInstance(toParent, defined))) {
    return true;
  }
  return containsUndefinedReference(before, step.from, step.to, defined);
});
var createDocumentNumberingPlugin = (definitions) => new Plugin({
  key: documentNumberingKey.createKey(),
  state: {
    init: (_config, state) => completedState(definitions ?? null, state.doc),
    apply: (tr, current, _oldState, state) => tr.docChanged && changesNumberingInputs(tr, instancesDefinedBy(current.definitions)) ? completedState(current.definitions, state.doc) : current
  }
});
var untrackedNumbering = new WeakMap;
var getDocumentNumberingForDoc = (doc) => {
  let untracked = untrackedNumbering.get(doc);
  if (!untracked) {
    untracked = completedState(null, doc);
    untrackedNumbering.set(doc, untracked);
  }
  return untracked.map;
};
var getDocumentNumbering = (state) => {
  const tracked = documentNumberingKey.getState(state);
  if (tracked) {
    return tracked.map;
  }
  if (documentNumberingKey.get(state) !== undefined)
    panic("Document numbering was read before its plugin applied: place the numbering plugin before the plugins that read it.");
  return getDocumentNumberingForDoc(state.doc);
};
var getPackageNumberingDefinitions = (state) => documentNumberingKey.getState(state)?.definitions ?? null;
var hasDocumentNumbering = (state) => documentNumberingKey.get(state) !== undefined;
var getStatedDocumentNumbering = (state) => {
  if (documentNumberingKey.get(state) === undefined) {
    return;
  }
  return getDocumentNumbering(state)?.definitions ?? null;
};
var getDocumentNumberingInstanceIds = (state) => {
  const numbering = getStatedDocumentNumbering(state);
  if (numbering === undefined) {
    return null;
  }
  return new Set(numbering?.nums.map(({ numId }) => numId) ?? []);
};
var withDocumentNumbering = (state, definitions) => {
  const previous = documentNumberingKey.get(state);
  const retained = state.plugins.filter((plugin) => plugin !== previous);
  return state.reconfigure({ plugins: retained }).reconfigure({
    plugins: [createDocumentNumberingPlugin(definitions), ...retained]
  });
};
export {
  createDocumentNumberingPlugin,
  getDocumentNumbering,
  getDocumentNumberingForDoc,
  getDocumentNumberingInstanceIds,
  getPackageNumberingDefinitions,
  getStatedDocumentNumbering,
  hasDocumentNumbering,
  withDocumentNumbering
};
