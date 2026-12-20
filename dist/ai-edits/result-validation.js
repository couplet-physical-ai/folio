// src/ai-edits/result-validation.ts
import { Fragment } from "prosemirror-model";
import { validateDocumentModel } from "@stll/docx-core";
import { proseDocToBlocks } from "../prosemirror/conversion/fromProseDoc.js";
import { sectionPropertiesOf } from "../prosemirror/sectionCarrier.js";
import { anchoredCommentIdsInProseDoc } from "./comment-lifecycle.js";
var changedTopLevelWindow = (before, after) => {
  if (before === after) {
    return null;
  }
  const beforeCount = before.childCount;
  const afterCount = after.childCount;
  let from = 0;
  while (from < beforeCount && from < afterCount && before.child(from) === after.child(from)) {
    from += 1;
  }
  let beforeTo = beforeCount;
  let afterTo = afterCount;
  while (beforeTo > from && afterTo > from && before.child(beforeTo - 1) === after.child(afterTo - 1)) {
    beforeTo -= 1;
    afterTo -= 1;
  }
  if (from === beforeTo && from === afterTo) {
    return null;
  }
  return { from, beforeTo, afterTo };
};
var TOP_LEVEL_PATH = /^package\.document\.content\[(\d+)\]/u;
var rebasePath = (path, offset) => path.replace(TOP_LEVEL_PATH, (_match, index) => `package.document.content[${String(Number(index) + offset)}]`);
var syntheticComment = (id, author) => ({
  id,
  author,
  content: []
});
var knownSectionParts = (doc) => {
  const headers = new Map;
  const footers = new Map;
  doc.descendants((node) => {
    if (node.type.name !== "paragraph")
      return true;
    const section = sectionPropertiesOf(node);
    for (const { rId, type } of section?.headerReferences ?? []) {
      headers.set(rId, { type: "header", hdrFtrType: type, content: [] });
    }
    for (const { rId, type } of section?.footerReferences ?? []) {
      footers.set(rId, { type: "footer", hdrFtrType: type, content: [] });
    }
    return false;
  });
  return { headers, footers };
};
var windowErrors = ({
  doc,
  from,
  to,
  context,
  knownParts,
  knownCommentIds
}) => {
  if (to <= from) {
    return [];
  }
  const children = [];
  for (let index = from;index < to; index += 1) {
    children.push(doc.child(index));
  }
  let content;
  try {
    content = proseDocToBlocks(doc.copy(Fragment.fromArray(children)), []);
  } catch (error) {
    return [
      {
        path: `package.document.content[${String(from)}]`,
        message: `The content cannot be converted for saving: ${error instanceof Error ? error.message : String(error)}`,
        severity: "error"
      }
    ];
  }
  const document = {
    package: {
      document: {
        content,
        comments: [
          ...[...knownCommentIds ?? []].map((id) => syntheticComment(id, "")),
          ...context.createdCommentIds.filter((id) => !knownCommentIds?.has(id)).map((id) => syntheticComment(id, context.commentAuthor ?? ""))
        ]
      },
      ...context.numbering !== null && context.numbering !== undefined && { numbering: context.numbering },
      ...knownParts && {
        headers: knownParts.headers,
        footers: knownParts.footers
      }
    }
  };
  return validateDocumentModel(document).issues.filter((issue) => issue.severity === "error" && !(context.numbering === undefined && issue.path.endsWith(".numPr.numId"))).map(({ path, message, severity }) => ({
    path: rebasePath(path, from),
    message,
    severity
  }));
};
var findIntroducedModelErrors = (before, after, context) => {
  const window = changedTopLevelWindow(before, after);
  if (window === null) {
    return [];
  }
  let afterErrors = windowErrors({
    doc: after,
    from: window.from,
    to: window.afterTo,
    context
  });
  let parts;
  if (afterErrors.some(({ message }) => message.startsWith("Section references missing "))) {
    parts = knownSectionParts(before);
  }
  let knownCommentIds;
  if (afterErrors.some(({ message }) => /^Comment \d+ is referenced but not present/u.test(message))) {
    knownCommentIds = anchoredCommentIdsInProseDoc(before);
  }
  if (parts || knownCommentIds) {
    afterErrors = windowErrors({
      doc: after,
      from: window.from,
      to: window.afterTo,
      context,
      ...parts !== undefined && { knownParts: parts },
      ...knownCommentIds !== undefined && { knownCommentIds }
    });
  }
  if (afterErrors.length === 0) {
    return afterErrors;
  }
  const known = new Map;
  for (const { message } of windowErrors({
    doc: before,
    from: window.from,
    to: window.beforeTo,
    context: { ...context, createdCommentIds: [] },
    ...parts !== undefined && { knownParts: parts },
    ...knownCommentIds !== undefined && { knownCommentIds }
  })) {
    known.set(message, (known.get(message) ?? 0) + 1);
  }
  return afterErrors.filter(({ message }) => {
    const remaining = known.get(message) ?? 0;
    if (remaining === 0) {
      return true;
    }
    known.set(message, remaining - 1);
    return false;
  });
};
var describeModelError = ({
  path,
  message
}) => `The result would not save: ${path}: ${message}`;
export {
  changedTopLevelWindow,
  describeModelError,
  findIntroducedModelErrors
};
