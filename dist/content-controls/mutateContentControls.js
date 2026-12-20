// src/content-controls/mutateContentControls.ts
import { sanitizeXmlCharacters } from "@stll/docx-core";
import { cloneParagraphWithPropertySource } from "../docx/paragraphPropertySource.js";
import {
  preservedSdtChild,
  withoutPreservedSdtChild
} from "../docx/sdtProperties.js";
import { checkboxDisplayContent } from "./checkboxDisplay.js";
import {
  ContentControlBoundError,
  ContentControlLockedError,
  ContentControlTypeError
} from "./errors.js";
import { formatSdtDateBody } from "./sdtDate.js";
function throwLocked(control, lock) {
  throw new ContentControlLockedError({
    message: `Control "${control.properties.tag ?? control.properties.alias ?? "(unnamed)"}" has w:lock=${lock}.`,
    lock,
    ...control.properties.tag !== undefined ? { tag: control.properties.tag } : {},
    ...control.properties.alias !== undefined ? { alias: control.properties.alias } : {}
  });
}
var isContentLocked = (lock) => lock === "contentLocked" || lock === "sdtContentLocked";
function ensureContentNotLocked(control, force) {
  if (force) {
    return;
  }
  const lock = control.properties.lock;
  if (isContentLocked(lock)) {
    throwLocked(control, lock);
  }
}
function ensureSdtNotLocked(control, force) {
  if (force) {
    return;
  }
  const lock = control.properties.lock;
  if (lock === "sdtLocked" || lock === "sdtContentLocked") {
    throwLocked(control, lock);
  }
}
function isRepeatingSection(control) {
  return preservedSdtChild(control.properties.preserved, "repeatingSection") !== undefined;
}
function readDataBinding(control) {
  const attrs = preservedSdtChild(control.properties.preserved, "dataBinding");
  if (attrs === undefined) {
    return null;
  }
  const xpathMatch = /\bxpath="(?<xpath>[^"]*)"/iu.exec(attrs);
  if (!xpathMatch) {
    return null;
  }
  const xpath = xpathMatch.groups?.["xpath"] ?? "";
  const storeMatch = /\bstoreItemID="(?<storeItemID>[^"]*)"/iu.exec(attrs);
  if (storeMatch) {
    return { xpath, storeItemID: storeMatch.groups?.["storeItemID"] ?? "" };
  }
  return { xpath };
}
function ensureContentNotBound(control, force) {
  const binding = readDataBinding(control);
  if (!binding) {
    return { wasBound: false };
  }
  if (!force) {
    throw new ContentControlBoundError({
      message: `Control "${control.properties.tag ?? control.properties.alias ?? "(unnamed)"}" is bound to ${binding.xpath}. Word regenerates the body from the bound XML on open; pass { force: true } to strip the binding inline, or remove it explicitly before writing.`,
      xpath: binding.xpath,
      ...binding.storeItemID !== undefined ? { storeItemID: binding.storeItemID } : {},
      ...control.properties.tag !== undefined ? { tag: control.properties.tag } : {},
      ...control.properties.alias !== undefined ? { alias: control.properties.alias } : {}
    });
  }
  return {
    wasBound: true,
    unbound: withoutPreservedSdtChild(control.properties.preserved, "dataBinding")
  };
}
function applyBindingRemoval(properties, removal) {
  if (!removal.wasBound) {
    return;
  }
  if (removal.unbound === undefined) {
    delete properties.preserved;
    return;
  }
  properties.preserved = removal.unbound;
}
function mapBlock(block, match) {
  if (block.type === "blockSdt") {
    const replaced = match(block);
    if (replaced !== undefined) {
      return replaced;
    }
    const nextContent = transformBlocks(block.content, match);
    const guarded = nextContent.length === 0 && block.content.length > 0 ? [makeParagraphFromText("")] : nextContent;
    return { ...block, content: guarded };
  }
  if (block.type === "table") {
    const rows = block.rows.map((row) => ({
      ...row,
      cells: row.cells.map((cell) => {
        const transformed = transformBlocks(cell.content, match);
        return { ...cell, content: transformed };
      })
    }));
    return { ...block, rows };
  }
  return block;
}
function transformBlocks(blocks, match) {
  const out = [];
  for (const block of blocks) {
    const mapped = mapBlock(block, match);
    if (mapped === null) {
      continue;
    }
    if (Array.isArray(mapped)) {
      out.push(...mapped);
    } else {
      out.push(mapped);
    }
  }
  return out;
}
function applyMatchToNotes(doc, match) {
  const result = {};
  if (doc.package.footnotes) {
    result.footnotes = doc.package.footnotes.map((note) => ({
      ...note,
      content: transformBlocks(note.content, match)
    }));
  }
  if (doc.package.endnotes) {
    result.endnotes = doc.package.endnotes.map((note) => ({
      ...note,
      content: transformBlocks(note.content, match)
    }));
  }
  return result;
}
function withUpdatedBodyAndNotes(doc, content, notes) {
  return {
    ...doc,
    package: {
      ...doc.package,
      document: {
        ...doc.package.document,
        content
      },
      ...notes.footnotes !== undefined ? { footnotes: notes.footnotes } : {},
      ...notes.endnotes !== undefined ? { endnotes: notes.endnotes } : {}
    }
  };
}
function controlMatchesFilter(control, filter) {
  if (filter.pmPos !== undefined) {
    return false;
  }
  if (filter.tag !== undefined && control.properties.tag !== filter.tag) {
    return false;
  }
  if (filter.alias !== undefined && control.properties.alias !== filter.alias) {
    return false;
  }
  if (filter.id !== undefined && control.properties.id !== filter.id) {
    return false;
  }
  if (filter.sdtType !== undefined && control.properties.sdtType !== filter.sdtType) {
    return false;
  }
  return true;
}
function makeParagraphFromText(rawText) {
  const text = sanitizeXmlCharacters(rawText);
  return {
    type: "paragraph",
    content: text.length === 0 ? [] : [{ type: "run", content: [{ type: "text", text }] }]
  };
}
function makeCheckboxParagraph(control, checked) {
  const paragraph = control.content.find((block) => block.type === "paragraph");
  const run = paragraph?.content.find((item) => item.type === "run");
  const content = [
    {
      type: "run",
      ...run?.formatting !== undefined ? { formatting: run.formatting } : {},
      content: [
        checkboxDisplayContent(preservedSdtChild(control.properties.preserved, "checkbox"), checked)
      ]
    }
  ];
  if (!paragraph) {
    return {
      type: "paragraph",
      content
    };
  }
  return cloneParagraphWithPropertySource(paragraph, {
    content
  });
}
function cloneBlock(block) {
  return structuredClone(block);
}
var isRemovalLocked = (lock) => lock === "sdtLocked" || lock === "sdtContentLocked";
var hasRemovalLockedCarrier = (controls, carriers) => (controls?.some((props) => isRemovalLocked(props.lock)) ?? false) || (carriers?.some((carrier) => carrier.type === "sdt" && isRemovalLocked(carrier.properties.lock)) ?? false);
var tableHasRemovalLockedCarrier = (table) => hasRemovalLockedCarrier(undefined, table.carrierStack) || table.rows.some((row) => hasRemovalLockedCarrier(row.contentControls, row.carrierStack) || row.cells.some((cell) => hasRemovalLockedCarrier(cell.contentControls, cell.carrierStack)));
var addCount = (map, key) => {
  map.set(key, (map.get(key) ?? 0) + 1);
};
var takeCount = (map, key) => {
  const count = map.get(key) ?? 0;
  if (count <= 0)
    return false;
  if (count === 1)
    map.delete(key);
  else
    map.set(key, count - 1);
  return true;
};
var idSdtKey = (kind, id) => `${kind}:id:${String(id)}`;
var anonymousSdtKey = (kind, node) => `${kind}:anon:${JSON.stringify(node)}`;
var collectLockedInventoryInInline = (nodes, inventory) => {
  for (const node of nodes) {
    if (node.type === "inlineSdt") {
      if (isRemovalLocked(node.properties.lock)) {
        if (node.properties.id !== undefined) {
          inventory.byId.add(idSdtKey("inline", node.properties.id));
        } else {
          addCount(inventory.anonymousCounts, anonymousSdtKey("inline", node));
        }
      }
      collectLockedInventoryInInline(node.content, inventory);
    } else if (node.type === "hyperlink") {
      collectLockedInventoryInInline(node.children, inventory);
    } else if (node.type === "inlineWrapper" || node.type === "insertion" || node.type === "deletion" || node.type === "moveFrom" || node.type === "moveTo") {
      collectLockedInventoryInInline(node.content, inventory);
    }
  }
};
var collectLockedInventoryInBlocks = (blocks, inventory) => {
  for (const block of blocks) {
    if (block.type === "blockSdt") {
      if (isRemovalLocked(block.properties.lock)) {
        if (block.properties.id !== undefined) {
          inventory.byId.add(idSdtKey("block", block.properties.id));
        } else {
          addCount(inventory.anonymousCounts, anonymousSdtKey("block", block));
        }
      }
      collectLockedInventoryInBlocks(block.content, inventory);
    } else if (block.type === "blockCustomXml") {
      collectLockedInventoryInBlocks(block.content, inventory);
    } else if (block.type === "paragraph") {
      collectLockedInventoryInInline(block.content, inventory);
    } else if (block.type === "table") {
      if (tableHasRemovalLockedCarrier(block)) {
        addCount(inventory.tableSignatures, JSON.stringify(block));
      }
      for (const row of block.rows) {
        for (const cell of row.cells) {
          collectLockedInventoryInBlocks(cell.content, inventory);
        }
      }
    }
  }
};
var hasMissingLockedDescendantInInline = (nodes, replacementInventory) => {
  for (const node of nodes) {
    if (node.type === "inlineSdt") {
      if (isRemovalLocked(node.properties.lock)) {
        const present = node.properties.id !== undefined ? replacementInventory.byId.has(idSdtKey("inline", node.properties.id)) : (replacementInventory.anonymousCounts.get(anonymousSdtKey("inline", node)) ?? 0) > 0;
        if (!present)
          return true;
      }
      if (hasMissingLockedDescendantInInline(node.content, replacementInventory)) {
        return true;
      }
    } else if (node.type === "hyperlink") {
      if (hasMissingLockedDescendantInInline(node.children, replacementInventory)) {
        return true;
      }
    } else if (node.type === "inlineWrapper" || node.type === "insertion" || node.type === "deletion" || node.type === "moveFrom" || node.type === "moveTo") {
      if (hasMissingLockedDescendantInInline(node.content, replacementInventory)) {
        return true;
      }
    }
  }
  return false;
};
var hasMissingLockedDescendantInBlocks = (blocks, replacementInventory) => {
  for (const block of blocks) {
    if (block.type === "blockSdt") {
      if (isRemovalLocked(block.properties.lock)) {
        const present = block.properties.id !== undefined ? replacementInventory.byId.has(idSdtKey("block", block.properties.id)) : (replacementInventory.anonymousCounts.get(anonymousSdtKey("block", block)) ?? 0) > 0;
        if (!present)
          return true;
      }
      if (hasMissingLockedDescendantInBlocks(block.content, replacementInventory)) {
        return true;
      }
    } else if (block.type === "blockCustomXml") {
      if (hasMissingLockedDescendantInBlocks(block.content, replacementInventory)) {
        return true;
      }
    } else if (block.type === "paragraph") {
      if (hasMissingLockedDescendantInInline(block.content, replacementInventory)) {
        return true;
      }
    } else if (block.type === "table") {
      if (tableHasRemovalLockedCarrier(block) && (replacementInventory.tableSignatures.get(JSON.stringify(block)) ?? 0) === 0) {
        return true;
      }
      for (const row of block.rows) {
        for (const cell of row.cells) {
          if (hasMissingLockedDescendantInBlocks(cell.content, replacementInventory)) {
            return true;
          }
        }
      }
    }
  }
  return false;
};
var createRangeIdSets = () => ({
  bookmarkStarts: new Set,
  bookmarkEnds: new Set,
  commentStarts: new Set,
  commentEnds: new Set,
  commentReferences: new Set
});
var collectAllMarkersInInline = (nodes, ids) => {
  for (const node of nodes) {
    switch (node.type) {
      case "bookmarkStart":
        ids.bookmarkStarts.add(node.id);
        break;
      case "bookmarkEnd":
        ids.bookmarkEnds.add(node.id);
        break;
      case "commentRangeStart":
        ids.commentStarts.add(node.id);
        break;
      case "commentRangeEnd":
        ids.commentEnds.add(node.id);
        break;
      case "commentReference":
        ids.commentReferences.add(node.id);
        break;
      case "hyperlink":
        collectAllMarkersInInline(node.children, ids);
        break;
      case "inlineSdt":
      case "inlineWrapper":
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        collectAllMarkersInInline(node.content, ids);
        break;
      default:
        break;
    }
  }
};
var collectAllMarkersInBlocks = (blocks, ids) => {
  for (const block of blocks) {
    switch (block.type) {
      case "bookmarkStart":
        ids.bookmarkStarts.add(block.id);
        break;
      case "bookmarkEnd":
        ids.bookmarkEnds.add(block.id);
        break;
      case "commentRangeStart":
        ids.commentStarts.add(block.id);
        break;
      case "commentRangeEnd":
        ids.commentEnds.add(block.id);
        break;
      case "paragraph":
        collectAllMarkersInInline(block.content, ids);
        break;
      case "table":
        for (const entry of block.bookmarks ?? []) {
          if (entry.marker.type === "bookmarkStart") {
            ids.bookmarkStarts.add(entry.marker.id);
          } else {
            ids.bookmarkEnds.add(entry.marker.id);
          }
        }
        for (const row of block.rows) {
          for (const entry of row.bookmarks ?? []) {
            if (entry.marker.type === "bookmarkStart") {
              ids.bookmarkStarts.add(entry.marker.id);
            } else {
              ids.bookmarkEnds.add(entry.marker.id);
            }
          }
          for (const cell of row.cells) {
            collectAllMarkersInBlocks(cell.content, ids);
          }
        }
        break;
      case "blockSdt":
      case "blockCustomXml":
        collectAllMarkersInBlocks(block.content, ids);
        break;
      default:
        break;
    }
  }
};
var collectRemovedRangeIdsFromInline = (nodes, ids, force) => {
  for (const node of nodes) {
    if (node.type === "inlineSdt" && !force && isRemovalLocked(node.properties.lock)) {
      continue;
    }
    switch (node.type) {
      case "bookmarkStart":
        ids.bookmarkStarts.add(node.id);
        break;
      case "bookmarkEnd":
        ids.bookmarkEnds.add(node.id);
        break;
      case "commentRangeStart":
        ids.commentStarts.add(node.id);
        break;
      case "commentRangeEnd":
        ids.commentEnds.add(node.id);
        break;
      case "hyperlink":
        collectRemovedRangeIdsFromInline(node.children, ids, force);
        break;
      case "inlineSdt":
      case "inlineWrapper":
      case "insertion":
      case "deletion":
      case "moveFrom":
      case "moveTo":
        collectRemovedRangeIdsFromInline(node.content, ids, force);
        break;
      default:
        break;
    }
  }
};
var collectRemovedRangeIdsFromBlocks = (blocks, ids, force) => {
  for (const block of blocks) {
    if (block.type === "blockSdt" && !force && isRemovalLocked(block.properties.lock)) {
      continue;
    }
    if (block.type === "table" && !force && tableHasRemovalLockedCarrier(block)) {
      continue;
    }
    switch (block.type) {
      case "bookmarkStart":
        ids.bookmarkStarts.add(block.id);
        break;
      case "bookmarkEnd":
        ids.bookmarkEnds.add(block.id);
        break;
      case "commentRangeStart":
        ids.commentStarts.add(block.id);
        break;
      case "commentRangeEnd":
        ids.commentEnds.add(block.id);
        break;
      case "paragraph":
        collectRemovedRangeIdsFromInline(block.content, ids, force);
        break;
      case "table":
        for (const entry of block.bookmarks ?? []) {
          if (entry.marker.type === "bookmarkStart") {
            ids.bookmarkStarts.add(entry.marker.id);
          } else {
            ids.bookmarkEnds.add(entry.marker.id);
          }
        }
        for (const row of block.rows) {
          for (const entry of row.bookmarks ?? []) {
            if (entry.marker.type === "bookmarkStart") {
              ids.bookmarkStarts.add(entry.marker.id);
            } else {
              ids.bookmarkEnds.add(entry.marker.id);
            }
          }
          for (const cell of row.cells) {
            collectRemovedRangeIdsFromBlocks(cell.content, ids, force);
          }
        }
        break;
      case "blockSdt":
      case "blockCustomXml":
        collectRemovedRangeIdsFromBlocks(block.content, ids, force);
        break;
      default:
        break;
    }
  }
};
var isCrossingBookmark = (id, removedIds) => removedIds.bookmarkStarts.has(id) !== removedIds.bookmarkEnds.has(id);
var isCrossingComment = (id, removedIds) => removedIds.commentStarts.has(id) !== removedIds.commentEnds.has(id);
var isTrackedRevisionChild = (node) => node.type === "inlineSdt" || node.type === "bookmarkStart" || node.type === "bookmarkEnd" || node.type === "commentRangeStart" || node.type === "commentRangeEnd" || node.type === "commentReference" || node.type === "insertion" || node.type === "deletion" || node.type === "moveFrom" || node.type === "moveTo";
function preserveLockedAndCrossingContent(existing, replacement, force, fromEmptyString) {
  const replacementInventory = {
    byId: new Set,
    anonymousCounts: new Map,
    tableSignatures: new Map
  };
  if (!force) {
    collectLockedInventoryInBlocks(replacement, replacementInventory);
  }
  const replacementMarkers = createRangeIdSets();
  collectAllMarkersInBlocks(replacement, replacementMarkers);
  const removedIds = createRangeIdSets();
  collectRemovedRangeIdsFromBlocks(existing, removedIds, force);
  const shouldKeepMarker = (node) => {
    switch (node.type) {
      case "bookmarkStart":
        return isCrossingBookmark(node.id, removedIds) && !replacementMarkers.bookmarkStarts.has(node.id);
      case "bookmarkEnd":
        return isCrossingBookmark(node.id, removedIds) && !replacementMarkers.bookmarkEnds.has(node.id);
      case "commentRangeStart":
        return isCrossingComment(node.id, removedIds) && !replacementMarkers.commentStarts.has(node.id);
      case "commentRangeEnd":
        return isCrossingComment(node.id, removedIds) && !replacementMarkers.commentEnds.has(node.id);
      case "commentReference":
        return isCrossingComment(node.id, removedIds) && !replacementMarkers.commentReferences.has(node.id);
      default:
        return false;
    }
  };
  const retainInline = (nodes) => {
    const kept = [];
    for (const node of nodes) {
      if (node.type === "inlineSdt" && !force && isRemovalLocked(node.properties.lock)) {
        const matchedInReplacement = node.properties.id !== undefined ? replacementInventory.byId.has(idSdtKey("inline", node.properties.id)) : takeCount(replacementInventory.anonymousCounts, anonymousSdtKey("inline", node));
        if (!matchedInReplacement) {
          kept.push(structuredClone(node));
        } else if (hasMissingLockedDescendantInInline(node.content, replacementInventory)) {
          kept.push(...retainInline(node.content));
        }
        continue;
      }
      if ((node.type === "bookmarkStart" || node.type === "bookmarkEnd" || node.type === "commentRangeStart" || node.type === "commentRangeEnd" || node.type === "commentReference") && shouldKeepMarker(node)) {
        kept.push(structuredClone(node));
        continue;
      }
      if (node.type === "insertion" || node.type === "deletion" || node.type === "moveFrom" || node.type === "moveTo") {
        const inner = retainInline(node.content).filter(isTrackedRevisionChild);
        if (inner.length > 0) {
          kept.push({
            ...node,
            info: structuredClone(node.info),
            content: inner
          });
        }
        continue;
      }
      if (node.type === "hyperlink") {
        kept.push(...retainInline(node.children));
      } else if (node.type === "inlineSdt" || node.type === "inlineWrapper") {
        kept.push(...retainInline(node.content));
      }
    }
    return kept;
  };
  const survivors = [];
  const pushPositionedBookmarks = (markers, index) => {
    for (const entry of markers ?? []) {
      if (entry.index === index && shouldKeepMarker(entry.marker)) {
        survivors.push({ kind: "block", block: cloneBlock(entry.marker) });
      }
    }
  };
  const collectSurvivors = (blocks) => {
    for (const block of blocks) {
      if (block.type === "blockSdt" && !force && isRemovalLocked(block.properties.lock)) {
        const matchedInReplacement = block.properties.id !== undefined ? replacementInventory.byId.has(idSdtKey("block", block.properties.id)) : takeCount(replacementInventory.anonymousCounts, anonymousSdtKey("block", block));
        if (!matchedInReplacement) {
          survivors.push({ kind: "block", block: cloneBlock(block) });
        } else if (hasMissingLockedDescendantInBlocks(block.content, replacementInventory)) {
          collectSurvivors(block.content);
        }
        continue;
      }
      if ((block.type === "bookmarkStart" || block.type === "bookmarkEnd" || block.type === "commentRangeStart" || block.type === "commentRangeEnd") && shouldKeepMarker(block)) {
        survivors.push({ kind: "block", block: cloneBlock(block) });
        continue;
      }
      if (block.type === "paragraph") {
        const items = retainInline(block.content);
        if (items.length > 0) {
          survivors.push({ kind: "inline", items });
        }
      } else if (block.type === "table") {
        if (!force && tableHasRemovalLockedCarrier(block)) {
          if (!takeCount(replacementInventory.tableSignatures, JSON.stringify(block))) {
            survivors.push({ kind: "block", block: cloneBlock(block) });
          }
          continue;
        }
        for (let rowIndex = 0;rowIndex < block.rows.length; rowIndex += 1) {
          pushPositionedBookmarks(block.bookmarks, rowIndex);
          const row = block.rows[rowIndex];
          if (!row)
            continue;
          for (let cellIndex = 0;cellIndex < row.cells.length; cellIndex += 1) {
            pushPositionedBookmarks(row.bookmarks, cellIndex);
            const cell = row.cells[cellIndex];
            if (cell)
              collectSurvivors(cell.content);
          }
          pushPositionedBookmarks(row.bookmarks, row.cells.length);
        }
        pushPositionedBookmarks(block.bookmarks, block.rows.length);
      } else if (block.type === "blockSdt" || block.type === "blockCustomXml") {
        collectSurvivors(block.content);
      }
    }
  };
  collectSurvivors(existing);
  if (survivors.length === 0) {
    return replacement;
  }
  const survivorToBlock = (survivor) => survivor.kind === "block" ? survivor.block : { type: "paragraph", content: survivor.items };
  if (fromEmptyString) {
    return survivors.map(survivorToBlock);
  }
  const survivorOpensRangeEndingInReplacement = (survivor) => {
    if (survivor.kind === "block") {
      return survivor.block.type === "bookmarkStart" && replacementMarkers.bookmarkEnds.has(survivor.block.id) || survivor.block.type === "commentRangeStart" && replacementMarkers.commentEnds.has(survivor.block.id);
    }
    return survivor.items.some((item) => item.type === "bookmarkStart" && replacementMarkers.bookmarkEnds.has(item.id) || item.type === "commentRangeStart" && replacementMarkers.commentEnds.has(item.id));
  };
  const beforeReplacement = [];
  const afterSurvivors = [];
  for (const survivor of survivors) {
    if (survivorOpensRangeEndingInReplacement(survivor)) {
      beforeReplacement.push(survivorToBlock(survivor));
    } else {
      afterSurvivors.push(survivor);
    }
  }
  const out = [...beforeReplacement, ...replacement];
  const [firstAfter, ...restAfter] = afterSurvivors;
  const lastBlock = out.at(-1);
  if (firstAfter?.kind === "inline" && lastBlock?.type === "paragraph") {
    out[out.length - 1] = cloneParagraphWithPropertySource(lastBlock, {
      content: [...lastBlock.content, ...firstAfter.items]
    });
    for (const survivor of restAfter) {
      out.push(survivorToBlock(survivor));
    }
  } else {
    for (const survivor of afterSurvivors) {
      out.push(survivorToBlock(survivor));
    }
  }
  return out;
}
function setContentControlContent(doc, filter, input, options = {}) {
  const match = (control) => {
    if (!controlMatchesFilter(control, filter)) {
      return;
    }
    ensureContentNotLocked(control, options.force);
    const removal = ensureContentNotBound(control, options.force);
    const blocks = preserveLockedAndCrossingContent(control.content, typeof input === "string" ? [makeParagraphFromText(input)] : input.map(cloneBlock), options.force, typeof input === "string" && input.length === 0);
    const properties = { ...control.properties };
    properties.showingPlaceholder = false;
    applyBindingRemoval(properties, removal);
    return {
      ...control,
      properties,
      content: blocks
    };
  };
  const nextContent = transformBlocks(doc.package.document.content, match);
  const notes = applyMatchToNotes(doc, match);
  return withUpdatedBodyAndNotes(doc, nextContent, notes);
}
function setContentControlValue(doc, filter, input, options = {}) {
  const match = (control) => {
    if (!controlMatchesFilter(control, filter)) {
      return;
    }
    ensureContentNotLocked(control, options.force);
    const removal = ensureContentNotBound(control, options.force);
    const nextProperties = (set) => {
      const properties = { ...control.properties, ...set };
      properties.showingPlaceholder = false;
      applyBindingRemoval(properties, removal);
      return properties;
    };
    const sdtType = control.properties.sdtType;
    if (input.kind === "dropdown") {
      if (sdtType !== "dropdown" && sdtType !== "comboBox") {
        throw new ContentControlTypeError({
          message: `Cannot set dropdown value on a ${sdtType} control.`,
          sdtType,
          reason: "kind=dropdown requires sdtType=dropdown|comboBox",
          ...control.properties.tag !== undefined ? { tag: control.properties.tag } : {},
          ...control.properties.alias !== undefined ? { alias: control.properties.alias } : {}
        });
      }
      const items = control.properties.listItems ?? [];
      const item = items.find((i) => i.value === input.value);
      if (!item && !options.force) {
        throw new ContentControlTypeError({
          message: `Value "${input.value}" not in the control's list items.`,
          sdtType,
          reason: "value not in listItems",
          ...control.properties.tag !== undefined ? { tag: control.properties.tag } : {},
          ...control.properties.alias !== undefined ? { alias: control.properties.alias } : {}
        });
      }
      const display = item?.displayText ?? input.value;
      return {
        ...control,
        properties: nextProperties({
          dropdownLastValue: sanitizeXmlCharacters(input.value)
        }),
        content: [makeParagraphFromText(display)]
      };
    }
    if (input.kind === "checkbox") {
      if (sdtType !== "checkbox") {
        throw new ContentControlTypeError({
          message: `Cannot toggle checkbox on a ${sdtType} control.`,
          sdtType,
          reason: "kind=checkbox requires sdtType=checkbox",
          ...control.properties.tag !== undefined ? { tag: control.properties.tag } : {},
          ...control.properties.alias !== undefined ? { alias: control.properties.alias } : {}
        });
      }
      return {
        ...control,
        properties: nextProperties({ checked: input.checked }),
        content: [makeCheckboxParagraph(control, input.checked)]
      };
    }
    if (sdtType !== "date") {
      throw new ContentControlTypeError({
        message: `Cannot set date on a ${sdtType} control.`,
        sdtType,
        reason: "kind=date requires sdtType=date",
        ...control.properties.tag !== undefined ? { tag: control.properties.tag } : {},
        ...control.properties.alias !== undefined ? { alias: control.properties.alias } : {}
      });
    }
    const display = formatSdtDateBody(input.date, control.properties.dateFormat);
    return {
      ...control,
      properties: nextProperties({ dateValueISO: input.date }),
      content: [makeParagraphFromText(display)]
    };
  };
  const nextContent = transformBlocks(doc.package.document.content, match);
  const notes = applyMatchToNotes(doc, match);
  return withUpdatedBodyAndNotes(doc, nextContent, notes);
}
function removeContentControl(doc, filter, options = {}) {
  const match = (control) => {
    if (!controlMatchesFilter(control, filter)) {
      return;
    }
    ensureSdtNotLocked(control, options.force);
    if (options.keepContent) {
      if (isRepeatingSection(control) && !options.force) {
        throw new ContentControlTypeError({
          message: "Refusing to unwrap a w15:repeatingSection — would orphan its w15 row items.",
          sdtType: control.properties.sdtType,
          reason: "repeatingSection unwrap orphans items",
          ...control.properties.tag !== undefined ? { tag: control.properties.tag } : {},
          ...control.properties.alias !== undefined ? { alias: control.properties.alias } : {}
        });
      }
      return control.content;
    }
    return null;
  };
  const nextContent = transformBlocks(doc.package.document.content, match);
  if (nextContent.length === 0) {
    nextContent.push(makeParagraphFromText(""));
  }
  const notes = applyMatchToNotes(doc, match);
  return withUpdatedBodyAndNotes(doc, nextContent, notes);
}
export {
  isContentLocked,
  removeContentControl,
  setContentControlContent,
  setContentControlValue
};
