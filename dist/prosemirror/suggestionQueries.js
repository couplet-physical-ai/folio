// src/prosemirror/suggestionQueries.ts
import {
  expectCommentMarkAttrs,
  expectParagraphAttrs,
  expectRunPropertyChangeMarkAttrs,
  expectTableAttrs,
  expectTableCellAttrs,
  expectTableRowAttrs,
  expectTrackedChangeMarkAttrs
} from "./attrs/index.js";
import { isPPrMarkAttr, paragraphMarkWasAdded } from "./revisionCarriers.js";
var SUGGESTION_MARK_NAMES = new Set([
  "insertion",
  "deletion",
  "runPropertyChange"
]);
var isSuggestionMark = (mark) => mark.attrs["provenance"] === "suggested" && SUGGESTION_MARK_NAMES.has(mark.type.name);
var suggestedCommentOf = (mark) => {
  if (mark.type.name !== "comment")
    return null;
  const suggestionId = mark.attrs["suggestionId"];
  return typeof suggestionId === "string" && suggestionId.length > 0 ? suggestionId : null;
};
function suggestionCommentIds(state, suggestionId) {
  return [...collectSuggestions(state).get(suggestionId)?.commentIds ?? []];
}
var suggestionKindOf = (mark) => {
  if (mark.type.name === "insertion") {
    return "insertion";
  }
  if (mark.type.name === "deletion") {
    return "deletion";
  }
  return "formatting";
};
var readSuggestedMarker = (marker) => {
  if (typeof marker !== "object" || marker === null || marker.provenance !== "suggested") {
    return null;
  }
  const suggestionId = marker.suggestionId;
  const revisionId = marker.revisionId;
  if (typeof suggestionId !== "string" || typeof revisionId !== "number") {
    return null;
  }
  return { suggestionId, revisionId };
};
var readSuggestedParagraphPropertyChange = (change) => {
  if (change.info.provenance !== "suggested" || typeof change.info.suggestionId !== "string") {
    return null;
  }
  return { suggestionId: change.info.suggestionId, revisionId: change.info.id };
};
var tablePropertyChangesOf = (node) => {
  switch (node.type.name) {
    case "table":
      return expectTableAttrs(node).tblPrChange ?? [];
    case "tableRow":
      return expectTableRowAttrs(node).trPrChange ?? [];
    case "tableCell":
    case "tableHeader":
      return expectTableCellAttrs(node).tcPrChange ?? [];
    default:
      return [];
  }
};
var suggestionIdOfMarkRecord = (info) => "provenance" in info && info.provenance === "suggested" && "suggestionId" in info && typeof info.suggestionId === "string" ? info.suggestionId : null;
var suggestedRecordOf = (info, kind) => {
  const suggestionId = suggestionIdOfMarkRecord(info);
  return suggestionId === null ? null : { suggestionId, revisionId: info.id, kind };
};
var readSuggestedParagraphMark = (node) => {
  if (node.type.name !== "paragraph")
    return null;
  const mark = node.attrs["pPrMark"];
  if (!isPPrMarkAttr(mark))
    return null;
  return suggestedRecordOf(mark.info, paragraphMarkWasAdded(mark.kind) ? "insertion" : "deletion");
};
var readSuggestedParagraphMarkRecords = (node) => {
  const own = readSuggestedParagraphMark(node);
  const mark = node.attrs["pPrMark"];
  const deletion = node.type.name === "paragraph" && isPPrMarkAttr(mark) && mark.deletion !== undefined ? suggestedRecordOf(mark.deletion.info, "deletion") : null;
  return [own, deletion].filter((record) => record !== null);
};
var readStructuralSuggestion = (node) => {
  const attrs = node.attrs;
  const name = node.type.name;
  const insertMarker = attrs["_suggestedInsert"];
  if ((name === "paragraph" || name === "table") && typeof insertMarker === "object" && insertMarker !== null) {
    const suggestionId = insertMarker.suggestionId;
    const revisionId = insertMarker.revisionId;
    if (typeof suggestionId === "string" && typeof revisionId === "number") {
      return {
        suggestionId,
        revisionId,
        kind: name === "table" ? "insertTable" : "insertBlock",
        isNodeInsert: true
      };
    }
  }
  if (node.type.name === "tableRow") {
    const ins = readSuggestedMarker(attrs["trIns"]);
    if (ins) {
      return { ...ins, kind: "insertRow", isNodeInsert: false };
    }
    const del = readSuggestedMarker(attrs["trDel"]);
    if (del) {
      return { ...del, kind: "deleteRow", isNodeInsert: false };
    }
  }
  if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
    const cellMarker = attrs["cellMarker"];
    if (typeof cellMarker === "object" && cellMarker !== null) {
      const markerKind = cellMarker.kind;
      if (markerKind === "ins" || markerKind === "del") {
        const marker = readSuggestedMarker(cellMarker.info);
        if (marker) {
          const kind = markerKind === "del" ? "deleteColumn" : "insertColumn";
          return { ...marker, kind, isNodeInsert: false };
        }
      }
    }
  }
  return null;
};
var collectSuggestions = (state) => {
  const runPropertyChangeType = state.schema.marks["runPropertyChange"];
  const bySuggestion = new Map;
  const entryFor = (suggestionId) => {
    const existing = bySuggestion.get(suggestionId);
    if (existing) {
      return existing;
    }
    const created = {
      segments: [],
      kinds: new Set,
      revisionIds: new Set,
      commentIds: new Set
    };
    bySuggestion.set(suggestionId, created);
    return created;
  };
  state.doc.descendants((node, pos) => {
    const structural = readStructuralSuggestion(node);
    if (structural) {
      const entry = entryFor(structural.suggestionId);
      entry.segments.push({ from: pos, to: pos + node.nodeSize });
      entry.kinds.add(structural.kind);
      entry.revisionIds.add(structural.revisionId);
    }
    for (const { info } of tablePropertyChangesOf(node)) {
      if (info.suggestionId === undefined)
        continue;
      const entry = entryFor(info.suggestionId);
      entry.segments.push({ from: pos, to: pos + node.nodeSize });
      entry.kinds.add("formatting");
      entry.revisionIds.add(info.id);
    }
    if (node.type.name === "paragraph") {
      for (const paragraphMark of readSuggestedParagraphMarkRecords(node)) {
        const entry = entryFor(paragraphMark.suggestionId);
        entry.segments.push({ from: pos, to: pos + node.nodeSize });
        entry.kinds.add(paragraphMark.kind);
        entry.revisionIds.add(paragraphMark.revisionId);
      }
      const propertyChanges = expectParagraphAttrs(node)._propertyChanges;
      if (Array.isArray(propertyChanges)) {
        for (const change of propertyChanges) {
          const suggested = readSuggestedParagraphPropertyChange(change);
          if (!suggested) {
            continue;
          }
          const entry = entryFor(suggested.suggestionId);
          entry.segments.push({ from: pos, to: pos + node.nodeSize });
          entry.kinds.add("formatting");
          entry.revisionIds.add(suggested.revisionId);
        }
      }
    }
    if (!node.isInline) {
      return;
    }
    for (const mark of node.marks) {
      const commentSuggestion = suggestedCommentOf(mark);
      if (commentSuggestion !== null) {
        const entry = entryFor(commentSuggestion);
        entry.segments.push({ from: pos, to: pos + node.nodeSize });
        entry.kinds.add("comment");
        entry.commentIds.add(expectCommentMarkAttrs(mark).commentId);
        continue;
      }
      if (mark.type.name === "insertion" || mark.type.name === "deletion") {
        for (const ancestor of expectTrackedChangeMarkAttrs(mark)._docxRevisionAncestors ?? []) {
          if (ancestor.suggestionId === undefined)
            continue;
          const entry = entryFor(ancestor.suggestionId);
          entry.segments.push({ from: pos, to: pos + node.nodeSize });
          entry.kinds.add(ancestor.type === "insertion" || ancestor.type === "moveTo" ? "insertion" : "deletion");
          entry.revisionIds.add(ancestor.revisionId);
        }
      }
      if (!isSuggestionMark(mark)) {
        continue;
      }
      const suggestionId = mark.attrs["suggestionId"];
      if (typeof suggestionId !== "string" || suggestionId.length === 0) {
        continue;
      }
      const entry = entryFor(suggestionId);
      entry.segments.push({ from: pos, to: pos + node.nodeSize });
      entry.kinds.add(suggestionKindOf(mark));
      if (mark.type === runPropertyChangeType) {
        for (const change of expectRunPropertyChangeMarkAttrs(mark).changes) {
          entry.revisionIds.add(change.info.id);
        }
      } else if (typeof mark.attrs["revisionId"] === "number") {
        entry.revisionIds.add(mark.attrs["revisionId"]);
      }
    }
    return;
  });
  return bySuggestion;
};
var suggestionAppliedAs = (kinds) => {
  const changes = [...kinds].filter((kind) => kind !== "comment");
  if (changes.length === 0) {
    return "direct";
  }
  if (!kinds.has("insertTable")) {
    return "tracked";
  }
  const hasOtherKind = changes.some((kind) => kind !== "insertTable");
  return hasOtherKind ? "mixed" : "direct";
};
var mergeSegments = (segments) => {
  const sorted = [...segments].toSorted((a, b) => a.from - b.from || a.to - b.to);
  const merged = [];
  for (const segment of sorted) {
    const last = merged.at(-1);
    if (last && segment.from <= last.to) {
      last.to = Math.max(last.to, segment.to);
      continue;
    }
    merged.push({ ...segment });
  }
  return merged;
};
var SUGGESTION_KIND_ORDER = [
  "insertion",
  "deletion",
  "formatting",
  "insertBlock",
  "insertTable",
  "insertRow",
  "deleteRow",
  "insertColumn",
  "deleteColumn",
  "comment"
];
function getSuggestions(state) {
  const bySuggestion = collectSuggestions(state);
  const suggestions = [];
  for (const [suggestionId, entry] of bySuggestion) {
    suggestions.push({
      suggestionId,
      ranges: mergeSegments(entry.segments),
      kinds: SUGGESTION_KIND_ORDER.filter((kind) => entry.kinds.has(kind)),
      appliedAs: suggestionAppliedAs(entry.kinds)
    });
  }
  return suggestions.toSorted((a, b) => (a.ranges[0]?.from ?? 0) - (b.ranges[0]?.from ?? 0));
}
var getSuggestionRanges = (state, suggestionId) => {
  const entry = collectSuggestions(state).get(suggestionId);
  return entry === undefined ? [] : mergeSegments(entry.segments);
};
var pendingSuggestionRevisionIds = (state) => {
  const ids = new Set;
  for (const { revisionIds } of collectSuggestions(state).values())
    for (const id of revisionIds)
      ids.add(id);
  return ids;
};
var suggestionOwnersByRevision = (state) => {
  const owners = new Map;
  for (const [suggestionId, entry] of collectSuggestions(state)) {
    for (const id of entry.revisionIds)
      if (!owners.has(id))
        owners.set(id, suggestionId);
  }
  return owners;
};
function suggestionIdOfRevision(state, revisionId) {
  for (const [suggestionId, entry] of collectSuggestions(state)) {
    if (entry.revisionIds.has(revisionId)) {
      return suggestionId;
    }
  }
  return null;
}
function findSuggestionRange(state, suggestionId) {
  const entry = collectSuggestions(state).get(suggestionId);
  if (!entry || entry.segments.length === 0) {
    return null;
  }
  const ranges = mergeSegments(entry.segments);
  const from = ranges[0]?.from ?? 0;
  const to = ranges.at(-1)?.to ?? from;
  return { from, to, revisionIds: [...entry.revisionIds] };
}
export {
  collectSuggestions,
  findSuggestionRange,
  getSuggestionRanges,
  getSuggestions,
  isSuggestionMark,
  mergeSegments,
  pendingSuggestionRevisionIds,
  readStructuralSuggestion,
  readSuggestedMarker,
  readSuggestedParagraphMark,
  readSuggestedParagraphPropertyChange,
  suggestedCommentOf,
  suggestionCommentIds,
  suggestionIdOfMarkRecord,
  suggestionIdOfRevision,
  suggestionOwnersByRevision
};
