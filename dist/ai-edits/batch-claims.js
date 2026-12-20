// src/ai-edits/batch-claims.ts
var compareBatchTieOrder = (leftIndex, rightIndex) => rightIndex - leftIndex;
var blockRolesOf = (claim) => {
  switch (claim.type) {
    case "text":
    case "annotation":
    case "split":
      return [{ block: claim.block, role: { kind: claim.type, claim } }];
    case "rewriteBlock":
    case "paragraphProperties":
      return [{ block: claim.block, role: { kind: claim.type } }];
    case "deleteBlock":
      return [
        {
          block: claim.block,
          role: {
            kind: "deleteBlock",
            keepsParagraph: claim.keepsParagraph,
            endsContainer: claim.endsContainer,
            paragraphsBefore: claim.paragraphsBefore,
            retiresBreakBefore: false,
            everyParagraphBeforeGoes: false
          }
        }
      ];
    case "merge":
      return [
        {
          block: claim.block,
          role: {
            kind: "mergeOwn",
            joinsNow: claim.joinsNow,
            setsProperties: claim.setsProperties
          }
        },
        {
          block: claim.next,
          role: {
            kind: "mergeNext",
            joinsNow: claim.joinsNow,
            setsProperties: claim.setsProperties
          }
        }
      ];
    default:
      return [];
  }
};
var followedByInsertion = (role) => ({
  ...role,
  keepsParagraph: false
});
var isPoint = ({ from, to }) => from === to;
var inlineRangesConflict = (left, right) => left.from < right.to && right.from < left.to || left.from === right.from && !(isPoint(left) && isPoint(right));
var contains = (outer, inner) => outer.from <= inner.from && inner.to <= outer.to;
var ROLE_RANK = {
  deleteBlock: 4,
  rewriteBlock: 3,
  mergeOwn: 2,
  mergeNext: 2,
  paragraphProperties: 1,
  split: 0,
  text: 0,
  annotation: 0
};
var rolesConflict = (left, right) => {
  if (ROLE_RANK[right.kind] > ROLE_RANK[left.kind]) {
    return rolesConflict(right, left);
  }
  switch (left.kind) {
    case "deleteBlock":
      switch (right.kind) {
        case "paragraphProperties":
          return left.endsContainer && (!left.keepsParagraph || left.retiresBreakBefore || left.everyParagraphBeforeGoes);
        case "mergeNext":
          return false;
        default:
          return true;
      }
    case "rewriteBlock":
      switch (right.kind) {
        case "paragraphProperties":
        case "mergeNext":
          return false;
        case "mergeOwn":
          return right.joinsNow;
        default:
          return true;
      }
    case "mergeOwn":
      switch (right.kind) {
        case "paragraphProperties":
          return left.setsProperties;
        case "text":
        case "annotation":
        case "mergeNext":
          return false;
        default:
          return true;
      }
    case "mergeNext":
      return right.kind === "paragraphProperties" && left.setsProperties;
    case "paragraphProperties":
      return right.kind === "split" || right.kind === "paragraphProperties";
    case "split":
    case "text":
    case "annotation": {
      if (right.kind === "paragraphProperties") {
        return left.kind === "split";
      }
      if (right.kind !== "split" && right.kind !== "text" && right.kind !== "annotation") {
        return true;
      }
      if (left.kind === "split" && right.kind === "split") {
        return true;
      }
      if (left.kind === "annotation" && right.kind === "annotation") {
        return false;
      }
      if (left.kind === "annotation" && contains(left.claim, right.claim)) {
        return false;
      }
      if (right.kind === "annotation" && contains(right.claim, left.claim)) {
        return false;
      }
      return inlineRangesConflict(left.claim, right.claim);
    }
  }
};
var insideAny = (ranges, position) => ranges.some(({ from, to }) => from <= position && position < to);
var strictlyInsideAny = (ranges, position) => ranges.some(({ from, to }) => from < position && position < to);
var removedRanges = (claim, earlier) => {
  const { column } = claim;
  if (column === undefined || column.spanned.length === 0)
    return claim.ranges;
  const removed = new Set([column.index]);
  for (const { claim: other } of earlier)
    if (other.table === claim.table && other.column !== undefined)
      removed.add(other.column.index);
  const emptied = column.spanned.filter(({ left, right }) => Array.from({ length: right - left }, (_, at) => left + at).every((at) => removed.has(at)));
  return emptied.length === 0 ? claim.ranges : [...claim.ranges, ...emptied];
};

class BatchClaims {
  blocks = new Map;
  insertions = new Map;
  joins = new Map;
  removals = [];
  folds = [];
  tables = new Map;
  rowInsertions = new Map;
  columnInsertions = new Map;
  keptParagraphs = new Map;
  retiresBreakBefore(role) {
    for (const { block, keepsBreak } of role.paragraphsBefore) {
      const entries = this.blocks.get(block) ?? [];
      if (entries.some((entry) => entry.role.kind === "deleteBlock")) {
        continue;
      }
      return keepsBreak && !entries.some((entry) => entry.role.kind === "mergeOwn");
    }
    return false;
  }
  settled(role) {
    return role.kind === "deleteBlock" ? {
      ...role,
      retiresBreakBefore: this.retiresBreakBefore(role),
      everyParagraphBeforeGoes: role.paragraphsBefore.length > 0 && role.paragraphsBefore.every(({ block }) => (this.blocks.get(block) ?? []).some((entry) => entry.role.kind === "deleteBlock"))
    } : role;
  }
  rolesOf(claim) {
    return blockRolesOf(claim).map(({ block, role }) => role.kind === "deleteBlock" && role.keepsParagraph && claim.type === "deleteBlock" && (this.insertions.has(claim.end) || this.insertions.has(claim.block)) ? { block, role: followedByInsertion(role) } : { block, role });
  }
  conflictOfFollowing(at) {
    const kept = this.keptParagraphs.get(at);
    if (kept === undefined) {
      return null;
    }
    const entries = this.blocks.get(kept.block) ?? [];
    const deletion = entries.find(({ operationId }) => operationId === kept.operationId);
    if (deletion?.role.kind !== "deleteBlock") {
      return null;
    }
    const followed = followedByInsertion(deletion.role);
    return entries.find(({ operationId, role }) => operationId !== kept.operationId && rolesConflict(followed, role))?.operationId ?? null;
  }
  conflictOf(claim) {
    for (const { block, role: claimed } of this.rolesOf(claim)) {
      const role = this.settled(claimed);
      for (const entry of this.blocks.get(block) ?? []) {
        if (rolesConflict(this.settled(entry.role), role)) {
          return entry.operationId;
        }
      }
      const fold = this.foldAt(block);
      if (fold !== null) {
        return fold;
      }
      if (role.kind === "deleteBlock") {
        continue;
      }
      for (const removal of this.removals) {
        if (insideAny(removal.claim.ranges, block)) {
          return removal.operationId;
        }
      }
    }
    switch (claim.type) {
      case "merge":
        return this.insertions.get(claim.next) ?? null;
      case "insertion": {
        const join = this.joins.get(claim.at);
        if (join !== undefined) {
          return join;
        }
        const fold = this.folds.find(({ ranges }) => strictlyInsideAny(ranges, claim.at));
        if (fold !== undefined) {
          return fold.operationId;
        }
        const following = this.conflictOfFollowing(claim.at);
        if (following !== null) {
          return following;
        }
        const removal = this.removals.find(({ claim: removed }) => strictlyInsideAny(removed.ranges, claim.at));
        return removal?.operationId ?? null;
      }
      case "tableStructure":
        return this.claimedInside(claim.folded) ?? this.removals.find(({ claim: removed }) => insideAny(removed.ranges, claim.table) || removed.table === claim.table && removed.axis !== claim.axis && (removed.axis === "row" || removed.axis === "column"))?.operationId ?? this.removals.find(({ claim: removed }) => removed.wholeTable && removed.table === claim.table)?.operationId ?? null;
      case "tableRemoval": {
        const ranges = removedRanges(claim, this.removals);
        if (claim.axis === "row") {
          const columnInsertion = this.columnInsertions.get(claim.table);
          if (columnInsertion !== undefined)
            return columnInsertion;
        }
        if (claim.axis === "column") {
          const rowInsertion = this.rowInsertions.get(claim.table);
          if (rowInsertion !== undefined)
            return rowInsertion;
        }
        if (claim.wholeTable) {
          const structural = this.tables.get(claim.table);
          if (structural !== undefined) {
            return structural;
          }
        }
        for (const removal of this.removals) {
          if (insideAny(removal.claim.ranges, claim.table) || insideAny(ranges, removal.claim.table) || removal.claim.table === claim.table && (removal.claim.wholeTable || claim.wholeTable || removal.claim.axis !== claim.axis)) {
            return removal.operationId;
          }
        }
        for (const [table, operationId] of this.tables) {
          if (strictlyInsideAny(ranges, table)) {
            return operationId;
          }
        }
        for (const [block, entries] of this.blocks) {
          const editor = entries.find(({ role }) => role.kind !== "deleteBlock");
          if (editor !== undefined && insideAny(ranges, block)) {
            return editor.operationId;
          }
        }
        for (const [at, operationId] of this.insertions) {
          if (strictlyInsideAny(ranges, at)) {
            return operationId;
          }
        }
        return null;
      }
      default:
        return null;
    }
  }
  foldAt(position) {
    return this.folds.find(({ ranges }) => insideAny(ranges, position))?.operationId ?? null;
  }
  claimedInside(ranges) {
    if (ranges.length === 0) {
      return null;
    }
    for (const [block, entries] of this.blocks) {
      const entry = entries[0];
      if (entry !== undefined && insideAny(ranges, block)) {
        return entry.operationId;
      }
    }
    for (const [at, operationId] of this.insertions) {
      if (strictlyInsideAny(ranges, at)) {
        return operationId;
      }
    }
    return null;
  }
  add(operationId, claim) {
    for (const { block, role } of this.rolesOf(claim)) {
      const entries = this.blocks.get(block);
      if (entries) {
        entries.push({ operationId, role });
      } else {
        this.blocks.set(block, [{ operationId, role }]);
      }
      if (claim.type === "deleteBlock" && role.kind === "deleteBlock" && role.keepsParagraph) {
        this.keptParagraphs.set(claim.end, { block, operationId });
        this.keptParagraphs.set(claim.block, { block, operationId });
      }
    }
    switch (claim.type) {
      case "merge":
        this.joins.set(claim.next, operationId);
        break;
      case "insertion": {
        if (!this.insertions.has(claim.at)) {
          this.insertions.set(claim.at, operationId);
        }
        const kept = this.keptParagraphs.get(claim.at);
        if (kept !== undefined) {
          this.keptParagraphs.delete(claim.at);
          for (const entry of this.blocks.get(kept.block) ?? []) {
            if (entry.operationId === kept.operationId && entry.role.kind === "deleteBlock") {
              entry.role = followedByInsertion(entry.role);
            }
          }
        }
        break;
      }
      case "tableStructure":
        if (claim.folded.length > 0) {
          this.folds.push({ operationId, ranges: claim.folded });
        }
        if (!this.tables.has(claim.table)) {
          this.tables.set(claim.table, operationId);
        }
        if (claim.axis === "row" && !this.rowInsertions.has(claim.table)) {
          this.rowInsertions.set(claim.table, operationId);
        }
        if (claim.axis === "column" && !this.columnInsertions.has(claim.table)) {
          this.columnInsertions.set(claim.table, operationId);
        }
        break;
      case "tableRemoval":
        this.removals.push({
          operationId,
          claim: { ...claim, ranges: removedRanges(claim, this.removals) }
        });
        if (!this.tables.has(claim.table)) {
          this.tables.set(claim.table, operationId);
        }
        break;
      default:
        break;
    }
  }
}
export {
  BatchClaims,
  compareBatchTieOrder
};
