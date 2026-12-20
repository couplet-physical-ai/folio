// src/prosemirror/commentReferenceAttrs.ts
import { panic } from "better-result";
var attrsCache = new WeakMap;
var readCommentReferenceAttrs = (node) => {
  const issues = [];
  if (node.type.name !== "commentReference") {
    issues.push({
      path: "commentReference.type.name",
      message: `Expected commentReference, got ${node.type.name}.`
    });
  }
  const commentId = node.attrs["commentId"];
  if (typeof commentId !== "number" || !Number.isSafeInteger(commentId)) {
    issues.push({
      path: "commentReference.attrs.commentId",
      message: "Expected a safe integer."
    });
  }
  if (issues.length > 0 || typeof commentId !== "number") {
    return { ok: false, issues };
  }
  return { ok: true, value: { commentId } };
};
var expectCommentReferenceAttrs = (node) => {
  const cached = attrsCache.get(node);
  if (cached) {
    return cached;
  }
  const result = readCommentReferenceAttrs(node);
  if (!result.ok) {
    const details = result.issues.map((issue) => `${issue.path}: ${issue.message}`).join(`
`);
    panic(`Invalid ProseMirror comment reference attrs:
${details}`);
  }
  attrsCache.set(node, result.value);
  return result.value;
};
export {
  expectCommentReferenceAttrs,
  readCommentReferenceAttrs
};
