// src/compare/inline-provenance-model.ts
import {
  applyDocumentOp,
  DOCUMENT_OP_TYPES,
  revisionIdDemand
} from "@stll/docx-core/ops";
import { expectHardBreakAttrs, expectTabAttrs } from "../prosemirror/attrs/index.js";
import { hyphenElementRunContent } from "../prosemirror/conversion/hyphenTextCarriers.js";
import { readModel } from "../types/documentModel.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import {
  hyperlinkLinkOf,
  hyphenElementOf,
  isLinkableControl
} from "./inline-provenance.js";
var formattingPatch = (previous, next) => {
  const before = new Map(Object.entries(previous));
  const after = new Map(Object.entries(next));
  const patch = {};
  for (const key of new Set([...before.keys(), ...after.keys()])) {
    if (canonicalJson(before.get(key)) === canonicalJson(after.get(key)))
      continue;
    Reflect.set(patch, key, after.get(key) ?? null);
  }
  return patch;
};
var characterGap = ({
  story,
  blockId,
  offset
}) => ({ story, blockId, offset });
var controlContentOf = (node) => {
  if (node.type.name === "tab") {
    const { positional } = expectTabAttrs(node);
    return { type: "tab", ...positional ? { positional } : {} };
  }
  const { sourceElement, breakType, clear } = expectHardBreakAttrs(node);
  if (sourceElement === "cr")
    return { type: "break", sourceElement: "cr" };
  return {
    type: "break",
    ...sourceElement === undefined ? {} : { sourceElement },
    ...breakType === undefined ? {} : { breakType },
    ...clear === undefined ? {} : { clear }
  };
};
var textContentOf = (text, hyphenElements) => hyphenElements ? hyphenElementRunContent(text) : [{ type: "text", text }];
var revisedContentOf = (target) => {
  const { node } = target;
  if (isLinkableControl(node))
    return [controlContentOf(node)];
  return textContentOf(node.textContent.slice(target.from - target.position, target.to - target.position), hyphenElementOf(node) !== undefined);
};
var linkOf = (link, run) => ({
  type: "hyperlink",
  ...link.href.startsWith("#") ? { anchor: link.href.slice(1) } : { href: link.href },
  ...link.tooltip === undefined ? {} : { tooltip: link.tooltip },
  children: [run]
});
var inlineProvenanceOperations = ({
  document,
  changes,
  addressAt,
  revisionStamp,
  author
}) => {
  const operations = [];
  let current = readModel(document);
  const changedTargetBlockIds = new Set;
  let nextRevisionId = revisionStamp.idSeed;
  let refusal;
  const stamp = () => ({
    id: nextRevisionId++,
    author,
    date: revisionStamp.date
  });
  const emit = (op) => {
    if (refusal !== undefined)
      return false;
    const applied = applyDocumentOp(current, op);
    if (applied.isErr()) {
      refusal = applied.error.message;
      return false;
    }
    current = applied.value.document;
    operations.push(op);
    return true;
  };
  const emitWithFreshIds = (op) => {
    const demand = revisionIdDemand(current, op);
    if (demand.isErr()) {
      refusal ??= demand.error.message;
      return false;
    }
    if (demand.value === 0)
      return emit(op);
    const newIds = {
      revision: Array.from({ length: demand.value }, () => nextRevisionId++)
    };
    return emit({ ...op, newIds });
  };
  for (const change of changes.toReversed()) {
    const fromAddress = addressAt(change.live.from);
    const toAddress = addressAt(change.live.to);
    if (fromAddress === null || toAddress === null)
      return {
        status: "unalignable",
        detail: "a formatted stretch has no text position in the story"
      };
    const from = characterGap(fromAddress);
    const to = characterGap(toAddress);
    let written;
    if (change.hyperlinkChange === "replace" || change.representationChange) {
      const run = {
        type: "run",
        ...Object.keys(change.formatting).length > 0 ? { formatting: change.formatting } : {},
        content: revisedContentOf(change.target)
      };
      const link = hyperlinkLinkOf(change.target.node);
      const content = link === undefined ? run : linkOf(link, run);
      written = emitWithFreshIds({
        type: DOCUMENT_OP_TYPES.DELETE_RANGE,
        from,
        to,
        ...change.inserted ? {} : { revision: stamp() }
      }) && emitWithFreshIds({
        type: DOCUMENT_OP_TYPES.INSERT_CONTENT,
        at: change.inserted ? from : to,
        slice: { content: [content], openStart: 0, openEnd: 0 },
        revision: stamp()
      });
    } else {
      const patch = formattingPatch(change.previousFormatting, change.formatting);
      written = Object.keys(patch).length === 0 || emitWithFreshIds({
        type: DOCUMENT_OP_TYPES.SET_RUN_PROPS,
        from,
        to,
        patch,
        ...change.inserted ? {} : { revision: stamp() }
      });
    }
    if (!written)
      return {
        status: "unalignable",
        detail: `run formatting cannot be written as document operations: ${refusal ?? "an operation was refused"}`
      };
    changedTargetBlockIds.add(change.targetBlockId);
  }
  return {
    status: "matched",
    operations,
    nextRevisionId,
    changedTargetBlockIds: [...changedTargetBlockIds]
  };
};
export {
  inlineProvenanceOperations
};
