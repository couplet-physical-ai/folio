// src/compare/scenario.ts
import { panic, Result } from "better-result";
import { FolioDocxReviewer } from "../ai-edits/headless.js";
import { createFolioAITextRangeHandle } from "../ai-edits/snapshot.js";
import { FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION } from "../document-operations.js";
import {
  compareDocxParseError,
  compareDocxSerializeError
} from "./types.js";
var EDIT_SCRIPT_TABLE_ROW_POSITION = {
  after: "after",
  before: "before"
};
var EDIT_SCRIPT_UNRESOLVED_REASONS = Object.freeze([
  "block-out-of-range",
  "block-not-in-table",
  "range-out-of-bounds",
  "text-not-found",
  "no-paragraph-boundary",
  "refused"
]);
var blockAt = (blocks, index) => Number.isInteger(index) && index >= 0 ? blocks.at(index) : undefined;
var statedNumberingOf = (block) => {
  switch (block.kind) {
    case "paragraph":
    case "heading":
    case "listItem":
      return block.statedNumbering;
    case "diagnostic":
      return;
    default: {
      const unreachable = block;
      return panic("Unhandled scenario block kind", { block: unreachable });
    }
  }
};
var planStep = ({
  step,
  blocks,
  nextOperationId
}) => {
  const block = blockAt(blocks, step.blockIndex);
  if (!block) {
    return { status: "unresolved", reason: "block-out-of-range" };
  }
  switch (step.type) {
    case "insertParagraphAfter":
      return {
        status: "planned",
        operations: [
          {
            id: nextOperationId(),
            type: "insertAfterBlock",
            blockId: block.id,
            text: step.text
          }
        ]
      };
    case "deleteParagraph":
      return {
        status: "planned",
        operations: [
          { id: nextOperationId(), type: "deleteBlock", blockId: block.id }
        ]
      };
    case "replaceWords":
      return block.text.includes(step.find) ? {
        status: "planned",
        operations: [
          {
            id: nextOperationId(),
            type: "replaceInBlock",
            blockId: block.id,
            find: step.find,
            replace: step.replace
          }
        ]
      } : { status: "unresolved", reason: "text-not-found" };
    case "moveParagraph": {
      const destination = blockAt(blocks, step.beforeBlockIndex);
      if (!destination || destination.id === block.id) {
        return { status: "unresolved", reason: "block-out-of-range" };
      }
      const statedNumbering = statedNumberingOf(block);
      return {
        status: "planned",
        operations: [
          { id: nextOperationId(), type: "deleteBlock", blockId: block.id },
          {
            id: nextOperationId(),
            type: "insertBeforeBlock",
            blockId: destination.id,
            text: block.text,
            styleId: block.styleId ?? null,
            ...statedNumbering !== undefined && {
              numbering: statedNumbering
            }
          }
        ]
      };
    }
    case "splitParagraph": {
      const words = block.text.split(" ");
      if (step.wordIndex <= 0 || step.wordIndex >= words.length) {
        return { status: "unresolved", reason: "no-paragraph-boundary" };
      }
      return {
        status: "planned",
        operations: [
          {
            id: nextOperationId(),
            type: "replaceBlock",
            blockId: block.id,
            text: words.slice(0, step.wordIndex).join(" ")
          },
          {
            id: nextOperationId(),
            type: "insertAfterBlock",
            blockId: block.id,
            text: words.slice(step.wordIndex).join(" "),
            ...block.styleId !== undefined && { styleId: block.styleId }
          }
        ]
      };
    }
    case "mergeParagraphs": {
      const next = blockAt(blocks, step.blockIndex + 1);
      if (!next || next.table?.cellIndex !== block.table?.cellIndex) {
        return { status: "unresolved", reason: "no-paragraph-boundary" };
      }
      return {
        status: "planned",
        operations: [
          {
            id: nextOperationId(),
            type: "replaceBlock",
            blockId: block.id,
            text: `${block.text} ${next.text}`
          },
          { id: nextOperationId(), type: "deleteBlock", blockId: next.id }
        ]
      };
    }
    case "formatRange": {
      const range = createFolioAITextRangeHandle({
        blockId: block.id,
        text: block.text,
        startOffset: step.startOffset,
        endOffset: step.endOffset
      });
      return range ? {
        status: "planned",
        operations: [
          {
            id: nextOperationId(),
            type: "formatRange",
            range,
            formatting: step.formatting
          }
        ]
      } : { status: "unresolved", reason: "range-out-of-bounds" };
    }
    case "insertTableRow":
      return block.table ? {
        status: "planned",
        operations: [
          {
            id: nextOperationId(),
            type: "insertTableRow",
            blockId: block.id,
            position: step.position ?? EDIT_SCRIPT_TABLE_ROW_POSITION.after,
            cellTexts: [...step.cellTexts]
          }
        ]
      } : { status: "unresolved", reason: "block-not-in-table" };
    case "deleteTableRow":
      return block.table ? {
        status: "planned",
        operations: [
          {
            id: nextOperationId(),
            type: "deleteTableRow",
            blockId: block.id
          }
        ]
      } : { status: "unresolved", reason: "block-not-in-table" };
    case "editTableCell":
      return block.table ? {
        status: "planned",
        operations: [
          {
            id: nextOperationId(),
            type: "replaceBlock",
            blockId: block.id,
            text: step.text
          }
        ]
      } : { status: "unresolved", reason: "block-not-in-table" };
    default: {
      const unreachable = step;
      return panic("Unhandled edit script step", { step: unreachable });
    }
  }
};
var applyEditScript = async (base, script) => {
  const parsed = await Result.tryPromise({
    try: async () => await FolioDocxReviewer.fromBuffer(base),
    catch: (cause) => compareDocxParseError("base", cause)
  });
  if (parsed.isErr()) {
    return Result.err(parsed.error);
  }
  const reviewer = parsed.value;
  const snapshot = reviewer.snapshot();
  const unresolved = [];
  const planned = [];
  let operationSequence = 0;
  const nextOperationId = () => `scenario-${++operationSequence}`;
  for (const step of script) {
    const plan = planStep({ step, blocks: snapshot.blocks, nextOperationId });
    if (plan.status === "unresolved") {
      unresolved.push({ step, reason: plan.reason });
      continue;
    }
    planned.push({ step, operations: plan.operations });
  }
  const { skipped } = reviewer.applyDocumentOperationsToStory({
    story: { type: "main" },
    batch: {
      version: FOLIO_DOCUMENT_OPERATION_CONTRACT_VERSION,
      mode: "direct",
      operations: planned.flatMap(({ operations }) => [...operations])
    },
    snapshot,
    undefinedReferences: "keep"
  });
  const skippedIds = new Set(skipped.map(({ id }) => id));
  const applied = [];
  for (const { step, operations } of planned) {
    if (operations.some(({ id }) => skippedIds.has(id))) {
      if (!operations.every(({ id }) => skippedIds.has(id))) {
        panic("An edit script step was applied in part", { step, skipped });
      }
      unresolved.push({ step, reason: "refused" });
      continue;
    }
    applied.push(step);
  }
  const serialized = await Result.tryPromise({
    try: async () => await reviewer.toBuffer(),
    catch: (cause) => compareDocxSerializeError("The edit script's target document could not be serialized", cause)
  });
  return serialized.isErr() ? Result.err(serialized.error) : Result.ok({ buffer: serialized.value, applied, unresolved });
};
export {
  EDIT_SCRIPT_TABLE_ROW_POSITION,
  EDIT_SCRIPT_UNRESOLVED_REASONS,
  applyEditScript
};
