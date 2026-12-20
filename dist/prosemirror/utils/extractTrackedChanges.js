// src/prosemirror/utils/extractTrackedChanges.ts
import {
  expectRunPropertyChangeMarkAttrs,
  expectTrackedChangeMarkAttrs
} from "../attrs/index.js";
import {
  nodePropertyRevisionSites,
  propertyRevisionMetadata,
  propertyRevisionRecords
} from "../revisionCarriers.js";
import { getTableCellMergeChange } from "../tableCellMergeRevision.js";
import { isTableRowRevisionCompanion } from "../tableRowRevisionOwnership.js";
var MARK_LIKE_TYPES = new Set([
  "paragraphMarkInsertion",
  "paragraphMarkDeletion",
  "customXmlInserted",
  "customXmlDeleted"
]);
var isMarkLikeEntry = (entry) => MARK_LIKE_TYPES.has(entry.type);
var isCustomXmlEntry = (entry) => entry.type === "customXmlInserted" || entry.type === "customXmlDeleted";
var isAssociatedCustomXmlHost = (element, candidate) => {
  const directionMatches = candidate.type === "replacement" || element.type === "customXmlInserted" && (candidate.type === "insertion" || candidate.type === "tableInserted") || element.type === "customXmlDeleted" && (candidate.type === "deletion" || candidate.type === "tableDeleted");
  return directionMatches && element.from <= candidate.from && candidate.to <= element.to;
};
var isAssociatedEmptyTableHost = (table, candidate) => {
  const directionMatches = candidate.type === "replacement" || table.type === "tableInserted" && candidate.type === "insertion" || table.type === "tableDeleted" && candidate.type === "deletion";
  return directionMatches && table.from <= candidate.from && candidate.to <= table.to;
};
var EMPTY_RESULT = {
  entries: [],
  commentToRevision: new Map
};
var foldIntoRowRevision = (scope, mark) => {
  if (!scope || mark.type !== scope.markType) {
    return false;
  }
  const revisionId = mark.attrs["revisionId"];
  if (!isTableRowRevisionCompanion({
    row: {
      id: scope.entry.revisionId,
      author: scope.entry.author,
      date: scope.entry.date
    },
    candidate: {
      id: revisionId,
      author: mark.attrs["author"],
      date: mark.attrs["date"]
    }
  })) {
    return false;
  }
  if (revisionId !== scope.entry.revisionId) {
    const ids = new Set(scope.entry.coalescedRevisionIds ?? []);
    ids.add(revisionId);
    scope.entry.coalescedRevisionIds = [...ids];
  }
  return true;
};
function extractTrackedChanges(state) {
  if (!state)
    return EMPTY_RESULT;
  const { doc, schema } = state;
  const insertionType = schema.marks["insertion"];
  const deletionType = schema.marks["deletion"];
  const commentType = schema.marks["comment"];
  const runPropertyChangeType = schema.marks["runPropertyChange"];
  if (!insertionType && !deletionType && !runPropertyChangeType)
    return EMPTY_RESULT;
  const raw = [];
  const nestedRevisionIds = new Set;
  const commentToRevision = new Map;
  const commentMetadata = new Map;
  const rowRevisionScopes = [];
  doc.descendants((node, pos) => {
    while (pos >= (rowRevisionScopes.at(-1)?.end ?? Number.POSITIVE_INFINITY)) {
      rowRevisionScopes.pop();
    }
    if (node.type.name === "paragraph") {
      const ins = node.attrs["pPrIns"];
      const del = node.attrs["pPrDel"];
      if (ins) {
        raw.push({
          type: "paragraphMarkInsertion",
          text: node.textContent || "",
          author: ins.author || "",
          date: ins.date ?? undefined,
          from: pos,
          to: pos + node.nodeSize,
          revisionId: ins.revisionId
        });
      }
      if (del) {
        raw.push({
          type: "paragraphMarkDeletion",
          text: node.textContent || "",
          author: del.author || "",
          date: del.date ?? undefined,
          from: pos,
          to: pos + node.nodeSize,
          revisionId: del.revisionId
        });
      }
    }
    if (node.type.name === "blockCustomXml") {
      for (const [attr, type] of [
        ["insertion", "customXmlInserted"],
        ["deletion", "customXmlDeleted"]
      ]) {
        const record = node.attrs[attr];
        if (typeof record !== "object" || record === null || !("info" in record) || typeof record.info !== "object" || record.info === null)
          continue;
        const { info } = record;
        const id = "id" in info ? info.id : undefined;
        if (typeof id !== "number")
          continue;
        const author = "author" in info ? info.author : undefined;
        const date = "date" in info ? info.date : undefined;
        raw.push({
          type,
          text: node.textContent || "",
          author: typeof author === "string" ? author : "",
          date: typeof date === "string" ? date : undefined,
          from: pos,
          to: pos + node.nodeSize,
          revisionId: id
        });
      }
    }
    if (node.type.name === "tableRow") {
      const trIns = node.attrs["trIns"];
      const trDel = node.attrs["trDel"];
      if (trIns) {
        const entry = {
          type: "rowInserted",
          text: node.textContent || "",
          author: trIns.author || "",
          date: trIns.date ?? undefined,
          from: pos,
          to: pos + node.nodeSize,
          revisionId: trIns.revisionId
        };
        raw.push(entry);
        rowRevisionScopes.push({
          end: pos + node.nodeSize,
          markType: insertionType,
          entry
        });
      }
      if (trDel) {
        const entry = {
          type: "rowDeleted",
          text: node.textContent || "",
          author: trDel.author || "",
          date: trDel.date ?? undefined,
          from: pos,
          to: pos + node.nodeSize,
          revisionId: trDel.revisionId
        };
        raw.push(entry);
        rowRevisionScopes.push({
          end: pos + node.nodeSize,
          markType: deletionType,
          entry
        });
      }
    }
    if (node.type.name === "tableCell" || node.type.name === "tableHeader") {
      const cellMarker = node.attrs["cellMarker"];
      if (cellMarker?.info && typeof cellMarker.info.revisionId === "number") {
        const kindToType = {
          ins: "cellInserted",
          del: "cellDeleted",
          merge: "cellMerged"
        };
        const resolvedType = kindToType[cellMarker.kind];
        if (resolvedType) {
          raw.push({
            type: resolvedType,
            text: node.textContent || "",
            author: cellMarker.info.author || "",
            date: cellMarker.info.date ?? undefined,
            from: pos,
            to: pos + node.nodeSize,
            revisionId: cellMarker.info.revisionId
          });
        }
      }
      const continuationCells = node.attrs["_docxVMergeContinuationCells"];
      if (Array.isArray(continuationCells)) {
        for (const continuationCell of continuationCells) {
          const change = getTableCellMergeChange(continuationCell);
          if (!change) {
            continue;
          }
          raw.push({
            type: "cellMerged",
            text: node.textContent || "",
            author: change.info.author,
            date: change.info.date,
            from: pos,
            to: pos + node.nodeSize,
            revisionId: change.info.id
          });
        }
      }
    }
    if (node.type.name === "table") {
      const firstRow = node.firstChild;
      const firstIns = firstRow?.attrs["trIns"];
      const firstDel = firstRow?.attrs["trDel"];
      let sharedAttr = null;
      if (firstIns)
        sharedAttr = "trIns";
      else if (firstDel)
        sharedAttr = "trDel";
      if (sharedAttr) {
        const sharedRev = firstIns ?? firstDel;
        let allShare = true;
        const rowRevIds = [];
        node.forEach((row) => {
          if (row.type.name !== "tableRow") {
            allShare = false;
            return;
          }
          const v = row.attrs[sharedAttr];
          if (!v || (v.author ?? "") !== (sharedRev.author ?? "") || (v.date ?? null) !== (sharedRev.date ?? null)) {
            allShare = false;
            return;
          }
          rowRevIds.push(v.revisionId);
        });
        if (allShare) {
          let visibleText = "";
          if (deletionType && sharedAttr === "trIns") {
            node.descendants((child) => {
              if (child.isText && !child.marks.some((m) => m.type === deletionType)) {
                visibleText += child.text || "";
              }
            });
          } else {
            visibleText = node.textContent || "";
          }
          const primaryId = sharedRev.revisionId;
          const extraIds = rowRevIds.filter((id, idx) => id !== primaryId && rowRevIds.indexOf(id) === idx);
          raw.push({
            type: sharedAttr === "trIns" ? "tableInserted" : "tableDeleted",
            text: visibleText,
            author: sharedRev.author || "",
            date: sharedRev.date ?? undefined,
            from: pos,
            to: pos + node.nodeSize,
            revisionId: primaryId,
            ...extraIds.length > 0 ? { coalescedRevisionIds: extraIds } : {}
          });
        }
      }
    }
    for (const site of nodePropertyRevisionSites(node.type.name)) {
      for (const record of propertyRevisionRecords(node, site)) {
        const metadata = propertyRevisionMetadata(record.info);
        if (!metadata)
          continue;
        raw.push({
          type: site.carrier,
          text: node.textContent || "",
          author: metadata.author,
          date: metadata.date ?? undefined,
          from: pos,
          to: pos + node.nodeSize,
          revisionId: metadata.id
        });
      }
    }
    if (!node.isInline)
      return;
    let inlineText;
    if (node.isText)
      inlineText = node.text || "";
    else if (node.type.name === "image")
      inlineText = node.attrs["alt"] || "image";
    else
      inlineText = node.type.name;
    let tcMark = null;
    for (const mark of node.marks) {
      if (mark.type === runPropertyChangeType) {
        for (const change of expectRunPropertyChangeMarkAttrs(mark).changes) {
          raw.push({
            type: "runPropertiesChanged",
            text: inlineText,
            author: change.info.author,
            date: change.info.date,
            from: pos,
            to: pos + node.nodeSize,
            revisionId: change.info.id
          });
        }
        continue;
      }
      if (mark.type === insertionType || mark.type === deletionType) {
        tcMark = mark;
        if (foldIntoRowRevision(rowRevisionScopes.at(-1), mark)) {
          continue;
        }
        const attrs = expectTrackedChangeMarkAttrs(mark);
        if (attrs._docxRevisionAncestors?.length) {
          nestedRevisionIds.add(attrs.revisionId);
        }
        for (const ancestor of attrs._docxRevisionAncestors ?? []) {
          nestedRevisionIds.add(ancestor.revisionId);
          raw.push({
            type: ancestor.type === "insertion" || ancestor.type === "moveTo" ? "insertion" : "deletion",
            text: inlineText,
            author: ancestor.author,
            date: ancestor.date,
            from: pos,
            to: pos + node.nodeSize,
            revisionId: ancestor.revisionId
          });
        }
        raw.push({
          type: mark.type === insertionType ? "insertion" : "deletion",
          text: inlineText,
          author: attrs.author,
          date: attrs.date,
          from: pos,
          to: pos + node.nodeSize,
          revisionId: attrs.revisionId
        });
      }
    }
    if (commentType) {
      const commentMark = node.marks.find((m) => m.type === commentType);
      if (commentMark) {
        const cid = commentMark.attrs["commentId"];
        let meta = commentMetadata.get(cid);
        if (!meta) {
          meta = { revisions: new Set, hasCleanText: false };
          commentMetadata.set(cid, meta);
        }
        if (tcMark) {
          meta.revisions.add(tcMark.attrs["revisionId"]);
        } else {
          meta.hasCleanText = true;
        }
      }
    }
  });
  for (const [cid, meta] of commentMetadata.entries()) {
    if (!meta.hasCleanText && meta.revisions.size === 1) {
      const rid = meta.revisions.values().next().value;
      commentToRevision.set(cid, rid);
    }
  }
  const STRUCTURAL_COALESCING = {
    tableInserted: { type: "coalesce", family: "insertion", priority: 6 },
    tableDeleted: { type: "coalesce", family: "deletion", priority: 6 },
    tablePropertiesChanged: {
      type: "coalesce",
      family: "properties",
      priority: 5
    },
    tablePropertyExceptionsChanged: { type: "separate" },
    rowInserted: { type: "coalesce", family: "insertion", priority: 4 },
    rowDeleted: { type: "coalesce", family: "deletion", priority: 4 },
    rowPropertiesChanged: {
      type: "coalesce",
      family: "properties",
      priority: 4
    },
    cellInserted: { type: "coalesce", family: "insertion", priority: 3 },
    cellDeleted: { type: "coalesce", family: "deletion", priority: 3 },
    cellMerged: { type: "coalesce", family: "merge", priority: 3 },
    cellPropertiesChanged: {
      type: "coalesce",
      family: "properties",
      priority: 3
    },
    paragraphMarkInsertion: {
      type: "coalesce",
      family: "insertion",
      priority: 2
    },
    paragraphMarkDeletion: {
      type: "coalesce",
      family: "deletion",
      priority: 2
    },
    customXmlInserted: { type: "separate" },
    customXmlDeleted: { type: "separate" },
    paragraphPropertiesChanged: {
      type: "coalesce",
      family: "properties",
      priority: 2
    },
    sectionPropertiesChanged: { type: "separate" },
    runPropertiesChanged: {
      type: "coalesce",
      family: "properties",
      priority: 1
    }
  };
  const isStructuralType = (type) => type !== "insertion" && type !== "deletion" && type !== "replacement";
  const slotByKey = new Map;
  const ordered = [];
  const mergeIds = (survivor, dropped) => {
    const ids = new Set(survivor.coalescedRevisionIds ?? []);
    for (const id of dropped.coalescedRevisionIds ?? [])
      ids.add(id);
    ids.add(dropped.revisionId);
    ids.delete(survivor.revisionId);
    return [...ids];
  };
  for (const entry of raw) {
    if (!isStructuralType(entry.type)) {
      ordered.push(entry);
      continue;
    }
    const policy = STRUCTURAL_COALESCING[entry.type];
    if (policy.type === "separate") {
      ordered.push(entry);
      continue;
    }
    const key = `${policy.family}|${entry.author}|${entry.date ?? ""}`;
    const slot = slotByKey.get(key);
    if (slot === undefined) {
      slotByKey.set(key, {
        index: ordered.push(entry) - 1,
        priority: policy.priority
      });
      continue;
    }
    const existing = ordered[slot.index];
    if (policy.priority > slot.priority) {
      ordered[slot.index] = {
        ...entry,
        coalescedRevisionIds: mergeIds(entry, existing)
      };
      slotByKey.set(key, { index: slot.index, priority: policy.priority });
    } else {
      ordered[slot.index] = {
        ...existing,
        coalescedRevisionIds: mergeIds(existing, entry)
      };
    }
  }
  const inlineGroups = new Map;
  const merged = [];
  for (const entry of ordered) {
    const isInlineType = entry.type === "insertion" || entry.type === "deletion";
    if (!isInlineType) {
      merged.push({ ...entry });
      continue;
    }
    const key = `${entry.type}|${entry.author}|${entry.date ?? ""}|${nestedRevisionIds.has(entry.revisionId) ? entry.revisionId : ""}`;
    const group = inlineGroups.get(key);
    if (group) {
      const sep = group.to === entry.from ? "" : " ";
      group.text += sep + entry.text;
      group.to = entry.to;
      if (entry.revisionId !== group.revisionId) {
        const ids = new Set(group.coalescedRevisionIds ?? []);
        for (const id of entry.coalescedRevisionIds ?? [])
          ids.add(id);
        ids.add(entry.revisionId);
        ids.delete(group.revisionId);
        group.coalescedRevisionIds = ids.size > 0 ? [...ids] : undefined;
      }
    } else {
      const copy = { ...entry };
      inlineGroups.set(key, copy);
      merged.push(copy);
    }
  }
  const final = [];
  for (let i = 0;i < merged.length; i++) {
    const curr = merged[i];
    const next = merged[i + 1];
    if (curr.type === "deletion" && next && next.type === "insertion" && !nestedRevisionIds.has(curr.revisionId) && !nestedRevisionIds.has(next.revisionId) && curr.author === next.author && curr.to === next.from) {
      final.push({
        type: "replacement",
        text: next.text,
        deletedText: curr.text,
        author: curr.author,
        date: curr.date,
        from: curr.from,
        to: next.to,
        revisionId: curr.revisionId,
        insertionRevisionId: next.revisionId
      });
      i++;
    } else {
      final.push(curr);
    }
  }
  const inlineByKey = new Map;
  for (const e of final) {
    if (e.type === "insertion" || e.type === "deletion" || e.type === "replacement") {
      const k = `${e.author}|${e.date ?? ""}`;
      inlineByKey.set(k, [...inlineByKey.get(k) ?? [], e]);
    }
  }
  const foldedMarkLikeEntries = new Set;
  for (const e of final) {
    if (!isMarkLikeEntry(e))
      continue;
    const candidates = inlineByKey.get(`${e.author}|${e.date ?? ""}`) ?? [];
    const survivor = isCustomXmlEntry(e) ? candidates.find((candidate) => isAssociatedCustomXmlHost(e, candidate)) : candidates.at(0);
    if (!survivor)
      continue;
    const ids = new Set(survivor.coalescedRevisionIds ?? []);
    for (const id of e.coalescedRevisionIds ?? [])
      ids.add(id);
    ids.add(e.revisionId);
    ids.delete(survivor.revisionId);
    if (survivor.type === "replacement" && survivor.insertionRevisionId != null) {
      ids.delete(survivor.insertionRevisionId);
    }
    survivor.coalescedRevisionIds = ids.size > 0 ? [...ids] : undefined;
    foldedMarkLikeEntries.add(e);
  }
  const emptyTableEntries = new Set;
  const tableByKey = new Map;
  for (const e of final) {
    if (e.type !== "tableInserted" && e.type !== "tableDeleted")
      continue;
    const key = `${e.author}|${e.date ?? ""}`;
    const hasContent = e.text.trim().length > 0;
    if (hasContent) {
      continue;
    }
    emptyTableEntries.add(e);
    tableByKey.set(key, [...tableByKey.get(key) ?? [], e]);
  }
  for (const e of final) {
    if (!isMarkLikeEntry(e))
      continue;
    const candidates = tableByKey.get(`${e.author}|${e.date ?? ""}`) ?? [];
    const survivor = isCustomXmlEntry(e) ? candidates.find((candidate) => isAssociatedCustomXmlHost(e, candidate)) : candidates.at(0);
    if (!survivor)
      continue;
    const ids = new Set(survivor.coalescedRevisionIds ?? []);
    for (const id of e.coalescedRevisionIds ?? [])
      ids.add(id);
    ids.add(e.revisionId);
    ids.delete(survivor.revisionId);
    survivor.coalescedRevisionIds = ids.size > 0 ? [...ids] : undefined;
    foldedMarkLikeEntries.add(e);
  }
  const inlineHosts = final.filter((e) => e.type === "insertion" || e.type === "replacement");
  const foldedPropChanges = new Set;
  for (const e of final) {
    if (e.type !== "paragraphPropertiesChanged")
      continue;
    const host = inlineHosts.find((c) => c.author === e.author && c.from < e.to && e.from < c.to);
    if (!host)
      continue;
    const ids = new Set(mergeIds(host, e));
    if (host.type === "replacement" && host.insertionRevisionId != null) {
      ids.delete(host.insertionRevisionId);
    }
    host.coalescedRevisionIds = ids.size > 0 ? [...ids] : undefined;
    foldedPropChanges.add(e);
  }
  const deduped = final.filter((e) => {
    const key = `${e.author}|${e.date ?? ""}`;
    if (e.type === "tableInserted" || e.type === "tableDeleted") {
      return emptyTableEntries.has(e);
    }
    if (isMarkLikeEntry(e)) {
      return !foldedMarkLikeEntries.has(e);
    }
    if (e.type === "paragraphPropertiesChanged") {
      return !foldedPropChanges.has(e);
    }
    if (e.type === "insertion" || e.type === "deletion" || e.type === "replacement") {
      return !(tableByKey.get(key) ?? []).some((table) => isAssociatedEmptyTableHost(table, e));
    }
    return true;
  });
  return { entries: deduped, commentToRevision };
}
export {
  extractTrackedChanges
};
