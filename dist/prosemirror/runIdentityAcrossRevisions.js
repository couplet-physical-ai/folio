// src/prosemirror/runIdentityAcrossRevisions.ts
import { panic } from "better-result";
import { Fragment, Mark } from "prosemirror-model";
import { expectHyperlinkMarkAttrs, expectRunIdentityMarkAttrs } from "./attrs/index.js";
import { INLINE_CONTENT_CONTROL_NODE_NAME } from "./extensions/nodes/SdtExtension.js";
import { RUN_IDENTITY_MARK_NAME } from "./runIdentity.js";
var REVISION_MARK_NAMES = new Set([
  "insertion",
  "deletion",
  "runPropertyChange"
]);
var SOURCE_CARRIER_MARK_NAMES = [RUN_IDENTITY_MARK_NAME, "hyperlink"];
var CARRIER_OWNERS = {
  [SOURCE_CARRIER_MARK_NAMES[0]]: {
    markName: SOURCE_CARRIER_MARK_NAMES[0],
    read: (mark) => {
      const attrs = expectRunIdentityMarkAttrs(mark);
      return { id: attrs.id, payloadKey: JSON.stringify({ ...attrs, id: 0 }) };
    }
  },
  [SOURCE_CARRIER_MARK_NAMES[1]]: {
    markName: SOURCE_CARRIER_MARK_NAMES[1],
    read: (mark) => {
      const attrs = expectHyperlinkMarkAttrs(mark);
      if (typeof attrs._docxHyperlinkIndex !== "number")
        return;
      return {
        id: attrs._docxHyperlinkIndex,
        payloadKey: JSON.stringify({ ...attrs, _docxHyperlinkIndex: 0 })
      };
    }
  }
};
var identityOf = (node, owner) => {
  const mark = node.marks.find((candidate) => candidate.type.name === owner.markName);
  if (!mark)
    return;
  const identity = owner.read(mark);
  return identity === undefined ? undefined : { mark, ...identity };
};
var revisionMarksOf = (node) => node.marks.filter((mark) => REVISION_MARK_NAMES.has(mark.type.name));
var continuesCarrier = ({
  left,
  right,
  bridged,
  owner
}) => {
  const leftIdentity = identityOf(left, owner);
  const rightIdentity = identityOf(right, owner);
  if (!leftIdentity || !rightIdentity || leftIdentity.mark.eq(rightIdentity.mark)) {
    return false;
  }
  return (bridged || !Mark.sameSet(revisionMarksOf(left), revisionMarksOf(right))) && leftIdentity.payloadKey === rightIdentity.payloadKey;
};
var continueIdentities = (nodes, owner, before) => {
  const renamed = new Map;
  let anchor = before?.anchor;
  let bridged = before?.bridged ?? false;
  let changed = false;
  const result = nodes.map((node) => {
    if (node.type.name === INLINE_CONTENT_CONTROL_NODE_NAME) {
      anchor = undefined;
      const children = [];
      node.forEach((child) => {
        children.push(child);
      });
      const continued = continueIdentities(children, owner);
      if (continued === children) {
        return node;
      }
      changed = true;
      return node.copy(Fragment.fromArray([...continued]));
    }
    const identity = identityOf(node, owner);
    if (!identity) {
      if (anchor && revisionMarksOf(node).length > 0) {
        bridged = true;
      } else {
        anchor = undefined;
      }
      return node;
    }
    const id = identity.id;
    let replacement = renamed.get(id);
    if (!replacement && anchor && continuesCarrier({ left: anchor, right: node, bridged, owner })) {
      replacement = identityOf(anchor, owner)?.mark;
      if (replacement) {
        renamed.set(id, replacement);
      }
    }
    const next = replacement ? node.mark(replacement.addToSet(node.marks)) : node;
    changed ||= next !== node;
    anchor = next;
    bridged = false;
    return next;
  });
  return changed ? result : nodes;
};
var continueSourceCarrierIdentitiesAcrossRevisions = (nodes) => {
  let continued = nodes;
  for (const markName of SOURCE_CARRIER_MARK_NAMES) {
    continued = continueIdentities(continued, CARRIER_OWNERS[markName]);
  }
  return continued;
};
var INSERTED_PARAGRAPH_MARK_KINDS = new Set([
  "ins",
  "moveTo"
]);
var endsWithInsertedMark = (node) => {
  if (node.type.name !== "paragraph")
    return false;
  const mark = node.attrs["pPrMark"];
  return typeof mark === "object" && mark !== null && "kind" in mark && INSERTED_PARAGRAPH_MARK_KINDS.has(mark.kind);
};
var childrenOf = (node) => {
  const children = [];
  node.forEach((child) => {
    children.push(child);
  });
  return children;
};
var continueAcrossInsertedMark = (previous, paragraph) => {
  const anchor = previous.lastChild;
  if (anchor === null)
    return paragraph;
  const original = childrenOf(paragraph);
  let continued = original;
  for (const markName of SOURCE_CARRIER_MARK_NAMES) {
    continued = continueIdentities(continued, CARRIER_OWNERS[markName], {
      anchor,
      bridged: true
    });
  }
  return continued === original ? paragraph : paragraph.copy(Fragment.fromArray([...continued]));
};
var continueSourceCarrierIdentitiesAcrossInsertedParagraphMarks = (blocks) => {
  let changed = false;
  const result = [];
  for (const block of blocks) {
    const next = continuedBlock(result.at(-1), block);
    changed ||= next !== block;
    result.push(next);
  }
  return changed ? result : blocks;
};
var continuedBlock = (previous, block, containers) => {
  let next = block;
  if (!block.isTextblock && !block.isLeaf && !block.inlineContent) {
    const known = containers?.get(block);
    if (known === undefined) {
      const children = childrenOf(block);
      const continued = continueSourceCarrierIdentitiesAcrossInsertedParagraphMarks(children);
      if (continued !== children)
        next = block.copy(Fragment.fromArray([...continued]));
      containers?.set(block, next);
    } else
      next = known;
  }
  if (previous !== undefined && next.type.name === "paragraph" && endsWithInsertedMark(previous)) {
    next = continueAcrossInsertedMark(previous, next);
  }
  return next;
};

class CarrierContinuationCache {
  last;
  containers = new WeakMap;
}
var continueSourceCarrierIdentitiesKeeping = (blocks, cache) => {
  const last = cache.last;
  const before = last?.blocks ?? [];
  const kept = last?.continued ?? [];
  let start = 0;
  while (start < blocks.length && start < before.length && blocks[start] === before[start])
    start += 1;
  let after = 0;
  while (after < blocks.length - start && after < before.length - start && blocks[blocks.length - 1 - after] === before[before.length - 1 - after])
    after += 1;
  const shift = before.length - blocks.length;
  const continued = kept.slice(0, start);
  for (let index = start;index < blocks.length; index += 1) {
    const at = index + shift;
    if (index >= blocks.length - after && continued[index - 1] === (at === 0 ? undefined : kept[at - 1])) {
      for (let rest = at;rest < kept.length; rest += 1)
        continued.push(kept[rest] ?? panic("Missing continued block"));
      break;
    }
    continued.push(continuedBlock(continued[index - 1], blocks[index] ?? panic("Missing block"), cache.containers));
  }
  cache.last = { blocks, continued };
  return continued;
};
export {
  CarrierContinuationCache,
  SOURCE_CARRIER_MARK_NAMES,
  continueSourceCarrierIdentitiesAcrossInsertedParagraphMarks,
  continueSourceCarrierIdentitiesAcrossRevisions,
  continueSourceCarrierIdentitiesKeeping
};
