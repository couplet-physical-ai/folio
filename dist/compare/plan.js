// src/compare/plan.ts
import { panic } from "better-result";
import { folioAIBlockIdStability } from "../ai-edits/block-identity.js";
import {
  createFolioAITextRangeHandle,
  recordedSourceDocumentOf,
  trailingBodyBlockId
} from "../ai-edits/snapshot.js";
import { expectParagraphAttrs } from "../prosemirror/attrs/index.js";
import {
  alignFolioContentStructure,
  contentBlocksShareContainer,
  contentBlocksShareRow,
  createFolioContentAlignmentWorkSession,
  groupFolioContentTableRows as groupRows
} from "./content-alignment.js";
import {
  changedFolioContentParagraphFormatting,
  createContentComparisonWorkSession,
  detectFolioContentMoves,
  detectFolioContentParagraphMarkPlans
} from "./content.js";
import { inlineFormattingSegments } from "./formatting.js";
var toCompareStep = (step) => {
  switch (step.type) {
    case "pair":
      return {
        type: "pair",
        baseBlock: step.baseBlock,
        targetBlock: step.revisedBlock
      };
    case "baseOnly":
      return { type: "baseOnly", block: step.block, moveScope: step.moveScope };
    case "revisedOnly":
      return {
        type: "targetOnly",
        block: step.block,
        moveScope: step.moveScope
      };
    case "baseRow":
      return { type: "baseRow", blocks: step.blocks, location: step.location };
    case "revisedRow":
      return {
        type: "targetRow",
        blocks: step.blocks,
        location: step.location
      };
    case "baseTable":
      return {
        type: "baseTable",
        blocks: step.blocks,
        location: step.location
      };
    case "revisedTable":
      return {
        type: "targetTable",
        blocks: step.blocks,
        location: step.location
      };
    case "baseColumn":
      return {
        type: "baseColumn",
        blocks: step.blocks,
        location: step.location,
        columnIndex: step.columnIndex
      };
    case "revisedColumn":
      return {
        type: "targetColumn",
        blocks: step.blocks,
        location: step.location,
        columnIndex: step.columnIndex,
        anchor: step.anchor
      };
    default: {
      const unreachable = step;
      return panic("Unhandled content alignment step", { step: unreachable });
    }
  }
};
var toContentAlignmentStep = (step) => {
  switch (step.type) {
    case "pair":
      return {
        type: "pair",
        baseBlock: step.baseBlock,
        revisedBlock: step.targetBlock
      };
    case "baseOnly":
      return step;
    case "targetOnly":
      return {
        type: "revisedOnly",
        block: step.block,
        moveScope: step.moveScope
      };
    case "baseRow":
    case "baseTable":
    case "baseColumn":
      return step;
    case "targetRow":
      return {
        type: "revisedRow",
        blocks: step.blocks,
        location: step.location
      };
    case "targetTable":
      return {
        type: "revisedTable",
        blocks: step.blocks,
        location: step.location
      };
    case "targetColumn":
      return {
        type: "revisedColumn",
        blocks: step.blocks,
        location: step.location,
        columnIndex: step.columnIndex,
        anchor: step.anchor
      };
    default: {
      const unreachable = step;
      return panic("Unhandled compare step", { step: unreachable });
    }
  }
};
var isEmptyParagraphNode = (block, snapshot) => {
  const anchor = snapshot.anchors[block.id] ?? panic("A comparison snapshot block has no matching anchor", {
    blockId: block.id
  });
  return block.text === "" && block.table === undefined && anchor.to - anchor.from === 2;
};
var endsSection = (block, snapshot) => {
  if (block.table !== undefined || (block.containerPath?.length ?? 0) > 0)
    return false;
  const anchor = snapshot.anchors[block.id];
  if (anchor === undefined)
    return false;
  const node = recordedSourceDocumentOf(snapshot)?.nodeAt(anchor.from);
  return node?.type.name === "paragraph" && expectParagraphAttrs(node)._sectionProperties !== undefined;
};
var separateSectionEndpointChanges = (steps, baseSnapshot, targetSnapshot) => {
  let separated = 0;
  return steps.flatMap((step) => {
    if (step.type !== "pair" || endsSection(step.baseBlock, baseSnapshot) === endsSection(step.targetBlock, targetSnapshot))
      return [step];
    separated += 1;
    return [
      {
        type: "baseOnly",
        block: step.baseBlock,
        moveScope: { bucket: -2 * separated, gap: 0 }
      },
      {
        type: "targetOnly",
        block: step.targetBlock,
        moveScope: { bucket: -2 * separated - 1, gap: 0 }
      }
    ];
  });
};
var withoutSectionEndpointChanges = (plans, baseSnapshot, targetSnapshot) => {
  const changesEndpoint = (plan) => plan.type === "split" ? endsSection(plan.baseBlock, baseSnapshot) !== endsSection(plan.revisedBlocks[1], targetSnapshot) : endsSection(plan.baseBlocks[1], baseSnapshot) !== endsSection(plan.revisedBlock, targetSnapshot);
  if (![...plans.values()].some(changesEndpoint))
    return plans;
  return new Map([...plans].filter(([, plan]) => !changesEndpoint(plan)));
};
var alignedSteps = (baseBlocks, targetBlocks, terminalCarrierPair, wholeTableReplacement, workSession = createFolioContentAlignmentWorkSession()) => {
  const alignedBaseBlocks = terminalCarrierPair ? baseBlocks.slice(0, -1) : baseBlocks;
  const alignedTargetBlocks = terminalCarrierPair ? targetBlocks.slice(0, -1) : targetBlocks;
  const steps = alignFolioContentStructure({
    baseBlocks: alignedBaseBlocks,
    revisedBlocks: alignedTargetBlocks,
    wholeTableReplacement,
    workSession,
    stableIdMismatch: "pair",
    idStability: folioAIBlockIdStability
  }).map(toCompareStep);
  if (terminalCarrierPair) {
    steps.push(terminalCarrierPair);
  }
  return steps;
};
var terminalCarrierIsStranded = (steps, baseBlocks) => {
  const carrier = baseBlocks.at(-1);
  if (carrier === undefined) {
    return false;
  }
  const removed = new Set(steps.flatMap((step) => step.type === "baseOnly" ? [step.block.id] : []));
  if (!removed.has(carrier.id)) {
    return false;
  }
  const container = containerKeyOf(carrier);
  for (let index = baseBlocks.length - 2;index >= 0; index--) {
    const block = baseBlocks[index];
    if (block === undefined || containerKeyOf(block) !== container) {
      return true;
    }
    if (!removed.has(block.id)) {
      return false;
    }
  }
  return true;
};
var addedTerminalCarrierIsStranded = (steps, baseBlocks, targetBlocks) => {
  const baseLast = baseBlocks.at(-1);
  const targetLast = targetBlocks.at(-1);
  if (baseLast === undefined || targetLast === undefined) {
    return false;
  }
  if (!steps.some((step) => step.type === "targetOnly" && step.block.id === targetLast.id)) {
    return false;
  }
  const baseLastStepIndex = steps.findIndex((step) => step.type === "pair" && step.baseBlock.id === baseLast.id || step.type === "baseOnly" && step.block.id === baseLast.id);
  const baseLastStep = steps[baseLastStepIndex];
  return baseLastStep === undefined || baseLastStep.type === "baseOnly" || steps.slice(baseLastStepIndex + 1).some((step) => step.type !== "targetOnly");
};
var buildSteps = ({
  baseSnapshot,
  targetSnapshot,
  wholeTableReplacement,
  workSession
}) => {
  const baseBlocks = baseSnapshot.blocks;
  const targetBlocks = targetSnapshot.blocks;
  const baseLast = baseBlocks.at(-1);
  const targetLast = targetBlocks.at(-1);
  const carrierPair = baseLast !== undefined && targetLast !== undefined ? {
    type: "pair",
    baseBlock: baseLast,
    targetBlock: targetLast
  } : null;
  const bothStoriesEndBlank = carrierPair !== null && isEmptyParagraphNode(carrierPair.baseBlock, baseSnapshot) && isEmptyParagraphNode(carrierPair.targetBlock, targetSnapshot);
  const alignmentBudgetBeforeAttempt = workSession.remainingLcsCells;
  const structuralTokenBudgetBeforeAttempt = workSession.remainingStructuralTokenLookups;
  const steps = alignedSteps(baseBlocks, targetBlocks, bothStoriesEndBlank ? carrierPair : null, wholeTableReplacement, workSession);
  if (carrierPair === null || bothStoriesEndBlank || !shareAContainer(carrierPair.baseBlock, carrierPair.targetBlock) || !(terminalCarrierIsStranded(steps, baseBlocks) || addedTerminalCarrierIsStranded(steps, baseBlocks, targetBlocks))) {
    return steps;
  }
  workSession.remainingLcsCells = alignmentBudgetBeforeAttempt;
  workSession.remainingStructuralTokenLookups = structuralTokenBudgetBeforeAttempt;
  return alignedSteps(baseBlocks, targetBlocks, carrierPair, wholeTableReplacement, workSession);
};
var shareAContainer = (left, right) => {
  return contentBlocksShareContainer(left, right);
};
var toFolioAIBlockParagraphProperties = (properties) => ({
  ...properties.styleId !== undefined && { styleId: properties.styleId },
  ...properties.outlineLevel !== undefined && {
    outlineLevel: properties.outlineLevel
  },
  ...properties.numbering !== undefined && {
    numbering: properties.numbering
  },
  ...properties.alignment !== undefined && {
    alignment: properties.alignment
  },
  ...properties.spacing !== undefined && { spacing: properties.spacing },
  ...properties.indentation !== undefined && {
    indentation: properties.indentation
  }
});
var nextBaseBlockIdByStep = (steps) => {
  const anchors = Array.from({ length: steps.length });
  let next = null;
  for (let index = steps.length - 1;index >= 0; index--) {
    anchors[index] = next;
    const step = steps[index];
    if (step?.type === "pair") {
      next = step.baseBlock.id;
    } else if (step?.type === "baseOnly") {
      next = step.block.id;
    } else if (step?.type === "baseRow") {
      next = step.blocks[0]?.id ?? next;
    } else if (step?.type === "baseColumn") {
      next = step.blocks[0]?.id ?? next;
    }
  }
  return anchors;
};
var baseTableBlockOf = (step) => {
  switch (step.type) {
    case "pair":
      return step.baseBlock.table ? step.baseBlock : null;
    case "baseOnly":
      return step.block.table ? step.block : null;
    case "baseRow":
    case "baseTable":
    case "baseColumn":
      return step.blocks[0] ?? null;
    case "targetOnly":
    case "targetRow":
    case "targetTable":
    case "targetColumn":
      return null;
    default: {
      const unreachable = step;
      return panic("Unhandled compare step", { step: unreachable });
    }
  }
};
var findRowAnchor = (steps, stepIndex) => {
  for (let index = stepIndex - 1;index >= 0; index--) {
    const step = steps[index];
    const block = step ? baseTableBlockOf(step) : null;
    if (block) {
      return { blockId: block.id, position: "after" };
    }
  }
  for (let index = stepIndex + 1;index < steps.length; index++) {
    const step = steps[index];
    const block = step ? baseTableBlockOf(step) : null;
    if (block) {
      return { blockId: block.id, position: "before" };
    }
  }
  return null;
};
var cellAnchorsOf = (steps) => {
  const anchors = new Map;
  const targetCellOf = (step) => {
    if (step.type === "targetOnly")
      return step.block;
    if (step.type === "pair")
      return step.targetBlock;
    return;
  };
  const pairedRows = [];
  for (const step of steps)
    if (step.type === "pair" && step.baseBlock.table && step.targetBlock.table)
      pairedRows.push({ base: step.baseBlock, target: step.targetBlock });
  const baseRowOf = (targetCell) => {
    const rows = new Set;
    for (const { base, target } of pairedRows)
      if (contentBlocksShareRow(target, targetCell)) {
        if (![...rows].some((row) => contentBlocksShareRow(row, base)))
          rows.add(base);
      }
    return rows.size === 1 ? [...rows][0] : undefined;
  };
  let index = 0;
  while (index < steps.length) {
    const opening = steps[index];
    const cell = opening && targetCellOf(opening);
    if (cell?.table === undefined) {
      index += 1;
      continue;
    }
    let first = index;
    while (first > 0 && steps[first - 1]?.type === "baseOnly")
      first -= 1;
    let last = index;
    for (;; ) {
      const next = steps[last + 1];
      if (next === undefined)
        break;
      const nextCell = targetCellOf(next);
      if (next.type !== "baseOnly" && (nextCell === undefined || !contentBlocksShareContainer(nextCell, cell)))
        break;
      last += 1;
    }
    index = last + 1;
    let baseCell;
    for (let at = first;at <= last && baseCell === undefined; at++) {
      const step = steps[at];
      if (step?.type === "pair" && step.baseBlock.table)
        baseCell = step.baseBlock;
    }
    if (baseCell === undefined) {
      const baseRow = baseRowOf(cell);
      for (let at = first;at <= last && baseCell === undefined; at++) {
        const step = steps[at];
        if (baseRow !== undefined && step?.type === "baseOnly" && step.block.table !== undefined && contentBlocksShareRow(step.block, baseRow) && step.block.table.cellIndex === cell.table.cellIndex)
          baseCell = step.block;
      }
    }
    if (baseCell === undefined)
      continue;
    const pairedCell = baseCell;
    const baseBlockIn = (step) => {
      let candidate = null;
      if (step?.type === "pair")
        candidate = step.baseBlock;
      else if (step?.type === "baseOnly")
        candidate = step.block;
      return candidate !== null && contentBlocksShareContainer(candidate, pairedCell) ? candidate : null;
    };
    const isAddition = (step) => step?.type === "targetOnly" && contentBlocksShareContainer(step.block, cell);
    let following = null;
    for (let at = last;at >= first; at--) {
      const step = steps[at];
      if (isAddition(step) && following !== null)
        anchors.set(at, { blockId: following.id, position: "before" });
      following = baseBlockIn(step) ?? following;
    }
    let preceding = null;
    for (let at = first;at <= last; at++) {
      const step = steps[at];
      if (isAddition(step) && !anchors.has(at) && preceding !== null)
        anchors.set(at, { blockId: preceding.id, position: "after" });
      preceding = baseBlockIn(step) ?? preceding;
    }
  }
  return anchors;
};
var tableCellTexts = (blocks) => {
  const rows = groupRows(blocks).map((row) => rowCellTexts(row));
  let width = 0;
  for (const row of rows) {
    width = Math.max(width, row.length);
  }
  for (const row of rows) {
    while (row.length < width) {
      row.push("");
    }
  }
  return rows;
};
var rowCellTexts = (blocks) => {
  const byCell = [];
  for (const block of blocks) {
    const cellIndex = block.table?.cellIndex ?? 0;
    const existing = byCell[cellIndex];
    byCell[cellIndex] = existing === undefined ? block.text : `${existing}
${block.text}`;
  }
  return Array.from(byCell, (text) => text ?? "");
};
var columnCellTexts = (blocks) => {
  const byCell = new Map;
  for (const block of blocks) {
    const table = block.table;
    if (!table) {
      continue;
    }
    const key = `${String(table.rowIndex)}:${String(table.cellIndex)}`;
    const existing = byCell.get(key);
    byCell.set(key, existing === undefined ? block.text : `${existing}
${block.text}`);
  }
  return [...byCell.values()];
};
var locationOf = (story, block) => block.table ? { story, cell: block.table } : { story };
var containerKeyOf = ({ table }) => table ? `t${String(table.tableIndex)}r${String(table.rowIndex)}c${String(table.cellIndex)}` : "body";
var lastBlockByContainer = (blocks) => {
  const last = new Map;
  for (const block of blocks) {
    last.set(containerKeyOf(block), block);
  }
  return last;
};
var withTrailingDeletionRules = ({
  baseSnapshot,
  targetSnapshot,
  operations,
  tableTemplates,
  nextOperationId
}) => {
  const plan = [...operations];
  const deletionIndexByBlockId = new Map;
  const insertIndexesByAnchor = new Map;
  const tableInsertIndexesByAnchor = new Map;
  const markedBlockIds = new Set;
  for (const [index, operation] of plan.entries()) {
    switch (operation.type) {
      case "deleteBlock": {
        deletionIndexByBlockId.set(operation.blockId, index);
        break;
      }
      case "insertBeforeBlock":
      case "insertAfterBlock": {
        if (operation.tablePlacement === "besideTable") {
          break;
        }
        const placed = insertIndexesByAnchor.get(operation.blockId) ?? [];
        placed.push(index);
        insertIndexesByAnchor.set(operation.blockId, placed);
        break;
      }
      case "insertTable": {
        const placed = tableInsertIndexesByAnchor.get(operation.blockId) ?? [];
        placed.push(index);
        tableInsertIndexesByAnchor.set(operation.blockId, placed);
        break;
      }
      case "splitBlock":
      case "mergeBlockWithNext": {
        markedBlockIds.add(operation.blockId);
        break;
      }
      default: {
        break;
      }
    }
  }
  if (deletionIndexByBlockId.size === 0) {
    return plan;
  }
  const blocks = baseSnapshot.blocks;
  const indexById = new Map(blocks.map((block, index) => [block.id, index]));
  const trailingRunOf = (container, carrier) => {
    const blockIds = [];
    const insertIndexes = [];
    const tableInsertIndexes = [];
    let chainStart = null;
    let index = indexById.get(carrier.id) ?? panic("A container's last block is not in the snapshot it came from", {
      blockId: carrier.id
    });
    for (;index >= 0; index--) {
      const block = blocks[index];
      if (block === undefined || containerKeyOf(block) !== container) {
        break;
      }
      if (!deletionIndexByBlockId.has(block.id)) {
        chainStart = markedBlockIds.has(block.id) ? null : block;
        break;
      }
      blockIds.push(block.id);
      insertIndexes.push(...insertIndexesByAnchor.get(block.id) ?? []);
      tableInsertIndexes.push(...tableInsertIndexesByAnchor.get(block.id) ?? []);
    }
    return {
      blockIds,
      chainStart,
      insertIndexes: insertIndexes.toSorted((left, right) => left - right),
      tableInsertIndexes: tableInsertIndexes.toSorted((left, right) => left - right)
    };
  };
  const targetLastByContainer = lastBlockByContainer(targetSnapshot.blocks);
  const terminalTargetTableIndex = targetSnapshot.blocks.at(-1)?.table?.outerTableIndex;
  const targetTableIndexByOperationId = new Map(tableTemplates.map(({ operationId, targetTableIndex }) => [
    operationId,
    targetTableIndex
  ]));
  const dropped = new Set;
  const appended = [];
  for (const [container, carrier] of lastBlockByContainer(blocks)) {
    const carrierDeletionIndex = deletionIndexByBlockId.get(carrier.id);
    if (carrierDeletionIndex === undefined) {
      continue;
    }
    const run = trailingRunOf(container, carrier);
    if (run.tableInsertIndexes.length > 0) {
      const tableInsertIndex = run.tableInsertIndexes.length === 1 ? run.tableInsertIndexes.at(0) : undefined;
      const tableInsert = tableInsertIndex === undefined ? undefined : plan[tableInsertIndex];
      if (container !== "body" || !isEmptyParagraphNode(carrier, baseSnapshot) || tableInsertIndex === undefined || terminalTargetTableIndex === undefined || tableInsert?.type !== "insertTable" || targetTableIndexByOperationId.get(tableInsert.id) !== terminalTargetTableIndex) {
        continue;
      }
      plan[tableInsertIndex] = {
        ...tableInsert,
        blockId: carrier.id,
        position: "after"
      };
      continue;
    }
    const lastInsertIndex = run.insertIndexes.at(-1);
    const targetCarrier = targetLastByContainer.get(container);
    let mergeCarriesProperties = false;
    if (lastInsertIndex === undefined) {
      const carrierDeletion = plan[carrierDeletionIndex];
      const mergedFormatting = run.chainStart && targetCarrier && carrierDeletion?.type === "deleteBlock" && carrierDeletion.moveId === undefined ? changedFolioContentParagraphFormatting(run.chainStart, targetCarrier) : undefined;
      if (run.chainStart && mergedFormatting) {
        mergeCarriesProperties = true;
        for (const [index, operation] of plan.entries())
          if (operation.type === "setBlockParagraphProperties" && operation.blockId === run.chainStart.id)
            dropped.add(index);
      }
      if (run.chainStart) {
        appended.push({
          id: nextOperationId(),
          type: "mergeBlockWithNext",
          blockId: run.chainStart.id,
          ...mergedFormatting && {
            mergedParagraphProperties: toFolioAIBlockParagraphProperties(mergedFormatting)
          }
        });
      }
      if (isEmptyParagraphNode(carrier, baseSnapshot)) {
        dropped.add(carrierDeletionIndex);
      }
    } else {
      const lastInsert = plan[lastInsertIndex];
      if (lastInsert === undefined || lastInsert.type !== "insertBeforeBlock" && lastInsert.type !== "insertAfterBlock" || lastInsert.moveId !== undefined) {
        continue;
      }
      const carrierDeletion = plan[carrierDeletionIndex];
      if (carrierDeletion?.type !== "deleteBlock" || carrierDeletion.moveId !== undefined) {
        continue;
      }
      dropped.add(lastInsertIndex);
      if (carrier.text === lastInsert.text) {
        dropped.add(carrierDeletionIndex);
      } else {
        plan[carrierDeletionIndex] = {
          id: carrierDeletion.id,
          type: "replaceBlock",
          blockId: carrier.id,
          text: lastInsert.text
        };
      }
      for (const index of run.insertIndexes.slice(0, -1)) {
        const insert = plan[index];
        if (insert?.type !== "insertBeforeBlock" && insert?.type !== "insertAfterBlock") {
          continue;
        }
        plan[index] = {
          id: insert.id,
          type: "insertBeforeBlock",
          blockId: carrier.id,
          text: insert.text,
          ...insert.moveId !== undefined && { moveId: insert.moveId },
          styleId: insert.styleId ?? null,
          ...insert.numbering !== undefined && {
            numbering: insert.numbering
          },
          indentation: insert.indentation ?? null,
          ...insert.lineBreakMode !== undefined && {
            lineBreakMode: insert.lineBreakMode
          },
          ...insert.tablePlacement !== undefined && {
            tablePlacement: insert.tablePlacement
          },
          ...insert.hardPageBreak !== undefined && {
            hardPageBreak: insert.hardPageBreak
          },
          alignment: insert.alignment ?? null,
          spacing: insert.spacing ?? null
        };
      }
    }
    const contentProperties = !mergeCarriesProperties && targetCarrier && changedFolioContentParagraphFormatting(carrier, targetCarrier);
    if (contentProperties) {
      const properties = toFolioAIBlockParagraphProperties(contentProperties);
      appended.push({
        id: nextOperationId(),
        type: "setBlockParagraphProperties",
        blockId: carrier.id,
        properties
      });
    }
  }
  return [...plan.filter((_, index) => !dropped.has(index)), ...appended];
};
var cellCoordinate = ({
  tableIndex,
  rowIndex,
  cellIndex
}) => ({
  tableIndex,
  rowIndex,
  cellIndex
});
var tableGeometryPairingsOf = (steps) => {
  const pairings = [];
  const seen = new Set;
  for (const step of steps) {
    if (step.type !== "pair") {
      continue;
    }
    const base = step.baseBlock.table;
    const target = step.targetBlock.table;
    if (!base || !target) {
      continue;
    }
    const key = `${String(base.tableIndex)}:${String(base.rowIndex)}:${String(base.cellIndex)}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    pairings.push({
      base: cellCoordinate(base),
      target: cellCoordinate(target)
    });
  }
  return pairings;
};
var pageBreaksOf = (block) => ("structuralBoundaries" in block ? block.structuralBoundaries ?? [] : []).filter((boundary) => boundary.type === "pageBreak");
var pageBreakStretchReplacements = (base, target) => {
  const baseBreaks = pageBreaksOf(base);
  const targetBreaks = pageBreaksOf(target);
  if (!baseBreaks.some(({ offset }) => offset > 0 && offset < base.text.length) || baseBreaks.length !== targetBreaks.length || baseBreaks.some((boundary, index) => boundary.clear !== targetBreaks[index]?.clear))
    return null;
  const cutsOf = (block, breaks) => [
    0,
    ...breaks.map(({ offset }) => offset),
    block.text.length
  ];
  const baseCuts = cutsOf(base, baseBreaks);
  const targetCuts = cutsOf(target, targetBreaks);
  const stretches = [];
  for (let index = 0;index + 1 < baseCuts.length; index++) {
    const startOffset = baseCuts[index] ?? 0;
    const endOffset = baseCuts[index + 1] ?? 0;
    const text = target.text.slice(targetCuts[index] ?? 0, targetCuts[index + 1] ?? 0);
    if (base.text.slice(startOffset, endOffset) === text)
      continue;
    if (startOffset === endOffset)
      return null;
    stretches.push({ startOffset, endOffset, text });
  }
  return stretches.length > 0 ? stretches : null;
};
var planStoryCompare = ({
  story,
  baseSnapshot,
  targetSnapshot,
  maxOperations,
  wholeTableReplacement = "allow",
  workSession = createContentComparisonWorkSession()
}) => {
  const effectiveWholeTableReplacement = wholeTableReplacement === "allow" && trailingBodyBlockId(baseSnapshot) === null ? "avoid" : wholeTableReplacement;
  const steps = separateSectionEndpointChanges(buildSteps({
    baseSnapshot,
    targetSnapshot,
    wholeTableReplacement: effectiveWholeTableReplacement,
    workSession: workSession.alignment
  }), baseSnapshot, targetSnapshot);
  const contentSteps = steps.map(toContentAlignmentStep);
  const paragraphMarkPlans = withoutSectionEndpointChanges(detectFolioContentParagraphMarkPlans(contentSteps), baseSnapshot, targetSnapshot);
  const consumedSteps = new Set([...paragraphMarkPlans.keys()].map((index) => index + 1));
  const movesByBaseBlockId = new Map(detectFolioContentMoves({
    steps: contentSteps,
    consumedStepIndexes: consumedSteps,
    workSession,
    idStability: folioAIBlockIdStability
  }).map(({ baseBlock, revisedBlock }) => [baseBlock.id, revisedBlock.id]));
  const moveSourceByTargetBlockId = new Map;
  for (const [baseBlockId, targetBlockId] of movesByBaseBlockId) {
    moveSourceByTargetBlockId.set(targetBlockId, baseBlockId);
  }
  const anchorIds = nextBaseBlockIdByStep(steps);
  const cellAnchors = cellAnchorsOf(steps);
  const changes = [];
  const operations = [];
  const verificationFailures = [];
  const tableTemplates = [];
  const baseCellIds = new Set(baseSnapshot.blocks.flatMap(({ id, table }) => table === undefined ? [] : [id]));
  const tailAnchorId = trailingBodyBlockId(baseSnapshot);
  let operationSequence = 0;
  const nextOperationId = () => `compare-${++operationSequence}`;
  const moveIdOf = (baseBlockId) => `move-${baseBlockId}`;
  const pushInsertOperation = (block, anchorId, cellAnchor = null) => {
    let paragraph;
    switch (block.kind) {
      case "paragraph":
      case "heading":
      case "listItem":
        paragraph = block;
        break;
      case "diagnostic":
        return;
      default: {
        const unreachable = block;
        return panic("Unhandled comparison block kind", { block: unreachable });
      }
    }
    const moveSourceId = moveSourceByTargetBlockId.get(block.id);
    const structuralBoundary = paragraph.structuralBoundaries?.at(0);
    const hardPageBreak = block.text.length === 0 && paragraph.structuralBoundaries?.length === 1 && structuralBoundary?.type === "pageBreak" && structuralBoundary.offset === 0 ? {
      ...structuralBoundary.clear !== undefined && {
        clear: structuralBoundary.clear
      }
    } : undefined;
    const paragraphProperties = {
      styleId: paragraph.styleId ?? null,
      outlineLevel: paragraph.directOutlineLevel ?? null,
      numbering: paragraph.statedNumbering,
      alignment: paragraph.directAlignment ?? null,
      spacing: paragraph.directSpacing ?? null,
      indentation: paragraph.directIndentation ?? null
    };
    const shared = {
      text: block.text,
      ...(block.text.includes("\t") || block.text.includes(`
`)) && {
        lineBreakMode: "inline"
      },
      ...moveSourceId !== undefined && { moveId: moveIdOf(moveSourceId) },
      ...hardPageBreak !== undefined && { hardPageBreak },
      ...paragraphProperties
    };
    if (cellAnchor !== null) {
      operations.push({
        id: nextOperationId(),
        type: cellAnchor.position === "before" ? "insertBeforeBlock" : "insertAfterBlock",
        blockId: cellAnchor.blockId,
        tablePlacement: "inCell",
        ...shared
      });
      return;
    }
    if (anchorId !== null) {
      operations.push({
        id: nextOperationId(),
        type: "insertBeforeBlock",
        blockId: anchorId,
        ...baseCellIds.has(anchorId) && {
          tablePlacement: "besideTable"
        },
        ...shared
      });
      return;
    }
    if (tailAnchorId === null) {
      return;
    }
    operations.push({
      id: nextOperationId(),
      type: "insertAfterBlock",
      blockId: tailAnchorId,
      ...shared
    });
  };
  for (const [stepIndex, step] of steps.entries()) {
    if (consumedSteps.has(stepIndex)) {
      continue;
    }
    const paragraphMarkPlan = paragraphMarkPlans.get(stepIndex);
    if (paragraphMarkPlan?.type === "split") {
      const {
        baseBlock,
        revisedBlocks: splitInto,
        offset,
        separator
      } = paragraphMarkPlan;
      const firstParagraphFormatting = changedFolioContentParagraphFormatting(baseBlock, splitInto[0]);
      const secondParagraphFormatting = changedFolioContentParagraphFormatting(baseBlock, splitInto[1]);
      const firstParagraphProperties = firstParagraphFormatting ? toFolioAIBlockParagraphProperties(firstParagraphFormatting) : undefined;
      const secondParagraphProperties = secondParagraphFormatting ? toFolioAIBlockParagraphProperties(secondParagraphFormatting) : undefined;
      changes.push({
        kind: "split",
        location: locationOf(story, baseBlock),
        baseBlockId: baseBlock.id,
        targetBlockIds: splitInto.map(({ id }) => id),
        text: baseBlock.text
      });
      if (firstParagraphProperties) {
        changes.push({
          kind: "paragraph-format",
          location: locationOf(story, baseBlock),
          baseBlockId: baseBlock.id,
          targetBlockId: splitInto[0].id,
          properties: firstParagraphProperties
        });
      }
      if (secondParagraphProperties) {
        changes.push({
          kind: "paragraph-format",
          location: locationOf(story, baseBlock),
          baseBlockId: baseBlock.id,
          targetBlockId: splitInto[1].id,
          properties: secondParagraphProperties
        });
      }
      operations.push({
        id: nextOperationId(),
        type: "splitBlock",
        blockId: baseBlock.id,
        offset,
        ...separator.length > 0 && { separator },
        ...firstParagraphProperties && { firstParagraphProperties },
        ...secondParagraphProperties && { secondParagraphProperties }
      });
      continue;
    }
    if (paragraphMarkPlan?.type === "merge") {
      const {
        baseBlocks,
        revisedBlock: targetBlock,
        separator
      } = paragraphMarkPlan;
      const mergedParagraphFormatting = changedFolioContentParagraphFormatting(baseBlocks[0], targetBlock);
      const mergedParagraphProperties = mergedParagraphFormatting ? toFolioAIBlockParagraphProperties(mergedParagraphFormatting) : undefined;
      changes.push({
        kind: "merge",
        location: locationOf(story, baseBlocks[0]),
        baseBlockIds: baseBlocks.map(({ id }) => id),
        targetBlockId: targetBlock.id,
        text: targetBlock.text
      });
      if (mergedParagraphProperties) {
        changes.push({
          kind: "paragraph-format",
          location: locationOf(story, baseBlocks[0]),
          baseBlockId: baseBlocks[0].id,
          targetBlockId: targetBlock.id,
          properties: mergedParagraphProperties
        });
      }
      operations.push({
        id: nextOperationId(),
        type: "mergeBlockWithNext",
        blockId: baseBlocks[0].id,
        ...separator.length > 0 && { separator },
        ...mergedParagraphProperties && { mergedParagraphProperties }
      });
      continue;
    }
    switch (step.type) {
      case "pair": {
        const { baseBlock, targetBlock } = step;
        const contentProperties = changedFolioContentParagraphFormatting(baseBlock, targetBlock);
        if (contentProperties) {
          const properties = toFolioAIBlockParagraphProperties(contentProperties);
          changes.push({
            kind: "paragraph-format",
            location: locationOf(story, baseBlock),
            baseBlockId: baseBlock.id,
            targetBlockId: targetBlock.id,
            properties
          });
          operations.push({
            id: nextOperationId(),
            type: "setBlockParagraphProperties",
            blockId: baseBlock.id,
            properties
          });
        }
        if (baseBlock.text !== targetBlock.text) {
          changes.push({
            kind: "replace",
            location: locationOf(story, baseBlock),
            baseBlockId: baseBlock.id,
            targetBlockId: targetBlock.id,
            before: baseBlock.text,
            after: targetBlock.text
          });
          const stretches = pageBreakStretchReplacements(baseBlock, targetBlock);
          if (stretches === null) {
            operations.push({
              id: nextOperationId(),
              type: "replaceBlock",
              blockId: baseBlock.id,
              text: targetBlock.text
            });
            break;
          }
          for (const { startOffset, endOffset, text } of stretches) {
            const range = createFolioAITextRangeHandle({
              blockId: baseBlock.id,
              text: baseBlock.text,
              startOffset,
              endOffset
            });
            if (!range) {
              panic("A stretch between page breaks could not be represented");
            }
            operations.push({
              id: nextOperationId(),
              type: "replaceRange",
              range,
              replace: text
            });
          }
          break;
        }
        const formattingComparison = inlineFormattingSegments({
          baseBlock,
          targetBlock,
          maxSegments: maxOperations
        });
        switch (formattingComparison.status) {
          case "compared":
            break;
          case "budget-exceeded":
            return null;
          case "unalignable":
            verificationFailures.push({
              invariant: "accept-reproduces-target",
              cause: "inline-formatting",
              story,
              detail: `supported inline formatting could not be aligned (${formattingComparison.side})`
            });
            break;
          default: {
            const unreachable = formattingComparison;
            panic("Unhandled inline formatting comparison result", {
              result: unreachable
            });
          }
        }
        if (formattingComparison.status !== "compared") {
          break;
        }
        const { segments } = formattingComparison;
        if (segments.length === 0) {
          break;
        }
        changes.push({
          kind: "format",
          location: locationOf(story, baseBlock),
          baseBlockId: baseBlock.id,
          targetBlockId: targetBlock.id,
          text: baseBlock.text,
          ranges: segments
        });
        for (const { startOffset, endOffset, formatting } of segments) {
          const range = createFolioAITextRangeHandle({
            blockId: baseBlock.id,
            text: baseBlock.text,
            startOffset,
            endOffset
          });
          if (!range) {
            panic("An aligned formatting range could not be represented");
          }
          operations.push({
            id: nextOperationId(),
            type: "formatRange",
            range,
            formatting
          });
        }
        break;
      }
      case "baseOnly": {
        const targetBlockId = movesByBaseBlockId.get(step.block.id);
        if (targetBlockId === undefined) {
          changes.push({
            kind: "delete",
            location: locationOf(story, step.block),
            baseBlockId: step.block.id,
            before: step.block.text
          });
        }
        operations.push({
          id: nextOperationId(),
          type: "deleteBlock",
          blockId: step.block.id,
          ...targetBlockId !== undefined && {
            moveId: moveIdOf(step.block.id)
          }
        });
        break;
      }
      case "targetOnly": {
        const baseBlockId = moveSourceByTargetBlockId.get(step.block.id);
        changes.push(baseBlockId === undefined ? {
          kind: "insert",
          location: locationOf(story, step.block),
          targetBlockId: step.block.id,
          after: step.block.text
        } : {
          kind: "move",
          location: locationOf(story, step.block),
          baseBlockId,
          targetBlockId: step.block.id,
          text: step.block.text
        });
        pushInsertOperation(step.block, anchorIds[stepIndex] ?? null, cellAnchors.get(stepIndex) ?? null);
        break;
      }
      case "baseRow": {
        const anchorBlockId = step.blocks[0]?.id;
        if (anchorBlockId === undefined) {
          panic("A collapsed table row carried no blocks");
        }
        changes.push({
          kind: "table-row-delete",
          location: { story, cell: step.location },
          tableIndex: step.location.tableIndex,
          rowIndex: step.location.rowIndex,
          cells: rowCellTexts(step.blocks),
          baseBlockIds: step.blocks.map(({ id }) => id)
        });
        operations.push({
          id: nextOperationId(),
          type: "deleteTableRow",
          blockId: anchorBlockId
        });
        break;
      }
      case "baseColumn": {
        const anchorBlockId = step.blocks.at(0)?.id;
        if (anchorBlockId === undefined) {
          panic("A table column carried no blocks");
        }
        changes.push({
          kind: "table-column-delete",
          location: { story, cell: step.location },
          tableIndex: step.location.tableIndex,
          columnIndex: step.columnIndex,
          cells: columnCellTexts(step.blocks),
          baseBlockIds: step.blocks.map(({ id }) => id)
        });
        operations.push({
          id: nextOperationId(),
          type: "deleteTableColumn",
          blockId: anchorBlockId
        });
        break;
      }
      case "baseTable": {
        const anchorBlockId = step.blocks[0]?.id;
        if (anchorBlockId === undefined) {
          panic("An unpaired table segment carried no blocks");
        }
        changes.push({
          kind: "table-delete",
          location: { story, cell: step.location },
          tableIndex: step.location.tableIndex,
          rows: tableCellTexts(step.blocks),
          baseBlockIds: step.blocks.map(({ id }) => id)
        });
        operations.push({
          id: nextOperationId(),
          type: "deleteTable",
          blockId: anchorBlockId
        });
        break;
      }
      case "targetTable": {
        const rows = tableCellTexts(step.blocks);
        changes.push({
          kind: "table-insert",
          location: { story, cell: step.location },
          tableIndex: step.location.tableIndex,
          rows,
          targetBlockIds: step.blocks.map(({ id }) => id)
        });
        const before = anchorIds[stepIndex] ?? null;
        const anchorBlockId = before ?? tailAnchorId;
        if (anchorBlockId === null) {
          break;
        }
        const operationId = nextOperationId();
        operations.push({
          id: operationId,
          type: "insertTable",
          blockId: anchorBlockId,
          position: before === null ? "after" : "before",
          rows
        });
        tableTemplates.push({
          operationId,
          targetTableIndex: step.location.tableIndex
        });
        break;
      }
      case "targetRow": {
        const anchor = findRowAnchor(steps, stepIndex);
        const cells = rowCellTexts(step.blocks);
        changes.push({
          kind: "table-row-insert",
          location: { story, cell: step.location },
          tableIndex: step.location.tableIndex,
          rowIndex: step.location.rowIndex,
          cells,
          targetBlockIds: step.blocks.map(({ id }) => id)
        });
        if (anchor === null) {
          for (const block of step.blocks) {
            pushInsertOperation(block, anchorIds[stepIndex] ?? null);
          }
          break;
        }
        const rowOperationId = nextOperationId();
        operations.push({
          id: rowOperationId,
          type: "insertTableRow",
          blockId: anchor.blockId,
          position: anchor.position,
          cellTexts: cells
        });
        tableTemplates.push({
          operationId: rowOperationId,
          targetTableIndex: step.location.tableIndex,
          targetRowIndex: step.location.rowIndex
        });
        break;
      }
      case "targetColumn": {
        const columns = [step];
        const texts = [columnCellTexts(step.blocks)];
        for (const [offset, next] of steps.slice(stepIndex + 1).entries()) {
          const last = columns.at(-1) ?? step;
          if (next.type !== "targetColumn" || next.columnIndex !== last.columnIndex + 1 || next.anchor.blockId !== step.anchor.blockId || next.anchor.position !== step.anchor.position)
            break;
          const nextTexts = columnCellTexts(next.blocks);
          if (nextTexts.length !== texts[0]?.length)
            break;
          columns.push(next);
          texts.push(nextTexts);
          consumedSteps.add(stepIndex + 1 + offset);
        }
        for (const [index, column] of columns.entries())
          changes.push({
            kind: "table-column-insert",
            location: { story, cell: column.location },
            tableIndex: column.location.tableIndex,
            columnIndex: column.columnIndex,
            cells: texts[index] ?? [],
            targetBlockIds: column.blocks.map(({ id }) => id)
          });
        const cellTexts = (texts[0] ?? []).flatMap((_text, row) => texts.map((column) => column[row] ?? ""));
        operations.push({
          id: nextOperationId(),
          type: "insertTableColumn",
          blockId: step.anchor.blockId,
          position: step.anchor.position,
          ...columns.length === 1 ? {} : { columnCount: columns.length },
          cellTexts
        });
        break;
      }
      default: {
        const unreachable = step;
        panic("Unhandled compare step", { step: unreachable });
      }
    }
    if (operations.length > maxOperations) {
      return null;
    }
  }
  const planned = withTrailingDeletionRules({
    baseSnapshot,
    targetSnapshot,
    operations,
    tableTemplates,
    nextOperationId
  });
  return planned.length > maxOperations ? null : {
    changes,
    operations: planned,
    verificationFailures,
    tableTemplates,
    tableGeometryPairings: tableGeometryPairingsOf(steps)
  };
};
export {
  planStoryCompare
};
