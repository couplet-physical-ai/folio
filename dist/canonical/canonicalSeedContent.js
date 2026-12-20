// src/canonical/canonicalSeedContent.ts
import {
  commentAnchorSequence,
  commentDocumentIssue,
  documentStories,
  findStoryBody,
  OP_STORIES
} from "@stll/docx-core/ops";
import { canonicalInlineSourceIssue } from "./canonicalInlineProjection.js";
var STRUCTURE_ISSUE = {
  kind: "content",
  message: "Canonical sessions currently require paragraphs, tables and supported inline atoms."
};
var EMPTY_STORY_ISSUE = {
  kind: "emptyStory",
  message: "Canonical sessions require a nonempty paragraph story."
};
var contentIssue = (message) => message === null ? null : { kind: "content", message };
var commentIssueOf = (message) => message === undefined ? null : { kind: "comments", message };
var BETWEEN_BLOCK_MARKERS = new Set([
  "commentRangeStart",
  "commentRangeEnd",
  "bookmarkStart",
  "bookmarkEnd",
  "moveFromRangeStart",
  "moveFromRangeEnd",
  "moveToRangeStart",
  "moveToRangeEnd"
]);
var issuesIn = (block) => {
  const paragraphs = [];
  const collect = (blocks) => {
    for (const child of blocks) {
      if (child.type === "paragraph") {
        paragraphs.push(child);
        continue;
      }
      if (BETWEEN_BLOCK_MARKERS.has(child.type))
        continue;
      if (child.type === "preservedBlock")
        continue;
      if (child.type === "blockSdt" || child.type === "blockCustomXml") {
        const issue = collect(child.content);
        if (issue !== null)
          return issue;
        continue;
      }
      if (child.type !== "table")
        return STRUCTURE_ISSUE;
      for (const row of child.rows) {
        for (const cell of row.cells) {
          const issue = collect(cell.content);
          if (issue !== null)
            return issue;
        }
      }
    }
    return null;
  };
  const structure = collect([block]);
  let paragraph = null;
  for (const candidate of paragraphs) {
    paragraph = contentIssue(canonicalInlineSourceIssue(candidate.content));
    if (paragraph !== null)
      break;
  }
  return { structure, paragraph };
};
var blockIssues = new WeakMap;
var issuesOf = (block) => {
  let issues = blockIssues.get(block);
  if (issues === undefined) {
    issues = issuesIn(block);
    blockIssues.set(block, issues);
  }
  return issues;
};
var unsupportedSeedReason = (document, stories = documentStories(document)) => {
  const commentIssue = commentIssueOf(commentDocumentIssue(document, "all"));
  if (commentIssue !== null)
    return commentIssue;
  for (const story of stories) {
    const body = findStoryBody(document, story);
    if (story !== OP_STORIES.MAIN && (story.kind === "footnote" || story.kind === "endnote")) {
      const notes = story.kind === "footnote" ? document.package.footnotes : document.package.endnotes;
      const note = notes?.find(({ id }) => id === story.id);
      if (note?.noteType !== undefined && note.noteType !== "normal")
        continue;
    }
    const content = body?.content;
    if (!content || content.length === 0)
      return EMPTY_STORY_ISSUE;
    const issues = content.map(issuesOf);
    const structure = issues.find((issue) => issue.structure !== null);
    if (structure !== undefined)
      return structure.structure;
    const paragraph = issues.find((issue) => issue.paragraph !== null);
    if (paragraph !== undefined)
      return paragraph.paragraph;
  }
  return null;
};
var skippedNote = (document, story) => {
  if (story === OP_STORIES.MAIN || story.kind !== "footnote" && story.kind !== "endnote")
    return false;
  const notes = story.kind === "footnote" ? document.package.footnotes : document.package.endnotes;
  const note = notes?.find(({ id }) => id === story.id);
  return note?.noteType !== undefined && note.noteType !== "normal";
};
var changedWindow = (before, after) => {
  let prefix = 0;
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix])
    prefix += 1;
  let suffix = 0;
  while (suffix < before.length - prefix && suffix < after.length - prefix && before[before.length - 1 - suffix] === after[after.length - 1 - suffix])
    suffix += 1;
  return {
    removed: before.slice(prefix, before.length - suffix),
    added: after.slice(prefix, after.length - suffix)
  };
};
var sameSequence = (left, right) => left.length === right.length && left.every((entry, index) => entry === right[index]);
var unsupportedEditReason = ({
  previous,
  document,
  stories
}) => {
  const windows = stories.map((story) => ({
    story,
    content: findStoryBody(document, story)?.content,
    ...changedWindow(findStoryBody(previous, story)?.content ?? [], findStoryBody(document, story)?.content ?? [])
  }));
  const anchorsKept = document.package.document.comments === previous.package.document.comments && documentStories(document).length === documentStories(previous).length && windows.every(({ removed, added }) => sameSequence(commentAnchorSequence(removed), commentAnchorSequence(added)));
  if (!anchorsKept) {
    const commentIssue = commentIssueOf(commentDocumentIssue(document, "all"));
    if (commentIssue !== null)
      return commentIssue;
  }
  for (const { story, content, added } of windows) {
    if (skippedNote(document, story))
      continue;
    if (!content || content.length === 0)
      return EMPTY_STORY_ISSUE;
    const issues = added.map(issuesOf);
    const structure = issues.find((issue) => issue.structure !== null);
    if (structure !== undefined)
      return structure.structure;
    const paragraph = issues.find((issue) => issue.paragraph !== null);
    if (paragraph !== undefined)
      return paragraph.paragraph;
  }
  return null;
};
var unsupportedSeedReasonWholeDocument = (document, stories = documentStories(document)) => {
  const commentIssue = commentIssueOf(commentDocumentIssue(document, "all"));
  if (commentIssue !== null)
    return commentIssue;
  for (const story of stories) {
    const body = findStoryBody(document, story);
    if (story !== OP_STORIES.MAIN && (story.kind === "footnote" || story.kind === "endnote")) {
      const notes = story.kind === "footnote" ? document.package.footnotes : document.package.endnotes;
      const note = notes?.find(({ id }) => id === story.id);
      if (note?.noteType !== undefined && note.noteType !== "normal")
        continue;
    }
    const content = body?.content;
    if (!content || content.length === 0)
      return EMPTY_STORY_ISSUE;
    const paragraphs = [];
    const collect = (blocks) => {
      for (const block of blocks) {
        if (block.type === "paragraph") {
          paragraphs.push(block);
          continue;
        }
        if (block.type === "commentRangeStart" || block.type === "commentRangeEnd" || block.type === "bookmarkStart" || block.type === "bookmarkEnd" || block.type === "moveFromRangeStart" || block.type === "moveFromRangeEnd" || block.type === "moveToRangeStart" || block.type === "moveToRangeEnd")
          continue;
        if (block.type === "preservedBlock")
          continue;
        if (block.type === "blockSdt" || block.type === "blockCustomXml") {
          const issue = collect(block.content);
          if (issue !== null)
            return issue;
          continue;
        }
        if (block.type !== "table")
          return STRUCTURE_ISSUE;
        for (const row of block.rows) {
          for (const cell of row.cells) {
            const issue = collect(cell.content);
            if (issue !== null)
              return issue;
          }
        }
      }
      return null;
    };
    const blockIssue = collect(content);
    if (blockIssue !== null)
      return blockIssue;
    for (const paragraph of paragraphs) {
      const issue = contentIssue(canonicalInlineSourceIssue(paragraph.content));
      if (issue !== null)
        return issue;
    }
  }
  return null;
};
export {
  changedWindow,
  unsupportedEditReason,
  unsupportedSeedReason,
  unsupportedSeedReasonWholeDocument
};
