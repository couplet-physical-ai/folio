// src/compare/section-boundary-properties.ts
import {
  DOCUMENT_OP_TYPES
} from "@stll/docx-core/ops";
import { sectionReferenceHistory } from "../docx/sectionReferenceHistory.js";
import { expectParagraphAttrs } from "../prosemirror/attrs/index.js";
import { canonicalJson } from "../utils/canonicalJson.js";
var withoutChangeHistory = (properties) => {
  const { propertyChanges: _propertyChanges, ...result } = properties;
  return result;
};
var NOT_SECTION_TOPOLOGY = new Set([
  "preservedBlock",
  "blockBookmarkBoundary",
  "blockCommentRangeBoundary",
  "blockMoveRangeBoundary"
]);
var describeChild = (child) => {
  if (child === undefined)
    return "nothing";
  return child.type === "paragraph" ? "a paragraph" : `a ${child.nodeType}`;
};
var topologyDifference = (current, target) => {
  const index = current.findIndex((child, at) => {
    const other = target[at];
    if (other === undefined || child.type !== other.type)
      return true;
    return child.type === "other" && other.type === "other" && child.nodeType !== other.nodeType;
  });
  const at = index === -1 ? current.length : index;
  return `section boundary topology differs: ${String(current.length)} topology entries against ${String(target.length)}, first differing at entry ${String(at)} (${describeChild(current[at])} against ${describeChild(target[at])})`;
};
var boundaryChildrenOf = (document) => {
  const children = [];
  let hasChangeHistory = false;
  document.forEach((node, position) => {
    if (node.type.name !== "paragraph") {
      if (NOT_SECTION_TOPOLOGY.has(node.type.name))
        return;
      children.push({ type: "other", nodeType: node.type.name });
      return;
    }
    const attrs = expectParagraphAttrs(node);
    const sectionProperties = attrs._sectionProperties;
    if (sectionProperties?.propertyChanges !== undefined) {
      hasChangeHistory = true;
      return;
    }
    children.push({
      type: "paragraph",
      paragraph: {
        position,
        paraId: attrs.paraId ?? undefined,
        text: node.textContent,
        sectionProperties
      }
    });
  });
  return hasChangeHistory ? null : children;
};
var compareSectionBoundaryProperties = ({
  current,
  target,
  mapTargetProperties
}) => {
  const currentChildren = boundaryChildrenOf(current);
  const targetChildren = boundaryChildrenOf(target);
  if (!currentChildren || !targetChildren) {
    return {
      status: "unalignable",
      detail: "section boundary revision history is unsupported"
    };
  }
  if (currentChildren.length !== targetChildren.length) {
    return {
      status: "unalignable",
      detail: topologyDifference(currentChildren, targetChildren)
    };
  }
  const changes = [];
  for (const [index, currentChild] of currentChildren.entries()) {
    const targetChild = targetChildren[index];
    if (!targetChild || currentChild.type !== targetChild.type) {
      return {
        status: "unalignable",
        detail: topologyDifference(currentChildren, targetChildren)
      };
    }
    if (currentChild.type === "other" && targetChild.type === "other") {
      if (currentChild.nodeType !== targetChild.nodeType) {
        return {
          status: "unalignable",
          detail: topologyDifference(currentChildren, targetChildren)
        };
      }
      continue;
    }
    if (currentChild.type !== "paragraph" || targetChild.type !== "paragraph") {
      return {
        status: "unalignable",
        detail: topologyDifference(currentChildren, targetChildren)
      };
    }
    const currentParagraph = currentChild.paragraph;
    const targetParagraph = targetChild.paragraph;
    if (currentParagraph.text !== targetParagraph.text) {
      return {
        status: "unalignable",
        detail: `retained paragraph text differs at topology entry ${String(index)} (${String(currentParagraph.text.length)} characters against ${String(targetParagraph.text.length)})`
      };
    }
    const currentProperties = currentParagraph.sectionProperties;
    const targetProperties = targetParagraph.sectionProperties;
    if (currentProperties === undefined || targetProperties === undefined) {
      if (currentProperties !== targetProperties) {
        return {
          status: "unalignable",
          detail: `section endpoint presence differs at topology entry ${String(index)} (${currentProperties === undefined ? "no section break" : "a section break"} against ${targetProperties === undefined ? "no section break" : "a section break"})`
        };
      }
      continue;
    }
    const currentWithoutHistory = withoutChangeHistory(currentProperties);
    const mappedTarget = mapTargetProperties ? mapTargetProperties(targetProperties) : targetProperties;
    if (mappedTarget === null)
      return {
        status: "unalignable",
        detail: "section references cannot be mapped"
      };
    const targetWithoutHistory = withoutChangeHistory(mappedTarget);
    if (canonicalJson(currentWithoutHistory) === canonicalJson(targetWithoutHistory))
      continue;
    changes.push({
      position: currentParagraph.position,
      current: currentWithoutHistory,
      target: targetWithoutHistory
    });
  }
  return { status: "matched", changes };
};
var boundaryParagraphEntriesOf = (document) => {
  const children = boundaryChildrenOf(document);
  if (!children)
    return null;
  return children.flatMap((child) => child.type === "paragraph" ? [child.paragraph] : []);
};
var hasSectionEndpoint = (document) => {
  let found = false;
  document.forEach((node) => {
    if (node.type.name === "paragraph" && expectParagraphAttrs(node)._sectionProperties !== undefined) {
      found = true;
    }
  });
  return found;
};
var planSectionBoundaryUpdates = ({
  accepted,
  target,
  originalRevisionIdSeed,
  maxRanges,
  mapTargetProperties,
  sourceOf
}) => {
  const reviewed = boundaryParagraphEntriesOf(accepted);
  const targets = boundaryParagraphEntriesOf(target);
  if (!reviewed || !targets) {
    return {
      status: "unalignable",
      detail: "section boundary revision history is unsupported"
    };
  }
  if (reviewed.length !== targets.length) {
    return {
      status: "unalignable",
      detail: `retained paragraph count differs (${String(reviewed.length)} against ${String(targets.length)})`
    };
  }
  const updates = [];
  for (const [index, reviewedParagraph] of reviewed.entries()) {
    const targetParagraph = targets[index];
    if (!targetParagraph || reviewedParagraph.text !== targetParagraph.text) {
      return {
        status: "unalignable",
        detail: `retained paragraph text differs at ${index}`
      };
    }
    if (targetParagraph.sectionProperties === undefined) {
      if (reviewedParagraph.sectionProperties !== undefined) {
        return {
          status: "unalignable",
          detail: `section endpoint presence differs at paragraph ${String(index)} (a section break against no section break)`
        };
      }
      continue;
    }
    const targetProperties = withoutChangeHistory(targetParagraph.sectionProperties);
    if (reviewedParagraph.sectionProperties !== undefined && canonicalJson(withoutChangeHistory(reviewedParagraph.sectionProperties)) === canonicalJson(targetProperties)) {
      continue;
    }
    const source = sourceOf(reviewedParagraph);
    if (source.status === "missing")
      return { status: "unalignable", detail: source.detail };
    const currentProperties = source.sectionProperties;
    const marker = source.pPrMark;
    if ((marker?.kind === "ins" || marker?.kind === "moveTo") && marker.info.id >= originalRevisionIdSeed) {
      if (currentProperties !== undefined) {
        return {
          status: "unalignable",
          detail: "inserted endpoint already has section properties"
        };
      }
      const staged = mapTargetProperties({
        kind: "inserted",
        current: undefined,
        target: targetProperties
      });
      if (!staged || staged.kind !== "inserted") {
        return {
          status: "unalignable",
          detail: "inserted section references cannot be mapped"
        };
      }
      updates.push({ key: source.key, target: staged.target });
      continue;
    }
    if (currentProperties === undefined || currentProperties.propertyChanges !== undefined) {
      return {
        status: "unalignable",
        detail: "retained endpoint cannot carry a section change"
      };
    }
    const staged = mapTargetProperties({
      kind: "retained",
      current: withoutChangeHistory(currentProperties),
      target: targetProperties
    });
    if (!staged || staged.kind !== "retained") {
      return {
        status: "unalignable",
        detail: "retained section references cannot be mapped"
      };
    }
    updates.push({
      key: source.key,
      previous: staged.previous,
      target: staged.target
    });
  }
  if (updates.length > maxRanges)
    return { status: "budget-exceeded" };
  return { status: "matched", updates };
};
var stagedBoundaryProperties = ({
  update,
  id,
  author,
  date
}) => {
  const previousReferences = update.previous === undefined ? {} : sectionReferenceHistory({
    previous: update.previous,
    target: update.target
  });
  return {
    ...update.target,
    propertyChanges: [
      {
        type: "sectionPropertyChange",
        info: { id, author, date },
        ...update.previous === undefined ? {} : { previousProperties: update.previous },
        ...previousReferences !== undefined && { previousReferences },
        currentProperties: update.target
      }
    ]
  };
};
var stageSectionBoundaryOperations = ({
  document,
  accepted,
  target,
  originalRevisionIdSeed,
  revisionStamp,
  author,
  maxRanges,
  mapTargetProperties
}) => {
  if (!Number.isSafeInteger(maxRanges) || maxRanges < 0)
    return { status: "budget-exceeded" };
  if (!hasSectionEndpoint(target))
    return {
      status: "matched",
      operations: [],
      nextRevisionId: revisionStamp.idSeed
    };
  const paragraphs = new Map;
  for (const block of document.package.document.content) {
    if (block.type !== "paragraph" || block.paraId === undefined)
      continue;
    const key = block.paraId.toUpperCase();
    const existing = paragraphs.get(key);
    if (existing)
      existing.push(block);
    else
      paragraphs.set(key, [block]);
  }
  const plan = planSectionBoundaryUpdates({
    accepted: accepted(),
    target,
    originalRevisionIdSeed,
    maxRanges,
    mapTargetProperties,
    sourceOf: (paragraph) => {
      const found = paragraph.paraId === undefined ? [] : paragraphs.get(paragraph.paraId.toUpperCase()) ?? [];
      const [current] = found;
      if (current === undefined || current.paraId === undefined)
        return { status: "missing", detail: "boundary has no source position" };
      if (found.length > 1)
        return {
          status: "missing",
          detail: "boundary paragraph id is ambiguous"
        };
      return {
        status: "found",
        key: { paraId: current.paraId, order: paragraph.position },
        sectionProperties: current.sectionProperties,
        pPrMark: current.pPrMark
      };
    }
  });
  if (plan.status !== "matched")
    return plan;
  let nextRevisionId = revisionStamp.idSeed;
  const operations = plan.updates.toSorted((left, right) => right.key.order - left.key.order).map((update) => ({
    type: DOCUMENT_OP_TYPES.SET_SECTION_ENDPOINT,
    endpoint: { type: "paragraph", blockId: update.key.paraId },
    properties: {
      type: "present",
      value: stagedBoundaryProperties({
        update,
        id: nextRevisionId++,
        author,
        date: revisionStamp.date
      })
    }
  }));
  return { status: "matched", operations, nextRevisionId };
};
export {
  compareSectionBoundaryProperties,
  stageSectionBoundaryOperations
};
