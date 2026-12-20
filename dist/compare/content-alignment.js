// src/compare/content-alignment.ts
import { panic } from "better-result";
import {
  alignParagraphOrdinals
} from "../docx/paraIdAttribute.js";
import {
  alignTableColumns
} from "./column-alignment.js";
var MAX_CONTENT_ALIGNMENT_LCS_CELLS = 4000000;
var MAX_CONTENT_STRUCTURE_TOKEN_LOOKUPS = 4000000;
var createFolioContentAlignmentWorkSession = (options = {}) => {
  const lcsCells = options.lcsCells ?? MAX_CONTENT_ALIGNMENT_LCS_CELLS;
  const structuralTokenLookups = options.structuralTokenLookups ?? MAX_CONTENT_STRUCTURE_TOKEN_LOOKUPS;
  if (!Number.isSafeInteger(lcsCells) || lcsCells < 0 || lcsCells > MAX_CONTENT_ALIGNMENT_LCS_CELLS) {
    return panic("A content-alignment LCS allowance is outside the supported range", {
      lcsCells
    });
  }
  if (!Number.isSafeInteger(structuralTokenLookups) || structuralTokenLookups < 0 || structuralTokenLookups > MAX_CONTENT_STRUCTURE_TOKEN_LOOKUPS) {
    return panic("A content-alignment structural token allowance is outside the supported range", {
      structuralTokenLookups
    });
  }
  return {
    remainingLcsCells: lcsCells,
    remainingStructuralTokenLookups: structuralTokenLookups
  };
};
var exceedsFolioContentLcsBudget = (baseCount, revisedCount) => baseCount > 0 && revisedCount > 0 && baseCount > Math.floor(MAX_CONTENT_ALIGNMENT_LCS_CELLS / revisedCount);
var claimFolioContentAlignmentCells = (baseCount, revisedCount, workSession) => {
  if (baseCount === 0 || revisedCount === 0) {
    return true;
  }
  if (exceedsFolioContentLcsBudget(baseCount, revisedCount) || baseCount > Math.floor(workSession.remainingLcsCells / revisedCount)) {
    return false;
  }
  workSession.remainingLcsCells -= baseCount * revisedCount;
  return true;
};
var NON_WHITESPACE = /\S/u;
var PARAGRAPH_MARK_KIND_FAMILY = {
  heading: "paragraphMark",
  listItem: "paragraphMark",
  paragraph: "paragraphMark"
};
var blockKindsCanPair = (baseKind, revisedKind) => baseKind === revisedKind || Object.hasOwn(PARAGRAPH_MARK_KIND_FAMILY, baseKind) && Object.hasOwn(PARAGRAPH_MARK_KIND_FAMILY, revisedKind);
var folioContentIdStability = (block) => block.idStability ?? "stable";
var longestIncreasingFolioContentPairs = (pairs, options = {}) => {
  if (pairs.length === 0) {
    return [];
  }
  const coordinates = [
    ...new Set(pairs.map(({ revisedIndex }) => revisedIndex))
  ].toSorted((left, right) => left - right);
  const rankByCoordinate = new Map(coordinates.map((coordinate, index) => [coordinate, index + 1]));
  const treeIndexes = new Int32Array(coordinates.length + 1).fill(-1);
  const lengths = new Int32Array(pairs.length);
  const predecessors = new Int32Array(pairs.length).fill(-1);
  const priorities = new Int32Array(pairs.length);
  const earlier = ({ leftIndex, rightIndex }) => {
    const leftLength = lengths[leftIndex] ?? 0;
    const rightLength = lengths[rightIndex] ?? 0;
    if (leftLength !== rightLength)
      return leftLength > rightLength;
    if (leftLength === 0)
      return false;
    const leftPriority = priorities[leftIndex] ?? 0;
    const rightPriority = priorities[rightIndex] ?? 0;
    if (leftPriority !== rightPriority)
      return leftPriority > rightPriority;
    if (options.tieBreak === "minimum-tail") {
      const leftTail = pairs[leftIndex]?.revisedIndex ?? Number.POSITIVE_INFINITY;
      const rightTail = pairs[rightIndex]?.revisedIndex ?? Number.POSITIVE_INFINITY;
      if (leftTail !== rightTail)
        return leftTail < rightTail;
    }
    return leftIndex < rightIndex;
  };
  let bestEnd = 0;
  let groupStart = 0;
  while (groupStart < pairs.length) {
    const baseIndex = pairs[groupStart]?.baseIndex;
    let groupEnd = groupStart + 1;
    while (groupEnd < pairs.length && pairs[groupEnd]?.baseIndex === baseIndex) {
      groupEnd += 1;
    }
    for (let pairIndex = groupStart;pairIndex < groupEnd; pairIndex++) {
      const pair = pairs[pairIndex];
      const rank = pair === undefined ? undefined : rankByCoordinate.get(pair.revisedIndex);
      if (rank === undefined || pair === undefined) {
        continue;
      }
      let predecessorLength = 0;
      let predecessorIndex = -1;
      for (let cursor = rank - 1;cursor > 0; cursor -= cursor & -cursor) {
        const candidateIndex = treeIndexes[cursor] ?? -1;
        const candidateLength = lengths[candidateIndex] ?? 0;
        if (earlier({ leftIndex: candidateIndex, rightIndex: predecessorIndex })) {
          predecessorLength = candidateLength;
          predecessorIndex = candidateIndex;
        }
      }
      lengths[pairIndex] = predecessorLength + 1;
      predecessors[pairIndex] = predecessorIndex;
      priorities[pairIndex] = (priorities[predecessorIndex] ?? 0) + (options.priority?.(pair) ?? 0);
      if (earlier({ leftIndex: pairIndex, rightIndex: bestEnd })) {
        bestEnd = pairIndex;
      }
    }
    for (let pairIndex = groupStart;pairIndex < groupEnd; pairIndex++) {
      const pair = pairs[pairIndex];
      const rank = pair === undefined ? undefined : rankByCoordinate.get(pair.revisedIndex);
      if (rank === undefined) {
        continue;
      }
      for (let cursor = rank;cursor < treeIndexes.length; cursor += cursor & -cursor) {
        const currentIndex = treeIndexes[cursor] ?? -1;
        if (earlier({ leftIndex: pairIndex, rightIndex: currentIndex })) {
          treeIndexes[cursor] = pairIndex;
        }
      }
    }
    groupStart = groupEnd;
  }
  const ordered = [];
  for (let cursor = bestEnd;cursor !== -1; cursor = predecessors[cursor] ?? -1) {
    const pair = pairs[cursor];
    if (pair) {
      ordered.push(pair);
    }
  }
  return ordered.toReversed();
};
var containerPathKeyOf = ({
  containerPath
}) => containerPath === undefined || containerPath.length === 0 ? null : JSON.stringify(containerPath.map(({ kind, id }) => [kind, id]));
var blockPairingTableFactsOf = ({
  table
}) => {
  if (!table) {
    return { type: "body" };
  }
  return {
    type: "table",
    outerTableIndex: table.outerTableIndex,
    tableIndex: table.tableIndex,
    rowIndex: table.rowIndex,
    cellIndex: table.cellIndex
  };
};
var prepareAlignmentBlocks = ({
  baseBlocks,
  revisedBlocks,
  idStability
}) => {
  const ROOT_CONTAINER_PATH_TOKEN = 0;
  const containerPathTokens = new Map;
  let nextContainerPathToken = ROOT_CONTAINER_PATH_TOKEN + 1;
  const containerPathTokenOf = (block) => {
    const key = containerPathKeyOf(block);
    if (key === null) {
      return ROOT_CONTAINER_PATH_TOKEN;
    }
    const existing = containerPathTokens.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const token = nextContainerPathToken++;
    containerPathTokens.set(key, token);
    return token;
  };
  const prepare = (blocks) => blocks.map((block, index) => ({
    block,
    index,
    pairingFacts: {
      containerPathToken: containerPathTokenOf(block),
      id: block.id,
      idStability: idStability(block),
      kind: block.kind,
      table: blockPairingTableFactsOf(block)
    }
  }));
  return { base: prepare(baseBlocks), revised: prepare(revisedBlocks) };
};
var uniqueBlocksByText = ({
  blocks,
  from,
  to
}) => {
  const blocksByText = new Map;
  for (let index = from;index < to; index++) {
    const block = blocks[index];
    if (!block) {
      continue;
    }
    const text = block.block.text;
    if (!NON_WHITESPACE.test(text)) {
      continue;
    }
    blocksByText.set(text, blocksByText.has(text) ? null : block);
  }
  return blocksByText;
};
var withContentAgreeingIds = ({
  prepared,
  workSession,
  structuralScope
}) => {
  const baseById = uniqueStableBlocks(prepared.base);
  const revisedById = uniqueStableBlocks(prepared.revised);
  const untrusted = new Set;
  let exact;
  for (const [id, baseBlock] of baseById) {
    const revisedBlock = revisedById.get(id);
    if (baseBlock === null || revisedBlock === undefined || revisedBlock === null)
      continue;
    const { block: base } = baseBlock;
    const { block: revised } = revisedBlock;
    if (base.text === revised.text || !Object.hasOwn(PARAGRAPH_MARK_KIND_FAMILY, base.kind) || !Object.hasOwn(PARAGRAPH_MARK_KIND_FAMILY, revised.kind))
      continue;
    exact ??= {
      base: uniqueBlocksByText({
        blocks: prepared.base,
        from: 0,
        to: prepared.base.length
      }),
      revised: uniqueBlocksByText({
        blocks: prepared.revised,
        from: 0,
        to: prepared.revised.length
      }),
      baseIds: new Set(prepared.base.map(({ block }) => block.id)),
      revisedIds: new Set(prepared.revised.map(({ block }) => block.id))
    };
    const baseCounterpart = exact.base.get(revised.text);
    const revisedCounterpart = exact.revised.get(base.text);
    const baseCounterpartCanPair = baseCounterpart != null && blocksCanPair({
      base: baseCounterpart.pairingFacts,
      revised: revisedBlock.pairingFacts,
      stableIdMismatch: "pair",
      structuralScope
    });
    const revisedCounterpartCanPair = revisedCounterpart != null && blocksCanPair({
      base: baseBlock.pairingFacts,
      revised: revisedCounterpart.pairingFacts,
      stableIdMismatch: "pair",
      structuralScope
    });
    if (exact.base.get(base.text) === baseBlock && exact.revised.get(revised.text) === revisedBlock && (baseCounterpartCanPair && revisedCounterpartCanPair || baseCounterpartCanPair && revisedCounterpart === undefined && baseById.get(baseCounterpart.pairingFacts.id) === baseCounterpart && !exact.revisedIds.has(baseCounterpart.pairingFacts.id) || revisedCounterpartCanPair && baseCounterpart === undefined && revisedById.get(revisedCounterpart.pairingFacts.id) === revisedCounterpart && !exact.baseIds.has(revisedCounterpart.pairingFacts.id))) {
      untrusted.add(id);
      continue;
    }
    const similarity = gapBlockSimilarity(gapBlockTokens(base.text), gapBlockTokens(revised.text), workSession);
    if (similarity.status === "measured" && similarity.value < GAP_PAIR_SIMILARITY_THRESHOLD)
      untrusted.add(id);
  }
  if (untrusted.size === 0)
    return prepared;
  const released = (blocks, side) => blocks.map((block) => block.pairingFacts.idStability === "stable" && untrusted.has(block.pairingFacts.id) ? {
    ...block,
    pairingFacts: {
      ...block.pairingFacts,
      id: `${side}\x00${block.pairingFacts.id}`,
      idStability: "positional"
    }
  } : block);
  return {
    base: released(prepared.base, "base"),
    revised: released(prepared.revised, "revised")
  };
};
var blocksCanPair = ({
  base,
  revised,
  stableIdMismatch,
  structuralScope
}) => {
  if (!blockKindsCanPair(base.kind, revised.kind) || base.containerPathToken !== revised.containerPathToken) {
    return false;
  }
  if (base.table.type !== revised.table.type) {
    return false;
  }
  if (structuralScope === "document" && base.table.type === "table" && revised.table.type === "table" && (base.table.outerTableIndex !== revised.table.outerTableIndex || base.table.tableIndex !== revised.table.tableIndex || base.table.rowIndex !== revised.table.rowIndex || base.table.cellIndex !== revised.table.cellIndex)) {
    return false;
  }
  return !(stableIdMismatch === "separate" && base.idStability === "stable" && revised.idStability === "stable" && base.id !== revised.id);
};
var uniqueStableBlocks = (blocks) => {
  const blocksById = new Map;
  for (const block of blocks) {
    if (block.pairingFacts.idStability !== "stable") {
      continue;
    }
    blocksById.set(block.pairingFacts.id, blocksById.has(block.pairingFacts.id) ? null : block);
  }
  return blocksById;
};
var pairByStableId = ({
  base,
  revised,
  canPair
}) => {
  const baseBlockById = uniqueStableBlocks(base);
  const revisedBlockById = uniqueStableBlocks(revised);
  const candidates = [];
  for (const baseBlock of base) {
    if (baseBlockById.get(baseBlock.pairingFacts.id) !== baseBlock) {
      continue;
    }
    const revisedBlock = revisedBlockById.get(baseBlock.pairingFacts.id);
    if (!revisedBlock) {
      continue;
    }
    if (canPair(baseBlock, revisedBlock)) {
      candidates.push({
        baseIndex: baseBlock.index,
        revisedIndex: revisedBlock.index
      });
    }
  }
  return longestIncreasingFolioContentPairs(candidates);
};
var hasStrongerRetiredCounterpart = ({
  source,
  target,
  candidates,
  canPair,
  tokens,
  workSession
}) => {
  if (candidates.length === 0 || source.block.text === target.block.text)
    return false;
  if (!claimFolioContentAlignmentCells(1, candidates.length, workSession))
    return false;
  const compatibleCandidates = candidates.filter(canPair);
  if (compatibleCandidates.length === 0)
    return false;
  const targetTokens = tokens(target.block.text);
  const original = gapBlockSimilarity(tokens(source.block.text), targetTokens, workSession);
  if (original.status === "budget-exceeded")
    return false;
  const originalScore = gapSimilarityScore(original.value);
  let best = originalScore;
  let strongest = 0;
  for (const candidate of compatibleCandidates) {
    const candidateTokens = tokens(candidate.block.text);
    if (candidateTokens.total === 0 || targetTokens.total === 0)
      continue;
    const measured = gapBlockSimilarity(candidateTokens, targetTokens, workSession);
    if (measured.status === "budget-exceeded")
      return false;
    const score = gapSimilarityScore(measured.value);
    if (measured.value < GAP_PAIR_SIMILARITY_THRESHOLD || score <= originalScore)
      continue;
    if (score > best) {
      best = score;
      strongest = 1;
    } else if (score === best) {
      strongest += 1;
    }
  }
  return strongest === 1;
};
var pairByResidualIdContinuity = ({
  baseBlocks,
  revisedBlocks,
  baseIds,
  revisedIds,
  workSession,
  baseFrom,
  baseTo,
  revisedFrom,
  revisedTo,
  canPair
}) => {
  const uniqueBlocksById = ({
    blocks,
    from,
    to
  }) => {
    const blocksById = new Map;
    for (let index = from;index < to; index++) {
      const block = blocks[index];
      if (!block) {
        continue;
      }
      blocksById.set(block.pairingFacts.id, blocksById.has(block.pairingFacts.id) ? null : block);
    }
    return blocksById;
  };
  const baseBlocksById = uniqueBlocksById({
    blocks: baseBlocks,
    from: baseFrom,
    to: baseTo
  });
  const revisedBlocksById = uniqueBlocksById({
    blocks: revisedBlocks,
    from: revisedFrom,
    to: revisedTo
  });
  const tokenProfiles = new Map;
  const tokens = (text) => {
    const known = tokenProfiles.get(text);
    if (known !== undefined)
      return known;
    const profile = gapBlockTokens(text);
    tokenProfiles.set(text, profile);
    return profile;
  };
  const baseGap = baseBlocks.slice(baseFrom, baseTo).filter(({ block }) => !revisedIds.has(block.id));
  const revisedGap = revisedBlocks.slice(revisedFrom, revisedTo).filter(({ block }) => !baseIds.has(block.id));
  const candidates = [];
  for (const [id, baseBlock] of baseBlocksById) {
    const revisedBlock = revisedBlocksById.get(id);
    if (!baseBlock || !revisedBlock) {
      continue;
    }
    const baseStability = baseBlock.pairingFacts.idStability;
    const revisedStability = revisedBlock.pairingFacts.idStability;
    if (baseStability === revisedStability || !canPair(baseBlock, revisedBlock)) {
      continue;
    }
    if (hasStrongerRetiredCounterpart({
      source: baseBlock,
      target: revisedBlock,
      candidates: baseGap,
      canPair: (candidate) => canPair(candidate, revisedBlock),
      tokens,
      workSession
    }) || hasStrongerRetiredCounterpart({
      source: revisedBlock,
      target: baseBlock,
      candidates: revisedGap,
      canPair: (candidate) => canPair(baseBlock, candidate),
      tokens,
      workSession
    }))
      continue;
    candidates.push({
      baseIndex: baseBlock.index,
      revisedIndex: revisedBlock.index
    });
  }
  return longestIncreasingFolioContentPairs(candidates);
};
var pairByUniqueExactText = ({
  base,
  revised,
  baseFrom,
  baseTo,
  revisedFrom,
  revisedTo,
  canPair
}) => {
  const baseBlocksByText = uniqueBlocksByText({
    blocks: base,
    from: baseFrom,
    to: baseTo
  });
  const revisedBlocksByText = uniqueBlocksByText({
    blocks: revised,
    from: revisedFrom,
    to: revisedTo
  });
  const candidates = [];
  for (const [text, baseBlock] of baseBlocksByText) {
    const revisedBlock = revisedBlocksByText.get(text);
    if (!baseBlock || !revisedBlock) {
      continue;
    }
    if (canPair(baseBlock, revisedBlock)) {
      candidates.push({
        baseIndex: baseBlock.index,
        revisedIndex: revisedBlock.index
      });
    }
  }
  const orderedCandidates = candidates.toSorted((left, right) => left.baseIndex - right.baseIndex || left.revisedIndex - right.revisedIndex);
  if (orderedCandidates.length === 0) {
    return [];
  }
  return longestIncreasingFolioContentPairs(orderedCandidates, {
    tieBreak: "minimum-tail",
    priority: ({ baseIndex, revisedIndex }) => {
      const baseBlock = base[baseIndex];
      const revisedBlock = revised[revisedIndex];
      return baseBlock && revisedBlock && baseBlock.pairingFacts.id === revisedBlock.pairingFacts.id && baseBlock.pairingFacts.idStability !== revisedBlock.pairingFacts.idStability ? 1 : 0;
    }
  });
};
var pairByNestedUniqueExactText = (gap) => {
  const { workSession } = gap;
  const anchors = [];
  const pending = [gap];
  for (let current = pending.pop();current !== undefined; current = pending.pop()) {
    const found = pairByUniqueExactText(current);
    if (found.length === 0) {
      continue;
    }
    for (const pair of found)
      anchors.push(pair);
    let baseFrom = current.baseFrom;
    let revisedFrom = current.revisedFrom;
    for (const anchor of [
      ...found,
      { baseIndex: current.baseTo, revisedIndex: current.revisedTo }
    ]) {
      const size = anchor.baseIndex - baseFrom + (anchor.revisedIndex - revisedFrom);
      if (anchor.baseIndex > baseFrom && anchor.revisedIndex > revisedFrom && size <= workSession.remainingStructuralTokenLookups) {
        workSession.remainingStructuralTokenLookups -= size;
        pending.push({
          base: gap.base,
          revised: gap.revised,
          baseFrom,
          baseTo: anchor.baseIndex,
          revisedFrom,
          revisedTo: anchor.revisedIndex,
          canPair: gap.canPair,
          workSession
        });
      }
      baseFrom = anchor.baseIndex + 1;
      revisedFrom = anchor.revisedIndex + 1;
    }
  }
  return anchors.toSorted((left, right) => left.baseIndex - right.baseIndex || left.revisedIndex - right.revisedIndex);
};
var pairsInAnchorGaps = ({
  baseLength,
  revisedLength,
  anchors,
  pairGap
}) => {
  const pairs = [];
  let baseFrom = 0;
  let revisedFrom = 0;
  for (const anchor of [
    ...anchors,
    { baseIndex: baseLength, revisedIndex: revisedLength }
  ]) {
    if (baseFrom < anchor.baseIndex && revisedFrom < anchor.revisedIndex) {
      for (const pair of pairGap(baseFrom, anchor.baseIndex, revisedFrom, anchor.revisedIndex)) {
        pairs.push(pair);
      }
    }
    baseFrom = anchor.baseIndex + 1;
    revisedFrom = anchor.revisedIndex + 1;
  }
  return pairs;
};
var crossedExactTextBlocks = ({
  base,
  revised,
  anchors,
  canPair
}) => {
  const uniqueUnanchoredByText = (blocks, anchored) => {
    const blocksByText = new Map;
    for (const block of blocks) {
      if (anchored.has(block.index) || !NON_WHITESPACE.test(block.block.text)) {
        continue;
      }
      const { text } = block.block;
      blocksByText.set(text, blocksByText.has(text) ? null : block);
    }
    return blocksByText;
  };
  const baseByText = uniqueUnanchoredByText(base, new Set(anchors.map(({ baseIndex }) => baseIndex)));
  const revisedByText = uniqueUnanchoredByText(revised, new Set(anchors.map(({ revisedIndex }) => revisedIndex)));
  const crossedBase = new Set;
  const crossedRevised = new Set;
  for (const [text, baseBlock] of baseByText) {
    const revisedBlock = revisedByText.get(text);
    if (!baseBlock || !revisedBlock || !canPair(baseBlock, revisedBlock)) {
      continue;
    }
    crossedBase.add(baseBlock.index);
    crossedRevised.add(revisedBlock.index);
  }
  return { base: crossedBase, revised: crossedRevised };
};
var GAP_PAIR_SIMILARITY_THRESHOLD = 0.5;
var GAP_PAIR_SIMILARITY_SCALE = 1000;
var gapSimilarityScore = (value) => Math.round(value * GAP_PAIR_SIMILARITY_SCALE);
var gapBlockTokens = (text) => {
  const counts = new Map;
  let total = 0;
  for (const match of text.toLowerCase().matchAll(/[\p{L}\p{M}\p{N}]+/gu)) {
    total += 1;
    counts.set(match[0], (counts.get(match[0]) ?? 0) + 1);
  }
  return { counts, total };
};
var gapBlockSimilarity = (base, revised, workSession) => {
  if (base.total === 0 && revised.total === 0) {
    return { status: "measured", value: 1 };
  }
  if (base.total === 0 || revised.total === 0) {
    return { status: "measured", value: GAP_PAIR_SIMILARITY_THRESHOLD };
  }
  const [tokens, counterparts] = base.counts.size <= revised.counts.size ? [base.counts, revised.counts] : [revised.counts, base.counts];
  if (tokens.size > workSession.remainingStructuralTokenLookups) {
    return { status: "budget-exceeded" };
  }
  workSession.remainingStructuralTokenLookups -= tokens.size;
  let shared = 0;
  for (const [token, count] of tokens) {
    shared += Math.min(count, counterparts.get(token) ?? 0);
  }
  return {
    status: "measured",
    value: 2 * shared / (base.total + revised.total)
  };
};
var pairGapBySimilarity = ({
  base,
  revised,
  canPair,
  workSession
}) => {
  const baseCount = base.length;
  const revisedCount = revised.length;
  if (!claimFolioContentAlignmentCells(baseCount, revisedCount, workSession)) {
    return null;
  }
  const revisedTokens = revised.map((block) => gapBlockTokens(block.block.text));
  const similarityStep = Math.min(baseCount, revisedCount) + 1;
  const similarity = new Float64Array(baseCount * revisedCount).fill(-1);
  const candidateBase = new Set;
  const candidateRevised = new Set;
  for (const [baseOffset, baseBlock] of base.entries()) {
    const baseTokens = gapBlockTokens(baseBlock.block.text);
    for (const [revisedOffset, revisedBlock] of revised.entries()) {
      if (!canPair(baseBlock, revisedBlock)) {
        continue;
      }
      const tokens = revisedTokens[revisedOffset] ?? panic("A gap block has no token profile");
      const measured = baseBlock.block.text === revisedBlock.block.text ? { status: "measured", value: 1 } : gapBlockSimilarity(baseTokens, tokens, workSession);
      if (measured.status === "budget-exceeded") {
        return null;
      }
      if (measured.value >= GAP_PAIR_SIMILARITY_THRESHOLD) {
        const sameLabel = baseBlock.block.displayLabel !== undefined && baseBlock.block.displayLabel === revisedBlock.block.displayLabel;
        similarity[baseOffset * revisedCount + revisedOffset] = gapSimilarityScore(measured.value) * similarityStep + (sameLabel ? 1 : 0);
        candidateBase.add(baseOffset);
        candidateRevised.add(revisedOffset);
      }
    }
  }
  const width = revisedCount + 1;
  const scores = new Float64Array((baseCount + 1) * width);
  const cellSimilarity = (baseOffset, revisedOffset) => similarity[baseOffset * revisedCount + revisedOffset] ?? -1;
  const score = (row, column) => scores[row * width + column] ?? 0;
  for (let row = baseCount - 1;row >= 0; row--) {
    for (let column = revisedCount - 1;column >= 0; column--) {
      const cell = cellSimilarity(row, column);
      scores[row * width + column] = Math.max(score(row + 1, column), score(row, column + 1), cell < 0 ? 0 : score(row + 1, column + 1) + cell);
    }
  }
  const pairs = [];
  let row = 0;
  let column = 0;
  while (row < baseCount && column < revisedCount) {
    const cell = cellSimilarity(row, column);
    if (cell >= 0 && score(row, column) === score(row + 1, column + 1) + cell) {
      pairs.push({ baseIndex: row, revisedIndex: column });
      row += 1;
      column += 1;
    } else if (score(row, column) === score(row + 1, column)) {
      row += 1;
    } else {
      column += 1;
    }
  }
  return { pairs, candidateBase, candidateRevised };
};
var contentIdentityOwnership = ({
  baseBlocks,
  revisedBlocks
}) => ({
  baseIds: new Set(baseBlocks.map(({ id }) => id)),
  revisedIds: new Set(revisedBlocks.map(({ id }) => id))
});
var alignFolioContentBlocksInScope = (baseBlocks, revisedBlocks, options) => {
  const stableIdMismatch = options.stableIdMismatch ?? "separate";
  const idStability = options.idStability ?? folioContentIdStability;
  const workSession = options.workSession ?? createFolioContentAlignmentWorkSession();
  const prepared = withContentAgreeingIds({
    prepared: prepareAlignmentBlocks({
      baseBlocks,
      revisedBlocks,
      idStability
    }),
    workSession,
    structuralScope: options.structuralScope
  });
  const canPair = (baseBlock, revisedBlock) => blocksCanPair({
    base: baseBlock.pairingFacts,
    revised: revisedBlock.pairingFacts,
    stableIdMismatch,
    structuralScope: options.structuralScope
  });
  const stableIdAnchors = pairByStableId({
    base: prepared.base,
    revised: prepared.revised,
    canPair
  });
  const exactTextAnchors = pairsInAnchorGaps({
    baseLength: prepared.base.length,
    revisedLength: prepared.revised.length,
    anchors: stableIdAnchors,
    pairGap: (baseFrom, baseTo, revisedFrom, revisedTo) => pairByNestedUniqueExactText({
      base: prepared.base,
      revised: prepared.revised,
      baseFrom,
      baseTo,
      revisedFrom,
      revisedTo,
      canPair,
      workSession
    })
  });
  const exactAndStableAnchors = [
    ...stableIdAnchors,
    ...exactTextAnchors
  ].toSorted((left, right) => left.baseIndex - right.baseIndex || left.revisedIndex - right.revisedIndex);
  const { baseIds, revisedIds } = options.identityOwnership;
  const continuityAnchors = pairsInAnchorGaps({
    baseLength: prepared.base.length,
    revisedLength: prepared.revised.length,
    anchors: exactAndStableAnchors,
    pairGap: (baseFrom, baseTo, revisedFrom, revisedTo) => pairByResidualIdContinuity({
      baseBlocks: prepared.base,
      revisedBlocks: prepared.revised,
      baseIds,
      revisedIds,
      workSession,
      baseFrom,
      baseTo,
      revisedFrom,
      revisedTo,
      canPair
    })
  });
  const anchors = [...exactAndStableAnchors, ...continuityAnchors].toSorted((left, right) => left.baseIndex - right.baseIndex || left.revisedIndex - right.revisedIndex);
  const crossed = crossedExactTextBlocks({
    base: prepared.base,
    revised: prepared.revised,
    anchors,
    canPair
  });
  const events = [];
  const fusesACrossing = (baseBlock, revisedBlock) => baseBlock.block.text !== revisedBlock.block.text && crossed.base.has(baseBlock.index) && crossed.revised.has(revisedBlock.index);
  const emitPositionalGap = (baseFrom, baseTo, revisedFrom, revisedTo) => {
    const pairedCount = Math.min(baseTo - baseFrom, revisedTo - revisedFrom);
    for (let offset = 0;offset < pairedCount; offset++) {
      const baseBlock = prepared.base[baseFrom + offset];
      const revisedBlock = prepared.revised[revisedFrom + offset];
      if (baseBlock && revisedBlock) {
        if (fusesACrossing(baseBlock, revisedBlock) || !canPair(baseBlock, revisedBlock)) {
          events.push({ type: "baseOnly", block: baseBlock.block });
          events.push({ type: "revisedOnly", block: revisedBlock.block });
        } else {
          events.push({
            type: "pair",
            baseBlock: baseBlock.block,
            revisedBlock: revisedBlock.block
          });
        }
      }
    }
    for (let index = baseFrom + pairedCount;index < baseTo; index++) {
      const block = prepared.base[index]?.block;
      if (block) {
        events.push({ type: "baseOnly", block });
      }
    }
    for (let index = revisedFrom + pairedCount;index < revisedTo; index++) {
      const block = prepared.revised[index]?.block;
      if (block) {
        events.push({ type: "revisedOnly", block });
      }
    }
  };
  const emitGap = (baseFrom, baseTo, revisedFrom, revisedTo) => {
    if (baseFrom === baseTo || revisedFrom === revisedTo) {
      emitPositionalGap(baseFrom, baseTo, revisedFrom, revisedTo);
      return;
    }
    const pairing = pairGapBySimilarity({
      base: prepared.base.slice(baseFrom, baseTo),
      revised: prepared.revised.slice(revisedFrom, revisedTo),
      canPair: (baseBlock, revisedBlock) => !fusesACrossing(baseBlock, revisedBlock) && canPair(baseBlock, revisedBlock),
      workSession
    });
    if (pairing === null) {
      emitPositionalGap(baseFrom, baseTo, revisedFrom, revisedTo);
      return;
    }
    const { pairs, candidateBase, candidateRevised } = pairing;
    let baseCursor = baseFrom;
    let revisedCursor = revisedFrom;
    const hasCandidate = (candidates, from, to) => {
      for (let offset = from;offset < to; offset++) {
        if (candidates.has(offset)) {
          return true;
        }
      }
      return false;
    };
    const emitUnpairedUntil = (baseEnd, revisedEnd) => {
      if (baseEnd - baseCursor === revisedEnd - revisedCursor && !hasCandidate(candidateBase, baseCursor - baseFrom, baseEnd - baseFrom) && !hasCandidate(candidateRevised, revisedCursor - revisedFrom, revisedEnd - revisedFrom)) {
        emitPositionalGap(baseCursor, baseEnd, revisedCursor, revisedEnd);
        baseCursor = baseEnd;
        revisedCursor = revisedEnd;
        return;
      }
      for (;baseCursor < baseEnd; baseCursor++) {
        const block = prepared.base[baseCursor]?.block;
        if (block) {
          events.push({ type: "baseOnly", block });
        }
      }
      for (;revisedCursor < revisedEnd; revisedCursor++) {
        const block = prepared.revised[revisedCursor]?.block;
        if (block) {
          events.push({ type: "revisedOnly", block });
        }
      }
    };
    for (const pair of pairs) {
      emitUnpairedUntil(baseFrom + pair.baseIndex, revisedFrom + pair.revisedIndex);
      const baseBlock = prepared.base[baseCursor]?.block;
      const revisedBlock = prepared.revised[revisedCursor]?.block;
      if (baseBlock && revisedBlock) {
        events.push({ type: "pair", baseBlock, revisedBlock });
      }
      baseCursor += 1;
      revisedCursor += 1;
    }
    emitUnpairedUntil(baseTo, revisedTo);
  };
  let baseCursor = 0;
  let revisedCursor = 0;
  for (const anchor of anchors) {
    emitGap(baseCursor, anchor.baseIndex, revisedCursor, anchor.revisedIndex);
    const baseBlock = prepared.base[anchor.baseIndex]?.block;
    const revisedBlock = prepared.revised[anchor.revisedIndex]?.block;
    if (baseBlock && revisedBlock) {
      events.push({ type: "pair", baseBlock, revisedBlock });
    }
    baseCursor = anchor.baseIndex + 1;
    revisedCursor = anchor.revisedIndex + 1;
  }
  emitGap(baseCursor, prepared.base.length, revisedCursor, prepared.revised.length);
  return events;
};
var alignFolioContentBlocks = (baseBlocks, revisedBlocks, options = {}) => alignFolioContentBlocksInScope(baseBlocks, revisedBlocks, {
  ...options,
  structuralScope: "document",
  identityOwnership: contentIdentityOwnership({ baseBlocks, revisedBlocks })
});
var BODY_MOVE_BUCKET = 0;
var scopedAlignmentSteps = (events, context, bucketForBlock) => {
  const steps = [];
  let gap = context.nextGap++;
  for (const event of events) {
    if (event.type === "pair") {
      steps.push(event);
      gap = context.nextGap++;
      continue;
    }
    steps.push({
      ...event,
      moveScope: { bucket: bucketForBlock(event.block), gap }
    });
  }
  return steps;
};
var contentBlocksShareContainerPath = (left, right) => containerPathKeyOf(left) === containerPathKeyOf(right);
var splitSegments = (blocks) => {
  const segments = [];
  let currentTableIndex = null;
  for (const block of blocks) {
    const tableIndex = block.table?.outerTableIndex ?? null;
    const containerPathKey = block.table ? null : containerPathKeyOf(block);
    const current = segments.at(-1);
    if (current !== undefined && currentTableIndex === tableIndex && current.containerPathKey === containerPathKey) {
      current.blocks.push(block);
      continue;
    }
    segments.push(block.table ? {
      kind: "table",
      blocks: [block],
      containerPathKey: null,
      structuralKey: JSON.stringify(["table", null])
    } : {
      kind: "body",
      blocks: [block],
      containerPathKey,
      structuralKey: JSON.stringify(["body", containerPathKey])
    });
    currentTableIndex = tableIndex;
  }
  return segments;
};
var groupFolioContentTableRows = (blocks) => {
  const rows = new Map;
  for (const block of blocks) {
    if (!block.table) {
      continue;
    }
    const key = `${String(block.table.tableIndex)}:${String(block.table.rowIndex)}`;
    const row = rows.get(key);
    if (row) {
      row.push(block);
    } else {
      rows.set(key, [block]);
    }
  }
  return [...rows.values()];
};
var cellRunOrdinals = (blocks) => {
  const ordinals = new Map;
  const runByCell = new Map;
  let previousKey = null;
  for (const block of blocks) {
    const { table } = block;
    if (!table) {
      continue;
    }
    const key = `${String(table.tableIndex)}:${String(table.rowIndex)}:${String(table.cellIndex)}`;
    const seen = runByCell.get(key) ?? -1;
    const run = key === previousKey ? seen : seen + 1;
    runByCell.set(key, run);
    ordinals.set(block, run);
    previousKey = key;
  }
  return ordinals;
};
var groupTables = (blocks) => {
  const tables = new Map;
  for (const block of blocks) {
    const tableIndex = block.table?.tableIndex;
    if (tableIndex === undefined) {
      continue;
    }
    const table = tables.get(tableIndex);
    if (table) {
      table.push(block);
    } else {
      tables.set(tableIndex, [block]);
    }
  }
  return [...tables.values()];
};
var CONTENT_STRUCTURE_PAIR_SIMILARITY = 0.5;
var CONTENT_STRUCTURE_SIMILARITY_SCALE = 1000;
var MAX_CONTENT_STRUCTURE_PROFILE_BLOCKS = 128;
var MAX_CONTENT_STRUCTURE_PROFILE_TEXT_CODE_UNITS = 16384;
var MAX_CONTENT_STRUCTURE_PROFILE_TOKENS = 64;
var MAX_CONTENT_STRUCTURE_PROFILE_KIND_CODE_UNITS = 256;
var CONTENT_STRUCTURE_ANCHOR_MINIMUM_WORD_COUNT = 3;
var CONTENT_DIGEST_SEEDS = [
  2166136261,
  2654435769,
  2246822507,
  3266489909
];
var CONTENT_DIGEST_PRIMES = [
  16777619,
  1540483477,
  668265263,
  374761393
];
var foldContentDigest = (lanes, text) => {
  for (let index = 0;index < text.length; index++) {
    const unit = text.charCodeAt(index);
    for (let lane = 0;lane < lanes.length; lane++) {
      lanes[lane] = Math.imul((lanes[lane] ?? 0) ^ unit, CONTENT_DIGEST_PRIMES[lane] ?? 1);
    }
  }
  for (let lane = 0;lane < lanes.length; lane++) {
    lanes[lane] = Math.imul((lanes[lane] ?? 0) ^ text.length, CONTENT_DIGEST_PRIMES[lane] ?? 1);
  }
};
var renderContentDigest = (lanes, blockCount) => `${String(blockCount)}:${[...lanes].map((lane) => (lane >>> 0).toString(36)).join(":")}`;
var createContentStructureProfile = ({
  blocks,
  blockStructure,
  idStability,
  physicalCellCount,
  retainContainerIdentity = false
}) => {
  let containerIdentity = null;
  if (retainContainerIdentity) {
    if (blocks.length > MAX_CONTENT_STRUCTURE_PROFILE_BLOCKS) {
      containerIdentity = { status: "unavailable" };
    } else {
      const blockIds = [];
      const idStabilities = [];
      for (const block of blocks) {
        blockIds.push(block.id);
        idStabilities.push(idStability(block));
      }
      containerIdentity = { status: "available", blockIds, idStabilities };
    }
  }
  const profiledBlockCount = Math.min(blocks.length, MAX_CONTENT_STRUCTURE_PROFILE_BLOCKS);
  const blockIds = [];
  const stableIds = [];
  for (let index = 0;index < profiledBlockCount; index++) {
    const block = blocks[index];
    if (block) {
      blockIds.push(block.id);
      if (idStability(block) === "stable") {
        stableIds.push(block.id);
      }
    }
  }
  const lanes = Int32Array.from(CONTENT_DIGEST_SEEDS);
  for (const block of blocks) {
    foldContentDigest(lanes, JSON.stringify([...blockStructure(block), block.kind, block.text]));
  }
  const identity = {
    blockIds,
    containerIdentity,
    contentDigest: renderContentDigest(lanes, blocks.length),
    physicalCellCount: physicalCellCount ?? null,
    stableIds
  };
  const overCap = {
    ...identity,
    anchors: { status: "skipped-over-cap" },
    tokens: { status: "skipped-over-cap" }
  };
  if (blocks.length > MAX_CONTENT_STRUCTURE_PROFILE_BLOCKS) {
    return overCap;
  }
  let textCodeUnits = 0;
  for (const block of blocks) {
    if (block.kind.length > MAX_CONTENT_STRUCTURE_PROFILE_KIND_CODE_UNITS || block.text.length > MAX_CONTENT_STRUCTURE_PROFILE_TEXT_CODE_UNITS - textCodeUnits) {
      return overCap;
    }
    textCodeUnits += block.text.length;
  }
  const tokenCounts = new Map;
  const anchorTexts = new Set;
  let tokenCount = 0;
  let tokensComplete = true;
  for (const block of blocks) {
    let blockWordCount = 0;
    for (const match of block.text.matchAll(/\S+/gu)) {
      const token = match[0];
      blockWordCount += 1;
      tokenCount += 1;
      if (tokenCount > MAX_CONTENT_STRUCTURE_PROFILE_TOKENS) {
        tokensComplete = false;
        break;
      }
      tokenCounts.set(token, (tokenCounts.get(token) ?? 0) + 1);
    }
    if (blockWordCount >= CONTENT_STRUCTURE_ANCHOR_MINIMUM_WORD_COUNT) {
      anchorTexts.add(block.text);
    }
    if (!tokensComplete) {
      break;
    }
  }
  return {
    ...identity,
    anchors: { status: "computed", texts: [...anchorTexts] },
    tokens: tokensComplete ? { status: "computed", counts: tokenCounts, total: tokenCount } : { status: "skipped-over-cap" }
  };
};
var UNKNOWN_CONTENT_STRUCTURE_SIMILARITY = { status: "unknown" };
var contentStructureProfileSimilarity = (base, revised, workSession) => {
  if (base.tokens.status === "skipped-over-cap" || revised.tokens.status === "skipped-over-cap") {
    return UNKNOWN_CONTENT_STRUCTURE_SIMILARITY;
  }
  if (base.tokens.total === 0 || revised.tokens.total === 0) {
    return UNKNOWN_CONTENT_STRUCTURE_SIMILARITY;
  }
  const [tokens, counterparts] = base.tokens.counts.size <= revised.tokens.counts.size ? [base.tokens.counts, revised.tokens.counts] : [revised.tokens.counts, base.tokens.counts];
  if (tokens.size > workSession.remainingStructuralTokenLookups) {
    return UNKNOWN_CONTENT_STRUCTURE_SIMILARITY;
  }
  workSession.remainingStructuralTokenLookups -= tokens.size;
  let shared = 0;
  for (const [token, count] of tokens) {
    shared += Math.min(count, counterparts.get(token) ?? 0);
  }
  return {
    status: "measured",
    value: 2 * shared / (base.tokens.total + revised.tokens.total)
  };
};
var tableStructureProfile = (blocks, idStability) => {
  const tableOrdinalByIndex = new Map;
  return createContentStructureProfile({
    blocks,
    idStability,
    blockStructure: (block) => {
      const table = block.table ?? panic("A table profile contains a body block");
      let tableOrdinal = tableOrdinalByIndex.get(table.tableIndex);
      if (tableOrdinal === undefined) {
        tableOrdinal = tableOrdinalByIndex.size;
        tableOrdinalByIndex.set(table.tableIndex, tableOrdinal);
      }
      return [
        tableOrdinal,
        table.rowIndex,
        table.cellIndex,
        table.gridColumnIndex,
        table.columnSpan,
        table.rowSpan,
        table.paragraphIndex
      ];
    }
  });
};
var rowStructureProfile = (blocks, idStability) => {
  let physicalCellCount = 0;
  for (const block of blocks) {
    physicalCellCount = Math.max(physicalCellCount, (block.table?.cellIndex ?? -1) + 1);
  }
  return createContentStructureProfile({
    blocks,
    idStability,
    physicalCellCount,
    retainContainerIdentity: true,
    blockStructure: (block) => {
      const table = block.table ?? panic("A row profile contains a body block");
      return [
        table.cellIndex,
        table.gridColumnIndex,
        table.columnSpan,
        table.rowSpan,
        table.paragraphIndex
      ];
    }
  });
};
var unpairedContentSequence = (baseItems, revisedItems) => [
  ...baseItems.map((item) => ({
    type: "baseOnly",
    item
  })),
  ...revisedItems.map((item) => ({
    type: "revisedOnly",
    item
  }))
];
var stableContentSequencePairs = (base, revised) => {
  const uniqueIndexesById = (items) => {
    const indexes = new Map;
    items.forEach(({ profile }, itemIndex) => {
      for (const id of profile.stableIds) {
        const existing = indexes.get(id);
        if (existing === undefined) {
          indexes.set(id, itemIndex);
        } else if (existing !== itemIndex) {
          indexes.set(id, null);
        }
      }
    });
    return indexes;
  };
  const baseIndexes = uniqueIndexesById(base);
  const revisedIndexes = uniqueIndexesById(revised);
  const pairs = new Set;
  for (const [id, baseIndex] of baseIndexes) {
    const revisedIndex = revisedIndexes.get(id);
    if (baseIndex !== null && revisedIndex !== undefined && revisedIndex !== null) {
      pairs.add(baseIndex * revised.length + revisedIndex);
    }
  }
  return pairs;
};
var containerParagraphIdentities = (profile) => profile.blockIds.map((paraId, ordinal) => profile.idStabilities[ordinal] === "stable" ? { type: "authored", paraId, ordinal } : { type: "minted", paraId, ordinal });
var contentContainersShareIdentity = (base, revised) => {
  if (base === null || revised === null || base.status !== "available" || revised.status !== "available" || base.blockIds.length === 0) {
    return false;
  }
  const alignment = alignParagraphOrdinals(containerParagraphIdentities(base), containerParagraphIdentities(revised));
  return alignment.consistent && alignment.sharedOrdinals * 2 > base.blockIds.length;
};
var contentContainerIdsAreEqual = (base, revised) => base !== null && revised !== null && base.status === "available" && revised.status === "available" && base.blockIds.length > 0 && base.blockIds.length === revised.blockIds.length && base.blockIds.every((id, index) => id === revised.blockIds[index]);
var uniqueExactContentSequencePairs = ({
  baseKeys,
  revisedKeys
}) => {
  const uniqueIndexes = (keys) => {
    const indexes = new Map;
    keys.forEach((key, index) => {
      indexes.set(key, indexes.has(key) ? null : index);
    });
    return indexes;
  };
  const revisedIndexes = uniqueIndexes(revisedKeys);
  const candidates = [];
  for (const [key, baseIndex] of uniqueIndexes(baseKeys)) {
    const revisedIndex = revisedIndexes.get(key);
    if (baseIndex !== null && revisedIndex !== undefined && revisedIndex !== null) {
      candidates.push({ baseIndex, revisedIndex });
    }
  }
  return candidates;
};
var pairIsCompatibleWithAnchors = (pair, anchors) => {
  let lower = 0;
  let upper = anchors.length;
  while (lower < upper) {
    const middle = lower + Math.floor((upper - lower) / 2);
    const anchor = anchors[middle];
    if (anchor !== undefined && anchor.baseIndex < pair.baseIndex) {
      lower = middle + 1;
    } else {
      upper = middle;
    }
  }
  const next = anchors[lower];
  if (next?.baseIndex === pair.baseIndex) {
    return next.revisedIndex === pair.revisedIndex;
  }
  const previous = anchors[lower - 1];
  return (previous === undefined || previous.revisedIndex < pair.revisedIndex) && (next === undefined || pair.revisedIndex < next.revisedIndex);
};
var monotoneContentSequencePairs = (candidates) => longestIncreasingFolioContentPairs(candidates.toSorted((left, right) => left.baseIndex - right.baseIndex || left.revisedIndex - right.revisedIndex));
var trustedContentSequencePairs = ({
  exactPairs,
  stablePairs,
  revisedLength,
  primaryEvidence,
  canPairIndexes
}) => {
  const stableCandidates = [...stablePairs].map((pairIndex) => ({
    baseIndex: Math.floor(pairIndex / revisedLength),
    revisedIndex: pairIndex % revisedLength
  })).filter(canPairIndexes);
  const allowedExactPairs = exactPairs.filter(canPairIndexes);
  const primaryCandidates = primaryEvidence === "exact" ? allowedExactPairs : stableCandidates;
  const secondaryCandidates = primaryEvidence === "exact" ? stableCandidates : allowedExactPairs;
  const primary = monotoneContentSequencePairs(primaryCandidates);
  const secondary = monotoneContentSequencePairs(secondaryCandidates.filter((pair) => pairIsCompatibleWithAnchors(pair, primary)));
  return [...primary, ...secondary].toSorted((left, right) => left.baseIndex - right.baseIndex || left.revisedIndex - right.revisedIndex);
};
var persistedContentSequencePairs = ({
  base,
  revised,
  anchors,
  canPair
}) => {
  const uniqueIndexesByFirstId = (items) => {
    const indexes = new Map;
    items.forEach(({ profile }, itemIndex) => {
      const identity = profile.containerIdentity;
      const firstId = identity?.status === "available" ? identity.blockIds.at(0) : undefined;
      if (firstId !== undefined) {
        indexes.set(firstId, indexes.has(firstId) ? null : itemIndex);
      }
    });
    return indexes;
  };
  const baseIndexesByFirstId = uniqueIndexesByFirstId(base);
  const revisedIndexesByFirstId = uniqueIndexesByFirstId(revised);
  const candidates = [];
  for (const [firstId, baseIndex] of baseIndexesByFirstId) {
    if (baseIndex === null) {
      continue;
    }
    const baseItem = base[baseIndex];
    if (!baseItem) {
      continue;
    }
    const revisedIndex = revisedIndexesByFirstId.get(firstId);
    if (revisedIndex === undefined || revisedIndex === null) {
      continue;
    }
    const revisedItem = revised[revisedIndex];
    const pair = { baseIndex, revisedIndex };
    if (revisedItem && canPair(baseItem, revisedItem) && contentContainersShareIdentity(baseItem.profile.containerIdentity, revisedItem.profile.containerIdentity) && pairIsCompatibleWithAnchors(pair, anchors)) {
      candidates.push(pair);
    }
  }
  return new Set(monotoneContentSequencePairs(candidates).map(({ baseIndex, revisedIndex }) => baseIndex * revised.length + revisedIndex));
};
var ALIGNMENT_DIRECTION = {
  pair: 1,
  baseOnly: 2,
  revisedOnly: 3
};
var alignProfiledContentSequence = ({
  base,
  revised,
  workSession,
  canPair = () => true,
  pairSoleStructuralSlot = false,
  soleShiftedPairResiduePolicy = "conservative",
  primaryEvidence = "stable",
  similarityFactor = () => 1
}) => {
  if (base.length === 0 || revised.length === 0) {
    return unpairedContentSequence(base.map(({ item }) => item), revised.map(({ item }) => item));
  }
  if ((base.length !== 1 || revised.length !== 1) && !claimFolioContentAlignmentCells(base.length, revised.length, workSession)) {
    return unpairedContentSequence(base.map(({ item }) => item), revised.map(({ item }) => item));
  }
  const stablePairs = stableContentSequencePairs(base, revised);
  const provenanceTransitionAtSamePosition = new Uint8Array(Math.min(base.length, revised.length));
  for (let index = 0;index < provenanceTransitionAtSamePosition.length; index++) {
    const baseProfile = base[index]?.profile;
    const revisedProfile = revised[index]?.profile;
    if (!baseProfile || !revisedProfile) {
      continue;
    }
    const hasContainerIdentity = baseProfile.containerIdentity !== null || revisedProfile.containerIdentity !== null;
    let hasProvenanceTransition = contentContainersShareIdentity(baseProfile.containerIdentity, revisedProfile.containerIdentity);
    if (!hasContainerIdentity) {
      const revisedIds = new Set(revisedProfile.blockIds);
      const baseStableIds = new Set(baseProfile.stableIds);
      const revisedStableIds = new Set(revisedProfile.stableIds);
      hasProvenanceTransition = baseProfile.blockIds.some((id) => revisedIds.has(id) && baseStableIds.has(id) !== revisedStableIds.has(id));
    }
    if (hasProvenanceTransition) {
      provenanceTransitionAtSamePosition[index] = 1;
    }
  }
  const exactSignatureKeys = new Map;
  let nextExactSignatureKey = 0;
  const internContentDigest = (digest) => {
    const existing = exactSignatureKeys.get(digest);
    if (existing !== undefined) {
      return existing;
    }
    const key = nextExactSignatureKey++;
    exactSignatureKeys.set(digest, key);
    return key;
  };
  const baseExactSignatureKeys = base.map(({ profile }) => internContentDigest(profile.contentDigest));
  const revisedExactSignatureKeys = revised.map(({ profile }) => internContentDigest(profile.contentDigest));
  let persistedPairs = new Set;
  const usesContainerIdentity = base.some(({ profile }) => profile.containerIdentity !== null) || revised.some(({ profile }) => profile.containerIdentity !== null);
  if (usesContainerIdentity) {
    const exactPairs = uniqueExactContentSequencePairs({
      baseKeys: baseExactSignatureKeys,
      revisedKeys: revisedExactSignatureKeys
    });
    const canPairIndexes = ({
      baseIndex,
      revisedIndex
    }) => {
      const baseItem = base[baseIndex];
      const revisedItem = revised[revisedIndex];
      return baseItem !== undefined && revisedItem !== undefined && canPair(baseItem, revisedItem);
    };
    const trustedPairs = trustedContentSequencePairs({
      exactPairs,
      stablePairs,
      revisedLength: revised.length,
      primaryEvidence,
      canPairIndexes
    });
    persistedPairs = persistedContentSequencePairs({
      base,
      revised,
      anchors: trustedPairs,
      canPair
    });
  }
  const maxPairs = Math.min(base.length, revised.length);
  const continuityBonus = 1;
  const secondaryWeight = maxPairs * (CONTENT_STRUCTURE_SIMILARITY_SCALE + continuityBonus) + 1;
  const primaryWeight = maxPairs * (secondaryWeight + CONTENT_STRUCTURE_SIMILARITY_SCALE + continuityBonus) + 1;
  const stableWeight = primaryEvidence === "stable" ? primaryWeight : secondaryWeight;
  const exactWeight = primaryEvidence === "exact" ? primaryWeight : secondaryWeight;
  const pairScores = new Float64Array(base.length * revised.length);
  for (let baseIndex = 0;baseIndex < base.length; baseIndex++) {
    const baseItem = base[baseIndex];
    if (!baseItem) {
      continue;
    }
    for (let revisedIndex = 0;revisedIndex < revised.length; revisedIndex++) {
      const revisedItem = revised[revisedIndex];
      if (!revisedItem) {
        continue;
      }
      if (!canPair(baseItem, revisedItem)) {
        continue;
      }
      const pairIndex = baseIndex * revised.length + revisedIndex;
      const exact = baseExactSignatureKeys[baseIndex] === revisedExactSignatureKeys[revisedIndex];
      const stable = stablePairs.has(pairIndex);
      const profileSimilarity = exact ? { status: "measured", value: 1 } : contentStructureProfileSimilarity(baseItem.profile, revisedItem.profile, workSession);
      const similar = profileSimilarity.status === "measured" ? Math.max(0, Math.min(1, profileSimilarity.value * similarityFactor(baseItem, revisedItem))) : 0;
      const similarEnough = profileSimilarity.status === "measured" && similar >= CONTENT_STRUCTURE_PAIR_SIMILARITY;
      const stableAtSamePosition = stable && baseIndex === revisedIndex;
      const persistedAtSamePosition = baseIndex === revisedIndex && provenanceTransitionAtSamePosition[baseIndex] === 1;
      const shiftedPersisted = baseIndex !== revisedIndex && persistedPairs.has(pairIndex);
      const persisted = persistedAtSamePosition || shiftedPersisted;
      const soleStructuralSlot = pairSoleStructuralSlot && base.length === 1 && revised.length === 1;
      if (!exact && !stableAtSamePosition && !persisted && !soleStructuralSlot && !similarEnough) {
        continue;
      }
      pairScores[pairIndex] = (stable ? stableWeight : 0) + (exact ? exactWeight : 0) + (shiftedPersisted && !stable && !exact ? secondaryWeight : 0) + (persistedAtSamePosition ? continuityBonus : 0) + Math.round(similar * CONTENT_STRUCTURE_SIMILARITY_SCALE) + (soleStructuralSlot ? 1 : 0);
    }
  }
  if (base.length === 1 && revised.length === 1) {
    const baseItem = base.at(0);
    const revisedItem = revised.at(0);
    if (!baseItem || !revisedItem) {
      return panic("A singleton content sequence has no item");
    }
    if ((pairScores[0] ?? 0) > 0) {
      return [{ type: "pair", base: baseItem.item, revised: revisedItem.item }];
    }
    return unpairedContentSequence(base.map(({ item }) => item), revised.map(({ item }) => item));
  }
  const directions = new Uint8Array(base.length * revised.length);
  let nextScores = new Float64Array(revised.length + 1);
  let currentScores = new Float64Array(revised.length + 1);
  for (let baseIndex = base.length - 1;baseIndex >= 0; baseIndex--) {
    currentScores[revised.length] = 0;
    for (let revisedIndex = revised.length - 1;revisedIndex >= 0; revisedIndex--) {
      const pairIndex = baseIndex * revised.length + revisedIndex;
      const evidence = pairScores[pairIndex] ?? 0;
      const pair = evidence > 0 ? evidence + (nextScores[revisedIndex + 1] ?? 0) : -1;
      const baseOnly = nextScores[revisedIndex] ?? 0;
      const revisedOnly = currentScores[revisedIndex + 1] ?? 0;
      if (pair >= baseOnly && pair >= revisedOnly) {
        currentScores[revisedIndex] = pair;
        directions[pairIndex] = ALIGNMENT_DIRECTION.pair;
      } else if (baseOnly >= revisedOnly) {
        currentScores[revisedIndex] = baseOnly;
        directions[pairIndex] = ALIGNMENT_DIRECTION.baseOnly;
      } else {
        currentScores[revisedIndex] = revisedOnly;
        directions[pairIndex] = ALIGNMENT_DIRECTION.revisedOnly;
      }
    }
    const completedScores = nextScores;
    nextScores = currentScores;
    currentScores = completedScores;
  }
  const aligned = [];
  let baseIndex = 0;
  let revisedIndex = 0;
  let pairCount = 0;
  let solePairIsShifted = false;
  let solePairIsIdentity = false;
  let hasBaseOnly = false;
  let hasRevisedOnly = false;
  while (baseIndex < base.length && revisedIndex < revised.length) {
    const direction = directions[baseIndex * revised.length + revisedIndex];
    const baseItem = base[baseIndex]?.item;
    const revisedItem = revised[revisedIndex]?.item;
    if (direction === ALIGNMENT_DIRECTION.pair && baseItem !== undefined && revisedItem !== undefined) {
      aligned.push({ type: "pair", base: baseItem, revised: revisedItem });
      pairCount += 1;
      solePairIsShifted = baseIndex !== revisedIndex;
      solePairIsIdentity = baseExactSignatureKeys[baseIndex] === revisedExactSignatureKeys[revisedIndex] && contentContainerIdsAreEqual(base[baseIndex]?.profile.containerIdentity ?? null, revised[revisedIndex]?.profile.containerIdentity ?? null);
      baseIndex += 1;
      revisedIndex += 1;
    } else if (direction === ALIGNMENT_DIRECTION.revisedOnly && revisedItem !== undefined) {
      aligned.push({ type: "revisedOnly", item: revisedItem });
      hasRevisedOnly = true;
      revisedIndex += 1;
    } else if (baseItem !== undefined) {
      aligned.push({ type: "baseOnly", item: baseItem });
      hasBaseOnly = true;
      baseIndex += 1;
    }
  }
  for (const { item } of base.slice(baseIndex)) {
    aligned.push({ type: "baseOnly", item });
    hasBaseOnly = true;
  }
  for (const { item } of revised.slice(revisedIndex)) {
    aligned.push({ type: "revisedOnly", item });
    hasRevisedOnly = true;
  }
  if (!solePairIsIdentity && (soleShiftedPairResiduePolicy === "conservative" || base.length === revised.length) && pairCount === 1 && solePairIsShifted && hasBaseOnly && hasRevisedOnly) {
    return aligned.flatMap((entry) => entry.type === "pair" ? [
      { type: "baseOnly", item: entry.base },
      { type: "revisedOnly", item: entry.revised }
    ] : [entry]);
  }
  return aligned;
};
var rowLocation = (row) => row.at(0)?.table ?? null;
var alignRowCells = ({
  baseRow,
  revisedRow,
  identityOwnership,
  workSession,
  moveScopeContext,
  stableIdMismatch,
  idStability,
  baseColumnKeys,
  revisedColumnKeys,
  cellRuns
}) => {
  const byCell = (row, columnKeys) => {
    const cells = new Map;
    for (const block of row) {
      const table = block.table;
      let cellIndex = table?.cellIndex ?? 0;
      if (table && columnKeys) {
        const alignedColumn = columnKeys.get(table.gridColumnIndex);
        if (alignedColumn === undefined) {
          return panic("A paired table cell has no aligned grid column", {
            gridColumnIndex: table.gridColumnIndex
          });
        }
        cellIndex = alignedColumn;
      }
      const runs = cells.get(cellIndex) ?? new Map;
      cells.set(cellIndex, runs);
      const run = cellRuns.get(block) ?? 0;
      const blocks = runs.get(run);
      if (blocks) {
        blocks.push(block);
      } else {
        runs.set(run, [block]);
      }
    }
    return cells;
  };
  const ascending = (left, right) => left - right;
  const baseCells = byCell(baseRow, baseColumnKeys);
  const revisedCells = byCell(revisedRow, revisedColumnKeys);
  const cellIndexes = [
    ...new Set([...baseCells.keys(), ...revisedCells.keys()])
  ].toSorted(ascending);
  const steps = [];
  for (const cellIndex of cellIndexes) {
    const baseRuns = baseCells.get(cellIndex) ?? new Map;
    const revisedRuns = revisedCells.get(cellIndex) ?? new Map;
    const runOrdinals = [
      ...new Set([...baseRuns.keys(), ...revisedRuns.keys()])
    ].toSorted(ascending);
    for (const run of runOrdinals) {
      steps.push(...alignCellRun({
        baseBlocks: baseRuns.get(run) ?? [],
        revisedBlocks: revisedRuns.get(run) ?? [],
        identityOwnership,
        workSession,
        moveScopeContext,
        stableIdMismatch,
        idStability
      }));
    }
  }
  return steps;
};
var alignCellRun = ({
  baseBlocks,
  revisedBlocks,
  identityOwnership,
  workSession,
  moveScopeContext,
  stableIdMismatch,
  idStability
}) => {
  const aligned = alignFolioContentBlocksInScope(baseBlocks, revisedBlocks, {
    workSession,
    idStability,
    stableIdMismatch,
    structuralScope: "pairedTableCell",
    identityOwnership
  }).flatMap((event) => {
    if (event.type === "pair" && !contentBlocksShareContainerPath(event.baseBlock, event.revisedBlock)) {
      return [
        { type: "baseOnly", block: event.baseBlock },
        { type: "revisedOnly", block: event.revisedBlock }
      ];
    }
    return [event];
  });
  const bucketByContainerPath = new Map;
  const bucketForBlock = (block) => {
    const path = containerPathKeyOf(block);
    const existing = bucketByContainerPath.get(path);
    if (existing !== undefined) {
      return existing;
    }
    const bucket = moveScopeContext.nextTableCellBucket++;
    bucketByContainerPath.set(path, bucket);
    return bucket;
  };
  return scopedAlignmentSteps(aligned, moveScopeContext, bucketForBlock);
};
var pairTableRows = ({
  baseRows,
  revisedRows,
  workSession,
  idStability
}) => {
  const profile = (row) => ({
    item: row,
    profile: rowStructureProfile(row, idStability)
  });
  const aligned = alignProfiledContentSequence({
    base: baseRows.map(profile),
    revised: revisedRows.map(profile),
    workSession,
    pairSoleStructuralSlot: true,
    soleShiftedPairResiduePolicy: "row-count-evidence",
    primaryEvidence: "exact",
    similarityFactor: (base, revised) => base.profile.physicalCellCount === revised.profile.physicalCellCount ? 1 : 0.5
  });
  const baseRow = baseRows.at(0);
  const revisedRow = revisedRows.at(0);
  if (baseRows.length === 1 && baseRow !== undefined && revisedRow !== undefined && !aligned.some(({ type }) => type === "pair")) {
    return [
      { type: "pair", baseRow, revisedRow },
      ...revisedRows.slice(1).map((row) => ({ type: "revisedOnly", row }))
    ];
  }
  return aligned.map((alignment) => {
    switch (alignment.type) {
      case "pair":
        return {
          type: "pair",
          baseRow: alignment.base,
          revisedRow: alignment.revised
        };
      case "baseOnly":
        return { type: "baseOnly", row: alignment.item };
      case "revisedOnly":
        return { type: "revisedOnly", row: alignment.item };
      default: {
        const unreachable = alignment;
        return panic("Unhandled content row sequence alignment", {
          alignment: unreachable
        });
      }
    }
  });
};
var alignTableRows = ({
  rows,
  identityOwnership,
  workSession,
  moveScopeContext,
  stableIdMismatch,
  idStability,
  baseColumnKeys,
  revisedColumnKeys,
  cellRuns
}) => {
  const steps = [];
  const pushRow = (row, side) => {
    const location = rowLocation(row);
    if (location) {
      steps.push({
        type: side === "base" ? "baseRow" : "revisedRow",
        blocks: row,
        location
      });
    }
  };
  for (const alignment of rows) {
    switch (alignment.type) {
      case "baseOnly":
        pushRow(alignment.row, "base");
        break;
      case "revisedOnly":
        pushRow(alignment.row, "revised");
        break;
      case "pair":
        steps.push(...alignRowCells({
          baseRow: alignment.baseRow,
          revisedRow: alignment.revisedRow,
          identityOwnership,
          workSession,
          moveScopeContext,
          stableIdMismatch,
          idStability,
          baseColumnKeys,
          revisedColumnKeys,
          cellRuns
        }));
        break;
      default: {
        const unreachable = alignment;
        panic("Unhandled table row alignment", { alignment: unreachable });
      }
    }
  }
  return steps;
};
var rowCellSpansEqual = (baseRow, revisedRow) => {
  const cells = (row) => {
    const byPhysicalIndex = new Map;
    for (const block of row) {
      const table = block.table ?? panic("A table row contains a body block");
      if (!byPhysicalIndex.has(table.cellIndex)) {
        byPhysicalIndex.set(table.cellIndex, table);
      }
    }
    return [...byPhysicalIndex.values()];
  };
  const baseCells = cells(baseRow);
  const revisedCells = cells(revisedRow);
  if (baseCells.length !== revisedCells.length) {
    return false;
  }
  return baseCells.every((base, index) => {
    const revised = revisedCells[index];
    return revised !== undefined && base.gridColumnIndex === revised.gridColumnIndex && base.columnSpan === revised.columnSpan && base.rowSpan === revised.rowSpan;
  });
};
var rowHasVerticalSpan = (row) => row.some(({ table }) => table !== undefined && table.rowSpan > 1);
var buildTablePlan = ({
  baseBlocks,
  revisedBlocks,
  identityOwnership,
  workSession,
  moveScopeContext,
  stableIdMismatch,
  idStability,
  cellRuns
}) => {
  const resolveIdStability = idStability ?? folioContentIdStability;
  const columns = alignTableColumns(baseBlocks, revisedBlocks);
  const rows = pairTableRows({
    baseRows: groupFolioContentTableRows(columns?.baseBlocks ?? baseBlocks),
    revisedRows: groupFolioContentTableRows(columns?.revisedBlocks ?? revisedBlocks),
    workSession,
    idStability: resolveIdStability
  });
  const representable = rows.every((row) => {
    if (row.type === "pair") {
      return columns !== null || rowCellSpansEqual(row.baseRow, row.revisedRow);
    }
    return !rowHasVerticalSpan(row.row);
  });
  return {
    representable,
    steps: [
      ...columns?.steps ?? [],
      ...alignTableRows({
        rows,
        identityOwnership,
        workSession,
        moveScopeContext,
        stableIdMismatch,
        idStability: resolveIdStability,
        baseColumnKeys: columns?.baseColumnKeys,
        revisedColumnKeys: columns?.revisedColumnKeys,
        cellRuns
      })
    ]
  };
};
var buildTableSegmentPlan = ({
  baseBlocks,
  revisedBlocks,
  identityOwnership,
  workSession,
  moveScopeContext,
  stableIdMismatch,
  idStability
}) => {
  const baseTables = groupTables(baseBlocks);
  const revisedTables = groupTables(revisedBlocks);
  const cellRuns = new Map([
    ...cellRunOrdinals(baseBlocks),
    ...cellRunOrdinals(revisedBlocks)
  ]);
  const resolveIdStability = idStability ?? folioContentIdStability;
  const profile = (blocks) => ({
    item: blocks,
    profile: tableStructureProfile(blocks, resolveIdStability)
  });
  const alignedTables = alignProfiledContentSequence({
    base: baseTables.map(profile),
    revised: revisedTables.map(profile),
    workSession,
    pairSoleStructuralSlot: true
  });
  const steps = [];
  let representable = true;
  for (const alignment of alignedTables) {
    switch (alignment.type) {
      case "pair": {
        const table = buildTablePlan({
          baseBlocks: alignment.base,
          revisedBlocks: alignment.revised,
          identityOwnership,
          workSession,
          moveScopeContext,
          stableIdMismatch,
          idStability: resolveIdStability,
          cellRuns
        });
        steps.push(...table.steps);
        representable &&= table.representable;
        break;
      }
      case "baseOnly":
      case "revisedOnly": {
        const location = alignment.item.at(0)?.table;
        if (location) {
          steps.push({
            type: alignment.type === "baseOnly" ? "baseTable" : "revisedTable",
            blocks: alignment.item,
            location
          });
        }
        representable = false;
        break;
      }
      default: {
        const unreachable = alignment;
        panic("Unhandled nested table sequence alignment", {
          alignment: unreachable
        });
      }
    }
  }
  return { steps, representable };
};
var isTableDocumentSegment = (segment) => segment.kind === "table";
var profileTableSegments = (segments, idStability) => {
  const items = [];
  const ordinalBySegment = new Map;
  for (const segment of segments) {
    if (!isTableDocumentSegment(segment)) {
      continue;
    }
    const profile = tableStructureProfile(segment.blocks, idStability);
    ordinalBySegment.set(segment, items.length);
    items.push({ item: segment, profile });
  }
  return { items, ordinalBySegment };
};
var contentStructureEvidenceIndexes = (base, revised) => {
  const exactKeys = new Map;
  const exactKeyByProfile = new Map;
  let nextExactKey = 0;
  const internExactSignatures = (items) => {
    for (const { profile } of items) {
      let key = exactKeys.get(profile.contentDigest);
      if (key === undefined) {
        key = nextExactKey++;
        exactKeys.set(profile.contentDigest, key);
      }
      exactKeyByProfile.set(profile, key);
    }
  };
  internExactSignatures(base);
  internExactSignatures(revised);
  const index = (items) => {
    const anchorTextIndexes = new Map;
    const exactIndexes = new Map;
    const stableIndexes = new Map;
    items.forEach(({ profile }, itemIndex) => {
      const exactKey = exactKeyByProfile.get(profile);
      if (exactKey !== undefined) {
        const indexes = exactIndexes.get(exactKey);
        if (indexes) {
          indexes.push(itemIndex);
        } else {
          exactIndexes.set(exactKey, [itemIndex]);
        }
      }
      for (const id of profile.stableIds) {
        const indexes = stableIndexes.get(id);
        if (indexes) {
          if (indexes.at(-1) !== itemIndex) {
            indexes.push(itemIndex);
          }
        } else {
          stableIndexes.set(id, [itemIndex]);
        }
      }
      for (const text of profile.anchors.status === "computed" ? profile.anchors.texts : []) {
        const indexes = anchorTextIndexes.get(text);
        if (indexes) {
          if (indexes.at(-1) !== itemIndex) {
            indexes.push(itemIndex);
          }
        } else {
          anchorTextIndexes.set(text, [itemIndex]);
        }
      }
    });
    return {
      anchorTextIndexes,
      exactIndexes,
      exactKeyByProfile,
      stableIndexes
    };
  };
  return { base: index(base), revised: index(revised) };
};
var sortedIndexesLeaveRange = (indexes, start, end) => {
  if (indexes === undefined) {
    return false;
  }
  if ((indexes.at(0) ?? start) >= start && (indexes.at(-1) ?? end - 1) < end) {
    return false;
  }
  return !indexes.some((index) => index >= start && index < end);
};
var profileHasEvidenceOutsideRange = (profile, opposite, start, end) => {
  const exactKey = opposite.exactKeyByProfile.get(profile);
  if (exactKey !== undefined && sortedIndexesLeaveRange(opposite.exactIndexes.get(exactKey), start, end)) {
    return true;
  }
  if (profile.anchors.status === "computed" && profile.anchors.texts.some((text) => sortedIndexesLeaveRange(opposite.anchorTextIndexes.get(text), start, end))) {
    return true;
  }
  return profile.stableIds.some((id) => sortedIndexesLeaveRange(opposite.stableIndexes.get(id), start, end));
};
var profilesShareContentAnchor = (base, revised) => {
  if (base.anchors.status === "skipped-over-cap" || revised.anchors.status === "skipped-over-cap") {
    return "unknown";
  }
  const baseTexts = new Set(base.anchors.texts);
  return revised.anchors.texts.some((text) => baseTexts.has(text)) ? "shares" : "disjoint";
};
var isBodyDocumentSegment = (segment) => segment.kind === "body";
var profileBodySegments = (segments, idStability) => segments.flatMap((segment) => isBodyDocumentSegment(segment) ? [
  {
    item: segment,
    profile: createContentStructureProfile({
      blocks: segment.blocks,
      idStability,
      blockStructure: () => [segment.containerPathKey]
    })
  }
] : []);
var exactBodyPairsInRange = (base, revised, exactKeyByProfile, baseStart, baseEnd, revisedStart, revisedEnd) => {
  const uniqueIndexes = (items, start, end) => {
    const indexes = new Map;
    for (let index = start;index < end; index++) {
      const profile = items[index]?.profile;
      const key = profile ? exactKeyByProfile.get(profile) : undefined;
      if (key === undefined) {
        continue;
      }
      indexes.set(key, indexes.has(key) ? null : index);
    }
    return indexes;
  };
  const baseIndexes = uniqueIndexes(base, baseStart, baseEnd);
  const revisedIndexes = uniqueIndexes(revised, revisedStart, revisedEnd);
  const candidates = [];
  for (const [key, baseIndex] of baseIndexes) {
    const revisedIndex = revisedIndexes.get(key);
    if (baseIndex !== null && revisedIndex !== undefined && revisedIndex !== null) {
      candidates.push({ baseIndex, revisedIndex });
    }
  }
  return longestIncreasingFolioContentPairs(candidates.toSorted((left, right) => left.baseIndex - right.baseIndex || left.revisedIndex - right.revisedIndex));
};
var trustedBodyPairs = (base, revised) => {
  const evidence = contentStructureEvidenceIndexes(base, revised);
  const stableCandidates = [...stableContentSequencePairs(base, revised)].map((pairIndex) => ({
    baseIndex: Math.floor(pairIndex / revised.length),
    revisedIndex: pairIndex % revised.length
  })).filter(({ baseIndex, revisedIndex }) => base[baseIndex]?.item.containerPathKey === revised[revisedIndex]?.item.containerPathKey).toSorted((left, right) => left.baseIndex - right.baseIndex || left.revisedIndex - right.revisedIndex);
  const stablePairs = longestIncreasingFolioContentPairs(stableCandidates);
  const pairs = [...stablePairs];
  let baseStart = 0;
  let revisedStart = 0;
  for (const stable of [
    ...stablePairs,
    { baseIndex: base.length, revisedIndex: revised.length }
  ]) {
    pairs.push(...exactBodyPairsInRange(base, revised, evidence.base.exactKeyByProfile, baseStart, stable.baseIndex, revisedStart, stable.revisedIndex));
    baseStart = stable.baseIndex + 1;
    revisedStart = stable.revisedIndex + 1;
  }
  return pairs.toSorted((left, right) => left.baseIndex - right.baseIndex || left.revisedIndex - right.revisedIndex).map(({ baseIndex, revisedIndex }) => ({
    base: base[baseIndex]?.item ?? panic("A trusted base body segment is missing"),
    revised: revised[revisedIndex]?.item ?? panic("A trusted revised body segment is missing")
  }));
};
var segmentGaps = (segments, anchors) => {
  const anchorIndexes = new Map(anchors.map((anchor, index) => [anchor, index]));
  const gaps = new Map;
  let gap = 0;
  for (const segment of segments) {
    gaps.set(segment, gap);
    if (anchorIndexes.get(segment) === gap) {
      gap += 1;
    }
  }
  return gaps;
};
var pairTableSegmentsInGaps = ({
  base,
  revised,
  baseGaps,
  revisedGaps,
  trustedBodyPairCount,
  workSession
}) => {
  const groupByGap = (items, gaps) => {
    const grouped = new Map;
    for (const item of items) {
      const gap = gaps.get(item.item) ?? panic("A table segment has no structural gap");
      const entries = grouped.get(gap);
      if (entries) {
        entries.push(item);
      } else {
        grouped.set(gap, [item]);
      }
    }
    return grouped;
  };
  const baseByGap = groupByGap(base.items, baseGaps);
  const revisedByGap = groupByGap(revised.items, revisedGaps);
  const evidence = contentStructureEvidenceIndexes(base.items, revised.items);
  const baseToRevised = new Map;
  const revisedToBase = new Map;
  for (let gap = 0;gap <= trustedBodyPairCount; gap++) {
    const baseItems = baseByGap.get(gap) ?? [];
    const revisedItems = revisedByGap.get(gap) ?? [];
    if (baseItems.length === 0 || revisedItems.length === 0) {
      continue;
    }
    const baseStart = base.ordinalBySegment.get(baseItems.at(0)?.item ?? panic("A non-empty base table gap has no first item")) ?? panic("A base table gap item has no ordinal");
    const revisedStart = revised.ordinalBySegment.get(revisedItems.at(0)?.item ?? panic("A non-empty revised table gap has no first item")) ?? panic("A revised table gap item has no ordinal");
    const baseEnd = baseStart + baseItems.length;
    const revisedEnd = revisedStart + revisedItems.length;
    const baseHasExternalEvidence = new Set(baseItems.filter(({ profile }) => profileHasEvidenceOutsideRange(profile, evidence.revised, revisedStart, revisedEnd)).map(({ item }) => item));
    const revisedHasExternalEvidence = new Set(revisedItems.filter(({ profile }) => profileHasEvidenceOutsideRange(profile, evidence.base, baseStart, baseEnd)).map(({ item }) => item));
    const solePairAnchorOverlap = baseItems.length === 1 && revisedItems.length === 1 ? profilesShareContentAnchor(baseItems.at(0)?.profile ?? panic("A sole base table has no profile"), revisedItems.at(0)?.profile ?? panic("A sole revised table has no profile")) : "disjoint";
    const alignments = alignProfiledContentSequence({
      base: baseItems,
      revised: revisedItems,
      workSession,
      canPair: (baseItem, revisedItem) => !baseHasExternalEvidence.has(baseItem.item) && !revisedHasExternalEvidence.has(revisedItem.item),
      pairSoleStructuralSlot: trustedBodyPairCount > 0 || solePairAnchorOverlap === "shares"
    });
    for (const alignment of alignments) {
      if (alignment.type !== "pair") {
        continue;
      }
      baseToRevised.set(alignment.base, alignment.revised);
      revisedToBase.set(alignment.revised, alignment.base);
    }
  }
  return { baseToRevised, revisedToBase };
};
var segmentIndexesByKey = (segments) => {
  const indexes = new Map;
  segments.forEach((segment, index) => {
    const key = segment.structuralKey;
    const existing = indexes.get(key);
    if (existing) {
      existing.push(index);
    } else {
      indexes.set(key, [index]);
    }
  });
  return indexes;
};
var firstIndexAfter = (indexes, cursor) => {
  if (!indexes) {
    return null;
  }
  let low = 0;
  let high = indexes.length;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if ((indexes[middle] ?? -1) <= cursor) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return indexes[low] ?? null;
};
var segmentsCanPair = (base, revised) => {
  if (base.kind !== revised.kind) {
    return false;
  }
  if (base.blocks.length === 0 || revised.blocks.length === 0) {
    return true;
  }
  if (base.containerPathKey === null && revised.containerPathKey === null) {
    return true;
  }
  return base.containerPathKey === revised.containerPathKey;
};
var alignSegments = ({
  baseSegments,
  revisedSegments,
  workSession,
  idStability
}) => {
  const baseIndexesByKey = segmentIndexesByKey(baseSegments);
  const revisedIndexesByKey = segmentIndexesByKey(revisedSegments);
  const baseIndexBySegment = new Map(baseSegments.map((segment, index) => [segment, index]));
  const revisedIndexBySegment = new Map(revisedSegments.map((segment, index) => [segment, index]));
  const bodyPairs = trustedBodyPairs(profileBodySegments(baseSegments, idStability), profileBodySegments(revisedSegments, idStability));
  const baseGaps = segmentGaps(baseSegments, bodyPairs.map(({ base }) => base));
  const revisedGaps = segmentGaps(revisedSegments, bodyPairs.map(({ revised }) => revised));
  const baseTableProfiles = profileTableSegments(baseSegments, idStability);
  const revisedTableProfiles = profileTableSegments(revisedSegments, idStability);
  const tablePairs = pairTableSegmentsInGaps({
    base: baseTableProfiles,
    revised: revisedTableProfiles,
    baseGaps,
    revisedGaps,
    trustedBodyPairCount: bodyPairs.length,
    workSession
  });
  const baseToRevised = new Map;
  const revisedToBase = new Map;
  for (const { base, revised } of bodyPairs) {
    baseToRevised.set(base, revised);
    revisedToBase.set(revised, base);
  }
  for (const [base, revised] of tablePairs.baseToRevised) {
    baseToRevised.set(base, revised);
    revisedToBase.set(revised, base);
  }
  const paired = [];
  let baseCursor = 0;
  let revisedCursor = 0;
  while (baseCursor < baseSegments.length && revisedCursor < revisedSegments.length) {
    const baseSegment = baseSegments[baseCursor];
    const revisedSegment = revisedSegments[revisedCursor];
    if (!baseSegment || !revisedSegment) {
      break;
    }
    const basePartner = baseToRevised.get(baseSegment);
    const revisedPartner = revisedToBase.get(revisedSegment);
    if (basePartner === revisedSegment && revisedPartner === baseSegment) {
      paired.push({ baseSegment, revisedSegment });
      baseCursor += 1;
      revisedCursor += 1;
      continue;
    }
    if (basePartner) {
      const partnerIndex = revisedIndexBySegment.get(basePartner) ?? panic("A paired revised segment has no document index");
      if (partnerIndex <= revisedCursor || revisedPartner) {
        return panic("Precomputed content segment pairs are not monotone", {
          baseCursor,
          partnerIndex,
          revisedCursor
        });
      }
      paired.push({ baseSegment: null, revisedSegment });
      revisedCursor += 1;
      continue;
    }
    if (revisedPartner) {
      const partnerIndex = baseIndexBySegment.get(revisedPartner) ?? panic("A paired base segment has no document index");
      if (partnerIndex <= baseCursor) {
        return panic("Precomputed content segment pairs are not monotone", {
          baseCursor,
          partnerIndex,
          revisedCursor
        });
      }
      paired.push({ baseSegment, revisedSegment: null });
      baseCursor += 1;
      continue;
    }
    if (baseSegment.kind === "body" && revisedSegment.kind === "body" && segmentsCanPair(baseSegment, revisedSegment)) {
      paired.push({ baseSegment, revisedSegment });
      baseCursor += 1;
      revisedCursor += 1;
      continue;
    }
    if (!segmentsCanPair(baseSegment, revisedSegment)) {
      const nextBaseIndex = firstIndexAfter(baseIndexesByKey.get(revisedSegment.structuralKey), baseCursor);
      const nextRevisedIndex = firstIndexAfter(revisedIndexesByKey.get(baseSegment.structuralKey), revisedCursor);
      const baseDistance = nextBaseIndex === null ? Number.POSITIVE_INFINITY : nextBaseIndex - baseCursor;
      const revisedDistance = nextRevisedIndex === null ? Number.POSITIVE_INFINITY : nextRevisedIndex - revisedCursor;
      if (revisedDistance < baseDistance) {
        paired.push({ baseSegment: null, revisedSegment });
        revisedCursor += 1;
      } else {
        paired.push({ baseSegment, revisedSegment: null });
        baseCursor += 1;
      }
      continue;
    }
    paired.push({ baseSegment, revisedSegment: null });
    baseCursor += 1;
  }
  for (const segment of baseSegments.slice(baseCursor)) {
    paired.push({ baseSegment: segment, revisedSegment: null });
  }
  for (const segment of revisedSegments.slice(revisedCursor)) {
    paired.push({ baseSegment: null, revisedSegment: segment });
  }
  return paired;
};
var unpairedSegmentSteps = (segment, side, moveScopeContext) => {
  if (segment.kind !== "table") {
    const gap = moveScopeContext.nextGap++;
    return segment.blocks.map((block) => side === "base" ? {
      type: "baseOnly",
      block,
      moveScope: { bucket: BODY_MOVE_BUCKET, gap }
    } : {
      type: "revisedOnly",
      block,
      moveScope: { bucket: BODY_MOVE_BUCKET, gap }
    });
  }
  const location = segment.blocks.at(0)?.table;
  if (!location) {
    return [];
  }
  const outerLocation = { ...location, tableIndex: location.outerTableIndex };
  return [
    {
      type: side === "base" ? "baseTable" : "revisedTable",
      blocks: segment.blocks,
      location: outerLocation
    }
  ];
};
var alignFolioContentStructure = ({
  baseBlocks,
  revisedBlocks,
  workSession = createFolioContentAlignmentWorkSession(),
  wholeTableReplacement = "allow",
  stableIdMismatch = "separate",
  idStability
}) => {
  const identityOwnership = contentIdentityOwnership({
    baseBlocks,
    revisedBlocks
  });
  const canReplaceWholeTable = wholeTableReplacement === "allow";
  const resolveIdStability = idStability ?? folioContentIdStability;
  const moveScopeContext = {
    nextTableCellBucket: BODY_MOVE_BUCKET + 1,
    nextGap: 0
  };
  const steps = [];
  for (const { baseSegment, revisedSegment } of alignSegments({
    baseSegments: splitSegments(baseBlocks),
    revisedSegments: splitSegments(revisedBlocks),
    workSession,
    idStability: resolveIdStability
  })) {
    if (baseSegment && revisedSegment) {
      if (baseSegment.kind !== "table") {
        steps.push(...scopedAlignmentSteps(alignFolioContentBlocksInScope(baseSegment.blocks, revisedSegment.blocks, {
          identityOwnership,
          structuralScope: "document",
          workSession,
          stableIdMismatch,
          idStability: resolveIdStability
        }), moveScopeContext, () => BODY_MOVE_BUCKET));
        continue;
      }
      const remainingLcsCells = workSession.remainingLcsCells;
      const remainingStructuralTokenLookups = workSession.remainingStructuralTokenLookups;
      const table = buildTableSegmentPlan({
        baseBlocks: baseSegment.blocks,
        revisedBlocks: revisedSegment.blocks,
        identityOwnership,
        workSession,
        moveScopeContext,
        stableIdMismatch,
        idStability: resolveIdStability
      });
      if (canReplaceWholeTable && !table.representable) {
        workSession.remainingLcsCells = remainingLcsCells;
        workSession.remainingStructuralTokenLookups = remainingStructuralTokenLookups;
        steps.push(...unpairedSegmentSteps(baseSegment, "base", moveScopeContext));
        steps.push(...unpairedSegmentSteps(revisedSegment, "revised", moveScopeContext));
        continue;
      }
      steps.push(...table.steps);
      continue;
    }
    if (baseSegment) {
      steps.push(...unpairedSegmentSteps(baseSegment, "base", moveScopeContext));
      continue;
    }
    if (revisedSegment) {
      steps.push(...unpairedSegmentSteps(revisedSegment, "revised", moveScopeContext));
    }
  }
  return steps;
};
var contentBlocksShareContainer = (left, right) => {
  if (!contentBlocksShareContainerPath(left, right)) {
    return false;
  }
  if (!left.table || !right.table) {
    return left.table === undefined && right.table === undefined;
  }
  return left.table.tableIndex === right.table.tableIndex && left.table.rowIndex === right.table.rowIndex && left.table.cellIndex === right.table.cellIndex;
};
var contentBlocksShareRow = (left, right) => left.table !== undefined && right.table !== undefined && contentBlocksShareContainerPath(left, right) && left.table.tableIndex === right.table.tableIndex && left.table.rowIndex === right.table.rowIndex;
export {
  alignFolioContentBlocks,
  alignFolioContentStructure,
  contentBlocksShareContainer,
  contentBlocksShareRow,
  createFolioContentAlignmentWorkSession,
  exceedsFolioContentLcsBudget,
  groupFolioContentTableRows,
  longestIncreasingFolioContentPairs
};
