// src/ai-edits/read.ts
import { panic } from "better-result";
import {
  expectParagraphAttrs,
  expectRunPropertyChangeMarkAttrs,
  expectTrackedChangeMarkAttrs
} from "../prosemirror/attrs/index.js";
import {
  getFolioNodeRevisionCarriers,
  propertyRevisionMetadata
} from "../prosemirror/revisionCarriers.js";
import {
  expandRunFormattingCarrier,
  runFormattingCarrierReviewText,
  runFormattingInlineAtomCleanText,
  runFormattingInlineAtomDisposition,
  runFormattingInlineAtomResultText
} from "../prosemirror/runFormattingInlineCarriers.js";
import { getTableCellMergeChange } from "../prosemirror/tableCellMergeRevision.js";
import { isTableRowRevisionCompanion } from "../prosemirror/tableRowRevisionOwnership.js";
import {
  enclosingInsertionAncestors,
  trackedRevisionLayerOf
} from "../prosemirror/trackedRevisionPath.js";
import { commentAnchorIdsForNode } from "./comment-lifecycle.js";
import { readerTextOf } from "./note-references.js";
import {
  collectNoteReferenceLabels,
  createFolioAIEditSnapshot,
  sourceDocumentOf
} from "./snapshot.js";
var FOLIO_REVIEW_CHANGE_KINDS = Object.freeze({
  insertion: "insertion",
  deletion: "deletion",
  formatting: "formatting",
  rowInserted: "rowInserted",
  rowDeleted: "rowDeleted",
  cellInserted: "cellInserted",
  cellDeleted: "cellDeleted",
  cellMerged: "cellMerged",
  paragraphMarkInserted: "paragraphMarkInserted",
  paragraphMarkDeleted: "paragraphMarkDeleted",
  paragraphPropertiesChanged: "paragraphPropertiesChanged",
  sectionPropertiesChanged: "sectionPropertiesChanged",
  tablePropertiesChanged: "tablePropertiesChanged",
  tablePropertyExceptionsChanged: "tablePropertyExceptionsChanged",
  rowPropertiesChanged: "rowPropertiesChanged",
  cellPropertiesChanged: "cellPropertiesChanged"
});
var blockStartIdsFromDoc = (doc) => {
  return blockStartIdsFromSnapshot(createFolioAIEditSnapshot(doc));
};
var blockStartIdsFromSnapshot = (snapshot) => {
  const starts = new Map;
  for (const anchor of Object.values(snapshot.anchors)) {
    starts.set(anchor.from, anchor.id);
  }
  return starts;
};
var firstBlockIdWithin = ({
  node,
  nodePos,
  blockStarts
}) => {
  if (!blockStarts) {
    return null;
  }
  let blockId = null;
  node.descendants((child, relativePos) => {
    if (blockId !== null || !child.isTextblock) {
      return blockId === null;
    }
    blockId = blockStarts.get(nodePos + 1 + relativePos) ?? null;
    return false;
  });
  return blockId;
};
var ROW_PARAGRAPH_MARK_CARRIERS = {
  insertion: "paragraphMarkInserted",
  deletion: "paragraphMarkDeleted"
};
var isRecord = (value) => typeof value === "object" && value !== null;
var revisionIdsIn = (value, ids = new Set) => {
  if (Array.isArray(value)) {
    for (const item of value)
      revisionIdsIn(item, ids);
    return ids;
  }
  if (value instanceof Map) {
    for (const item of value.values())
      revisionIdsIn(item, ids);
    return ids;
  }
  if (!isRecord(value))
    return ids;
  for (const [key, field] of Object.entries(value)) {
    if (key === "sourceXml" || key === "gridSourceXml")
      continue;
    if ((key === "info" || key === "gridChange") && isRecord(field) && typeof field["id"] === "number")
      ids.add(field["id"]);
    revisionIdsIn(field, ids);
  }
  return ids;
};
var tableGridRevisionId = (node) => {
  const formatting = node.attrs["_originalFormatting"];
  if (!isRecord(formatting))
    return null;
  const gridChange = formatting["gridChange"];
  return isRecord(gridChange) && typeof gridChange["id"] === "number" ? gridChange["id"] : null;
};
var collectNestedTableRevisionCopies = ({
  node,
  copies,
  originals,
  groupId
}) => {
  const formatting = node.attrs["_originalFormatting"];
  if (!isRecord(formatting))
    return;
  const grid = formatting["gridChange"];
  if (!isRecord(grid))
    return;
  const geometry = grid["geometryChange"];
  if (!isRecord(geometry) || geometry["type"] !== "mergeCells")
    return;
  const moves = geometry["nestedMoves"];
  if (!Array.isArray(moves))
    return;
  const anchors = new Set;
  for (const move of moves) {
    if (!isRecord(move))
      continue;
    const omitted = move["omittedTable"];
    if (groupId !== null && Array.isArray(omitted) && omitted.length === 2) {
      for (const id of omitted)
        if (typeof id === "number" && id !== groupId)
          anchors.add(id);
    }
    if (!Array.isArray(move["revisions"]))
      continue;
    for (const pair of move["revisions"]) {
      if (!Array.isArray(pair) || pair.length !== 2)
        continue;
      const [source, temporary] = pair;
      if (typeof source === "number" && typeof temporary === "number" && source !== temporary) {
        copies.set(temporary, source);
        originals.add(source);
      }
    }
  }
  if (groupId === null || anchors.size === 0)
    return;
  node.descendants((child, pos) => {
    if (child.type.name !== "table")
      return;
    for (const { id, type } of getFolioNodeRevisionCarriers(child, pos)) {
      if (type === "tablePropertiesChanged" && anchors.has(id))
        copies.set(id, groupId);
    }
  });
};
var rowRevisionMarkers = [
  ["trIns", "rowInserted"],
  ["trDel", "rowDeleted"]
];
var continuationRevisionIdsByRow = (table, tablePos) => {
  const rowPositions = [];
  table.forEach((row, offset) => {
    const tracked = rowRevisionMarkers.some(([attribute]) => {
      const marker = row.attrs[attribute];
      return isRecord(marker) && typeof marker["revisionId"] === "number";
    });
    rowPositions.push(tracked ? tablePos + 1 + offset : undefined);
  });
  const byRow = new Map;
  table.forEach((row, _offset, rowIndex) => {
    row.forEach((cell) => {
      const continuations = cell.attrs["_docxVMergeContinuationCells"];
      if (!Array.isArray(continuations))
        return;
      continuations.forEach((continuation, index) => {
        if (getTableCellMergeChange(continuation))
          return;
        const rowPos = rowPositions[rowIndex + 1 + index];
        if (rowPos === undefined)
          return;
        const ids = byRow.get(rowPos) ?? new Set;
        revisionIdsIn(continuation, ids);
        if (ids.size > 0)
          byRow.set(rowPos, ids);
      });
    });
  });
  return byRow;
};
var getTrackedChangeGroupsFromProjectedDoc = (doc, blockStarts, revisionRanges) => {
  const insertionType = doc.type.schema.marks["insertion"];
  const deletionType = doc.type.schema.marks["deletion"];
  const grouped = new Map;
  const inlineRanges = new Map;
  const lastInlineGroupByPath = new Map;
  const transparentInlineEnds = new Map;
  const transparentGap = (start, end) => {
    let pos = start;
    while (pos < end) {
      const next = transparentInlineEnds.get(pos);
      if (next === undefined)
        return false;
      pos = next;
    }
    return pos === end;
  };
  const structuralChangeCellPositions = new Map;
  const rowRevisionScopes = [];
  const deletedFieldScopes = [];
  const foldedIds = new Map;
  const nestedTableRevisionCopies = new Map;
  const nestedTableRevisionOriginals = new Set;
  const fold = (key, ids) => {
    const folded = foldedIds.get(key) ?? new Set;
    for (const id of ids)
      folded.add(id);
    foldedIds.set(key, folded);
  };
  const continuationRevisions = new Map;
  const continuationRevisionsOwnedByRows = new Set;
  const derivedFormattingRepresentationPositions = new Set;
  const noteReferences = collectNoteReferenceLabels(doc);
  let currentBlockId = null;
  const listFormatting = (changes, text, from, to) => {
    for (const change of changes) {
      revisionRanges?.push({
        type: "formatting",
        author: change.info.author,
        from,
        to
      });
      const key = `${currentBlockId ?? ""}:formatting:${String(change.info.id)}`;
      const existing = grouped.get(key);
      if (existing) {
        existing.text += text;
        continue;
      }
      grouped.set(key, {
        id: change.info.id,
        type: "formatting",
        author: change.info.author,
        date: change.info.date ?? null,
        text,
        blockId: currentBlockId
      });
    }
  };
  doc.descendants((node, pos) => {
    if (node.type.name === "commentReference") {
      transparentInlineEnds.set(pos, pos + node.nodeSize);
    }
    while (pos >= (rowRevisionScopes.at(-1)?.end ?? Number.POSITIVE_INFINITY)) {
      rowRevisionScopes.pop();
    }
    while (pos >= (deletedFieldScopes.at(-1)?.end ?? Number.POSITIVE_INFINITY)) {
      deletedFieldScopes.pop();
    }
    const nodeRevisionCarriers = getFolioNodeRevisionCarriers(node, pos);
    if (nodeRevisionCarriers.length > 0) {
      const blockId = node.isTextblock ? blockStarts?.get(pos) ?? null : firstBlockIdWithin({ node, nodePos: pos, blockStarts });
      nodeRevisionCarriers.forEach((carrier, carrierIndex) => {
        revisionRanges?.push({
          type: carrier.type,
          author: carrier.author,
          from: carrier.from,
          to: carrier.to
        });
        const rowScope = rowRevisionScopes.at(-1);
        if (rowScope !== undefined && ROW_PARAGRAPH_MARK_CARRIERS[rowScope.kind] === carrier.type && !nestedTableRevisionCopies.has(carrier.id) && !nestedTableRevisionOriginals.has(carrier.id) && isTableRowRevisionCompanion({
          row: rowScope.change,
          candidate: carrier
        })) {
          fold(rowScope.key, [carrier.id]);
          return;
        }
        const key = node.type.name === "textBox" ? `textBox:${carrier.type}:${String(carrier.id)}` : `node:${String(pos)}:${carrier.type}:${String(carrier.id)}:${String(carrierIndex)}`;
        const existing = grouped.get(key);
        if (existing) {
          existing.text += carrier.text;
          return;
        }
        grouped.set(key, {
          id: carrier.id,
          type: carrier.type,
          author: carrier.author,
          date: carrier.date,
          text: carrier.text,
          blockId
        });
      });
    }
    if (node.type.name === "table") {
      const gridId = tableGridRevisionId(node);
      collectNestedTableRevisionCopies({
        node,
        copies: nestedTableRevisionCopies,
        originals: nestedTableRevisionOriginals,
        groupId: nodeRevisionCarriers.find(({ type }) => type === "tablePropertiesChanged")?.id ?? gridId
      });
      for (const [rowPos, ids] of continuationRevisionIdsByRow(node, pos)) {
        continuationRevisions.set(rowPos, ids);
        for (const id of ids)
          continuationRevisionsOwnedByRows.add(id);
      }
      if (gridId !== null) {
        const tableChangeKey = [...grouped.entries()].find(([key, change]) => key.startsWith(`node:${String(pos)}:`) && change.type === "tablePropertiesChanged")?.[0];
        if (tableChangeKey !== undefined)
          fold(tableChangeKey, [gridId]);
        else
          grouped.set(`grid:${String(gridId)}:${String(pos)}`, {
            id: gridId,
            type: "tablePropertiesChanged",
            author: "",
            date: null,
            text: node.textContent,
            blockId: firstBlockIdWithin({ node, nodePos: pos, blockStarts })
          });
      }
    }
    if (node.type.name === "tableRow") {
      for (const [attrName, kind] of rowRevisionMarkers) {
        const marker = node.attrs[attrName];
        if (typeof marker !== "object" || marker === null || !("revisionId" in marker) || typeof marker.revisionId !== "number") {
          continue;
        }
        const revisionId = marker.revisionId;
        const author = "author" in marker ? marker.author : undefined;
        const date = "date" in marker ? marker.date : undefined;
        const change = {
          id: revisionId,
          type: kind,
          author: typeof author === "string" ? author : "",
          date: typeof date === "string" ? date : null,
          text: node.textContent,
          blockId: firstBlockIdWithin({ node, nodePos: pos, blockStarts })
        };
        const key = `row:${kind}:${revisionId}:${String(pos)}`;
        revisionRanges?.push({
          type: kind,
          author: change.author,
          from: pos,
          to: pos + node.nodeSize
        });
        grouped.set(key, change);
        fold(key, continuationRevisions.get(pos) ?? []);
        rowRevisionScopes.push({
          end: pos + node.nodeSize,
          kind: kind === "rowInserted" ? "insertion" : "deletion",
          change,
          key
        });
      }
    }
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      const marker = node.attrs["cellMarker"];
      if (typeof marker === "object" && marker !== null && "kind" in marker && (marker.kind === "ins" || marker.kind === "del" || marker.kind === "merge") && "info" in marker && typeof marker.info === "object" && marker.info !== null && "revisionId" in marker.info && typeof marker.info.revisionId === "number") {
        const revisionId = marker.info.revisionId;
        const author = "author" in marker.info ? marker.info.author : undefined;
        const date = "date" in marker.info ? marker.info.date : undefined;
        let kind = "cellMerged";
        if (marker.kind === "ins") {
          kind = "cellInserted";
        } else if (marker.kind === "del") {
          kind = "cellDeleted";
        }
        const key = `cell:${kind}:${revisionId}`;
        const text = node.textContent;
        const blockId = firstBlockIdWithin({ node, nodePos: pos, blockStarts });
        const existing = grouped.get(key);
        const cellPositions = structuralChangeCellPositions.get(key) ?? new Set;
        const shouldAppendText = existing !== undefined && !cellPositions.has(pos);
        revisionRanges?.push({
          type: kind,
          author: typeof author === "string" ? author : "",
          from: pos,
          to: pos + node.nodeSize
        });
        grouped.set(key, {
          id: revisionId,
          type: kind,
          author: typeof author === "string" ? author : "",
          date: typeof date === "string" ? date : null,
          text: shouldAppendText && existing.text.length > 0 && text.length > 0 ? `${existing.text}
${text}` : existing?.text || text,
          blockId: existing?.blockId ?? blockId
        });
        cellPositions.add(pos);
        structuralChangeCellPositions.set(key, cellPositions);
      }
      const continuationCells = node.attrs["_docxVMergeContinuationCells"];
      if (Array.isArray(continuationCells)) {
        for (const value of continuationCells) {
          const continuationCell = value;
          const change = getTableCellMergeChange(continuationCell);
          if (!change) {
            if (!isRecord(continuationCell))
              continue;
            const properties = continuationCell["propertyChanges"];
            if (Array.isArray(properties)) {
              for (const property of properties) {
                if (!isRecord(property))
                  continue;
                const metadata = propertyRevisionMetadata(property["info"]);
                if (metadata === null || continuationRevisionsOwnedByRows.has(metadata.id))
                  continue;
                const type = "cellPropertiesChanged";
                revisionRanges?.push({
                  type,
                  author: metadata.author,
                  from: pos,
                  to: pos + node.nodeSize
                });
                grouped.set(`continuation:${String(pos)}:${metadata.id}`, {
                  ...metadata,
                  type,
                  text: "",
                  blockId: firstBlockIdWithin({
                    node,
                    nodePos: pos,
                    blockStarts
                  })
                });
              }
            }
            const structuralChange = continuationCell["structuralChange"];
            if (!isRecord(structuralChange))
              continue;
            const kind = structuralChange["type"];
            if (kind !== "tableCellInsertion" && kind !== "tableCellDeletion")
              continue;
            const info = structuralChange["info"];
            if (!isRecord(info) || typeof info["id"] !== "number")
              continue;
            const id = info["id"];
            if (continuationRevisionsOwnedByRows.has(id))
              continue;
            const type = kind === "tableCellInsertion" ? "cellInserted" : "cellDeleted";
            const author = typeof info["author"] === "string" ? info["author"] : "";
            revisionRanges?.push({
              type,
              author,
              from: pos,
              to: pos + node.nodeSize
            });
            const key = `cell:${type}:${id}`;
            if (grouped.has(key))
              continue;
            grouped.set(key, {
              id,
              type,
              author,
              date: typeof info["date"] === "string" ? info["date"] : null,
              text: "",
              blockId: firstBlockIdWithin({ node, nodePos: pos, blockStarts })
            });
            continue;
          }
          const revisionId = change.info.id;
          revisionRanges?.push({
            type: "cellMerged",
            author: change.info.author,
            from: pos,
            to: pos + node.nodeSize
          });
          const key = `cell:cellMerged:${revisionId}`;
          const existing = grouped.get(key);
          const text = node.textContent;
          const cellPositions = structuralChangeCellPositions.get(key) ?? new Set;
          const shouldAppendText = existing !== undefined && !cellPositions.has(pos);
          grouped.set(key, {
            id: revisionId,
            type: "cellMerged",
            author: change.info.author,
            date: change.info.date ?? null,
            text: shouldAppendText && existing.text.length > 0 && text.length > 0 ? `${existing.text}
${text}` : existing?.text || text,
            blockId: existing?.blockId ?? firstBlockIdWithin({ node, nodePos: pos, blockStarts })
          });
          cellPositions.add(pos);
          structuralChangeCellPositions.set(key, cellPositions);
          fold(key, revisionIdsIn(continuationCell));
        }
      }
    }
    if (node.isTextblock) {
      currentBlockId = blockStarts?.get(pos) ?? null;
      return true;
    }
    if (!node.isInline) {
      return;
    }
    if (!derivedFormattingRepresentationPositions.has(pos)) {
      const disposition = runFormattingInlineAtomDisposition(node);
      const formattingCarrier = disposition === "structured-field" || disposition !== null && disposition !== "not-a-run" && node.marks.some((mark) => mark.type.name === "runPropertyChange") ? expandRunFormattingCarrier(node, pos) : null;
      if (formattingCarrier) {
        let changesById;
        for (const representation of formattingCarrier.representations) {
          if (representation.role === "serialized-result") {
            derivedFormattingRepresentationPositions.add(representation.position);
          }
          const changeMark = representation.node.marks.find((mark) => mark.type.name === "runPropertyChange");
          if (!changeMark) {
            continue;
          }
          for (const change of expectRunPropertyChangeMarkAttrs(changeMark).changes) {
            changesById ??= new Map;
            if (!changesById.has(change.info.id)) {
              changesById.set(change.info.id, change);
            }
          }
        }
        if (changesById)
          listFormatting(changesById.values(), runFormattingCarrierReviewText(formattingCarrier), pos, pos + node.nodeSize);
      } else if (disposition === "not-a-run") {
        const changeMark = node.marks.find((mark) => mark.type.name === "runPropertyChange");
        if (changeMark)
          listFormatting(expectRunPropertyChangeMarkAttrs(changeMark).changes, readerTextOf(node, noteReferences), pos, pos + node.nodeSize);
      }
    }
    const insertionMark = node.marks.find((mark) => mark.type === insertionType);
    const deletionMark = node.marks.find((mark) => mark.type === deletionType);
    const mark = deletionMark ?? insertionMark;
    if (!mark || typeof mark.attrs["revisionId"] !== "number") {
      return;
    }
    const deletedField = deletionMark && node.type.name === "structuredField";
    let text = readerTextOf(node, noteReferences);
    if (deletionMark) {
      text = deletedField ? node.textContent : runFormattingInlineAtomResultText(node) ?? text;
    }
    const attrs = expectTrackedChangeMarkAttrs(mark);
    const pathLayers = [
      ...enclosingInsertionAncestors({
        insertionMark: deletionMark ? insertionMark : undefined,
        ancestors: attrs._docxRevisionAncestors ?? [],
        node
      }),
      trackedRevisionLayerOf(mark, node)
    ];
    const layers = pathLayers.map((layer) => ({
      kind: layer.type === "insertion" || layer.type === "moveTo" ? "insertion" : "deletion",
      revision: {
        id: layer.revisionId,
        author: layer.author,
        date: layer.date ?? null
      }
    }));
    for (const [
      layerIndex,
      { kind: layerKind, revision }
    ] of layers.entries()) {
      if (deletedFieldScopes.some(({ layers: enclosingLayers }) => enclosingLayers.some((layer) => layer.kind === layerKind && layer.revision.id === revision.id))) {
        continue;
      }
      const rowScope = rowRevisionScopes.at(-1);
      if (rowScope?.kind === layerKind && !nestedTableRevisionCopies.has(revision.id) && !nestedTableRevisionOriginals.has(revision.id) && isTableRowRevisionCompanion({
        row: rowScope.change,
        candidate: revision
      })) {
        fold(rowScope.key, [revision.id]);
        continue;
      }
      const path = `${currentBlockId ?? ""}:${JSON.stringify(pathLayers.slice(0, layerIndex + 1))}`;
      const previousKey = lastInlineGroupByPath.get(path);
      const previousRange = previousKey === undefined ? undefined : inlineRanges.get(previousKey);
      const key = previousKey !== undefined && previousRange && transparentGap(previousRange.end, pos) ? previousKey : `${path}:${pos}`;
      lastInlineGroupByPath.set(path, key);
      const hyperlink = node.marks.find((candidate) => candidate.type.name === "hyperlink");
      const commentIds = node.marks.flatMap((candidate) => {
        const commentId = candidate.attrs["commentId"];
        return candidate.type.name === "comment" && typeof commentId === "number" ? [commentId] : [];
      });
      const boundary = {
        hyperlink: hyperlink ? String(hyperlink.attrs["href"] ?? "") : null,
        comments: commentIds.toSorted((left, right) => left - right).join(","),
        revisionParents: JSON.stringify(pathLayers.slice(0, layerIndex))
      };
      const range = inlineRanges.get(key);
      if (range) {
        range.end = pos + node.nodeSize;
        range.lastBoundary = boundary;
      } else {
        inlineRanges.set(key, {
          start: pos,
          end: pos + node.nodeSize,
          firstBoundary: boundary,
          lastBoundary: boundary
        });
      }
      const existing = grouped.get(key);
      if (existing) {
        existing.text += text;
        continue;
      }
      grouped.set(key, {
        ...revision,
        type: layerKind,
        text,
        blockId: currentBlockId
      });
    }
    if (deletedField) {
      deletedFieldScopes.push({ end: pos + node.nodeSize, layers });
    }
    return;
  });
  if (nestedTableRevisionCopies.size > 0) {
    const keys = new Map;
    for (const [key, change] of grouped) {
      switch (change.type) {
        case "insertion":
        case "deletion":
        case "formatting":
        case "paragraphMarkInserted":
        case "paragraphMarkDeleted":
        case "paragraphPropertiesChanged":
        case "tablePropertiesChanged":
        case "tablePropertyExceptionsChanged":
        case "rowPropertiesChanged":
        case "cellPropertiesChanged":
        case "rowInserted":
        case "rowDeleted":
        case "cellInserted":
        case "cellDeleted":
        case "cellMerged":
          keys.set(change.id, key);
          break;
      }
    }
    for (const [temporary, source] of nestedTableRevisionCopies) {
      const original = keys.get(source);
      const copy = keys.get(temporary);
      if (original === undefined || copy === undefined)
        continue;
      if (grouped.get(original)?.type !== grouped.get(copy)?.type)
        continue;
      fold(original, [temporary, ...foldedIds.get(copy) ?? []]);
      grouped.delete(copy);
    }
  }
  const groups = [];
  let previousInline = null;
  for (const [key, change] of grouped) {
    const range = inlineRanges.get(key);
    if (range !== undefined) {
      revisionRanges?.push({
        type: change.type,
        author: change.author,
        from: range.start,
        to: range.end
      });
    }
    const previous = previousInline?.group;
    const previousRange = previousInline === null ? undefined : inlineRanges.get(previousInline.key);
    if (previous && range && previousRange && previousRange.end <= range.start && transparentGap(previousRange.end, range.start) && previousRange.lastBoundary.revisionParents === range.firstBoundary.revisionParents && (previousRange.lastBoundary.hyperlink !== range.firstBoundary.hyperlink || previousRange.lastBoundary.comments !== range.firstBoundary.comments || previousRange.end !== range.start) && (change.type === "insertion" || change.type === "deletion") && previous.change.type === change.type && previous.change.author === change.author && previous.change.date === change.date && previous.change.blockId === change.blockId) {
      previous.change.text += change.text;
      previous.ids.push(change.id, ...foldedIds.get(key) ?? []);
      previousRange.end = range.end;
      previousRange.lastBoundary = range.lastBoundary;
      continue;
    }
    const group = {
      change: { ...change },
      ids: [
        change.id,
        ...[...foldedIds.get(key) ?? []].filter((id) => id !== change.id)
      ]
    };
    groups.push(group);
    if (range) {
      previousInline = { key, group };
    }
  }
  return groups;
};
var getTrackedChangesFromProjectedDoc = (doc, blockStarts) => getTrackedChangeGroupsFromProjectedDoc(doc, blockStarts).map(({ change }) => change);
var getTrackedChangesFromSnapshot = (snapshot) => getTrackedChangesFromProjectedDoc(sourceDocumentOf(snapshot), blockStartIdsFromSnapshot(snapshot));
var getTrackedChangesFromDoc = (doc) => getTrackedChangesFromProjectedDoc(doc, blockStartIdsFromDoc(doc));
var getOwnedRevisionRanges = (doc) => {
  const ranges = [];
  getTrackedChangeGroupsFromProjectedDoc(doc, blockStartIdsFromDoc(doc), ranges);
  return ranges;
};
var membersById = (groups) => {
  const byId = new Map;
  for (const { ids } of groups) {
    const [known] = ids.map((id) => byId.get(id));
    if (known !== undefined && ids.every((id) => byId.get(id) === known))
      continue;
    const members = [...new Set(ids.flatMap((id) => byId.get(id) ?? [id]))];
    for (const id of members)
      byId.set(id, members);
  }
  return byId;
};
var getTrackedChangeGroupsForIds = (doc, ids) => {
  if (ids.length === 0)
    return [];
  const groups = getTrackedChangeGroupsFromProjectedDoc(doc, blockStartIdsFromDoc(doc));
  const byId = membersById(groups);
  const out = [];
  const taken = new Set;
  for (const id of ids) {
    if (taken.has(id))
      continue;
    const members = byId.get(id) ?? [id];
    for (const member of members)
      taken.add(member);
    out.push([...members]);
  }
  return out;
};
var listedRevisionGroups = (doc) => {
  const groups = getTrackedChangeGroupsFromProjectedDoc(doc, blockStartIdsFromDoc(doc));
  const byId = membersById(groups);
  return groups.map(({ change: { id } }) => ({
    id,
    groupIds: byId.get(id) ?? panic("A listed revision must carry its own id.")
  }));
};
var belongingPropertyChangeIds = (doc, ids) => {
  const owners = new Set(ids);
  const out = [];
  doc.descendants((node) => {
    if (node.type.name !== "paragraph")
      return true;
    for (const { info, resolvesWith } of expectParagraphAttrs(node)._propertyChanges ?? [])
      if (resolvesWith !== undefined && owners.has(resolvesWith) && !owners.has(info.id)) {
        owners.add(info.id);
        out.push(info.id);
      }
    return false;
  });
  return out;
};
var getTrackedChangeGroupIdsFromDoc = (doc, id) => {
  const group = getTrackedChangeGroupsForIds(doc, [id]).at(0) ?? [id];
  return [...group, ...belongingPropertyChangeIds(doc, group)];
};
var getTrackedChangeStatsFromDoc = (doc) => {
  let highestId = 0;
  const revisionIds = new Set;
  const groups = getTrackedChangeGroupsFromProjectedDoc(doc, null);
  for (const { ids } of groups) {
    for (const id of ids) {
      highestId = Math.max(highestId, id);
      revisionIds.add(id);
    }
  }
  return { highestId, present: groups.length > 0, ids: [...revisionIds] };
};
var getCommentAnchorsFromDoc = (doc) => {
  const commentType = doc.type.schema.marks["comment"];
  if (!commentType) {
    return [];
  }
  const blockStarts = blockStartIdsFromDoc(doc);
  const ranges = new Map;
  const noteReferences = collectNoteReferenceLabels(doc);
  let currentBlockId = null;
  let bodyText = "";
  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      currentBlockId = blockStarts.get(pos) ?? null;
      return true;
    }
    for (const commentId of commentAnchorIdsForNode(node)) {
      if (!ranges.has(commentId)) {
        ranges.set(commentId, {
          blockId: currentBlockId,
          start: bodyText.length,
          end: bodyText.length
        });
      }
    }
    const isStructuredField = node.type.name === "structuredField";
    const atomText = isStructuredField ? node.textContent : runFormattingInlineAtomCleanText(node);
    if (!node.isInline || node.text === undefined && atomText === null) {
      return;
    }
    const text = node.text === undefined ? atomText ?? "" : readerTextOf(node, noteReferences);
    const end = bodyText.length + text.length;
    for (const mark of node.marks) {
      if (mark.type !== commentType || typeof mark.attrs["commentId"] !== "number") {
        continue;
      }
      const commentId = mark.attrs["commentId"];
      const range = ranges.get(commentId);
      if (range) {
        range.end = end;
        range.blockId ??= currentBlockId;
      } else {
        ranges.set(commentId, {
          blockId: currentBlockId,
          start: bodyText.length,
          end
        });
      }
    }
    if (!isStructuredField)
      bodyText += text;
    return;
  });
  return [...ranges].map(([commentId, { blockId, start, end }]) => ({
    commentId,
    blockId,
    quote: bodyText.slice(start, end)
  }));
};
var rangeCommentIdsCoveredOutsideBlock = (doc, blockId) => {
  const commentType = doc.type.schema.marks["comment"];
  if (!commentType)
    return new Set;
  const blockStarts = blockStartIdsFromDoc(doc);
  const target = blockId.toUpperCase();
  const outside = new Set;
  let currentBlockId = null;
  doc.descendants((node, pos) => {
    if (node.isTextblock) {
      currentBlockId = blockStarts.get(pos) ?? null;
      return true;
    }
    if (currentBlockId?.toUpperCase() === target)
      return;
    for (const mark of node.marks)
      if (mark.type === commentType && typeof mark.attrs["commentId"] === "number" && mark.attrs["point"] !== true)
        outside.add(mark.attrs["commentId"]);
    return;
  });
  return outside;
};
export {
  FOLIO_REVIEW_CHANGE_KINDS,
  getCommentAnchorsFromDoc,
  getOwnedRevisionRanges,
  getTrackedChangeGroupIdsFromDoc,
  getTrackedChangeGroupsForIds,
  getTrackedChangeStatsFromDoc,
  getTrackedChangesFromDoc,
  getTrackedChangesFromSnapshot,
  listedRevisionGroups,
  rangeCommentIdsCoveredOutsideBlock,
  revisionIdsIn
};
