// src/compare/inline-provenance.ts
import { sliceText } from "@stll/utf8-boundaries";
import { sourceDocumentOf, styleResolverOf } from "../ai-edits/snapshot.js";
import { addTrackedDeletionMark } from "../prosemirror/addTrackedDeletionMark.js";
import {
  expectHyperlinkMarkAttrs,
  expectRunPropertyChangeMarkAttrs,
  expectTableCellAttrs,
  expectTableRowAttrs
} from "../prosemirror/attrs/index.js";
import { HYPHEN_ELEMENT_MARK_NAME } from "../prosemirror/conversion/hyphenTextCarriers.js";
import { getDocumentStyleResolver } from "../prosemirror/plugins/documentStyleState.js";
import {
  applyMarksToRunFormattingRepresentation,
  expandRunFormattingCarrier,
  runFormattingCarrierReviewText
} from "../prosemirror/runFormattingInlineCarriers.js";
import {
  readAuthoredRunFormatting,
  reconcileRunFormattingMarks
} from "../prosemirror/runFormattingReconciliation.js";
import {
  nearestParagraphRunStyleContext
} from "../prosemirror/runStyleFormatting.js";
import { isTableCellRetainedInReviewView } from "../prosemirror/tableCellRevisionVisibility.js";
import { canonicalJson } from "../utils/canonicalJson.js";
var isDeleted = (carrier) => carrier.representations.some(({ node }) => node.marks.some(({ type }) => type.name === "deletion"));
var hyperlinkOf = (node) => node.marks.find(({ type }) => type.name === "hyperlink");
var hyperlinkLinkOf = (node) => {
  const mark = hyperlinkOf(node);
  if (!mark)
    return;
  const { href, tooltip } = expectHyperlinkMarkAttrs(mark);
  return tooltip === undefined ? { href } : { href, tooltip };
};
var hyperlinkIdentity = (node) => {
  const mark = hyperlinkOf(node);
  if (!mark)
    return "null";
  const { href, tooltip } = expectHyperlinkMarkAttrs(mark);
  return canonicalJson({ href, tooltip });
};
var hyphenElementOf = (node) => node.marks.find(({ type }) => type.name === HYPHEN_ELEMENT_MARK_NAME);
var hyphenElementDiffers = (live, target) => live.isText && hyphenElementOf(live) === undefined !== (hyphenElementOf(target) === undefined);
var withHyphenElementOf = (target, marks, schema) => {
  const type = schema.marks[HYPHEN_ELEMENT_MARK_NAME];
  if (!type)
    return marks;
  const withoutElement = type.removeFromSet(marks);
  const element = hyphenElementOf(target);
  return element ? type.create(element.attrs).addToSet(withoutElement) : withoutElement;
};
var isInserted = (node) => node.marks.some(({ type }) => type.name === "insertion");
var isLinkableControl = (node) => node.type.name === "tab" || node.type.name === "hardBreak";
var carrierRepresentations = ({
  carrier,
  paragraph
}) => carrier.representations.map((representation) => ({
  ...representation,
  from: representation.position,
  to: representation.position + representation.node.nodeSize,
  paragraph
}));
var targetBlockIdLookup = (anchors) => {
  const ordered = Object.values(anchors).toSorted((left, right) => left.from - right.from || left.to - right.to);
  const active = [];
  let nextAnchor = 0;
  return ({
    position,
    nodeSize
  }) => {
    while (nextAnchor < ordered.length) {
      const anchor = ordered.at(nextAnchor);
      if (!anchor || anchor.from > position)
        break;
      active.push(anchor);
      nextAnchor++;
    }
    const end = position + nodeSize;
    let owner;
    for (let index = active.length - 1;index >= 0; index--) {
      const anchor = active[index];
      if (!anchor) {
        continue;
      }
      if (anchor.to < end) {
        active.splice(index, 1);
        continue;
      }
      if (anchor.from <= position && end <= anchor.to && (owner === undefined || anchor.to - anchor.from < owner.to - owner.from)) {
        owner = anchor;
      }
    }
    return owner?.id;
  };
};
var collectCarriers = ({
  doc,
  targetSnapshot
}) => {
  const carriers = [];
  const targetBlockIdAt = targetSnapshot ? targetBlockIdLookup(targetSnapshot.anchors) : undefined;
  let unanchoredTargetCarrier = false;
  const removedRowCells = new Set;
  const openParagraphs = [];
  doc.descendants((node, position) => {
    while ((openParagraphs.at(-1)?.end ?? Number.POSITIVE_INFINITY) <= position) {
      openParagraphs.pop();
    }
    if (node.type.name === "paragraph") {
      openParagraphs.push({ node, end: position + node.nodeSize });
    }
    if (node.type.name === "table" && node.childCount > 0) {
      let retainedRows = node.childCount;
      const removedRows = [];
      node.forEach((row, offset, index) => {
        if (expectTableRowAttrs(row).trDel != null) {
          retainedRows--;
          removedRows.push({ row, start: position + 1 + offset, index });
        }
      });
      if (retainedRows === 0)
        return false;
      let nextRetained = node.childCount;
      for (const { row, start, index } of removedRows.reverse()) {
        if (index + 1 < nextRetained && expectTableRowAttrs(node.child(index + 1)).trDel == null)
          nextRetained = index + 1;
        const firstSurvivingRow = nextRetained;
        row.forEach((cell, offset) => {
          if (index + expectTableCellAttrs(cell).rowspan <= firstSurvivingRow)
            removedRowCells.add(start + 1 + offset);
        });
      }
    }
    if (removedRowCells.has(position))
      return false;
    if ((node.type.name === "tableCell" || node.type.name === "tableHeader") && !isTableCellRetainedInReviewView(expectTableCellAttrs(node).cellMarker?.kind, "final")) {
      return false;
    }
    if (!node.isInline) {
      return true;
    }
    const carrier = expandRunFormattingCarrier(node, position);
    if (!carrier) {
      return !node.isAtom;
    }
    if (isDeleted(carrier)) {
      return false;
    }
    const targetBlockId = targetBlockIdAt?.({
      position,
      nodeSize: node.nodeSize
    });
    if (targetSnapshot && targetBlockId === undefined) {
      unanchoredTargetCarrier = true;
      return false;
    }
    carriers.push({
      carrier,
      paragraph: openParagraphs.at(-1)?.node ?? null,
      text: runFormattingCarrierReviewText(carrier),
      targetBlockId
    });
    return false;
  });
  return unanchoredTargetCarrier ? null : carriers;
};
var sameCarrierShape = (left, right) => {
  if (left.carrier.disposition !== right.carrier.disposition || left.text !== right.text) {
    return false;
  }
  const leftRepresentations = left.carrier.representations;
  const rightRepresentations = right.carrier.representations;
  return leftRepresentations.length === rightRepresentations.length && leftRepresentations.every((representation, index) => {
    const target = rightRepresentations.at(index);
    return target !== undefined && representation.role === target.role && representation.node.type === target.node.type;
  });
};
var LABEL_LENGTH = 24;
var VALUES_LENGTH = 120;
var isStreamMismatch = (value) => "mismatch" in value;
var carrierLabel = (carrier, offset) => carrier === undefined ? "nothing" : `${carrier.carrier.disposition} ${JSON.stringify(sliceText({
  text: carrier.text,
  units: "codeUnits",
  start: offset,
  end: offset + LABEL_LENGTH
}))}`;
var streamMismatch = ({
  live,
  target,
  liveOffset,
  targetOffset
}) => ({
  mismatch: `block ${target?.targetBlockId ?? "(none)"} expects ${carrierLabel(target, targetOffset)} and finds ${carrierLabel(live, liveOffset)}`
});
var matchCarrierStreams = ({
  live,
  target
}) => {
  const matched = [];
  let liveIndex = 0;
  let targetIndex = 0;
  let liveOffset = 0;
  let targetOffset = 0;
  const mismatchHere = () => streamMismatch({
    live: live.at(liveIndex),
    target: target.at(targetIndex),
    liveOffset,
    targetOffset
  });
  while (liveIndex < live.length || targetIndex < target.length) {
    const liveCarrier = live.at(liveIndex);
    const targetCarrier = target.at(targetIndex);
    if (!liveCarrier || !targetCarrier || targetCarrier.targetBlockId === undefined) {
      return mismatchHere();
    }
    const liveText = liveCarrier.text.slice(liveOffset);
    const targetText = targetCarrier.text.slice(targetOffset);
    const liveIsText = liveCarrier.carrier.disposition === "text-run";
    const targetIsText = targetCarrier.carrier.disposition === "text-run";
    if (!liveIsText || !targetIsText) {
      if (liveOffset !== 0 || targetOffset !== 0 || !sameCarrierShape(liveCarrier, targetCarrier)) {
        return mismatchHere();
      }
      const liveRepresentations = carrierRepresentations(liveCarrier);
      const targetRepresentations = carrierRepresentations(targetCarrier);
      for (const [index, liveRepresentation] of liveRepresentations.entries()) {
        const targetRepresentation = targetRepresentations.at(index);
        if (!targetRepresentation) {
          return mismatchHere();
        }
        matched.push({
          live: liveRepresentation,
          target: targetRepresentation,
          targetBlockId: targetCarrier.targetBlockId
        });
      }
      liveIndex++;
      targetIndex++;
      continue;
    }
    const sharedLength = Math.min(liveText.length, targetText.length);
    if (sharedLength === 0 || liveText.slice(0, sharedLength) !== targetText.slice(0, sharedLength)) {
      return mismatchHere();
    }
    const liveRepresentation = carrierRepresentations(liveCarrier).at(0);
    const targetRepresentation = carrierRepresentations(targetCarrier).at(0);
    if (!liveRepresentation || !targetRepresentation) {
      return mismatchHere();
    }
    matched.push({
      live: {
        ...liveRepresentation,
        from: liveRepresentation.from + liveOffset,
        to: liveRepresentation.from + liveOffset + sharedLength
      },
      target: {
        ...targetRepresentation,
        from: targetRepresentation.from + targetOffset,
        to: targetRepresentation.from + targetOffset + sharedLength
      },
      targetBlockId: targetCarrier.targetBlockId
    });
    liveOffset += sharedLength;
    targetOffset += sharedLength;
    if (liveOffset === liveCarrier.text.length) {
      liveIndex++;
      liveOffset = 0;
    }
    if (targetOffset === targetCarrier.text.length) {
      targetIndex++;
      targetOffset = 0;
    }
  }
  return matched;
};
var authoredFormattingAt = ({
  representation,
  styleResolver
}) => readAuthoredRunFormatting({
  context: nearestParagraphRunStyleContext(representation.paragraph, styleResolver),
  marks: representation.node.marks,
  styleResolver
});
var changeWithCurrentFormatting = ({
  change,
  formatting
}) => ({ ...change, currentFormatting: formatting });
var planInlineProvenance = ({
  state,
  targetSnapshot,
  originalRevisionIdSeed,
  maxRanges
}) => {
  const targetStyleResolver = styleResolverOf(targetSnapshot);
  if (!Number.isSafeInteger(maxRanges) || maxRanges < 0) {
    return { status: "budget-exceeded" };
  }
  const targetDocument = sourceDocumentOf(targetSnapshot);
  const liveCarriers = collectCarriers({ doc: state.doc });
  const targetCarriers = collectCarriers({
    doc: targetDocument,
    targetSnapshot
  });
  if (!liveCarriers || !targetCarriers) {
    return {
      status: "unalignable",
      detail: "authored run properties could not be aligned: a revised run lies outside every revised block"
    };
  }
  const matched = matchCarrierStreams({
    live: liveCarriers,
    target: targetCarriers
  });
  if (isStreamMismatch(matched)) {
    return {
      status: "unalignable",
      detail: `authored run properties could not be aligned: ${matched.mismatch}`
    };
  }
  const propertyChangeType = state.schema.marks["runPropertyChange"];
  const liveStyleResolver = getDocumentStyleResolver(state);
  const planned = [];
  for (const segment of matched) {
    const liveFormatting = authoredFormattingAt({
      representation: segment.live,
      styleResolver: liveStyleResolver
    });
    const targetFormatting = authoredFormattingAt({
      representation: segment.target,
      styleResolver: targetStyleResolver
    });
    const hyperlinkChange = hyperlinkIdentity(segment.live.node) === hyperlinkIdentity(segment.target.node) ? "unchanged" : "replace";
    const representationChange = hyphenElementDiffers(segment.live.node, segment.target.node);
    if (hyperlinkChange === "replace" && !segment.live.node.isText && !isLinkableControl(segment.live.node))
      return { status: "unalignable" };
    if (hyperlinkChange === "unchanged" && !representationChange && canonicalJson(liveFormatting) === canonicalJson(targetFormatting)) {
      continue;
    }
    const existingPropertyChange = propertyChangeType ? segment.live.node.marks.find((mark) => mark.type === propertyChangeType) : undefined;
    const propertyChange = existingPropertyChange && expectRunPropertyChangeMarkAttrs(existingPropertyChange).changes.length > 0 ? existingPropertyChange : undefined;
    if (propertyChange && expectRunPropertyChangeMarkAttrs(propertyChange).changes.some(({ info }) => info.id < originalRevisionIdSeed)) {
      return { status: "unalignable" };
    }
    if (!isInserted(segment.live.node) && !propertyChangeType) {
      return { status: "unalignable" };
    }
    planned.push({
      ...segment,
      formatting: targetFormatting,
      previousFormatting: liveFormatting,
      inserted: isInserted(segment.live.node),
      propertyChange,
      hyperlinkChange,
      representationChange
    });
  }
  if (planned.length > maxRanges) {
    return { status: "budget-exceeded" };
  }
  return { status: "planned", changes: planned };
};
var matchInlineProvenance = ({
  state,
  targetSnapshot,
  revisionStamp,
  originalRevisionIdSeed,
  author,
  maxRanges
}) => {
  const plan = planInlineProvenance({
    state,
    targetSnapshot,
    originalRevisionIdSeed,
    maxRanges
  });
  if (plan.status !== "planned")
    return plan;
  const propertyChangeType = state.schema.marks["runPropertyChange"];
  const liveStyleResolver = getDocumentStyleResolver(state);
  const transaction = state.tr;
  let nextRevisionId = revisionStamp.idSeed;
  const changedTargetBlockIds = new Set;
  for (const change of plan.changes.toReversed()) {
    const context = nearestParagraphRunStyleContext(change.live.paragraph, liveStyleResolver);
    const formattingMarks = reconcileRunFormattingMarks({
      authoredFormatting: change.formatting,
      context,
      node: change.live.node,
      styleResolver: liveStyleResolver
    });
    let marks = change.representationChange ? withHyphenElementOf(change.target.node, formattingMarks, state.schema) : formattingMarks;
    if (change.hyperlinkChange === "replace") {
      const hyperlinkType = state.schema.marks["hyperlink"];
      if (!hyperlinkType)
        return { status: "unalignable" };
      marks = hyperlinkType.removeFromSet(marks);
      const targetLink = hyperlinkOf(change.target.node);
      if (targetLink) {
        const { href, tooltip } = expectHyperlinkMarkAttrs(targetLink);
        marks = hyperlinkType.create({ href, tooltip }).addToSet(marks);
      }
    }
    if (!change.inserted && (change.hyperlinkChange === "replace" || change.representationChange)) {
      const insertionType = state.schema.marks["insertion"];
      const deletionType = state.schema.marks["deletion"];
      if (!insertionType || !deletionType)
        return { status: "unalignable" };
      if (propertyChangeType)
        marks = propertyChangeType.removeFromSet(marks);
      marks = insertionType.create({
        revisionId: nextRevisionId++,
        author,
        date: revisionStamp.date
      }).addToSet(marks);
      const rewritten = change.live.node.isText ? state.schema.text(state.doc.textBetween(change.live.from, change.live.to), marks) : change.live.node.type.create(change.live.node.attrs, null, marks);
      addTrackedDeletionMark({
        insertionPolicy: "preserve-pending",
        tr: transaction,
        from: change.live.from,
        to: change.live.to,
        mark: deletionType.create({
          revisionId: nextRevisionId++,
          author,
          date: revisionStamp.date
        })
      });
      transaction.insert(change.live.to, rewritten);
      changedTargetBlockIds.add(change.targetBlockId);
      continue;
    }
    if (!change.inserted && propertyChangeType) {
      if (change.propertyChange) {
        const attrs = expectRunPropertyChangeMarkAttrs(change.propertyChange);
        marks = propertyChangeType.create({
          ...change.propertyChange.attrs,
          changes: attrs.changes.map((entry) => changeWithCurrentFormatting({
            change: entry,
            formatting: change.formatting
          }))
        }).addToSet(formattingMarks);
      } else {
        const propertyChange = {
          type: "runPropertyChange",
          info: { id: nextRevisionId++, author, date: revisionStamp.date },
          ...Object.keys(change.previousFormatting).length > 0 ? { previousFormatting: change.previousFormatting } : {}
        };
        marks = propertyChangeType.create({ changes: [propertyChange] }).addToSet(formattingMarks);
      }
    }
    applyMarksToRunFormattingRepresentation({
      tr: transaction,
      representation: change.live,
      marks
    });
    changedTargetBlockIds.add(change.targetBlockId);
  }
  return {
    status: "matched",
    transaction,
    nextRevisionId,
    changedTargetBlockIds: [...changedTargetBlockIds],
    rangeCount: plan.changes.length
  };
};
var stretchLabel = ({ node, from, to, position }) => node.isText ? JSON.stringify(sliceText({
  text: (node.text ?? "").slice(from - position, to - position),
  units: "codeUnits",
  end: LABEL_LENGTH
})) : node.type.name;
var formattingDifference = (found, expected) => {
  const keys = [
    ...new Set([...Object.keys(found), ...Object.keys(expected)])
  ].filter((key) => canonicalJson(Reflect.get(found, key)) !== canonicalJson(Reflect.get(expected, key)));
  const values = (formatting) => sliceText({
    text: canonicalJson(Object.fromEntries(keys.map((key) => [key, Reflect.get(formatting, key)]))),
    units: "codeUnits",
    end: VALUES_LENGTH
  });
  return `${keys.join(", ")}: found ${values(found)}, expected ${values(expected)}`;
};
var authoredInlineProvenanceDifference = (actualSnapshot, expectedSnapshot) => {
  const actualCarriers = collectCarriers({
    doc: sourceDocumentOf(actualSnapshot),
    targetSnapshot: actualSnapshot
  });
  const expectedCarriers = collectCarriers({
    doc: sourceDocumentOf(expectedSnapshot),
    targetSnapshot: expectedSnapshot
  });
  if (!actualCarriers || !expectedCarriers)
    return "a run lies outside every block";
  const matched = matchCarrierStreams({
    live: actualCarriers,
    target: expectedCarriers
  });
  if (isStreamMismatch(matched))
    return matched.mismatch;
  const actualStyleResolver = styleResolverOf(actualSnapshot);
  const expectedStyleResolver = styleResolverOf(expectedSnapshot);
  for (const { live, target, targetBlockId } of matched) {
    const at = `block ${targetBlockId} at ${stretchLabel(target)}`;
    if (hyperlinkIdentity(live.node) !== hyperlinkIdentity(target.node))
      return `${at}: link found ${hyperlinkIdentity(live.node)}, expected ${hyperlinkIdentity(target.node)}`;
    if (hyphenElementDiffers(live.node, target.node))
      return `${at}: hyphen written as ${hyphenElementOf(live.node) ? "an element" : "text"}, expected as ${hyphenElementOf(target.node) ? "an element" : "text"}`;
    const found = authoredFormattingAt({
      representation: live,
      styleResolver: actualStyleResolver
    });
    const expected = authoredFormattingAt({
      representation: target,
      styleResolver: expectedStyleResolver
    });
    if (canonicalJson(found) !== canonicalJson(expected))
      return `${at}: run properties ${formattingDifference(found, expected)}`;
  }
  return;
};
var sameAuthoredInlineProvenance = (baseSnapshot, targetSnapshot) => authoredInlineProvenanceDifference(baseSnapshot, targetSnapshot) === undefined;
export {
  authoredInlineProvenanceDifference,
  hyperlinkLinkOf,
  hyphenElementOf,
  isLinkableControl,
  matchInlineProvenance,
  planInlineProvenance,
  sameAuthoredInlineProvenance
};
