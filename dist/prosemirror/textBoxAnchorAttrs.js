// src/prosemirror/textBoxAnchorAttrs.ts
import { panic } from "better-result";
var attrsCache = new WeakMap;
var readTextBoxAnchorAttrs = (node) => {
  const issues = [];
  if (node.type.name !== "textBoxAnchor") {
    issues.push({
      path: "textBoxAnchor.type.name",
      message: `Expected textBoxAnchor, got ${node.type.name}.`
    });
  }
  const anchorId = node.attrs["anchorId"];
  if (typeof anchorId !== "string" || anchorId.length === 0) {
    issues.push({
      path: "textBoxAnchor.attrs.anchorId",
      message: "Expected a non-empty string."
    });
  }
  const runFormatting = node.attrs["_docxRunFormatting"];
  if (runFormatting !== null && runFormatting !== undefined && (typeof runFormatting !== "object" || Array.isArray(runFormatting))) {
    issues.push({
      path: "textBoxAnchor.attrs._docxRunFormatting",
      message: "Expected run formatting or null."
    });
  }
  if (issues.length > 0 || typeof anchorId !== "string") {
    return { ok: false, issues };
  }
  return {
    ok: true,
    value: runFormatting === null || runFormatting === undefined ? { anchorId } : {
      anchorId,
      _docxRunFormatting: runFormatting
    }
  };
};
var expectTextBoxAnchorAttrs = (node) => {
  const cached = attrsCache.get(node);
  if (cached) {
    return cached;
  }
  const result = readTextBoxAnchorAttrs(node);
  if (!result.ok) {
    const details = result.issues.map((issue) => `${issue.path}: ${issue.message}`).join(`
`);
    panic(`Invalid ProseMirror text box anchor attrs:
${details}`);
  }
  attrsCache.set(node, result.value);
  return result.value;
};
export {
  expectTextBoxAnchorAttrs,
  readTextBoxAnchorAttrs
};
