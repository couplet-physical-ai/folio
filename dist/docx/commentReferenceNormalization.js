// src/docx/commentReferenceNormalization.ts
import { panic } from "better-result";
import {
  PARSE_WARNING_CODES
} from "@stll/docx-core/model";
import { preservedCommentRangeMarkersAt } from "@stll/docx-core/ops";
import { sliceText } from "../utils/sliceText.js";
import { completeCommentReferences } from "./commentReferenceCompletion.js";
import { rebuildBodySections } from "./documentParser.js";
import { InlineContentRemovals } from "./inlineContentRemovals.js";
import {
  visitInlineContentSlots,
  visitSlotTextBoxes
} from "./paragraphTraversal.js";
import { getRunText } from "./runParser.js";
var DANGLING_COMMENT_REFERENCE_WARNING = PARSE_WARNING_CODES.danglingCommentReference;
var UNBALANCED_COMMENT_RANGE_WARNING = PARSE_WARNING_CODES.unbalancedCommentRange;
var UNPAIRED_COMMENT_RANGE_BOUNDARY_WARNING = PARSE_WARNING_CODES.unpairedCommentRangeBoundary;
var DUPLICATE_COMMENT_REFERENCE_WARNING = PARSE_WARNING_CODES.duplicateCommentReference;
var DROPPED_COMMENT_RANGE_WARNING = PARSE_WARNING_CODES.droppedCommentRange;
var MISSING_COMMENT_REFERENCE_WARNING = PARSE_WARNING_CODES.missingCommentReference;
var COMMENT_RANGE_MARKER_SITES = {
  inline: "inline",
  block: "block",
  positioned: "positioned"
};
var normalizeCommentReferences = ({
  documentBody,
  comments,
  headers,
  footers,
  footnotes,
  endnotes
}) => {
  const validCommentIds = new Set(comments.map((comment) => comment.id));
  const rangeMarkers = [];
  const references = [];
  const referencedIds = new Set;
  const removals = new InlineContentRemovals;
  let removedDanglingReferences = 0;
  let order = 0;
  let story = { paragraphCount: 0, tape: [] };
  const inOwnStory = (normalize) => {
    const outer = story;
    story = { paragraphCount: 0, tape: [] };
    normalize();
    story = outer;
  };
  const normalizeParagraph = (paragraph) => {
    const paragraphOrdinal = story.paragraphCount++;
    visitInlineContentSlots(paragraph, (slot) => {
      const { content, index, item } = slot;
      visitSlotTextBoxes(slot, (blocks) => {
        inOwnStory(() => normalizeBlocks(blocks));
      });
      if (item.type === "run") {
        const text = getRunText(item);
        if (text !== "")
          story.tape.push({ order, paragraphOrdinal, text });
        return;
      }
      if (isCommentMarker(item) && !validCommentIds.has(item.id)) {
        removals.mark({ content, index });
        removedDanglingReferences += 1;
        return;
      }
      if (item.type === "commentReference") {
        referencedIds.add(item.id);
        references.push({ content, index, id: item.id, order: order++ });
      }
      if (isCommentRangeMarker(item)) {
        rangeMarkers.push({
          site: { type: COMMENT_RANGE_MARKER_SITES.inline, content, index },
          story,
          id: item.id,
          type: item.type,
          order: order++
        });
      }
    });
  };
  const collectPositionedMarkers = ({
    owner,
    gap,
    nearest
  }) => {
    for (const child of owner.preserved?.children ?? []) {
      for (const { id, type } of preservedCommentRangeMarkersAt([child], gap)) {
        if (validCommentIds.has(id))
          rangeMarkers.push({
            site: {
              type: COMMENT_RANGE_MARKER_SITES.positioned,
              owner,
              child,
              nearest
            },
            story,
            id,
            type,
            order: order++
          });
      }
    }
  };
  const normalizeTable = (table) => {
    const cells = table.rows.flatMap((row) => row.cells);
    let points;
    const nearestAfter = (following) => () => (points ??= nearestPoints(cells))(following);
    let passed = 0;
    for (const [rowIndex, row] of table.rows.entries()) {
      collectPositionedMarkers({
        owner: table,
        gap: { at: rowIndex, childCount: table.rows.length },
        nearest: nearestAfter(passed)
      });
      for (const [cellIndex, cell] of row.cells.entries()) {
        collectPositionedMarkers({
          owner: row,
          gap: { at: cellIndex, childCount: row.cells.length },
          nearest: nearestAfter(passed)
        });
        normalizeBlocks(cell.content);
        passed += 1;
      }
      collectPositionedMarkers({
        owner: row,
        gap: { at: row.cells.length, childCount: row.cells.length },
        nearest: nearestAfter(passed)
      });
    }
    collectPositionedMarkers({
      owner: table,
      gap: { at: table.rows.length, childCount: table.rows.length },
      nearest: nearestAfter(passed)
    });
  };
  const normalizeBlock = (blocks, index) => {
    const block = blocks[index];
    switch (block.type) {
      case "commentRangeStart":
      case "commentRangeEnd":
        if (validCommentIds.has(block.id)) {
          rangeMarkers.push({
            site: { type: COMMENT_RANGE_MARKER_SITES.block, blocks, index },
            story,
            id: block.id,
            type: block.type,
            order: order++
          });
        }
        return;
      case "paragraph":
        normalizeParagraph(block);
        return;
      case "table":
        normalizeTable(block);
        return;
      case "blockSdt":
      case "blockCustomXml":
        normalizeBlocks(block.content);
        return;
      case "preservedBlock":
      case "bookmarkStart":
      case "bookmarkEnd":
      case "moveFromRangeStart":
      case "moveFromRangeEnd":
      case "moveToRangeStart":
      case "moveToRangeEnd":
        return;
      default: {
        const unhandled = block;
        return unhandled;
      }
    }
  };
  const normalizeBlocks = (blocks) => {
    for (const index of blocks.keys()) {
      normalizeBlock(blocks, index);
    }
    for (const [index, block] of blocks.entries()) {
      if ((block.type === "commentRangeStart" || block.type === "commentRangeEnd") && !validCommentIds.has(block.id)) {
        blocks[index] = unreadBlockMarker(block);
      }
    }
  };
  for (const { content } of [
    documentBody,
    ...headers?.values() ?? [],
    ...footers?.values() ?? [],
    ...footnotes ?? [],
    ...endnotes ?? []
  ]) {
    inOwnStory(() => normalizeBlocks(content));
  }
  for (const comment of comments) {
    inOwnStory(() => {
      for (const paragraph of comment.content) {
        normalizeParagraph(paragraph);
      }
    });
  }
  const repaired = repairUnpairedCommentRanges(rangeMarkers, referencedIds);
  for (const slot of repaired.removed)
    removals.mark(slot);
  const duplicates = duplicateReferences(references, repaired.kept);
  for (const slot of duplicates)
    removals.mark(slot);
  removals.apply();
  removeBlocks(repaired.removedBlocks, documentBody);
  for (const { id, placement } of repaired.placed) {
    const reference = { type: "commentReference", id };
    if (placement.at === "start")
      placement.paragraph.content.unshift(reference);
    else
      placement.paragraph.content.push(reference);
  }
  const completedReferences = completeCommentReferences(documentBody.content, ...[...headers?.values() ?? []].map(({ content }) => content), ...[...footers?.values() ?? []].map(({ content }) => content), ...(footnotes ?? []).map(({ content }) => content), ...(endnotes ?? []).map(({ content }) => content));
  return {
    removedDanglingReferences,
    reanchoredUnbalancedRanges: repaired.reanchored,
    droppedUnpairedBoundaries: repaired.droppedBoundaries,
    droppedDuplicateReferences: duplicates.length,
    droppedRanges: repaired.droppedRanges.map(({ id, start, end }) => ({
      id,
      text: textBetween(start, end)
    })),
    completedReferences
  };
};
var nearestPoints = (cells) => {
  const firstFrom = [];
  firstFrom[cells.length] = undefined;
  for (let index = cells.length - 1;index >= 0; index -= 1)
    firstFrom[index] = edgeParagraph(cells[index]?.content ?? [], "first") ?? firstFrom[index + 1];
  const lastBefore = [undefined];
  for (const [index, cell] of cells.entries())
    lastBefore[index + 1] = edgeParagraph(cell.content, "last") ?? lastBefore[index];
  return (following) => {
    const first = firstFrom[following];
    if (first !== undefined)
      return { paragraph: first, at: "start" };
    const last = lastBefore[following];
    return last === undefined ? undefined : { paragraph: last, at: "end" };
  };
};
var edgeParagraph = (blocks, edge) => {
  const ordered = edge === "first" ? blocks : blocks.toReversed();
  for (const block of ordered) {
    const found = paragraphAtEdge(block, edge);
    if (found !== undefined)
      return found;
  }
  return;
};
var paragraphAtEdge = (block, edge) => {
  switch (block.type) {
    case "paragraph":
      return block;
    case "table": {
      const cells = block.rows.flatMap((row) => row.cells);
      const ordered = edge === "first" ? cells : cells.toReversed();
      for (const cell of ordered) {
        const found = edgeParagraph(cell.content, edge);
        if (found !== undefined)
          return found;
      }
      return;
    }
    case "blockSdt":
    case "blockCustomXml":
      return edgeParagraph(block.content, edge);
    case "preservedBlock":
    case "commentRangeStart":
    case "commentRangeEnd":
    case "bookmarkStart":
    case "bookmarkEnd":
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return;
    default: {
      const unhandled = block;
      return unhandled;
    }
  }
};
var DROPPED_RANGE_TEXT_LIMIT = 200;
var textBetween = (start, end) => {
  const { tape } = start.story;
  let low = 0;
  let high = tape.length;
  while (low < high) {
    const middle = low + high >>> 1;
    if ((tape[middle]?.order ?? Number.POSITIVE_INFINITY) > start.order)
      high = middle;
    else
      low = middle + 1;
  }
  let text = "";
  let previousParagraph;
  for (let index = low;index < tape.length; index += 1) {
    const piece = tape[index];
    if (piece === undefined || piece.order > end.order)
      break;
    const breaks = piece.paragraphOrdinal - (previousParagraph ?? piece.paragraphOrdinal);
    const remaining = DROPPED_RANGE_TEXT_LIMIT - text.length;
    text += `
`.repeat(Math.min(breaks, remaining));
    text += piece.text;
    if (text.length >= DROPPED_RANGE_TEXT_LIMIT)
      break;
    previousParagraph = piece.paragraphOrdinal;
  }
  return sliceText({ text, units: "codeUnits", end: DROPPED_RANGE_TEXT_LIMIT });
};
var removeBlocks = (removals, documentBody) => {
  const byBlocks = new Map;
  for (const { blocks, index } of removals) {
    const indexes = byBlocks.get(blocks);
    if (indexes === undefined)
      byBlocks.set(blocks, new Set([index]));
    else
      indexes.add(index);
  }
  for (const [blocks, indexes] of byBlocks) {
    const kept = blocks.filter((_, index) => !indexes.has(index));
    blocks.length = 0;
    for (const block of kept)
      blocks.push(block);
  }
  if (byBlocks.has(documentBody.content))
    rebuildBodySections(documentBody);
};
var duplicateReferences = (references, kept) => {
  const byId = new Map;
  for (const reference of references) {
    const own = byId.get(reference.id);
    if (own === undefined)
      byId.set(reference.id, [reference]);
    else
      own.push(reference);
  }
  const ends = new Map;
  for (const marker of kept) {
    if (marker.type !== "commentRangeEnd")
      continue;
    const own = ends.get(marker.id);
    if (own === undefined)
      ends.set(marker.id, [marker.order]);
    else
      own.push(marker.order);
  }
  const dropped = [];
  for (const [id, own] of byId) {
    if (own.length < 2)
      continue;
    const [end, ...more] = ends.get(id) ?? [];
    const keeper = (end !== undefined && more.length === 0 ? own.find(({ order: at }) => at > end) : undefined) ?? own.at(0);
    for (const reference of own)
      if (reference !== keeper)
        dropped.push(reference);
  }
  return dropped;
};
var unreadBlockMarker = (block) => ({
  type: "preservedBlock",
  xml: `<w:${block.type} w:id="${String(block.id)}"${block.displacedByCustomXml === undefined ? "" : ` w:displacedByCustomXml="${block.displacedByCustomXml}"`}/>`
});
var repairUnpairedCommentRanges = (rangeMarkers, referencedIds) => {
  const byId = new Map;
  for (const marker of rangeMarkers) {
    const markers = byId.get(marker.id);
    if (markers) {
      markers.push(marker);
      continue;
    }
    byId.set(marker.id, [marker]);
  }
  const result = {
    reanchored: 0,
    placed: [],
    droppedRanges: [],
    droppedBoundaries: 0,
    removed: [],
    removedBlocks: [],
    kept: []
  };
  for (const [id, markers] of byId) {
    const { ranges, lone } = pairedRanges(markers);
    const [range, ...later] = ranges;
    for (const [start, end] of later) {
      result.droppedRanges.push({ id, start, end });
      removeMarker(start.site, result);
      removeMarker(end.site, result);
    }
    let point;
    if (!referencedIds.has(id)) {
      point = pointFor({ id, range, lone, result });
      if (point === undefined) {
        result.kept.push(...range ?? [], ...lone);
        continue;
      }
    }
    result.kept.push(...range ?? []);
    for (const marker of lone) {
      if (marker === point)
        continue;
      removeMarker(marker.site, result);
      result.droppedBoundaries += 1;
    }
  }
  return result;
};
var pointFor = ({
  id,
  range,
  lone,
  result
}) => {
  const inline = lone.find(({ site }) => site.type === COMMENT_RANGE_MARKER_SITES.inline);
  if (inline?.site.type === COMMENT_RANGE_MARKER_SITES.inline) {
    inline.site.content[inline.site.index] = { type: "commentReference", id };
    result.reanchored += 1;
    return inline;
  }
  if (range !== undefined)
    return;
  for (const marker of lone) {
    if (marker.site.type !== COMMENT_RANGE_MARKER_SITES.positioned)
      continue;
    const placement = marker.site.nearest();
    if (placement === undefined)
      continue;
    removeMarker(marker.site, result);
    result.placed.push({ id, placement });
    result.reanchored += 1;
    return marker;
  }
  return;
};
var pairedRanges = (markers) => {
  const result = { ranges: [], lone: [] };
  const byStory = new Map;
  for (const marker of markers) {
    const own = byStory.get(marker.story);
    if (own === undefined)
      byStory.set(marker.story, [marker]);
    else
      own.push(marker);
  }
  for (const own of byStory.values())
    pairStoryRanges(own, result);
  result.ranges.sort(([first], [second]) => first.order - second.order);
  result.lone.sort((first, second) => first.order - second.order);
  return result;
};
var pairStoryRanges = (markers, { ranges, lone }) => {
  const closes = balancedCloses(markers);
  for (let index = 0;index < markers.length; index += 1) {
    const close = closes.get(index);
    if (close === undefined) {
      lone.push(markers[index]);
      continue;
    }
    const stretch = markers.slice(index, close + 1);
    const ends = stretch.filter(({ type }) => type === "commentRangeEnd");
    let ordinal = 0;
    for (const marker of stretch) {
      if (marker.type === "commentRangeEnd")
        continue;
      const end = ends[ordinal++];
      if (end === undefined)
        panic("A balanced stretch lacks an end.");
      ranges.push([marker, end]);
    }
    index = close;
  }
};
var balancedCloses = (markers) => {
  const closes = new Map;
  const open = [];
  for (const [index, { type }] of markers.entries()) {
    if (type === "commentRangeStart") {
      open.push(index);
      continue;
    }
    const start = open.pop();
    if (start !== undefined)
      closes.set(start, index);
  }
  return closes;
};
var removeMarker = (site, result) => {
  switch (site.type) {
    case COMMENT_RANGE_MARKER_SITES.inline:
      result.removed.push({ content: site.content, index: site.index });
      return;
    case COMMENT_RANGE_MARKER_SITES.block:
      result.removedBlocks.push({ blocks: site.blocks, index: site.index });
      return;
    case COMMENT_RANGE_MARKER_SITES.positioned: {
      const { owner, child } = site;
      const children = owner.preserved?.children ?? [];
      const at = children.indexOf(child);
      if (at < 0)
        return;
      children.splice(at, 1);
      if (children.length > 0 || owner.preserved === undefined)
        return;
      const { children: _empty, ...rest } = owner.preserved;
      if (Reflect.ownKeys(rest).length === 0)
        delete owner.preserved;
      else
        owner.preserved = rest;
      return;
    }
    default: {
      const unhandled = site;
      return unhandled;
    }
  }
};
var isCommentMarker = (content) => content.type === "commentRangeStart" || content.type === "commentRangeEnd" || content.type === "commentReference";
var isCommentRangeMarker = (content) => content.type === "commentRangeStart" || content.type === "commentRangeEnd";
export {
  DANGLING_COMMENT_REFERENCE_WARNING,
  DROPPED_COMMENT_RANGE_WARNING,
  DUPLICATE_COMMENT_REFERENCE_WARNING,
  MISSING_COMMENT_REFERENCE_WARNING,
  UNBALANCED_COMMENT_RANGE_WARNING,
  UNPAIRED_COMMENT_RANGE_BOUNDARY_WARNING,
  normalizeCommentReferences
};
