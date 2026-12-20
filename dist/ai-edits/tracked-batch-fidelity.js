// src/ai-edits/tracked-batch-fidelity.ts
import { mergeRunContent } from "@stll/docx-core/ops";
import {
  removeCommentMarkersThroughTextBoxes,
  visitCommentMarkers
} from "../docx/commentAnchorIndex.js";
import { paragraphFormattingWithAuthoredIndentation } from "../docx/paragraphPropertySource.js";
import {
  BLOCK_TREE_DESCENT,
  visitBlockTreeRecords,
  visitInlineContentSlots,
  visitParagraphRuns,
  withInlineContentRewritten
} from "../docx/paragraphTraversal.js";
import {
  consolidateParagraphContent,
  formattingEquals
} from "../docx/runConsolidator.js";
import { serializeDocumentPart } from "../docx/serializer/documentSerializer.js";
import { WORDPROCESSINGML_NAMESPACE_URIS } from "../docx/xmlParser.js";
var protectionKinds = ["note", "drawing", "field", "comment"];
var add = (items, key) => {
  items.set(key, (items.get(key) ?? 0) + 1);
};
var newlyDeletedProtectedContent = (before, after) => {
  const inventory = {
    note: new Map,
    drawing: new Map,
    field: new Map,
    comment: new Map
  };
  for (const kind of protectionKinds) {
    for (const [key, count] of after[kind]) {
      const added = count - (before[kind].get(key) ?? 0);
      if (added > 0)
        inventory[kind].set(key, added);
    }
  }
  return inventory;
};
var missingProtectedContent = (expected, actual, retiredCommentIds, deleted) => {
  const retiredCommentKeys = new Set(retiredCommentIds.flatMap((id) => [String(id), `reference:${String(id)}`]));
  return protectionKinds.find((kind) => {
    for (const [key, count] of expected[kind]) {
      if (kind === "comment" && retiredCommentKeys.has(key))
        continue;
      const removed = deleted?.[kind].get(key) ?? 0;
      if ((actual[kind].get(key) ?? 0) + removed < count)
        return true;
    }
    return false;
  }) ?? null;
};
var PARAGRAPH_SESSION_ATTRIBUTES = new Set([
  "rsidR",
  "rsidRPr",
  "rsidDel",
  "rsidP",
  "rsidRDefault"
]);
var withoutRunBoundaries = (content) => {
  const joined = [];
  for (const item of content) {
    const previous = joined.at(-1);
    if (previous?.type === "run" && item.type === "run" && previous.propertyChanges === undefined && item.propertyChanges === undefined && formattingEquals(previous.formatting, item.formatting) && JSON.stringify(previous.preservedAttributes) === JSON.stringify(item.preservedAttributes)) {
      joined[joined.length - 1] = {
        ...previous,
        content: mergeRunContent(previous.content, item.content)
      };
      continue;
    }
    joined.push(item);
  }
  return joined;
};
var authoredBlock = (block) => {
  const formatting = [];
  visitBlockTreeRecords([block], (record) => {
    if (record.type === "paragraph")
      formatting.push(paragraphFormattingWithAuthoredIndentation(record));
    return BLOCK_TREE_DESCENT.descend;
  });
  const authored = structuredClone(block);
  let paragraphIndex = 0;
  visitBlockTreeRecords([authored], (record) => {
    if (record.type === "paragraph") {
      const properties = formatting.at(paragraphIndex);
      paragraphIndex += 1;
      if (properties === undefined)
        delete record.formatting;
      else
        record.formatting = properties;
      delete record.paraId;
      delete record.textId;
      delete record.renderedPageBreakBefore;
      delete record.listRendering;
      delete record.reviewCarrier;
      if (record.preservedAttributes !== undefined) {
        record.preservedAttributes = record.preservedAttributes.filter(({ name, namespace }) => !WORDPROCESSINGML_NAMESPACE_URIS.has(namespace ?? "") || !PARAGRAPH_SESSION_ATTRIBUTES.has(name));
      }
      if (record.formatting && Object.keys(record.formatting).length === 0)
        delete record.formatting;
      record.content = withoutRunBoundaries(consolidateParagraphContent(record.content));
    }
    return BLOCK_TREE_DESCENT.descend;
  });
  return serializeDocumentPart({
    package: { document: { content: [authored] } }
  }).xml;
};
var sameOriginalBlocks = (before, after, addedCommentIds) => {
  const restored = removeCommentMarkersThroughTextBoxes(after, addedCommentIds);
  return before.length === restored.length && before.every((block, index) => {
    const other = restored.at(index);
    return other !== undefined && (block === other || authoredBlock(block) === authoredBlock(other));
  });
};
var modelInventory = (blocks) => {
  const inventory = {
    note: new Map,
    drawing: new Map,
    field: new Map,
    comment: new Map
  };
  visitBlockTreeRecords(blocks, (record) => {
    if (record.type !== "paragraph")
      return BLOCK_TREE_DESCENT.descend;
    visitInlineContentSlots(record, ({ item }) => {
      if (item.type === "simpleField" || item.type === "complexField")
        add(inventory.field, item.instruction);
    });
    visitParagraphRuns(record, ({ content }) => {
      for (const item of content) {
        switch (item.type) {
          case "footnoteRef":
          case "endnoteRef":
            inventory.note.set(JSON.stringify([item.type, item.id]), 1);
            break;
          case "drawing":
            add(inventory.drawing, JSON.stringify([
              "drawing",
              item.image.id,
              item.image.rId ?? item.rawXml ?? item.image.src
            ]));
            break;
          case "shape":
            add(inventory.drawing, JSON.stringify([
              "shape",
              item.shape.id,
              item.shape.name,
              item.shape.shapeType
            ]));
            break;
        }
      }
    });
    return BLOCK_TREE_DESCENT.descend;
  });
  visitCommentMarkers(blocks, ({ item }) => {
    inventory.comment.set(String(item.id), 1);
    if (item.type === "commentReference")
      inventory.comment.set(`reference:${String(item.id)}`, 1);
  });
  return inventory;
};
var deletedModelInventory = (blocks) => {
  const deleted = [];
  const collect = (content) => {
    for (const item of content) {
      if (item.type === "deletion")
        deleted.push(...item.content);
      else
        withInlineContentRewritten(item, (children) => {
          collect(children);
          return children;
        });
    }
  };
  visitBlockTreeRecords(blocks, (record) => {
    if (record.type === "paragraph")
      collect(record.content);
    return BLOCK_TREE_DESCENT.descend;
  });
  const inventory = modelInventory([{ type: "paragraph", content: deleted }]);
  inventory.comment.clear();
  return inventory;
};
var newlyDeletedProtectedBlocks = (before, after) => newlyDeletedProtectedContent(deletedModelInventory(before), deletedModelInventory(after));
var missingProtectedBlockKind = (before, after, retiredCommentIds = [], deleted) => missingProtectedContent(modelInventory(before), modelInventory(after), retiredCommentIds, deleted);
export {
  missingProtectedBlockKind,
  missingProtectedContent,
  newlyDeletedProtectedBlocks,
  newlyDeletedProtectedContent,
  sameOriginalBlocks
};
