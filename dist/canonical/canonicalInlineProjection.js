// src/canonical/canonicalInlineProjection.ts
import {
  panic,
  Result,
  TaggedError
} from "better-result";
import { hasIllegalXmlCharacters } from "@stll/docx-core";
import {
  defaultInsertionGap,
  inlineLeafSpans,
  paragraphLogicalText
} from "@stll/docx-core/ops";
import { readNoteMarkerAttrs } from "../internal/noteMarkerAttrs.js";
import {
  expectFieldAttrs,
  readCommentMarkAttrs,
  readFootnoteRefMarkAttrs,
  readPreservedXmlAttrs
} from "../prosemirror/attrs/index.js";
import {
  bookmarkMarkerFromAttrs,
  readBookmarkBoundaryAttrs
} from "../prosemirror/bookmarkBoundaryAttrs.js";
import { readCommentRangeBoundaryAttrs } from "../prosemirror/commentRangeBoundaryAttrs.js";
import { HYPHEN_TEXT_CARRIERS } from "../prosemirror/conversion/hyphenTextCarriers.js";
import { COMMENT_RANGE_BOUNDARY_NODE_NAME } from "../prosemirror/extensions/nodes/CommentRangeBoundaryExtension.js";
import { RENDERED_PAGE_BREAK_NODE_NAME } from "../prosemirror/extensions/nodes/RenderedPageBreakExtension.js";
import { fieldCommentCoverage } from "../prosemirror/fieldRepresentation.js";
import { readMoveRangeBoundaryAttrs } from "../prosemirror/moveRangeBoundaryAttrs.js";
import { readRangeAnchorAttrs } from "../prosemirror/rangeAnchorAttrs.js";
import { PRESERVED_XML_LEVELS } from "../prosemirror/schema/nodes.js";
import { itemBefore } from "../utils/listItems.js";
import { CanonicalInlineGaps } from "./canonicalInlineGaps.js";
var CANONICAL_SOURCE_INLINE_POLICIES = {
  run: "container",
  hyperlink: "container",
  insertion: "container",
  deletion: "container",
  moveFrom: "container",
  moveTo: "container",
  inlineWrapper: "container",
  inlineSdt: "container",
  simpleField: "leaf",
  complexField: "leaf",
  mathEquation: "leaf",
  preservedInline: "leaf",
  bookmarkStart: "leaf",
  bookmarkEnd: "leaf",
  commentRangeStart: "leaf",
  commentRangeEnd: "leaf",
  commentReference: "leaf",
  moveFromRangeStart: "leaf",
  moveFromRangeEnd: "leaf",
  moveToRangeStart: "leaf",
  moveToRangeEnd: "leaf",
  text: "text",
  tab: "leaf",
  break: "leaf",
  symbol: "leaf",
  footnoteRef: "leaf",
  endnoteRef: "leaf",
  noteMarker: "leaf",
  fieldChar: "rawField",
  instrText: "rawField",
  softHyphen: "leaf",
  noBreakHyphen: "leaf",
  renderedPageBreak: "leaf",
  preservedXml: "leaf",
  drawing: "leaf",
  shape: "leaf"
};
var CANONICAL_NATIVE_INLINE_POLICIES = {
  text: "text",
  bookmarkBoundary: "markers",
  commentRangeBoundary: "markers",
  moveRangeBoundary: "markers",
  rangeAnchor: "markers",
  noteMarker: "noteMarker",
  preservedXml: "capture",
  field: "unit",
  structuredField: "unit",
  hardBreak: "unit",
  image: "unit",
  math: "unit",
  pageBreakRun: "unit",
  shape: "unit",
  symbol: "unit",
  tab: "unit",
  textBoxAnchor: "unit",
  commentReference: "unit",
  renderedPageBreak: "markers",
  sdt: "control"
};
var nativePolicies = new Map(Object.entries(CANONICAL_NATIVE_INLINE_POLICIES));
var InlineProjectionErrorBase = TaggedError("InlineProjectionError");

class InlineProjectionError extends InlineProjectionErrorBase {
}
var refuse = (message) => Result.err(new InlineProjectionError({ message }));
var canonicalInlineSourceIssue = (items, context = "paragraph") => {
  for (const item of items) {
    const policy = CANONICAL_SOURCE_INLINE_POLICIES[item.type];
    switch (policy) {
      case "rawField":
        if (context === "fieldPayload")
          break;
        return "Canonical editing cannot preserve unstructured field instructions; a structured field is required.";
      case "text":
        if (item.type === "text" && (hasIllegalXmlCharacters(item.text) || /[\t\r\n]/u.test(item.text)))
          return "Canonical text requires valid XML characters and explicit tab or break elements.";
        break;
      case "container": {
        const children = sourceContainerChildren(item);
        const issue = canonicalInlineSourceIssue(children, context);
        if (issue !== null)
          return issue;
        break;
      }
      case "leaf": {
        let children = [];
        if (item.type === "simpleField")
          children = item.content;
        if (item.type === "complexField")
          children = [...item.fieldCode, ...item.fieldResult];
        const issue = canonicalInlineSourceIssue(children, "fieldPayload");
        if (issue !== null)
          return issue;
        break;
      }
      default:
    }
  }
  return null;
};
var sourceContainerChildren = (item) => {
  switch (item.type) {
    case "hyperlink":
      return item.children;
    case "run":
    case "insertion":
    case "deletion":
    case "moveFrom":
    case "moveTo":
    case "inlineWrapper":
    case "inlineSdt":
      return item.content;
    default:
      return panic(`Source policy incorrectly classified ${item.type} as a container.`);
  }
};
var canonicalNativeCells = (paragraph) => {
  const cells = [];
  let issue;
  const visit = (node, from) => {
    if (issue !== undefined)
      return;
    const to = from + node.nodeSize;
    const policy = nativePolicies.get(node.type.name);
    switch (policy) {
      case "text": {
        const reference = node.marks.find(({ type }) => type.name === "footnoteRef");
        if (!reference) {
          cells.push({ type: "text", text: node.text ?? "", from, to, node });
          return;
        }
        const attrs = readFootnoteRefMarkAttrs(reference);
        if (!attrs.ok) {
          issue = "Canonical editing requires valid note-reference mark attributes.";
          return;
        }
        const label = String(attrs.value.id);
        const text = node.text ?? "";
        if (label.length === 0 || text.length % label.length !== 0 || text !== label.repeat(text.length / label.length)) {
          issue = "Canonical editing cannot map the rendered note-reference labels.";
          return;
        }
        for (let offset = 0;offset < text.length; offset += label.length) {
          cells.push({
            type: "markedUnit",
            sourceType: attrs.value.noteType === "endnote" ? "endnoteRef" : "footnoteRef",
            label,
            from: from + offset,
            to: from + offset + label.length,
            node
          });
        }
        return;
      }
      case "unit":
        cells.push({ type: "unit", from, to, node });
        return;
      case "markers": {
        if (node.type.name === "bookmarkBoundary") {
          const attrs = readBookmarkBoundaryAttrs(node);
          if (!attrs.ok) {
            issue = "Canonical editing requires valid bookmark boundary attributes.";
            return;
          }
          cells.push({
            type: "zeroWidth",
            sources: [bookmarkMarkerFromAttrs(attrs.value)],
            from,
            to,
            node
          });
        } else if (node.type.name === RENDERED_PAGE_BREAK_NODE_NAME) {
          cells.push({
            type: "zeroWidth",
            sources: [{ type: "renderedPageBreak" }],
            from,
            to,
            node
          });
        } else if (node.type.name === "moveRangeBoundary") {
          const attrs = readMoveRangeBoundaryAttrs(node);
          if (!attrs.ok) {
            issue = "Canonical editing requires valid move-range boundary attributes.";
            return;
          }
          cells.push({
            type: "zeroWidth",
            sources: [attrs.value],
            from,
            to,
            node
          });
        } else if (node.type.name === "commentRangeBoundary") {
          const attrs = readCommentRangeBoundaryAttrs(node);
          if (!attrs.ok) {
            issue = "Canonical editing requires valid comment range boundary attributes.";
            return;
          }
          cells.push({
            type: "zeroWidth",
            sources: [attrs.value.marker],
            from,
            to,
            node
          });
        } else {
          const attrs = readRangeAnchorAttrs(node);
          if (!attrs.ok) {
            issue = "Canonical editing requires a valid collapsed range anchor.";
            return;
          }
          cells.push({
            type: "zeroWidth",
            sources: attrs.value.markers,
            from,
            to,
            node
          });
        }
        return;
      }
      case "noteMarker": {
        const attrs = readNoteMarkerAttrs(node);
        if (!attrs.ok) {
          issue = "Canonical editing requires a valid automatic note marker.";
          return;
        }
        cells.push({
          type: "zeroWidth",
          sources: [{ type: "noteMarker", kind: attrs.value.kind }],
          from,
          to,
          node
        });
        return;
      }
      case "capture": {
        const attrs = readPreservedXmlAttrs(node);
        if (!attrs.ok) {
          issue = "Canonical editing requires valid preserved inline markup.";
          return;
        }
        if (attrs.value.level === PRESERVED_XML_LEVELS.inline && attrs.value.text === "")
          cells.push({
            type: "zeroWidth",
            sources: [
              { type: "preservedInline", xml: attrs.value.xml, text: "" }
            ],
            from,
            to,
            node
          });
        else
          cells.push({ type: "unit", from, to, node });
        return;
      }
      case "control":
        cells.push({
          type: "zeroWidth",
          sources: [],
          from,
          to: from + 1,
          node
        });
        node.forEach((child, offset) => visit(child, from + 1 + offset));
        cells.push({ type: "zeroWidth", sources: [], from: to - 1, to, node });
        return;
      case "refused":
        issue = `Canonical editing cannot preserve ${node.type.name} boundary positions.`;
        return;
      case undefined:
        issue = `Canonical editing has no position mapping for inline ${node.type.name}.`;
        return;
      default:
    }
  };
  paragraph.forEach((node, from) => visit(node, from));
  return issue === undefined ? Result.ok(cells) : refuse(issue);
};
var sameSourceMarker = (left, right) => {
  switch (left.type) {
    case "bookmarkStart":
    case "bookmarkEnd":
    case "commentRangeStart":
    case "commentRangeEnd":
    case "moveFromRangeStart":
    case "moveFromRangeEnd":
    case "moveToRangeStart":
    case "moveToRangeEnd":
      return right.type === left.type && left.id === right.id;
    case "noteMarker":
      return right.type === "noteMarker" && left.kind === right.kind;
    case "renderedPageBreak":
      return right.type === "renderedPageBreak";
    case "preservedInline":
      return right.type === "preservedInline" && left.xml === right.xml && left.text === right.text;
    default:
      return false;
  }
};
var INLINE_INPUT_DEPENDENCY = {
  source: "paragraph",
  paragraph: "paragraph",
  pairedBookmarkIds: "story",
  commentContext: "story"
};
var PARAGRAPH_INPUT_FIELDS = Object.keys(INLINE_INPUT_DEPENDENCY).filter((field) => INLINE_INPUT_DEPENDENCY[field] === "paragraph");
var fieldCoveredByChildren = (node) => node.type.name === "structuredField" && node.childCount > 0 && fieldCommentCoverage(expectFieldAttrs(node).fieldKind) === "children";
var commentMarkIds = (marks) => marks.filter(({ type }) => type.name === "comment").map((mark) => String(mark.attrs["commentId"])).sort().join(",");
var sameCommentMarks = (left, right) => commentMarkIds(left) === commentMarkIds(right);
var commentMarkTransitions = ({
  source,
  paragraph,
  commentContext,
  explicitCommentIds
}) => {
  const spans = inlineLeafSpans(source.content);
  const ownRangedIds = new Set;
  const ownPointIds = new Set;
  const finalIds = new Set(commentContext?.openIds);
  for (const { node } of spans) {
    if (node.type === "commentRangeStart" || node.type === "commentRangeEnd")
      ownRangedIds.add(node.id);
    if (node.type === "commentReference")
      ownPointIds.add(node.id);
    if (node.type === "commentRangeStart")
      finalIds.add(node.id);
    if (node.type === "commentRangeEnd")
      finalIds.delete(node.id);
  }
  const transitions = new Map;
  let previous = new Set([...commentContext?.openIds ?? []].filter((id) => !explicitCommentIds.has(id)));
  let issue;
  const record = (position, current) => {
    const starts = new Set([...current].filter((id) => !previous.has(id)));
    const ends = new Set([...previous].filter((id) => !current.has(id)));
    if (starts.size > 0 || ends.size > 0)
      transitions.set(position, { starts, ends });
    previous = current;
  };
  const visit = (node, position) => {
    if (issue !== undefined || node.type.name === COMMENT_RANGE_BOUNDARY_NODE_NAME)
      return;
    if (nativePolicies.get(node.type.name) === "control" && node.childCount > 0) {
      node.forEach((child, offset) => visit(child, position + 1 + offset));
      return;
    }
    let marks = node.marks;
    if (fieldCoveredByChildren(node)) {
      marks = node.child(0).marks;
      let shared = true;
      node.forEach((child) => {
        if (!sameCommentMarks(child.marks, marks))
          shared = false;
      });
      if (!shared) {
        issue = "Canonical editing cannot place a comment boundary inside a field result.";
        return;
      }
    }
    const current = new Set;
    for (const mark of marks) {
      if (mark.type.name !== "comment")
        continue;
      const attrs = readCommentMarkAttrs(mark);
      if (!attrs.ok) {
        issue = "Canonical editing requires valid comment mark attributes.";
        return;
      }
      const id = attrs.value.commentId;
      if (ownRangedIds.has(id) || (commentContext?.rangedIds.has(id) ?? false)) {
        if (!explicitCommentIds.has(id))
          current.add(id);
      } else if (!ownPointIds.has(id) && !(commentContext?.pointIds.has(id) ?? false)) {
        issue = "Canonical editing cannot attribute a comment mark to its source.";
        return;
      }
    }
    record(position, current);
  };
  paragraph.forEach((node, position) => visit(node, position));
  record(paragraph.content.size, new Set([...finalIds].filter((id) => !explicitCommentIds.has(id))));
  return issue === undefined ? Result.ok(transitions) : refuse(issue);
};
var projectCanonicalInline = ({
  source,
  paragraph,
  pairedBookmarkIds,
  commentContext
}) => {
  const native = canonicalNativeCells(paragraph);
  if (native.isErr())
    return native;
  const explicitCommentIds = new Set;
  for (const cell of native.value) {
    if (cell.type !== "zeroWidth" || cell.node.type.name !== COMMENT_RANGE_BOUNDARY_NODE_NAME)
      continue;
    for (const marker of cell.sources) {
      if (marker.type === "commentRangeStart" || marker.type === "commentRangeEnd")
        explicitCommentIds.add(marker.id);
    }
  }
  const openExplicitCommentIds = new Set([...commentContext?.openIds ?? []].filter((id) => explicitCommentIds.has(id)));
  const comments = commentMarkTransitions({
    source,
    paragraph,
    explicitCommentIds,
    ...commentContext === undefined ? {} : { commentContext }
  });
  if (comments.isErr())
    return comments;
  const spans = inlineLeafSpans(source.content);
  const erasedBookmarks = new Set;
  const collectErasedBookmarks = (items, context) => {
    for (const item of items) {
      if (item.type === "bookmarkStart" || item.type === "bookmarkEnd") {
        if (context === "paragraph" && !pairedBookmarkIds.has(item.id))
          erasedBookmarks.add(item);
        continue;
      }
      if (CANONICAL_SOURCE_INLINE_POLICIES[item.type] !== "container")
        continue;
      collectErasedBookmarks(sourceContainerChildren(item), item.type === "run" || item.type === "inlineWrapper" ? context : "nested");
    }
  };
  collectErasedBookmarks(source.content, "paragraph");
  const markedCommentIds = new Set;
  paragraph.descendants((node) => {
    for (const mark of node.marks) {
      if (mark.type.name !== "comment")
        continue;
      const attrs = readCommentMarkAttrs(mark);
      if (attrs.ok)
        markedCommentIds.add(attrs.value.commentId);
    }
  });
  const commentRangeOffsets = new Map;
  for (const { node, before } of spans) {
    if (node.type !== "commentRangeStart" && node.type !== "commentRangeEnd")
      continue;
    const offsets = commentRangeOffsets.get(node.id) ?? {};
    if (node.type === "commentRangeStart")
      offsets.start = before.offset;
    else
      offsets.end = before.offset;
    commentRangeOffsets.set(node.id, offsets);
  }
  const erasedCommentMarkers = new Set;
  for (const { node } of spans) {
    if (node.type !== "commentRangeStart" && node.type !== "commentRangeEnd")
      continue;
    const offsets = commentRangeOffsets.get(node.id);
    const collapsed = offsets?.start !== undefined && offsets.end !== undefined && offsets.start === offsets.end;
    if (!collapsed && markedCommentIds.has(node.id) && !explicitCommentIds.has(node.id))
      erasedCommentMarkers.add(node);
  }
  const text = paragraphLogicalText(source);
  const gaps = new CanonicalInlineGaps(text.length + 1);
  let index = 0;
  let consumed = 0;
  const insertionOrdinals = new Map;
  const insertionOrdinalAt = (offset) => {
    const known = insertionOrdinals.get(offset);
    if (known !== undefined)
      return known;
    const ordinal = defaultInsertionGap(source.content, offset).zeroWidthBefore;
    insertionOrdinals.set(offset, ordinal);
    return ordinal;
  };
  const addGap = (position, gap) => {
    if (!gaps.add(gap.offset, position, gap.zeroWidthBefore, () => insertionOrdinalAt(gap.offset)))
      panic(`Source leaf offset ${gap.offset} exceeds paragraph ${source.paraId}.`);
  };
  const consumeErasedLeaves = (position, transitionAt = position) => {
    while (consumed === 0) {
      const span = spans.at(index);
      if (transitionAt !== null && span && (span.node.type === "commentRangeStart" || span.node.type === "commentRangeEnd") && !explicitCommentIds.has(span.node.id)) {
        const transition = comments.value.get(transitionAt);
        const ids = span.node.type === "commentRangeStart" ? transition?.starts : transition?.ends;
        if (ids?.delete(span.node.id)) {
          index += 1;
          if (position !== null)
            addGap(position, span.after);
          continue;
        }
      }
      if (!span || span.before.offset !== span.after.offset || !(erasedBookmarks.has(span.node) || erasedCommentMarkers.has(span.node) || CANONICAL_SOURCE_INLINE_POLICIES[span.node.type] === "container" && sourceContainerChildren(span.node).length === 0))
        break;
      index += 1;
      if (position !== null)
        addGap(position, span.after);
    }
  };
  addGap(0, { offset: 0, zeroWidthBefore: 0 });
  for (const cell of native.value) {
    consumeErasedLeaves(cell.from);
    if (cell.type === "zeroWidth" && cell.sources.length === 0) {
      if (consumed !== 0)
        return refuse("Canonical editing cannot place a content control edge inside text.");
      const next = spans.at(index);
      const gap = next?.before ?? itemBefore(spans, index)?.after ?? { offset: 0, zeroWidthBefore: 0 };
      addGap(cell.from, gap);
      addGap(cell.to, gap);
      continue;
    }
    let span = spans.at(index);
    if (!span)
      return refuse(`Canonical editing cannot map native ${cell.node.type.name} to a source leaf.`);
    addGap(cell.from, consumed === 0 ? span.before : { offset: span.before.offset + consumed, zeroWidthBefore: 0 });
    if (cell.type !== "zeroWidth" && explicitCommentIds.size > 0) {
      const coveredExplicitCommentIds = new Set;
      for (const mark of cell.node.marks) {
        if (mark.type.name !== "comment")
          continue;
        const attrs = readCommentMarkAttrs(mark);
        if (!attrs.ok)
          return refuse("Canonical editing requires valid comment mark attributes.");
        if (explicitCommentIds.has(attrs.value.commentId))
          coveredExplicitCommentIds.add(attrs.value.commentId);
      }
      if (coveredExplicitCommentIds.size !== openExplicitCommentIds.size || [...coveredExplicitCommentIds].some((id) => !openExplicitCommentIds.has(id)))
        return refuse("Canonical comment marks do not match their explicit source boundaries.");
    }
    switch (cell.type) {
      case "zeroWidth":
        for (const marker of cell.sources) {
          consumeErasedLeaves(null, cell.to);
          span = spans.at(index);
          if (!span || consumed !== 0 || span.before.offset !== span.after.offset || !sameSourceMarker(span.node, marker))
            return refuse(`Canonical editing cannot preserve ${marker.type} source boundary positions.`);
          if (marker.type === "commentRangeStart" && explicitCommentIds.has(marker.id))
            openExplicitCommentIds.add(marker.id);
          if (marker.type === "commentRangeEnd" && explicitCommentIds.has(marker.id))
            openExplicitCommentIds.delete(marker.id);
          index += 1;
        }
        if (!span)
          return refuse("Canonical editing lost a source range boundary.");
        addGap(cell.to, span.after);
        break;
      case "unit":
      case "markedUnit":
        if (cell.type === "markedUnit" && (span.node.type !== "footnoteRef" && span.node.type !== "endnoteRef" || span.node.type !== cell.sourceType || String(span.node.id) !== cell.label))
          return refuse("Canonical editing cannot preserve note-reference identity.");
        if (consumed !== 0 || span.node.type === "text" || span.after.offset - span.before.offset !== 1)
          return refuse(`Canonical editing cannot map ${span.node.type} to one native inline unit.`);
        index += 1;
        addGap(cell.to, span.after);
        break;
      case "text":
        for (let unit = 0;unit < cell.text.length; unit += 1) {
          consumeErasedLeaves(cell.from + unit);
          span = spans.at(index);
          if (!span)
            return refuse("Canonical editing cannot map missing source text to native text positions.");
          let value;
          switch (span.node.type) {
            case "text":
              value = span.node.text;
              break;
            case "softHyphen":
            case "noBreakHyphen":
              value = HYPHEN_TEXT_CARRIERS[span.node.type];
              break;
            default:
              return refuse(`Canonical editing cannot map ${span.node.type} to native text positions.`);
          }
          if (value.charAt(consumed) !== cell.text.charAt(unit))
            return refuse("Canonical editing cannot preserve the source text carrier.");
          consumed += 1;
          addGap(cell.from + unit + 1, {
            offset: span.before.offset + consumed,
            zeroWidthBefore: 0
          });
          if (consumed === value.length) {
            index += 1;
            consumed = 0;
          }
        }
        break;
      default:
    }
  }
  consumeErasedLeaves(paragraph.content.size);
  if ([...comments.value.values()].some(({ starts, ends }) => starts.size > 0 || ends.size > 0))
    return refuse("Canonical editing cannot attribute a comment mark transition to its source.");
  const missing = spans.at(index);
  if (missing || consumed !== 0)
    return refuse(`Canonical editing cannot display the source positions of ${missing?.node.type ?? "incomplete text"}.`);
  if (gaps.hasEmptyOffset())
    return refuse("Canonical editing lost a source character boundary.");
  return Result.ok({ text, gaps });
};

class RecordedMembership {
  answers = new Map;
  source;
  constructor(source) {
    this.source = source;
  }
  has(value) {
    const answer = this.source.has(value);
    this.answers.set(value, answer);
    return answer;
  }
}
var answersHold = (answers, set) => {
  for (const [value, answer] of answers)
    if (set.has(value) !== answer)
      return false;
  return true;
};
var sameIds = (left, right) => {
  let index = 0;
  for (const value of right) {
    if (left[index] !== value)
      return false;
    index += 1;
  }
  return index === left.length;
};
var recordStory = (story) => {
  const pairedBookmarkIds = new RecordedMembership(story.pairedBookmarkIds);
  const context = story.commentContext;
  if (context === undefined)
    return {
      recorded: { pairedBookmarkIds },
      reads: () => ({
        pairedBookmarkIds: pairedBookmarkIds.answers,
        commentContext: undefined
      })
    };
  const rangedIds = new RecordedMembership(context.rangedIds);
  const pointIds = new RecordedMembership(context.pointIds);
  const openIds = [...context.openIds];
  return {
    recorded: {
      pairedBookmarkIds,
      commentContext: { rangedIds, pointIds, openIds: new Set(openIds) }
    },
    reads: () => ({
      pairedBookmarkIds: pairedBookmarkIds.answers,
      commentContext: {
        rangedIds: rangedIds.answers,
        pointIds: pointIds.answers,
        openIds
      }
    })
  };
};
var storyReadsHold = (reads, story) => {
  if (!answersHold(reads.pairedBookmarkIds, story.pairedBookmarkIds))
    return false;
  const read = reads.commentContext;
  const context = story.commentContext;
  if (read === undefined || context === undefined)
    return read === undefined && context === undefined;
  return sameIds(read.openIds, context.openIds) && answersHold(read.rangedIds, context.rangedIds) && answersHold(read.pointIds, context.pointIds);
};

class InlineProjectionCache {
  paragraphs = new WeakMap;
  project(args) {
    const known = this.paragraphs.get(args.source);
    if (known !== undefined && PARAGRAPH_INPUT_FIELDS.every((field) => known.inputs[field] === args[field]) && storyReadsHold(known.reads, args))
      return Result.ok(known.projection);
    const { recorded, reads } = recordStory(args);
    const projected = projectCanonicalInline({ ...args, ...recorded });
    if (projected.isOk())
      this.paragraphs.set(args.source, {
        inputs: { source: args.source, paragraph: args.paragraph },
        reads: reads(),
        projection: projected.value
      });
    return projected;
  }
}
export {
  CANONICAL_NATIVE_INLINE_POLICIES,
  CANONICAL_SOURCE_INLINE_POLICIES,
  InlineProjectionCache,
  InlineProjectionError,
  canonicalInlineSourceIssue,
  canonicalNativeCells,
  projectCanonicalInline
};
