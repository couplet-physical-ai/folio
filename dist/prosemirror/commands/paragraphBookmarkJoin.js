// src/prosemirror/commands/paragraphBookmarkJoin.ts
import { Fragment } from "prosemirror-model";
import { canJoin } from "prosemirror-transform";
import { endOfParagraphWithItsTextBoxes } from "../anchoredTextBoxes.js";
import {
  inlineBoundariesOf,
  isBlockBoundaryNode
} from "../keptRangeBoundaries.js";
var inlineBookmarksOf = (boundaries) => inlineBoundariesOf(boundaries);
var inlineBookmarksForParagraphJoin = ({
  first,
  boundaries,
  second
}) => {
  if (first.type.name !== "paragraph" || second.type !== first.type)
    return null;
  const inline = inlineBookmarksOf(boundaries);
  if (!inline)
    return null;
  const content = Fragment.fromArray([
    ...first.content.content,
    ...inline,
    ...second.content.content
  ]);
  return first.type.validContent(content) ? inline : null;
};
var paragraphAfterBoundaries = (doc, first, position) => {
  const at = doc.resolve(position);
  const boundaries = [];
  let nextPosition = position;
  let index = at.index();
  while (index < at.parent.childCount) {
    const boundary = at.parent.child(index);
    if (!isBlockBoundaryNode(boundary))
      break;
    boundaries.push(boundary);
    nextPosition += boundary.nodeSize;
    index++;
  }
  const next = index < at.parent.childCount ? at.parent.child(index) : null;
  if (next === null || next.type !== first.type)
    return null;
  if (boundaries.length === 0)
    return { next, nextPosition, inlineBookmarks: [] };
  const inlineBookmarks = inlineBookmarksForParagraphJoin({
    first,
    boundaries,
    second: next
  });
  return inlineBookmarks ? { next, nextPosition, inlineBookmarks } : null;
};
var paragraphJoinAfter = (doc, position) => {
  const first = doc.resolve(position).nodeBefore;
  if (first?.type.name !== "paragraph")
    return null;
  const join = paragraphAfterBoundaries(doc, first, position);
  return join?.nextPosition === position && !canJoin(doc, position) ? null : join;
};
var joinedParagraphPosition = (doc, paragraphPos) => {
  const first = doc.nodeAt(paragraphPos);
  if (first?.type.name !== "paragraph")
    return null;
  const join = paragraphAfterBoundaries(doc, first, endOfParagraphWithItsTextBoxes(doc, paragraphPos));
  return join?.nextPosition ?? null;
};
export {
  inlineBookmarksForParagraphJoin,
  inlineBookmarksOf,
  joinedParagraphPosition,
  paragraphJoinAfter
};
