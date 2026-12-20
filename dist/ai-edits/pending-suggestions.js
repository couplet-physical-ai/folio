// src/ai-edits/pending-suggestions.ts
import { panic } from "better-result";
import {
  withoutPendingSuggestions
} from "@stll/docx-core/ops";
import {
  FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
  parseFolioDocumentOperationBatch
} from "../document-operations.js";
import {
  expectParagraphAttrs,
  expectTrackedChangeMarkAttrs
} from "../prosemirror/attrs/index.js";
import { storyConversionOptions } from "../prosemirror/conversion/storyConversionOptions.js";
import { toProseDoc } from "../prosemirror/conversion/toProseDoc.js";
import { getDocumentStyleResolver } from "../prosemirror/plugins/documentStyleState.js";
import { createStyleResolver } from "../prosemirror/styles/styleResolver.js";
import { getSuggestionRanges } from "../prosemirror/suggestionQueries.js";
import { getFolioParaIdFromBlockId } from "../types/block-id.js";
import { canonicalJson } from "../utils/canonicalJson.js";
import { persistedBlock } from "./block-identity.js";
import {
  buildCleanBlockText,
  isOmittedFromSavedSuggestionText
} from "./clean-text.js";
import { noteReferenceOf } from "./note-references.js";
import {
  createFolioAIEditSnapshotWithStyleResolver,
  createFolioAITextRangeHandle,
  hashFolioAIBlockText,
  sourceDocumentOf
} from "./snapshot.js";
var FOLIO_PENDING_SUGGESTION_VERSION = 1;
var createPendingSuggestionSourceSnapshot = (document, commentIds) => {
  const saved = withoutPendingSuggestions(document, { commentIds }).unwrap();
  const { styles, theme, numbering } = saved.package;
  const doc = toProseDoc(saved, storyConversionOptions({ styles, theme, numbering }));
  return createFolioAIEditSnapshotWithStyleResolver(doc, styles === undefined ? null : createStyleResolver(styles));
};
var isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
var operationBlockId = (operation) => {
  switch (operation.type) {
    case "replaceRange":
    case "commentOnRange":
    case "formatRange":
      return operation.range.blockId;
    default:
      return operation.blockId;
  }
};
var operationOnBlock = (operation, blockId, shift) => {
  switch (operation.type) {
    case "replaceRange":
    case "commentOnRange":
    case "formatRange":
      return {
        ...operation,
        range: {
          ...operation.range,
          blockId,
          startOffset: operation.range.startOffset + shift,
          endOffset: operation.range.endOffset + shift
        }
      };
    case "splitBlock":
      return { ...operation, blockId, offset: operation.offset + shift };
    default:
      return { ...operation, blockId };
  }
};
var finalSurvivor = (survivors, paraId) => {
  let current = paraId;
  const seen = new Set;
  for (let next = survivors.get(current);next !== undefined; next = survivors.get(current)) {
    if (seen.has(next))
      return panic("Paragraph absorptions form a cycle", { paraId });
    seen.add(current);
    current = next;
  }
  return current;
};
var reanchoredRecord = ({
  record,
  survivors,
  before,
  after
}) => {
  const { suggestionId, anchor: recorded } = record;
  const { paraId } = recorded;
  if (paraId === null)
    return panic("Only a record with a paragraph id is absorbed", {
      suggestionId
    });
  const survivor = finalSurvivor(survivors, paraId);
  let shift = null;
  let text = "";
  for (const { id } of before?.blocks ?? []) {
    if (id !== survivor && !(survivors.has(id) && finalSurvivor(survivors, id) === survivor))
      continue;
    if (id === paraId)
      shift = text.length;
    text += before?.anchors[id]?.text ?? "";
  }
  const anchor = after?.anchors[survivor];
  if (!anchor || shift === null || anchor.text !== text || paraId !== survivor && !before?.anchors[paraId]?.text)
    return null;
  return {
    ...record,
    operation: operationOnBlock(record.operation, survivor, shift),
    anchor: {
      blockId: survivor,
      paraId: survivor,
      originalTextHash: anchor.textHash,
      ...recorded.selectedTextHash !== undefined && {
        selectedTextHash: recorded.selectedTextHash
      },
      ...recorded.startOffset !== undefined && {
        startOffset: recorded.startOffset + shift
      },
      ...recorded.endOffset !== undefined && {
        endOffset: recorded.endOffset + shift
      }
    }
  };
};
var containerKey = ({
  containerPath = [],
  table
}) => canonicalJson({
  containerPath,
  cell: table === undefined ? null : [table.tableIndex, table.rowIndex, table.cellIndex]
});
var suggestionSnapshot = (state) => createFolioAIEditSnapshotWithStyleResolver(state.doc, getDocumentStyleResolver(state));
var savedPositionMap = ({
  state,
  saved,
  absorptions
}) => {
  const savedDoc = sourceDocumentOf(saved);
  const owners = new Map;
  for (const block of saved.blocks) {
    const anchor = saved.anchors[block.id];
    if (anchor === undefined)
      continue;
    const node = savedDoc.nodeAt(anchor.from);
    if (node?.type.name !== "paragraph")
      continue;
    const paraId = expectParagraphAttrs(node).paraId?.toUpperCase();
    if (paraId)
      owners.set(paraId, owners.has(paraId) ? null : { block, anchor });
  }
  const survivors = new Map(absorptions.map(({ absorbed, survivor }) => [
    absorbed.toUpperCase(),
    survivor.toUpperCase()
  ]));
  const segments = new Map;
  state.doc.descendants((node, start) => {
    if (node.type.name !== "paragraph")
      return true;
    const paraId = expectParagraphAttrs(node).paraId?.toUpperCase();
    if (!paraId)
      return true;
    const survivor = finalSurvivor(survivors, paraId);
    if (!owners.get(survivor))
      return true;
    const { text, offsets } = buildCleanBlockText(node, start, {
      fieldResults: "text",
      view: "saved-without-suggestions"
    });
    const segment = { start, text, offsets };
    const group = segments.get(survivor);
    if (group === undefined)
      segments.set(survivor, [segment]);
    else
      group.push(segment);
    return true;
  });
  const verified = new Map;
  for (const [id, group] of segments) {
    const paragraph = owners.get(id);
    if (!paragraph || group.map(({ text }) => text).join("") !== paragraph.anchor.text)
      continue;
    let offset = 0;
    for (const segment of group) {
      verified.set(segment.start, { ...paragraph, offset, segment });
      offset += segment.text.length;
    }
  }
  return (position) => {
    const at = state.doc.resolve(position);
    for (let depth = at.depth;depth > 0; depth--) {
      if (at.node(depth).type.name !== "paragraph")
        continue;
      const mapped = verified.get(at.before(depth));
      if (mapped === undefined)
        return null;
      const { segment, offset, block, anchor } = mapped;
      const index = segment.offsets.findIndex((source) => source >= position);
      return {
        block,
        anchor,
        offset: offset + (index < 0 ? segment.text.length : index)
      };
    }
    return null;
  };
};
var currentSplitRecord = ({
  record,
  state,
  savedPosition
}) => {
  const { operation, suggestionId, splitRevisionId } = record;
  if (operation.type !== "splitBlock" || splitRevisionId === undefined)
    return null;
  const ends = [];
  state.doc.descendants((node, position) => {
    if (ends.length > 0)
      return false;
    if (node.type.name !== "paragraph")
      return true;
    const mark = expectParagraphAttrs(node).pPrMark;
    if (mark?.kind === "ins" && mark.info.id === splitRevisionId && mark.info.suggestionId === suggestionId)
      ends.push(position + node.nodeSize - 1);
    return false;
  });
  const end = ends.at(0);
  if (end === undefined)
    return null;
  const paragraph = savedPosition(end);
  if (paragraph === null)
    return null;
  const { block, anchor, offset } = paragraph;
  if (offset === 0 || offset >= anchor.text.length)
    return null;
  return {
    ...record,
    operation: { ...operation, blockId: block.id, offset },
    anchor: {
      blockId: block.id,
      paraId: getFolioParaIdFromBlockId(block.id),
      originalTextHash: anchor.textHash
    }
  };
};
var rangeProposal = ({
  record,
  blockId,
  saved: { text, textHash },
  from,
  to,
  replace,
  id,
  comment
}) => {
  const { operation } = record;
  const common = {
    id,
    ...operation.suggestionId === undefined && id === record.suggestionId ? {} : { suggestionId: record.suggestionId },
    ...operation.severity === undefined ? {} : { severity: operation.severity },
    ...operation.area === undefined ? {} : { area: operation.area },
    ...comment === undefined ? {} : { comment }
  };
  const anchor = {
    blockId,
    paraId: getFolioParaIdFromBlockId(blockId),
    originalTextHash: textHash
  };
  if (text === "")
    return {
      ...record,
      operation: { ...common, type: "replaceBlock", blockId, text: replace },
      anchor
    };
  let start = from;
  let end = to;
  let written = replace;
  if (start === end && start > 0) {
    const before = Array.from(text.slice(0, start)).at(-1) ?? "";
    start -= before.length;
    written = before + written;
  } else if (start === end) {
    const [after = ""] = text.slice(end);
    end += after.length;
    written += after;
  }
  const range = createFolioAITextRangeHandle({
    blockId,
    text,
    startOffset: start,
    endOffset: end
  });
  if (range === null)
    return null;
  return {
    ...record,
    operation: { ...common, type: "replaceRange", range, replace: written },
    anchor: {
      ...anchor,
      selectedTextHash: range.selectedTextHash,
      startOffset: start,
      endOffset: end
    }
  };
};
var proposesText = ({ type }) => type === "replaceBlock" || type === "deleteBlock" || type === "replaceInBlock" || type === "replaceRange";
var proposedComment = (operation) => operation.type === "replaceBlock" || operation.type === "replaceInBlock" || operation.type === "replaceRange" ? operation.comment : undefined;
var currentTextRecords = ({
  records,
  state,
  savedPosition
}) => {
  const [record] = records;
  if (record === undefined || !records.every(({ operation }) => proposesText(operation)))
    return null;
  const { suggestionId } = record;
  const pieces = [];
  state.doc.descendants((node, from) => {
    if (!node.isInline)
      return true;
    const owned = new Set(node.marks.flatMap((mark) => {
      const { name } = mark.type;
      return (name === "insertion" || name === "deletion") && expectTrackedChangeMarkAttrs(mark).suggestionId === suggestionId ? [name] : [];
    }));
    let owner = null;
    if (owned.has("deletion"))
      owner = "deletion";
    else if (owned.has("insertion"))
      owner = "insertion";
    pieces.push({
      from,
      to: from + node.nodeSize,
      text: node.isText ? node.text ?? "" : "",
      owner
    });
    return false;
  });
  const spans = new Map;
  for (const [index, piece] of pieces.entries()) {
    if (piece.owner === null)
      continue;
    const at = savedPosition(piece.from);
    if (at === null)
      return null;
    const span = spans.get(at.block.id);
    if (span === undefined)
      spans.set(at.block.id, { first: index, last: index });
    else
      span.last = index;
  }
  const ids = records.map(({ operation }) => operation.id);
  const nextId = (position) => {
    const known = ids[position];
    if (known !== undefined)
      return known;
    let suffix = position + 1;
    while (ids.includes(`${record.operation.id}-${String(suffix)}`))
      suffix += 1;
    const id = `${record.operation.id}-${String(suffix)}`;
    ids.push(id);
    return id;
  };
  const current = [];
  for (const { first, last } of spans.values()) {
    const start = pieces[first];
    const end = pieces[last];
    if (start === undefined || end === undefined)
      return null;
    const fromPosition = savedPosition(start.from);
    const toPosition = savedPosition(end.to);
    if (fromPosition === null || toPosition === null || fromPosition.block.id !== toPosition.block.id)
      return null;
    const { block, anchor, offset: from } = fromPosition;
    const to = Math.max(from, toPosition.offset);
    let replace = "";
    for (const piece of pieces.slice(first, last + 1)) {
      if (piece.owner === "insertion")
        replace += piece.text;
      if (piece.owner !== null)
        continue;
      const kept = state.doc.nodeAt(piece.from);
      if (kept === null || isOmittedFromSavedSuggestionText(kept))
        continue;
      if (savedPosition(piece.from)?.block.id !== block.id)
        continue;
      if (!kept.isText || noteReferenceOf(kept) !== null)
        return null;
      replace += piece.text;
    }
    if (from === to && replace === "")
      continue;
    const position = current.length;
    const source = records[position] ?? record;
    const proposal = rangeProposal({
      record: source,
      blockId: block.id,
      saved: anchor,
      from,
      to,
      replace,
      id: nextId(position),
      comment: position < records.length ? proposedComment(source.operation) : undefined
    });
    if (proposal === null)
      return null;
    current.push(proposal);
  }
  return current.length === 0 ? null : current;
};
var placedRecord = ({
  record,
  live,
  saved,
  ranges
}) => {
  const { operation } = record;
  if (operation.type !== "insertAfterBlock" && operation.type !== "insertBeforeBlock")
    return null;
  const savedIds = new Set(saved.blocks.map(({ id }) => id));
  const isOwn = ({ id }) => {
    const anchor = live.anchors[id];
    if (anchor === undefined)
      return false;
    return savedIds.has(id) ? ranges.some(({ from, to }) => from <= anchor.from + 1 && anchor.to - 1 <= to) : ranges.some(({ from, to }) => from < anchor.to && anchor.from < to);
  };
  const index = live.blocks.findIndex(isOwn);
  const placed = live.blocks.at(index);
  if (index < 0 || placed === undefined)
    return null;
  const container = containerKey(placed);
  const besideIn = (step) => {
    let crossesProposal = false;
    for (let at = index + step;at >= 0 && at < live.blocks.length; at += step) {
      const block = live.blocks.at(at);
      if (block === undefined || containerKey(block) !== container)
        break;
      if (isOwn(block))
        continue;
      if (savedIds.has(block.id))
        return { block, crossesProposal };
      crossesProposal = true;
    }
    return;
  };
  const next = besideIn(1);
  const previous = besideIn(-1);
  const before = next !== undefined && (!next.crossesProposal || previous?.crossesProposal !== false);
  const neighbour = before ? next.block : previous?.block;
  const anchor = neighbour === undefined ? undefined : saved.anchors[neighbour.id];
  if (neighbour === undefined || anchor === undefined)
    return null;
  return {
    ...record,
    operation: {
      ...operation,
      type: before ? "insertBeforeBlock" : "insertAfterBlock",
      blockId: neighbour.id,
      ...operation.precondition !== undefined && {
        precondition: { blockTextHash: anchor.textHash }
      }
    },
    anchor: {
      blockId: neighbour.id,
      paraId: getFolioParaIdFromBlockId(neighbour.id),
      originalTextHash: anchor.textHash
    }
  };
};
var retiredRecord = (record) => {
  const { splitRevisionId: _, ...rest } = record;
  return { ...rest, retired: "anchorRemoved" };
};
var storyFromUnknown = (value) => {
  if (!isObject(value))
    return null;
  switch (value["type"]) {
    case "main":
      return { type: "main" };
    case "header":
    case "footer":
      return typeof value["relationshipId"] === "string" ? { type: value["type"], relationshipId: value["relationshipId"] } : null;
    case "footnote":
    case "endnote":
      return typeof value["noteId"] === "number" && Number.isSafeInteger(value["noteId"]) ? { type: value["type"], noteId: value["noteId"] } : null;
    default:
      return null;
  }
};
var fingerprintOf = (snapshot, story) => hashFolioAIBlockText(canonicalJson([
  story,
  snapshot.blocks.map((block) => [
    persistedBlock(block),
    snapshot.anchors[block.id]?.structuralBoundaryHash
  ])
]));
var paraIdCountsOf = (snapshot) => {
  const counts = new Map;
  sourceDocumentOf(snapshot).descendants((node) => {
    const paraId = node.attrs["paraId"];
    if (node.type.name === "paragraph" && typeof paraId === "string") {
      counts.set(paraId, (counts.get(paraId) ?? 0) + 1);
    }
  });
  return counts;
};
var recordKey = (record) => canonicalJson([record.story, record.suggestionId, record.operation.id]);
var retirementFromUnknown = (value) => {
  switch (value) {
    case undefined:
      return;
    case "anchorRemoved":
      return "anchorRemoved";
    default:
      return null;
  }
};
var parseRecord = (value) => {
  if (!isObject(value) || !isObject(value["anchor"]))
    return null;
  const story = storyFromUnknown(value["story"]);
  const anchor = value["anchor"];
  if (story === null || typeof value["suggestionId"] !== "string" || typeof value["author"] !== "string" || value["provenance"] !== "suggested" || typeof value["sourceDocumentFingerprint"] !== "string" || value["commentId"] !== undefined && (typeof value["commentId"] !== "number" || !Number.isSafeInteger(value["commentId"])) || typeof anchor["blockId"] !== "string" || anchor["paraId"] !== null && typeof anchor["paraId"] !== "string" || typeof anchor["originalTextHash"] !== "string") {
    return null;
  }
  const retired = retirementFromUnknown(value["retired"]);
  if (retired === null)
    return null;
  let operation;
  try {
    const batch = parseFolioDocumentOperationBatch({
      version: FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
      operations: [value["operation"]],
      mode: "suggested"
    });
    const parsed = batch.operations.at(0);
    if (!parsed)
      return null;
    operation = parsed;
  } catch {
    return null;
  }
  if (operationBlockId(operation) !== anchor["blockId"] || (operation.suggestionId ?? operation.id) !== value["suggestionId"] || getFolioParaIdFromBlockId(anchor["blockId"]) !== anchor["paraId"]) {
    return null;
  }
  if (operation.type === "replaceRange" || operation.type === "formatRange" || operation.type === "commentOnRange") {
    if (anchor["selectedTextHash"] !== operation.range.selectedTextHash || anchor["startOffset"] !== operation.range.startOffset || anchor["endOffset"] !== operation.range.endOffset)
      return null;
  }
  return {
    version: FOLIO_PENDING_SUGGESTION_VERSION,
    suggestionId: value["suggestionId"],
    operation,
    story,
    anchor: {
      blockId: anchor["blockId"],
      paraId: anchor["paraId"],
      originalTextHash: anchor["originalTextHash"],
      ...typeof anchor["selectedTextHash"] === "string" && {
        selectedTextHash: anchor["selectedTextHash"]
      },
      ...typeof anchor["startOffset"] === "number" && {
        startOffset: anchor["startOffset"]
      },
      ...typeof anchor["endOffset"] === "number" && {
        endOffset: anchor["endOffset"]
      }
    },
    author: value["author"],
    provenance: "suggested",
    sourceDocumentFingerprint: value["sourceDocumentFingerprint"],
    ...typeof value["commentId"] === "number" && Number.isSafeInteger(value["commentId"]) && {
      commentId: value["commentId"]
    },
    ...retired !== undefined && { retired }
  };
};

class FolioPendingSuggestionRegistry {
  records = new Map;
  sourceFingerprints = new Map;
  clear() {
    this.records.clear();
    this.sourceFingerprints.clear();
  }
  clone() {
    const copy = new FolioPendingSuggestionRegistry;
    for (const [key, record] of this.records)
      copy.records.set(key, structuredClone(record));
    for (const [key, fingerprint] of this.sourceFingerprints)
      copy.sourceFingerprints.set(key, fingerprint);
    return copy;
  }
  suggestionIds() {
    return new Set([...this.records.values()].map(({ suggestionId }) => suggestionId));
  }
  forgetStoryRecords({
    story,
    suggestionIds
  }) {
    const storyKey = canonicalJson(story);
    const recordedElsewhere = new Set([...this.records.values()].flatMap(({ suggestionId, story: other }) => canonicalJson(other) === storyKey ? [] : [suggestionId]));
    for (const [key, record] of this.records)
      if (canonicalJson(record.story) === storyKey && suggestionIds.has(record.suggestionId) && recordedElsewhere.has(record.suggestionId))
        this.records.delete(key);
    if (![...this.records.values()].some((record) => canonicalJson(record.story) === storyKey))
      this.sourceFingerprints.delete(storyKey);
  }
  placeRemovedAnchors({
    activeSuggestionIds,
    stateForStory,
    savedSource,
    absorptionsForStory
  }) {
    const views = new Map;
    for (const [key, record] of Array.from(this.records)) {
      const { suggestionId, story, anchor } = record;
      if (this.records.get(key) !== record || !activeSuggestionIds.has(suggestionId) || anchor.paraId === null || record.retired !== undefined)
        continue;
      const storyKey = canonicalJson(story);
      let view = views.get(storyKey);
      if (view === undefined) {
        const state = stateForStory(story);
        view = state === null ? null : {
          state,
          live: suggestionSnapshot(state)
        };
        views.set(storyKey, view);
      }
      if (view === null || view.live.anchors[anchor.paraId] !== undefined)
        continue;
      if (view.saved === undefined)
        view.saved = savedSource(story);
      const saved = view.saved;
      if (saved !== null && (record.splitRevisionId !== undefined || proposesText(record.operation))) {
        const savedPosition = view.savedPosition ??= savedPositionMap({
          state: view.state,
          saved,
          absorptions: absorptionsForStory?.(story) ?? []
        });
        const split = currentSplitRecord({
          record,
          state: view.state,
          savedPosition
        });
        if (split !== null) {
          this.records.set(key, split);
          continue;
        }
        const entries = [...this.records].filter(([, other]) => other.suggestionId === suggestionId && canonicalJson(other.story) === storyKey);
        const texts = currentTextRecords({
          records: entries.map(([, other]) => other),
          state: view.state,
          savedPosition
        });
        if (texts !== null) {
          for (const [other] of entries)
            this.records.delete(other);
          for (const text of texts)
            this.records.set(recordKey(text), text);
          continue;
        }
      }
      const placed = saved === null ? null : placedRecord({
        record,
        live: view.live,
        saved,
        ranges: getSuggestionRanges(view.state, suggestionId)
      });
      this.records.set(key, placed ?? retiredRecord(record));
    }
  }
  prepareAbsorption({
    survivors,
    activeSuggestionIds,
    sourceSnapshotForStory
  }) {
    const absorbing = new Set([...survivors.keys()].map((paraId) => finalSurvivor(survivors, paraId)));
    const affected = [...this.records].filter(([, { suggestionId, anchor, retired }]) => activeSuggestionIds.has(suggestionId) && retired === undefined && anchor.paraId !== null && (survivors.has(anchor.paraId) || absorbing.has(anchor.paraId)));
    if (affected.length === 0)
      return null;
    const before = new Map;
    for (const [, { story }] of affected) {
      const storyKey = canonicalJson(story);
      if (!before.has(storyKey))
        before.set(storyKey, sourceSnapshotForStory(story));
    }
    return ({
      sourceSnapshotForStory: afterSnapshotForStory,
      activeSuggestionIds: liveAfter
    }) => {
      const after = new Map;
      for (const [key, record] of affected) {
        if (!liveAfter.has(record.suggestionId))
          continue;
        const storyKey = canonicalJson(record.story);
        if (!after.has(storyKey))
          after.set(storyKey, afterSnapshotForStory(record.story));
        const reanchored = reanchoredRecord({
          record,
          survivors,
          before: before.get(storyKey) ?? null,
          after: after.get(storyKey) ?? null
        });
        if (reanchored)
          this.records.set(key, reanchored);
      }
    };
  }
  recordApplied({
    snapshot,
    story,
    operations,
    applied,
    author,
    activeSuggestionIds
  }) {
    if (applied.length === 0)
      return;
    const storyKey = canonicalJson(story);
    for (const [key, record] of this.records) {
      if (!activeSuggestionIds.has(record.suggestionId))
        this.records.delete(key);
    }
    if (![...this.records.values()].some((record) => canonicalJson(record.story) === storyKey)) {
      this.sourceFingerprints.delete(storyKey);
    }
    const fingerprint = this.sourceFingerprints.get(storyKey) ?? fingerprintOf(snapshot, story);
    this.sourceFingerprints.set(storyKey, fingerprint);
    const appliedById = new Map(applied.map((entry) => [entry.id, entry]));
    for (const operation of operations) {
      const outcome = appliedById.get(operation.id);
      if (!outcome?.suggestionId)
        continue;
      const blockId = operationBlockId(operation);
      const anchor = snapshot.anchors[blockId];
      if (!anchor)
        continue;
      const range = operation.type === "replaceRange" || operation.type === "formatRange" || operation.type === "commentOnRange" ? operation.range : null;
      const recorded = outcome.suggestionId === (operation.suggestionId ?? operation.id) ? operation : { ...operation, suggestionId: outcome.suggestionId };
      const record = {
        version: FOLIO_PENDING_SUGGESTION_VERSION,
        suggestionId: outcome.suggestionId,
        operation: structuredClone(recorded),
        story: structuredClone(story),
        anchor: {
          blockId,
          paraId: getFolioParaIdFromBlockId(blockId),
          originalTextHash: anchor.textHash,
          ...range !== null && {
            selectedTextHash: range.selectedTextHash,
            startOffset: range.startOffset,
            endOffset: range.endOffset
          }
        },
        author,
        provenance: "suggested",
        sourceDocumentFingerprint: fingerprint,
        ...outcome.commentId !== undefined && {
          commentId: outcome.commentId
        },
        ...recorded.type === "splitBlock" && outcome.revisionId !== undefined && {
          splitRevisionId: outcome.revisionId
        }
      };
      this.records.set(recordKey(record), record);
    }
  }
  replaceRestagedStory({
    story,
    restaged,
    activeSuggestionIds
  }) {
    if (restaged.length === 0)
      return;
    const storyKey = canonicalJson(story);
    for (const [key, record] of this.records) {
      if (canonicalJson(record.story) === storyKey)
        this.records.delete(key);
    }
    const first = restaged.at(0);
    if (!first)
      return;
    this.sourceFingerprints.set(storyKey, fingerprintOf(first.snapshot, story));
    for (const { snapshot, operation, applied, author } of restaged) {
      this.recordApplied({
        snapshot,
        story,
        operations: [operation],
        applied: [applied],
        author,
        activeSuggestionIds
      });
    }
  }
  exportPendingSuggestions({
    activeSuggestionIds,
    snapshotForStory,
    stateForStory,
    absorptionsForStory
  }) {
    const pending = [];
    const savedStories = new Map;
    const liveStories = new Map;
    const savedPositions = new Map;
    const commentIdsByStory = new Map;
    for (const record of this.records.values()) {
      if (!activeSuggestionIds.has(record.suggestionId) || record.commentId === undefined)
        continue;
      const storyKey = canonicalJson(record.story);
      const commentIds = commentIdsByStory.get(storyKey) ?? new Set;
      commentIds.add(record.commentId);
      commentIdsByStory.set(storyKey, commentIds);
    }
    const savedStoryOf = (story) => {
      const storyKey = canonicalJson(story);
      const cached = savedStories.get(storyKey);
      if (cached !== undefined)
        return cached;
      const snapshot = snapshotForStory(story, commentIdsByStory.get(storyKey) ?? new Set);
      const saved = snapshot === null ? null : { snapshot, fingerprint: fingerprintOf(snapshot, story) };
      savedStories.set(storyKey, saved);
      return saved;
    };
    const liveStateOf = (story) => {
      const storyKey = canonicalJson(story);
      const cached = liveStories.get(storyKey);
      if (cached !== undefined)
        return cached;
      const state = stateForStory?.(story) ?? null;
      liveStories.set(storyKey, state);
      return state;
    };
    if (stateForStory !== undefined)
      this.placeRemovedAnchors({
        activeSuggestionIds,
        stateForStory: liveStateOf,
        savedSource: (story) => savedStoryOf(story)?.snapshot ?? null,
        ...absorptionsForStory === undefined ? {} : { absorptionsForStory }
      });
    for (const [key, record] of this.records) {
      if (activeSuggestionIds.has(record.suggestionId)) {
        const saved = savedStoryOf(record.story);
        if (saved === null)
          continue;
        let updated = record;
        if (record.splitRevisionId !== undefined) {
          const state = liveStateOf(record.story);
          if (state !== null) {
            const storyKey = canonicalJson(record.story);
            let savedPosition = savedPositions.get(storyKey);
            if (savedPosition === undefined) {
              savedPosition = savedPositionMap({
                state,
                saved: saved.snapshot,
                absorptions: absorptionsForStory?.(record.story) ?? []
              });
              savedPositions.set(storyKey, savedPosition);
            }
            updated = currentSplitRecord({ record, state, savedPosition }) ?? record;
          }
        }
        const current = {
          ...updated,
          sourceDocumentFingerprint: saved.fingerprint
        };
        this.records.set(key, current);
        const { splitRevisionId: _, ...external } = current;
        pending.push(structuredClone(external));
      } else {
        this.records.delete(key);
      }
    }
    for (const [storyKey, saved] of savedStories) {
      if (saved !== null)
        this.sourceFingerprints.set(storyKey, saved.fingerprint);
    }
    if (pending.length === 0)
      this.sourceFingerprints.clear();
    return pending;
  }
  loadPendingSuggestions({
    records,
    snapshotForStory,
    sourceSnapshotForStory,
    apply,
    activeSuggestionIds
  }) {
    const baselines = new Map;
    const changedStories = new Set;
    return records.map((value) => {
      const suggestionId = isObject(value) && typeof value["suggestionId"] === "string" ? value["suggestionId"] : null;
      if (!isObject(value) || value["version"] !== FOLIO_PENDING_SUGGESTION_VERSION) {
        return { status: "stale", suggestionId, reason: "unsupportedVersion" };
      }
      const record = parseRecord(value);
      if (!record)
        return { status: "stale", suggestionId, reason: "invalidRecord" };
      const key = recordKey(record);
      const existing = this.records.get(key);
      if (existing && activeSuggestionIds().has(record.suggestionId)) {
        const { commentId: _existingCommentId, ...existingProposal } = existing;
        const { commentId: _loadedCommentId, ...loadedProposal } = record;
        return canonicalJson(existingProposal) === canonicalJson(loadedProposal) ? { status: "restaged", suggestionId: record.suggestionId } : { status: "stale", suggestionId, reason: "invalidRecord" };
      }
      if (record.retired !== undefined)
        return { status: "stale", suggestionId, reason: record.retired };
      const storyKey = canonicalJson(record.story);
      if (!baselines.has(storyKey)) {
        const snapshot = snapshotForStory(record.story);
        const active = activeSuggestionIds();
        const commentIds = new Set;
        for (const existingRecord of this.records.values()) {
          if (canonicalJson(existingRecord.story) === storyKey && active.has(existingRecord.suggestionId) && existingRecord.commentId !== undefined) {
            commentIds.add(existingRecord.commentId);
          }
        }
        const source = sourceSnapshotForStory(record.story, commentIds);
        baselines.set(storyKey, snapshot && source ? {
          snapshot,
          fingerprint: fingerprintOf(source, record.story)
        } : null);
      }
      const baseline = baselines.get(storyKey);
      if (!baseline || record.anchor.paraId === null) {
        return { status: "stale", suggestionId, reason: "missingAnchor" };
      }
      const snapshot = changedStories.has(storyKey) ? snapshotForStory(record.story) : baseline.snapshot;
      if (!snapshot)
        return { status: "stale", suggestionId, reason: "missingAnchor" };
      const multiplicity = paraIdCountsOf(snapshot).get(record.anchor.paraId) ?? 0;
      if (multiplicity === 0 || !snapshot.anchors[record.anchor.paraId]) {
        return { status: "stale", suggestionId, reason: "missingAnchor" };
      }
      if (multiplicity > 1) {
        return { status: "stale", suggestionId, reason: "ambiguousAnchor" };
      }
      const anchor = snapshot.anchors[record.anchor.paraId];
      if (!anchor || anchor.textHash !== record.anchor.originalTextHash) {
        return { status: "stale", suggestionId, reason: "textChanged" };
      }
      const { startOffset, endOffset, selectedTextHash } = record.anchor;
      if (startOffset !== undefined && endOffset !== undefined && selectedTextHash !== undefined && hashFolioAIBlockText(anchor.text.slice(startOffset, endOffset)) !== selectedTextHash) {
        return { status: "stale", suggestionId, reason: "textChanged" };
      }
      if (baseline.fingerprint !== record.sourceDocumentFingerprint) {
        return { status: "stale", suggestionId, reason: "documentChanged" };
      }
      const outcome = apply(record, snapshot);
      const applied = outcome.applied.find((entry) => entry.id === record.operation.id);
      if (!applied) {
        return { status: "stale", suggestionId, reason: "applyFailed" };
      }
      this.sourceFingerprints.set(storyKey, record.sourceDocumentFingerprint);
      if (!this.records.has(key)) {
        const { commentId: _oldCommentId, ...rest } = record;
        this.records.set(key, structuredClone({
          ...rest,
          ...applied.commentId !== undefined && {
            commentId: applied.commentId
          }
        }));
      }
      changedStories.add(storyKey);
      return { status: "restaged", suggestionId: record.suggestionId };
    });
  }
}
export {
  FOLIO_PENDING_SUGGESTION_VERSION,
  FolioPendingSuggestionRegistry,
  createPendingSuggestionSourceSnapshot
};
