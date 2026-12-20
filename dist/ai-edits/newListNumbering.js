// src/ai-edits/newListNumbering.ts
import { panic } from "better-result";
import {
  mintListInstance
} from "../docx/listNumberingInstances.js";
import {
  NO_NUMBERING_IDS_IN_USE
} from "../docx/numberingIds.js";
import { createNumberingMap } from "../docx/numberingParser.js";
import { paragraphNumberingReference } from "../docx/numberingReference.js";
import { canonicalJson } from "../utils/canonicalJson.js";
var isFolioAINewListReference = (numbering) => numbering.kind === "newList";
var deferInsertedList = (kind) => ({
  kind: "deferredNewList",
  allocation: { kind },
  level: 0
});
var operationNumbering = (operation) => {
  switch (operation.type) {
    case "insertAfterBlock":
    case "insertBeforeBlock":
      return [operation.numbering];
    case "setBlockParagraphProperties":
      return [operation.properties.numbering];
    case "splitBlock":
      return [
        operation.firstParagraphProperties?.numbering,
        operation.secondParagraphProperties?.numbering
      ];
    case "mergeBlockWithNext":
      return [operation.mergedParagraphProperties?.numbering];
    default:
      return [];
  }
};
function assertNewListsAllocated(operation) {
  if (operationNumbering(operation).some((numbering) => numbering?.kind === "deferredNewList")) {
    panic("A deferred new-list request reached execution", {
      operationId: operation.id
    });
  }
}
var newListDefinition = ({
  format: kind,
  level,
  numFmt,
  lvlText,
  start
}) => ({
  kind,
  ...numFmt === undefined && lvlText === undefined ? {} : { format: { numFmt, lvlText } },
  ...start === undefined ? {} : { start },
  ...numFmt === undefined && lvlText === undefined && start === undefined ? {} : { level: level ?? 0 }
});
var deferNewListRequests = (operations) => {
  const deferOperation = (operation) => {
    const allocations = new Map;
    const resolve = (value) => {
      if (value === undefined || !isFolioAINewListReference(value))
        return value;
      const definition = newListDefinition(value);
      const key = canonicalJson(definition);
      const allocation = allocations.get(key) ?? definition;
      allocations.set(key, allocation);
      return { kind: "deferredNewList", allocation, level: value.level ?? 0 };
    };
    const resolveProperties = (properties) => {
      const { numbering: request, ...rest } = properties;
      const resolved = resolve(request);
      return {
        ...rest,
        ...resolved !== undefined && { numbering: resolved }
      };
    };
    switch (operation.type) {
      case "insertAfterBlock":
      case "insertBeforeBlock": {
        const { numbering: request, ...rest } = operation;
        const resolved = resolve(request);
        return {
          ...rest,
          ...resolved !== undefined && { numbering: resolved }
        };
      }
      case "setBlockParagraphProperties":
        return {
          ...operation,
          properties: resolveProperties(operation.properties)
        };
      case "splitBlock": {
        const {
          firstParagraphProperties: firstRequest,
          secondParagraphProperties: secondRequest,
          ...rest
        } = operation;
        return {
          ...rest,
          ...firstRequest !== undefined && {
            firstParagraphProperties: resolveProperties(firstRequest)
          },
          ...secondRequest !== undefined && {
            secondParagraphProperties: resolveProperties(secondRequest)
          }
        };
      }
      case "mergeBlockWithNext": {
        const { mergedParagraphProperties: request, ...rest } = operation;
        return {
          ...rest,
          ...request !== undefined && {
            mergedParagraphProperties: resolveProperties(request)
          }
        };
      }
      default:
        return operation;
    }
  };
  return operations.map(deferOperation);
};
var stageNewListOperations = (operations) => deferNewListRequests(operations);
var resolveNewListOperations = (operations, numbering, elsewhere) => {
  let definitions = numbering?.definitions;
  let minted = false;
  const resolved = operations.map((operation) => {
    const instances = new Map;
    const resolve = (value) => {
      if (value === undefined)
        return value;
      if (value.kind !== "deferredNewList")
        return value;
      let numId = instances.get(value.allocation);
      if (numId === undefined) {
        const instance = mintListInstance(definitions, value.allocation, elsewhere);
        definitions = instance.definitions;
        minted = true;
        numId = instance.numId;
        instances.set(value.allocation, numId);
      }
      return paragraphNumberingReference({ numId, ilvl: value.level });
    };
    const resolveProperties = (properties) => {
      const { numbering: request, ...rest } = properties;
      const resolvedNumbering = resolve(request);
      return {
        ...rest,
        ...resolvedNumbering !== undefined && {
          numbering: resolvedNumbering
        }
      };
    };
    switch (operation.type) {
      case "insertAfterBlock":
      case "insertBeforeBlock": {
        const { numbering: request, ...rest } = operation;
        const resolvedNumbering = resolve(request);
        return {
          ...rest,
          ...resolvedNumbering !== undefined && {
            numbering: resolvedNumbering
          }
        };
      }
      case "setBlockParagraphProperties":
        return {
          ...operation,
          properties: resolveProperties(operation.properties)
        };
      case "splitBlock": {
        const { firstParagraphProperties, secondParagraphProperties, ...rest } = operation;
        return {
          ...rest,
          ...firstParagraphProperties !== undefined && {
            firstParagraphProperties: resolveProperties(firstParagraphProperties)
          },
          ...secondParagraphProperties !== undefined && {
            secondParagraphProperties: resolveProperties(secondParagraphProperties)
          }
        };
      }
      case "mergeBlockWithNext": {
        const { mergedParagraphProperties, ...rest } = operation;
        return {
          ...rest,
          ...mergedParagraphProperties !== undefined && {
            mergedParagraphProperties: resolveProperties(mergedParagraphProperties)
          }
        };
      }
      default:
        return operation;
    }
  });
  return {
    operations: resolved,
    numbering: minted && definitions ? createNumberingMap(definitions) : numbering
  };
};
var createBatchListMinter = (document) => {
  let definitions = null;
  return (request) => {
    definitions ??= document().package.numbering;
    const minted = mintListInstance(definitions, newListDefinition(request), NO_NUMBERING_IDS_IN_USE);
    definitions = minted.definitions;
    const num = minted.definitions.nums.find(({ numId }) => numId === minted.numId) ?? panic("A minted list is missing its instance.");
    const abstractNum = minted.definitions.abstractNums.find(({ abstractNumId }) => abstractNumId === num.abstractNumId);
    return {
      numId: minted.numId,
      newList: { num, ...abstractNum === undefined ? {} : { abstractNum } }
    };
  };
};
export {
  assertNewListsAllocated,
  createBatchListMinter,
  deferInsertedList,
  isFolioAINewListReference,
  resolveNewListOperations,
  stageNewListOperations
};
